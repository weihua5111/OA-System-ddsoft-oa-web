/**
 * 类型门禁：全量 vue-tsc 与存量基线逐条 diff，只拦新增。
 *
 * 为什么要分段化而不是直接清零：
 * - 本仓 134 个后端模块 + 超大前端，实测存量 12078 条类型错误。一次清零必然
 *   引入功能回归，且与「不动功能」直接冲突。
 * - 更危险的是「清零」这个目标本身不可验证：vue-tsc 遇到 SFC 语法错会整体提前退出，
 *   后续文件全部不再检查，输出却是 0 条 —— 2026-10-04 实际踩过这个假干净陷阱。
 *   所以门禁的第一要务不是「变干净」，而是「结论可信」。
 *
 * 为什么不按行号比对：
 * - 行号会随任何无关编辑漂移。上方插一行注释，下方所有错误行号全变，
 *   基线立刻失效、门禁误报满屏，最后必然被人加 --force 绕过。
 * - 故key 取「文件 + 错误码 + 归一化消息（剥掉行列号与路径）」，
 *   同一文件同一类错误聚合成一条计数，只看总量增减，不受行号漂移影响。
 *
 * 用法：
 *   node scripts/check-type-baseline.mjs              # 比对，只拦新增
 *   node scripts/check-type-baseline.mjs --write      # 写回基线（存量消减后用）
 *   node scripts/check-type-baseline.mjs --path=src/views/studio   # 只看某目录（调试用）
 *   node scripts/check-type-baseline.mjs --from-log=<文件># 直接读现成的 vue-tsc 输出，跳过重跑
 *
 * `--from-log` 是给调试用的：全量跑一次要 6 分钟以上，调正则时反复重跑太慢。
 * 门禁本身不要用它 —— 读日志无法证明本次代码真的过了 tsc。
 *
 * 退出码 0 = 无新增错误，1 = 有新增错误，2 = 检查本身异常（OOM / 格式失配 / 基线缺失）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = process.cwd();
const argv = process.argv.slice(2);
const WRITE = argv.includes('--write');
const onlyPath = (argv.find(a => a.startsWith('--path=')) || '').slice(7);
const fromLog = (argv.find(a => a.startsWith('--from-log=')) || '').slice(11);

/**
 * 默认堆 4G 会在约 98 秒处 OOM（退出码 134，而输出 0 条错误 ——
 * 极易被误读成「类型干净」）。这里显式给足堆，并强制补上，
 * 避免依赖调用方的环境变量。
 */
const HEAP = '24576';
const TSC = path.join(root, 'node_modules', 'vue-tsc', 'bin', 'vue-tsc.js');

const BASELINE_PATH = path.join(root, 'type-baseline.json');

/**
 * vue-tsc 单行格式：`src/a/b.ts(12,5): error TS2345: 消息`
 * 有的版本会带 ANSI 色码 / 前缀行，先剥干净再匹配，否则正则整体失配。
 */
const LINE_RE = /^(.+?)\((\d+),(\d+)\):\s+error\s+(TS\d+):\s*(.*)$/;

/** 去掉 ANSI 转义序列 */
function stripAnsi(s) {
  // eslint-disable-next-line no-control-regex
  return s.replace(/\u001b\[[0-9;]*m/g, '');
}

/**
 * 把消息归一化，让同一条错误的「不同行号出现」聚合成一条。
 * 替换掉：数字、十六进制地址、绝对路径、行内引号内容。
 */
function normalizeMessage(msg) {
  return msg
    .replace(/'[^']*'/g, "'…'")
    .replace(/"[^"]*"/g, '"…"')
    .replace(/\b0x[0-9a-f]+\b/gi, '0x…')
    .replace(/\b\d+\b/g, '#')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 解析 vue-tsc 输出 -> Map<key, count> */
function parseErrors(log) {
  const map = new Map();
  for (const raw of log.split(/\r?\n/)) {
    const line = stripAnsi(raw).trim();
    const m = line.match(LINE_RE);
    if (!m) continue;
    const [, file, , , code, msg] = m;
    const f = file.replace(/\\/g, '/').replace(/^\.\//, '');
    if (onlyPath && !f.includes(onlyPath)) continue;
    const key = `${f}|${code}|${normalizeMessage(msg)}`;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

/**
 * 跑全量 vue-tsc，收集输出。
 *
 * 为什么用异步 spawn 而不是 spawnSync（20261006 实测踩过）：
 * - spawnSync 在本机启动 node 子进程直接返回 EBUSY、stdout/stderr 全空，
 *   表现为「1 秒跑完、0 条错误」—— 会被脚本当成干净，实际什么都没跑。
 * - 同步版本还会占满事件循环，输出量大时也更容易撞上 maxBuffer。
 * 异步 spawn 顺带能让流式输出显示进度，6 分钟的等待不至于像卡死。
 */
function runTsc() {
  // 调试入口：复用现成日志，避免每次调正则都重跑 6 分钟。
  // 门禁路径不走这里 —— 读日志证明不了本次代码真的过了 tsc。
  if (fromLog) {
    if (!fs.existsSync(fromLog)) {
      console.error(`[type-baseline] 日志不存在：${fromLog}`);
      process.exit(2);
    }
    console.error('[type-baseline] ⚠ --from-log 调试模式，跳过实际类型检查（门禁勿用）');
    return Promise.resolve(fs.readFileSync(fromLog, 'utf8'));
  }
  console.log(`[type-baseline] 跑全量 vue-tsc（堆 ${HEAP}MB，约需 3~6 分钟）…`);
  return new Promise(resolve => {
    const p = spawn(
      process.execPath,
      [`--max-old-space-size=${HEAP}`, TSC, '--noEmit', '--skipLibCheck'],
      { cwd: root }
    );
    let out = '';
    // vue-tsc 输出量大（约 3MB），按块收，别用 maxBuffer。
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    p.on('error', e => {
      console.error(`[type-baseline] 启动 vue-tsc 失败：${e.message}`);
      process.exit(2);
    });
    p.on('close', code => {
      // 退出码 134 = OOM。此时即便一条 error TS 都没有也不是干净，
      // 更要防的是「秒退 + 0 条」—— 那说明根本没跑起来。
      if (code === 134 || /heap out of memory/i.test(out)) {
        console.error('[type-baseline] vue-tsc 内存溢出（退出码 134）。');
        console.error('这不是「零错误」，是根本没跑完。');
        process.exit(2);
      }
      if (/error TS/.test(out)) return resolve(out);
      // 没有任何 TS 错误行：可能是启动失败，也可能是 SFC 语法错导致整体提前退出。
      // 两种都不是「干净」，交给下面的 0 条检查统一拦住，这里先说明来源。
      console.error('[type-baseline] vue-tsc 未产出任何类型错误行（退出码 ' + code + '）。');
      console.error('先跑 node scripts/check-sfc-syntax.mjs 排除 SFC 语法错 —— 它会让 vue-tsc 整体提前退出。');
      resolve(out);
    });
  });
}

const log = await runTsc();
const errors = parseErrors(log);
const total = [...errors.values()].reduce((a, b) => a + b, 0);

// 解析到 0 条时，绝不能读成「类型干净」而放行 —— 这是最危险的一种误判。
// 两种成因都实测过：
//   1. OOM 提前退出，日志里一条 error TS 都没有（2026-10-06 实测：退出码 134、0 条）
//   2. vue-tsc 解析 SFC 语法错后整体提前退出，后续文件全部不再检查，同样是 0 条
//   3. 本脚本正则与新版 vue-tsc 输出格式失配（--from-log 喂垃圾内容时复现）
// 三者的共同特征都是「0 条」，且都不代表真的没有错误。
// 因此这里不看日志内容，只看数量：0 条一律拒绝放行。
if (total === 0) {
  console.error('[type-baseline] 解析到 0 条类型错误 —— 不放行。');
  console.error('0 条不等于干净，只可能是：内存溢出 / SFC 语法错导致整体提前退出 / 输出格式失配。');
  console.error('先跑 node scripts/check-sfc-syntax.mjs 排除 SFC 语法错，再加大堆重试。');
  process.exit(2);
}

console.log(`[type-baseline] 本次解析到 ${total} 条（归并后 ${errors.size} 类）`);

if (WRITE) {
  const payload = {
    updatedAt: new Date().toISOString().slice(0, 10),
    total,
    // 按 key 排序：保证同一存量写出的文件字节一致，diff 干净
    entries: [...errors.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))
  };
  fs.writeFileSync(BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[type-baseline] 已写回 ${BASELINE_PATH}（${total} 条 / ${errors.size} 类）`);
  process.exit(0);
}

if (!fs.existsSync(BASELINE_PATH)) {
  console.error(`[type-baseline] 基线不存在：${path.relative(root, BASELINE_PATH)}`);
  console.error('首次使用请先跑：node scripts/check-type-baseline.mjs --write');
  process.exit(2);
}

const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
const before = new Map(baseline.entries);

/** 只拦「新增」：本次出现、基线里没有的 key */
const added = [];
for (const [key, count] of errors) {
  const prev = before.get(key);
  if (prev == null) added.push({ key, count });
}

/**
 * 同时报出「存量减少」——不是拦它，而是提示可以更新基线了。
 * 存量只减不增是目标，但静默减少没人知道，门禁就失去了消减的牵引力。
 */
const reduced = [];
for (const [key, count] of before) {
  const now = errors.get(key);
  if (now == null) reduced.push({ key, removed: count });
  else if (now < count) reduced.push({ key, removed: count - now });
}

if (reduced.length) {
  console.log(`[type-baseline] 存量减少 ${reduced.length} 类，可在验证后跑 --write 收紧基线：`);
  for (const r of reduced.slice(0, 10)) console.log(`  ↓ ${r.key.slice(0, 110)} (-${r.removed})`);
  if (reduced.length > 10) console.log(`  … 其余 ${reduced.length - 10} 类略`);
}

if (!added.length) {
  const bTotal = baseline.total ?? [...before.values()].reduce((a, b) => a + b, 0);
  const delta = total - bTotal;
  console.log(
    `[type-baseline] 通过：无新增类型错误（存量 ${total} 条` +
      (delta === 0 ? '' : `，较基线 ${delta > 0 ? '+' : ''}${delta}`) +
      '）。'
  );
  process.exit(0);
}

console.error(`\n[type-baseline] 检出 ${added.length} 类新增类型错误（共 ${added.reduce((s, a) => s + a.count, 0)} 处）：`);
for (const a of added.slice(0, 30)) console.error(`  + ${a.key}  (${a.count} 处)`);
if (added.length > 30) console.error(`  … 其余 ${added.length - 30} 类略`);
console.error('\n新增类型错误一律拦下。存量错误可以留着，但不许变多。');
console.error('若确认某类新增确属存量重命名/移动导致的误报，先核对再 --write 收紧基线。');
process.exit(1);
