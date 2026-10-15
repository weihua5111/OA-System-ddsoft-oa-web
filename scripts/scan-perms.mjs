#!/usr/bin/env node
/**
 * scripts/scan-perms.mjs
 *
 * 全量扫描「路由 URL → 页面 → 按钮权限点」，产出 docs/generated/perms-catalog.json。
 *
 * 设计目标（见 docs/20261015-按钮级权限设计方案.md）：
 *   1. 盘活存量：把散落在 .vue 里的 hasAuth('a:b:c') 映射回具体路由，回答"这个 URL 有哪些按钮"；
 *   2. 支撑新规范：识别 `export const XXX_PERMS = { code, name }` 声明（带中文名、可类型检查）；
 *   3. 给 CI 卡口 scripts/check-perms-sync.mjs 提供数据源。
 *
 * 用法：
 *   node scripts/scan-perms.mjs                # 扫描并写入 docs/generated/perms-catalog.json
 *   node scripts/scan-perms.mjs --quiet        # 只写文件，不打印摘要
 *   node scripts/scan-perms.mjs --out=path     # 自定义输出路径
 *
 * 注意：本脚本只做静态文本分析，不引入 TS 编译链（快、无依赖、可在 pre-commit 跑）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// prettier 是项目 devDependency。用 createRequire 动态解析、失败可降级，
// 避免把「扫描目录」这件核心能力与格式化强绑定（格式化只是为了生成物无 lint 噪音）。
const require = createRequire(import.meta.url);
let prettier = null;
try {
  prettier = require('prettier');
} catch {
  prettier = null;
}

const ROOT = path.resolve(import.meta.dirname, '..');

const args = process.argv.slice(2);
const QUIET = args.includes('--quiet');
const OUT_ARG = args.find(a => a.startsWith('--out='));
const OUT_PATH = path.resolve(ROOT, OUT_ARG ? OUT_ARG.slice('--out='.length) : 'docs/generated/perms-catalog.json');

// ==================== 工具 ====================

/** 递归列出目录下所有指定后缀的文件 */
function walk(dir, exts, acc = []) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return acc;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      walk(full, exts, acc);
    } else if (exts.some(ext => entry.name.endsWith(ext))) {
      // 跳过自动生成物（它们的内容由本脚本产出，含示例性权限码，扫进来会自我循环）
      if (entry.name.endsWith('.generated.ts')) continue;
      acc.push(full);
    }
  }
  return acc;
}

/** 去掉 import 路径的引号并去掉查询参数 */
function clean(s) {
  return s.trim().replace(/^['"]|['"]$/g, '');
}

/** 把 @/ 或相对路径解析成绝对路径 */
function resolveSpec(spec, fromFile) {
  let p = clean(spec);
  if (p.startsWith('@/')) p = path.join(ROOT, 'src', p.slice(2));
  else if (p.startsWith('.')) p = path.resolve(path.dirname(fromFile), p);
  else return null; // 裸包名，不处理

  const candidates = [p, `${p}.ts`, `${p}.js`, `${p}.vue`, `${p}.mjs`, path.join(p, 'index.ts'), path.join(p, 'index.js'), path.join(p, 'index.vue')];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  return null;
}

/**
 * 剥离注释（等长空格替换，保留下标与换行结构）。
 * 覆盖：JS 块注释、JS 行注释、HTML 注释。
 * 目的：注释里出现的示例权限码不应被当成真实权限点。
 * 注意：不做字符串字面量识别——权限码匹配都要求带引号，正常不会被字符串内容干扰。
 */
function stripComments(text) {
  let out = text.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  out = out.replace(/(^|[^:'"\\])\/\/[^\n]*/g, (m, p1) => p1 + ' '.repeat(m.length - p1.length));
  out = out.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' '));
  return out;
}

/** 从 `{ ... }` 起点做花括号配对，返回块内容与结束位置（支持字符串与注释内的括号） */
function matchBrace(text, startIdx) {
  let depth = 0;
  let inStr = null;
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];
    const prev = text[i - 1];
    if (inStr) {
      if (ch === inStr && prev !== '\\') inStr = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch;
      continue;
    }
    if (ch === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i);
      i = nl === -1 ? text.length : nl;
      continue;
    }
    if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i);
      i = end === -1 ? text.length : end + 1;
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return { end: i, content: text.slice(startIdx + 1, i) };
    }
  }
  return null;
}

// ==================== 1. 路由表解析 ====================

/**
 * 解析 src/router/elegant/routes.ts
 * 该文件由 elegant-router 自动生成，形如：
 *   { name: 'x', path: '/x', component: 'layout.base$view.x', ... }
 *   { name: 'y', path: '/y', component: 'layout.base', children: [ { ... } ] }
 * 子路由的 path 是绝对路径，所以平铺正则即可拿到全部真实路由。
 */
function parseRoutes() {
  const file = path.join(ROOT, 'src/router/elegant/routes.ts');
  const text = fs.readFileSync(file, 'utf8');
  const re = /name:\s*'([^']+)'\s*,\s*path:\s*'([^']*)'\s*,\s*component:\s*'([^']+)'/g;
  const routes = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    routes.push({ name: m[1], path: m[2], component: m[3] });
  }
  return routes;
}

/**
 * 解析 imports.ts 与 extended-views.ts，建立 viewKey → 页面文件 的映射
 * 形如： `system_user: () => import('@/views/_business/user/index.vue')`
 *      `'crm_public-pool': () => import('@/views/crm/public-pool/index.vue')`
 */
function parseViewMap() {
  const map = new Map();
  const files = [path.join(ROOT, 'src/router/elegant/imports.ts'), path.join(ROOT, 'src/store/modules/route/extended-views.ts')];
  const re = /(['"]?)([\w-]+)\1\s*:\s*\(\)\s*=>\s*import\(\s*(['"])([^'"]+)\3\s*\)/g;
  for (const file of files) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = re.exec(text)) !== null) {
      map.set(m[2], clean(m[4]));
    }
  }
  return map;
}

// ==================== 2. 页面权限点扫描 ====================

/** 扫描结果缓存：file -> { declared, legacy, imports } */
const fileCache = new Map();

function scanFile(absPath) {
  if (fileCache.has(absPath)) return fileCache.get(absPath);

  const result = { declared: [], legacy: [], imports: [] };
  fileCache.set(absPath, result); // 先占位，防循环引用

  let text;
  try {
    text = fs.readFileSync(absPath, 'utf8');
  } catch {
    return result;
  }

  // 剥离注释后再做匹配：否则「说明性注释」里出现的示例权限码（如规范文档/代码注释里写的
  //   hasAuth('a:b:c')）会被当成真实权限点，既污染目录也会触发门禁误报。
  //   长度用空格补齐，保证 line 号计算仍与原文一致。
  const code = stripComments(text);

  // 2.1 声明式权限：export const XXX = { key: { code: 'a:b:c', name: '中文名' } }
  //     只认可形如 `模块:页面:动作`（两段冒号）的 code，避免把 mock.ts / portal-copy.ts
  //     这类恰好有 code/name 字段的普通对象误判成权限声明。
  const PERM_CODE_RE = /^[a-zA-Z][\w-]*(:[\w.-]+){2,3}$/;
  const declRe = /export\s+const\s+(\w+)\s*(?::[^=]+)?=\s*\{/g;
  let dm;
  while ((dm = declRe.exec(code)) !== null) {
    const braceIdx = code.indexOf('{', dm.index + dm[0].length - 1);
    const block = matchBrace(code, braceIdx);
    if (!block) continue;
    // 只有块内出现 code: 才认为是权限声明（排除普通配置对象）
    if (!/code\s*:/.test(block.content)) continue;

    const pairRe = /code\s*:\s*['"]([^'"]+)['"]/g;
    const nameRe = /name\s*:\s*['"]([^'"]+)['"]/g;
    const codes = [...block.content.matchAll(pairRe)].map(x => x[1]).filter(c => PERM_CODE_RE.test(c));
    const names = [...block.content.matchAll(nameRe)].map(x => x[1]);
    codes.forEach((code, i) => {
      result.declared.push({
        code,
        name: names[i] || null,
        constName: dm[1],
        source: toRel(absPath)
      });
    });
    declRe.lastIndex = block.end; // 跳过已解析块，避免嵌套误配
  }

  // 2.2 存量字面量：hasAuth('a:b:c') / hasAuth("a:b:c")
  //     在剥离注释后的 code 上匹配；line 号仍用原文 text 计算（stripComments 等长替换，下标可直接复用）
  const legacyRe = /hasAuth\(\s*['"]([^'"]+)['"]\s*\)/g;
  let lm;
  while ((lm = legacyRe.exec(code)) !== null) {
    const line = text.slice(0, lm.index).split('\n').length;
    result.legacy.push({ code: lm[1], line, source: toRel(absPath) });
  }

  // 2.3 记录相对/别名 import，用于把子组件与 perms.ts 纳入同一页面
  //     同时兼容静态 `from 'x'` / `import 'x'` 与动态 `import('x')`
  const impRe = /(?:from\s*|import\s*|\bimport\(\s*)['"](\.[^'"]+|@\/[^'"]+)['"]/g;
  let im;
  while ((im = impRe.exec(text)) !== null) {
    const resolved = resolveSpec(im[1], absPath);
    if (resolved) result.imports.push(resolved);
  }

  return result;
}

/** 从页面入口出发，递归收集自身 + 引用组件（depth 层）的权限点 */
function collectPagePerms(entryFile, depth = 3) {
  const declared = [];
  const legacy = [];
  const files = new Set();
  const seen = new Set();

  const visit = (file, d) => {
    if (d > depth || seen.has(file)) return;
    seen.add(file);
    files.add(file);
    const r = scanFile(file);
    declared.push(...r.declared);
    legacy.push(...r.legacy);
    r.imports.forEach(next => visit(next, d + 1));
  };
  visit(entryFile, 0);

  return { declared, legacy, files };
}

function toRel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/');
}

// ==================== 3. 主流程 ====================

async function main() {
  const t0 = Date.now();
  const startedAt = new Date().toISOString();

  const routes = parseRoutes();
  const viewMap = parseViewMap();
  const viewsDir = path.join(ROOT, 'src/views');

  const routeEntries = [];
  const permIndex = new Map(); // code -> { code, name, kind, files:Set }
  const unassigned = [];

  const bump = (code, name, kind, file) => {
    if (!permIndex.has(code)) permIndex.set(code, { code, name: name || null, kind, files: new Set() });
    const entry = permIndex.get(code);
    entry.files.add(file);
    // declared 的中文名优先级高于 legacy 的 null
    if (name && !entry.name) entry.name = name;
    if (kind === 'declared') entry.kind = 'declared';
  };

  for (const route of routes) {
    // 只要叶子视图路由：component 形如 'layout.base$view.x' 或 'view.x'
    const viewPart = route.component.includes('$') ? route.component.split('$').pop() : route.component;
    if (!viewPart.startsWith('view.')) continue;
    const viewKey = viewPart.slice('view.'.length);
    const viewSpec = viewMap.get(viewKey);
    if (!viewSpec) continue;
    const entryFile = path.resolve(ROOT, 'src', viewSpec.replace(/^@\//, ''));
    if (!fs.existsSync(entryFile)) continue;

    const { declared, legacy, files } = collectPagePerms(entryFile);
    const buttons = [];

    declared.forEach(d => {
      buttons.push({ code: d.code, name: d.name, kind: 'declared', source: d.source });
      bump(d.code, d.name, 'declared', d.source);
    });
    legacy.forEach(l => {
      buttons.push({ code: l.code, name: null, kind: 'legacy', line: l.line, source: l.source });
      bump(l.code, null, 'legacy', l.source);
    });

    // 同一权限点去重（按 code）
    const byCode = new Map();
    buttons.forEach(b => {
      if (!byCode.has(b.code)) byCode.set(b.code, b);
    });

    routeEntries.push({
      name: route.name,
      path: route.path,
      file: toRel(entryFile),
      files: [...files].map(toRel),
      buttons: [...byCode.values()]
    });
  }

  // 未被任何路由入口覆盖的权限点（全局组件、路由守卫、工具函数等）。
  // 注意要比对「路由访问过的全部文件」（入口 + 递归进来的子组件），
  // 否则像 TaskList.vue 这种被 index.vue 静态引入的子组件会被误判为未归属。
  const routeFiles = new Set(routeEntries.flatMap(r => r.files));
  for (const [code, info] of permIndex) {
    const onlyOutside = [...info.files].every(f => !routeFiles.has(f));
    if (onlyOutside) unassigned.push({ code, kind: info.kind, files: [...info.files] });
  }

  const allPerms = [...permIndex.values()].map(v => ({
    code: v.code,
    name: v.name,
    kind: v.kind,
    files: [...v.files]
  }));

  const routesWithButtons = routeEntries.filter(r => r.buttons.length > 0).length;
  const declaredCount = allPerms.filter(p => p.kind === 'declared').length;
  const legacyCount = allPerms.filter(p => p.kind === 'legacy').length;

  const catalog = {
    $schema: 'docs/20261015-按钮级权限设计方案.md',
    generatedAt: startedAt,
    summary: {
      routes: routeEntries.length,
      routesWithButtons,
      permsTotal: allPerms.length,
      permsDeclared: declaredCount,
      permsLegacy: legacyCount,
      unassignedPerms: unassigned.length
    },
    routes: routeEntries.sort((a, b) => a.path.localeCompare(b.path)),
    perms: allPerms.sort((a, b) => a.code.localeCompare(b.code)),
    unassigned
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');

  // 额外产出前端可 import 的 TS 文件（P2 授权弹框的虚拟按钮节点数据源）。
  // 为什么不在运行时读 JSON：JSON 在 dist 里要单独走 public/ 或 fetch，跨域与打包都麻烦；
  // 生成 TS 常量可直接被 Vite 打包与 tree-shake，且类型可推导。
  const tsOutPath = path.join(ROOT, 'src/service/api/system/perms-catalog.generated.ts');
  const pagePerms = routeEntries
    .filter(r => r.buttons.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(r => ({
      routeName: r.name,
      path: r.path,
      file: r.file,
      perms: r.buttons.map(b => ({ code: b.code, name: b.name })).sort((x, y) => x.code.localeCompare(y.code))
    }));

  const tsLines = [
    '/**',
    ' * 按钮权限目录（自动生成，请勿手改）。',
    ' *',
    ' * 由 `node scripts/scan-perms.mjs` 生成，数据源与 docs/generated/perms-catalog.json 一致。',
    ' * 用途：角色授权弹框把「代码里有、sys_menu 里没有」的权限点渲染为灰色虚拟 F 节点。',
    ' * 规范见 docs/20261015-按钮权限开发规范.md；改动请重跑扫描脚本，不要直接编辑本文件。',
    ` * 生成时间：${startedAt}`,
    ' */',
    '',
    '/** 页面代码里实际使用到的按钮权限点 */',
    'export interface PagePermEntry {',
    '  /** 页面路由名，用于与 sys_menu.route_name 对接 */',
    '  routeName: string;',
    '  /** 页面路由路径，仅用于人工核对 */',
    '  path: string;',
    '  /** 页面入口文件，仅用于人工核对 */',
    '  file: string;',
    '  /** 该页面按钮权限点，按 code 字典序 */',
    '  perms: Array<{ code: string; name: string | null }>;',
    '}',
    '',
    '/** 路由名 -> 该页面代码里的按钮权限点。仅收录有按钮的路由。 */',
    'export const PAGE_PERMS: PagePermEntry[] = ['
  ];
  for (const entry of pagePerms) {
    tsLines.push('  {');
    tsLines.push(`    routeName: ${JSON.stringify(entry.routeName)},`);
    tsLines.push(`    path: ${JSON.stringify(entry.path)},`);
    tsLines.push(`    file: ${JSON.stringify(entry.file)},`);
    tsLines.push('    perms: [');
    for (const p of entry.perms) {
      tsLines.push(`      { code: ${JSON.stringify(p.code)}, name: ${JSON.stringify(p.name)} },`);
    }
    tsLines.push('    ]');
    tsLines.push('  },');
  }
  tsLines.push('];');
  tsLines.push('');
  tsLines.push('/** 路由名 -> 该页面的按钮权限点（便于按 route_name 直接查） */');
  tsLines.push('export const PAGE_PERMS_BY_ROUTE: Record<string, PagePermEntry> = PAGE_PERMS.reduce(');
  tsLines.push('  (acc, cur) => {');
  tsLines.push('    acc[cur.routeName] = cur;');
  tsLines.push('    return acc;');
  tsLines.push('  },');
  tsLines.push('  {} as Record<string, PagePermEntry>');
  tsLines.push(');');
  tsLines.push('');

  // 用项目 prettier 格式化输出：生成物若格式不达标，每次重扫都会让 `eslint` 报一堆
  // prettier/prettier 警告（本文件不再手改，也就无法靠 --fix 长期维持）。
  // 这里显式格式化，保证「重扫 ⇒ 零 diff / 零 lint 噪音」。
  let tsOutput = tsLines.join('\n');
  if (prettier?.format) {
    try {
      // 选项必须与 eslint 里 prettier 规则一致，否则生成物每次都带 lint 噪音。
      // 仓库未落 .prettierrc，规则来自 @soybeanjs/eslint-config 的默认值，此处照抄：
      //   printWidth:120, singleQuote:true, trailingComma:'none', arrowParens:'avoid'
      const cfg = prettier.resolveConfig(tsOutPath) || {};
      tsOutput = await prettier.format(tsOutput, {
        ...cfg,
        printWidth: 120,
        singleQuote: true,
        trailingComma: 'none',
        arrowParens: 'avoid',
        parser: 'typescript'
      });
    } catch (err) {
      console.warn(`[scan-perms] prettier 格式化跳过（${err?.message || err}）`);
    }
  } else {
    console.warn('[scan-perms] 未加载到 prettier，生成物可能带 lint 噪音');
  }

  fs.mkdirSync(path.dirname(tsOutPath), { recursive: true });
  fs.writeFileSync(tsOutPath, tsOutput, 'utf8');

  if (!QUIET) {
    console.log(`[scan-perms] 路由 ${catalog.summary.routes} 条，其中含按钮 ${routesWithButtons} 条`);
    console.log(`[scan-perms] 权限点 ${catalog.summary.permsTotal} 个：声明式 ${declaredCount} / 存量字面量 ${legacyCount}`);
    console.log(`[scan-perms] 未归属到任何路由的权限点 ${unassigned.length} 个`);
    console.log(`[scan-perms] 输出 -> ${toRel(OUT_PATH)}（${Date.now() - t0}ms）`);
    console.log(`[scan-perms] 前端目录 -> ${toRel(tsOutPath)}（${pagePerms.length} 个页面）`);

    const sample = routeEntries.filter(r => r.buttons.length > 0).slice(0, 8);
    if (sample.length) {
      console.log('\n[scan-perms] 示例（前 8 条含按钮的路由）：');
      sample.forEach(r => {
        console.log(`  ${r.path}  (${r.name})`);
        r.buttons.slice(0, 6).forEach(b => console.log(`      - ${b.code}${b.name ? `  ${b.name}` : '  [未登记]'} [${b.kind}]`));
        if (r.buttons.length > 6) console.log(`      ... 共 ${r.buttons.length} 个`);
      });
    }
  }
}

main().catch(err => {
  console.error('[scan-perms] 失败：', err);
  process.exit(1);
});
