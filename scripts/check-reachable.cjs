/**
 * 可达性分析：从路由注册/入口出发，BFS 找出哪些 .vue/.ts 文件在构建图中
 * 用于区分"在用文件（需修复导入）"与"死文件（可删除）"
 * 用法: node scripts/check-reachable.cjs <file...>   输出每个文件是否可达
 */
const fs = require('fs');
const path = require('path');

const SRC = path.resolve('src');

// 入口：elegant/imports.ts 中所有 import、routes/index.ts、extended-views.ts、main.ts
const ENTRY_FILES = [
  'src/main.ts',
  'src/App.vue',
  'src/router/elegant/imports.ts',
  'src/router/elegant/routes.ts',
  'src/store/modules/route/extended-views.ts'
];

const ALIAS = '@'; // -> src

function resolve(fromFile, spec) {
  const fromDir = path.dirname(fromFile);
  let p;
  if (spec.startsWith('@/') || spec.startsWith('@')) {
    p = path.resolve(SRC, spec.replace(/^@\//, ''));
  } else if (spec.startsWith('.')) {
    p = path.resolve(fromDir, spec);
  } else {
    return null; // node_modules 或裸导入，跳过
  }
  p = p.split('?')[0];
  const candidates = [p, p + '.vue', p + '.ts', p + '.js', p + '.tsx', p + '.jsx', p + '/index.vue', p + '/index.ts'];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

function collectImports(file) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  const re = /(?:from\s+|import\s*\()\s*['"]([^'"]+)['"]/g;
  let m;
  while ((m = re.exec(src))) out.push(m[1]);
  return out;
}

// BFS
const visited = new Set();
const queue = [];
for (const f of ENTRY_FILES) {
  if (fs.existsSync(f)) { queue.push(f); visited.add(f); }
}
while (queue.length) {
  const cur = queue.shift();
  for (const spec of collectImports(cur)) {
    const target = resolve(cur, spec);
    if (target && !visited.has(target)) { visited.add(target); queue.push(target); }
  }
}

const targets = process.argv.slice(2);
for (const t of targets) {
  const abs = path.resolve(t);
  console.log((visited.has(abs) ? 'REACHABLE  ' : 'UNREACHABLE') + '  ' + t);
}
console.log(`\ngraph size: ${visited.size} files`);
