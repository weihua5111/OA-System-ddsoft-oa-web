// tests/unit/views/hr/perf-task.spec.ts
// 20261116-chenweihua：绩效任务 + 校准页面级契约（P3 Task 8，同任务两页合测，FR-PER-03/04）：
// 任务页——按方案生成任务（人×周期三元组幂等，启用门+权重门）/指标目标实际得分 weightedScore 自动/
// OKR 引用演示投影+跳转 /okr/自评→上级评状态流转（gradeOf 定级）/本人隔离（employee 仅本人自评，
// deptManager 仅本部门上级评，生成仅限 HR 全量管理口径）；
// 校准页——distributionCheck 等级分布对照强制比例超限提示/校准定级/结果确认（审批预留）/公示范围控制；
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 失败链可重试。
// T8 审查修复：I1 缺行模型零写入（NaN 门）/ M2 上级评职责分离排除本人 / M1 周期格式门+默认周期随 plan.cycle。
// 测试侧兜底（perf-plan.spec.ts / pay-payslip.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth；auth store mock 提供后台态登录 userId；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 经验），还原真 Transition。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrCalibrate, hrConfirmPerf } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import Task from '@/views/hr/performance/task.vue';
import Calibration from '@/views/hr/performance/calibration.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
// 后台态登录 userId 替身：页面 selfUserId 在后台态以此为准（payslip 先例，服务端登录态口径的前端投影）。
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// B4-T2：绩效校准/确认专用端点替身（calibration/source/doc-actions 传递依赖一并替身）。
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
  useAuthStore: () => ({ userInfo: { user: { userId: selfMock.userId } } })
}));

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
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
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
  routerMock.push.mockClear();
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  selfMock.userId = '';
  routerMock.push.mockClear();
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PerfTaskHost', render: () => h(page) }), {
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
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}
function taskOf(id: string) {
  return hdb.perfTasks.find(t => t.id === id)!;
}
// 种子周期口径与页面 defaultPeriod 一致：本地时钟当前季度（seed-talent PERIOD 同公式）。
function seedPeriod(): string {
  const now = localTimestamp();
  return `${now.slice(0, 4)}-Q${Math.floor((Number(now.slice(5, 7)) - 1) / 3) + 1}`;
}
function activeCount(): number {
  return hdb.employees.filter(e => e.empStatus === 'regular' || e.empStatus === 'probation').length;
}

describe('绩效任务（P3 Task 8，FR-PER-03）', () => {
  it('演示态装载 40 条种子任务：加权得分 weightedScore 自动/等级/状态/OKR 投影列', async () => {
    const wrapper = await mountLoaded(Task);
    expect(hdb.perfTasks).toHaveLength(40);
    const vm = wrapper.vm as any;
    expect(vm.taskRows).toHaveLength(40);
    const pt1 = vm.taskRows.find((r: any) => r.id === 'PT1');
    expect(pt1.userName).toBe(hdb.employees.find(e => e.id === 'U1')!.name);
    expect(pt1.weighted).toBe(92); // 种子校准组各项同分 92，加权和=92
    expect(pt1.grade).toBe('S');
    expect(pt1.statusText).toBe('待校准'); // managerDone
    expect(pt1.okrText).toMatch(/^\d+%$/); // PT1 okrRef 非空 → 演示投影百分比
    const pt2 = vm.taskRows.find((r: any) => r.id === 'PT2');
    expect(pt2.okrText).toBe('—'); // i=1 无 okrRef
    expect(wrapper.text()).toContain('待自评'); // 种子含 pending
  });
  it('按方案生成任务：人×周期幂等（跳过已有 40 生成 135），再跑零生成；新任务 pending+方案权重快照+okrRef', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    const period = seedPeriod();
    vm.openGenerate();
    expect(vm.generating).toBeTruthy();
    expect(vm.generating.period).toBe(period);
    vm.generating.planId = 'PP1';
    await vm.saveGenerate();
    await flushPromises();
    expect(hdb.perfTasks).toHaveLength(activeCount()); // 175
    expect(toasts.value.some(t => t.type === 'success' && t.text.includes('135'))).toBe(true);
    const added = hdb.perfTasks.find(t => t.userId === 'U41' && t.period === period)!;
    expect(added.status).toBe('pending');
    expect(added.planId).toBe('PP1');
    expect(added.selfScore).toBe(0);
    expect(added.managerScore).toBe(0);
    expect(added.grade).toBe('');
    expect(added.items.map(x => x.weight)).toEqual([40, 30, 20, 10]);
    expect(added.items.every(x => x.target === 100 && x.actual === 0 && x.score === 0)).toBe(true);
    expect(added.okrRef).toBe(`OKR-U41-${period}`);
    expect(hdb.changeLogs.filter(l => l.entity === 'perfTask' && l.field === '新增')).toHaveLength(135);
    expect(vm.generating).toBeNull();
    // 幂等：同方案同周期再跑，零生成零留痕
    const logsBefore = hdb.changeLogs.length;
    vm.openGenerate();
    vm.generating.planId = 'PP1';
    await vm.saveGenerate();
    await flushPromises();
    expect(hdb.perfTasks).toHaveLength(activeCount());
    expect(hdb.changeLogs.length).toBe(logsBefore);
    expect(toasts.value.some(t => t.text.includes('幂等'))).toBe(true);
  });
  it('生成门：草稿方案拒绝/权重合计≠100 拒绝（R32 数据门先于写）/周期必填；employee 与 deptManager 不可生成', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    vm.openGenerate();
    vm.generating.planId = 'PP2'; // draft
    await vm.saveGenerate();
    expect(document.body.textContent).toContain('仅启用中方案可生成任务');
    expect(hdb.perfTasks).toHaveLength(40);
    // 权重门：临时破坏 PP1 权重合计（70），生成被拒后复原
    const pp1 = hdb.perfPlans.find(p => p.id === 'PP1')!;
    const w0 = pp1.items[0].weight;
    pp1.items[0].weight = 10;
    vm.generating.planId = 'PP1';
    vm.generating.period = '2027-Q1';
    await vm.saveGenerate();
    expect(document.body.textContent).toContain('权重合计');
    expect(hdb.perfTasks.some(t => t.period === '2027-Q1')).toBe(false);
    pp1.items[0].weight = w0;
    vm.generating.period = '';
    await vm.saveGenerate();
    expect(document.body.textContent).toContain('考核周期必填');
    expect(hdb.perfTasks).toHaveLength(40);
    // deptManager 持 PERF_EDIT 但生成仅限 HR 全量管理口径（perms.ts：EDIT 限本部门上级评）
    setDemoRole('deptManager');
    await nextTick();
    vm.openGenerate();
    expect(vm.generating).toBeNull();
    vm.generating = { planId: 'PP1', period: '2027-Q1' };
    await vm.saveGenerate();
    expect(hdb.perfTasks).toHaveLength(40);
    expect(document.body.textContent).toContain('无任务生成权限');
  });
  it('自评登记：指标得分编辑+weightedScore 预览，selfScore 落库 pending→selfDone+留痕；数据门拒非法分', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    const pt11 = taskOf('PT11'); // i=10 pending
    expect(pt11.status).toBe('pending');
    vm.openSelf(pt11);
    await nextTick();
    expect(vm.scoring.mode).toBe('self');
    expect(vm.scoring.items).toHaveLength(4);
    vm.scoring.items.forEach((item: any) => {
      item.score = 80;
      item.actual = 80;
    });
    vm.scoring.selfScore = 85;
    await nextTick();
    expect(document.body.textContent).toContain('加权得分 80');
    await clickBodyButton('保存评分');
    expect(pt11.selfScore).toBe(85);
    expect(pt11.status).toBe('selfDone');
    expect(pt11.items.every(x => x.score === 80 && x.actual === 80)).toBe(true);
    expect(pt11.items.map(x => x.weight)).toEqual([40, 30, 20, 10]); // 权重以方案快照为真源不可漂移
    const log = hdb.changeLogs.find(l => l.entity === 'perfTask' && l.entityId === 'PT11' && l.field === '自评')!;
    expect(log.after).toContain('85');
    expect(vm.scoring).toBeNull();
    // 数据门：selfScore 越界/NaN、指标得分越界、目标值 NaN 均拒且零写入
    const pt15 = taskOf('PT15'); // i=14 pending
    vm.openSelf(pt15);
    await nextTick();
    vm.scoring.selfScore = 101;
    await vm.saveScore();
    expect(document.body.textContent).toContain('自评分须为 0~100');
    vm.scoring.selfScore = Number.NaN;
    await vm.saveScore();
    expect(document.body.textContent).toContain('自评分须为 0~100');
    vm.scoring.selfScore = 80;
    vm.scoring.items[0].score = -1;
    await vm.saveScore();
    expect(document.body.textContent).toContain('得分须为 0~100');
    vm.scoring.items[0].score = 80;
    vm.scoring.items[0].target = Number.NaN;
    await vm.saveScore();
    expect(document.body.textContent).toContain('非负有效数字');
    vm.scoring.items[0].target = 100; // 复位避免非法值进入渲染（perf-plan 先例）
    expect(pt15.status).toBe('pending');
    expect(pt15.selfScore).toBe(0);
  });
  it('上级评登记：managerScore 落库 selfDone→managerDone，gradeOf 定级（85→A，90→S 含等号）；状态门拒逆序', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    // 先自评 PT11/PT19 造 selfDone 靶
    for (const id of ['PT11', 'PT19']) {
      vm.openSelf(taskOf(id));
      await nextTick();
      vm.scoring.selfScore = 80;
      await vm.saveScore();
    }
    vm.openManager(taskOf('PT11'));
    await nextTick();
    expect(vm.scoring.mode).toBe('manager');
    vm.scoring.managerScore = 85;
    await nextTick();
    expect(document.body.textContent).toContain('等级预览 A');
    await clickBodyButton('保存评分');
    const pt11 = taskOf('PT11');
    expect(pt11.managerScore).toBe(85);
    expect(pt11.grade).toBe('A');
    expect(pt11.status).toBe('managerDone');
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask' && l.entityId === 'PT11' && l.field === '上级评')).toBe(
      true
    );
    // 阈值含等号归高档：90 → S
    vm.openManager(taskOf('PT19'));
    await nextTick();
    vm.scoring.managerScore = 90;
    await vm.saveScore();
    expect(taskOf('PT19').grade).toBe('S');
    // 状态门：pending 不可上级评；selfDone 不可再自评；managerDone 不可再上级评
    vm.openManager(taskOf('PT15'));
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(document.body.textContent).toContain('仅待上级评任务可上级评');
    vm.openSelf(taskOf('PT11'));
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(document.body.textContent).toContain('仅待自评任务可自评');
    vm.openManager(taskOf('PT11'));
    await nextTick();
    expect(vm.scoring).toBeNull();
  });
  it('OKR 引用：演示投影确定性（同引用同值，0~100）；详情展示完成度+跳转 /okr；无引用不展示跳转', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    const ref = taskOf('PT1').okrRef;
    expect(ref).toBeTruthy();
    const p1 = vm.okrProgressOf(ref);
    expect(p1).toBe(vm.okrProgressOf(ref));
    expect(p1).toBeGreaterThanOrEqual(0);
    expect(p1).toBeLessThanOrEqual(100);
    expect(vm.okrProgressOf('')).toBe(0);
    vm.openDetail(taskOf('PT1'));
    await nextTick();
    expect(vm.detailId).toBe('PT1');
    expect(document.body.textContent).toContain('OKR 完成度');
    expect(document.body.textContent).toContain(ref);
    expect(document.body.textContent).toContain(`${p1}%`);
    await clickBodyButton('跳转 OKR');
    expect(routerMock.push).toHaveBeenCalledWith('/okr');
    // 无 okrRef 的任务：详情无跳转入口
    vm.openDetail(taskOf('PT2'));
    await nextTick();
    expect(Array.from(document.querySelectorAll('button')).some(b => b.textContent?.trim() === '跳转 OKR')).toBe(false);
  });
  it('越权与本人隔离（R31/R29）：无 PERF_VIEW 空态；employee 仅本人可见+仅本人自评；deptManager 仅本部门上级评+跨部门拒', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set());
    const wrapper = mountPage(Task);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无绩效查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    // 后台段空响应已清空 hdb，切回演示态须重新播种（setDemoMode 只切开关不装载）
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
    const vm = wrapper.vm as any;
    // hrAdmin 生成新周期任务，为 employee/deptManager 造 pending/selfDone 靶
    vm.openGenerate();
    vm.generating.planId = 'PP1';
    vm.generating.period = '2027-Q1';
    await vm.saveGenerate();
    await flushPromises();
    const newTaskOf = (userId: string) => hdb.perfTasks.find(t => t.userId === userId && t.period === '2027-Q1')!;
    // hrAdmin 代自评 U13（D1）与 U2（D2）的新任务 → selfDone
    for (const uid of ['U13', 'U2']) {
      vm.openSelf(newTaskOf(uid));
      await nextTick();
      vm.scoring.selfScore = 80;
      await vm.saveScore();
    }
    // employee：仅本人（U1）任务可见；他人任务不可自评/上级评；生成被拒
    setDemoRole('employee');
    await nextTick();
    expect(vm.taskRows.length).toBe(2); // PT1 + 2027-Q1 本人任务
    expect(vm.taskRows.every((r: any) => r.userId === 'U1')).toBe(true);
    vm.openGenerate();
    expect(vm.generating).toBeNull();
    vm.openManager(newTaskOf('U13'));
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(document.body.textContent).toContain('无绩效编辑权限');
    vm.openSelf(newTaskOf('U13'));
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(document.body.textContent).toContain('无自评权限');
    // 残留模型直调写入口：他人任务零写入
    vm.scoring = { id: newTaskOf('U13').id, mode: 'self', items: [], selfScore: 90, managerScore: 0 };
    await vm.saveScore();
    expect(newTaskOf('U13').status).toBe('selfDone');
    expect(newTaskOf('U13').selfScore).toBe(80);
    // employee 本人自评放行（PERF_VIEW+userId 本人，payslip 先例口径）
    const myTask = newTaskOf('U1');
    vm.openSelf(myTask);
    await nextTick();
    expect(vm.scoring).toBeTruthy();
    vm.scoring.selfScore = 88;
    await vm.saveScore();
    expect(myTask.status).toBe('selfDone');
    expect(myTask.selfScore).toBe(88);
    vm.openManager(myTask); // 本人也不可上级评（无 PERF_EDIT）
    expect(vm.scoring).toBeNull();
    // deptManager：仅本部门（D1）任务可见；本部门上级评放行；跨部门（D2）拒；生成拒
    setDemoRole('deptManager');
    await nextTick();
    const d1Ids = new Set(hdb.employees.filter(e => e.deptId === 'D1').map(e => e.id));
    expect(vm.taskRows.length).toBeGreaterThan(0);
    expect(vm.taskRows.every((r: any) => d1Ids.has(r.userId))).toBe(true);
    vm.openGenerate();
    expect(vm.generating).toBeNull();
    vm.openManager(newTaskOf('U2'));
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(document.body.textContent).toContain('仅限本部门上级评');
    expect(newTaskOf('U2').status).toBe('selfDone');
    vm.openManager(newTaskOf('U13'));
    await nextTick();
    expect(vm.scoring).toBeTruthy();
    vm.scoring.managerScore = 88;
    await vm.saveScore();
    expect(newTaskOf('U13').status).toBe('managerDone');
    expect(newTaskOf('U13').grade).toBe('A');
    // R29：hrAdmin 打开评分/生成弹窗后降权 → 弹窗关闭（employee 对他人任务无评分权）
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openSelf(taskOf('PT15'));
    vm.openGenerate();
    await nextTick();
    expect(vm.scoring).toBeTruthy();
    expect(vm.generating).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(vm.generating).toBeNull();
  });
  it('后台态评分失败链：syncFailed 不本地双写，重试成功；in-flight 守卫拒绝并发（R44）', async () => {
    const wrapper = await mountLoaded(Task);
    setDemoMode(false);
    setAuth(true, null);
    selfMock.userId = 'U1';
    const backendRows: Record<string, any[]> = { perfTask: hdb.perfTasks.map(t => ({ ...t })) };
    let failOnce = true;
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'perfTask' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openSelf(taskOf('PT11'));
    await nextTick();
    vm.scoring.selfScore = 80;
    await vm.saveScore();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(vm.scoring).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(taskOf('PT11').status).toBe('pending'); // 失败不本地双写
    // R44：第一跑 in-flight 窗口内并发进入被拒
    const p1 = vm.saveScore();
    const p2 = vm.saveScore();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(2);
    expect(toasts.value.some(t => t.text === '评分写入进行中')).toBe(true);
    expect(taskOf('PT11').status).toBe('selfDone');
    expect(taskOf('PT11').selfScore).toBe(80);
    expect(vm.scoring).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask')).toBe(false); // 后台态不本地留痕
  });
  it('后台态生成失败链：首笔失败即中止不本地双写；重试按三元组幂等跳过已同步，无重复任务', async () => {
    const wrapper = await mountLoaded(Task);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { perfTask: hdb.perfTasks.map(t => ({ ...t })) };
    let calls = 0;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      calls += 1;
      if (res === 'perfTask' && calls === 2) throw new Error('backend down');
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openGenerate();
    vm.generating.planId = 'PP1';
    vm.generating.period = '2027-Q1';
    await vm.saveGenerate();
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(2); // 第一笔成功第二笔失败即中止
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(vm.generating).toBeTruthy(); // 保留弹窗可重试
    expect(hdb.perfTasks.filter(t => t.period === '2027-Q1')).toHaveLength(1);
    await vm.saveGenerate();
    await flushPromises();
    const fresh = hdb.perfTasks.filter(t => t.period === '2027-Q1');
    expect(fresh).toHaveLength(activeCount());
    const keys = new Set(fresh.map(t => `${t.planId}|${t.userId}|${t.period}`));
    expect(keys.size).toBe(fresh.length); // 三元组唯一，无重复
    expect(vm.generating).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask')).toBe(false);
  });
  it('缺行模型零写入（I1 审查）：本人任务评分模型缺指标行 → 数据门拒，NaN 不落库；补齐放行', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    vm.openGenerate();
    vm.generating.planId = 'PP1';
    vm.generating.period = '2027-Q1';
    await vm.saveGenerate();
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const mine = hdb.perfTasks.find(t => t.userId === 'U1' && t.period === '2027-Q1')!;
    vm.openSelf(mine);
    await nextTick();
    expect(vm.scoring).toBeTruthy();
    const fullItems = vm.scoring.items.map((x: any) => ({ ...x }));
    // 全缺行：数据门若只校验模型存在行会放行，按真源构造后的 NaN 必须被拦（零写入）
    vm.scoring = { ...vm.scoring, items: [], selfScore: 90 };
    await vm.saveScore();
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('目标/实际值须为非负有效数字'))).toBe(true);
    expect(mine.status).toBe('pending');
    expect(mine.selfScore).toBe(0);
    // 部分缺行（缺末行）同样拒，真源各项保持有限数字
    vm.scoring = { ...vm.scoring, items: fullItems.slice(0, -1), selfScore: 90 };
    await vm.saveScore();
    expect(mine.status).toBe('pending');
    expect(mine.selfScore).toBe(0);
    expect(
      mine.items.every(x => Number.isFinite(x.target) && Number.isFinite(x.actual) && Number.isFinite(x.score))
    ).toBe(true);
    // 补齐后放行（对照）
    vm.scoring = { ...vm.scoring, items: fullItems, selfScore: 90 };
    await vm.saveScore();
    expect(mine.status).toBe('selfDone');
    expect(mine.selfScore).toBe(90);
  });
  it('上级评职责分离（M2 审查）：deptManager 同部门也不可上级评本人任务；残留模型直调零写入；他人放行', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    vm.openGenerate();
    vm.generating.planId = 'PP1';
    vm.generating.period = '2027-Q1';
    await vm.saveGenerate();
    await flushPromises();
    const taskOfUser = (uid: string) => hdb.perfTasks.find(t => t.userId === uid && t.period === '2027-Q1')!;
    // hrAdmin 代自评 U1/U13 造 selfDone 靶
    for (const uid of ['U1', 'U13']) {
      vm.openSelf(taskOfUser(uid));
      await nextTick();
      vm.scoring.selfScore = 80;
      await vm.saveScore();
    }
    setDemoRole('deptManager'); // 演示映射 U1/D1：本人任务恰在本部门
    await nextTick();
    const mine = taskOfUser('U1');
    vm.openManager(mine);
    await nextTick();
    expect(vm.scoring).toBeNull();
    expect(document.body.textContent).toContain('仅限本部门上级评');
    // 残留模型直调写入口：本人任务零写入
    vm.scoring = {
      id: mine.id,
      mode: 'manager',
      items: mine.items.map(x => ({ ...x })),
      selfScore: 80,
      managerScore: 95
    };
    await vm.saveScore();
    expect(mine.status).toBe('selfDone');
    expect(mine.managerScore).toBe(0);
    expect(mine.grade).toBe('');
    // 对照：本部门他人（U13）上级评仍放行
    vm.openManager(taskOfUser('U13'));
    await nextTick();
    expect(vm.scoring).toBeTruthy();
    vm.scoring.managerScore = 88;
    await vm.saveScore();
    expect(taskOfUser('U13').status).toBe('managerDone');
  });
  it('周期格式门（M1 审查）：格式随 plan.cycle 校验非法零写入；默认周期随 cycle（pickPlan）+提示联动', async () => {
    const wrapper = await mountLoaded(Task);
    const vm = wrapper.vm as any;
    const pp1 = hdb.perfPlans.find(p => p.id === 'PP1')!;
    const now = localTimestamp();
    const errToast = (text: string) => toasts.value.some(t => t.type === 'error' && t.text === text);
    vm.openGenerate();
    await nextTick();
    expect(document.querySelector('input[placeholder="格式 YYYY-Qn"]')).toBeTruthy();
    vm.generating.planId = 'PP1';
    // quarter：月格式/越界季/无连字符/自由文本均拒，零写入
    for (const bad of ['2026-11', '2027-Q5', '2027Q1', 'abc']) {
      vm.generating.period = bad;
      await vm.saveGenerate();
      expect(errToast('考核周期格式须为 YYYY-Qn')).toBe(true);
      expect(hdb.perfTasks.some(t => t.period === bad)).toBe(false);
    }
    expect(hdb.perfTasks).toHaveLength(40);
    // 默认周期随 cycle：选方案即重置（生成弹窗 pickPlan 事件 → 父页面）
    vm.pickPlan('PP1');
    expect(vm.generating.period).toBe(seedPeriod());
    pp1.cycle = 'month';
    vm.pickPlan('PP1');
    await nextTick();
    expect(vm.generating.period).toBe(now.slice(0, 7));
    expect(document.querySelector('input[placeholder="格式 YYYY-MM"]')).toBeTruthy();
    vm.generating.period = '2027-Q1';
    await vm.saveGenerate();
    expect(errToast('考核周期格式须为 YYYY-MM')).toBe(true);
    pp1.cycle = 'halfYear';
    vm.pickPlan('PP1');
    expect(vm.generating.period).toBe(`${now.slice(0, 4)}-H${Number(now.slice(5, 7)) <= 6 ? 1 : 2}`);
    vm.generating.period = '2027-01';
    await vm.saveGenerate();
    expect(errToast('考核周期格式须为 YYYY-Hn')).toBe(true);
    pp1.cycle = 'year';
    vm.pickPlan('PP1');
    expect(vm.generating.period).toBe(now.slice(0, 4));
    vm.generating.period = '2027-H1';
    await vm.saveGenerate();
    expect(errToast('考核周期格式须为 YYYY')).toBe(true);
    expect(hdb.perfTasks).toHaveLength(40);
    // year 合法格式放行（'2027' 周期无种子任务 → 全量在职生成）
    vm.generating.period = '2027';
    await vm.saveGenerate();
    await flushPromises();
    expect(hdb.perfTasks.filter(t => t.period === '2027')).toHaveLength(activeCount());
    pp1.cycle = 'quarter'; // 复原种子口径
  });
});

describe('绩效校准（P3 Task 8，FR-PER-04）', () => {
  it('部门校准视图：distributionCheck 对照强制比例（全量 S9/上限4 超限；D1 视图 S2/上限0.4），未评级占基数', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    expect(vm.planFilter).toBe('PP1');
    expect(vm.periodFilter).toBe(seedPeriod());
    expect(vm.calibRows).toHaveLength(40);
    const s = vm.distRows.find((r: any) => r.grade === 'S');
    expect(s.actual).toBe(9);
    expect(s.expected).toBe(4); // 40×10%
    expect(s.over).toBe(true);
    expect(vm.overGrades.map((r: any) => r.grade)).toContain('S');
    expect(document.body.textContent).toContain('超出强制分布比例');
    // 未评级（pending/selfDone）不计 actual 但占基数：actual 合计=已定级数 < 40
    const graded = hdb.perfTasks.filter(t => t.grade).length;
    expect(vm.distRows.reduce((sum: number, r: any) => sum + r.actual, 0)).toBe(graded);
    // 部门收窄：D1 共 4 条（S2/A2），S 上限 0.4 超限
    vm.deptFilter = 'D1';
    await nextTick();
    expect(vm.calibRows).toHaveLength(4);
    const s1 = vm.distRows.find((r: any) => r.grade === 'S');
    expect(s1.actual).toBe(2);
    expect(s1.expected).toBe(0.4);
    expect(s1.over).toBe(true);
  });
  it('校准定级：managerDone→calibrated 等级可调+留痕；结果确认 calibrated→confirmed（审批预留）；状态门拒逆序', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    vm.openCalibrate(taskOf('PT1'));
    await nextTick();
    expect(vm.calibrating).toEqual({ id: 'PT1', grade: 'S' });
    vm.calibrating.grade = 'A';
    await vm.saveCalibrate();
    expect(taskOf('PT1').status).toBe('calibrated');
    expect(taskOf('PT1').grade).toBe('A');
    const log = hdb.changeLogs.find(l => l.entity === 'perfTask' && l.entityId === 'PT1' && l.field === '校准')!;
    expect(log.before).toContain('S');
    expect(log.after).toContain('A');
    expect(vm.calibrating).toBeNull();
    // 非法等级拒绝
    vm.openCalibrate(taskOf('PT2'));
    await nextTick();
    vm.calibrating.grade = 'X';
    await vm.saveCalibrate();
    expect(document.body.textContent).toContain('校准等级无效');
    expect(taskOf('PT2').status).toBe('managerDone');
    // 状态门：非 managerDone 不可校准；非 calibrated 不可确认
    vm.openCalibrate(taskOf('PT1'));
    await nextTick();
    expect(vm.calibrating).toBeNull();
    expect(document.body.textContent).toContain('仅待校准任务可校准');
    await vm.confirmResult(taskOf('PT2'));
    expect(taskOf('PT2').status).toBe('managerDone');
    expect(document.body.textContent).toContain('仅待确认任务可确认');
    // 确认放行 + 留痕
    await vm.confirmResult(taskOf('PT1'));
    expect(taskOf('PT1').status).toBe('confirmed');
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask' && l.entityId === 'PT1' && l.field === '结果确认')).toBe(
      true
    );
  });
  it('公示范围控制：未选范围/未全确认拒绝；D1 全确认后登记「仅本部门」留痕；范围按方案×周期×部门键控', async () => {
    const wrapper = await mountLoaded(Calibration);
    const vm = wrapper.vm as any;
    vm.deptFilter = 'D1';
    await nextTick();
    expect(vm.publishScope).toBe('none');
    await vm.publishRegister();
    expect(document.body.textContent).toContain('请选择公示范围');
    vm.publishScope = 'dept';
    await vm.publishRegister();
    expect(document.body.textContent).toContain('未确认');
    expect(hdb.changeLogs.some(l => l.field === '公示范围')).toBe(false);
    // D1 四条全确认：PT1 先校准再确认，其余种子已 calibrated
    vm.openCalibrate(taskOf('PT1'));
    await nextTick();
    await vm.saveCalibrate();
    for (const id of ['PT1', 'PT13', 'PT25', 'PT37']) {
      await vm.confirmResult(taskOf(id));
    }
    await vm.publishRegister();
    expect(toasts.value.some(t => t.type === 'success' && t.text.includes('公示'))).toBe(true);
    const log = hdb.changeLogs.find(l => l.entity === 'perfPlan' && l.entityId === 'PP1' && l.field === '公示范围')!;
    expect(log.after).toContain('仅本部门');
    expect(vm.publishScope).toBe('dept');
    // 键控：换部门后回到未公示
    vm.deptFilter = 'D2';
    await nextTick();
    expect(vm.publishScope).toBe('none');
    vm.deptFilter = 'D1';
    await nextTick();
    expect(vm.publishScope).toBe('dept');
  });
  it('越权（R31/R29）：无 PERF_VIEW 空态；employee/deptManager 无校准权直调写入口零写入；授权收回关弹窗', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set());
    const wrapper = mountPage(Calibration);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无绩效查看权限');
    setDemoMode(true);
    setDemoRole('employee');
    await reloadHrData();
    await nextTick();
    expect(wrapper.text()).toContain('无绩效校准权限');
    const vm = wrapper.vm as any;
    vm.openCalibrate(taskOf('PT1'));
    expect(vm.calibrating).toBeNull();
    vm.calibrating = { id: 'PT1', grade: 'A' };
    await vm.saveCalibrate();
    await vm.confirmResult(taskOf('PT13'));
    vm.publishScope = 'all';
    await vm.publishRegister();
    expect(taskOf('PT1').status).toBe('managerDone');
    expect(taskOf('PT13').status).toBe('calibrated');
    expect(hdb.changeLogs.some(l => l.field === '公示范围')).toBe(false);
    expect(document.body.textContent).toContain('无绩效校准权限');
    // deptManager 持 PERF_EDIT 亦无校准权（CALIBRATE 仅 hrAdmin，Task 3 冻结）
    setDemoRole('deptManager');
    await nextTick();
    await vm.confirmResult(taskOf('PT13'));
    expect(taskOf('PT13').status).toBe('calibrated');
    // R29：hrAdmin 打开校准弹窗后降权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCalibrate(taskOf('PT1'));
    await nextTick();
    expect(vm.calibrating).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.calibrating).toBeNull();
    // 后台态精确授权：持 PERF_VIEW+PERF_EDIT 无 CALIBRATE，直调确认被拒零请求
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PERF_VIEW, HR_PERMS.PERF_EDIT]));
    await nextTick();
    await vm.confirmResult(taskOf('PT13'));
    expect(hrUpdate).not.toHaveBeenCalled();
  });
  it('后台态校准失败链：calibrate 端点失败不本地双写，重试成功；in-flight 守卫拒绝并发（R44，B4-T2）', async () => {
    const wrapper = await mountLoaded(Calibration);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { perfTask: hdb.perfTasks.map(t => ({ ...t })) };
    let failOnce = true;
    vi.mocked(hrCalibrate).mockImplementation(async (_planId: string, cmd: any) => {
      if (failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const adj = cmd.adjustments[0];
      const row = backendRows.perfTask.find(t => t.id === adj.taskId);
      if (row) {
        row.status = 'calibrated';
        row.grade = adj.grade;
      }
      return { message: '校准完成', adjusted: 1, over: false, distribution: [] };
    });
    vi.mocked(hrConfirmPerf).mockImplementation(async (taskId: string) => {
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
    vm.openCalibrate(taskOf('PT1'));
    await nextTick();
    vm.calibrating.grade = 'A';
    await vm.saveCalibrate();
    await flushPromises();
    expect(hrCalibrate).toHaveBeenCalledTimes(1);
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(vm.calibrating).toBeTruthy(); // 失败保留弹窗可重试（后端 msg 由全局请求层冒出）
    expect(taskOf('PT1').status).toBe('managerDone');
    await vm.saveCalibrate();
    await flushPromises();
    expect(hrCalibrate).toHaveBeenCalledTimes(2);
    expect(taskOf('PT1').status).toBe('calibrated');
    expect(taskOf('PT1').grade).toBe('A');
    expect(vm.calibrating).toBeNull();
    // R44：确认入口 in-flight 窗口内并发进入被拒（confirm 端点；PT13 种子即 calibrated）
    const p1 = vm.confirmResult(taskOf('PT13'));
    const p2 = vm.confirmResult(taskOf('PT13'));
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(toasts.value.some(t => t.text === '校准写入进行中')).toBe(true);
    expect(taskOf('PT13').status).toBe('confirmed');
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask')).toBe(false);
    vi.mocked(hrCalibrate)
      .mockReset()
      .mockResolvedValue({ message: '校准完成', adjusted: 1, over: false, distribution: [] });
    vi.mocked(hrConfirmPerf)
      .mockReset()
      .mockResolvedValue({ message: '已确认', coefficient: '1.1', suggestion: null, punishmentTip: null });
  });
});
