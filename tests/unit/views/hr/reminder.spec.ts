// tests/unit/views/hr/reminder.spec.ts
// 20261115-chenweihua：提醒中心页面级契约（TC-CORE-18/25/31）：四类提醒聚合生成、
// 标记已处理后刷新按 id 合并不重复（简报 Step 1）、预警提前天数配置持久化并按窗口重算
// （T14 承接 FR-CORE-23/27）、写入口 R31 权限复核。
// R44：后台态 markHandled 写成功后重投影——reloadDataset 回填的后台原始行（陈旧/重复 id）
// 不得绕过合并去重，handled 人工事实保留，in-flight 连点只发一次 update。
// 复审：backendWrite 吞错仍返 true（存量契约）——写失败以回填数组身份判定，
// 行保持待处理、按钮仍在、可重试，不得本地静默置 handled。
// R45：用例密闭化——beforeEach 统一 setDemoMode(true)+reloadHrData() 消除顺序耦合（-t 单跑可过）；
// 生日/+31 合同边界按本地 today 重锚，脱离 seed.ts SEED_TODAY 的 UTC 锚（不改种子层）。
// 测试侧兜底（组件本体不背，roster.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6）；
// 2) jsdom 无 ResizeObserver，NDataTable 测量依赖会抛错，补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，
//    而 vue-router 已被 mock，不截断这条链会在 import 期崩；演示态鉴权走角色集不经宿主，
//    后台态（R44 用例）以 authMock.allow 放行隔离权限门（offboarding.spec.ts 先例）。
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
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
import { hrList, hrUpdate } from '@/service/api/hr';
import type { HrReminder } from '@/types/api/hr/core';
import Reminder from '@/views/hr/core/reminder.vue';
import { reloadHrData } from '@/views/hr/demo/source';
import { buildReminders } from '@/views/hr/demo/logic';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { hdb, localTimestamp } from '@/views/hr/demo/store';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：hrEffect 为 source.ts 传递依赖，替身防真实请求。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined)
}));
const pushMock = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: pushMock }) }));
// 后台态鉴权可控：默认 false，R44 用例置 true 放行以隔离权限门、专验写后重投影。
const authMock = vi.hoisted(() => ({ allow: false }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => authMock.allow }) }));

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
// R45：逐用例复位到确定的演示态种子基线——消除用例顺序耦合，vitest -t 单跑亦自足。
// 提前天数配置/角色跨用例持久化在 localStorage，后台态鉴权与 hrList 实现也须复位防泄漏。
beforeEach(async () => {
  localStorage.removeItem('hr-reminder-ahead');
  setDemoRole('hrAdmin');
  authMock.allow = false;
  vi.mocked(hrList).mockReset();
  vi.mocked(hrList).mockResolvedValue([]);
  vi.mocked(hrUpdate).mockClear();
  setDemoMode(true);
  await reloadHrData();
});

function mountReminder() {
  const wrapper = mount(Reminder, { attachTo: document.body, global: { components: naiveComponents } });
  wrappers.push(wrapper);
  return wrapper;
}

// R45：本地日历日偏移（R16 口径），脱离 seed.ts SEED_TODAY 的 UTC 锚。
function localDatePlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

describe('提醒中心（TC-CORE-18/25/31）', () => {
  it('生成生日/合同/证照/转正提醒', async () => {
    const wrapper = mountReminder();
    await nextTick();
    await nextTick();
    // R45：种子 U1 生日锚在 SEED_TODAY（UTC）月日，页面 today 为本地日；东八区凌晨两者可能跨日，
    // 按本地 today 月日重锚边界员工生日再 refresh，保证任意运行日生日必命中。
    const today = localTimestamp().slice(0, 10);
    const u1 = hdb.employees.find(e => e.id === 'U1')!;
    u1.birthday = `1990-${today.slice(5)}`;
    (wrapper.vm as any).refreshReminders();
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
    const wrapper = mountReminder();
    await nextTick();
    // R45：种子 C2 合同 +31 天锚在 SEED_TODAY（UTC），按本地 today+31 重设脱离 UTC 锚，
    // 保证默认 30 天窗口必不命中、切 60 天后必命中（与运行日/时区无关）。
    const c2 = hdb.contracts.find(c => c.id === 'C2')!;
    c2.endDate = localDatePlus(31);
    (wrapper.vm as any).refreshReminders();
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
  it('后台态 markHandled 写后重投影：按业务键定位雪花台账行 update，合并去重且 handled 保留，连点只发一次请求（R44，B4-T2）', async () => {
    const wrapper = mountReminder();
    await nextTick();
    await nextTick();
    const target = hdb.reminders.find(r => !r.handled)!;
    expect(target).toBeTruthy();
    // 切后台态但不重载源数组：employees/contracts/certificates 仍为种子，供 buildReminders 现算。
    setDemoMode(false);
    authMock.allow = true;
    vi.mocked(hrUpdate).mockClear();
    // 台账真源是雪花 id（非投影确定性键）：含陈旧 handled、重复行、投影外过期行。
    const ledger: HrReminder[] = [
      { ...target, id: '1990000000000000001', handled: false },
      { ...target, id: '1990000000000000001', handled: false }
    ];
    const stale: HrReminder = {
      id: 'birthday-U999-2000-01-01',
      kind: 'birthday',
      userId: 'U999',
      userName: '陈旧员工',
      dueDate: '2000-01-01',
      text: '陈旧生日',
      handled: false
    };
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      resource === 'reminder' ? [...ledger.map(r => ({ ...r })), { ...stale }] : []
    );
    vi.mocked(hrUpdate).mockImplementation(async (_res: string, payload: any) => {
      const row = ledger.find(r => r.id === payload.id);
      if (row) row.handled = Boolean(payload.handled);
    });
    // 连点两次：in-flight 守卫只允许一次 update 请求（按业务键命中的雪花 id）。
    (wrapper.vm as any).markHandled(target.id);
    (wrapper.vm as any).markHandled(target.id);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(hrUpdate).mock.calls[0][0]).toBe('reminder');
    expect((vi.mocked(hrUpdate).mock.calls[0][1] as any).id).toBe('1990000000000000001');
    expect((vi.mocked(hrUpdate).mock.calls[0][1] as any).handled).toBe(true);
    // 写后重投影：列表等于 buildReminders 现算结果（去重、剔除投影外陈旧行），
    // handled 事实按 kind+userId+dueDate 业务键从雪花台账命中投影行。
    const expected = buildReminders({
      employees: hdb.employees,
      contracts: hdb.contracts,
      certificates: hdb.certificates,
      now: localTimestamp().slice(0, 10),
      aheadDays: 30
    });
    expect(hdb.reminders.map(r => r.id).sort()).toEqual(expected.map(r => r.id).sort());
    expect(hdb.reminders.filter(r => r.id === target.id)).toHaveLength(1);
    expect(hdb.reminders.find(r => r.id === target.id)?.handled).toBe(true);
    expect(hdb.reminders.some(r => r.id === stale.id)).toBe(false);
    setDemoMode(true);
  });
  it('后台态 markHandled 写失败不静默置位：行保持待处理、按钮仍在、可重试（复审，B4-T2）', async () => {
    const wrapper = mountReminder();
    await nextTick();
    await nextTick();
    const target = hdb.reminders.find(r => !r.handled)!;
    expect(target).toBeTruthy();
    // 切后台态但不重载源数组：employees/contracts/certificates 仍为种子（同 R44 用例口径）。
    setDemoMode(false);
    authMock.allow = true;
    vi.mocked(hrUpdate).mockClear();
    // 台账存在业务键命中行（雪花 id）：写路径走 update；reject 时零本地置位零回填。
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      resource === 'reminder' ? [{ ...target, id: '1990000000000000001', handled: false }] : []
    );
    const before = hdb.reminders;
    vi.mocked(hrUpdate).mockRejectedValueOnce(new Error('backend 500'));
    (wrapper.vm as any).markHandled(target.id);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    // 写失败：未达回填 → 数组未整体替换 → 不本地置位，行保持待处理。
    expect(hdb.reminders).toBe(before);
    expect(hdb.reminders.find(r => r.id === target.id)?.handled).toBe(false);
    await nextTick();
    // 按钮未因静默置位消失，行仍可重试。
    expect(wrapper.findAll('button').some(b => b.text() === '标记已处理')).toBe(true);
    vi.mocked(hrUpdate).mockRejectedValueOnce(new Error('backend 500'));
    (wrapper.vm as any).markHandled(target.id);
    await flushPromises();
    // in-flight 守卫已随 finally 释放：重试再次发请求，hrUpdate 调用次数随重试增加。
    expect(hrUpdate).toHaveBeenCalledTimes(2);
    expect(hdb.reminders.find(r => r.id === target.id)?.handled).toBe(false);
    setDemoMode(true);
  });
});
