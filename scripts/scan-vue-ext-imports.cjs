/* eslint-disable no-console */
/**
 * 扫描并修复「相对路径导入 .vue 组件但缺失扩展名」的问题。
 *
 * 两类形态：
 *   A) import { Foo } from './components/Foo';   → 具名导入 + 缺扩展名（SFC 是默认导出，必然失败）
 *   B) import Foo from './components/Foo';       → 默认导入 + 缺扩展名（当前 Vite resolve 配置下失败）
 *
 * 仅当目标路径 + '.vue' 实际存在、且不存在同名 .ts/.tsx/.js/index.* 时才改写，避免误伤。
 *
 * 用法:
 *   node scripts/scan-vue-ext-imports.cjs        # 只报告
 *   node scripts/scan-vue-ext-imports.cjs --fix  # 报告并修复
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DO_FIX = process.argv.includes('--fix');

/** 递归收集 .vue / .ts / .tsx 源文件 */
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walk(abs, out);
    } else if (/\.(vue|ts|tsx)$/.test(entry.name)) {
      out.push(abs);
    }
  }
  return out;
}

/** 判断该无扩展名相对路径是否应当补 .vue */
function shouldAppendVue(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);

  // 已有其它可解析形式时不动它
  const rivals = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json'];
  if (rivals.some(ext => fs.existsSync(base + ext))) return false;
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
    const hasIndex = ['index.ts', 'index.tsx', 'index.js', 'index.vue'].some(f => fs.existsSync(path.join(base, f)));
    if (hasIndex) return false;
  }

  return fs.existsSync(`${base}.vue`);
}

const IMPORT_RE = /^(\s*)import\s+(\{[^}]*\}|[A-Za-z_$][\w$]*)\s+from\s+(['"])(\.[^'"]*?)\3;?\s*$/gm;

const findings = [];
let fixedFiles = 0;

for (const file of walk(SRC)) {
  const src = fs.readFileSync(file, 'utf8');
  let next = src;
  const local = [];

  next = next.replace(IMPORT_RE, (full, indent, binding, quote, spec) => {
    // 已带扩展名的跳过
    if (/\.(vue|ts|tsx|js|jsx|mjs|json|css|scss|svg|png)$/.test(spec)) return full;
    if (!shouldAppendVue(file, spec)) return full;

    const isNamed = binding.startsWith('{');
    // 具名导入需要转成默认导入：取花括号内第一个标识符作为默认名
    let newBinding = binding;
    if (isNamed) {
      const inner = binding.slice(1, -1).trim();
      const first = inner.split(',')[0].trim().split(/\s+as\s+/).pop().trim();
      if (!first || /^type\b/.test(inner)) return full; // type-only 导入不动
      newBinding = first;
    }

    const rebuilt = `${indent}import ${newBinding} from ${quote}${spec}.vue${quote};`;
    local.push({
      kind: isNamed ? 'named→default + .vue' : 'append .vue',
      from: full.trim(),
      to: rebuilt.trim()
    });
    return rebuilt;
  });

  if (local.length > 0) {
    findings.push({ file: path.relative(ROOT, file).replace(/\\/g, '/'), items: local });
    if (DO_FIX) {
      fs.writeFileSync(file, next, 'utf8');
      fixedFiles += 1;
    }
  }
}

for (const f of findings) {
  console.log(`\n${f.file}`);
  for (const it of f.items) {
    console.log(`  [${it.kind}]`);
    console.log(`    - ${it.from}`);
    console.log(`    + ${it.to}`);
  }
}

console.log(`\n---\nFiles with issues: ${findings.length}`);
console.log(`Total import statements: ${findings.reduce((n, f) => n + f.items.length, 0)}`);
console.log(DO_FIX ? `Files rewritten: ${fixedFiles}` : 'Dry-run only. Re-run with --fix to apply.');
