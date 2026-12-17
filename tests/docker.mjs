import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const name = `tavern-smoke-${process.pid}`;
const volume = `${name}-data`;
const network = `${name}-network`;
const proxy = `${name}-caddy`;
const config = resolve(`.local/${name}.Caddyfile`);
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024 }).trim();
const password = 'SyntheticContainer!2027';
let base;
async function request(path, { method = 'GET', body, token, raw = false } = {}) {
  const headers = token ? { Authorization: token } : {};
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  if (raw) return response;
  const data = await response.json();
  assert.ok(response.ok, `${path}: ${response.status} ${JSON.stringify(data)}`);
  return data;
}
async function ready() {
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* Bounded startup readiness probe. */ }
    await new Promise((done) => setTimeout(done, 100));
  }
  throw new Error('Container failed its readiness check.');
}
function start(bootstrap) {
  docker('run', '-d', '--name', name, '--network', network, '-p', '127.0.0.1::8090', '-v', `${volume}:/app/pb_data`,
    ...(bootstrap ? ['-e', 'TAVERN_STAFF_USER=containerkeeper', '-e', `TAVERN_STAFF_PASSWORD=${password}`] : []), 'rolling-tavern:test');
  base = `http://${docker('port', name, '8090/tcp')}`;
}
try {
  console.log('Building the production image…');
  console.log(docker('build', '--quiet', '-t', 'rolling-tavern:test', '.'));
  docker('volume', 'create', volume);
  docker('network', 'create', network);
  start(true);
  await ready();
  assert.equal(docker('exec', name, 'id', '-u'), '10001');
  const html = await request('/admin', { raw: true });
  assert.match(html.headers.get('content-type'), /text\/html/);
  assert.match(await html.text(), /<div id="root">/);
  assert.equal((await request('/api/tavern/public')).demo, false);
  const { token } = await request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity: 'containerkeeper', password } });
  const organizer = () => docker('exec', name, 'pocketbase', 'organizer', 'DockerKeeper', '--dir=/app/pb_data', '--hooksDir=/app/pb_hooks', '--migrationsDir=/app/pb_migrations');
  const firstPassword = organizer();
  assert.match(firstPassword, /^[a-zA-Z0-9]{24}$/);
  const firstLogin = await request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity: 'DockerKeeper', password: firstPassword } });
  assert.equal(firstLogin.record.collectionName, 'staff');
  const resetPassword = organizer();
  assert.match(resetPassword, /^[a-zA-Z0-9]{24}$/);
  assert.notEqual(resetPassword, firstPassword);
  assert.equal((await request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity: 'DockerKeeper', password: firstPassword }, raw: true })).status, 400);
  assert.equal((await request('/api/tavern/staff', { token: firstLogin.token, raw: true })).status, 401);
  assert.ok((await request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity: 'DockerKeeper', password: resetPassword } })).token);
  const event = await request('/api/tavern/events', { method: 'POST', token, body: { title: 'Synthetic Docker event', date: '2027-05-22', time: '16:00 CET', venue: 'Imaginary Container Hall' } });
  const form = new FormData();
  for (const [key, value] of Object.entries({ event: event.id, title: 'Container one-shot', system: 'D&D 5e', intro: 'Synthetic only', details: '**A complete story.**', gm: 'Docker GM', capacity: 5, position: 0, art: 'tower' })) form.set(key, String(value));
  form.set('image', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6k9sAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' }), 'synthetic.png');
  const table = await request('/api/tavern/tables', { method: 'POST', token, body: form });
  await request(`/api/tavern/events/${event.id}/publish`, { method: 'POST', token, body: { published: true } });
  await request('/api/tavern/reserve', { method: 'POST', body: { table: table.id, nickname: 'Synthetic container guest', email: 'docker@example.invalid' } });
  const before = await request('/api/tavern/staff', { token });
  assert.equal(before.bookings.length, 1);
  assert.equal((await request(table.image, { raw: true })).status, 200);
  docker('stop', name);
  docker('rm', name);
  start(false);
  await ready();
  assert.deepEqual(await request('/api/tavern/staff', { token }), before);
  assert.equal((await request(table.image, { raw: true })).status, 200);
  await mkdir(resolve('.local'), { recursive: true });
  const productionConfig = await readFile('Caddyfile.example', 'utf8');
  await writeFile(config, productionConfig.replace('gathering.example.com', 'http://:80').replaceAll('127.0.0.1:8090', `${name}:8090`));
  docker('run', '--rm', '-v', `${config}:/etc/caddy/Caddyfile:ro`, 'caddy:2-alpine', 'caddy', 'validate', '--config', '/etc/caddy/Caddyfile', '--adapter', 'caddyfile');
  docker('run', '-d', '--name', proxy, '--network', network, '-p', '127.0.0.1::80', '-v', `${config}:/etc/caddy/Caddyfile:ro`, 'caddy:2-alpine');
  base = `http://${docker('port', proxy, '80/tcp')}`;
  await ready();
  assert.equal((await request('/api/tavern/public')).event.id, event.id);
  assert.equal((await request('/admin', { raw: true })).status, 200);
  for (const path of ['/_/', '/api/settings', '/api/collections/bookings/records', '/api/collections/staff/records']) {
    assert.equal((await request(path, { raw: true })).status, 404, path);
  }
  assert.ok((await request('/api/collections/staff/auth-with-password', { method: 'POST', body: { identity: 'containerkeeper', password } })).token);
  console.log('Docker verification passed: non-root runtime, static SPA, staff login, multipart upload, public booking, persisted roster/image after container recreation, and Caddy allowlist/proxy.');
} catch (err) {
  for (const container of [name, proxy]) {
    try { execFileSync('docker', ['logs', '--tail', '30', container], { stdio: 'inherit' }); } catch { /* The failed container may not have been created. */ }
  }
  throw err;
} finally {
  for (const container of [proxy, name]) {
    try { docker('rm', '-f', container); } catch { /* Cleanup only these owned, uniquely named test containers. */ }
  }
  try { docker('volume', 'rm', volume); } catch { /* A failure before creation leaves no volume. */ }
  try { docker('network', 'rm', network); } catch { /* A failure before creation leaves no network. */ }
  await rm(config, { force: true });
}
