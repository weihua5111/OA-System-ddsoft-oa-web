/**
 * OKR 路由装配冒烟测试（🔴 防「静默 404」）
 *
 * 20261010-chenweihua:架构设计指出的第 2 号坑 —— customRoutes 里每个 component key
 * 必须在 extended-views.ts 登记同名项，漏一个则 transform.ts 的 getViewName() throw，
 * 该路由被 catch 丢弃、返回空数组，路由表里没这个路径且**控制台只打一行 error**。
 *
 * 为什么不能只 grep 数量：两边都「有 13 个」仍可能名字对不上；
 * 而 customRoutes 是模块私有的，公开入口是 getAuthVueRoutes() ——
 * 它内部做的 `{ ...views, ...extendedViews }` 合并与生产完全一致，
 * 所以这里直接跑这个真实入口，断言全部 OKR 路由出现在结果里，
 * 这才是「不 404」的真凭据。
 *
 * 20261110-chenweihua：新增 /okr/graph（OKR 关系图谱）后总数 13 → 14；
 * 同日再新增 /okr/gantt（OKR 执行清单，hideInMenu 未设、进菜单）→ 15，各处计数同步。
 * 计数必须跟着路由走：这条用例是「路由装配 + 文案登记」唯一的自动化闸门，
 * 停在旧值就等于新增路由没人守（缺 i18n key 时菜单会直接显示 route.okr-gantt 原文）。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extendedViews } from '@/store/modules/route/extended-views';
import { getAuthVueRoutes } from '@/router/routes';

/** 仓库根：__dirname 已是 src/views/okr/__tests__，上溯 4 级 */
const ROOT = resolve(__dirname, '../../../..');

/** 读源码文本做静态交叉断言（生成文件与手写登记文件之间没有类型可依赖） */
function readSource(relativePath: string): string {
  return readFileSync(resolve(ROOT, relativePath), 'utf8');
}

const routesSource = readSource('src/router/routes/index.ts');

/** 从源码里抽出 OKR 子路由声明（customRoutes 未导出，只能静态取） */
function declaredOkrChildren(): { name: string; path: string; component: string }[] {
  const start = routesSource.indexOf("path: '/okr',");
  expect(start).toBeGreaterThan(-1);
  // 块尾锚到 okr-stat 那一项之后，避免按固定行号/缩进切错（切短一格就会漏掉最后一条，得到 12 条的假象）
  const end = routesSource.indexOf("i18nKey: 'route.okr-stat'", start);
  expect(end).toBeGreaterThan(start);
  const block = routesSource.slice(start, end + 200);
  return Array.from(
    block.matchAll(/name: '(okr[a-z_]*)',\s*\n\s*path: '(\/okr\/[a-z/-]+)',\s*\n\s*component: '(view\.okr-[a-z-]+)'/g)
  ).map(m => ({ name: m[1], path: m[2], component: m[3] }));
}

const okrChildren = declaredOkrChildren();

describe('OKR 路由装配完整性', () => {
  it('customRoutes 源码里声明了 15 个 OKR 子路由', () => {
    expect(okrChildren).toHaveLength(15);
  });

  it('15 个子路由 path 互不重复且都在 /okr 命名空间下', () => {
    expect(new Set(okrChildren.map(c => c.path)).size).toBe(15);
    okrChildren.forEach(child => expect(child.path.startsWith('/okr/')).toBe(true));
  });

  it('每个子路由的视图 key 都能在 extendedViews 里查到（漏登记即静默 404）', () => {
    okrChildren.forEach(child => {
      const viewName = child.component.replace('view.', '');
      expect(extendedViews[viewName]).toBeDefined();
    });
  });

  it('🔴 真实转换入口跑通：14 条 OKR 路由全部出现在 vue 路由表里', () => {
    // 用真实入口，views 合并逻辑与生产一致
    const transformed = getAuthVueRoutes([
      {
        name: 'okr',
        path: '/okr',
        component: 'layout.base',
        redirect: '/okr/dashboard',
        meta: { title: 'OKR', i18nKey: 'route.okr', constant: true },
        children: okrChildren.map(child => ({
          name: child.name,
          path: child.path,
          component: child.component,
          meta: { title: 'x', i18nKey: 'route.x', constant: true }
        }))
      } as never
    ]);

    expect(transformed).toHaveLength(1);
    // 少一条即说明某条在转换中被 catch 丢弃 →运行时会 404
    expect(transformed[0].children).toHaveLength(15);
    expect(transformed[0].children?.map(child => child.path)).toEqual(okrChildren.map(child => child.path));
  });

  it('15 个目标路由路径全部可路由（含 4 个二级路径）', () => {
    const expected = [
      '/okr/dashboard',
      '/okr/cycle',
      '/okr/objective',
      '/okr/objective/detail',
      '/okr/graph',
      '/okr/gantt',
      '/okr/key-result',
      '/okr/key-result/detail',
      '/okr/checkin',
      '/okr/checkin/calendar',
      '/okr/review',
      '/okr/score',
      '/okr/change',
      '/okr/risk',
      '/okr/stat'
    ];
    expect(okrChildren.map(c => c.path).sort()).toEqual(expected.sort());
  });

  it('extendedViews 里 OKR 视图指向的文件在磁盘上真实存在', () => {
    const viewsSource = readSource('src/store/modules/route/extended-views.ts');
    okrChildren.forEach(child => {
      const viewName = child.component.replace('view.', '');
      const matched = viewsSource.match(new RegExp(`'${viewName}':\\s*\\(\\)\\s*=>\\s*import\\('([^']+)'\\)`));
      expect(matched).not.toBeNull();
      const importPath = matched?.[1] ?? '';
      expect(importPath.startsWith('@/views/okr/')).toBe(true);
      // @/ → src/，读到非空内容即文件真实存在
      expect(readFileSync(resolve(ROOT, `src/${importPath.slice(2)}`), 'utf8').length).toBeGreaterThan(0);
    });
  });

  it('15 条路由都有 zh-us / en-us 文案（缺文案会让菜单显示原始 key）', () => {
    const zhSource = readSource('src/locales/langs/zh-us.ts');
    const enSource = readSource('src/locales/langs/en-us.ts');
    okrChildren.forEach(child => {
      const viewName = child.component.replace('view.', '');
      expect(zhSource).toContain(`'${viewName}':`);
      expect(enSource).toContain(`'${viewName}':`);
    });
    // 父级路由文案
    expect(zhSource).toMatch(/^\s*okr: '/m);
    expect(enSource).toMatch(/^\s*okr: '/m);
  });

  it('🔴 自动生成的 okr 路由族必须被 createStaticRoutes 排除（同名覆盖是 404 根因）', () => {
    /**
     * 真实事故：customRoutes 里手写的 'okr' 带 constant: true（进 constantRoutes），
     * elegant 自动生成的同名 'okr' 不带 constant（进 authRoutes）；
     * handleConstantAndAuthRoutes 的 routesMap「后者覆盖前者」⇒ 登录后 /okr 被换成
     * 自动生成版，而那份只有 10 个子路由，缺 objective/detail、key-result/detail、checkin/calendar
     * ⇒ 应用内点击 OKR 标题进详情必 404，刷新才正常（刷新在覆盖前就 re-resolve 了）。
     */
    // 前缀清单是「活」的：新增手工覆盖模块时必须同步本行，否则排除规则静默回归没人发现。
    // 20261106-chenweihua：断言改成「取出数组体再逐个包含」。
    // 原来比对的是整行字面量 `= ['studio', 'okr', 'database']`，清单每加一项（如 2026-11-03 的
    // workflow_workflow_hall-config）或 prettier 把它拆成多行，这条就会红 ——
    // 它守的是「okr 在不在排除清单里」，与清单的排版和长度无关。
    const list = routesSource.match(/const CUSTOM_ROUTE_OVERRIDE_PREFIXES\s*=\s*\[([\s\S]*?)\]/)?.[1] ?? '';
    expect(list).toContain("'okr'");
    expect(list).toContain("'studio'");
    expect(list).toContain("'database'");
    // 兜底：自动生成文件里确实存在同名'okr'，一旦生成器改了名字这条断言要重新评估
    expect(readSource('src/router/elegant/routes.ts')).toMatch(/name: 'okr',\s*\n\s*path: '\/okr'/);
  });

  it('🔴 子路由 name 必须含下划线 —— 否则被静默丢弃（真实踩过的坑）', () => {
    /**
     * transform.ts 的 isFirstLevelRoute 判据是 `!name.includes('_')`：
     * 子路由 name 若不含下划线，会被误判成「顶层单级路由」，
     * 于是把 'view.okr-dashboard' 当 layout 名去 layouts 里找 → 找不到 → throw →
     * 整条子路由被 catch 丢弃 → **转换结果 children 为空，13 个页面全部 404，
     * 控制台只打一行 "Layout component ... not found"**。
     * 存量 collab-task 用 `collab-task_dashboard` 也正是这个原因。
     * 注意：component key 与 i18nKey 仍用连字符（view.okr-dashboard / route.okr-dashboard），
     * 只有路由 name 用下划线。
     */
    const names = Array.from(routesSource.matchAll(/name: '(okr[a-z_]*)'/g))
      .map(m => m[1])
      .filter(n => n !== 'okr');
    expect(names).toHaveLength(15);
    names.forEach(name => {
      expect(name).toContain('_');
      expect(name).not.toContain('-');
    });
  });
});
