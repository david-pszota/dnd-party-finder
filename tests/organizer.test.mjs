import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFile, mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

test('organizer shell accepts a parameter or prompt and refuses invalid usernames', async (t) => {
  const dir = await mkdtemp(resolve(tmpdir(), 'organizer-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const checkout = resolve(dir, 'server checkout');
  const bin = resolve(dir, 'bin');
  const calls = resolve(dir, 'calls');
  await mkdir(checkout);
  await mkdir(bin);
  await copyFile('create-organizer.sh', resolve(checkout, 'create-organizer.sh'));
  await writeFile(resolve(bin, 'docker'), '#!/bin/sh\nprintf "%s\\n" "$PWD" "$@" > "$CALLS"\nprintf "Abc123Abc123Abc123Abc123\\n"\n', { mode: 0o755 });
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, CALLS: calls };
  const script = resolve(checkout, 'create-organizer.sh');
  assert.equal(execFileSync('sh', [script, 'testkeeper'], { env, cwd: dir, encoding: 'utf8' }).trim(), 'Abc123Abc123Abc123Abc123');
  const expected = [
    checkout, 'compose', '-f', 'docker-compose.yaml', 'exec', '-T', 'tavern',
    'pocketbase', 'organizer', 'testkeeper', '--dir=/app/pb_data',
    '--hooksDir=/app/pb_hooks', '--migrationsDir=/app/pb_migrations',
  ];
  assert.deepEqual((await readFile(calls, 'utf8')).trim().split('\n'), expected);
  const prompted = spawnSync('sh', [script], { env, cwd: dir, encoding: 'utf8', input: 'testkeeper\n' });
  assert.equal(prompted.status, 0);
  assert.match(prompted.stderr, /Organizer username:/);
  assert.match(prompted.stdout.trim(), /^[a-zA-Z0-9]{24}$/);
  await rm(calls);
  for (const args of [['bad username'], ['ab'], ['a'.repeat(61)], ['user', 'extra']]) {
    assert.notEqual(spawnSync('sh', [script, ...args], { env, encoding: 'utf8' }).status, 0);
  }
  await assert.rejects(readFile(calls), { code: 'ENOENT' });
});
