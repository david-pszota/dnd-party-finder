import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';

export const version = '0.40.6';
export function pocketbase() {
  if (process.env.POCKETBASE_BIN) return resolve(process.env.POCKETBASE_BIN);
  const platform = { darwin: 'darwin', linux: 'linux', win32: 'windows' }[process.platform];
  const arch = { arm64: 'arm64', x64: 'amd64' }[process.arch];
  if (!platform || !arch) throw new Error('Unsupported platform. Set POCKETBASE_BIN to a PocketBase 0.40.6 executable.');
  const dir = resolve('.local', `pocketbase-${version}`);
  const bin = join(dir, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
  if (existsSync(bin)) return bin;
  mkdirSync(dir, { recursive: true });
  const name = `pocketbase_${version}_${platform}_${arch}.zip`;
  const base = `https://github.com/pocketbase/pocketbase/releases/download/v${version}`;
  for (const file of [name, 'checksums.txt']) {
    const download = spawnSync('curl', ['--fail', '--location', '--silent', '--show-error', `${base}/${file}`, '-o', join(dir, file)], { stdio: 'inherit' });
    if (download.status !== 0) throw new Error(`Could not download ${file}.`);
  }
  const checksum = readFileSync(join(dir, 'checksums.txt'), 'utf8').split('\n').find((line) => line.endsWith(name))?.split(/\s+/)[0];
  const actual = createHash('sha256').update(readFileSync(join(dir, name))).digest('hex');
  if (!checksum || actual !== checksum) throw new Error('PocketBase release checksum did not match.');
  if (spawnSync('unzip', ['-oq', join(dir, name), 'pocketbase*', '-d', dir], { stdio: 'inherit' }).status !== 0) throw new Error('Unzip failed.');
  rmSync(join(dir, name));
  return bin;
}
