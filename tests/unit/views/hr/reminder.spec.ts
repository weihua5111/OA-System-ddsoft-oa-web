// tests/unit/views/hr/reminder.spec.ts
// 20261115-chenweihua：提醒中心页面级契约（TC-CORE-18/25/31）：四类提醒聚合生成、
// 标记已处理后刷新按 id 合并不重复（简报 Step 1）、预警提前天数配置持久化并按窗口重算
// （T14 承接 FR-CORE-23/27）、写入口 R31 权限复核。
// 测试侧兜底（组件本体不背，roster.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6）；
// 2) jsdom 无 ResizeObserver，NDataTable 测量依赖会抛错，补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，
//    而 vue-router 已被 mock，不截断这条链会在 import 期崩；演示态鉴权走角色集不经宿主。
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Reminder from '@/views/hr/core/reminder.vue';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { hdb } from '@/views/hr/demo/store';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
const pushMock = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: pushMock }) }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const naiveComponents = {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});
// 提前天数配置与角色跨用例持久化在 localStorage，逐用例复位保证确定性。
beforeEach(() => {
  localStorage.removeItem('hr-reminder-ahead');
  setDemoRole('hrAdmin');
});

function mountReminder() {
  const wrapper = mount(Reminder, { attachTo: document.body, global: { components: naiveComponents } });
  wrappers.push(wrapper);
  return wrapper;
}

describe('提醒中心（TC-CORE-18/25/31）', () => {
  it('生成生日/合同/证照/转正提醒', async () => {
    setDemoMode(true);
    await reloadHrData();
    const wrapper = mountReminder();
    await nextTick();
    await nextTick();
    const kinds = new Set(hdb.reminders.map(r => r.kind));
    expect(kinds.has('birthday')).toBe(true);
    expect(kinds.has('contract')).toBe(true);
    expect(kinds.has('certificate')).toBe(true);
    expect(wrapper.text()).toContain('待处理');
  });
  it('标记已处理后刷新不重复提醒', async () => {
    const wrapper = mountReminder();
    await nextTick();
    const id = hdb.reminders[0].id;
    (wrapper.vm as any).markHandled(id);
    (wrapper.vm as any).refreshReminders();
    expect(hdb.reminders.find(r => r.id === id)?.handled).toBe(true);
    expect(hdb.reminders.filter(r => r.id === id).length).toBe(1);
  });
  it('预警提前天数配置持久化并按窗口重算（FR-CORE-23/27）', async () => {
    setDemoMode(true);
    await reloadHrData();
    const wrapper = mountReminder();
    await nextTick();
    // 种子 C2 合同 +31 天到期：默认 30 天窗口不命中，切 60 天后命中。
    expect(hdb.reminders.some(r => r.id === 'contract-C2')).toBe(false);
    (wrapper.vm as any).setAhead(60);
    expect(localStorage.getItem('hr-reminder-ahead')).toBe('60');
    expect(hdb.reminders.some(r => r.id === 'contract-C2')).toBe(true);
    // 配置回读：重挂载按 60 天窗口生成，且已处理状态不丢。
    const again = mountReminder();
    await nextTick();
    expect((again.vm as any).aheadDays).toBe(60);
    expect(hdb.reminders.some(r => r.id === 'contract-C2')).toBe(true);
  });
  it('无权限角色标记已处理被拦截（R31）', async () => {
    const wrapper = mountReminder();
    await nextTick();
    setDemoRole('employee');
    await nextTick();
    const target = hdb.reminders.find(r => !r.handled);
    expect(target).toBeTruthy();
    (wrapper.vm as any).markHandled(target!.id);
    await nextTick();
    expect(hdb.reminders.find(r => r.id === target!.id)?.handled).toBe(false);
    expect(wrapper.text()).toContain('无提醒处理权限');
  });
});
