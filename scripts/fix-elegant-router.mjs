#!/usr/bin/env node
/**
 * fix-elegant-router.mjs
 *
 * gen-route 链条的收尾脚本：
 *   pnpm gen-route  →  sa gen-route && node scripts/fix-elegant-router.mjs
 *
 * 为什么需要它
 * `sa gen-route` 会用「扫 src/views 得到的结果」整份覆盖 src/router/elegant/ 下的
 * imports.ts / routes.ts / transform.ts。但本项目有大量扫不出来的视图登记：
 *   - design-entry_*          （src/views/design 被 pageExcludePatterns 排除）
 *   - system_role_auth-user   （后端返回连字符名，与 snake_case 双注册）
 *   - crm_crm_*               （customRoutes 手动定义的双层路径）
 *   - database_database*      （_business 双层同名目录，见 routes/index.ts 长注释）
 *   - 扁平 .vue 页面           （扫描只认 index.vue / [param].vue，detail.vue 这类推不出路由名）
 * 一旦被覆盖掉，transform 阶段 getViewName 抛错 → 整条路由被 catch 后 return []
 * → 页面 404，且控制台只有一行不起眼的 "View component ... not found"。
 *
 * 旧版脚本的做法是把 imports.ts 整体写成一份 2026-08-26 的快照。那份快照早已过期：
 * 现在跑一次会把上面所有后续新增的条目反向删掉。故本版改为：
 *
 *   1) 取「基线」= git HEAD 的 imports.ts；git 不可用时退到本地台账
 *      （scripts/.imports-baseline.json）。台账只记 imports.ts 自己的条目，
 *      绝不能和 extended-views.ts 的 key 混在一起 —— 混过一次的后果是每次运行都把
 *      extended-views 的 196 个 key 当成「imports.ts 丢了」再回填一遍。
 *   2) 把基线里有、 regenerated 文件里没有的条目回填进去（保住手工登记）；
 *   3) 交叉校验：所有 view.xxx 引用（routes.ts + customRoutes + extended-views）
 *      必须都能解析，找不到就报错退出 —— 正是为了把「路由静默丢失」拦在生成阶段；
 *   4) 把合并后的完整登记写回台账，之后每次运行都以合并结果为基线，只增不减。
 *
 * 注意：transform.ts 被插件重写成原版这件事不是问题。当年的定制逻辑
 * （isLayout 排除 '$'、normalizeViewName 双向查表）已经搬进
 * src/store/modules/route/index.ts 的 safeTransformRoute / safeGetViewName，
 * 运行时走的是 store 那一份；transform.ts 目前只有 builtin.ts 在用。
 *
 * 用法：node scripts/fix-elegant-router.mjs
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

const IMPORTS_FILE = 'src/router/elegant/imports.ts';
const ROUTES_FILE = 'src/router/elegant/routes.ts';
const CUSTOM_ROUTES_FILE = 'src/router/routes/index.ts';
const EXTENDED_VIEWS_FILE = 'src/store/modules/route/extended-views.ts';
const BASELINE_FILE = resolve(__dirname, '.imports-baseline.json');

/**
 * `key: () => import("...")`。key 有三种写法都要认：裸标识符、双引号、单引号 ——
 * extended-views.ts 里 'design-entry_Editor' / 'okr-dashboard' 全是单引号，
 * 只认双引号会把一大批真实存在的登记误报成「解析不到」。
 *
 *  必须整段匹配、不能逐行（见 parseViewEntries）：
 * 本仓 prettier 会把长路径折行成 `key: () =>` ⏎ `import('...')`，
 * 逐行匹配会把这些真实存在的登记全部漏掉，进而误报「view 引用解析不到 → 路由被静默丢弃」。
 * 行首缩进用 [ \t]* 而非 \s*，避免匹配起点跨行。
 */
const ENTRY_RE = /^[ \t]*(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_-]+)):\s*\(\)\s*=>\s*import\(\s*(["'])([^"']+)\4\s*\)/gm;
const VIEW_REF_RE = /'view\.([A-Za-z0-9_-]+)'/g;
const LAYOUT_VIEW_REF_RE = /'layout\.[A-Za-z0-9_-]+\$view\.([A-Za-z0-9_-]+)'/g;

/**
 * 去掉 `export const layouts = { ... };` 整块。
 *
 * 20261214：layouts 改成懒加载后形如 `base: () => import("@/layouts/base-layout/index.vue")`，
 * 与 views 里的条目长得一模一样，会被 parseViewEntries 当成「视图登记」收进台账，
 * 下次 gen-route 再把它回填进 views 对象。layouts 不是视图，必须先剥掉。
 */
function stripLayoutsBlock(source) {
  return source.replace(/export const layouts[^{]*\{[\s\S]*?\n\};/, '');
}

/** 解析 `key: () => import("...")` 登记，返回 Map<key, importPath> */
function parseViewEntries(source) {
  const map = new Map();
  for (const m of stripLayoutsBlock(source).matchAll(ENTRY_RE)) {
    map.set(m[1] ?? m[2] ?? m[3], m[5]);
  }
  return map;
}

/**
 * 去掉注释后再扫描引用。只按行首判断会漏掉 `component: 'view.x', // 备注`，
 * 所以补一条「非 : 前缀的 // 起到行尾」的裁剪，`[^:]` 用来不伤 https:// 这类 URL。
 * 必须做：customRoutes 里有大段注释掉的历史路由，不剥注释会把它们误判成断链。
 */
function stripComments(source) {
  return source
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .split('\n')
    .filter(line => !/^\s*(\/\/|\*|\/\*)/.test(line))
    .join('\n');
}

/** 捞出所有 view.xxx 引用（含 layout.base$view.xxx 形态） */
function collectViewRefs(source) {
  const keys = new Set();
  for (const re of [VIEW_REF_RE, LAYOUT_VIEW_REF_RE]) {
    for (const m of stripComments(source).matchAll(re)) keys.add(m[1]);
  }
  return keys;
}

/** 把 @/... 还原成磁盘路径 */
function resolveAliasPath(importPath) {
  return resolve(ROOT, importPath.replace(/^@\//, 'src/'));
}

function readIfExists(absPath) {
  return existsSync(absPath) ? readFileSync(absPath, 'utf-8') : null;
}

function gitShow(relPath) {
  try {
    return execFileSync('git', ['show', `HEAD:${relPath}`], { cwd: ROOT, encoding: 'utf-8' });
  } catch {
    return null;
  }
}

function gitDirty(relPath) {
  try {
    return execFileSync('git', ['status', '--porcelain', relPath], { cwd: ROOT, encoding: 'utf-8' }).trim();
  } catch {
    return '';
  }
}

/**
 * 20261214-性能优化：把 layouts 里的同步 import 改回懒加载。
 *
 * `sa gen-route` 每次都会重新生成
 *   import BaseLayout from "@/layouts/base-layout/index.vue";
 *   export const layouts = { base: BaseLayout, blank: BlankLayout };
 * 同步 import 会让 main.ts → store → route store → 本文件 把整套 OA 外壳
 * （base-layout → global-header → IM store + 头像图）拖进首屏静态图。
 * 这里在生成后把它改回 `() => import(...)`，与仓库里的手工改动保持一致。
 *
 * 幂等：已经是懒加载（找不到 @/layouts 的同步 import）时原样返回。
 */
function normalizeLayoutsToLazy(source) {
  const layoutImports = new Map();
  let next = source.replace(
    /^import\s+([A-Za-z0-9_$]+)\s+from\s+["'](@\/layouts\/[^"']+)["'];?[ \t]*\r?\n/gm,
    (_line, ident, importPath) => {
      layoutImports.set(ident, importPath);
      return '';
    }
  );
  if (layoutImports.size === 0) return { source: next, changed: false };

  const blockRe = /(export const layouts[^{]*\{)([\s\S]*?)(\n\};)/;
  const matched = next.match(blockRe);
  if (!matched) {
    console.warn('[fix-elegant-router] ⚠️ 找不到 layouts 对象，跳过懒加载改写');
    return { source: next, changed: false };
  }

  const body = matched[2].replace(/(\b[A-Za-z0-9_$]+\b)(\s*[:,])/g, (full, ident, tail) => {
    const importPath = layoutImports.get(ident);
    return importPath ? `() => import("${importPath}")${tail}` : full;
  });
  next = next.replace(blockRe, `${matched[1]}${body}${matched[3]}`);
  return { source: next, changed: true };
}

function main() {
  const importsAbs = resolve(ROOT, IMPORTS_FILE);
  const current = readIfExists(importsAbs);

  if (current === null) {
    console.error(`[fix-elegant-router] 找不到 ${IMPORTS_FILE}，先跑一次 sa gen-route`);
    process.exit(1);
  }

  const currentEntries = parseViewEntries(current);
  console.log(`[fix-elegant-router] ${IMPORTS_FILE} 现有 ${currentEntries.size} 个视图登记`);

  // 1) 取基线
  let baselineEntries = new Map();
  let baselineFrom = '';

  const headSource = gitShow(IMPORTS_FILE);
  if (headSource !== null) {
    baselineEntries = parseViewEntries(headSource);
    baselineFrom = 'git HEAD';
    const dirty = gitDirty(IMPORTS_FILE);
    if (dirty) {
      console.warn(
        '[fix-elegant-router] ⚠️ 工作区的 imports.ts 有未提交改动，sa gen-route 已把它覆盖，' +
          '未提交的手工条目没法从这里恢复；本次基线取 git HEAD。'
      );
    }
  } else {
    console.warn('[fix-elegant-router] ⚠️ 跑不了 git（沙箱/未入库），基线退到本地台账');
  }

  const cached = readIfExists(BASELINE_FILE);
  if (cached !== null) {
    try {
      const parsed = JSON.parse(cached);
      // 台账里只该有 imports.ts 的条目。旧版把 extended-views 的 key 也写进了同一份
      // entries，导致它们每次都被判定为「imports.ts 丢了」而重复回填，故这里显式只取 imports。
      Object.entries(parsed.imports || {}).forEach(([key, importPath]) => {
        if (!baselineEntries.has(key)) baselineEntries.set(key, importPath);
      });
      if (baselineFrom) baselineFrom += ' + 本地台账';
      else baselineFrom = '本地台账';
    } catch {
      console.warn('[fix-elegant-router] ⚠️ 本地台账解析失败，忽略');
    }
  }

  if (baselineEntries.size === 0) {
    console.warn(
      '[fix-elegant-router] ⚠️ 取不到任何基线（git 不可用且无台账），跳过回填。\n' +
        '   请先 commit 当前 imports.ts，再重跑 gen-route，否则手工条目会丢。'
    );
  }

  // 2) 回填缺失条目
  // 20261029-chenweihua：目标文件已被删除的登记不要回填。
  // 原来这里只看「当前文件里有没有这个 key」，不看它指向的文件还在不在，
  // 于是删掉页面后每次 gen-route 都会把这行复活 —— 而 import 一个不存在的文件
  // 会让 vite build 直接失败（transform 阶段报 "Failed to resolve import"）。
  const restored = [...baselineEntries.keys()].filter(key => {
    if (currentEntries.has(key)) return false;
    const importPath = baselineEntries.get(key);
    if (!importPath) return false;
    return existsSync(resolveAliasPath(importPath));
  });

  if (restored.length > 0) {
    const lines = restored
      .map(key => {
        const importPath = baselineEntries.get(key);
        return `  ${/^[A-Za-z0-9_]+$/.test(key) ? key : JSON.stringify(key)}: () => import("${importPath}"),`;
      })
      .join('\n');

    const block = [
      '',
      '  // ============================================================',
      '  // 以下条目扫不出来，由 scripts/fix-elegant-router.mjs 回填（基线：' + baselineFrom + '）：',
      '  // customRoutes 手动登记 / 被 pageExcludePatterns 排除的目录 / 扁平 .vue 页面 / 后端连字符名双注册。',
      '  // 直接手改这一块会在下次 gen-route 后丢失；要加视图请改 extended-views.ts。',
      '  // ============================================================',
      lines,
      ''
    ].join('\n');

    const lastBrace = current.lastIndexOf('};');
    if (lastBrace === -1) {
      console.error('[fix-elegant-router] imports.ts 里找不到 views 对象的结尾 `};`，放弃写入');
      process.exit(1);
    }
    writeFileSync(importsAbs, current.slice(0, lastBrace) + block + current.slice(lastBrace), 'utf-8');
    console.log(`[fix-elegant-router] 回填 ${restored.length} 个条目：${restored.join(', ')}`);
  } else {
    console.log('[fix-elegant-router] 没有需要回填的条目');
  }

  // 2.5) 把 layouts 改回懒加载（gen-route 每次都会重写成同步 import）
  const lazy = normalizeLayoutsToLazy(readIfExists(importsAbs) ?? current);
  if (lazy.changed) {
    writeFileSync(importsAbs, lazy.source, 'utf-8');
    console.log('[fix-elegant-router] layouts 已改写为懒加载');
  } else {
    console.log('[fix-elegant-router] layouts 已是懒加载形态，无需改写');
  }

  // 3) 交叉校验：view 引用必须都能解析
  const after = readIfExists(importsAbs) ?? current;
  const known = new Set([...parseViewEntries(after).keys()]);

  const extendedSource = readIfExists(resolve(ROOT, EXTENDED_VIEWS_FILE));
  if (extendedSource) {
    for (const key of parseViewEntries(extendedSource).keys()) known.add(key);
  }

  const missing = new Map();
  [
    [ROUTES_FILE, readIfExists(resolve(ROOT, ROUTES_FILE))],
    [CUSTOM_ROUTES_FILE, readIfExists(resolve(ROOT, CUSTOM_ROUTES_FILE))]
  ].forEach(([label, source]) => {
    if (!source) return;
    for (const key of collectViewRefs(source)) {
      if (!known.has(key)) missing.set(key, label);
    }
  });

  if (missing.size > 0) {
    console.error(`[fix-elegant-router] ❌ ${missing.size} 个 view 引用解析不到，这些路由会在 transform 阶段被静默丢弃：`);
    missing.forEach((label, key) => console.error(`    view.${key}  (引用自 ${label})`));
    process.exit(1);
  }
  console.log(`[fix-elegant-router] view 引用交叉校验通过（${known.size} 个已登记视图）`);

  // 4) 报一遍指向不存在文件的登记
  const finalEntries = parseViewEntries(after);
  const dead = [...finalEntries.entries()].filter(([, importPath]) => !existsSync(resolveAliasPath(importPath)));
  if (dead.length > 0) {
    console.warn(`[fix-elegant-router] ⚠️ ${dead.length} 个登记指向已不存在的文件（确认是否该删）：`);
    dead.forEach(([key, importPath]) => console.warn(`    ${key} → ${importPath}`));
  }

  // 5) 更新台账
  // imports 与 extended 分开存：回填只以 imports 为基线，混在一起会互相污染（见上面注释）。
  const finalImports = {};
  finalEntries.forEach((importPath, key) => {
    finalImports[key] = importPath;
  });
  const finalExtended = {};
  if (extendedSource) {
    parseViewEntries(extendedSource).forEach((importPath, key) => {
      finalExtended[key] = importPath;
    });
  }
  mkdirSync(dirname(BASELINE_FILE), { recursive: true });
  writeFileSync(
    BASELINE_FILE,
    `${JSON.stringify({ imports: finalImports, extended: finalExtended }, null, 2)}\n`,
    'utf-8'
  );

  console.log('[fix-elegant-router] done');
}

main();
