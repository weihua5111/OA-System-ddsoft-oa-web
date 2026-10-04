/**
 * SFC 语法门禁：找出 @vue/compiler-sfc 会放过的模板损坏。
 *
 * 为什么要单独一道：
 * - `@vue/compiler-sfc` 对「属性值里析出裸露的 `]`」这类损坏只报部分错误，
 *   甚至完全不报，误判成「已修好」。真正的暴露面在下游：
 *   vue-tsc 解析到 SFC 语法错会整体提前退出，后续文件全部不再检查，
 *   于是「全仓 typecheck 通过」变成不可信的结论（2026-10-04 实际踩过）。
 * - ESLint 的 `vue/no-parsing-error` 能稳定报出，但它是 pre-commit 钩子的一部分，
 *   存量债太多时会被淹没。这里用 vue-eslint-parser 独立跑一遍，零误报、可单独门禁。
 *
 * 用法：
 *   node scripts/check-sfc-syntax.mjs                # 扫 src 全量
 *   node scripts/check-sfc-syntax.mjs a.vue b.vue    # 只查指定文件
 *
 * 退出码 0 = 通过，1 = 有语法错误（可直接用作门禁）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { parse: parseSfc } = require('@vue/compiler-sfc');
const { parse: parseTemplate } = require('vue-eslint-parser');
const espree = require('espree');

const root = process.cwd();
const args = process.argv.slice(2);

/** 递归收集 .vue 文件 */
function collectVueFiles(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) collectVueFiles(p, out);
    else if (name.endsWith('.vue')) out.push(p);
  }
  return out;
}

const files = args.length
  ? args.map(f => path.resolve(root, f))
  : collectVueFiles(path.join(root, 'src'));

const problems = [];

/**
 * 单文件校验。走两套解析器：
 * 1. compiler-sfc 抓整体结构（块未闭合、script setup 提前闭合等）
 * 2. vue-eslint-parser 只喂 <template> 段，抓属性值里的非法表达式
 *    —— .vue 整体传给它会因 lang="ts" 的 script 段报大量假错，所以只取模板。
 */
function checkFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(root, file);

  try {
    const r = parseSfc(src, { filename: file });
    for (const e of r.errors || []) {
      problems.push({ file: rel, where: 'sfc', msg: e.message || String(e) });
    }
  } catch (e) {
    problems.push({ file: rel, where: 'sfc', msg: e.message });
  }

  const tpl = src.match(/<template>[\s\S]*?<\/template>/);
  if (!tpl) return;
  try {
    const r = parseTemplate(tpl[0], { parser: espree, ecmaVersion: 2022, sourceType: 'script' });
    for (const e of r.errors || []) {
      problems.push({ file: rel, where: 'tpl', msg: e.message });
    }
  } catch (e) {
    problems.push({ file: rel, where: 'tpl', msg: e.message });
  }
}

for (const f of files) {
  if (!fs.existsSync(f)) {
    problems.push({ file: path.relative(root, f), where: 'io', msg: '文件不存在' });
    continue;
  }
  try {
    checkFile(f);
  } catch (e) {
    problems.push({ file: path.relative(root, f), where: 'io', msg: e.message });
  }
}

for (const p of problems) {
  console.log(`[${p.where}] ${p.file}\n    ${p.msg}`);
}

if (problems.length) {
  console.log(`\nSFC 语法错误 ${problems.length} 处（${files.length} 个文件）。`);
  console.log('这类损坏会让 vue-tsc 提前退出、后续文件不再检查，必须先修掉。');
  process.exit(1);
}

console.log(`SFC 语法检查通过（${files.length} 个文件）。`);
