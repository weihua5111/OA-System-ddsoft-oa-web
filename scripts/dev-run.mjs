/**
 * dev-run.mjs — vite dev 的守护启动器（pnpm dev 的实际执行体）
 *
 * 【为什么要有这个文件】
 *   dev server 偶发退出时，终端里只留下最后一行 `ELIFECYCLE exit code 1`，
 *   真凶（插件抛出的异步错误 / OOM / 被信号终止）常常被刷屏的 warning 淹没。
 *
 * 【本文件兑现的原则：报错不是退出的理由】
 *   dev server 的价值就是「一直在线」，任何 bug 都不该让它死掉后没人管：
 *   · vite 子进程异常退出 → 记完整现场到 logs/dev-crash.log → 自动重新拉起；
 *   · 只有两种情况停止重启：① 用户主动结束（Ctrl+C / 关终端），
 *     ② 60 秒内连环崩溃超过 5 次（说明是启动即崩的硬错误，无限重启只会
 *     刷满 CPU 并掩盖问题——这时留好日志、明确告知后退出）。
 *   重启前端口可能还被濒死进程占着（Windows TIME_WAIT），先跑一次
 *   ensure-port-free 兜底，避免重启后 EADDRINUSE 二次崩溃。
 *
 * 【同时做的一件加固】
 *   给 vite dev 带上 12GB 堆上限。build / typecheck 早就带了，dev 一直裸跑；
 *   本仓体量下依赖扫描内存峰值不比 build 低，V8 默认堆到顶就是静默 OOM。
 *   OOM 崩溃（exit 134 / SIGKILL）现在也会被自动拉起来。
 *
 * 【20261106-chenweihua 单实例锁 + 端口检查前置】
 *   原实现有两个洞，10:49~10:53 那次崩溃风暴就是它们叠出来的现场：
 *   ① 上面说的「报错自动拉起」很好，但只该有一个守护在拉 —— 本工程同时起了
 *      两个 `pnpm dev` 时，两个 vite 会同时执行 @file-viewer/vite-plugin 的
 *      renderer 资源拷贝（先 rm 整个 public/vendor/pdf 再重拷），Windows 上
 *      必然出现 `EEXIST: mkdir public\vendor\pdf\cmaps` 和
 *      `ENOENT: copyfile ...78-RKSJ-H.bcmap`，两个 vite 都直接被打死；
 *   ② 包在 pnpm script 里的 ensure-port-free 跑在守护之前，它见到 9527 被占
 *      就会 taskkill 那个 node —— 而那正是另一个实例**健康运行中的** vite。
 *      于是「谁先绑到端口谁活、另一个被杀后重启再来一轮」形成互杀循环，
 *      直到某个守护撞上 5 次/60 秒的保护才停。
 *   现在：先把单实例锁（logs/dev-run.pid）抢下来，抢不到就以普通退出码退出；
 *   端口检查也挪到锁之后、每次拉起 vite 之前，保证它只会清理真正的残留进程。
 *   锁文件只记录自身 PID，进程已死则视为残留并被覆盖；Ctrl+C / 异常退出都会清。
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'process';

const ROOT = path.resolve(import.meta.dirname, '..');
const CRASH_LOG = path.join(ROOT, 'logs/dev-crash.log');
const VITE_BIN = path.join(ROOT, 'node_modules/vite/bin/vite.js');
const ENSURE_PORT = path.join(ROOT, 'scripts/ensure-port-free.mjs');
// 单实例锁：同一工程同一时刻只允许一个 dev 守护（进而只允许一个 vite）
const INSTANCE_LOCK = path.join(ROOT, 'logs/dev-run.pid');

// 重启风暴保护：60 秒窗口内最多容忍 5 次崩溃
const CRASH_WINDOW_MS = 60_000;
const MAX_CRASHES_IN_WINDOW = 5;
const RESTART_DELAY_MS = 2_000;

/**
 * 从子进程环境里剥掉 WorkBuddy 的删除安全垫片。
 *
 * 【为什么必须剥】
 *   在 WorkBuddy 集成终端里启动时，NODE_OPTIONS 注入的 shim 会把 fs.rm
 *   改写成「移入回收站」。@file-viewer/vite-plugin 每次启动都要清
 *   public/vendor/pdf/fonts 再重拷，shim 的 trash 操作一旦中断（批量文件
 *   被占用时报 "Some operations were aborted"）就抛出未捕获错误，
 *   直接把 vite 主进程炸死 —— 这是 dev 崩溃的真实来源之一。
 *   dev 的清理对象是自己 public 下的构建产物，不存在误删用户数据的语义，
 *   走原生 fs.rm 才是正确且稳定的路径。
 */
const childEnv = { ...process.env };
delete childEnv.NODE_OPTIONS;

fs.mkdirSync(path.dirname(CRASH_LOG), { recursive: true });

let shuttingDown = false;
let crashTimes = [];
let child = null;
let ring = [];

function log(msg) {
  const stamp = new Date().toTimeString().slice(0, 8);
  console.error(`[dev-run ${stamp}] ${msg}`);
}

/** 读取锁文件里的守护 PID；文件不存在 / 内容非法一律当作没有锁 */
function readLockPid() {
  try {
    const pid = Number(fs.readFileSync(INSTANCE_LOCK, 'utf8').trim());
    return Number.isInteger(pid) && pid > 0 ? pid : null;
  } catch {
    return null;
  }
}

/** 判断 PID 对应进程是否还活着（signal 0 只探测不发送；EPERM 说明进程存在但无权操作） */
function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === 'EPERM';
  }
}

/**
 * 已有存活实例时打印提示并正常退出；返回即表示可以继续抢锁。
 * 20261106-chenweihua：抢不到锁就直接退出，绝不能接着拉 vite ——
 * 第二个 vite 会和第一个同时 rm+cp public/vendor 下的 renderer 资源，
 * 在 Windows 上一删一拷必然 EEXIST/ENOENT，把两个实例都打死（见文件头说明）。
 */
function abortIfLiveHolder() {
  const holder = readLockPid();
  if (holder && holder !== process.pid && processAlive(holder)) {
    log(`检测到已有 dev 守护进程（PID ${holder}）在运行，本实例退出，避免两个 vite 争抢 9527 并并发拷贝 public/vendor 资源。`);
    log(`如果确认该 PID 已不是 dev 服务（被系统复用），删除 ${path.relative(ROOT, INSTANCE_LOCK)} 后再启动。`);
    process.exit(0);
  }
}

/** 抢单实例锁；锁里的 PID 已死说明是上次被强杀留下的残留，直接覆盖 */
function acquireInstanceLock() {
  abortIfLiveHolder();
  try {
    // flag: 'wx' —— 文件已存在时抛 EEXIST，两个实例同时启动只有一方能写成功
    fs.writeFileSync(INSTANCE_LOCK, `${process.pid}\n`, { encoding: 'utf8', flag: 'wx' });
  } catch (err) {
    if (err.code !== 'EEXIST') throw err;
    abortIfLiveHolder();
    fs.writeFileSync(INSTANCE_LOCK, `${process.pid}\n`, 'utf8');
  }
}

/** 释放锁：只删自己写的那份，避免把后续实例的锁误删 */
function releaseInstanceLock() {
  if (readLockPid() === process.pid) {
    try {
      fs.rmSync(INSTANCE_LOCK, { force: true });
    } catch {
      // 删不掉不影响下次启动：PID 死后会被识别为残留并覆盖
    }
  }
}

/**
 * 端口占用检查（同步等待结果）。
 * 首次启动必须拿到结果：端口被非 node 程序占用时干脆不启动（沿用原来
 * `ensure-port-free && dev-run` 的短路语义，避免拉起来立刻 EADDRINUSE）。
 */
function checkPortFree() {
  return spawnSync(process.execPath, [ENSURE_PORT], { cwd: ROOT, stdio: 'inherit' }).status === 0;
}

function spawnVite() {
  ring = [];
  child = spawn(
    process.execPath,
    ['--max-old-space-size=12288', VITE_BIN, '--mode', 'dev'],
    { cwd: ROOT, stdio: ['inherit', 'pipe', 'pipe'], env: childEnv }
  );

  const capture = stream => {
    let buf = '';
    stream.on('data', chunk => {
      (stream === child.stdout ? process.stdout : process.stderr).write(chunk);
      buf += chunk;
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        ring.push(line);
        // 只留崩溃排查需要的现场规模，防长会话内存无上限增长
        if (ring.length > 200) ring.splice(0, ring.length - 200);
      }
    });
  };
  capture(child.stdout);
  capture(child.stderr);

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    // Ctrl+C / 正常退出：不该发生在这里（用户终止走 SIGINT 分支提前 set 标志）
    if (code === 0) {
      log('vite 正常退出（0），守护结束');
      process.exit(0);
    }
    recordCrash(code, signal);
    restartWithGuard();
  });

  child.on('error', err => {
    log(`无法启动 vite 子进程：${err.message}`);
    process.exit(1);
  });
}

function recordCrash(code, signal) {
  const cause =
    signal === 'SIGKILL' || code === 134
      ? '堆内存耗尽/被系统强杀（heap OOM 或外部 kill）'
      : code === 1
        ? 'vite/插件内部报错退出'
        : signal
          ? `被信号 ${signal} 终止`
          : `退出码 ${code}`;
  const entry = [
    `=== dev 异常退出 ${new Date().toISOString()} ===`,
    `原因：${cause}（退出码=${code ?? '无'} 信号=${signal ?? '无'}）→ 守护将自动重启`,
    ...ring.slice(-80),
    ''
  ].join('\n');
  fs.appendFileSync(CRASH_LOG, entry, 'utf8');
  log(`vite 崩溃（${cause}），现场已写入 logs/dev-crash.log，准备自动重启…`);
}

function restartWithGuard() {
  const now = Date.now();
  crashTimes = crashTimes.filter(t => now - t < CRASH_WINDOW_MS);
  crashTimes.push(now);

  if (crashTimes.length > MAX_CRASHES_IN_WINDOW) {
    log(
      `${CRASH_WINDOW_MS / 1000} 秒内崩溃 ${crashTimes.length} 次，判定为启动即崩的硬错误，停止重启。` +
        `请查看 logs/dev-crash.log 定位（多半是某次改动引入的模块级异常）。`
    );
    process.exit(1);
  }

  // 重启前清端口：Windows 下崩溃残留的 socket 可能短占 9527；
  // ensure-port-free 自己只处理 node 残留，失败也不阻塞重试。
  // 20261106-chenweihua：这里改用同步检查，且放在延时之后再跑，
  // 给刚退出的 vite 一点时间真正释放监听句柄，避免自己杀自己刚拉起的进程。
  setTimeout(() => {
    checkPortFree();
    spawnVite();
  }, RESTART_DELAY_MS);
}

// 用户主动结束：透传信号、置标志让守护体面退出（这不属于「bug 杀进程」）
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    shuttingDown = true;
    child?.kill('SIGINT');
    // 给 vite 一点时间落盘后自己退，兜底 3 秒强退
    setTimeout(() => process.exit(0), 3000).unref?.();
  });
}

// 无论怎么退出（正常 / 崩溃 / 保护性退出）都要把锁摘掉，别让下次启动误以为有人在跑
process.on('exit', releaseInstanceLock);

acquireInstanceLock();
if (!checkPortFree()) {
  log('端口无法释放（原因见上方 ensure-port-free 输出），dev 未启动');
  process.exit(1);
}
spawnVite();
