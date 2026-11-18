// tests/unit/views/hr/pay-payslip.spec.ts
// 20261116-chenweihua：工资条签收页面级契约（P2 Task 8，FR-PAY-07 / TC-SEC-01）：
// HR 侧按 run 筛选明细（员工/月份/签收状态）+签收率统计（已签收/总数，状态筛选不改分母）+
// 未签收提醒台账标记+导出未签收名单（R23 引擎关键字同口径，名单不含金额）+明细抽屉（复用 T7 detail-drawer）；
// employee 侧仅本人工资条（演示态映射 U1，后台态登录 userId 强制本人）+签收（receipt=true+receiptTime 留痕）+
// 本人明细展开（薪资项+计税过程，本人金额可见不依赖 SALARY_VIEW）；
// 签收写守卫（本人或 PAY_VIEW）+越权零写入；SALARY_VIEW 展示掩码；R29 授权收回关抽屉/展开；
// R44 in-flight；后台态 syncFailed 失败链重试同 id（update 既有明细，无草稿 id）。
// 测试侧兜底（pay-run.spec.ts 先例）：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、useAuth mock 截断 router 链、auth store mock 提供登录 userId、
// teleport 弹层断言走 document.body、还原真 Transition、exportRows 替身接住不产生真实下载。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NTag
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrMyPayslips, hrReceipt } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import Payslip from '@/views/hr/payroll/payslip.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows } from '@/views/hr/demo/hr-io';
import { round2 } from '@/views/hr/demo/logic-payroll';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
// 后台态登录 userId 替身：页面 selfUserId 在后台态以此为准（TC-SEC-01 服务端登录态口径的前端投影）。
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：签收/mine 专用端点替身（hrEffect 为 source.ts 传递依赖，一并替身防真实请求）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrReceipt: vi.fn().mockResolvedValue(undefined),
  hrMyPayslips: vi.fn().mockResolvedValue([])
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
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
vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => ({ userInfo: { user: { userId: selfMock.userId } } })
}));
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn() };
});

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
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NTag
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
  selfMock.userId = '';
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  selfMock.userId = '';
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
  vi.mocked(hrReceipt).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrMyPayslips).mockReset().mockResolvedValue([]);
  vi.mocked(exportRows).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PaySlipHost', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
  wrappers.push(host);
  return host.findComponent(page);
}
async function mountLoaded(page: any) {
  await reloadHrData();
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}
// 最新已发放 run（种子 PYR1 是更早月，列表月份倒序须以最新月断言）
function paidRun() {
  return hdb.payrollRuns.filter(r => r.status === 'paid').sort((a, b) => b.month.localeCompare(a.month))[0];
}
function draftRun() {
  return hdb.payrollRuns.find(r => r.status === 'draft')!;
}
function scopedOf(runId: string) {
  return hdb.payrollDetails.filter(d => d.runId === runId);
}

describe('工资条签收页面（P2 Task 8，FR-PAY-07 / TC-SEC-01）', () => {
  it('HR 侧装载：明细按 run 筛选+签收率统计，状态筛选不改分母，draft run 空态不塌陷', async () => {
    const wrapper = await mountLoaded(Payslip);
    const vm = wrapper.vm as any;
    expect(vm.canManage).toBe(true);
    const all = hdb.payrollDetails;
    expect(all.length).toBeGreaterThan(0);
    expect(vm.detailRows).toHaveLength(all.length);
    const signed = all.filter(d => d.receipt).length;
    expect(vm.receiptStats).toEqual({ total: all.length, signed, rate: round2((signed / all.length) * 100) });
    expect(wrapper.text()).toContain(`已签收 ${signed} / 总数 ${all.length}`);
    // 月份派生自 run；月份倒序最新在前
    const run = paidRun();
    expect(vm.detailRows[0].month).toBe(run.month);
    vm.runFilter = run.id;
    await nextTick();
    const scoped = scopedOf(run.id);
    expect(vm.detailRows).toHaveLength(scoped.length);
    expect(vm.detailRows.every((r: any) => r.runId === run.id)).toBe(true);
    const scopedSigned = scoped.filter(d => d.receipt).length;
    expect(vm.receiptStats).toEqual({
      total: scoped.length,
      signed: scopedSigned,
      rate: round2((scopedSigned / scoped.length) * 100)
    });
    // 状态筛选只收窄列表，签收率分母仍是 run 全量
    vm.statusFilter = 'unsigned';
    await nextTick();
    expect(vm.detailRows).toHaveLength(scoped.length - scopedSigned);
    expect(vm.detailRows.every((r: any) => !r.receipt && r.receiptText === '未签收')).toBe(true);
    expect(vm.receiptStats.signed).toBe(scopedSigned);
    expect(wrapper.findAll('tbody tr').length).toBe(Math.min(20, scoped.length - scopedSigned));
    // draft run 无明细：空态不塌陷
    vm.runFilter = draftRun().id;
    vm.statusFilter = 'all';
    await nextTick();
    expect(vm.detailRows).toHaveLength(0);
    expect(vm.receiptStats).toEqual({ total: 0, signed: 0, rate: 0 });
    expect(wrapper.text()).toContain('暂无数据');
  });
  it('HR 代签：receipt=true+receiptTime 本地留痕；重复签收幂等提示不重复留痕', async () => {
    const wrapper = await mountLoaded(Payslip);
    const vm = wrapper.vm as any;
    const target = hdb.payrollDetails.find(d => !d.receipt)!;
    await vm.signReceipt({ id: target.id });
    expect(target.receipt).toBe(true);
    // 秒级会随执行推进，断言日期+格式避免时钟竞态（pay-run M1 先例）
    expect(target.receiptTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    expect(target.receiptTime).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    const logs = hdb.changeLogs.filter(
      l => l.entity === 'payrollDetail' && l.entityId === target.id && l.field === '签收'
    );
    expect(logs).toHaveLength(1);
    expect(logs[0].before).toBe('未签收');
    expect(logs[0].after).toContain('已签收');
    expect(toasts.value.some(t => t.type === 'success' && t.text === '签收成功')).toBe(true);
    await vm.signReceipt({ id: target.id });
    expect(
      hdb.changeLogs.filter(l => l.entity === 'payrollDetail' && l.entityId === target.id && l.field === '签收')
    ).toHaveLength(1);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '该工资条已签收')).toBe(true);
  });
  it('employee 本人隔离（TC-SEC-01）：仅本人工资条卡片，本人金额明文，HR 管理面不渲染', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Payslip);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canManage).toBe(false);
    expect(vm.canSelf).toBe(true);
    expect(vm.selfUserId).toBe('U1'); // 演示态 employee 映射 U1（注释口径）
    const mine = hdb.payrollDetails.filter(d => d.userId === 'U1');
    expect(mine.length).toBeGreaterThan(0);
    expect(vm.mySlips).toHaveLength(mine.length);
    expect(vm.mySlips.every((r: any) => r.userId === 'U1')).toBe(true);
    expect(wrapper.findAll('.hr-slip__card')).toHaveLength(mine.length);
    // 本人金额可见不依赖 SALARY_VIEW（employee 无该码，自己的工资条须能看）
    expect(vm.canSalary).toBe(false);
    expect(wrapper.text()).toContain(String(mine[0].net));
    // HR 管理面（签收率/导出/提醒）不渲染
    expect(wrapper.text()).not.toContain('签收率');
    expect(wrapper.text()).not.toContain('导出未签收名单');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
  });
  it('employee 签收+明细展开：本人签收留痕，展开见薪资项来源与计税过程七字段', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Payslip);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    const slip = hdb.payrollDetails.find(d => d.userId === 'U1' && !d.receipt)!;
    expect(slip).toBeTruthy(); // 种子 i%5===0 未签收，U1 恰在其中
    await vm.signReceipt({ id: slip.id });
    expect(slip.receipt).toBe(true);
    expect(slip.receiptTime.slice(0, 10)).toBe(localTimestamp().slice(0, 10));
    expect(hdb.changeLogs.some(l => l.entity === 'payrollDetail' && l.entityId === slip.id && l.field === '签收')).toBe(
      true
    );
    vm.toggleExpand(slip.id);
    await nextTick();
    expect(wrapper.text()).toContain('定薪版本');
    expect(wrapper.text()).toContain('累计收入');
    expect(wrapper.text()).toContain('累计应纳税所得额');
    expect(wrapper.text()).toContain('已预缴');
    expect(wrapper.text()).toContain(String(slip.gross));
    vm.toggleExpand(slip.id);
    await nextTick();
    expect(wrapper.text()).not.toContain('累计应纳税所得额');
  });
  it('employee 越权：直调他人明细签收/提醒/导出被拒零写入（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Payslip);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    const other = hdb.payrollDetails.find(d => d.userId !== 'U1')!;
    const receiptBefore = other.receipt;
    const logsBefore = hdb.changeLogs.length;
    await vm.signReceipt({ id: other.id });
    expect(other.receipt).toBe(receiptBefore);
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无签收权限')).toBe(true);
    vm.remindUnsigned();
    await vm.exportUnsigned();
    expect(exportRows).not.toHaveBeenCalled();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无薪酬查看权限')).toBe(true);
  });
  it('后台态本人隔离：登录 userId 强制本人（mine 端点服务端裁决），他人签收零请求，本人签收经 receipt+mine 回填', async () => {
    // B4-T2：employee 无 SALARY_VIEW 不能列全量明细，本人列表改接 GET /hr/payrollDetail/mine。
    const mineRows = hdb.payrollDetails.filter(d => d.userId === 'U6').map(d => ({ ...d }));
    vi.mocked(hrMyPayslips).mockResolvedValue(mineRows);
    const wrapper = await mountLoaded(Payslip);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_PAYSLIP]));
    selfMock.userId = 'U6';
    await nextTick();
    await flushPromises();
    const vm = wrapper.vm as any;
    expect(vm.canManage).toBe(false);
    expect(vm.selfUserId).toBe('U6');
    expect(hrMyPayslips).toHaveBeenCalledWith(); // 全月份，不传 month
    expect(vm.mySlips).toHaveLength(mineRows.length);
    expect(vm.mySlips.every((r: any) => r.userId === 'U6')).toBe(true);
    // 越权：他人明细签收零后台请求零本地写入
    const other = hdb.payrollDetails.find(d => d.userId === 'U1')!;
    await vm.signReceipt({ id: other.id });
    expect(hrReceipt).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(other.receipt).toBe(false);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无签收权限')).toBe(true);
    // 本人签收：POST /hr/payrollDetail/{id}/receipt（服务端本人裁决），成功后重拉 mine 呈现
    vi.mocked(hrReceipt).mockImplementation(async (id: string) => {
      const row = mineRows.find(d => d.id === id);
      if (row) {
        row.receipt = true;
        row.receiptTime = '2026-11-17 10:00:00';
      }
    });
    const own = mineRows.find(d => !d.receipt)!;
    const logsBefore = hdb.changeLogs.length;
    await vm.signReceipt({ id: own.id });
    await flushPromises();
    expect(hrReceipt).toHaveBeenCalledTimes(1);
    expect(hrReceipt).toHaveBeenCalledWith(own.id);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(hdb.changeLogs).toHaveLength(logsBefore); // 留痕服务端承载
    expect(vm.mySlips.find((r: any) => r.id === own.id).receipt).toBe(true);
  });
  it('SALARY_VIEW 展示掩码：仅 PAY_VIEW 列表实发与抽屉金额「授权可见」，补授权后明文', async () => {
    const wrapper = await mountLoaded(Payslip);
    const vm = wrapper.vm as any;
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    expect(vm.detailRows[0].netText).toBe('授权可见');
    const run = paidRun();
    const detail = scopedOf(run.id)[0];
    vm.openDetails({ runId: run.id });
    await nextTick();
    await flushPromises();
    expect(document.body.textContent).toContain('授权可见');
    expect(document.body.textContent).not.toContain(String(detail.gross));
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    expect(vm.detailRows[0].netText).toBe(String(vm.detailRows[0].net));
    expect(document.body.textContent).toContain(String(detail.gross));
  });
  it('未签收提醒：按 run 范围台账标记仅未签收者，已签收不标记；空范围提示零标记', async () => {
    const wrapper = await mountLoaded(Payslip);
    const vm = wrapper.vm as any;
    const run = paidRun();
    vm.runFilter = run.id;
    await nextTick();
    const unsigned = scopedOf(run.id).filter(d => !d.receipt);
    expect(unsigned.length).toBeGreaterThan(0);
    vm.remindUnsigned();
    const logs = hdb.changeLogs.filter(l => l.field === '签收提醒');
    expect(logs).toHaveLength(unsigned.length);
    expect(logs.every(l => l.entity === 'payrollDetail' && unsigned.some(d => d.id === l.entityId))).toBe(true);
    expect(toasts.value.some(t => t.type === 'success' && t.text === `已标记未签收提醒 ${unsigned.length} 人`)).toBe(
      true
    );
    vm.runFilter = draftRun().id;
    await nextTick();
    vm.remindUnsigned();
    expect(hdb.changeLogs.filter(l => l.field === '签收提醒')).toHaveLength(unsigned.length);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '当前范围无未签收工资条')).toBe(true);
  });
  it('导出未签收名单：按 run 筛选+引擎关键字（R23），列不含金额；空筛选提示零导出', async () => {
    const wrapper = await mountLoaded(Payslip);
    const vm = wrapper.vm as any;
    const run = paidRun();
    vm.runFilter = run.id;
    await nextTick();
    const unsigned = scopedOf(run.id).filter(d => !d.receipt);
    await vm.exportUnsigned();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, cols, filename] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows).toHaveLength(unsigned.length);
    expect(rows.every((r: any) => !r.receipt && r.runId === run.id)).toBe(true);
    expect(cols.some((c: any) => c.key === 'userName' && c.title === '员工')).toBe(true);
    expect(cols.some((c: any) => c.key === 'month' && c.title === '月份')).toBe(true);
    // 名单只含身份与签收状态，薪资明文不入导出
    expect(cols.some((c: any) => ['net', 'gross', 'netText', 'grossText'].includes(c.key))).toBe(false);
    expect(filename).toBe('未签收名单');
    expect(toasts.value.some(t => t.type === 'success' && t.text === `已导出 ${unsigned.length} 条`)).toBe(true);
    // 引擎关键字过滤同口径进导出（R23）
    const name = hdb.employees.find(e => e.id === unsigned[0].userId)!.name;
    await wrapper.find('input[placeholder="搜索关键字"]').setValue(name);
    await vm.exportUnsigned();
    const [rows2] = vi.mocked(exportRows).mock.calls[1] as any[];
    expect(rows2.length).toBe(
      unsigned.filter(d => hdb.employees.find(e => e.id === d.userId)!.name.includes(name)).length
    );
    // 全部已签收后空筛选：提示零导出
    vm.statusFilter = 'signed';
    await nextTick();
    await vm.exportUnsigned();
    expect(exportRows).toHaveBeenCalledTimes(2);
    expect(toasts.value.some(t => t.type === 'info' && t.text === '当前筛选无未签收记录')).toBe(true);
  });
  it('后台态签收失败链：receipt 失败不本地双写不留痕，重试同 id 成功闭环（B4-T2）', async () => {
    const wrapper = await mountLoaded(Payslip);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { payrollDetail: hdb.payrollDetails.map(d => ({ ...d })) };
    let failOnce = true;
    vi.mocked(hrReceipt).mockImplementation(async (id: string) => {
      if (failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      const row = backendRows.payrollDetail.find(d => d.id === id);
      if (row) {
        row.receipt = true;
        row.receiptTime = '2026-11-17 10:00:00';
      }
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const vm = wrapper.vm as any;
    const target = hdb.payrollDetails.find(d => !d.receipt)!;
    const logsBefore = hdb.changeLogs.length;
    await vm.signReceipt({ id: target.id });
    await flushPromises();
    // 失败提示由全局请求层原样冒后端 msg；页面零本地置位零留痕，可重试
    expect(hdb.payrollDetails.find(d => d.id === target.id)!.receipt).toBe(false);
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'success' && t.text === '签收成功')).toBe(false);
    await vm.signReceipt({ id: target.id });
    await flushPromises();
    expect(hdb.payrollDetails.find(d => d.id === target.id)!.receipt).toBe(true);
    expect(vi.mocked(hrReceipt).mock.calls.map(c => c[0])).toEqual([target.id, target.id]);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
  });
  it('R44 in-flight：签收并发第二击被拒，首击经回填成功（后台态，B4-T2 receipt 端点）', async () => {
    const wrapper = await mountLoaded(Payslip);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { payrollDetail: hdb.payrollDetails.map(d => ({ ...d })) };
    vi.mocked(hrReceipt).mockImplementation(async (id: string) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const row = backendRows.payrollDetail.find(d => d.id === id);
      if (row) {
        row.receipt = true;
        row.receiptTime = '2026-11-17 10:00:00';
      }
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    const vm = wrapper.vm as any;
    const unsigned = hdb.payrollDetails.filter(d => !d.receipt);
    const p1 = vm.signReceipt({ id: unsigned[0].id });
    const p2 = vm.signReceipt({ id: unsigned[1].id });
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrReceipt).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '签收写入进行中')).toBe(true);
    expect(hdb.payrollDetails.find(d => d.id === unsigned[0].id)!.receipt).toBe(true);
    expect(hdb.payrollDetails.find(d => d.id === unsigned[1].id)!.receipt).toBe(false);
  });
  it('R29 授权收回：HR 抽屉即关，employee 展开即清；deptManager 无可见性且直调被拒', async () => {
    const wrapper = await mountLoaded(Payslip);
    const vm = wrapper.vm as any;
    vm.openDetails({ runId: paidRun().id });
    await nextTick();
    expect(vm.detailRunId).toBe(paidRun().id);
    setDemoRole('employee');
    await nextTick();
    expect(vm.detailRunId).toBeNull();
    const own = hdb.payrollDetails.find(d => d.userId === 'U1')!;
    vm.toggleExpand(own.id);
    await nextTick();
    expect(vm.expanded.has(own.id)).toBe(true);
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.expanded.size).toBe(0);
    expect(wrapper.text()).toContain('无工资条查看权限');
    expect(wrapper.findAll('.hr-slip__card')).toHaveLength(0);
    const logsBefore = hdb.changeLogs.length;
    await vm.signReceipt({ id: own.id });
    expect(own.receipt).toBe(false);
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无签收权限')).toBe(true);
  });
});
