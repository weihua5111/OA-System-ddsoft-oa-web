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
const { parse: parseSfc, compileScript, compileTemplate } = require('@vue/compiler-sfc');

/**
 * compileScript 在 script 里有 `import type` 时需要读盘解析类型。
 * @vue/compiler-sfc 3.5 起要求显式传 fs（不再直接用 node:fs），不传会报
 * "No fs option provided to compileScript in non-Node environment"。
 */
const fsCompilerFs = {
  fileExists: p => fs.existsSync(p),
  readFile: p => {
    try {
      return fs.readFileSync(p, 'utf8');
    } catch {
      return undefined;
    }
  },
  realpath: p => {
    try {
      return fs.realpathSync(p);
    } catch {
      return p;
    }
  }
};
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

  // 20261013-chenweihua：专查「v-if 链被模板里的 CSS 风格注释打断」。
  //
  // 为什么单独加：@vue/compiler-sfc 的 parse() **不报**这个问题（parse 通过、
  // compileTemplate 才报），而 vitest 与 ESLint 主门禁都不跑模板编译，
  // 所以它在本地全绿、只在 dev server 上炸成「模块 500 + 预览页整块白屏」。
  // 实测：模板里把 <!-- --> 写成 /* */ 放在 v-if 链中间，
  // 编译报 14 处 "v-else-if has no adjacent v-if"，DomNode.vue 整个模块 500。
  try {
    const d = parseSfc(src, { filename: file }).descriptor;
    if (d.template) {
      const r = compileTemplate({
        source: d.template.content,
        filename: file,
        id: 'sfc-syntax-gate'
      });
      for (const e of r.errors || []) {
        const msg = typeof e === 'string' ? e : e.message;
        const line = typeof e === 'object' && e.loc ? e.loc.start.line : '?';
        problems.push({
          file: rel,
          where: 'tpl',
          msg: `模板编译失败（第 ${line} 行）: ${msg}。常见原因：v-if 链中混入了 CSS 风格注释，Vue 模板只认 HTML 注释。`
        });
      }
    }
    // script 块同样要编译一次：20261013-chenweihua 实测 dev server 报
    // 「Expected \」定位到 3124 行，而源码经 compileScript 实测 0 错误 ——
    // 也就是说这处报错只存在于 Vite 的陈旧 transform 缓存里。
    // 门禁补上 compileScript 是为了以后区分「源码真错」与「缓存假错」，
    // 否则每次都得手工写探针才能判断。
    // ⚠️ 必须传 fs 选项：script 里有 `import type` 时编译器要读文件解析类型，
    // 不传会报 "No fs option provided ... in non-Node environment"（工具噪音，非源码问题）。
    if (d.script || d.scriptSetup) {
      try {
        compileScript(d, { id: 'sfc-syntax-gate', fs: fsCompilerFs });
      } catch (e) {
        const msg = String(e.message || '');
        // 「需要 fs 但没给」是工具能力问题不是源码问题，不报
        if (!/No fs option provided|fs option/.test(msg)) {
          problems.push({ file: rel, where: 'script', msg: `script 编译失败: ${msg}` });
        }
      }
    }
  } catch (e) {
    problems.push({ file: rel, where: 'tpl', msg: `模板编译异常: ${e.message}` });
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
