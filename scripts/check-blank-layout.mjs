#!/usr/bin/env node
/**
 * 20261112-chenweihua：路由布局门禁（layout.blank / meta.standalone / 派生名单一致性）。
 *
 * 为什么要改成这套规则：
 *   layout.blank 只渲染页面内容，BlankLayout 里压根没有顶部标签栏组件，
 *   所以菜单「打开方式」一旦配成 tab标签页 / 当前窗口，页面注定不会进标签栏 ——
 *   而且不报任何错，排查成本极高（20261109 的「办公管理」「后台服务配置」、20261112 的
 *   「消息 /wecom/chat」「基础设置 /svc/basic」全是同一个坑，每出现一次就要改一次路由）。
 *
 *   本仓原本有 56 条 layout.blank 路由，等于 56 个「菜单里配了也不生效」的暗坑。
 *   现在把语义收敛成一条：默认全屏用 meta.standalone 表达，布局一律用 layout.base，
 *   blank 只保留给「永远不会出现在菜单里」的匿名页与整块全屏设计器。
 *   独立访问页名单（src/constants/standalone-routes.ts）不再是手工维护，
 *   而是由 migrate 工具从路由表派生 —— 路由声明就是唯一事实来源。
 *
 * 规则（任一不满足退出码 1，阻断提交与构建）：
 *   1. layout.blank$view.X 的路径必须逐条登记在 KEEP_BLANK_PATHS 并写明原因；
 *      未登记的报错提示跑迁移工具，业务页一律转成 layout.base + meta.standalone。
 *   2. layout.blank 的父级聚合路由（component: 'layout.blank' + children）只允许整块全屏
 *      设计器模块（KEEP_BLANK_PREFIXES）。
 *   3. meta.standalone 必须配 layout.base：标了 standalone 却还是 blank 布局，等于白标
 *      （菜单点进去依然没有标签栏），直接报错。
 *   4. constants/standalone-routes.ts 的内容必须与路由表里所有 meta.standalone 路由一致，
 *      派生文件被手工改动或忘记重跑工具都会在这里暴露。
 *
 * 用法：
 *   node scripts/check-blank-layout.mjs            校验
 *   node scripts/check-blank-layout.mjs --list     打印当前 blank / standalone 路由清单
 *   node scripts/migrate-blank-to-base.mjs         把未迁移的 blank 业务路由转成 base + standalone
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** 仓库根目录（migrate 工具复用，避免两处各自算一遍相对路径） */
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROUTE_DIR = path.join(ROOT, 'src/router/routes');
const GENERATED_ROUTES_FILE = path.join(ROOT, 'src/router/elegant/routes.ts');
const STANDALONE_LIST_FILE = path.join(ROOT, 'src/constants/standalone-routes.ts');

/**
 * 允许继续使用 layout.blank$view.X 的路径（静态前缀精确匹配）。
 *
 * 判据只有一条：这个页面永远不可能被菜单/标签栏打开。
 * 一旦它出现在菜单里，就必须是 layout.base + meta.standalone —— 全屏观感与 blank 完全一致
 * （BaseLayout 的全屏分支对 standalone 页面复刻的就是 BlankLayout 的容器），但多了菜单 tab 能力。
 * 反过来说，登记在这里的页面如果被配进菜单，就是"打开方式不生效"的隐患，所以宁缺毋滥。
 */
export const KEEP_BLANK_PATHS = new Set([
  // 认证与异常：无登录态/错误兜底页，套框架既没意义也会触发多余的菜单拉取
  '/login',
  '/social-callback',
  '/403',
  '/404',
  '/500',
  // 匿名直达：外部用户免登录打开，没有 OA 框架上下文
  '/workflow/workflow/external/start',
  '/filemanager/share',
  // 20261116-chenweihua：数据查询系统对外公开查询页（/dq/{code}），外部访客免登录打开，
  // 只展示查询表单与结果，不套 OA 框架；对应 builtin.ts 的 DATAQUERY_OPEN_ANON_ROUTE。
  '/dq',
  // 20261216-chenweihua：表单附件「扫码上传」手机端落地页（?token=一次性令牌），
  // 与 /filemanager/share 同一口径，必须留在 blank，不能跑 migrate 转 base：
  //   1. layout.base 依赖登录态并会拉菜单，匿名手机访客进去只会被守卫踢去登录页；
  //   2. 页面本身 hideInMenu，永远不会从菜单/标签栏打开，转成 standalone 换不来任何收益，
  //      反而把这个匿名路径写进 standalone-routes.ts，污染它的两处冷启动兜底
  //      （根路径重定向、首页标签注册）；
  //   3. 注意 KEEP_BLANK_PREFIXES 里的 /form-create 只放过「父级聚合路由」，
  //      单页 blank$view 仍须在此逐条登记 —— 本条就是因此被拦下的。
  // 对应 builtin.ts 的 FORM_CREATE_SCAN_UPLOAD_ANON_ROUTE、
  // guard/route.ts 的 ANON_FORM_SCAN_UPLOAD_PATH（免登录放行按精确 path，不放前缀）。
  '/form-create/scan-upload',
  // 整块全屏编辑器：画布要铺满视口，套框架会挤压编辑区并撑出滚动条
  '/svc/login-editor',
  '/avue-config/editor',
  '/avue-config/preview',
  '/design/editor',
  '/design/preview',
  // AI 原生投影工作台：整块全屏 Schema 渲染区，constant + hideInMenu，
  // 只作为受白名单约束的独立操作投影入口，永远不从菜单或标签栏打开
  '/ai-native-shell'
]);

/** 允许以 layout.blank 作为父级聚合路由（带 children）的前缀：整模块都是全屏编辑器 */
// 20261115-chenweihua：/partner 从前缀名单里摘掉——该模块父路由已改用 view.partnerShell
// 自带的常驻外壳（不再经 layout.blank），名单里留着等于给后续误用 blank 开后门。
// 20261115-mavis：/procurement —— 对外采购门户独立站（匿名直达、hideInMenu、PqSiteShell 全屏外壳自管滚动），
// 永远不会被菜单/标签栏打开，与 studio 整块全屏同口径，登记整前缀（路由块见 routes/index.ts 末尾采购门户段）。
export const KEEP_BLANK_PREFIXES = ['/studio', '/design', '/form-create', '/procurement'];

/** 参与扫描的路由文件：手工登记的 routes/**.ts + elegant 生成的 routes.ts */
export function listRouteFiles(dir = ROUTE_DIR) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap(entry => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listRouteFiles(full);
      return entry.name.endsWith('.ts') ? [full] : [];
    })
    .sort();
}

/**
 * 只清掉「整行是注释」的行（// 开头、块注释的 * 行、/* 开头的行）。
 * 不要用 /\/\*[\s\S]*?\*\// 全局清块注释：注释里出现的 /* 会把后面大段真实路由一起吃掉。
 *
 * 关键点：注释行用等长的空格填充而不是删除，保证「字符偏移量与原文件完全一致」——
 * migrate 工具拿 scanRoutes 返回的 index 去改原始文件时，偏移量错位就会改坏路由。
 */
export function stripComments(text) {
  return text
    .split('\n')
    .map(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')
        ? ' '.repeat(line.length)
        : line;
    })
    .join('\n');
}

/**
 * 取 component 所属路由对象的 name/path。
 * name、path 一定紧挨在 component 之前（三个文件都按 name → path → component → meta 的顺序书写），
 * 所以往前开一个窗口取最后一个 name，再在其后找 path。
 * 模板字符串里的 ${...} 带花括号，按 '{' 回溯会错位，故不用花括号定界。
 */
export function readNearestRouteHead(code, index) {
  const windowText = code.slice(Math.max(0, index - 800), index);
  const nameMatches = [...windowText.matchAll(/name:\s*'([^']+)'/g)];
  if (nameMatches.length === 0) return {};
  const last = nameMatches[nameMatches.length - 1];
  const tail = windowText.slice(last.index);
  const routePath = /path:\s*[`']([^`']+)[`']/.exec(tail)?.[1] ?? '';
  return { name: last[1], path: routePath };
}

/**
 * 单条 blank 路由的登记校验（规则 1 + 2）：合规返回空串，否则返回错误说明。
 *
 * 20261112-chenweihua：抽成纯函数而不是在循环里连续 continue —— 本仓 eslint 开了 no-continue，
 * 且把「怎么判」与「收集错误」分开后，三条分支的边界一眼可读。
 */
function checkBlankRouteRegistration(route) {
  // 404 兜底路由（layout.blank$view.function-exe）没有真实页面，不参与登记
  if (route.name === 'not-found') return '';
  if (!route.path) {
    return `${route.file} 中 ${route.view || route.kind} 的 layout.blank 路由解析不到 path，请保持 name/path/component 的书写顺序`;
  }
  if (route.kind === 'parent') {
    const allowed = KEEP_BLANK_PREFIXES.some(prefix => route.path === prefix || route.path.startsWith(`${prefix}/`));
    return allowed ? '' : `layout.blank 父级路由不在允许前缀内：${route.path}（name: ${route.name || '-'}）`;
  }
  return KEEP_BLANK_PATHS.has(getStaticPath(route.path))
    ? ''
    : `未迁移的 layout.blank 业务路由：${route.path}（name: ${route.name || '-'}，view: ${route.view}）`;
}

/** 动态段（/:id、${xxx}）之前的静态前缀，用于白名单匹配 */
export function getStaticPath(routePath) {
  const cut = routePath.indexOf('/:');
  return cut > 0 ? routePath.slice(0, cut) : routePath;
}

/**
 * 扫描路由表，产出两类结果：
 *   blankRoutes —— 所有 layout.blank（$view 与父级聚合）条目
 *   standaloneRoutes —— 所有 meta.standalone 条目（含 layout.base 的独立访问页）
 * 供门禁校验与迁移工具复用，保证两边看到的是同一份事实。
 */
export function scanRoutes() {
  const files = [...listRouteFiles(), GENERATED_ROUTES_FILE].filter(file => fs.existsSync(file));
  const blankRoutes = [];
  const standaloneRoutes = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const code = stripComments(fs.readFileSync(file, 'utf8'));

    // layout.blank$view.X：单页全屏
    // componentIndex 记录匹配位置，供 migrate 工具精确改写（同一 $view 可能被多条路由复用，
    // 靠字面量 lastIndexOf 定位会改到错误的对象，所以必须逐条带位置）
    const blankViewRe = /component:\s*'layout\.blank\$view\.([^']+)'/g;
    for (const match of code.matchAll(blankViewRe)) {
      const head = readNearestRouteHead(code, match.index);
      blankRoutes.push({ kind: 'view', view: match[1], ...head, file: rel, index: match.index });
    }

    // layout.blank（闭合引号紧跟 blank，因此天然不含 'layout.blank$view.x'）：父级聚合路由
    for (const match of code.matchAll(/component:\s*'layout\.blank'/g)) {
      const head = readNearestRouteHead(code, match.index);
      if (head.path) blankRoutes.push({ kind: 'parent', view: '', ...head, file: rel, index: match.index });
    }

    // meta.standalone：独立访问页声明（判定链里的「默认全屏」）
    for (const match of code.matchAll(/\bstandalone:\s*true\b/g)) {
      const head = readNearestRouteHead(code, match.index);
      if (head.name) standaloneRoutes.push({ ...head, file: rel });
    }
  }

  return { blankRoutes, standaloneRoutes };
}

/**
 * 校验 standaloneRoutes 与 constants/standalone-routes.ts 一致。
 * 后者是给「拿不到路由表」的两处用的静态兜底（根路径重定向、冷启动首页标签），
 * 内容必须由工具从路由表派生，不能手工加删。
 */
export function readStandaloneListFile(file = STANDALONE_LIST_FILE) {
  if (!fs.existsSync(file)) return [];
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  return [...code.matchAll(/\{\s*name:\s*'([^']+)',\s*path:\s*'([^']+)'/g)].map(([, name, itemPath]) => ({
    name,
    path: itemPath
  }));
}

/**
 * 门禁主体（四条规则）。
 * 必须包在 main() 里：本文件同时被 migrate 工具 import，
 * 顶层直接跑校验会让工具在引入时连带执行规则、甚至中途 process.exit。
 */
function main() {
  const { blankRoutes, standaloneRoutes } = scanRoutes();

  if (process.argv.includes('--list')) {
    console.log('layout.blank 路由：');
    blankRoutes.forEach(r => console.log(`  ${r.path}  |  ${r.name}  |  ${r.kind}${r.view ? `  |  ${r.view}` : ''}`));
    console.log('meta.standalone 路由：');
    standaloneRoutes.forEach(r => console.log(`  ${r.path}  |  ${r.name}`));
    process.exit(0);
  }

  const errors = [];

  // 规则 1 + 2：blank 路由必须在白名单内
  blankRoutes.forEach(route => {
    const message = checkBlankRouteRegistration(route);
    if (message) errors.push(message);
  });

  // 规则 3：standalone 必须配 layout.base
  const blankPaths = new Set(blankRoutes.map(r => r.path));
  for (const route of standaloneRoutes) {
    if (route.path && blankPaths.has(route.path)) {
      errors.push(
        `meta.standalone 却用 layout.blank 承载：${route.path}（name: ${route.name}）—— blank 没有标签栏，声明不会生效`
      );
    }
  }

  // 规则 4：派生名单与路由表一致
  const listFile = readStandaloneListFile();
  const expected = [...new Set(standaloneRoutes.filter(r => r.path).map(r => `${r.name}|${r.path}`))].sort();
  const actual = [...new Set(listFile.map(r => `${r.name}|${r.path}`))].sort();
  if (expected.join(',') !== actual.join(',')) {
    const missing = expected.filter(item => !actual.includes(item));
    const extra = actual.filter(item => !expected.includes(item));
    const detail = [
      missing.length ? `名单缺少：${missing.join('、')}` : '',
      extra.length ? `名单多余：${extra.join('、')}` : ''
    ]
      .filter(Boolean)
      .join('；');
    errors.push(`constants/standalone-routes.ts 与路由表不一致（${detail || '内容不匹配'}）`);
  }

  if (errors.length > 0) {
    console.error('\n[check-blank-layout] 失败：以下路由布局不符合约定\n');
    errors.forEach(message => console.error(`  ✗ ${message}`));
    console.error(
      '\n说明：layout.blank 没有顶部标签栏，菜单「打开方式」配 tab标签页 / 当前窗口 时不会进标签栏。\n' +
        '  · 业务页需要从菜单打开 → 跑 node scripts/migrate-blank-to-base.mjs，\n' +
        '    会自动转成 layout.base + meta.standalone 并重建 constants/standalone-routes.ts；\n' +
        '  · 确实是匿名直达页或整块全屏设计器 → 在 scripts/check-blank-layout.mjs 的\n' +
        '    KEEP_BLANK_PATHS / KEEP_BLANK_PREFIXES 里登记并写明原因。\n'
    );
    process.exit(1);
  }

  console.log(
    `[check-blank-layout] 通过：blank 保留 ${blankRoutes.filter(r => r.kind === 'view').length} 条（均为匿名页/设计器）、` +
      `父级聚合 ${blankRoutes.filter(r => r.kind === 'parent').length} 条，独立访问页 ${standaloneRoutes.length} 条与派生名单一致。`
  );
}

// 只有直接 `node scripts/check-blank-layout.mjs` 才执行；被 import 时只暴露函数与常量
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
