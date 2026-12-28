#!/usr/bin/env node
/**
 * ESM 具名导入 / 导出 静态自检（把 rollup 的链接错误提前到秒级）
 *
 * 用法：
 *   node scripts/check-named-exports.mjs                  # 扫 src/
 *   node scripts/check-named-exports.mjs src packages     # 指定目录
 *   node scripts/check-named-exports.mjs --quiet          # 只打印结论
 *   node scripts/check-named-exports.mjs --verbose        # 连提示条目一起列出
 *
 * 为什么需要它（2026-10-30 的真实事故）：
 *   SnailJobLog.vue 写了 `import { fetchBatchDeleteSnailJobLog } from '@/service/api/monitor/snailjob'`，
 *   而 snailjob.ts 里根本没有这个函数。这类错误的表现是：
 *     - pnpm dev 不报：Vite dev 用 esbuild 逐文件转译，不做跨模块链接；而且该页面
 *       在路由别名注册前一直是 404，模块从未被加载，浏览器原生的
 *       "does not provide an export named ..." 也就永远不会触发。
 *     - 只有 pnpm build 走到 rollup 的静态链接阶段才报 `X is not exported by Y`，
 *       此时前面近 5 分钟的构建全白跑。
 *   本脚本用纯文本解析复刻 rollup 的这两类链接检查，几秒给出同样的错误，
 *   让问题在写代码的当天暴露，而不是等到发布构建。
 *
 * 检查两类（严格对应 rollup 的报错，不做超出构建语义的判断）：
 *   1. UNRESOLVED     —— 相对/别名路径指向的文件不存在（rollup: Could not resolve）
 *   2. MISSING_EXPORT —— 具名导入在目标模块的导出集里找不到（rollup: X is not exported by）
 *
 * 分级（决定要不要阻断）：扫描范围是整个 src/，比 rollup 的构建图大得多，
 * 因此结果分三档，只有第一档参与退出码：
 *   [XXX]            阻断 —— 文件在构建图内（从 index.html → src/main.ts 可达）且引用被用到
 *   [XXX(未使用)]    提示 —— esbuild 会擦除 TS 里没被用到的具名导入，rollup 根本看不到
 *   [XXX(死文件)]    提示 —— 文件没有任何入口能 import 到它，是地雷但不是当前的构建错误
 *   历史遗留的死代码有几百条，若不分级，门禁第一天就红成一片、直接作废。
 *
 * 为了不产生误报，以下情形故意不检查（与 rollup / esbuild 的实际行为一致）：
 *   - `import type` 与行内 `type X`：编译期擦除，根本不进构建图，归 vue-tsc / IDE 管。
 *   - 裸包名（node_modules）：解析要看 package.json 的 exports/browser 字段，超出本脚本能力。
 *   - 只存在 `xxx.d.ts` 的目标：纯类型模块，值导入被 esbuild 擦除后不报错。
 *   - default 导入：rollup 对缺失 default 只告警不中断，且 .vue 的 default 由编译器合成。
 *   - 静态资源（svg/css/json…）：由 vite 插件处理，只查文件是否存在，不查导出。
 *   - 目标模块含 `export * from '裸包名'` 这类无法穷举的导出集：结论给 unknown，不报。
 *
 * 退出码：0 = 干净；1 = 有问题（可直接当门禁）
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const repoRoot = path.resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const quiet = argv.includes('--quiet');
const verbose = argv.includes('--verbose');
const roots = argv.filter(a => !a.startsWith('-'));

/** 参与解析的源码扩展名（与 vite resolve.extensions 的常用集一致） */
const CODE_EXT = ['.ts', '.tsx', '.vue', '.js', '.jsx', '.mjs', '.cjs'];
/** 静态资源扩展名：只查存在性 */
const ASSET_EXT = ['.json', '.css', '.scss', '.sass', '.less', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.woff', '.woff2', '.mp3'];
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage', 'public']);
/** 测试文件不是运行时模块（由 vitest 自己解析） */
const SKIP_FILE_RE = /(\.spec\.|\.test\.|__tests__[\\/])/;

const UNIT = '\u0001'; // 掩码占位符

// 1. 源码掩码
//    把注释、字符串内容、模板串内容、正则字面量内容替换成等长的
// UNIT / 空格，保证偏移量与原文件逐字符对齐（换行原样保留），
//    这样 match.index 可以直接算行号、也能回原文件按偏移切片取路径。
//
//    这一步是误报的关键防线：早期版本用简单正则剥注释，结果
//    `import.meta.glob('/src/assets/svg-icon/*.svg')` 里的 `/*`
//    被当成块注释起点，把它之后的整个文件都"注释掉"了。

/** 判断 `/` 是正则字面量起点还是除号：看前一个有效字符 */
const REGEX_OK_PREV = /[=(,:[!&|?{};+\-*~^%<>]$/;
/**
 * 20261227：这些关键字（或语句位置关键字）后面出现的 `/` 一定是正则字面量起点。
 * 旧实现只看前一个非空白字符（`return` 的 `n` 不在 REGEX_OK_PREV 里），
 * 导致 `return /["'\r\n]/.test(v)` 被当成除号，后半文件掩码整体错位、误报大批 MISSING_EXPORT。
 */
const REGEX_OK_KEYWORDS = new Set(['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof', 'do', 'else']);

function maskCode(src) {
  const out = src.split('');
  const n = src.length;
  let i = 0;
  let prevSig = '';
  let lastWord = '';
  const isIdentChar = ch => /[A-Za-z0-9_$]/.test(ch);
  /** 把 [from,to) 的内容字符变 UNIT（保留换行） */
  const blank = (from, to, ch) => {
    for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ch;
  };
  /** 跳过引号字符串（j 指向开引号），返回闭引号之后的索引；未闭合返回 n */
  function skipQuoted(j, q) {
    j++;
    while (j < n) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === q) return j + 1;
      j++;
    }
    return n;
  }
  /** 跳过正则字面量（j 指向起始 `/`），返回结束 `/` 之后的索引；遇换行视为非正则返回 -1 */
  function skipRegex(j) {
    let k = j + 1;
    let inClass = false;
    while (k < n) {
      const d = src[k];
      if (d === '\\') { k += 2; continue; }
      if (d === '[') inClass = true;
      else if (d === ']') inClass = false;
      else if (d === '/' && !inClass) return k + 1;
      else if (d === '\n') return -1;
      k++;
    }
    return -1;
  }
  function skipLineComment(j) {
    while (j < n && src[j] !== '\n') j++;
    return j;
  }
  function skipBlockComment(j) {
    j += 2;
    while (j < n && !(src[j] === '*' && src[j + 1] === '/')) j++;
    return Math.min(j + 2, n);
  }
  /** 当前位置能否开始正则字面量：前一个有效字符或前一个关键字 */
  function regexAllowed(p, word) {
    return REGEX_OK_PREV.test(p) || REGEX_OK_KEYWORDS.has(word);
  }
  /**
   * 扫模板字符串（start 指向开反引号），返回闭反引号索引（未闭合返回 n）。
   * 20261227：必须识别 `${ ... }` 表达式内的嵌套模板字符串 / 字符串 / 正则 / 注释 / 花括号，
   * 旧实现遇下一个未转义反引号即结束，嵌套模板会让掩码在字符串中途收尾，后续代码整体错位。
   */
  function scanTemplate(start) {
    let j = start + 1;
    while (j < n) {
      const d = src[j];
      if (d === '\\') { j += 2; continue; }
      if (d === '`') return j;
      if (d === '$' && src[j + 1] === '{') { j = scanTemplateExpr(j + 2); continue; }
      j++;
    }
    return n;
  }
  /** 扫 `${ ... }` 内表达式（j 指向 `${` 之后），返回与之匹配的 `}` 之后的索引 */
  function scanTemplateExpr(j) {
    let depth = 1;
    let p = '('; // 表达式开头保守视为可接正则
    let word = '';
    while (j < n) {
      const d = src[j];
      if (d === '/' && src[j + 1] === '/') { j = skipLineComment(j); continue; }
      if (d === '/' && src[j + 1] === '*') { j = skipBlockComment(j); continue; }
      if (d === '/') {
        if (regexAllowed(p, word)) {
          const e = skipRegex(j);
          if (e > 0) { j = e; p = '/'; word = ''; continue; }
        }
        p = '/'; word = ''; j++; continue;
      }
      if (d === '"' || d === "'") { j = skipQuoted(j, d); p = d; word = ''; continue; }
      if (d === '`') { j = Math.min(scanTemplate(j) + 1, n); p = '`'; word = ''; continue; }
      if (isIdentChar(d)) {
        let k = j;
        while (k < n && isIdentChar(src[k])) k++;
        word = src.slice(j, k);
        p = src[k - 1];
        j = k;
        continue;
      }
      if (d === '{') depth++;
      else if (d === '}') {
        depth--;
        if (depth === 0) return j + 1;
      }
      if (!/\s/.test(d)) { p = d; word = ''; }
      j++;
    }
    return n;
  }
  while (i < n) {
    const c = src[i];
    const nx = src[i + 1];
    if (c === '/' && nx === '/') {
      let j = i;
      while (j < n && src[j] !== '\n') out[j++] = ' ';
      i = j;
      continue;
    }
    if (c === '/' && nx === '*') {
      let j = i + 2;
      out[i] = ' ';
      out[i + 1] = ' ';
      while (j < n && !(src[j] === '*' && src[j + 1] === '/')) {
        if (src[j] !== '\n') out[j] = ' ';
        j++;
      }
      if (j < n) {
        out[j] = ' ';
        out[j + 1] = ' ';
      }
      i = j + 2;
      continue;
    }
    if (c === '`') {
      // 20261227：模板字符串整体掩码（含 ${} 内表达式），由 scanTemplate 正确定位闭反引号
      const end = scanTemplate(i);
      blank(i + 1, Math.min(end, n), UNIT);
      prevSig = '`';
      lastWord = '';
      i = Math.min(end + 1, n);
      continue;
    }
    if (c === '"' || c === "'") {
      const after = skipQuoted(i, c);
      const closeIdx = after <= n && src[after - 1] === c && after - 1 > i ? after - 1 : n;
      blank(i + 1, Math.min(closeIdx, n), UNIT);
      prevSig = c;
      lastWord = '';
      i = after;
      continue;
    }
    // 正则字面量：只在"这里不可能是除号"时按正则处理，避免 `a / b` 被误判
    if (c === '/' && regexAllowed(prevSig, lastWord)) {
      const after = skipRegex(i);
      if (after > 0) {
        blank(i + 1, after - 1, UNIT);
        prevSig = '/';
        lastWord = '';
        i = after;
        continue;
      }
    }
    if (isIdentChar(c)) {
      let k = i;
      while (k < n && isIdentChar(src[k])) k++;
      lastWord = src.slice(i, k);
      prevSig = src[k - 1];
      i = k;
      continue;
    }
    if (!/\s/.test(c)) {
      prevSig = c;
      lastWord = '';
    }
    i++;
  }
  return out.join('');
}

/** .vue：只保留 <script> 块的内容（模板/样式里的 `//`、`<img src="x">` 不是 JS） */
function maskVue(src) {
  const out = new Array(src.length).fill(' ');
  const re = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
  let m;
  let found = false;
  while ((m = re.exec(src))) {
    const start = m.index + m[0].indexOf('>') + 1;
    const end = m.index + m[0].lastIndexOf('<');
    const seg = maskCode(src.slice(start, end));
    for (let k = 0; k < seg.length; k++) out[start + k] = seg[k];
    found = true;
  }
  return found ? out.join('') : null;
}

/** 取掩码后位于 idx（引号处）的真实字面量：回原文件按偏移切片 */
function literalAt(code, src, quoteIdx) {
  const q = code[quoteIdx];
  if (q !== '"' && q !== "'" && q !== '`') return null;
  let end = quoteIdx + 1;
  while (end < code.length && code[end] === UNIT) end++;
  if (code[end] !== q) return null;
  return src.slice(quoteIdx + 1, end).replace(/\\(.)/g, '$1');
}

/**
 * 由偏移量算 1 起始行号。掩码是等长替换、换行位置不变，所以可以直接数原文件。
 * 只在命中问题时调用（正常路径不做 O(n) 扫描，全量扫 src 也能秒级完成）。
 */
const rawCache = new Map();
function readRaw(file) {
  let s = rawCache.get(file);
  if (s === undefined) {
    try {
      s = fs.readFileSync(file, 'utf8');
    } catch {
      s = '';
    }
    rawCache.set(file, s);
  }
  return s;
}
function lineAt(file, idx) {
  const s = readRaw(file);
  let line = 1;
  for (let k = 0; k < idx && k < s.length; k++) if (s[k] === '\n') line++;
  return line;
}

/** 去掉 vite 的查询串与 hash：`./x.vue?type=script` → `./x.vue` */
function stripQuery(spec) {
  const i = spec.search(/[?#]/);
  return i < 0 ? spec : spec.slice(0, i);
}

// 2. 路径解析：别名 @ → src、~ → 仓库根（与 vite.config.mts 的 resolve.alias 一致）

const statCache = new Map(); // 路径 → 是否为文件

function resolveSpec(spec, fromFile) {
  if (!spec) return { kind: 'external' };
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(spec)) return { kind: 'external' }; // http:、data:、node:
  if (spec.startsWith('./') || spec.startsWith('../')) return tryFile(path.resolve(path.dirname(fromFile), spec));
  if (spec === '@' || spec.startsWith('@/')) return tryFile(path.join(repoRoot, 'src', spec.slice(2)));
  if (spec === '~' || spec.startsWith('~/')) return tryFile(path.join(repoRoot, spec.slice(2)));
  return { kind: 'external' };
}

/** 依次尝试 原样 / 补源码扩展名 / 补 index；.d.ts 识别为纯类型模块 */
function tryFile(base) {
  if (isFile(base)) {
    if (/\.d\.ts$/.test(base)) return { kind: 'type' };
    return CODE_EXT.some(e => base.endsWith(e)) ? { kind: 'code', file: base } : { kind: 'asset' };
  }
  for (const e of CODE_EXT) if (isFile(base + e)) return { kind: 'code', file: base + e };
  // 必须单独试 `.d.ts`：src/typings/index.ts 里成片的 `export * from './common'`
  // 指向的是 common.d.ts。少这一步会把 20+ 个纯类型模块报成"文件不存在"（假阳性）。
  if (isFile(`${base}.d.ts`)) return { kind: 'type' };
  for (const e of CODE_EXT) if (isFile(path.join(base, `index${e}`))) return { kind: 'code', file: path.join(base, `index${e}`) };
  if (isFile(path.join(base, 'index.d.ts'))) return { kind: 'type' };
  for (const e of ASSET_EXT) if (isFile(base + e)) return { kind: 'asset' };
  return { kind: 'missing' };
}

function isFile(p) {
  // 路径存在性缓存：一次全量扫描要对每个 import 试探十几次候选路径
  // （原样 / 7 个扩展名 / index×8 / 静态资源×14），没有缓存就是几十万次 statSync，
  // 实测占本脚本 32s 运行时的绝大部分。Windows 的 stat 尤其慢。
  let v = statCache.get(p);
  if (v === undefined) {
    try {
      v = fs.statSync(p).isFile();
    } catch {
      v = false;
    }
    statCache.set(p, v);
  }
  return v;
}

// 3. 解析模块：收集 import 子句、具名导出集、`export * from` 链

const cache = new Map();

function parseModule(file) {
  if (cache.has(file)) return cache.get(file);
  const info = { declared: new Set(), typeDeclared: new Set(), stars: [], imports: [], reexports: [], usedTokens: null };
  cache.set(file, info); // 先放进缓存，递归/成环时直接拿到这份（可能不完整的）壳
  let src;
  try {
    src = fs.readFileSync(file, 'utf8');
  } catch {
    return info;
  }
  const scriptCode = file.endsWith('.vue') ? maskVue(src) : maskCode(src);
  if (!scriptCode) return info;
  if (file.endsWith('.vue')) info.declared.add('default'); // SFC 编译器必然合成 default
  // import / re-export 语句所占的字符区间，稍后从"使用集合"里挖掉（见 usedTokensOf）
  const blankRegions = [];

  // import / re-export：靠 `from <字面量>` 定位，再回溯到语句头的 import|export
  const fromRe = /\bfrom\s*(['"])\x01+\1/g;
  const kwRe = /\b(import|export)\b/g;
  let m;
  while ((m = fromRe.exec(scriptCode))) {
    const spec = literalAt(scriptCode, src, m.index + m[0].indexOf(m[1]));
    if (!spec) continue;
    const fromBack = Math.max(0, m.index - 3000);
    const before = scriptCode.slice(fromBack, m.index);
    let kw = '';
    let kwStart = -1;
    kwRe.lastIndex = 0;
    let k;
    while ((k = kwRe.exec(before))) {
      kwStart = fromBack + k.index;
      kw = k[0];
    }
    if (kwStart < 0) continue;
    const clause = scriptCode.slice(kwStart + kw.length, m.index);
    // 真正的 import/export 子句里没有分号、没有右括号；出现说明回溯跨过了语句边界
    if (/[;)]/.test(clause)) continue;
    const at = kwStart;
    const end = m.index + m[0].length;
    blankRegions.push([at, end]);
    const typeOnly = /^\s*type\s/.test(clause);
    const braces = clause.match(/\{([\s\S]*)\}/);
    if (kw === 'import') {
      const pairs = []; // { origin: 目标模块的导出名, local: 本文件里实际使用的名字 }
      if (braces && !typeOnly) {
        for (const seg of braces[1].split(',')) {
          const t = seg.trim();
          if (!t || /^type\s/.test(t) || t.startsWith('*')) continue;
          const parts = t.split(/\s+as\s+/).map(s => s.trim());
          const origin = parts[0];
          const local = parts[parts.length - 1];
          if (/^[A-Za-z0-9_$]+$/.test(origin) && /^[A-Za-z0-9_$]+$/.test(local)) pairs.push({ origin, local });
        }
      }
      info.imports.push({ spec, pairs, at, typeOnly, sideEffect: false });
      continue;
    }
    // export 侧
    if (typeOnly) {
      // `export type { A, B as C } from './x'`：编译期擦除，它只证明"本模块提供类型名 C"，
      // 不会进入 rollup 的链接。少了这一步，`import { MenuConfig } from '...'`（只在类型位置用）
      // 这类写法会被误报成构建错误 —— esbuild 转译时早就把这条导入删了。
      if (braces) {
        for (const seg of braces[1].split(',')) {
          const parts = seg.trim().split(/\s+as\s+/).map(s => s.trim());
          const alias = parts[parts.length - 1];
          if (/^[A-Za-z0-9_$]+$/.test(alias)) info.typeDeclared.add(alias);
        }
      }
      continue;
    }
    const reNames = [];
    if (braces) {
      for (const seg of braces[1].split(',')) {
        const t0 = seg.trim();
        if (!t0) continue;
        const isType = /^type\s/.test(t0); // 行内写法：export { type X, Y } from './m'
        const t = isType ? t0.replace(/^type\s+/, '') : t0;
        const parts = t.split(/\s+as\s+/).map(s => s.trim());
        const origin = parts[0];
        const alias = parts[parts.length - 1];
        if (!/^[A-Za-z0-9_$]+$/.test(origin) || !/^[A-Za-z0-9_$]+$/.test(alias)) continue;
        if (isType) info.typeDeclared.add(alias);
        else {
          reNames.push({ origin, alias });
          info.declared.add(alias);
        }
      }
    } else if (/\*/.test(clause)) {
      const asNs = clause.match(/\*\s+as\s+([A-Za-z0-9_$]+)/);
      if (asNs) info.declared.add(asNs[1]);
      else info.stars.push({ spec, file });
    }
    info.reexports.push({ spec, reNames, at: kwStart });
  }

  // 副作用导入 import 'x' / 动态导入 import('x')：只查解析，不查具名
  const sideRe = /\bimport\s*(['"])\x01+\1/g;
  while ((m = sideRe.exec(scriptCode))) {
    const spec = literalAt(scriptCode, src, m.index + m[0].indexOf(m[1]));
    if (spec) info.imports.push({ spec, pairs: [], at: m.index, typeOnly: false, sideEffect: true });
  }
  const dynRe = /\bimport\s*\(\s*(['"])\x01+\1\s*\)/g;
  while ((m = dynRe.exec(scriptCode))) {
    const spec = literalAt(scriptCode, src, m.index + m[0].indexOf(m[1]));
    if (spec) info.imports.push({ spec, pairs: [], at: m.index, typeOnly: false, sideEffect: true, dynamic: true });
  }

  // 声明式具名导出（含解构导出 `export const [a, b] = ...`）
  const declRes = [
    /\bexport\s+(?:declare\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z0-9_$]+)/g,
    /\bexport\s+(?:abstract\s+)?class\s+([A-Za-z0-9_$]+)/g,
    /\bexport\s+(?:declare\s+)?(?:const\s+)?(?:type|interface|enum)\s+([A-Za-z0-9_$]+)/g,
    /\bexport\s+(?:const|let|var)\s+([A-Za-z0-9_$]+|\[[^\]]*\]|\{[^}]*\})/g
  ];
  for (const re of declRes) {
    let d;
    while ((d = re.exec(scriptCode))) {
      const t = d[1];
      if (t.startsWith('[') || t.startsWith('{')) {
        for (const id of t.match(/[A-Za-z0-9_$]+/g) || []) info.declared.add(id);
      } else info.declared.add(t);
    }
  }
  if (/\bexport\s+default\b/.test(scriptCode)) info.declared.add('default');
  // 本地改名导出 `export { a, b as c };`（不带 from，上面靠 from 定位的循环收不到）
  const bareExportRe = /\bexport\s*\{([^}]*)\}(\s*from\s*(['"])\x01+\3)?/g;
  let be;
  while ((be = bareExportRe.exec(scriptCode))) {
    if (be[2]) continue; // 已由 from 循环处理
    for (const seg of be[1].split(',')) {
      const t = seg.trim();
      if (!t || /^type\s/.test(t)) continue;
      const parts = t.split(/\s+as\s+/).map(s => s.trim());
      if (/^[A-Za-z0-9_$]+$/.test(parts[parts.length - 1])) info.declared.add(parts[parts.length - 1]);
    }
  }

  // ---- usedTokens 留到真正需要时再算（见 usedTokensOf）：绝大多数文件没有导入问题，
  //      为它们再跑一遍全文掩码+切词是纯浪费（实测能省掉近一半运行时）----
  info.src = src;
  info.scriptCode = scriptCode;
  info.blankRegions = blankRegions;
  return info;
}

/**
 * 本文件里"可能出现在值位置"的标识符集合。
 * 算法：整文件掩码（.vue 含 template，因为模板里的 `{{ foo }}` 是真使用）→
 * 挖掉所有 import / re-export 语句 → 剩下的标识符就是"被用到的名字"。
 * 为什么需要它：esbuild 对 TS 里没被用到的具名导入会整条擦除，
 * rollup 根本看不到，因此这类死引用不会中断构建，只该作为提示输出。
 */
function usedTokensOf(file, info) {
  if (!info.usedTokens) {
    const full = file.endsWith('.vue') ? maskCode(info.src) : info.scriptCode;
    const chars = full.split('');
    for (const [s, e] of info.blankRegions) for (let i = s; i < e && i < chars.length; i++) chars[i] = ' ';
    info.usedTokens = new Set(chars.join('').match(/[A-Za-z0-9_$]+/g) || []);
  }
  return info.usedTokens;
}

// 4. 具名存在性判定：ok / missing / unknown

/**
 * @param target resolveSpec 的结果
 * @param chain  已走过的 star 链，防环
 */
function checkName(target, name, chain) {
  if (!target || target.kind !== 'code') return 'unknown'; // 裸包/类型/静态资源/解析不到 → 不猜
  if (chain.has(target.file)) return 'unknown';
  chain.add(target.file);
  const info = parseModule(target.file);
  // typeDeclared：只以类型形式提供的名字（`export type { X } from`、`export interface X`）。
  // 值导入若实际只在类型位置使用，esbuild 会连导入一起擦掉 → rollup 看不到 → 不是构建错误。
  if (info.declared.has(name) || info.typeDeclared.has(name)) return 'ok';
  let sawUnknown = false;
  for (const st of info.stars) {
    const r = checkName(resolveSpec(stripQuery(st.spec), st.file), name, chain);
    if (r === 'ok') return 'ok';
    if (r === 'unknown') sawUnknown = true;
  }
  return sawUnknown ? 'unknown' : 'missing';
}

// 5. 主流程：全量扫目录（是构建图的超集，注册进路由当天就能发现）

function collectFiles(dir, out = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectFiles(full, out);
    else if (CODE_EXT.some(x => e.name.endsWith(x)) && !e.name.endsWith('.d.ts') && !SKIP_FILE_RE.test(full)) out.push(full);
  }
  return out;
}

const problems = [];
let scanned = 0;

/** 往 problems 里记一条（kind 与 rollup 的两类报错一一对应） */
function push(kind, file, rel, line, msg) {
  problems.push({ kind, file, rel, line, msg });
}

for (const root of roots.length ? roots : ['src']) {
  const rootDir = path.resolve(repoRoot, root);
  if (!fs.existsSync(rootDir)) continue;
  for (const file of collectFiles(rootDir)) {
    scanned++;
    const rel = path.relative(repoRoot, file).replace(/\\/g, '/');
    const info = parseModule(file);
    // 惰性取"使用集合"：只有某条导入真的指向了坏路径/坏名字时才需要它
    let usedSet = null;
    const isUsed = local => (usedSet || (usedSet = usedTokensOf(file, info))).has(local);
    for (const imp of info.imports) {
      if (imp.typeOnly) continue; // 类型导入被 esbuild 擦除，不进构建图
      const target = resolveSpec(stripQuery(imp.spec), file);
      if (target.kind === 'external' || target.kind === 'type' || target.kind === 'asset') continue;
      if (target.kind === 'missing') {
        // 这条 import 在本文件里到底有没有被用到？完全没用到 → esbuild 连语句一起擦掉，
        // rollup 不会看到它，因此不构成构建错误，只作为提示输出。
        const used = imp.sideEffect || imp.pairs.some(p => isUsed(p.local));
        push(used ? 'UNRESOLVED' : 'UNRESOLVED(未使用)', file, rel, lineAt(file, imp.at), `Could not resolve "${imp.spec}"`);
        continue;
      }
      if (!imp.pairs.length) continue; // 只有 default/裸空间导入，不参与具名校验
      // 先把缺失的名字挑出来：健康文件（绝大多数）到此结束，
      // 不扫行号、不建使用集合、不拼相对路径。
      const bad = imp.pairs.filter(p => checkName(target, p.origin, new Set([file])) === 'missing');
      if (!bad.length) continue;
      const rel2 = path.relative(repoRoot, target.file).replace(/\\/g, '/');
      const line = lineAt(file, imp.at);
      for (const p of bad) {
        push(isUsed(p.local) ? 'MISSING_EXPORT' : 'MISSING_EXPORT(未使用)', file, rel, line, `"${p.origin}" is not exported by ${rel2}`);
      }
    }
    for (const rex of info.reexports) {
      const target = resolveSpec(stripQuery(rex.spec), file);
      if (target.kind === 'external' || target.kind === 'type' || target.kind === 'asset') continue;
      // re-export 是值语义（`export type {...} from` 已在解析阶段分流出去），rollup 必然链接
      if (target.kind === 'missing') {
        push('UNRESOLVED', file, rel, lineAt(file, rex.at), `Could not resolve "${rex.spec}"（re-export）`);
        continue;
      }
      const bad = rex.reNames.filter(r => r.origin !== 'default' && checkName(target, r.origin, new Set([file])) === 'missing');
      if (!bad.length) continue;
      const rel2 = path.relative(repoRoot, target.file).replace(/\\/g, '/');
      const line = lineAt(file, rex.at);
      for (const r of bad) {
        push('MISSING_EXPORT', file, rel, line, `"${r.origin}" is not exported by ${rel2}（export { ${r.origin} as ${r.alias} }）`);
      }
    }
  }
}

const uniq = [...new Map(problems.map(p => [`${p.kind}|${p.rel}|${p.line}|${p.msg}`, p])).values()];
uniq.sort((a, b) => a.rel.localeCompare(b.rel) || a.line - b.line);

// 6. 可达性分级：只有 rollup 真会链接到的文件才值得阻断构建
//    rollup 从 index.html → src/main.ts 出发沿 import 图走，图外的文件
// （写了但从没被引用过的"死文件"）里的错误不会让构建失败。
//    但它们是地雷：一旦被 import/注册进路由，当天就会变成构建中断，
//    所以仍然扫出来，只是降级为提示，避免门禁被历史死代码卡死。

/** 从入口做 BFS，收集 rollup 实际会链接到的模块集合 */
function reachable(fromEntries) {
  const set = new Set();
  const queue = [];
  for (const e of fromEntries) {
    const r = resolveSpec(e, path.join(repoRoot, 'index.html'));
    if (r.kind === 'code') queue.push(r.file);
  }
  while (queue.length) {
    const f = queue.pop();
    if (set.has(f)) continue;
    set.add(f);
    const info = parseModule(f);
    const specs = [];
    for (const i of info.imports) if (!i.typeOnly) specs.push(i.spec);
    for (const r of info.reexports) specs.push(r.spec);
    for (const s of specs) {
      const t = resolveSpec(stripQuery(s), f);
      if (t.kind === 'code' && !set.has(t.file)) queue.push(t.file);
    }
  }
  return set;
}

const reach = reachable(['./src/main.ts']);
for (const p of uniq) {
  if (p.kind.endsWith('(未使用)')) continue; // esbuild 已擦除，本就不该阻断
  if (!reach.has(p.file)) p.kind += '(死文件)'; // 不在构建图里 → 提示
}

// 「未使用」「死文件」后缀的条目不会中断构建 → 只提示，不参与退出码
const notes = uniq.filter(p => /\((未使用|死文件)\)$/.test(p.kind));
const errors = uniq.filter(p => !/\((未使用|死文件)\)$/.test(p.kind));

const noteGroups = {};
for (const p of notes) noteGroups[p.kind] = (noteGroups[p.kind] || 0) + 1;
if (!quiet) console.log(`已解析 ${scanned} 个源文件（不含 .d.ts / 测试文件）`);
// 提示条目默认只报数量（历史死代码有几百条，全打印会淹没结论）；加 --verbose 看清单
if (notes.length) {
  console.log(`  提示 ${notes.length} 条不会中断构建的死引用（${Object.entries(noteGroups).map(([k, v]) => `${k}×${v}`).join('，')}）${verbose ? '' : '，加 --verbose 查看清单'}`);
  if (verbose) for (const p of notes) console.log(`    [${p.kind}] ${p.rel}:${p.line} ${p.msg}`);
}
if (!errors.length) {
  console.log('PASS  构建图内的具名导入/导出与依赖路径静态自检通过');
  process.exit(0);
}
const groups = {};
for (const p of errors) groups[p.kind] = (groups[p.kind] || 0) + 1;
console.error(
  `FAIL  发现 ${errors.length} 处会让 rollup 构建中断的问题（${Object.entries(groups).map(([k, v]) => `${k}×${v}`).join('，')}）：`
);
for (const p of errors) console.error(`  [${p.kind}] ${p.rel}:${p.line}\n      ${p.msg}`);
console.error('\n这类错误 pnpm dev 不报（esbuild 逐文件转译、不做跨模块链接），只会在 pnpm build 的链接阶段中断整站构建。');
process.exit(1);
