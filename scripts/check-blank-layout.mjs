#!/usr/bin/env node
/**
 * 20261109-chenweihua：layout.blank 路由登记门禁。
 *
 * 背景：layout.blank 只渲染页面内容，没有顶部标签栏。菜单「打开方式」配成
 *   tab标签页 时，页面依旧不会出现在标签栏里（20261109 的「办公管理」
 *   /wecom/apps-standalone、「后台服务配置」/wecom/services-config 就是踩了这个坑，
 *   排查半天才发现是路由布局的问题，不是菜单配置的问题）。
 *
 * 规则（任一不满足即退出码 1，阻断提交与构建）：
 *   1. src/router/routes 下手工登记的、以及 src/router/elegant/routes.ts 生成出来的
 *      layout.blank$view.X 路由，路径必须逐条登记在下方 ALLOWED_STANDALONE_PATHS 中，
 *      并写明"为什么它不会被菜单/标签栏打开"。没登记说明新增的页面很可能是业务页 ——
 *      这类页面必须用 layout.base（生成路由则改 elegant-router 的布局配置）。
 *   2. 双模式名单（src/constants/dual-mode-routes.ts）里的页面必须用 layout.base 承载，
 *      因为它们的设计前提就是"菜单点击 → 完整框架 + 标签栏"。
 *   3. layout.blank 的父级聚合路由（component: 'layout.blank' + children）只允许是
 *      设计器/编辑器这类整块全屏模块，路径前缀登记在 ALLOWED_STANDALONE_PREFIXES。
 *
 * 新增独立全屏页时的正确做法：
 *   - 页面确实面向外部用户、绝不会出现在菜单里 → 把路径登记到本文件的白名单，附原因；
 *   - 页面需要从菜单打开（尤其打开方式配 tab标签页）→ 路由改 layout.base，
 *     并在 src/constants/dual-mode-routes.ts 追加一条，直连/新窗口仍保持全屏。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROUTE_DIR = path.join(ROOT, 'src/router/routes');
const GENERATED_ROUTES_FILE = path.join(ROOT, 'src/router/elegant/routes.ts');
const DUAL_MODE_FILE = path.join(ROOT, 'src/constants/dual-mode-routes.ts');

/**
 * 允许使用 layout.blank$view.X 的站内路径（动态段之前的前缀精确匹配）。
 * 判据只有一条：这个页面本身不需要标签栏。菜单里若有点击入口，打开方式必须是
 * 整页替换(self) 或 新窗口(newPage)，一旦被改成 tab标签页 就会复现"点了不进标签栏"。
 * 新增条目必须写清楚用途，否则下一个人无法判断它是不是又漏在菜单里了。
 */
const ALLOWED_STANDALONE_PATHS = new Set([
  // 登录/错误/回调：无认证与异常场景的独立页
  '/login',
  '/social-callback',
  '/403',
  '/404',
  '/500',
  // 外部直达：匿名发起表单、文件预览、图标生成、日程
  '/workflow/workflow/external/start',
  '/file-preview',
  '/icon-generator',
  '/rili-calendar',
  // 文件共享匿名访问页：外部用户凭分享码直接打开（免登录、无菜单入口，天然不需要标签栏）
  '/filemanager/share',
  // 企业微信壳：/wecom 是 IM 全屏外壳（菜单打开方式 newPage）；
  // /wecom/chat、/wecom/apps 为壳内 Tab 的独立直达地址（20261112：与 /wecom 同一个 view.wecom 外壳，
  //   由组件内 TAB_BY_ROUTE_PATH 按 path 决定初始选中 Tab，只为能被地址栏直达/深链，不作菜单入口，
  //   布局必须与 /wecom 一致用 blank，否则多出后台框架反而破坏全屏 IM 观感）；
  // /wecom/apps 的菜单入口已改指 /wecom/apps-standalone；
  // /wecom/edit、/wecom/services 为菜单里整页打开的配置页；/wecom/training 为培训页。
  '/wecom',
  '/wecom/chat',
  '/wecom/apps',
  '/wecom/edit',
  '/wecom/services',
  '/wecom/training',
  // 流程门户轮播图：菜单里整页打开
  '/portal/portal/carousel',
  // avue 超级表格：配置器/预览器由配置列表页新窗口打开
  '/avue-config/editor',
  '/avue-config/preview',
  // 流程业务表格：应用配置「预览业务表格」window.open 新窗口打开，页面本身不需要标签栏
  '/workflow/business-table',
  // 综合设计工具：编辑/预览整块画布，菜单里整页打开
  '/design/editor',
  '/design/preview',
  // /svc/* 系列：后台管理页的"无导航副本"，供服务页新窗口打开；
  // 菜单指向的是它们对应的 /app-admin、/system/... 等 BaseLayout 版本。
  '/svc/basic',
  '/svc/basic-copy',
  '/svc/backup',
  '/svc/bidding',
  '/svc/monitor/performance',
  '/svc/monitor/heap',
  '/svc/monitor/websocket',
  '/svc/monitor/redis-console',
  '/svc/monitor/redis-cache',
  '/svc/monitor/resource-leak',
  '/svc/monitor/operlog',
  '/svc/monitor/thread',
  '/svc/user',
  '/svc/dept',
  '/svc/role',
  '/svc/menu',
  '/svc/dict',
  '/svc/post',
  '/svc/config',
  '/svc/classify',
  '/svc/app-admin',
  '/svc/workflow/definition',
  '/svc/formdesign',
  '/svc/login-settings',
  '/svc/login-editor',
  // 帮文库：页面自带顶栏、搜索与分类导航，整页全屏滚动，不依赖 OA 标签栏；
  // 三条路径分别是文库首页、分类列表页（/help-docs/category/:id）、文档预览页（/help-docs/doc/:id），
  // 后两条按 getStaticPath 的规则登记裁掉动态段后的前缀。
  '/help-docs',
  '/help-docs/category',
  '/help-docs/doc'
]);

/**
 * 允许以 layout.blank 作为父级聚合路由（带 children）的路径前缀。
 * 这些模块整体是全屏编辑器，子路由天然没有标签栏。
 */
const ALLOWED_STANDALONE_PREFIXES = ['/studio', '/design', '/form-create', '/svc/basic'];

/**
 * 双模式名单里的例外（一般不需要；确实无法改 base 时才登记并写原因）。
 */
const DUAL_MODE_ALLOWED_OVERRIDES = new Set();

/**
 * 去掉注释行。
 * 只清理"整行都是注释"的行（// 开头、块注释的 * 行），不跨行吞代码：
 * 之前用 /\/\*[\s\S]*?\*\// 全局清块注释，遇到注释里出现的 /* 会把后面大段真实路由一起吃掉。
 */
function stripComments(text) {
  return text
    .split('\n')
    .map(line => {
      const trimmed = line.trim();
      return trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') ? '' : line;
    })
    .join('\n');
}

/** 递归收集路由目录下的 .ts 文件 */
function listRouteFiles(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap(entry => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listRouteFiles(full);
      return entry.name.endsWith('.ts') ? [full] : [];
    })
    .sort();
}

/** 从路由对象里取 name/path。
 * name/path 一定紧挨在 component 之前，取 component 前面一小段文本，
 * 用最后一个 name 定位当前对象（模板字符串里的 ${...} 带花括号，按 '{' 回溯会错位）。
 */
function readNearestRouteHead(code, index) {
  const windowText = code.slice(Math.max(0, index - 800), index);
  const nameMatches = [...windowText.matchAll(/name:\s*'([^']+)'/g)];
  if (nameMatches.length === 0) return {};
  const last = nameMatches[nameMatches.length - 1];
  const tail = windowText.slice(last.index);
  const routePath = /path:\s*[`']([^`']+)[`']/.exec(tail)?.[1] ?? '';
  return { name: last[1], path: routePath };
}

/** 动态段（/:id、${xxx}）之前的静态前缀，用于白名单匹配 */
function getStaticPath(routePath) {
  const cut = routePath.indexOf('/:');
  return cut > 0 ? routePath.slice(0, cut) : routePath;
}

const blankViewRoutes = [];
const blankParentPrefixes = [];

// 手工路由 + elegant 生成路由一起查：生成路由的布局来自 elegant-router 配置，
// 配置一旦把业务页生成成 blank，同样会复现"配了 tab 却不进标签栏"，不能漏。
const ROUTE_FILES = [...listRouteFiles(ROUTE_DIR), GENERATED_ROUTES_FILE].filter(file => fs.existsSync(file));

for (const file of ROUTE_FILES) {
  const code = stripComments(fs.readFileSync(file, 'utf8'));
  const blankViewRe = /component:\s*'layout\.blank\$view\.([^']+)'/g;
  let match = blankViewRe.exec(code);
  while (match) {
    const head = readNearestRouteHead(code, match.index);
    blankViewRoutes.push({
      view: match[1],
      name: head.name,
      path: head.path,
      file: path.relative(ROOT, file)
    });
    match = blankViewRe.exec(code);
  }

  // 父级聚合路由：component: 'layout.blank'（不带 $view）+ children
  const blankParentRe = /component:\s*'layout\.blank'/g;
  match = blankParentRe.exec(code);
  while (match) {
    const head = readNearestRouteHead(code, match.index);
    if (head.path) blankParentPrefixes.push({ ...head, file: path.relative(ROOT, file) });
    match = blankParentRe.exec(code);
  }
}

const errors = [];

// `--list` 只打印当前解析到的 blank 路由，方便排查，不参与校验
if (process.argv.includes('--list')) {
  console.log('layout.blank$view 路由：');
  blankViewRoutes.forEach(route => console.log(`  ${route.path}  |  ${route.name}  |  ${route.view}`));
  console.log('layout.blank 父级路由：');
  blankParentPrefixes.forEach(route => console.log(`  ${route.path}  |  ${route.name}`));
  process.exit(0);
}

// 规则 1：blank$view 路由必须逐条登记（404 兜底路由没有真实页面，不参与登记）
for (const route of blankViewRoutes) {
  if (route.name !== 'not-found') {
    if (!route.path) {
      errors.push(
        `${route.file} 中 ${route.view} 的 layout.blank 路由无法解析 path，请保持 name/path/component 的书写顺序`
      );
    } else if (!ALLOWED_STANDALONE_PATHS.has(getStaticPath(route.path))) {
      errors.push(`未登记的 layout.blank 路由：${route.path}（name: ${route.name || '-'}，view: ${route.view}）`);
    }
  }
}

// 规则 3：blank 父级聚合路由只允许设计器类模块
for (const route of blankParentPrefixes) {
  const allowed = ALLOWED_STANDALONE_PREFIXES.some(
    prefix => route.path === prefix || route.path.startsWith(`${prefix}/`)
  );
  if (!allowed) {
    errors.push(`layout.blank 父级路由不在允许前缀内：${route.path}（name: ${route.name || '-'}）`);
  }
}

// 规则 2：双模式名单必须使用 layout.base
if (fs.existsSync(DUAL_MODE_FILE)) {
  const dualModeCode = stripComments(fs.readFileSync(DUAL_MODE_FILE, 'utf8'));
  const dualModeRe = /\{\s*name:\s*'([^']+)',\s*path:\s*'([^']+)'/g;
  const blankPaths = new Set(blankViewRoutes.map(item => item.path));
  let match = dualModeRe.exec(dualModeCode);
  while (match) {
    const [, name, dualPath] = match;
    const hitsBlankView = blankPaths.has(dualPath);
    const hitsBlankParent = ALLOWED_STANDALONE_PREFIXES.some(
      prefix => dualPath === prefix || dualPath.startsWith(`${prefix}/`)
    );
    if ((hitsBlankView || hitsBlankParent) && !DUAL_MODE_ALLOWED_OVERRIDES.has(name)) {
      errors.push(`双模式路由必须用 layout.base 承载：${dualPath}（name: ${name}）—— layout.blank 没有标签栏`);
    }
    match = dualModeRe.exec(dualModeCode);
  }
}

if (errors.length > 0) {
  console.error('\n[check-blank-layout] 失败：以下 layout.blank 路由不符合约定\n');
  errors.forEach(message => console.error(`  ✗ ${message}`));
  console.error(
    '\n说明：layout.blank 没有顶部标签栏，菜单「打开方式」配 tab标签页 时不会出现在标签栏。\n' +
      '  · 页面需要从菜单打开 → 路由改 layout.base，并在 src/constants/dual-mode-routes.ts 登记；\n' +
      '  · 确实是外部用户专用的独立全屏页 → 在 scripts/check-blank-layout.mjs 的\n' +
      '    ALLOWED_STANDALONE_PATHS 里登记路径并写明原因。\n'
  );
  process.exit(1);
}

console.log(`[check-blank-layout] 通过：已登记 ${blankViewRoutes.length} 条 layout.blank 路由，双模式名单布局一致。`);
