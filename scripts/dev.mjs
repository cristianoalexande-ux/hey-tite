import { spawn } from 'node:child_process';
import process from 'node:process';

const isWindows = process.platform === 'win32';
const npx = isWindows ? 'npx.cmd' : 'npx';
const spawnOptions = {
  stdio: 'inherit',
  env: process.env,
  windowsHide: true,
  ...(isWindows ? { shell: true } : {}),
};

const server = spawn(npx, ['tsx', 'server.ts'], spawnOptions);

server.on('error', (error) => {
  console.error(`Falha ao iniciar o servidor: ${error.message}`);
  process.exit(1);
});

server.on('exit', (code) => {
  process.exit(code || 0);
});

process.on('SIGINT', () => {
  server.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  server.kill('SIGTERM');
  process.exit(0);
});
