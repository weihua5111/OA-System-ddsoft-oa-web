// tests/unit/views/hr/b4-t2-wiring.spec.ts
// 20261117-chenweihua：B4-T2 前端后台态接线页面级契约——生效路径改接专用端点（不再客户端编排通用 CRUD）：
// 核心四单据 effect→/hr/{res}/{id}/effect；假勤 effect→/hr/attRequest/{id}/effect；
// Offer accept/deposit/action；绩效 calibrate/confirm；工资条 receipt+mine（含 employee 无 SALARY_VIEW 路径）；
// 培训自助取消 cancel（R1：employee 仅 trn:view 走专用端点，不走通用 PUT）；
// 提醒 handled 合并键 kind+userId+dueDate + 台账写路径按业务键定位雪花 id；
// 驾驶舱/报表后台态消费服务端聚合（Number→String 归一、卡片按 value 去尾零、导出 CSV Blob）。
// 演示态分支保留不动（各页既有 spec 覆盖）；后台态失败不本地双写不静默回退（全局请求层冒后端 msg）。
// 测试侧兜底（pay-payslip.spec.ts 先例）：真 N* 组件注册、ResizeObserver stub、auth/theme store mock、
// vue-router 截断、exportRows 替身、URL.createObjectURL stub。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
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
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import {
  hrAcceptOffer,
  hrAttAction,
  hrCalibrate,
  hrConfirmPerf,
  hrDashboard,
  hrDepositOffer,
  hrDocAction,
  hrEffect,
  hrMyPayslips,
  hrOfferAction,
  hrReceipt,
  hrReport,
  hrReportExport,
  hrTrainingEnrollmentCancel
} from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import Onboarding from '@/views/hr/core/onboarding.vue';
import Offboarding from '@/views/hr/core/offboarding.vue';
import AttRequest from '@/views/hr/attendance/request.vue';
import Offer from '@/views/hr/recruit/offer.vue';
import Calibration from '@/views/hr/performance/calibration.vue';
import Payslip from '@/views/hr/payroll/payslip.vue';
import MyPayslip from '@/views/hr/portal/my-payslip.vue';
import MyTraining from '@/views/hr/portal/my-training.vue';
import Reminder from '@/views/hr/core/reminder.vue';
import Dashboard from '@/views/hr/analysis/dashboard.vue';
import Report from '@/views/hr/analysis/report.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn().mockResolvedValue(undefined),
  hrUpdate: vi.fn().mockResolvedValue(undefined),
  hrRemove: vi.fn().mockResolvedValue(undefined)
}));
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrDocAction: vi.fn().mockResolvedValue(undefined),
  hrAttAction: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined),
  hrCreateRun: vi.fn(),
  hrRunPayroll: vi.fn(),
  hrApproveRun: vi.fn().mockResolvedValue(undefined),
  hrArchiveRun: vi.fn().mockResolvedValue(undefined),
  hrPayRun: vi.fn().mockResolvedValue(undefined),
  hrReceipt: vi.fn().mockResolvedValue(undefined),
  hrMyPayslips: vi.fn().mockResolvedValue([]),
  hrAcceptOffer: vi.fn().mockResolvedValue({ message: '已接受', onboardingId: 'OB9' }),
  hrDepositOffer: vi.fn().mockResolvedValue(undefined),
  hrOfferAction: vi.fn().mockResolvedValue(undefined),
  hrCalibrate: vi.fn().mockResolvedValue({ message: '校准完成', adjusted: 1, over: false, distribution: [] }),
  hrConfirmPerf: vi
    .fn()
    .mockResolvedValue({ message: '已确认', coefficient: '1.1', suggestion: null, punishmentTip: null }),
  hrDashboard: vi.fn().mockResolvedValue(null),
  hrReport: vi.fn().mockResolvedValue(null),
  hrReportExport: vi.fn().mockResolvedValue({ fileName: '花名册.csv', count: 1, content: '\uFEFF姓名\n张三\n' }),
  hrTrainingEnrollmentCancel: vi.fn().mockResolvedValue(undefined)
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => routerMock }));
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
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({ darkMode: false, themeScheme: 'light' })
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
const createObjectURL = vi.fn(() => 'blob:mock');
const revokeObjectURL = vi.fn();
vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));

const naiveComponents = {
  NAlert,
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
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
  NTooltip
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
beforeEach(async () => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  selfMock.userId = '';
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrUpdate).mockReset().mockResolvedValue(undefined);
  vi.mocked(hrRemove).mockReset().mockResolvedValue(undefined);
  [
    hrEffect,
    hrDocAction,
    hrAttAction,
    hrReceipt,
    hrAcceptOffer,
    hrDepositOffer,
    hrOfferAction,
    hrCalibrate,
    hrConfirmPerf,
    hrDashboard,
    hrReport,
    hrReportExport,
    hrMyPayslips,
    hrTrainingEnrollmentCancel
  ].forEach(fn => vi.mocked(fn).mockClear());
  vi.mocked(hrMyPayslips).mockResolvedValue([]);
  vi.mocked(hrDashboard).mockResolvedValue(null);
  vi.mocked(hrReport).mockResolvedValue(null);
  createObjectURL.mockClear();
  revokeObjectURL.mockClear();
  await reloadHrData();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'B4T2Host', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
  });
  wrappers.push(host);
  return host.findComponent(page);
}
async function mountDemo(page: any) {
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}

describe('B4-T2 核心四单据生效改接 /effect', () => {
  it('入职生效：hrEffect(onboarding,id)+从属回填，不走 hrUpdate，不本地改状态', async () => {
    const wrapper = await mountDemo(Onboarding);
    const vm = wrapper.vm as any;
    const doc = hdb.onboardings[0];
    doc.status = 'approved';
    setAuth(true, null);
    setDemoMode(false);
    await vm.effectDoc(doc);
    await flushPromises();
    expect(hrEffect).toHaveBeenCalledWith('onboarding', doc.id);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(doc.status).toBe('approved'); // 不本地乐观更新，回填呈现
    const listed = vi.mocked(hrList).mock.calls.map(c => c[0]);
    expect(listed).toEqual(
      expect.arrayContaining(['onboarding', 'employee', 'contract', 'salaryHistory', 'changeLog'])
    );
  });
  it('离职生效：hrEffect(offboarding,id)（年假结算后端单事务，前端不再客户端结算）', async () => {
    const wrapper = await mountDemo(Offboarding);
    const vm = wrapper.vm as any;
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    doc.handover.forEach((x: any) => {
      x.done = true;
    });
    setAuth(true, null);
    setDemoMode(false);
    // 回填替身：leaveBalanceLog 回种子克隆（验证前端零客户端结算），其余资源空回填。
    vi.mocked(hrList).mockImplementation(async (res: string) =>
      res === 'leaveBalanceLog' ? hdb.leaveBalanceLogs.map(l => ({ ...l })) : []
    );
    const logsBefore = hdb.leaveBalanceLogs.length;
    const r = vm.doEffect(doc);
    expect(r.ok).toBe(true);
    await flushPromises();
    expect(hrEffect).toHaveBeenCalledWith('offboarding', doc.id);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hdb.leaveBalanceLogs.length).toBe(logsBefore); // settle 不客户端写
  });
  it('生效失败：不本地改状态不本地留痕（后端 msg 由全局请求层冒出）', async () => {
    const wrapper = await mountDemo(Onboarding);
    const vm = wrapper.vm as any;
    const doc = hdb.onboardings[0];
    doc.status = 'approved';
    setAuth(true, null);
    setDemoMode(false);
    vi.mocked(hrEffect).mockRejectedValueOnce(new Error('仅已审批通过的入职单可生效'));
    const logsBefore = hdb.changeLogs.length;
    await vm.effectDoc(doc);
    await flushPromises();
    expect(doc.status).toBe('approved');
    expect(hdb.changeLogs.length).toBe(logsBefore);
  });
});

describe('B4-T2 假勤生效改接 /attRequest/{id}/effect', () => {
  it('生效走 hrAttAction(effect)+从属回填，不走 hrUpdate', async () => {
    const wrapper = await mountDemo(AttRequest);
    const vm = wrapper.vm as any;
    const doc = hdb.attRequests[0];
    doc.status = 'approved';
    setAuth(true, null);
    setDemoMode(false);
    await vm.effectDoc(doc);
    await flushPromises();
    expect(hrAttAction).toHaveBeenCalledWith(doc.id, 'effect');
    expect(hrUpdate).not.toHaveBeenCalled();
    const listed = vi.mocked(hrList).mock.calls.map(c => c[0]);
    expect(listed).toEqual(
      expect.arrayContaining(['attRequest', 'leaveBalance', 'leaveBalanceLog', 'attendanceDaily'])
    );
  });
});

describe('B4-T2 Offer 动作改接 accept/deposit/action', () => {
  it('接受走 hrAcceptOffer（入职投影后端联动），拒绝走 hrDepositOffer，submit 走 hrOfferAction', async () => {
    const wrapper = await mountDemo(Offer);
    const vm = wrapper.vm as any;
    setAuth(true, null);
    setDemoMode(false);
    // 回填替身按资源回当前 hdb 克隆：联动前置门（候选人/职位/需求真源在案）在回填后仍成立。
    const liveMap: Record<string, () => any[]> = {
      offer: () => hdb.offers,
      onboarding: () => hdb.onboardings,
      candidate: () => hdb.candidates,
      talent: () => hdb.talents,
      jobPosting: () => hdb.jobPostings,
      recruitDemand: () => hdb.recruitDemands,
      changeLog: () => hdb.changeLogs
    };
    vi.mocked(hrList).mockImplementation(async (res: string) =>
      liveMap[res] ? liveMap[res]().map(r => ({ ...r })) : []
    );
    const offerId = hdb.offers[0].id;
    const rowOf = () => hdb.offers.find(o => o.id === offerId)!;
    rowOf().status = 'sent';
    rowOf().expireDate = '2099-12-31';
    await vm.offerAction({ id: offerId }, 'accept');
    await flushPromises();
    expect(hrAcceptOffer).toHaveBeenCalledWith(offerId);
    expect(hrUpdate).not.toHaveBeenCalled();
    rowOf().status = 'sent';
    await vm.offerAction({ id: offerId }, 'reject');
    await flushPromises();
    expect(hrDepositOffer).toHaveBeenCalledWith(offerId, 'rejected');
    rowOf().status = 'draft';
    await vm.offerAction({ id: offerId }, 'submit');
    await flushPromises();
    expect(hrOfferAction).toHaveBeenCalledWith(offerId, 'submit');
    expect(hrDocAction).not.toHaveBeenCalled(); // offer 非核心四单据，不走通用 /action
  });
});

describe('B4-T2 绩效校准/确认改接 calibrate/confirm', () => {
  it('校准走 hrCalibrate(planId,{period,adjustments})，确认走 hrConfirmPerf(taskId)', async () => {
    const wrapper = await mountDemo(Calibration);
    const vm = wrapper.vm as any;
    setAuth(true, null);
    // 回填替身按资源回当前 hdb 克隆：校准回填后任务真源仍在案，确认入口可重解析。
    const liveMap: Record<string, () => any[]> = {
      perfTask: () => hdb.perfTasks,
      employee: () => hdb.employees,
      salaryHistory: () => hdb.salaryHistory,
      changeLog: () => hdb.changeLogs
    };
    vi.mocked(hrList).mockImplementation(async (res: string) =>
      liveMap[res] ? liveMap[res]().map(r => ({ ...r })) : []
    );
    const task = hdb.perfTasks.find(t => hdb.perfPlans.some(p => p.id === t.planId))!;
    const plan = hdb.perfPlans.find(p => p.id === task.planId)!;
    const grade = plan.gradeRatios[0].grade;
    const taskId = task.id;
    task.status = 'managerDone';
    setDemoMode(false);
    vm.openCalibrate({ id: taskId });
    vm.calibrating.grade = grade;
    await vm.saveCalibrate();
    await flushPromises();
    expect(hrCalibrate).toHaveBeenCalledWith(plan.id, {
      period: task.period,
      adjustments: [{ taskId, grade }]
    });
    expect(hrUpdate).not.toHaveBeenCalled();
    const rowOf = () => hdb.perfTasks.find(t => t.id === taskId)!;
    rowOf().status = 'calibrated';
    rowOf().grade = grade;
    await vm.confirmResult({ id: taskId });
    await flushPromises();
    expect(hrConfirmPerf).toHaveBeenCalledWith(taskId);
  });
});

describe('B4-T2 工资条签收改接 receipt + mine 全月份', () => {
  it('HR 侧签收走 hrReceipt(id)，不走 hrUpdate（代签服务端裁决）', async () => {
    const wrapper = await mountDemo(Payslip);
    const vm = wrapper.vm as any;
    const d = hdb.payrollDetails.find(x => !x.receipt)!;
    setAuth(true, null);
    setDemoMode(false);
    await vm.signReceipt({ id: d.id });
    await flushPromises();
    expect(hrReceipt).toHaveBeenCalledWith(d.id);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(d.receipt).toBe(false); // 不本地双写，回填呈现
  });
  it('employee 侧（无 SALARY_VIEW）经 mine 端点取本人全月份工资条，金额字符串归一', async () => {
    selfMock.userId = '777';
    setAuth(false, new Set([HR_PERMS.PAY_PAYSLIP, HR_PERMS.POR_VIEW]));
    vi.mocked(hrMyPayslips).mockResolvedValue([
      {
        id: 'PD9',
        runId: 'R9',
        userId: '777',
        gross: '12000.00',
        socialPersonal: '1050',
        housingFundPersonal: '1200',
        tax: '142.50',
        otherDeduction: '0',
        net: '9557.50',
        taxProcess: {
          cumulativeIncome: 12000,
          cumulativeDeduction: 0,
          cumulativeTaxable: 0,
          rate: 0,
          quickDeduction: 0,
          cumulativeTax: 142.5,
          prepaid: 0
        },
        items: [],
        receipt: false,
        receiptTime: '',
        month: '2026-01'
      }
    ]);
    setDemoMode(false);
    const wrapper = mountPage(MyPayslip);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(hrMyPayslips).toHaveBeenCalledWith();
    expect(vm.mySlips).toHaveLength(1);
    expect(vm.mySlips[0].month).toBe('2026-01'); // mine 出参自带月份
    expect(vm.mySlips[0].net).toBe(9557.5); // BigDecimal 字符串归一 Number
    expect(vm.mySlips[0].netText).toBe('9557.5'); // 本人金额可见不依赖 SALARY_VIEW
    await vm.signReceipt({ id: 'PD9' });
    await flushPromises();
    expect(hrReceipt).toHaveBeenCalledWith('PD9');
    expect(hrUpdate).not.toHaveBeenCalled();
  });
});

describe('B4-T2 R1 培训自助取消改接专用端点（employee 403 修复）', () => {
  it('employee 仅 trn:view：取消走 hrTrainingEnrollmentCancel(id)+本体/台账回填，不走 hrUpdate', async () => {
    const wrapper = await mountDemo(MyTraining);
    const vm = wrapper.vm as any;
    const own = hdb.trainingEnrollments.find(e => e.userId === 'U6' && e.status === 'enrolled')!;
    expect(own).toBeTruthy();
    // employee 口径：仅 POR_VIEW+TRN_VIEW，无 TRN_EDIT——通用 PUT 必 403，专用端点服务层本人裁决。
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.TRN_VIEW]));
    selfMock.userId = 'U6';
    setDemoMode(false);
    await nextTick();
    expect(vm.selfUserId).toBe('U6');
    const serverRow = { ...own, status: 'cancelled' };
    const serverLog = {
      id: 'CL-TRN-1',
      entity: 'trainingEnrollment',
      entityId: own.id,
      field: '取消报名',
      before: '已报名',
      after: '已取消'
    };
    vi.mocked(hrList).mockImplementation(async (res: string) => {
      if (res === 'trainingEnrollment') return [serverRow];
      if (res === 'changeLog') return [serverLog];
      return [];
    });
    await vm.cancelEnroll({ id: own.id });
    await flushPromises();
    expect(hrTrainingEnrollmentCancel).toHaveBeenCalledWith(own.id);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD（hr:trn:edit）
    expect(hrCreate).not.toHaveBeenCalled();
    expect(own.status).toBe('enrolled'); // 不本地乐观更新，回填呈现
    expect(hdb.trainingEnrollments).toEqual([serverRow]);
    expect(hdb.changeLogs).toEqual([serverLog]); // 留痕服务端承载，零本地幻影台账
    const listed = vi.mocked(hrList).mock.calls.map(c => c[0]);
    expect(listed).toEqual(expect.arrayContaining(['trainingEnrollment', 'changeLog']));
    expect(toasts.value.some(t => t.type === 'success' && t.text === '报名已取消，名额已释放')).toBe(true);
  });
  it('端点失败：零本地改状态零本地留痕不回填（后端 msg 全局冒出，不静默回退本地取消）', async () => {
    const wrapper = await mountDemo(MyTraining);
    const vm = wrapper.vm as any;
    const own = hdb.trainingEnrollments.find(e => e.userId === 'U6' && e.status === 'enrolled')!;
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.TRN_VIEW]));
    selfMock.userId = 'U6';
    setDemoMode(false);
    await nextTick();
    vi.mocked(hrTrainingEnrollmentCancel).mockRejectedValueOnce(new Error('backend down'));
    vi.mocked(hrList).mockClear();
    const logsBefore = hdb.changeLogs.length;
    await vm.cancelEnroll({ id: own.id });
    await flushPromises();
    expect(own.status).toBe('enrolled');
    expect(hdb.changeLogs.length).toBe(logsBefore);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrList).not.toHaveBeenCalled(); // 失败不回填
    expect(toasts.value.some(t => t.type === 'success')).toBe(false);
  });
});

describe('B4-T2 提醒 handled 合并键 + 台账写路径', () => {
  const DUE = '2026-12-15';
  function mockContracts() {
    vi.mocked(hrList).mockImplementation(async (res: string) => {
      if (res === 'employee') return [{ id: 'U1', name: '张三', empStatus: 'regular', birthday: '', entryDate: '' }];
      if (res === 'contract')
        return [{ id: 'C9', userId: 'U1', type: '劳动合同', endDate: DUE, contractStatus: 'active' }];
      if (res === 'reminder') return [];
      return [];
    });
  }
  it('雪花 id 台账 handled 事实按 kind+userId+dueDate 命中现算投影行', async () => {
    mockContracts();
    vi.mocked(hrList).mockImplementation(async (res: string) => {
      if (res === 'employee') return [{ id: 'U1', name: '张三', empStatus: 'regular', birthday: '', entryDate: '' }];
      if (res === 'contract')
        return [{ id: 'C9', userId: 'U1', type: '劳动合同', endDate: DUE, contractStatus: 'active' }];
      if (res === 'reminder')
        return [
          {
            id: '1990000000000000001',
            kind: 'contract',
            userId: 'U1',
            userName: '张三',
            dueDate: DUE,
            text: '合同到期',
            handled: true
          }
        ];
      return [];
    });
    setAuth(true, null);
    setDemoMode(false);
    const wrapper = mountPage(Reminder);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    vm.refreshReminders();
    const row = hdb.reminders.find(r => r.kind === 'contract' && r.userId === 'U1');
    expect(row).toBeTruthy();
    expect(row!.id).toBe('contract-C9'); // 现算投影保持确定性键
    expect(row!.handled).toBe(true); // 雪花台账事实按业务键命中
  });
  it('markHandled 后台态按业务键定位台账雪花 id 走 update；无台账行则 create 落事实', async () => {
    vi.mocked(hrList).mockImplementation(async (res: string) => {
      if (res === 'employee') return [{ id: 'U1', name: '张三', empStatus: 'regular', birthday: '', entryDate: '' }];
      if (res === 'contract')
        return [{ id: 'C9', userId: 'U1', type: '劳动合同', endDate: DUE, contractStatus: 'active' }];
      if (res === 'reminder')
        return [
          {
            id: '1990000000000000001',
            kind: 'contract',
            userId: 'U1',
            userName: '张三',
            dueDate: DUE,
            text: '合同到期',
            handled: false
          }
        ];
      return [];
    });
    setAuth(true, null);
    setDemoMode(false);
    const wrapper = mountPage(Reminder);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    vm.refreshReminders();
    vm.markHandled('contract-C9');
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledWith(
      'reminder',
      expect.objectContaining({ id: '1990000000000000001', handled: true })
    );
    expect(hrCreate).not.toHaveBeenCalled();
    // 无台账行 → create（确定性键不再发往后端 HrIds.parse）
    vi.mocked(hrUpdate).mockClear();
    vi.mocked(hrList).mockImplementation(async (res: string) => {
      if (res === 'employee') return [{ id: 'U1', name: '张三', empStatus: 'regular', birthday: '', entryDate: '' }];
      if (res === 'contract')
        return [{ id: 'C9', userId: 'U1', type: '劳动合同', endDate: DUE, contractStatus: 'active' }];
      return [];
    });
    vm.refreshReminders();
    const row = hdb.reminders.find(r => r.id === 'contract-C9')!;
    row.handled = false;
    vm.markHandled('contract-C9');
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledWith(
      'reminder',
      expect.objectContaining({ kind: 'contract', userId: 'U1', dueDate: DUE, handled: true })
    );
  });
});

describe('B4-T2 驾驶舱后台态消费服务端聚合', () => {
  const VO = {
    today: '2026-11-17',
    month: '2026-11',
    perfPeriod: '2026-Q4',
    deptScoped: false,
    managerDeptId: null,
    canSalary: true,
    activeCount: '200',
    cards: [
      { key: 'activeCount', label: '在职人数', value: '200', drillPath: '/hr/core/roster', text: '200' },
      { key: 'turnoverRate', label: '当月离职率', value: '8.00', drillPath: '/hr/core/roster', text: '8.00' },
      {
        key: 'laborCost',
        label: '本月人力成本',
        value: '123456.00',
        drillPath: '/hr/payroll/payroll-run',
        text: '123456.00'
      }
    ],
    structure: {
      byDept: [{ name: '研发部', count: '5' }],
      bySequence: [],
      byLevel: [],
      tenureBands: [],
      ageBands: [],
      education: []
    },
    turnover: { rate: '3.33', left: '2', avg: '60.00' },
    utilization: { used: '5', total: '10', rate: '50.00', over: '0' },
    anomalyRate: '1.25',
    training: { covered: '3', rate: '60.00', avgCredits: '2.50' },
    perfDist: [{ grade: 'S', count: '2' }],
    funnel: [{ name: '需求人数', count: '10', rate: null }],
    costTrend: [{ month: '2026-11', cost: '123456.00' }],
    flowTrend: [{ month: '2026-11', hired: '3', left: '1' }],
    alertCount: '4'
  };
  it('Number→String 归一：卡片/比率/计数全 Number，卡片按 value 去尾零渲染', async () => {
    vi.mocked(hrDashboard).mockResolvedValue(VO);
    setAuth(true, null);
    setDemoMode(false);
    const wrapper = mountPage(Dashboard);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(hrDashboard).toHaveBeenCalledTimes(1);
    expect(vm.useBackend).toBe(true);
    expect(vm.cards[0].value).toBe(200);
    expect(vm.cardText(vm.cards[1])).toBe('8'); // '8.00' → 8 去尾零
    expect(vm.cardText(vm.cards[2])).toBe('123456');
    expect(vm.turnover.rate).toBe(3.33);
    expect(vm.utilization.rate).toBe(50);
    expect(vm.anomalyRate).toBe(1.25);
    expect(vm.training.avgCredits).toBe(2.5);
    expect(vm.structure.byDept[0].count).toBe(5);
    expect(vm.perfDist[0].count).toBe(2);
    expect(vm.funnel[0].count).toBe(10);
    expect(vm.funnel[0].rate).toBeNull();
    expect(vm.costTrend[0].cost).toBe(123456);
    expect(vm.flowTrend[0].hired).toBe(3);
    expect(vm.alertCount).toBe(4);
    expect(vm.activeCount).toBe(200);
    expect(vm.displayToday).toBe('2026-11-17');
    expect(vm.displayPerfPeriod).toBe('2026-Q4');
  });
  it('无 SALARY_VIEW（vo.canSalary=false）：成本卡 ****，null 比率落「—」', async () => {
    vi.mocked(hrDashboard).mockResolvedValue({
      ...VO,
      canSalary: false,
      cards: VO.cards.map(c => (c.key === 'laborCost' ? { ...c, value: null, text: '****' } : c)),
      anomalyRate: null
    });
    setAuth(true, null);
    setDemoMode(false);
    const wrapper = mountPage(Dashboard);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.canSalary).toBe(false);
    expect(vm.cardText(vm.cards[2])).toBe('****');
    expect(vm.anomalyRate).toBeNull();
  });
});

describe('B4-T2 报表后台态消费服务端聚合 + CSV 导出', () => {
  const REPORT_VO = {
    key: 'roster',
    label: '花名册',
    month: '',
    months: [],
    columns: [
      { key: 'name', title: '姓名', salary: false },
      { key: 'salary', title: '薪资', salary: true }
    ],
    rows: [{ id: '1', name: '张三', salary: '****' }],
    deptScoped: false
  };
  it('预览消费 ReportVo.rows（服务端已掩码，不二次掩码）；导出走 hrReportExport + Blob 落盘', async () => {
    vi.mocked(hrReport).mockResolvedValue(REPORT_VO);
    setAuth(true, null);
    setDemoMode(false);
    const wrapper = mountPage(Report);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(hrReport).toHaveBeenCalledWith('roster', undefined);
    expect(vm.useBackend).toBe(true);
    expect(vm.reportRows).toEqual(REPORT_VO.rows); // 服务端掩码原样消费
    expect(vm.reportColumns).toEqual(REPORT_VO.columns);
    await vm.onExport();
    await flushPromises();
    expect(hrReportExport).toHaveBeenCalledWith('roster', undefined, expect.arrayContaining(['name']));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    expect(toasts.value.some(t => t.type === 'success' && t.text.includes('已导出'))).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'hrReport')).toBe(false); // 留痕服务端承载，不写本地幻影台账
  });
  it('导出失败：零本地留痕可重试（服务端导出失败即零留痕）', async () => {
    vi.mocked(hrReport).mockResolvedValue(REPORT_VO);
    vi.mocked(hrReportExport).mockRejectedValueOnce(new Error('backend down'));
    setAuth(true, null);
    setDemoMode(false);
    const wrapper = mountPage(Report);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    await vm.onExport();
    await flushPromises();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '导出失败，请重试')).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'hrReport')).toBe(false);
  });
});
