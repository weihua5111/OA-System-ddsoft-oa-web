// tests/unit/views/hr/hr-workspace-topbar.spec.ts
// 20261119-chenweihua：人事工作台顶栏契约（镜像伙伴顶栏）：面包屑、演示/后台环境标识与视角选择器门控、
// 搜索回车上抛、演示开关持久化+重载、主题抽屉与明暗切换。重型依赖（theme/app store、UserAvatar、ThemeDrawer、
// demo/source）以 mock 隔离，顶栏只验证自身 chrome 与事件契约。
import { flushPromises, mount } from '@vue/test-utils';
import { NSelect, NSwitch } from 'naive-ui';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as appMock from '@/store/modules/app';
import * as themeMock from '@/store/modules/theme';
import { setDemoMode } from '@/views/hr/demo/mode';
import { reloadHrData } from '@/views/hr/demo/source';
import HrWorkspaceTopbar from '@/views/hr/components/hr-workspace-topbar.vue';

vi.mock('@/store/modules/app', async () => {
  const { reactive, ref } = await import('vue');
  const drawerRef = ref(false);
  // reactive 包裹 ref 模拟 Pinia store 的解包：store.themeDrawerVisible 读写即 ref.value
  const state = reactive({ themeDrawerVisible: drawerRef });
  return { useAppStore: () => state, drawerRef };
});
vi.mock('@/store/modules/theme', async () => {
  const { reactive, ref } = await import('vue');
  const darkRef = ref(false);
  const toggleSpy = vi.fn(() => {
    darkRef.value = !darkRef.value;
  });
  const state = reactive({ darkMode: darkRef, toggleThemeScheme: toggleSpy });
  return { useThemeStore: () => state, darkRef, toggleSpy };
});
vi.mock('@/views/hr/demo/source', () => ({ reloadHrData: vi.fn(async () => {}) }));
vi.mock('@/layouts/modules/global-header/components/user-avatar.vue', () => ({
  default: { name: 'UserAvatar', template: '<div class="ua-stub" />' }
}));

function mountTopbar(title = '员工花名册') {
  return mount(HrWorkspaceTopbar, {
    props: { title },
    global: { components: { NSwitch, NSelect } }
  });
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  setDemoMode(true);
  (appMock as any).drawerRef.value = false;
  (themeMock as any).darkRef.value = false;
});

describe('HrWorkspaceTopbar 顶栏', () => {
  it('面包屑渲染根名与当前页名', () => {
    const w = mountTopbar('打卡记录');
    expect(w.text()).toContain('人事管理');
    expect(w.text()).toContain('打卡记录');
  });

  it('演示态显示 DEV 演示与视角选择器', () => {
    setDemoMode(true);
    const w = mountTopbar();
    expect(w.text()).toContain('DEV 演示');
    expect(w.text()).toContain('视角');
    expect(w.findComponent(NSelect).exists()).toBe(true);
  });

  it('后台态显示后台模式且隐藏视角选择器', () => {
    setDemoMode(false);
    const w = mountTopbar();
    expect(w.text()).toContain('后台模式');
    expect(w.text()).not.toContain('视角');
    expect(w.findComponent(NSelect).exists()).toBe(false);
  });

  it('搜索回车上抛 search 事件', async () => {
    const w = mountTopbar();
    const input = w.find('input');
    await input.setValue('张三');
    await input.trigger('keyup.enter');
    expect(w.emitted('search')).toEqual([['张三']]);
  });

  it('演示开关切换持久化并触发数据重载', async () => {
    const w = mountTopbar();
    w.findComponent(NSwitch).vm.$emit('update:value', false);
    await flushPromises();
    expect(localStorage.getItem('hr-demo-mode')).toBe('off');
    expect(reloadHrData).toHaveBeenCalled();
  });

  it('主题按钮打开主题抽屉', async () => {
    const w = mountTopbar();
    await w.find('button[title="主题设置（与主系统共用）"]').trigger('click');
    expect((appMock as any).drawerRef.value).toBe(true);
  });

  it('明暗按钮调用主题切换', async () => {
    const w = mountTopbar();
    await w.find('button[title="切换深色"]').trigger('click');
    expect((themeMock as any).toggleSpy).toHaveBeenCalled();
  });
});
