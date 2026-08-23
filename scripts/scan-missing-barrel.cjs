/* eslint-disable no-console */
/**
 * 扫描「相对路径导入一个目录，但该目录缺少 index.* barrel 文件」的情况。
 * 例如: import { A, B } from './components';  而 ./components/ 下没有 index.ts
 *
 * 输出待补齐的 barrel 清单（含目录内 .vue 文件与导入语句实际需要的具名导出），
 * 便于按项目惯例（export { default as X } from './X.vue'）补齐。
 *
 * 用法:
 *   node scripts/scan-missing-barrel.cjs        # 只报告
 *   node scripts/scan-missing-barrel.cjs --fix  # 自动生成缺失的 index.ts
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DO_FIX = process.argv.includes('--fix');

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

const INDEX_CANDIDATES = ['index.ts', 'index.tsx', 'index.js', 'index.jsx', 'index.vue', 'index.mjs'];

// import { A, B } from './xxx';  /  import A from './xxx';  /  import type {...} from './xxx'
const IMPORT_RE = /import\s+(type\s+)?(\{[^}]*\}|[A-Za-z_$][\w$]*)\s+from\s+['"](\.[^'"]*)['"]/g;

/** dir -> { importers:Set, names:Set } */
const missing = new Map();

for (const file of walk(SRC)) {
  const src = fs.readFileSync(file, 'utf8');
  let m;
  IMPORT_RE.lastIndex = 0;

  while ((m = IMPORT_RE.exec(src)) !== null) {
    const [, isType, binding, spec] = m;
    if (isType) continue; // type-only 导入通常指向 types.ts，另行处理
    if (/\.(vue|ts|tsx|js|jsx|mjs|json|css|scss|svg|png)$/.test(spec)) continue;

    const target = path.resolve(path.dirname(file), spec);
    if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) continue;
    if (INDEX_CANDIDATES.some(f => fs.existsSync(path.join(target, f)))) continue;

    // 同名文件优先于同名目录（Node/Vite 解析顺序：./api.ts 先于 ./api/index.ts）
    // 例: eBook/api.ts 与 eBook/api/ 并存时，'./api' 解析到 api.ts，不算缺 barrel
    const SIBLING_EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.vue'];
    if (SIBLING_EXTS.some(ext => fs.existsSync(target + ext))) continue;

    const key = target;
    if (!missing.has(key)) missing.set(key, { importers: new Set(), names: new Set() });
    const rec = missing.get(key);
    rec.importers.add(path.relative(ROOT, file).replace(/\\/g, '/'));

    if (binding.startsWith('{')) {
      for (const raw of binding.slice(1, -1).split(',')) {
        const name = raw.trim().split(/\s+as\s+/)[0].trim();
        if (name && !name.startsWith('type ')) rec.names.add(name);
      }
    } else {
      rec.names.add(binding.trim());
    }
  }
}

let created = 0;

for (const [dir, rec] of missing) {
  const relDir = path.relative(ROOT, dir).replace(/\\/g, '/');
  const vueFiles = fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.vue'))
    .map(f => f.replace(/\.vue$/, ''));

  console.log(`\n${relDir}  (缺 index.ts)`);
  console.log(`  importers : ${[...rec.importers].join(', ')}`);
  console.log(`  需要导出   : ${[...rec.names].join(', ')}`);
  console.log(`  目录内 SFC : ${vueFiles.join(', ') || '(无)'}`);

  const resolvable = [...rec.names].filter(n => vueFiles.includes(n));
  const unresolvable = [...rec.names].filter(n => !vueFiles.includes(n));
  if (unresolvable.length > 0) console.log(`  !! 无对应 SFC: ${unresolvable.join(', ')}`);

  if (DO_FIX && resolvable.length > 0 && unresolvable.length === 0) {
    const lines = [
      '/**',
      ` * ${path.basename(path.dirname(dir))} 组件导出`,
      ' */',
      ...resolvable.map(n => `export { default as ${n} } from './${n}.vue';`),
      ''
    ];
    fs.writeFileSync(path.join(dir, 'index.ts'), lines.join('\n'), 'utf8');
    console.log(`  => 已生成 ${relDir}/index.ts`);
    created += 1;
  }
}

console.log(`\n---\n缺 barrel 的目录数: ${missing.size}`);
console.log(DO_FIX ? `已生成 index.ts: ${created}` : 'Dry-run only. 加 --fix 生成。');
