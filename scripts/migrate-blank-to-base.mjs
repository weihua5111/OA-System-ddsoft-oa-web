#!/usr/bin/env node
/**
 * 20261112-chenweihua：菜单「打开方式」一劳永逸迁移工具。
 *
 * 解决的是什么问题：
 *   layout.blank 里没有顶部标签栏组件，所以任何用 blank 承载的路由，在菜单里把打开方式
 *   配成【tab标签页】/【当前窗口】都不会生效 —— 不报错、不提示，只能一个个排查。
 *   本仓原有 56 条 blank 路由，其中几十条是"后台管理页的无导航副本"（/svc/*、/wecom/*、
 *   /help-docs 等），全都是潜在暗坑；改完一批（/wecom/chat）下一批（/svc/basic）又冒出来。
 *
 * 本工具把一次性收敛做完，之后新增页面只需在路由 meta 上写 standalone，不再逐个处理：
 *   1. 业务类 blank 路由 → `layout.base$view.X` + `meta.standalone: true`
 *      （BaseLayout 的全屏分支对 standalone 页面复刻的就是 BlankLayout 的容器与边距规则，
 *        观感不变；但从此菜单点击会自动补 _nav=1，【tab标签页】直接生效）
 *   2. 原 dual-mode-routes.ts 手工名单里的 base 路由 → 补 `meta.standalone: true`
 *      （名单的历史职责被路由声明接管，文件本身改由本工具派生）
 *   3. 重建 src/constants/standalone-routes.ts（派生文件，只服务"拿不到路由表"的两处兜底）
 *   4. 打印需要人工确认高度适配的页面清单（根容器写死 100vh 的，在框架里会高出一个头部）
 *
 * 匿名页与整块全屏设计器保持 layout.blank 不动（清单见 check-blank-layout.mjs 的 KEEP_BLANK_*）。
 * 边距无需处理：blank-layout 与 base-layout 用的是同一个 FULLSCREEN_NO_PADDING_PREFIXES 判定，
 * 迁移前后完全一致，所以这里刻意不写 noPadding（多写一个字段反而会和名单漂移）。
 *
 * 用法：
 *   node scripts/migrate-blank-to-base.mjs            预演，只打印将要做的改动
 *   node scripts/migrate-blank-to-base.mjs --apply    真正写文件
 * 幂等：已带 standalone 的路由不会被重复注入，可反复执行。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  KEEP_BLANK_PATHS,
  ROOT,
  getStaticPath,
  listRouteFiles,
  readNearestRouteHead,
  scanRoutes,
  stripComments
} from './check-blank-layout.mjs';

const APPLY = process.argv.includes('--apply');
const GENERATED_ROUTES_FILE = path.join(ROOT, 'src/router/elegant/routes.ts');
const DUAL_MODE_FILE = path.join(ROOT, 'src/constants/dual-mode-routes.ts');
const STANDALONE_LIST_FILE = path.join(ROOT, 'src/constants/standalone-routes.ts');
const ROUTE_FILES = [...listRouteFiles(), GENERATED_ROUTES_FILE].filter(file => fs.existsSync(file));

/**
 * 读路由文件，同时返回原文与"注释清零但长度不变"的版本。
 *
 * 为什么必须两份：扫描要用去注释后的代码（否则会命中注释里写的 layout.blank$view.x 示例），
 * 改写必须用原文（注释是真内容）；而改写要用扫描得到的下标，
 * 所以 stripComments 用等长空格填充，保证两份的下标一一对应。
 */
function readRouteFile(abs) {
  const raw = fs.readFileSync(abs, 'utf8');
  return { raw, stripped: stripComments(raw) };
}

/** 路由文件缓存：一次运行里多个环节（blank 扫描、base 扫描、写回）共用同一份原文 */
const fileCache = new Map();
function loadRouteFiles() {
  if (fileCache.size === 0) {
    for (const abs of ROUTE_FILES) {
      const rel = path.relative(ROOT, abs).replace(/\\/g, '/');
      fileCache.set(rel, { abs, ...readRouteFile(abs) });
    }
  }
  return fileCache;
}

/** 扫描所有 layout.base$view.X 单页路由（带下标，供第 2 步补 standalone） */
function scanBaseViewRoutes() {
  const routes = [];
  for (const [rel, entry] of loadRouteFiles()) {
    for (const match of entry.stripped.matchAll(/component:\s*'layout\.base\$view\.([^']+)'/g)) {
      routes.push({
        view: match[1],
        ...readNearestRouteHead(entry.stripped, match.index),
        file: rel,
        index: match.index
      });
    }
  }
  return routes;
}

/**
 * 往路由对象的 meta 里注入字段（幂等：已存在的键跳过）。
 *
 * 三个路由文件都由 prettier 保证 name → path → component → meta 的书写顺序，
 * 所以从 component 往后遇到的第一个 meta: { 就是本条路由自己的；
 * 若在遇到 meta 之前先遇到 name: ' ，说明下一条路由开始了，即本条路由没有 meta，就在 component 后补一个。
 *
 * @param {string} raw 文件原文
 * @param {number} componentEnd component 字面量结束位置（右开）
 * @param {string[]} keys 要注入的 meta 键（值固定 true）
 * @returns {{ code: string, changed: boolean, reason: string }}
 */
function injectMetaFields(raw, componentEnd, keys) {
  const comma = raw.indexOf(',', componentEnd);
  const between = comma < 0 ? '' : raw.slice(componentEnd, comma);
  // component 后面先遇到 }，说明它是对象的最后一个属性，此时第一个逗号已在外层，
  // 按常规路径注入会把 meta 写到对象外面 —— 宁可报失败交人工处理，也不写坏文件。
  if (comma < 0 || /[}\]]/.test(between)) return { code: raw, changed: false, reason: '无法定位 meta' };
  const afterIndex = comma + 1;
  const tail = raw.slice(afterIndex, afterIndex + 1200);
  const metaAt = tail.search(/\bmeta:\s*\{/);
  const nextNameAt = tail.search(/\bname:\s*'/);
  const hasOwnMeta = metaAt >= 0 && (nextNameAt < 0 || metaAt < nextNameAt);

  // 无 meta：在 component 后补一个 meta 块（键顺序无关，prettier 会排版）
  if (!hasOwnMeta) {
    const block = `,\n      meta: { ${keys.map(key => `${key}: true`).join(', ')} }`;
    return { code: raw.slice(0, comma) + block + raw.slice(comma), changed: true, reason: keys.join('+') };
  }

  const metaBody = tail.slice(metaAt, nextNameAt > 0 ? nextNameAt : 1200);
  const missing = keys.filter(key => !new RegExp(`\\b${key}\\s*:`).test(metaBody));
  if (missing.length === 0) return { code: raw, changed: false, reason: '字段已存在' };

  // 定位到 meta 的左花括号（metaBody 相对 metaAt 的偏移，再加 metaAt 得到绝对位置）
  const braceAbs = afterIndex + metaAt + metaBody.search(/\{/);
  const text = missing.map(key => ` ${key}: true,`).join('');
  return {
    code: raw.slice(0, braceAbs + 1) + text + raw.slice(braceAbs + 1),
    changed: true,
    reason: missing.join('+')
  };
}

const report = { migrated: [], kept: [], seeded: [], idempotent: [], failed: [] };

// ==================== 汇总每条路由的改写动作 ====================
/** targets: 一条路由 = 一个文件 + 一个 component 下标 + 要替换的 component 文本 + 要注入的 meta 键 */
const targets = new Map();
const { blankRoutes, standaloneRoutes } = scanRoutes();
const baseViewRoutes = scanBaseViewRoutes();

/**
 * 组装一条改写动作（第 1、2 步共用，差别只在 component 文本）。
 * key 用「文件 + component 下标」，同一条路由被重复扫到也只落一次，保证幂等。
 */
function addTarget(route, from, to) {
  targets.set(`${route.file}#${route.index}`, {
    file: route.file,
    index: route.index,
    name: route.name,
    path: route.path,
    from,
    to,
    keys: ['standalone'],
    view: route.view,
    label: `${route.path}（${route.name}）`
  });
}

// 第 1 步：业务类 blank 路由 → base + standalone
// 父级聚合路由（kind=parent）不动：整块全屏设计器的子页要跟着父级留在 blank；
// not-found 是 404 兜底、没有真实页面；KEEP_BLANK_PATHS 里的是刻意保留全屏的匿名页。
blankRoutes
  .filter(route => route.kind === 'view' && route.name !== 'not-found' && Boolean(route.path))
  .forEach(route => {
    if (KEEP_BLANK_PATHS.has(getStaticPath(route.path))) {
      report.kept.push(route.path);
      return;
    }
    addTarget(route, `layout.blank$view.${route.view}`, `layout.base$view.${route.view}`);
    report.migrated.push(route.path);
  });

// 第 2 步：原双模式名单里的 base 路由补 standalone（名单文件不存在时自动跳过，保证幂等）
if (fs.existsSync(DUAL_MODE_FILE)) {
  const legacyPaths = new Set(
    [...fs.readFileSync(DUAL_MODE_FILE, 'utf8').matchAll(/\{\s*name:\s*'([^']+)',\s*path:\s*'([^']+)'/g)].map(m => m[2])
  );
  const alreadyStandalone = new Set(standaloneRoutes.map(r => r.path));
  baseViewRoutes
    .filter(route => route.name && legacyPaths.has(route.path) && !alreadyStandalone.has(route.path))
    .forEach(route => {
      addTarget(route, `layout.base$view.${route.view}`, `layout.base$view.${route.view}`);
      report.seeded.push(route.path);
    });
}

// 已经声明过 standalone 的路由（重跑场景）
for (const route of standaloneRoutes) {
  if (!report.migrated.includes(route.path) && !report.seeded.includes(route.path)) {
    report.idempotent.push(`${route.path}（已声明）`);
  }
}

// ==================== 按文件写回（下标从大到小，避免前面的改写移动后面的下标） ====================
const byFile = new Map();
for (const target of targets.values()) {
  if (!byFile.has(target.file)) byFile.set(target.file, []);
  byFile.get(target.file).push(target);
}

/**
 * 改写单条路由：校验下标 → 注入 meta → 替换 component。
 *
 * 返回 { code, message }：message 非空即本条跳过（宁可不动，也绝不写坏文件），
 * 由调用方把原因汇总进 report.failed。写成独立函数而不是循环内 continue（本仓 eslint 开了 no-continue）。
 */
function applyTarget(code, rel, target) {
  // 下标来自去注释文本，与原文等长；先校验内容，防止并发修改导致错位
  const literal = `component: '${target.from}'`;
  if (code.slice(target.index, target.index + literal.length) !== literal) {
    return { code, message: `${rel} 下标 ${target.index} 处不是 ${literal}（文件被并发改动，请重跑）` };
  }
  const injected = injectMetaFields(code, target.index + literal.length, target.keys);
  if (injected.reason === '无法定位 meta') {
    return { code, message: `${target.label}：component 后无法定位自身 meta，请手工改写` };
  }
  if (injected.reason === '字段已存在') report.idempotent.push(target.label);
  // 必须按下标切片替换：String.replace(字符串) 只替换全文第一处，
  // 而同一 component 字面量会被多条路由共用（/wecom 与 /wecom/apps 都是 view.wecom），
  // 用 replace 会改到别的对象上。注入只发生在 component 之后，此处下标仍然有效。
  const toLiteral = `component: '${target.to}'`;
  return {
    code: injected.code.slice(0, target.index) + toLiteral + injected.code.slice(target.index + literal.length),
    message: ''
  };
}

const doneTargets = [];
byFile.forEach((list, rel) => {
  const entry = loadRouteFiles().get(rel);
  let code = entry.raw;
  // 下标从大到小处理，前面的改写不会移动后面待改写内容的下标
  [...list]
    .sort((a, b) => b.index - a.index)
    .forEach(target => {
      const result = applyTarget(code, rel, target);
      if (result.message) {
        report.failed.push(result.message);
        return;
      }
      code = result.code;
      doneTargets.push(target);
    });
  if (APPLY && code !== entry.raw) fs.writeFileSync(entry.abs, code, 'utf8');
});

// ==================== 重建派生名单 ====================
// 最终 standalone 集合 = 本次动作 + 磁盘上已声明的（重跑时不能丢）
const finalSet = new Map();
for (const route of standaloneRoutes) if (route.name && route.path) finalSet.set(`${route.name}|${route.path}`, route);
for (const target of doneTargets) if (target.name && target.path) finalSet.set(`${target.name}|${target.path}`, target);
const unique = [...finalSet.values()].sort((a, b) => a.path.localeCompare(b.path));

if (APPLY) {
  // 整份名单用一个模板字面量写出（不是字符串数组 join）：
  // 生成的 TS 里 `split('?')` 这类引号在单引号字符串中必须转义，而 prettier 又会把
  // "转义成本更高的字符串"改成双引号 —— 脚本自身与派生文件会互相改坏格式。
  // 模板字面量的内容 prettier 原样保留，写一次就是稳定形态。
  // 注意：正则里的 \/ 要写成两条反斜杠，模板字面量才会输出单反斜杠。
  fs.writeFileSync(
    STANDALONE_LIST_FILE,
    `/**
 * 独立访问页 path 名单（AUTO-GENERATED，请勿手工编辑）。
 *
 * 20261112-chenweihua：由 scripts/migrate-blank-to-base.mjs 从路由表的 meta.standalone 派生。
 *
 * 为什么还需要这份文件：绝大多数消费方都能直接读到路由 meta
 * （BaseLayout 用 route.meta.standalone，菜单点击用 router.resolve(path).meta.standalone），
 * 只有两处发生在「路由表还拿不到」的时刻，需要按 path 兜底：
 *   1. src/router/routes/builtin.ts 的 createRootRedirect —— 根路径 / 重定向到首页时决定是否补 _nav=1；
 *   2. src/store/modules/tab/shared.ts 的 initHomeTab fallback —— 冷启动首页标签尚未注册成路由。
 * 新增/删除独立访问页只改路由 meta，然后重跑迁移工具重建本文件；
 * 手工改动会被 scripts/check-blank-layout.mjs 的规则 4 判为与路由表不一致而拦住提交。
 */
export interface StandaloneRoute {
  /** vue 路由名（路由配置里的 name） */
  name: string;
  /** 访问路径（以 / 开头，含动态段时保留 :param 写法） */
  path: string;
}

export const STANDALONE_ROUTES: StandaloneRoute[] = [
${unique.map(r => `  { name: '${r.name}', path: '${r.path}' }`).join(',\n')}
];

/** 按路径判断（自动去掉查询参数与末尾斜杠） */
export function isStandalonePath(itemPath: string): boolean {
  const clean = String(itemPath).split('?')[0].replace(/\\/+$/, '') || '/';
  return STANDALONE_ROUTES.some(item => item.path === clean);
}
`,
    'utf8'
  );
}

// ==================== 高度适配报告 ====================
/** 视图注册表：把 $view.xxx 的 key 还原成 .vue 文件（elegant 用下划线键，路由里可能写成连字符） */
function buildViewFileMap() {
  const map = new Map();
  // filter 掉不存在的注册表再遍历：本仓 eslint 开了 no-continue，且少一层嵌套
  ['src/router/elegant/imports.ts', 'src/store/modules/route/extended-views.ts']
    .map(rel => path.join(ROOT, rel))
    .filter(abs => fs.existsSync(abs))
    .forEach(abs => {
      const matches = fs
        .readFileSync(abs, 'utf8')
        .matchAll(/['"]?([A-Za-z0-9_$-]+)['"]?\s*:\s*\(\)\s*=>\s*import\(['"]([^'"]+)['"]\)/g);
      [...matches].forEach(m => {
        const key = m[1].replace(/^\$/, '');
        const file = m[2].replace('@/views/', 'src/views/').replace(/^\.\.\//, '');
        const full = file.endsWith('.vue') ? file : `${file}.vue`;
        // 三种键写法都指向同一个文件：路由里 $view 的 key 可能是连字符或下划线，
        // 而 elegant 生成的是下划线键，全部登记才不会漏报。
        map.set(key, full);
        map.set(key.replace(/_/g, '-'), full);
        map.set(key.replace(/-/g, '_'), full);
      });
    });
  return map;
}

const viewFiles = buildViewFileMap();
const tall = [];
doneTargets.forEach(target => {
  const file = viewFiles.get(target.view) || viewFiles.get(target.view.replace(/-/g, '_'));
  if (!file) return;
  const abs = path.join(ROOT, file);
  if (fs.existsSync(abs) && /\b100vh\b/.test(fs.readFileSync(abs, 'utf8'))) tall.push(`${target.label}  →  ${file}`);
});

// ==================== 输出 ====================
const lines = [];
lines.push(`迁移 blank → base + standalone：${report.migrated.length} 条`);
report.migrated.forEach(item => lines.push(`  + ${item}`));
lines.push(`双模式名单补 standalone：${report.seeded.length} 条`);
report.seeded.forEach(item => lines.push(`  + ${item}`));
lines.push(`保持 layout.blank（匿名页/设计器）：${report.kept.length} 条`);
if (report.idempotent.length) lines.push(`幂等跳过：${report.idempotent.length} 条`);
if (report.failed.length) {
  lines.push(`需要人工处理：${report.failed.length} 条`);
  report.failed.forEach(item => lines.push(`  ! ${item}`));
}
if (tall.length) {
  lines.push('');
  lines.push('以下页面写死了 100vh，菜单在标签栏里打开会比内容区高出一个头部，需加框架态适配');
  lines.push('（钩子类：standalone-in-frame，写法见 src/views/wecom/index.vue 的 .no-side-nav）');
  tall.forEach(item => lines.push(`  ~ ${item}`));
}
lines.push('');
lines.push(`派生名单：${unique.length} 条 → src/constants/standalone-routes.ts`);
lines.push(APPLY ? '已写入文件（--apply）' : '预演模式：未写入，加 --apply 生效');
console.log(lines.join('\n'));
