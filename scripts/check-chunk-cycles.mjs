#!/usr/bin/env node
/**
 * 构建产物分片循环依赖自检
 *
 * 用法：
 *   node scripts/check-chunk-cycles.mjs            # 检查 dist/assets
 *   node scripts/check-chunk-cycles.mjs dist       # 指定目录
 *
 * 为什么需要它：
 *   Vite/Rollup 的 manualChunks 是「人为把模块归组到分片」。
 *   如果 A 组里的模块和 B 组里的模块互相依赖（哪怕只是共用一个 CJS 互操作辅助函数），
 *   Rollup 仍会把它们切成两个分片并互相 import → 形成 chunk 级循环依赖。
 *
 *   浏览器端表现：所有静态资源都 200，但页面卡在「正在加载应用」，
 *   Console 报 ReferenceError: Cannot access 'X' before initialization（TDZ）。
 *   这种问题**部署层面完全看不出异常**，只有跑过一次浏览器才知道，
 *   所以应该在打包后、推镜像前用本脚本拦一道。
 *
 * 退出码：0 = 没有循环依赖；1 = 有（阻断发布）
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const distDir = path.resolve(process.argv[2] || 'dist', 'assets');

if (!fs.existsSync(distDir)) {
  console.error(`找不到产物目录：${distDir}\n先执行 pnpm build 再运行本脚本。`);
  process.exit(1);
}

const files = fs.readdirSync(distDir).filter(f => f.endsWith('.js'));

// 建图：chunk → 它 import 的 chunk 集合
const graph = new Map();
const importRe = /(?:^|[;\n])import\s*(?:[^"']*?from\s*)?"\.\/([^"]+\.js)"/g;
for (const file of files) {
  const src = fs.readFileSync(path.join(distDir, file), 'utf8');
  const deps = new Set();
  let m;
  while ((m = importRe.exec(src))) deps.add(m[1]);
  graph.set(file, deps);
}

// DFS 找环
const cycles = [];
const done = new Set();
function dfs(node, stack) {
  const idx = stack.indexOf(node);
  if (idx >= 0) {
    cycles.push(stack.slice(idx).concat(node));
    return;
  }
  if (done.has(node)) return;
  for (const dep of graph.get(node) || []) dfs(dep, stack.concat(node));
  done.add(node);
}
for (const file of files) dfs(file, []);

console.log(`产物分片数：${files.length}`);

if (!cycles.length) {
  console.log('PASS  没有发现分片级循环依赖');
  process.exit(0);
}

const uniq = new Map();
for (const cycle of cycles) {
  const key = [...cycle].sort().join('|');
  if (!uniq.has(key)) uniq.set(key, cycle);
}

console.error(`FAIL  发现 ${uniq.size} 组分片循环依赖：`);
for (const [, cycle] of uniq) console.error(`  ${cycle.join(' -> ')}`);
console.error(
  '\n处理方向：让互相依赖的两组模块落进同一个分片，' +
    '或把跨组共用的共享模块（如 Vite 的 \\0commonjsHelpers.js）单独拆成一个无依赖的小分片。'
);
process.exit(1);
