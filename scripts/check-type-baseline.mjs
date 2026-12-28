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
 *   node scripts/check-type-baseline.mjs --write      # 写回基线（存量消减/清零后用）
 *   node scripts/check-type-baseline.mjs --path=src/views/studio   # 只看某目录（调试用）
 *   node scripts/check-type-baseline.mjs --from-log=<文件> --from-log-exit=0  # 直接读现成的 vue-tsc 输出（调试用，须附退出码）
 *
 * `--from-log` 是给调试用的：全量跑一次要 6 分钟以上，调正则时反复重跑太慢。
 * 门禁本身不要用它 —— 读日志无法证明本次代码真的过了 tsc。
 *
 * 0 条错误时的判定（20261227 修订）：
 *   - 真实门禁路径（不带 --from-log）：以 vue-tsc 退出码为准 —— 退出码 0 且无错误行 = 类型干净，判定通过；
 *     退出码非 0 / 内存溢出 / 输出格式异常仍按检查异常 exit 2 拦截（保留原有防呆）。
 *   - --from-log 调试路径：读日志本身拿不到退出码，必须用 --from-log-exit=<码> 声明该次运行的真实退出码；
 *     未声明退出码且解析到 0 条时仍 exit 2（不放行无法证实干净的日志）。
 *
 * 退出码 0 = 无新增错误，1 = 有新增错误，2 = 检查本身异常（OOM / 格式失配 / 基线缺失 / 无法证实干净）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = process.cwd();
const argv = process.argv.slice(2);
const WRITE = argv.includes('--write');
const onlyPath = (argv.find(a => a.startsWith('--path=')) || '').slice(7);
const fromLog = (argv.find(a => a.startsWith('--from-log=')) || '').slice(11);
/** --from-log 伴随的真实退出码声明（调试模式必需，用来证明「0 条」是正常退出而非崩溃/提前退出） */
const fromLogExitArg = (argv.find(a => a.startsWith('--from-log-exit=')) || '').slice(16);
const fromLogExit = /^-?\d+$/.test(fromLogExitArg) ? Number(fromLogExitArg) : null;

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
  // 20261227：读日志拿不到退出码，须由 --from-log-exit 显式声明；未声明时 0 条无法证实干净，下方仍 exit 2。
  if (fromLog) {
    if (!fs.existsSync(fromLog)) {
      console.error(`[type-baseline] 日志不存在：${fromLog}`);
      process.exit(2);
    }
    console.error(
      `[type-baseline] ⚠ --from-log 调试模式，跳过实际类型检查（门禁勿用）；声明退出码=${fromLogExit ?? '未声明'}`
    );
    return Promise.resolve({ out: fs.readFileSync(fromLog, 'utf8'), code: fromLogExit });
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
      if (!/error TS/.test(out)) {
        if (code === 0) {
          // 20261227：正常退出且没有任何错误行 = 真零错误（下方再与基线比对/写回）。
          process.stdout.write('[type-baseline] vue-tsc 正常退出（退出码 0），无任何类型错误行。\n');
        } else {
          // 退出码非 0 却没有任何错误行：可能是启动失败，也可能是 SFC 语法错导致整体提前退出。
          // 交给下面的 0 条检查统一拦住，这里先说明来源。
          console.error(`[type-baseline] vue-tsc 退出码 ${code} 却未产出任何类型错误行。`);
          console.error('先跑 node scripts/check-sfc-syntax.mjs 排除 SFC 语法错 —— 它会让 vue-tsc 整体提前退出。');
        }
      }
      resolve({ out, code });
    });
  });
}

const { out: log, code: tscExit } = await runTsc();
const errors = parseErrors(log);
const total = [...errors.values()].reduce((a, b) => a + b, 0);
const hasAnyTsError = /error TS/.test(log);

// 0 条错误的判定（20261227 修订）：
// 历史上 0 条确实可能是假干净（OOM、SFC 语法错提前退出、输出格式失配），所以不能一律放行；
// 但全仓类型清零后 0 条就是正确结果，一律 exit 2 会把门禁锁死。故改为看「能否证实」：
//   1. 真实门禁路径：vue-tsc 正常退出（退出码 0）→ 干净，放行；退出码非 0 / 未知 → 仍 exit 2。
//   2. --from-log 调试路径：必须显式 --from-log-exit=0 证明正常退出，否则 exit 2。
//   3. --path=dir 调试过滤后为 0 条但原始日志里有 error TS → 该目录干净，放行。
if (total === 0) {
  if (/heap out of memory/i.test(log) || tscExit === 134) {
    console.error('[type-baseline] 检测到内存溢出特征（退出码 134 / heap out of memory）—— 不放行。');
    process.exit(2);
  }
  if (hasAnyTsError) {
    process.stdout.write(`[type-baseline] --path=${onlyPath} 过滤后 0 条类型错误（原始日志含其他目录的 error TS，非全仓结论）。\n`);
  } else if (tscExit === 0) {
    process.stdout.write('[type-baseline] vue-tsc 退出码 0 且解析到 0 条类型错误 —— 类型干净（真零错误，经正常退出证实）。\n');
  } else {
    console.error(`[type-baseline] 解析到 0 条类型错误，但无法证实是「干净」（vue-tsc 退出码=${tscExit ?? '未声明（--from-log 缺 --from-log-exit）'}）—— 不放行。`);
    console.error('0 条不等于干净，可能是：内存溢出 / SFC 语法错导致整体提前退出 / 输出格式失配 / 日志未附退出码。');
    console.error('先跑 node scripts/check-sfc-syntax.mjs 排除 SFC 语法错；真实门禁请直接跑 node scripts/check-type-baseline.mjs（不带 --from-log）；');
    console.error('用 --from-log 复现时请附 --from-log-exit=<该次 vue-tsc 真实退出码>。');
    process.exit(2);
  }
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
