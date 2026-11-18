// tests/unit/views/hr/perf-confirm.spec.ts
// 20261116-chenweihua：绩效结果联动页面级契约（P3 Task 9，FR-PER-05）：校准页确认动作消费
// talent-effects.confirmPerf——系数投影列/成功提示含系数/档案时间线（entity=employee）；
// 连续优秀调薪建议提示（SALARY_VIEW 明文，无授权掩码 R49 展示侧）；处分记录 warning 提示；
// 幂等/状态门零联动；R31 越权直调零写入零联动；后台态 syncFailed 不本地双写不联动（联动属后台
// 应用层事务，offer 先例）+R44 in-flight。harness 沿用 perf-task.spec.ts 先例（N* 真组件注册/
// ResizeObserver stub/useAuth mock/teleport 走 document.body/真 Transition）。
// SALARY_VIEW 独立开关：vi.mock perms 模块仅拦截 SALARY_VIEW 码（其余透传真 hrCan），
// 演示角色无「持 CALIBRATE 但无 SALARY_VIEW」组合，精确授权掩码分支以此模拟（R49 展示侧口径）。
// 20261117-chenweihua：P3-T9 审查回归（P3-R2）——I2 旧周期确认投影不回退+系数列按行自身 grade
// 经导出映射求值；C1 P0 消费点 transfer.vue before.salary 预填排除建议行（transfer.spec harness 先例，
// 补注册 NCard/NTable/NDrawer 系/NDatePicker/NTimeline 系真组件）。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NTable,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrConfirmPerf } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import * as permsModule from '@/views/hr/core/perms';
import Calibration from '@/views/hr/performance/calibration.vue';
import Transfer from '@/views/hr/core/transfer.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { confirmPerf } from '@/views/hr/demo/talent-effects';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
// SALARY_VIEW 独立开关（mock 工厂内 ref，响应式可被页面 canSalary computed 追踪）。
const setSalaryAllow = (permsModule as any).setSalaryAllow as (v: boolean) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：绩效确认专用端点替身（calibration/source 传递依赖一并替身）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrDocAction: vi.fn().mockResolvedValue(undefined),
  hrAttAction: vi.fn().mockResolvedValue(undefined),
  hrRecalcDaily: vi.fn().mockResolvedValue(null),
  hrRefreshMonthly: vi.fn().mockResolvedValue(undefined),
  hrLockMonthly: vi.fn().mockResolvedValue(undefined),
  hrCalibrate: vi.fn().mockResolvedValue({ message: '校准完成', adjusted: 1, over: false, distribution: [] }),
  hrConfirmPerf: vi
    .fn()
    .mockResolvedValue({ message: '已确认', coefficient: '1.1', suggestion: null, punishmentTip: null })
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
  useAuthStore: () => ({ userInfo: { user: { userId: '' } } })
}));
vi.mock('@/views/hr/core/perms', async () => {
  const { ref } = await import('vue');
  const actual = await vi.importActual<typeof import('@/views/hr/core/perms')>('@/views/hr/core/perms');
  const salaryAllow = ref(true);
  return {
    ...actual,
    hrCan: (code: string) => (code === actual.HR_PERMS.SALARY_VIEW ? salaryAllow.value : actual.hrCan(code)),
    setSalaryAllow: (v: boolean) => {
      salaryAllow.value = v;
    }
  };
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
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NTable,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
  setSalaryAllow(true);
  routerMock.push.mockClear();
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  setSalaryAllow(true);
  routerMock.push.mockClear();
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PerfConfirmHost', render: () => h(page) }), {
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
function taskOf(id: string) {
  return hdb.perfTasks.find(t => t.id === id)!;
}
function perfOf(userId: string) {
  return hdb.employees.find(e => e.id === userId)! as Record<string, unknown>;
}
// 上一确认周期靶（固定早于任何运行日种子周期）：连续优秀按同方案最近确认周期序。
function pushPrior(userId: string, grade: string) {
  hdb.perfTasks.push({ ...taskOf('PT25'), id: 'PT901', userId, period: '2000-Q1', grade, status: 'confirmed' });
}

describe('绩效结果联动（P3 Task 9，FR-PER-05）', () => {
  it('确认联动：calibrated→confirmed 系数投影列+成功提示含系数+档案时间线 employee 留痕', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    await vm.confirmResult(taskOf('PT13')); // U13/S
    expect(taskOf('PT13').status).toBe('confirmed');
    expect(perfOf('U13').perfGrade).toBe('S');
    expect(perfOf('U13').perfCoefficient).toBe(1.2);
    await nextTick();
    const row = vm.calibRows.find((r: any) => r.id === 'PT13');
    expect(row.coefficientText).toBe('1.2');
    expect(toasts.value.some(t => t.type === 'success' && t.text.includes('1.2'))).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'employee' && l.entityId === 'U13' && l.field === '绩效确认')).toBe(
      true
    );
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask' && l.entityId === 'PT13' && l.field === '结果确认')).toBe(
      true
    );
    // 未确认任务系数列占位不塌陷
    expect(vm.calibRows.find((r: any) => r.id === 'PT1').coefficientText).toBe('—');
  });
  it('连续优秀调薪建议：hrAdmin 明文金额提示+salaryHistory 建议投影；无 SALARY_VIEW 掩码（R49 展示侧）', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    pushPrior('U25', 'S'); // PT25 本周期 A + 上一确认周期 S → 连续优秀
    await vm.confirmResult(taskOf('PT25'));
    expect(toasts.value.some(t => t.type === 'info' && t.text.includes('11000→12100'))).toBe(true);
    const sh = hdb.salaryHistory.find(s => s.sourceDoc === '绩效建议')!;
    expect(sh.userId).toBe('U25');
    expect(sh.salary).toBe(12100);
    // 留痕写入侧掩码与授权无关
    const log = hdb.changeLogs.find(l => l.entity === 'employee' && l.entityId === 'U25' && l.field === '调薪建议')!;
    expect(log.after).not.toContain('12100');
    // 无 SALARY_VIEW：提示金额掩码，不泄露量级（建议投影本身仍落库）
    await reloadHrData();
    toasts.value = [];
    setSalaryAllow(false);
    pushPrior('U25', 'S');
    await vm.confirmResult(taskOf('PT25'));
    expect(toasts.value.some(t => t.type === 'info' && t.text.includes('****→****'))).toBe(true);
    expect(toasts.value.some(t => t.type === 'info' && t.text.includes('12100'))).toBe(false);
  });
  it('处分提示：确认有生效处分员工（U8）→ warning 提示含处分口径', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    taskOf('PT8').status = 'calibrated'; // U8 种子 managerDone/A，RP2 警告处分生效
    await vm.confirmResult(taskOf('PT8'));
    expect(taskOf('PT8').status).toBe('confirmed');
    expect(toasts.value.some(t => t.type === 'warning' && t.text.includes('处分'))).toBe(true);
  });
  it('幂等/状态门：页面重复确认 confirmed 拒且零联动；直调 confirmPerf 复用零写入', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    await vm.confirmResult(taskOf('PT13'));
    const logs = hdb.changeLogs.length;
    await vm.confirmResult(taskOf('PT13')); // confirmed → 页面状态门拒
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('仅待确认任务可确认'))).toBe(true);
    expect(hdb.changeLogs.length).toBe(logs);
    const r = confirmPerf('PT13'); // 直调幂等复用
    expect(r.ok).toBe(true);
    expect(r.msg).toContain('复用');
    expect(hdb.changeLogs.length).toBe(logs);
    expect(hdb.salaryHistory.some(s => s.sourceDoc === '绩效建议')).toBe(false);
  });
  it('越权（R31）：employee/deptManager 直调确认零写入零联动；后台无 CALIBRATE 精确授权零请求', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    pushPrior('U25', 'S');
    setDemoRole('employee');
    await nextTick();
    await vm.confirmResult(taskOf('PT13'));
    await vm.confirmResult(taskOf('PT25'));
    expect(taskOf('PT13').status).toBe('calibrated');
    expect(taskOf('PT25').status).toBe('calibrated');
    setDemoRole('deptManager'); // 持 PERF_EDIT 亦无校准/确认权
    await nextTick();
    await vm.confirmResult(taskOf('PT13'));
    expect(taskOf('PT13').status).toBe('calibrated');
    expect(perfOf('U13').perfGrade).toBeUndefined();
    expect(hdb.salaryHistory.some(s => s.sourceDoc === '绩效建议')).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'employee' && l.field === '绩效确认')).toBe(false);
    expect(document.body.textContent).toContain('无绩效校准权限');
    // 后台态精确授权：持 PERF_VIEW+PERF_EDIT 无 CALIBRATE，直调确认被拒零请求
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PERF_VIEW, HR_PERMS.PERF_EDIT]));
    await nextTick();
    await vm.confirmResult(taskOf('PT13'));
    expect(hrUpdate).not.toHaveBeenCalled();
  });
  it('后台态确认失败链：confirm 端点失败不本地双写不联动，重试成功联动属后台应用层；R44 并发守卫（B4-T2）', async () => {
    const wrapper = await mountLoaded(Calibration);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      perfTask: hdb.perfTasks.map(t => ({ ...t })),
      employee: hdb.employees.map(e => ({ ...e })),
      salaryHistory: hdb.salaryHistory.map(s => ({ ...s }))
    };
    let failOnce = true;
    vi.mocked(hrConfirmPerf).mockImplementation(async (taskId: string) => {
      if (failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const row = backendRows.perfTask.find(t => t.id === taskId);
      if (row) row.status = 'confirmed';
      return { message: '已确认', coefficient: '1.1', suggestion: null, punishmentTip: null };
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    await vm.confirmResult(taskOf('PT13'));
    await flushPromises();
    expect(hrConfirmPerf).toHaveBeenCalledTimes(1);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(taskOf('PT13').status).toBe('calibrated'); // 失败不本地双写（后端 msg 由全局请求层冒出）
    expect(perfOf('U13').perfGrade).toBeUndefined(); // 失败不联动
    // R44：in-flight 窗口内并发进入被拒；首击经 confirm 端点+回填成功
    const p1 = vm.confirmResult(taskOf('PT13'));
    const p2 = vm.confirmResult(taskOf('PT13'));
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(toasts.value.some(t => t.text === '校准写入进行中')).toBe(true);
    expect(taskOf('PT13').status).toBe('confirmed');
    // 后台态联动属后台应用层事务：不本地留痕/不本地建议投影（offer 先例）
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask')).toBe(false);
    expect(hdb.changeLogs.some(l => l.field === '绩效确认')).toBe(false);
    expect(hdb.salaryHistory.some(s => s.sourceDoc === '绩效建议')).toBe(false);
    vi.mocked(hrConfirmPerf)
      .mockReset()
      .mockResolvedValue({ message: '已确认', coefficient: '1.1', suggestion: null, punishmentTip: null });
  });
  it('I2 旧周期确认：投影不回退（周期单调守卫），系数列按行自身 grade 求值不串读新周期投影', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    await vm.confirmResult(taskOf('PT25')); // 当前周期 A → 投影 1.1
    hdb.perfTasks.push({ ...taskOf('PT25'), id: 'PT903', period: '2000-Q2', grade: 'C', status: 'calibrated' });
    await vm.confirmResult(taskOf('PT903'));
    expect(taskOf('PT903').status).toBe('confirmed');
    // 员工投影保持最新确认周期，不被旧周期 C/0.9 回退
    expect(perfOf('U25').perfGrade).toBe('A');
    expect(perfOf('U25').perfCoefficient).toBe(1.1);
    expect(perfOf('U25').perfPeriod).not.toBe('2000-Q2');
    await nextTick();
    // 当前周期行系数仍 1.1（按行自身 grade 经导出映射求值，非读员工投影）
    expect(vm.calibRows.find((r: any) => r.id === 'PT25').coefficientText).toBe('1.1');
    // 切到旧周期：行按自身 grade C → 0.9，不串读员工最新投影 1.1
    vm.periodFilter = '2000-Q2';
    await nextTick();
    expect(vm.calibRows.find((r: any) => r.id === 'PT903').coefficientText).toBe('0.9');
  });
  it('C1 P0 消费点：确认生成建议后新建异动单，before.salary 预填仍取定薪真源（11000 非 12100）', async () => {
    await reloadHrData();
    pushPrior('U25', 'S');
    const r = confirmPerf('PT25'); // 建议行 12100（effectDate=今日）晚于年度调薪真源 11000
    expect(r.suggestion!.after).toBe(12100);
    const wrapper = mountPage(Transfer);
    await flushPromises();
    await nextTick();
    await (wrapper.vm as any).onCreate();
    await flushPromises();
    await nextTick();
    const doc = hdb.transfers[hdb.transfers.length - 1];
    // HrForm 全量 emit 契约（transfer.spec 先例）：选员工触发 before 快照预填
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), userId: 'U25' });
    await nextTick();
    expect(doc.userId).toBe('U25');
    expect(doc.before.salary).toBe(11000);
    expect(doc.after.salary).toBe(11000);
  });
});
