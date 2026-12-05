import { spawn, execSync } from 'node:child_process';
import path from 'node:path';

const ROOT = 'C:\\SEEChat';
const children = [];

for (const port of [3000, 5173, 5174, 7880]) {
  try {
    const out = execSync(`netstat -ano | findstr :${port}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const pids = new Set(out.split('\n').map((l) => l.trim().split(/\s+/).pop()).filter((pid) => pid && /^\d+$/.test(pid) && pid !== '0'));
    for (const pid of pids) {
      try { execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' }); } catch {}
    }
  } catch {}
}

function startService(label, color, cmd, args, cwd) {
  const proc = spawn(cmd, args, { cwd, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  children.push(proc);
  const prefix = `${color}[${label}]\x1b[0m`;
  proc.stdout.on('data', (d) => d.toString().split(/\r?\n/).forEach((l) => l.trim() && console.log(`${prefix} ${l}`)));
  proc.stderr.on('data', (d) => d.toString().split(/\r?\n/).forEach((l) => l.trim() && console.error(`${prefix} ${l}`)));
}

startService('LIVEKIT', '\x1b[36m', path.join(ROOT, 'livekit', 'livekit-server.exe'), ['--config', path.join(ROOT, 'livekit', 'config.yaml')], path.join(ROOT, 'livekit'));
startService('API', '\x1b[32m', 'node', ['dist/src/main'], path.join(ROOT, 'backend'));
startService('CHAT', '\x1b[34m', 'npm', ['run', 'dev'], path.join(ROOT, 'frontend', 'web-app'));
startService('ADMIN', '\x1b[33m', 'npm', ['run', 'dev', '--', '--port', '5174'], path.join(ROOT, 'frontend', 'admin-panel'));

setTimeout(() => {
  console.log('\n============================================');
  console.log('  كل الخدمات تعمل الآن في نافذة واحدة:');
  console.log('  - الشات الرئيسي:  http://localhost:5173');
  console.log('  - لوحة التحكم:    http://localhost:5174');
  console.log('  - الباك-إند API:  http://localhost:3000/api/v1');
  console.log('============================================\n');
}, 3500);

function shutdown() {
  for (const p of children) {
    try { if (p.pid) execSync(`taskkill /PID ${p.pid} /T /F`, { stdio: 'ignore' }); } catch {}
  }
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
