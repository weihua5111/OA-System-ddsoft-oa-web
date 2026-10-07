/**
 * ensure-port-free.mjs
 *
 * 在 `pnpm dev` 启动 Vite 之前运行：检测 dev server 端口（默认 9527，
 * 与 vite.config.mts 的 server.port 保持一致）是否已被占用。
 *
 * - 端口空闲：直接退出（exit 0），不影响后续启动流程。
 * - 端口被残留的 node 进程占用（如上次 `pnpm dev` 未正常退出留下的 Vite）：
 *   先结束该进程，等待端口释放后再退出（exit 0）。
 * - 端口被非 node 进程占用（无法确认是开发遗留进程，如其他应用）：
 *   不擅自结束，打印占用信息并以 exit 1 中止，避免误杀无关程序。
 *
 * 用法：
 *   node scripts/ensure-port-free.mjs          # 检查默认端口 9527
 *   node scripts/ensure-port-free.mjs 9528     # 检查指定端口
 */

import { createServer } from 'node:net';
import { execSync } from 'node:child_process';

const PORT = Number(process.argv[2] ?? 9527);
const isWin = process.platform === 'win32';

/** 端口是否已有人监听（与 Vite listen 0.0.0.0 行为对齐，0.0.0.0 + 127.0.0.1 双探针） */
function probePort(port) {
  return new Promise(resolve => {
    const tryAddress = (address, done) => {
      const srv = createServer();
      let settled = false;
      const finish = inUse => {
        if (settled) return;
        settled = true;
        srv.close(() => done(inUse));
      };
      srv.once('error', err => finish(err.code === 'EADDRINUSE'));
      srv.once('listening', () => finish(false));
      srv.listen(port, address);
    };
    tryAddress('0.0.0.0', inUse0 => {
      if (inUse0) return resolve(true);
      tryAddress('127.0.0.1', resolve);
    });
  });
}

/** 找出监听指定端口的进程 PID 列表（只取 LISTENING 状态且 PID > 0） */
function listenerPids(port) {
  try {
    if (isWin) {
      const out = execSync('netstat -ano', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      const pids = new Set();
      for (const line of out.split('\n')) {
        const m = line.match(/TCP\s+(\S+):(\d+)\s+\S+\s+LISTENING\s+(\d+)/);
        if (m && Number(m[2]) === port) pids.add(Number(m[3]));
      }
      return [...pids].filter(pid => pid > 0);
    }
    const out = execSync(`lsof -ti tcp:${port}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return out
      .split('\n')
      .map(s => Number(s.trim()))
      .filter(pid => pid > 0);
  } catch {
    return [];
  }
}

/** 获取进程的可执行文件名（win32: node.exe；unix: node） */
function processImage(pid) {
  try {
    if (isWin) {
      const out = execSync(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore']
      });
      const first = out
        .split('\n')
        .map(s => s.trim())
        .find(s => s.startsWith('"'));
      return first ? first.split('","')[0].replace(/^"/, '') : '';
    }
    return execSync(`ps -p ${pid} -o comm=`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

/** 结束进程（Windows 用 taskkill /T 连子进程一起结束；Unix 用 kill -9） */
function killPid(pid) {
  try {
    if (isWin) {
      execSync(`taskkill /PID ${pid} /F /T`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } else {
      execSync(`kill -9 ${pid}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    }
    return true;
  } catch {
    return false;
  }
}

/** 轮询等待端口释放，最长 waitMs 毫秒 */
async function waitPortFree(port, waitMs) {
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    if (!(await probePort(port))) return true;
    await new Promise(r => setTimeout(r, 250));
  }
  return false;
}

function log(msg) {
  console.log(`[ensure-port-free] ${msg}`);
}

const occupied = await probePort(PORT);
if (!occupied) {
  log(`端口 ${PORT} 空闲，直接启动`);
  process.exit(0);
}

log(`端口 ${PORT} 已被占用，开始排查占用进程...`);
const pids = listenerPids(PORT);

if (pids.length === 0) {
  // 理论上 probe 判定占用时 netstat 应能列出监听进程；列不出则保守失败
  console.error(
    `[ensure-port-free] 端口 ${PORT} 被占用但无法定位占用进程，已中止启动，请手动排查（netstat -ano | findstr :${PORT}）`
  );
  process.exit(1);
}

let killedAny = false;
const blockers = [];
for (const pid of pids) {
  const image = processImage(pid);
  const isNode = isWin ? image.toLowerCase() === 'node.exe' : image === 'node' || image.includes('node');
  if (isNode) {
    log(`结束残留的 node 进程（PID ${pid}）`);
    killedAny = killPid(pid) || killedAny;
  } else {
    blockers.push(`PID ${pid} (${image || '未知'})`);
  }
}

if (blockers.length > 0) {
  console.error(
    `[ensure-port-free] 端口 ${PORT} 被非 node 进程占用：${blockers.join('、')}。为避免误杀无关程序，已中止启动，请手动结束该进程后重试。`
  );
  process.exit(1);
}

if (!killedAny) {
  console.error(`[ensure-port-free] 已定位到占用进程但结束失败，请手动执行 taskkill /PID ${pids.join(' /PID ')} /F 后重试。`);
  process.exit(1);
}

if (await waitPortFree(PORT, 5000)) {
  log(`端口 ${PORT} 已释放，继续启动`);
  process.exit(0);
}

const rest = listenerPids(PORT);
console.error(
  `[ensure-port-free] 端口 ${PORT} 在结束后仍未释放${rest.length ? `（剩余进程：${rest.join('、')}）` : ''}，已中止启动，请手动排查。`
);
process.exit(1);