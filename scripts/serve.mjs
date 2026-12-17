import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { pocketbase } from './pocketbase.mjs';

const demo = process.argv.includes('--demo');
const env = { ...process.env };
if (demo) {
  env.TAVERN_DEMO = '1';
  env.TAVERN_STAFF_USER = 'innkeeper';
  env.TAVERN_STAFF_PASSWORD = 'DemoOnly!Tavern2027';
  console.log('SYNTHETIC DEMO at http://127.0.0.1:8090 · Staff: innkeeper / DemoOnly!Tavern2027');
} else if (env.TAVERN_DEMO === '1') {
  throw new Error('Use npm run demo for a separate, explicitly synthetic dataset.');
}
const child = spawn(pocketbase(), [
  'serve', '--http=127.0.0.1:8090', '--automigrate=false',
  '--dev',
  `--dir=${resolve('.local', demo ? 'demo_data' : 'dev_data')}`,
  `--hooksDir=${resolve('pb_hooks')}`, `--migrationsDir=${resolve('pb_migrations')}`, `--publicDir=${resolve('dist')}`,
], { env, stdio: 'inherit' });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => process.exit(code ?? 1));
