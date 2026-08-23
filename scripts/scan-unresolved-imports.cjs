/**
 * 全量扫描 src/ 下无法解析的相对导入（仅模块导入，忽略资源文件）
 * 用法: node scripts/scan-unresolved-imports.cjs [--fix]
 * --fix 时自动用 --report 中给出的候选（无自动候选时只报告）
 */
const fs = require('fs');
const path = require('path');

const SRC = path.resolve('src');
const MODULE_EXT = ['.vue', '.ts', '.js', '.mjs', '.d.ts'];
const SKIP_EXT = /\.(png|jpe?g|gif|svg|webp|ico|css|scss|less|json|woff2?|ttf|eot|mp4|webm|wasm)$/;

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      if (f === 'node_modules' || f === '.git') continue;
      walk(p);
    } else if (/\.(vue|ts|js|mjs)$/.test(f) && !f.endsWith('.d.ts.map')) {
      files.push(p);
    }
  }
})(SRC);

function resolveSpec(fromDir, rawSpec) {
  // 去掉 ?query/#hash（如 flowable.json?raw）
  const spec = rawSpec.split('?')[0].split('#')[0];
  if (SKIP_EXT.test(spec)) return 'ASSET';
  const base = spec.replace(/\.(vue|ts|js|mjs)$/, '');
  // 1) 精确带扩展名
  for (const ext of ['', ...MODULE_EXT]) {
    const cand = path.resolve(fromDir, base + ext);
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand;
  }
  // 2) 目录 barrel
  const dir = path.resolve(fromDir, base);
  if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return 'DIR';
  return null;
}

let broken = 0;
const issues = [];
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const re = /(?:from\s+|import\s*\()\s*['"](\.[^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) {
    const spec = m[1];
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const r = resolveSpec(path.dirname(f), spec);
      if (r === null) {
        issues.push({ file: f, spec });
        console.log(`BROKEN ${f}  ->  ${spec}`);
        broken++;
      }
    }
  }
}
console.log(`\ntotal broken imports: ${broken}`);

// --fix：仅对存在唯一候选（同级/上级存在同名 .vue/.ts 变体）的情况自动修复，防止误改
if (process.argv.includes('--fix')) {
  let fixed = 0;
  for (const it of issues) {
    const dir = path.dirname(it.file);
    const base = path.basename(it.spec).replace(/\.(vue|ts|js|mjs)$/, '');
    // 候选：兄弟目录（同父级的其他子目录）或父目录中同名文件
    const candidates = [];
    for (const ext of ['.vue', '.ts', '.js']) {
      const sameDir = path.resolve(dir, base + ext);
      if (fs.existsSync(sameDir)) candidates.push(sameDir);
      const parentDir = path.resolve(dir, '..');
      const parentCand = path.resolve(parentDir, base + ext);
      if (fs.existsSync(parentCand)) candidates.push(parentCand);
    }
    if (candidates.length === 1) {
      const rel = './' + path.relative(dir, candidates[0]).split(path.sep).join('/');
      const src = fs.readFileSync(it.file, 'utf8');
      const pat = new RegExp(`(['"])${it.spec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1`);
      if (pat.test(src)) {
        const fixedSrc = src.replace(pat, `$1${rel}$1`);
        fs.writeFileSync(it.file, fixedSrc);
        console.log(`FIXED ${it.file}  ${it.spec} -> ${rel}`);
        fixed++;
      }
    }
  }
  console.log(`\nauto-fixed: ${fixed} / ${issues.length}`);
}
