/**
 * 菜单节点 ↔ 前端页面 的自动匹配
 *
 * 背景（2026-10-15）：
 *   角色授权要能显示「页面代码里的按钮权限点」，因此需要把 `sys_menu` 的菜单节点
 *   对应到 `perms-catalog.generated.ts` 里记录的页面。
 *
 * 为什么不能只用 route_name：
 *   1) `sys_menu.route_name` 历史上从未被写入（导出的 311 行全为 NULL）；
 *   2) 菜单侧 URL 是若依形态（`/system/role`），前端 elegant-router 的真实路由是
 *      `/role/role`，**不是同一套命名**；component 同理（`system/role/index`
 *      vs 文件 `src/views/_business/role/role/index.vue`）。
 *   所以「route_name 精确对接」对存量菜单基本匹配不上。
 *
 * 匹配策略（按优先级，命中即返回）：
 *   1) route_name：若未来回填了 route_name，最优先（语义最准）。
 *   2) 权限前缀：菜单 perms 的「模块:页面」前缀 ↔ 页面 perms 的前缀集合取交集。
 *      这是最稳的桥——无论 URL/组件/目录怎么迁移，同一个页面族的权限前缀不变。
 *      例：菜单 perms=`system:role:list` → 前缀 `system:role`；页面对应
 *      `system:role:add/edit/...` 同前缀 → 命中 `role_role`。
 *   3) component 段后缀 ↔ 页面文件段后缀（互为后缀即命中）。覆盖遗留 RuoYi 组件路径
 *      与 elegant 结构同源的情况（如 `system/user/index` → `_business/user/index.vue`）。
 *   4) 菜单完整 path（拼祖先）↔ 页面完整 path（如 `/cms/cms/article`）。
 *
 * 匹配不到返回 null，调用方选择「不展示」——宁可不显示，也不把按钮挂错父节点。
 */

/** 页面条目（取 perms-catalog.generated.ts 的 PagePermEntry 所需字段，避免循环依赖） */
export interface MatchablePage {
  /** 前端路由名，如 role_role */
  routeName: string;
  /** 前端完整路由路径，如 /role/role */
  path: string;
  /** 页面入口文件，如 src/views/_business/role/role/index.vue */
  file: string;
  /** 该页面代码里的权限点 */
  perms: Array<{ code: string; name: string | null }>;
}

/** 待匹配的菜单节点所需字段（sys_menu 行） */
export interface MatchableMenu {
  /**
   * 菜单 ID —— string（20261016-陈伟华）。
   * sys_menu.menu_id 是 19 位雪花 ID，超出 JS 安全整数范围；本模块的祖先链要用 ID 做 Map key，
   * 一旦数值化，...346 与 ...344 会折叠成同一个 key，父链走错就会拼出错误的完整 path，
   * 进而把按钮权限点挂到别的页面上，故这里同样按字符串比较。
   */
  menuId: string;
  parentId?: string | null;
  path?: string | null;
  component?: string | null;
  routeName?: string | null;
  perms?: string | null;
}

/** 去掉扩展名，统一小写、正斜杠；去掉开头的 ./ 与 / */
function normSegments(input: string): string[] {
  return String(input)
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '')
    .replace(/\.(vue|tsx?|jsx?)$/i, '')
    .toLowerCase()
    .split('/')
    .filter(Boolean);
}

/** 页面 file → 去掉 src/views 前缀与 `_business`/`_common` 这类分组目录后的段 */
function pageFileSegments(file: string): string[] {
  const segs = normSegments(file);
  const idx = segs.lastIndexOf('views');
  const rest = idx >= 0 ? segs.slice(idx + 1) : segs;
  return rest.filter(s => !s.startsWith('_'));
}

/** 权限码取「模块:页面」前缀（去掉最后一段动作词）；不足两段则用全长 */
export function permsPrefix(code: string): string {
  const segs = String(code).split(':').filter(Boolean);
  if (segs.length <= 2) return segs.join(':');
  return segs.slice(0, -1).join(':');
}

/** 两个数组是否「一个是另一个的后缀」（更短者是后缀） */
function isSuffixOf(shorter: string[], longer: string[]): boolean {
  if (!shorter.length || shorter.length > longer.length) return false;
  const offset = longer.length - shorter.length;
  return shorter.every((s, i) => s === longer[offset + i]);
}

/** 用「菜单 path + 祖先 path」拼出菜单完整 URL（跳过 Layout/ParentView 占位段） */
function menuFullPath(menu: MatchableMenu, byId: Map<string, MatchableMenu>): string {
  const segs: string[] = [];
  const seen = new Set<string>();
  let cur: MatchableMenu | undefined = menu;
  while (cur && !seen.has(cur.menuId)) {
    seen.add(cur.menuId);
    const p = String(cur.path || '').trim();
    if (p && !/^(layout|parentview|frameview)$/i.test(p)) {
      segs.unshift(p.replace(/^\/+|\/+$/g, ''));
    }
    // 父 ID 只做字符串化（库里根节点存 0，即 '0'）。
    // 显式标注 pid 类型：否则 TS 会因 cur 的类型依赖 parentId、parentId 又经 pid
    // 回流到 cur，判定为循环引用（TS7022）。
    const pid: string | null = cur.parentId === null || cur.parentId === undefined ? null : String(cur.parentId);
    cur = pid === null || pid === '0' ? undefined : byId.get(pid);
  }
  return `/${segs.filter(Boolean).join('/')}`.replace(/\/+/g, '/');
}

/** 页面条目 + 预拆好的比较片段（避免每次匹配重复拆字符串） */
interface PageEntry<T extends MatchablePage> {
  page: T;
  fileSegs: string[];
  pathLower: string;
  routeNameLower: string;
  permPrefixes: Set<string>;
}

/** 菜单节点 + 预拆好的比较片段 */
interface MenuProbe {
  routeNameLower: string;
  permPrefix: string;
  compSegs: string[];
  fullPath: string;
}

/** 末段名（去掉 index；全被过滤掉时回退到原末段） */
function tailName(segs: string[]): string {
  const filtered = segs.filter(s => s !== 'index');
  const arr = filtered.length ? filtered : segs;
  return arr.length ? arr[arr.length - 1] : '';
}

/**
 * 单条候选打分。拆成独立函数是为了让 matchPage 保持低复杂度
 * （ESLint `complexity` 上限 20，集中写会在 27 处直接报错）。
 */
function scorePage<T extends MatchablePage>(e: PageEntry<T>, m: MenuProbe): number {
  let score = 0;

  // ① route_name 精确：最强信号（未来若回填 route_name，将直接压过其他信号）
  if (m.routeNameLower && e.routeNameLower === m.routeNameLower) score += 100;

  // ② 权限前缀：菜单 perms 前缀与页面前缀集合取交集。
  //    这是最稳的桥——URL/组件/目录怎么迁移，同一页面族的权限前缀不变。
  if (m.permPrefix) {
    if (e.permPrefixes.has(m.permPrefix)) score += 40;
    else if (isPrefixRelated(e.permPrefixes, m.permPrefix)) score += 20;
  }

  // ③ component ↔ 文件：互为后缀 + 父段同名 + 末段同名
  if (m.compSegs.length) score += scoreComponent(e.fileSegs, m.compSegs);

  // ④ 完整 path 相等（如菜单拼出 /cms/article ↔ 页面 path /cms/article）
  if (m.fullPath && m.fullPath !== '/' && e.pathLower === m.fullPath) score += 35;

  return score;
}

/** 页面前缀集合里是否存在与菜单前缀「互为前缀」的项（宽松匹配） */
function isPrefixRelated(permPrefixes: Set<string>, menuPrefix: string): boolean {
  for (const pp of permPrefixes) {
    if (pp.startsWith(`${menuPrefix}:`) || menuPrefix.startsWith(`${pp}:`)) return true;
  }
  return false;
}

/** component 段 ↔ 页面文件段的相似度打分 */
function scoreComponent(fileSegs: string[], compSegs: string[]): number {
  let score = 0;

  // 互为后缀（如 system/user/index ↔ user/index）
  if (isSuffixOf(compSegs, fileSegs) || isSuffixOf(fileSegs, compSegs)) score += 30;

  // 倒数第二段同名（去掉公共的 index 末段后，父级目录能对上）
  if (compSegs.length >= 2 && fileSegs.length >= 2) {
    const cp = compSegs[compSegs.length - 2];
    const fp = fileSegs[fileSegs.length - 2];
    if (cp === fp) score += 15;
  }

  // 末段名（忽略 index）相等，如 role/index ↔ role
  const cb = tailName(compSegs);
  const fb = tailName(fileSegs);
  if (cb && fb && cb === fb) score += 10;

  return score;
}

/**
 * 为整棵树预建匹配数据，返回查询函数：给菜单节点 → 命中的页面（或 null）。
 * allMenus 传入「当前菜单套」的节点即可（path 拼接只需要本套内的祖先）。
 *
 * 采用**打分**而非「首个命中」：同一个信号可能出现多个候选
 * （例如 `system:role` 前缀同时命中 `role_role` 与 `system_system_temp_migrate_role`），
 * 需要综合多个信号取最优，否则会把按钮挂到错误的页面上。
 */
export function createPageMatcher<T extends MatchablePage>(pages: T[], allMenus: MatchableMenu[]) {
  // 以字符串 ID 建索引：19 位雪花 ID 数值化会折叠成同一个 key，父链一走错按钮就挂错页面
  const byId = new Map<string, MatchableMenu>();
  allMenus.forEach(m => byId.set(String(m.menuId), m));

  const pageEntries: Array<PageEntry<T>> = pages.map(p => ({
    page: p,
    fileSegs: pageFileSegments(p.file),
    pathLower: String(p.path || '').toLowerCase(),
    routeNameLower: String(p.routeName || '').toLowerCase(),
    permPrefixes: new Set(p.perms.map(x => permsPrefix(x.code)))
  }));

  return function matchPage(menu: MatchableMenu): T | null {
    const perms = String(menu.perms || '').trim();
    const probe: MenuProbe = {
      routeNameLower: String(menu.routeName || '')
        .trim()
        .toLowerCase(),
      permPrefix: perms ? permsPrefix(perms) : '',
      compSegs: menu.component ? normSegments(menu.component) : [],
      fullPath: menuFullPath(menu, byId)
    };

    let best: { page: T; score: number } | null = null;
    for (const e of pageEntries) {
      const score = scorePage(e, probe);
      if (score > 0 && (!best || score > best.score)) best = { page: e.page, score };
    }

    return best ? best.page : null;
  };
}
