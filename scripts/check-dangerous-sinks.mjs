/**
 * 危险汇点基线门禁（20261114 开源前独立安全审计 L5）。
 *
 * 背景：`src/` 下现存 118 处渲染/求值汇点（v-html 98 / innerHTML 13 /
 * document.write 6 / new Function 1，分布在 86 个文件；`packages/` 同口径为 0，
 * 故扫描范围只覆盖 `src/`）。这些是长期维护面，不可能一次清零，但不能继续增长——
 * XSS 与任意代码执行几乎都是新代码在这些汇点上直接拼接用户内容引入的。
 * 上面这组数字由本脚本口径实测得出（2026-12-03），不是估计：改统计口径时同步更新。
 *
 * 做法：按「文件 → 计数」建基线（scripts/dangerous-sinks-baseline.json），
 * 任何文件计数高于基线即失败；低于基线（有人清理了）只提示，并把
 * `--write` 后的新基线纳入提交即可。这样：
 *   - 新增汇点 → 红，逼开发者显式确认；
 *   - 存量清理 → 允许并鼓励，基线自动下调。
 *
 * 统计口径（刻意只认「渲染/求值」型汇点，不误伤普通字符串拼接）：
 *   v-html 指令、innerHTML/outerHTML 赋值、insertAdjacentHTML、
 *   document.write、eval(、new Function(。
 * 已统一走 sanitizeHtml / safeEvaluator 的文件同样计数——门禁只保证「不再增加」。
 *
 * 用法：
 *   node scripts/check-dangerous-sinks.mjs          # 校验
 *   node scripts/check-dangerous-sinks.mjs --write  # 更新基线
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const srcDir = resolve(root, 'src');
const baselinePath = resolve(root, 'scripts/dangerous-sinks-baseline.json');

const PATTERNS = [
  { name: 'v-html', re: /\bv-html\s*=/g },
  { name: 'innerHTML', re: /\.(?:inner|outer)HTML\s*=/g },
  { name: 'insertAdjacentHTML', re: /insertAdjacentHTML\s*\(/g },
  { name: 'document.write', re: /document\.write(?:ln)?\s*\(/g },
  { name: 'eval', re: /(?<![\w.$])eval\s*\(/g },
  { name: 'new Function', re: /new\s+Function\s*\(/g }
];

const SKIP_DIR = new Set(['node_modules', 'dist', '.git', '__snapshots__']);

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIR.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(?:ts|tsx|vue|js|jsx)$/.test(entry) && !entry.endsWith('.spec.ts') && !entry.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

/** 注释行不计：注释里的 `v-html` / `new Function` 是说明文字，不是汇点 */
function countInFile(file) {
  const lines = readFileSync(file, 'utf8').split('\n');
  let count = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('*') || trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('<!--')) continue;
    for (const { re } of PATTERNS) {
      re.lastIndex = 0;
      count += (line.match(re) || []).length;
    }
  }
  return count;
}

const current = {};
for (const file of walk(srcDir)) {
  const count = countInFile(file);
  if (count > 0) current[relative(root, file).replace(/\\/g, '/')] = count;
}

const total = Object.values(current).reduce((a, b) => a + b, 0);

if (process.argv.includes('--write')) {
  const sorted = Object.fromEntries(Object.entries(current).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(
    baselinePath,
    `${JSON.stringify({ total, files: sorted }, null, 2)}\n`
  );
  console.log(`[check-sinks] 基线已更新：${Object.keys(sorted).length} 个文件 / ${total} 处`);
  process.exit(0);
}

if (!existsSync(baselinePath)) {
  console.error('[check-sinks] 缺少基线文件，先执行：node scripts/check-dangerous-sinks.mjs --write');
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const baseFiles = baseline.files || {};
const regressions = [];

for (const [file, count] of Object.entries(current)) {
  const before = baseFiles[file] ?? 0;
  if (count > before) regressions.push(`${file}: ${before} → ${count}`);
}

const cleaned = Object.entries(baseFiles)
  .filter(([file, count]) => (current[file] ?? 0) < count)
  .map(([file, count]) => `${file}: ${count} → ${current[file] ?? 0}`);

if (regressions.length) {
  console.error('[check-sinks] 危险汇点数量增加，已阻止：');
  for (const item of regressions) console.error(`  - ${item}`);
  console.error('');
  console.error('新增 v-html / innerHTML / eval / new Function 前请确认：');
  console.error('  1) 渲染内容是否来自用户或后端？是 → 必须走 src/utils/sanitizeHtml.ts 消毒；');
  console.error('  2) 是否真的需要动态求值？是 → 优先 src/utils/safeEvaluator.ts 受限求值；');
  console.error('  3) 确认安全后，用 `pnpm check:sinks:write` 更新基线并在提交说明里解释原因。');
  process.exit(1);
}

if (cleaned.length) {
  console.log(`[check-sinks] 有 ${cleaned.length} 个文件的汇点被清理（基线可下调）：`);
  for (const item of cleaned.slice(0, 10)) console.log(`  - ${item}`);
  console.log('  执行 `pnpm check:sinks:write` 固化新基线。');
}

console.log(`[check-sinks] 通过：${Object.keys(current).length} 个文件 / ${total} 处（基线 ${baseline.total}）`);
