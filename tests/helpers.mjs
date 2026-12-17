import { spawn, execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { pocketbase } from '../scripts/pocketbase.mjs';

export async function fixture({ demo = false, legacy = false, dev = false, installerProbe = false } = {}) {
  await mkdir(resolve('.local'), { recursive: true });
  const dir = await mkdtemp(resolve('.local/test-'));
  let hooks = resolve('pb_hooks');
  if (installerProbe) {
    hooks = resolve(dir, 'probe_hooks');
    await mkdir(hooks);
    for (const file of await readdir('pb_hooks')) {
      if (file.endsWith('.js')) await copyFile(resolve('pb_hooks', file), resolve(hooks, file));
    }
    // Observe the final setting, then disable it so even a regression cannot open a real browser.
    await writeFile(resolve(hooks, 'zz_installer_probe.pb.js'), `$app.onServe().bindFunc((e) => {
      console.log(e.installerFunc ? "TEST_INSTALLER_ENABLED" : "TEST_INSTALLER_DISABLED");
      e.installerFunc = undefined;
      e.next();
    });`);
  }
  const portServer = createServer().listen(0, '127.0.0.1');
  await once(portServer, 'listening');
  const port = portServer.address().port;
  await new Promise((done) => portServer.close(done));
  const base = `http://127.0.0.1:${port}`;
  let child;
  let logs = '';
  async function start() {
    logs = '';
    child = spawn(pocketbase(), [
      'serve', `--http=127.0.0.1:${port}`, `--dir=${dir}`, '--automigrate=false',
      ...(dev ? ['--dev'] : []),
      `--hooksDir=${hooks}`, `--migrationsDir=${resolve('pb_migrations')}`, `--publicDir=${resolve('dist')}`,
    ], { env: { ...process.env, TAVERN_DEMO: demo ? '1' : '', TAVERN_STAFF_USER: 'testkeeper', TAVERN_STAFF_PASSWORD: 'SyntheticTest!2027' }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (data) => { logs += data; });
    child.stderr.on('data', (data) => { logs += data; });
    for (let attempt = 0; attempt < 160; attempt++) {
      if (child.exitCode !== null) throw new Error(`PocketBase exited: ${logs}`);
      try {
        const response = await fetch(`${base}/api/health`);
        if (response.ok) return;
      } catch { /* Wait for the process to bind its socket, with a bounded timeout. */ }
      await new Promise((done) => setTimeout(done, 50));
    }
    throw new Error(`PocketBase never became healthy: ${logs}`);
  }
  async function stop() {
    if (!child || child.exitCode !== null) return;
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  try {
    if (legacy) {
      const migrations = resolve(dir, 'legacy_migrations');
      const hooks = resolve(dir, 'empty_hooks');
      await mkdir(migrations);
      await mkdir(hooks);
      await copyFile('pb_migrations/1765800000_tavern.js', resolve(migrations, '1765800000_tavern.js'));
      await copyFile('tests/fixtures/1765800000z_legacy_data.js', resolve(migrations, '1765800000z_legacy_data.js'));
      execFileSync(pocketbase(), ['migrate', 'up', `--dir=${dir}`, `--migrationsDir=${migrations}`, `--hooksDir=${hooks}`]);
    }
    await start();
  } catch (err) { await stop(); await rm(dir, { recursive: true, force: true }); throw err; }
  async function request(path, { method = 'GET', body, token, raw = false } = {}) {
    const headers = {};
    if (token) headers.Authorization = token;
    if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${base}${path}`, { method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    if (raw) return response;
    const text = await response.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new Error(`${path}: expected JSON, got ${response.status}: ${text.slice(0, 100)}. Server logs: ${logs}`); }
    return { status: response.status, data };
  }
  const auth = await request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity: 'testkeeper', password: 'SyntheticTest!2027' } });
  if (auth.status !== 200) {
    await stop();
    await rm(dir, { recursive: true, force: true });
    throw new Error(`Staff bootstrap/login failed: ${JSON.stringify(auth)}. ${logs}`);
  }
  return {
    base, request, token: auth.data.token,
    organizer: (username) => execFileSync(pocketbase(), [
      'organizer', username, `--dir=${dir}`, `--hooksDir=${resolve('pb_hooks')}`, `--migrationsDir=${resolve('pb_migrations')}`, '--automigrate=false',
    ], { encoding: 'utf8', env: { ...process.env, TAVERN_DEMO: '', TAVERN_STAFF_USER: '', TAVERN_STAFF_PASSWORD: '' }, stdio: ['ignore', 'pipe', 'pipe'] }).trim(),
    logs: () => logs,
    restart: async () => { await stop(); await start(); },
    close: async () => { await stop(); await rm(dir, { recursive: true, force: true }); },
  };
}

export const eventInput = { title: 'Synthetic test gathering', date: '2027-02-20', time: '16:00–21:00 CET', venue: 'Imaginary Test Room' };
export const tableInput = { title: 'Synthetic test adventure', system: 'D&D 5e', intro: 'Fictional test only.', details: '### Test details\nBe kind to imaginary goblins.', gm: 'Test GM', level: 'Level 3', capacity: 1, position: 0, art: 'forest' };
