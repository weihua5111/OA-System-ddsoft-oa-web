/**
 * 数据库管理工作台的路由注册回归测试。
 *
 * 背景（20261015-chenweihua）：
 *   /database/database（连接管理页）曾经是白页。根因不是样式、不是组件报错，而是
 *   elegant-router **结构性地生不成 component**：它推导 routeName 时会丢掉
 *   下划线开头的目录段（_business），导致
 *     src/views/_business/database/database/index.vue → routeName 'database'
 *   与顶层容器 'database' 撞名，maps 里先到先得，database_database 这条记录
 *   便永远只有 meta、没有 component。转成 vue 路由后它是个空壳，
 *   /database/database 落进去什么都没有。
 *
 *   修法：整族路由改到 customRoutes 手工注册（见 src/router/routes/index.ts），
 *   并用 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排除同名自动生成路由 —— 否则
 *   handleConstantAndAuthRoutes 的 routesMap「后者覆盖前者」会让自动版把
 *   手写版覆盖掉，白页复发。
 *
 *   同形态的 onlineform_onlineform 至今仍不可达，正可作为反面对照。
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ElegantConstRoute } from '@elegant-router/types';
import { createStaticRoutes } from '@/router/routes';
import { getRoutePath } from '@/router/elegant/transform';
import { layouts, views } from '@/router/elegant/imports';

/** 仓库根：不靠数 `..`（层级数错一次就静默读到别的目录），从当前文件向上找到 package.json 为止 */
const ROOT = (() => {
  let dir = __dirname;
  for (let i = 0; i < 10; i += 1) {
    if (existsSync(resolve(dir, 'package.json')) && existsSync(resolve(dir, 'src/router/routes/index.ts'))) return dir;
    dir = resolve(dir, '..');
  }
  throw new Error('找不到仓库根');
})();

function readSource(relPath: string) {
  return readFileSync(resolve(ROOT, relPath), 'utf-8');
}

type AnyRoute = Record<string, any>;

/** 按 createStaticRoutes 的输出做一次「constant 先、auth 后」的 Map 合并，复刻 routesMap 语义 */
function mergeLikeStore() {
  const { constantRoutes, authRoutes } = createStaticRoutes();
  const map = new Map<string, ElegantConstRoute>();
  constantRoutes.forEach(r => map.set(r.name as string, r));
  authRoutes.forEach(r => map.set(r.name as string, r));
  return Array.from(map.values());
}

/** 在合并后的路由树里按 name 找节点（含 children） */
function findByName(routes: AnyRoute[], name: string): AnyRoute | undefined {
  for (const route of routes) {
    if (route.name === name) return route;
    if (route.children?.length) {
      const hit = findByName(route.children, name);
      if (hit) return hit;
    }
  }
  return undefined;
}

/** 收集所有 name，用来查重复注册 */
function collectNames(routes: AnyRoute[], into: string[] = []): string[] {
  routes.forEach(r => {
    if (r.name) into.push(String(r.name));
    if (r.children?.length) collectNames(r.children, into);
  });
  return into;
}

describe('database 路由注册', () => {
  it('customRoutes 里手写登记了 database 三兄弟，且都不带 constant（保持登录鉴权）', () => {
    const source = readSource('src/router/routes/index.ts');
    // 父容器必须是 layout.base + 显式 redirect，不能靠「redirect 到第一个子路由」
    expect(source).toMatch(
      /name: 'database',\s*\n\s*path: '\/database',\s*\n\s*component: 'layout\.base',\s*\n\s*redirect: '\/database\/database'/
    );

    ['database_database', 'database_database_sql', 'database_database_data'].forEach(name => {
      const block = source.slice(source.indexOf(`name: '${name}'`) - 40, source.indexOf(`name: '${name}'`) + 400);
      expect(block).toContain(`name: '${name}'`);
      expect(block).toContain(`component: 'view.${name}'`);
    });
  });

  it('自动生成的 database 路由族必须被排除（否则 routesMap 同名覆盖，白页复发）', () => {
    const source = readSource('src/router/routes/index.ts');
    expect(source).toContain("CUSTOM_ROUTE_OVERRIDE_PREFIXES = ['studio', 'okr', 'database']");
    // 生成器确实还会产出同名路由，这条存在才说明排除规则真的在干活
    expect(readSource('src/router/elegant/routes.ts')).toMatch(/name: 'database',\s*\n\s*path: '\/database'/);
  });

  it('合并后 database_database 有 component —— 这正是白页的根因', () => {
    const node = findByName(mergeLikeStore(), 'database_database');
    expect(node, '合并后的路由树里找不到 database_database').toBeTruthy();
    expect(node!.component, 'database_database 必须有 component，否则 /database/database 是空壳').toBeTruthy();
  });

  it('/database 落在连接管理页，而不是空的数据浏览页', () => {
    const merged = mergeLikeStore();
    expect(findByName(merged, 'database')?.redirect).toBe('/database/database');
    expect(getRoutePath('database_database')).toBe('/database/database');
  });

  it('三个页面都带 component，且整棵树无重复 name', () => {
    const merged = mergeLikeStore();
    (['database', 'database_database', 'database_database_sql', 'database_database_data'] as const).forEach(name => {
      const node = findByName(merged, name);
      expect(node, `找不到 ${name}`).toBeTruthy();
      expect(node!.component, `${name} 没有 component`).toBeTruthy();
    });

    const names = collectNames(merged);
    expect(names.filter(n => n.startsWith('database'))).toEqual([
      'database',
      'database_database',
      'database_database_sql',
      'database_database_data'
    ]);
    // 全表重复 name 会让 vue-router 告警并发生不可预期的覆盖，一并查了
    const dup = names.filter((n, i) => names.indexOf(n) !== i);
    expect([...new Set(dup)]).toEqual([]);
  });

  it('transform 后 component 能解析到真实视图函数（views 表里没有就是 404）', () => {
    const merged = mergeLikeStore();
    (['database_database', 'database_database_sql', 'database_database_data'] as const).forEach(name => {
      const node = findByName(merged, name)!;
      const key = node.component.replace(/^view\./, '');
      expect(Object.hasOwn(views, key), `views 表里没有 ${key}`).toBe(true);
      expect(Object.hasOwn(layouts, 'base')).toBe(true);
    });
  });

  it('反面对照：onlineform_onlineform 至今仍是无 component 的空壳（同一病根，留证）', () => {
    /**
     * 这条断言是**故意记录现状**，不是要求修 onlineform。
     * 它在这里的价值：万一哪天 elegant-router 升级后自动补上了 component，
     * 这条会失败，提醒我们回头评估 database 是否还需要手工注册。
     *
     * 注意：redirect 是 transform 阶段才补的，createStaticRoutes 出来的还是
     * const 格式，所以这里只能断言 component 的有无。
     */
    const node = findByName(mergeLikeStore(), 'onlineform_onlineform');
    expect(node?.component).toBeUndefined();
  });
});
