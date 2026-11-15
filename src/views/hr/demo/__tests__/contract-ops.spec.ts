// src/views/hr/demo/__tests__/contract-ops.spec.ts
// 20261115-chenweihua：合同操作单测（TC-CORE-26/27）：续订链次数+1/parentId 关联/原合同置 renewed、
// 两次固定期限后合规提示、终止留痕；R31 写函数顶部权限复核越权零写入；状态门防重复续订/终止；
// 新合同附件独立引用、签订/创建日期本地时钟（R16/R27/R33 禁 toISOString）。
// 页面侧契约：预警横幅计数与状态实时推导、仅看预警筛选、续订弹窗与合规 NDialog 确认后继续、
// 终止原因必填、employee 无操作按钮、抽屉附件只读名称列表 + 预批合同审批时间线有种子留痕（T9 携带）。
// 测试侧兜底（先例 hr-effects.spec.ts / roster.spec.ts）：vi.mock 置于 import 之后（import/first，vitest 自动提升）；
// mock useAuth 截断 perms→auth store→@/router import 链；jsdom 补 ResizeObserver；
// useDialog 需 NDialogProvider 宿主；attachTo body 统一 unmount 清理（R4）。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDialogProvider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContractPage from '../../core/contract.vue';
import { buildRenewal, renewContract, shouldOpenEnded, terminateContract } from '../contract-ops';
import { hdb, toasts } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode, setDemoRole } from '../mode';
import { addMonths } from '../logic';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

// 20261115-chenweihua：角色是模块级持久态，越权用例改角色后必须复位，避免污染后续用例。
afterEach(() => {
  setDemoRole('hrAdmin');
  vi.useRealTimers();
});

async function seedDemo() {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  // toast 是模块级持久态且 3.8s 才自动消散，跨用例残留会污染文本断言，统一清空。
  toasts.value = [];
  await reloadHrData();
}

describe('合同操作（TC-CORE-26/27）', () => {
  beforeEach(async () => {
    await seedDemo();
  });
  it('续订生成新合同：次数+1、关联原合同、原合同置 renewed', () => {
    const old = hdb.contracts[3];
    const next = renewContract(old, '2029-12-31');
    expect(next.signTimes).toBe(old.signTimes + 1);
    expect(next.parentId).toBe(old.id);
    expect(old.contractStatus).toBe('renewed');
    expect(hdb.contracts.includes(next)).toBe(true);
  });
  it('两次固定期限后提示无固定期限', () => {
    expect(shouldOpenEnded(2)).toBe(true);
    expect(shouldOpenEnded(1)).toBe(false);
  });
  it('终止置 terminated 并留痕', () => {
    const c = hdb.contracts[5];
    terminateContract(c, '协商解除');
    expect(c.contractStatus).toBe('terminated');
    expect(hdb.changeLogs.some(x => x.entityId === c.id)).toBe(true);
  });
});

describe('合同写权限守卫（R31）', () => {
  beforeEach(async () => {
    await seedDemo();
  });
  it('employee 越权：续订/终止抛错且零写入', () => {
    const old = hdb.contracts[3];
    const c = hdb.contracts[5];
    const n = hdb.contracts.length;
    const logs = hdb.changeLogs.length;
    setDemoRole('employee');
    expect(() => renewContract(old, '2029-12-31')).toThrow('权限');
    expect(() => terminateContract(c, '协商解除')).toThrow('权限');
    expect(hdb.contracts.length).toBe(n);
    expect(old.contractStatus).toBe('active');
    expect(c.contractStatus).toBe('active');
    expect(hdb.changeLogs.length).toBe(logs);
  });
  it('deptManager 无合同编辑权同样被拒（权限矩阵 E2E-03）', () => {
    setDemoRole('deptManager');
    expect(() => renewContract(hdb.contracts[3], '2029-12-31')).toThrow('权限');
    expect(() => terminateContract(hdb.contracts[5], '协商解除')).toThrow('权限');
  });
});

describe('续订/终止状态门（补充）', () => {
  beforeEach(async () => {
    await seedDemo();
  });
  it('已续订合同重复续订被拒且零写入', () => {
    const old = hdb.contracts[3];
    renewContract(old, '2029-12-31');
    const n = hdb.contracts.length;
    const logs = hdb.changeLogs.length;
    expect(() => renewContract(old, '2031-12-31')).toThrow();
    expect(hdb.contracts.length).toBe(n);
    expect(hdb.changeLogs.length).toBe(logs);
  });
  it('新到期日不晚于原合同被拒', () => {
    const old = hdb.contracts[3];
    expect(() => renewContract(old, old.endDate)).toThrow();
    expect(() => renewContract(old, '')).toThrow();
    expect(old.contractStatus).toBe('active');
  });
  it('终止空原因被拒；已终止合同重复终止被拒', () => {
    const c = hdb.contracts[5];
    expect(() => terminateContract(c, '  ')).toThrow();
    expect(c.contractStatus).toBe('active');
    terminateContract(c, '协商解除');
    const logs = hdb.changeLogs.length;
    expect(() => terminateContract(c, '重复终止')).toThrow();
    expect(hdb.changeLogs.length).toBe(logs);
  });
  it('已续订合同不可终止（续订链已由新合同承接）', () => {
    const old = hdb.contracts[3];
    renewContract(old, '2029-12-31');
    expect(() => terminateContract(old, '协商解除')).toThrow();
    expect(old.contractStatus).toBe('renewed');
  });
});

describe('续订数据保真（补充）', () => {
  beforeEach(async () => {
    await seedDemo();
  });
  it('新合同附件与原合同独立引用，增删互不污染', () => {
    const old = hdb.contracts[3];
    old.attachments.push({ name: '原合同.pdf', url: 'demo://原合同.pdf' });
    const next = renewContract(old, '2029-12-31');
    expect(next.attachments).toEqual([{ name: '原合同.pdf', url: 'demo://原合同.pdf' }]);
    next.attachments.push({ name: '补充.pdf', url: 'demo://补充.pdf' });
    expect(old.attachments).toHaveLength(1);
  });
  it('签订/创建日期取本地时钟（R16/R27/R33，禁 toISOString）', () => {
    // 本地 00:30 在 UTC+8 下 toISOString 会落到前一天，固定时钟锁死本地日历日口径。
    vi.setSystemTime(new Date(2026, 10, 15, 0, 30, 0));
    const next = renewContract(hdb.contracts[3], '2029-12-31');
    expect(next.signDate).toBe('2026-11-15');
    expect(next.createTime).toBe('2026-11-15');
  });
  it('续订留痕 before 取实际前态，sourceDoc 指向新合同', () => {
    const old = hdb.contracts[1]; // 种子 contractStatus='expiring'
    const next = renewContract(old, '2030-12-31');
    const log = hdb.changeLogs.find(x => x.entityId === old.id && x.field === 'contractStatus')!;
    expect(log.before).toBe('expiring');
    expect(log.after).toBe('renewed');
    expect(log.sourceDoc).toBe(next.id);
  });
  it('buildRenewal 纯构建：不写库不改原合同（后台路由 payload 复用）', () => {
    const old = hdb.contracts[3];
    const n = hdb.contracts.length;
    const logs = hdb.changeLogs.length;
    const next = buildRenewal(old, '2029-12-31');
    expect(next.parentId).toBe(old.id);
    expect(next.signTimes).toBe(old.signTimes + 1);
    expect(hdb.contracts.length).toBe(n);
    expect(old.contractStatus).toBe('active');
    expect(hdb.changeLogs.length).toBe(logs);
  });
});

const naiveComponents = {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});

function mountContract() {
  const host = mount(
    defineComponent({
      name: 'ContractHost',
      render: () => h(NDialogProvider, null, { default: () => h(ContractPage) })
    }),
    { attachTo: document.body, global: { components: naiveComponents } }
  );
  wrappers.push(host);
  return host.findComponent(ContractPage);
}
async function mountLoaded() {
  const wrapper = mountContract();
  await flushPromises();
  await nextTick();
  return wrapper;
}
// 弹窗/抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

describe('合同管理页面（TC-CORE-26/27 页面侧）', () => {
  beforeEach(async () => {
    await seedDemo();
  });
  it('预警横幅计数 + 状态实时推导 + 仅看预警筛选', async () => {
    const wrapper = await mountLoaded();
    // 种子边界：C1 止日+30（命中预警）、C2 止日+31（不命中）、C3 止日-5（已到期）
    expect(wrapper.text()).toContain('30 天内到期 1 份');
    expect(wrapper.text()).toContain('已到期 1 份');
    expect(wrapper.text()).toContain('即将到期');
    (wrapper.vm as any).alertOnly = true;
    await nextTick();
    expect(wrapper.text()).toContain('共 2 条');
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
  });
  it('续订弹窗确认后新合同入库、原合同置 renewed', async () => {
    const wrapper = await mountLoaded();
    const old = hdb.contracts[0]; // signTimes=1，不触发合规弹窗
    (wrapper.vm as any).openRenew(old);
    await nextTick();
    expect(document.body.textContent).toContain('合同续订');
    (wrapper.vm as any).onRenewConfirm();
    await flushPromises();
    expect(old.contractStatus).toBe('renewed');
    const next = hdb.contracts.find(c => c.parentId === old.id)!;
    expect(next.signTimes).toBe(2);
    expect(next.endDate).toBe(addMonths(old.endDate, 12));
    expect(wrapper.text()).toContain('续订成功');
  });
  it('两次固定期限续订先弹合规提示，确认后继续（TC-CORE-27）', async () => {
    const wrapper = await mountLoaded();
    const old = hdb.contracts[3]; // signTimes=2
    (wrapper.vm as any).openRenew(old);
    await nextTick();
    (wrapper.vm as any).onRenewConfirm();
    await flushPromises();
    await nextTick();
    expect(document.body.textContent).toContain('连续两次固定期限，建议签订无固定期限合同');
    expect(old.contractStatus).toBe('active'); // 未确认前数据不动
    await clickBodyButton('继续续订');
    expect(old.contractStatus).toBe('renewed');
    expect(hdb.contracts.some(c => c.parentId === old.id)).toBe(true);
  });
  it('终止原因必填，填原因后 terminated 并留痕', async () => {
    const wrapper = await mountLoaded();
    const c = hdb.contracts[5];
    expect((wrapper.vm as any).onTerminate(c)).toBe(false); // 空原因不关闭弹层
    expect(c.contractStatus).toBe('active');
    await nextTick();
    expect(wrapper.text()).toContain('请填写终止原因');
    (wrapper.vm as any).terminateReason = '协商解除';
    expect((wrapper.vm as any).onTerminate(c)).toBe(true);
    expect(c.contractStatus).toBe('terminated');
    expect(
      hdb.changeLogs.some(x => x.entityId === c.id && x.after === 'terminated' && x.sourceDoc === '协商解除')
    ).toBe(true);
  });
  it('employee 角色不渲染续订/终止按钮', async () => {
    setDemoRole('employee');
    const wrapper = await mountLoaded();
    const texts = wrapper.findAll('button').map(b => b.text());
    expect(texts).toContain('详情');
    expect(texts).not.toContain('续订');
    expect(texts).not.toContain('终止');
  });
  it('抽屉详情：附件只读名称列表 + 预批合同审批时间线有种子留痕（T9 携带）', async () => {
    const wrapper = await mountLoaded();
    const c = hdb.contracts[0];
    c.attachments.push({ name: '合同扫描件.pdf', url: 'demo://合同扫描件.pdf' });
    (wrapper.vm as any).openDetail(c);
    await flushPromises();
    await nextTick();
    const body = document.body.textContent ?? '';
    expect(body).toContain('合同扫描件.pdf');
    expect(body).not.toContain('demo://');
    expect(body).toContain('HR 审批通过');
  });
});
