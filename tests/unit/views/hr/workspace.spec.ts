// tests/unit/views/hr/workspace.spec.ts
// 20261119-chenweihua：人事单页工作台契约（左导航+右内容，用户拍板形态）：
// 8 域分组渲染（hrAdmin）；默认选中花名册；选中切换嵌入组件 + router.replace query.page 同步；
// 域权限门控（employee 隐藏薪酬/招聘/分析域）；query.page 初始化与非法回落；组件经 extendedViews 懒加载。
// 嵌入组件以 extendedViews mock 替身（命名 stub），不挂载真实 55 页（壳层契约，非页面契约）。
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { NEmpty, NMenu } from 'naive-ui';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authModule from '@/hooks/business/auth';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { HR_NAV_DOMAINS } from '@/views/hr/workspace/nav';
import HrWorkspace from '@/views/hr/workspace.vue';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const routeState = vi.hoisted(() => ({ query: {} as Record<string, string> }));
const stubMap = vi.hoisted(() => {
  const mk = (name: string) => () => Promise.resolve({ name, template: `<div class="${name}"></div>` });
  return {
    hr_core_roster: mk('StubRoster'),
    hr_att_punch: mk('StubPunch'),
    hr_analysis_dashboard: mk('StubDashboard'),
    hr_pay_payslip: mk('StubPayslip'),
    genericStub: mk('StubGeneric')
  } as Record<string, any>;
});

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => routerMock
}));
vi.mock('@/store/modules/route/extended-views', () => ({
  extendedViews: new Proxy(stubMap, {
    get: (t, k: string) => t[k] ?? t.genericStub
  })
}));
vi.mock('@/hooks/business/auth', async () => {
  const { ref } = await import('vue');
  const allow = ref(false);
  const codes = ref<Set<string> | null>(null);
  return {
    useAuth: () => ({ hasAuth: (c: string) => (codes.value ? codes.value.has(c) : allow.value) }),
    setAuthMock: (a: boolean, c: Set<string> | null) => {
      allow.value = a;
      codes.value = c;
    }
  };
});
// 20261119-chenweihua：顶栏静态 import 会连带 app store→router/index.ts（需 createWebHashHistory），
// 超出本壳层 spec 的 vue-router 最小 mock；整模块替身隔离重型依赖，顶栏自身契约见 hr-workspace-topbar.spec。
vi.mock('@/views/hr/components/hr-workspace-topbar.vue', () => ({
  default: { name: 'HrWorkspaceTopbar', template: '<div class="hr-topbar-stub" />' }
}));

function mountWorkspace() {
  return mount(HrWorkspace, {
    global: { components: { NMenu, NEmpty } }
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  routeState.query = {};
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(true, null);
});

describe('HrWorkspace 单页工作台', () => {
  it('hrAdmin 渲染全部 8 个域分组', () => {
    const w = mountWorkspace();
    const text = w.text();
    for (const d of HR_NAV_DOMAINS) {
      expect(text).toContain(d.label);
    }
    expect(HR_NAV_DOMAINS.length).toBe(8);
  });

  it('默认选中员工花名册并嵌入对应组件', async () => {
    const w = mountWorkspace();
    await flushPromises();
    expect((w.vm as any).activeKey).toBe('hr_core_roster');
    expect(w.findComponent({ name: 'StubRoster' }).exists()).toBe(true);
  });

  it('select 切换嵌入组件并同步 query.page', async () => {
    const w = mountWorkspace();
    await flushPromises();
    (w.vm as any).select('hr_att_punch');
    await nextTick();
    await flushPromises();
    expect((w.vm as any).activeKey).toBe('hr_att_punch');
    expect(routerMock.replace).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ page: 'attendance/punch' }) })
    );
    expect(w.findComponent({ name: 'StubPunch' }).exists()).toBe(true);
    expect(w.findComponent({ name: 'StubRoster' }).exists()).toBe(false);
  });

  it('employee 角色隐藏薪酬/招聘/分析域，保留自助门户', () => {
    setDemoRole('employee');
    const w = mountWorkspace();
    const text = w.text();
    expect(text).not.toContain('薪酬福利');
    expect(text).not.toContain('招聘管理');
    expect(text).not.toContain('分析驾驶舱');
    expect(text).toContain('自助门户');
    expect(text).toContain('核心人事');
  });

  it('query.page 初始化选中态', async () => {
    routeState.query = { page: 'analysis/dashboard' };
    const w = mountWorkspace();
    await flushPromises();
    expect((w.vm as any).activeKey).toBe('hr_analysis_dashboard');
    expect(w.findComponent({ name: 'StubDashboard' }).exists()).toBe(true);
  });

  it('非法 query.page 回落花名册', async () => {
    routeState.query = { page: 'no/such-page' };
    const w = mountWorkspace();
    await flushPromises();
    expect((w.vm as any).activeKey).toBe('hr_core_roster');
  });

  it('顶栏搜索定位花名册并写入 query.keyword（trim）', async () => {
    const w = mountWorkspace();
    await flushPromises();
    (w.vm as any).onSearch('  张三  ');
    await nextTick();
    expect((w.vm as any).activeKey).toBe('hr_core_roster');
    expect(routerMock.replace).toHaveBeenCalledWith(
      expect.objectContaining({ query: expect.objectContaining({ page: 'core/roster', keyword: '张三' }) })
    );
  });

  it('顶栏搜索空关键字清除 query.keyword', async () => {
    routeState.query = { page: 'core/roster', keyword: '旧' };
    const w = mountWorkspace();
    await flushPromises();
    (w.vm as any).onSearch('   ');
    await nextTick();
    const arg = routerMock.replace.mock.calls.at(-1)[0];
    expect(arg.query.page).toBe('core/roster');
    expect(arg.query.keyword).toBeUndefined();
  });

  it('顶栏面包屑随选中页变化', async () => {
    const w = mountWorkspace();
    await flushPromises();
    expect((w.vm as any).activeLabel).toBe('员工花名册');
    (w.vm as any).select('hr_att_punch');
    await nextTick();
    expect((w.vm as any).activeLabel).toBe('打卡记录');
  });
});
