/**
 * 20261123-chenweihua：/crms 独立子系统的导航模型。
 *
 * 【为什么从路由派生，而不是再写一份菜单】
 *   /crms 有 12 个板块、140 个页面（crmRoutes 里一条一条写着标题/图标/层级），
 *   侧栏若另抄一份，改路由时必然漏改一处 —— 漏的那一处就是「菜单里有、点进去 404」。
 *   这里直接读 crmRoutes（同一份定义），只做两件事：去掉 hideInMenu 的深链页、
 *   把「板块 → 页面」摊平成侧栏好渲染的两层结构。
 *
 * 【层级口径】
 *   - 顶层：crmRoutes[0].children（工作台、客户管理、商机管理…）
 *   - 顶层只有一页的板块（工作台）不出分组标题，直接当一条导航项渲染
 *   - 板块内若还有子分组（统计报表下的「统计报表」60 张报表），保留为二级分组
 *   - hideInMenu 的页面（客户详情、订单详情、报价单等）不进侧栏：它们靠页面内跳转进入
 *
 * 依赖：@/router/routes 的 crmRoutes。
 * 被依赖：CrmsSidebar.vue（导航渲染）、CrmsTopbar.vue / crms-shell.vue（面包屑）。
 */

import { crmRoutes, crmsDeepLinkPaths } from '@/router/routes';

const DEEP_LINK = new Set(crmsDeepLinkPaths);

interface RawRoute {
  name?: string | symbol;
  path?: string;
  meta?: { title?: string; icon?: string; hideInMenu?: boolean; order?: number };
  children?: RawRoute[];
}

/** 侧栏里的一条页面入口 */
export interface CrmsNavLeaf {
  title: string;
  path: string;
}

/** 侧栏分组；title 为空表示「不显示分组标题，直接把 leaves 铺开」 */
export interface CrmsNavGroup {
  title: string;
  /** 板块路径前缀（/crms/customer 这类），用于详情页等未挂菜单的深链回推板块 */
  path: string;
  icon?: string;
  leaves: CrmsNavLeaf[];
  groups: CrmsNavGroup[];
}

function normalize(path: string | undefined): string {
  if (!path) return '';
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

function toGroup(route: RawRoute): CrmsNavGroup | null {
  const leaves: CrmsNavLeaf[] = [];
  const groups: CrmsNavGroup[] = [];

  (route.children ?? []).forEach(child => {
    const path = normalize(child.path);
    if (!path || DEEP_LINK.has(path)) return;
    if (child.children?.length) {
      const sub = toGroup(child);
      if (sub) groups.push(sub);
      return;
    }
    leaves.push({ title: child.meta?.title ?? path, path });
  });

  if (!leaves.length && !groups.length) return null;

  return {
    title: route.meta?.title ?? '',
    path: normalize(route.path),
    icon: route.meta?.icon,
    leaves,
    groups
  };
}

function buildNav(): CrmsNavGroup[] {
  const root = crmRoutes[0] as unknown as RawRoute | undefined;
  const result: CrmsNavGroup[] = [];

  (root?.children ?? []).forEach(child => {
    const path = normalize(child.path);
    if (!path || DEEP_LINK.has(path)) return;

    // 顶层的单页板块（工作台）：不出分组标题，直接一条导航项
    if (!child.children?.length && path) {
      result.push({
        title: '',
        path,
        icon: child.meta?.icon,
        leaves: [{ title: child.meta?.title ?? path, path }],
        groups: []
      });
      return;
    }
    const group = toGroup(child);
    if (group) result.push(group);
  });

  return result;
}

export const CRMS_NAV: CrmsNavGroup[] = buildNav();

/** 侧栏页面总数（页脚展示用，避免写死一个会过期的数字） */
export const CRMS_PAGE_COUNT: number = (function count(list: CrmsNavGroup[]): number {
  return list.reduce((total, group) => total + group.leaves.length + count(group.groups), 0);
})(CRMS_NAV);

/** 该分组里是否包含当前路径（含深链页：靠前缀命中，避免详情页时整栏全灰） */
export function groupContainsPath(group: CrmsNavGroup, path: string): boolean {
  const inLeaves = group.leaves.some(leaf => path === leaf.path || path.startsWith(`${leaf.path}/`));
  if (inLeaves) return true;
  return group.groups.some(sub => groupContainsPath(sub, path));
}

/**
 * 面包屑：返回「板块 → 页面」两级标题。
 * 当前路径在侧栏里找不到（详情页等）时，只回板块名，页面名由调用方补 route.meta.title。
 */
export function findCrmsTrail(path: string): string[] {
  for (const group of CRMS_NAV) {
    const leaf = group.leaves.find(item => path === item.path || path.startsWith(`${item.path}/`));
    if (leaf) return group.title ? [group.title, leaf.title] : [leaf.title];

    for (const sub of group.groups) {
      const subLeaf = sub.leaves.find(item => path === item.path || path.startsWith(`${item.path}/`));
      if (subLeaf) return [group.title, subLeaf.title].filter(Boolean);
      if (sub.path && path.startsWith(`${sub.path}/`)) return [group.title, sub.title].filter(Boolean);
    }

    // 详情页等 hideInMenu 的深链不在 leaves 里，按板块路径前缀回推
    if (group.path && (path === group.path || path.startsWith(`${group.path}/`))) {
      return group.title ? [group.title] : [];
    }
  }

  return [];
}
