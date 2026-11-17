// tests/unit/views/hr/por-self2.spec.ts
// 20261117-chenweihua：自助门户后 3 页页面级契约（P4 Task 4，FR-POR-01 / TC-SEC-01）：
// 我的证照（本人只读列表+到期提醒消费 P0 contractAlertState 口径，+30 天边界/已到期/长期有效，仅看预警）；
// 我的培训（本人报名/记录/学分 creditsSum 只计 completed+报名入口消费 P3 enrollment 名额口径——
// 每计划每课程 10 人非取消计数，满员拒/去重/计划启用/课程归属/本人强制，取消释放名额）；
// 我的绩效（本人任务+自评入口消费 P3 task 自评口径 pending 状态门+结果公示范围内可见——
// 消费 calibration 公示留痕口径：方案×周期×部门键控，未确认/未公示不展示结果）。
// 越权负向：POR_VIEW 页面守卫（deptManager 无码拒绝）；他人数据不进 DOM；直调他人写入口零写入零请求（R31）；
// R29 授权收回关弹窗；R44 in-flight；后台态 syncFailed 数组身份判定失败链重试（草稿 id 复用）。
// 测试侧兜底（por-self.spec.ts / trn-course.spec.ts 先例）：真 N* 组件注册、ResizeObserver stub、
// useAuth mock 截断 router 链、auth store mock 提供登录 userId、teleport 弹层断言走 document.body。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCheckbox,
  NDataTable,
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import MyCert from '@/views/hr/portal/my-cert.vue';
import MyTraining from '@/views/hr/portal/my-training.vue';
import MyPerformance from '@/views/hr/portal/my-performance.vue';
import Calibration from '@/views/hr/performance/calibration.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import { hdb, localTimestamp, logChange, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { creditsSum, weightedScore } from '@/views/hr/demo/logic-talent';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
// 后台态登录 userId 替身：三页 selfUserId 在后台态以此为准（P2 payslip.vue:31-34 投影口径）。
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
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
  NDatePicker,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NUpload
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
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PorSelf2Host', render: () => h(page) }), {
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
async function mountEmployee(page: any) {
  await reloadHrData();
  setDemoRole('employee');
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}
// 弹窗 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}
function emitForm(wrapper: any, patch: Record<string, any>) {
  const form = wrapper.findComponent(HrForm);
  expect(form.exists()).toBe(true);
  form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), ...patch });
}
function pad(n: number): string {
  return String(n).padStart(2, '0');
}
function dayText(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function plusDays(date: string, n: number): string {
  const d = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
  d.setDate(d.getDate() + n);
  return dayText(d);
}
// 自评靶：U1/U6 种子任务均非 pending（PT1/PT6 managerDone），按 seed-talent 口径补一条 pending 任务
// （测试前置，不改实现；plan PP1 权重快照，target=100/actual=0/score=0）。
function pushPendingTask(id: string, userId: string) {
  const plan = hdb.perfPlans.find(p => p.id === 'PP1')!;
  const task = {
    id,
    planId: plan.id,
    userId,
    period: '2099-Q1',
    items: plan.items.map(x => ({ indicatorId: x.indicatorId, target: 100, actual: 0, score: 0, weight: x.weight })),
    selfScore: 0,
    managerScore: 0,
    grade: '',
    status: 'pending' as const,
    okrRef: ''
  };
  hdb.perfTasks.push(task);
  return task;
}
function deptNameOf(userId: string): string {
  const emp = hdb.employees.find(e => e.id === userId)!;
  return hdb.depts.find(d => d.id === emp.deptId)!.name;
}

describe('我的证照（P4 Task 4，FR-POR-01）', () => {
  it('employee 本人证照+到期提醒：+30 边界 expiring/已到期/长期 normal，仅看预警，他人证照不进 DOM，只读', async () => {
    const wrapper = await mountEmployee(MyCert);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    const today = localTimestamp().slice(0, 10);
    // 测试前置：U1 补三份证照（10 天后到期/昨天到期/长期有效），种子 CT1 恰为 +30 天边界。
    hdb.certificates.push(
      {
        id: 'CT-T1',
        userId: 'U1',
        type: '测试证照甲',
        certNo: 'CERT-T1',
        issuer: '测试机关',
        issueDate: today,
        expireDate: plusDays(today, 10),
        attachments: []
      },
      {
        id: 'CT-T2',
        userId: 'U1',
        type: '测试证照乙',
        certNo: 'CERT-T2',
        issuer: '测试机关',
        issueDate: today,
        expireDate: plusDays(today, -1),
        attachments: []
      },
      {
        id: 'CT-T3',
        userId: 'U1',
        type: '测试证照丙',
        certNo: 'CERT-T3',
        issuer: '测试机关',
        issueDate: today,
        expireDate: '',
        attachments: []
      }
    );
    await nextTick();
    const mine = hdb.certificates.filter(c => c.userId === 'U1');
    expect(vm.myCerts).toHaveLength(mine.length);
    expect(vm.myCerts.every((r: any) => r.userId === 'U1')).toBe(true);
    expect(vm.myCerts.find((r: any) => r.id === 'CT1').alert).toBe('expiring');
    expect(vm.myCerts.find((r: any) => r.id === 'CT-T1').alert).toBe('expiring');
    expect(vm.myCerts.find((r: any) => r.id === 'CT-T2').alert).toBe('expired');
    expect(vm.myCerts.find((r: any) => r.id === 'CT-T3').alert).toBe('normal');
    expect(vm.expiringCount).toBe(2);
    expect(vm.expiredCount).toBe(1);
    expect(wrapper.text()).toContain('30 天内到期 2 份');
    expect(wrapper.text()).toContain('已到期 1 份');
    expect(wrapper.text()).toContain('CERT-T3');
    expect(wrapper.text()).toContain('长期');
    vm.alertOnly = true;
    await nextTick();
    expect(vm.filtered).toHaveLength(3);
    expect(vm.filtered.every((r: any) => r.alert !== 'normal')).toBe(true);
    // 他人证照不进 DOM（CT2 属 U4）；只读页无 HR 写入口。
    const other = hdb.certificates.find(c => c.userId !== 'U1')!;
    expect(wrapper.text()).not.toContain(other.certNo);
    expect(wrapper.text()).not.toContain('新建证照');
    expect(wrapper.text()).not.toContain('编辑');
  });
  it('守卫与空态：deptManager 无 POR_VIEW 拒绝；hrAdmin 演示态仍本人强制；后台未登录空态不塌陷', async () => {
    const wrapper = await mountEmployee(MyCert);
    const vm = wrapper.vm as any;
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canView).toBe(false);
    expect(wrapper.text()).toContain('无自助门户访问权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    // 门户是自助页：即使 hrAdmin 演示态持 CERT_EDIT，也仅本人证照（HR 维护走 /hr/core/certificate）。
    setDemoRole('hrAdmin');
    await nextTick();
    expect(vm.canView).toBe(true);
    expect(vm.myCerts.every((r: any) => r.userId === 'U1')).toBe(true);
    // 后台态未登录（userId 空）：本人集为空不泄露任何证照，空态不塌陷。
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW]));
    selfMock.userId = '';
    await nextTick();
    expect(vm.myCerts).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
  });
});

describe('我的培训（P4 Task 4，FR-POR-01）', () => {
  it('本人报名/记录/学分：U1 三条种子记录，creditsSum 只计 completed，他人报名不进 DOM', async () => {
    const wrapper = await mountEmployee(MyTraining);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    const mine = hdb.trainingEnrollments.filter(e => e.userId === 'U1');
    expect(mine).toHaveLength(3);
    expect(vm.myEnrollments).toHaveLength(3);
    expect(vm.myEnrollments.every((r: any) => r.userId === 'U1')).toBe(true);
    expect(vm.myCredits).toBe(creditsSum(mine));
    expect(vm.myCredits).toBe(2); // CO5 绩效面谈技巧 completed 学分 2
    expect(wrapper.text()).toContain('累计学分 2');
    expect(wrapper.text()).toContain('项目管理实战');
    const u2 = hdb.employees.find(e => e.id === 'U2')!;
    expect(wrapper.text()).not.toContain(u2.name);
  });
  it('报名入口名额控制：本人强制+草稿 id+计划启用/课程归属/去重/满员拒；取消释放名额后可再报', async () => {
    const wrapper = await mountEmployee(MyTraining);
    const vm = wrapper.vm as any;
    vm.openEnroll();
    await nextTick();
    expect(vm.enrolling.userId).toBe('U1');
    const draftId = vm.enrolling.id;
    expect(draftId).toBeTruthy();
    // 数据门逐门校验（P3 enrollment resolveEnroll 同口径）。
    emitForm(wrapper, { planId: 'TP2', courseId: 'CO7' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('仅启用中计划可报名');
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO7' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('课程不在计划课程组合内');
    emitForm(wrapper, { courseId: 'CO1' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('该员工已报名此课程，请勿重复报名');
    // 残留模型篡改他人 userId：本人门拒，零写入。
    emitForm(wrapper, { courseId: 'CO2', userId: 'U2' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('仅可报名本人');
    // 合法自助报名：U1×TP1×CO2，草稿 id 落库+留痕。
    emitForm(wrapper, { userId: 'U1' });
    await nextTick();
    const before = hdb.trainingEnrollments.length;
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(before + 1);
    const added = hdb.trainingEnrollments.find(e => e.id === draftId)!;
    expect(added.userId).toBe('U1');
    expect(added.status).toBe('enrolled');
    expect(added.credits).toBe(0);
    expect(
      hdb.changeLogs.some(l => l.entity === 'trainingEnrollment' && l.entityId === draftId && l.field === '新增')
    ).toBe(true);
    expect(toasts.value.some(t => t.type === 'success' && t.text === '报名成功')).toBe(true);
    expect(vm.enrolling).toBeNull();
    // 名额控制（TC-TRN-01 口径）：CO4 补满 10 人后 U1 满员拒，零写入。
    const need = 10 - vm.occupiedOf('TP1', 'CO4');
    for (let k = 0; k < need; k += 1) {
      hdb.trainingEnrollments.push({
        id: `TE-T${k}`,
        planId: 'TP1',
        courseId: 'CO4',
        userId: `U${k + 2}`,
        status: 'enrolled',
        score: 0,
        credits: 0,
        certificate: []
      });
    }
    expect(vm.occupiedOf('TP1', 'CO4')).toBe(10);
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO4' });
    await nextTick();
    const fullBefore = hdb.trainingEnrollments.length;
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(fullBefore);
    expect(document.body.textContent).toContain('课程名额已满（10 人），无法报名');
    expect(vm.enrolling).toBeTruthy();
    vm.enrolling = null;
    // 取消本人 CO2 报名释放名额（cancel 不占计数），随后可再报同课程（去重不计 cancelled）。
    await vm.cancelEnroll({ id: added.id });
    expect(added.status).toBe('cancelled');
    expect(vm.occupiedOf('TP1', 'CO2')).toBe(6);
    expect(toasts.value.some(t => t.type === 'success' && t.text === '报名已取消，名额已释放')).toBe(true);
    expect(
      hdb.changeLogs.some(l => l.entity === 'trainingEnrollment' && l.entityId === added.id && l.field === '取消报名')
    ).toBe(true);
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO2' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(
      hdb.trainingEnrollments.some(e => e.userId === 'U1' && e.courseId === 'CO2' && e.status === 'enrolled')
    ).toBe(true);
  });
  it('越权与 R29：他人报名取消直调拒零写入；deptManager 拒绝且报名弹窗关闭、写入口直调拒', async () => {
    const wrapper = await mountEmployee(MyTraining);
    const vm = wrapper.vm as any;
    const other = hdb.trainingEnrollments.find(e => e.userId !== 'U1' && e.status === 'enrolled')!;
    const logsBefore = hdb.changeLogs.length;
    await vm.cancelEnroll({ id: other.id });
    expect(other.status).toBe('enrolled');
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无权操作他人报名')).toBe(true);
    vm.openEnroll();
    await nextTick();
    expect(vm.enrolling).toBeTruthy();
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canView).toBe(false);
    expect(vm.enrolling).toBeNull(); // R29：授权收回关残留弹窗
    expect(wrapper.text()).toContain('无自助门户访问权限');
    vm.openEnroll();
    expect(vm.enrolling).toBeNull();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无培训报名权限')).toBe(true);
    const own = hdb.trainingEnrollments.find(e => e.userId === 'U1' && e.status === 'enrolled')!;
    await vm.cancelEnroll({ id: own.id });
    expect(own.status).toBe('enrolled');
    expect(hdb.changeLogs).toHaveLength(logsBefore);
  });
  it('后台态：U6 投影他人取消零请求；syncFailed 不写幻影台账重试复用草稿 id；R44；未登录空态', async () => {
    const wrapper = await mountLoaded(MyTraining);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.TRN_VIEW]));
    selfMock.userId = 'U6';
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.selfUserId).toBe('U6');
    const mine = hdb.trainingEnrollments.filter(e => e.userId === 'U6');
    expect(vm.myEnrollments).toHaveLength(mine.length);
    expect(vm.myEnrollments.every((r: any) => r.userId === 'U6')).toBe(true);
    const other = hdb.trainingEnrollments.find(e => e.userId !== 'U6')!;
    await vm.cancelEnroll({ id: other.id });
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无权操作他人报名')).toBe(true);
    const backendRows: Record<string, any[]> = { trainingEnrollment: hdb.trainingEnrollments.map(e => ({ ...e })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'trainingEnrollment' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      (backendRows[res] ?? []).push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    // U6 种子课程 CO6/CO2/CO4，CO1 未报且名额 9/10 可报。
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO1' });
    await nextTick();
    const localBefore = hdb.trainingEnrollments.length;
    await clickBodyButton('提交报名');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(hdb.trainingEnrollments).toHaveLength(localBefore); // 失败不写本地幻影台账
    expect(vm.enrolling).toBeTruthy();
    // R44：in-flight 第二击拒绝；重试复用草稿 id 防重复落库。
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      (backendRows[res] ?? []).push({ ...payload });
      return {};
    });
    const p1 = vm.saveEnroll();
    const p2 = vm.saveEnroll();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(toasts.value.some(t => t.text === '报名写入进行中')).toBe(true);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId);
    expect(hdb.trainingEnrollments.some(e => e.id === firstId && e.userId === 'U6')).toBe(true);
    expect(vm.enrolling).toBeNull();
    // 未登录空串：本人集为空不泄露任何报名，空态不塌陷。selfMock 是普通替身（真实宿主 auth store
    // 响应式），拨一次演示开关驱动 selfUserId 重算（por-self my-leave 演示→后台切换同手法）。
    selfMock.userId = '';
    setDemoMode(true);
    setDemoMode(false);
    await nextTick();
    expect(vm.myEnrollments).toHaveLength(0);
    expect(wrapper.text()).toContain('暂无数据');
  });
});

describe('我的绩效（P4 Task 4，FR-POR-01）', () => {
  it('本人任务+自评状态门：pending 可自评加权预填、提交 selfDone 留痕；非 pending 拒；他人任务直调拒', async () => {
    const wrapper = await mountEmployee(MyPerformance);
    const vm = wrapper.vm as any;
    expect(vm.canView).toBe(true);
    expect(vm.selfUserId).toBe('U1');
    expect(vm.myTasks.length).toBeGreaterThan(0);
    expect(vm.myTasks.every((r: any) => r.userId === 'U1')).toBe(true);
    const u2 = hdb.employees.find(e => e.id === 'U2')!;
    expect(wrapper.text()).not.toContain(u2.name);
    // PT1 种子 managerDone：非 pending 状态门拒。
    vm.openSelf({ id: 'PT1' });
    expect(vm.scoring).toBeNull();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '仅待自评任务可自评')).toBe(true);
    const task = pushPendingTask('PT-T1', 'U1');
    await nextTick();
    vm.openSelf({ id: task.id });
    expect(vm.scoring.mode).toBe('self');
    expect(vm.scoring.items).toHaveLength(4);
    expect(vm.scoring.selfScore).toBe(weightedScore(task.items));
    // 数据门：登记分 0~100，越界零写入。
    vm.scoring.selfScore = 101;
    await vm.saveScore();
    expect(task.status).toBe('pending');
    expect(toasts.value.some(t => t.type === 'error' && t.text === '自评分须为 0~100 的有效数字')).toBe(true);
    vm.scoring.selfScore = 85;
    vm.scoring.items[0].score = 80;
    await vm.saveScore();
    expect(task.status).toBe('selfDone');
    expect(task.selfScore).toBe(85);
    expect(task.items[0].score).toBe(80);
    expect(task.grade).toBe(''); // 自评不定级（定级归上级评/校准）
    expect(hdb.changeLogs.some(l => l.entity === 'perfTask' && l.entityId === task.id && l.field === '自评')).toBe(
      true
    );
    expect(toasts.value.some(t => t.type === 'success' && t.text === '自评已提交')).toBe(true);
    expect(vm.scoring).toBeNull();
    vm.openSelf({ id: task.id });
    expect(vm.scoring).toBeNull(); // 已自评不可重复
    // 他人任务直调拒（R31）：零写入零留痕。
    const logsBefore = hdb.changeLogs.length;
    vm.openSelf({ id: 'PT2' });
    expect(vm.scoring).toBeNull();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无自评权限（仅本人）')).toBe(true);
  });
  it('公示范围消费 calibration 留痕口径：未确认/未公示不展示结果；本部门/全部门登记覆盖；他部门不覆盖', async () => {
    const wrapper = await mountEmployee(MyPerformance);
    const vm = wrapper.vm as any;
    const pt1 = hdb.perfTasks.find(t => t.id === 'PT1')!;
    pt1.status = 'confirmed'; // 测试前置：确认终态（公示门只放行 confirmed）
    await nextTick();
    const rowOf = () => vm.myTasks.find((r: any) => r.id === 'PT1');
    expect(rowOf().resultText).toBe('未公示');
    expect(rowOf().managerScoreText).toBe('未公示');
    // 他部门（D2）登记：U1 在 D1，不覆盖。
    logChange({
      entity: 'perfPlan',
      entityId: 'PP1',
      entityName: '季度 KPI 考核（演示）',
      field: '公示范围',
      before: '不公示',
      after: `${pt1.period}/${deptNameOf('U2')}/仅本部门`
    });
    await nextTick();
    expect(rowOf().resultText).toBe('未公示');
    // 本部门（D1）登记：覆盖 U1，结果可见。
    logChange({
      entity: 'perfPlan',
      entityId: 'PP1',
      entityName: '季度 KPI 考核（演示）',
      field: '公示范围',
      before: '不公示',
      after: `${pt1.period}/${deptNameOf('U1')}/仅本部门`
    });
    await nextTick();
    expect(rowOf().resultText).toBe(pt1.grade);
    expect(rowOf().managerScoreText).toBe(String(pt1.managerScore));
    // 未确认门：即使已公示，calibrated 非终态不展示结果。
    pt1.status = 'calibrated';
    await nextTick();
    expect(rowOf().resultText).toBe('未公示');
    pt1.status = 'confirmed';
    // 全部门×全员公示登记：覆盖任意部门。
    logChange({
      entity: 'perfPlan',
      entityId: 'PP1',
      entityName: '季度 KPI 考核（演示）',
      field: '公示范围',
      before: '不公示',
      after: `${pt1.period}/全部门/全员公示`
    });
    await nextTick();
    expect(rowOf().resultText).toBe(pt1.grade);
    expect(wrapper.text()).toContain(pt1.grade);
  });
  it('calibration 登记端到端：publishRegister 留痕后 employee 侧本人结果可见（同一口径）', async () => {
    const cal = await mountLoaded(Calibration);
    const cvm = cal.vm as any;
    // 测试前置：D1 范围任务全部确认（公示门要求当前范围任务全部 confirmed）。
    hdb.perfTasks
      .filter(t => t.planId === 'PP1' && hdb.employees.find(e => e.id === t.userId)?.deptId === 'D1')
      .forEach(t => {
        t.status = 'confirmed';
        if (!t.grade) t.grade = 'B';
      });
    cvm.deptFilter = 'D1';
    await nextTick();
    cvm.publishScope = 'dept';
    await cvm.publishRegister();
    expect(toasts.value.some(t => t.type === 'success' && t.text === '公示范围已登记：仅本部门')).toBe(true);
    setDemoRole('employee');
    const wrapper = mountPage(MyPerformance);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    const pt1 = hdb.perfTasks.find(t => t.id === 'PT1')!;
    expect(vm.myTasks.find((r: any) => r.id === 'PT1').resultText).toBe(pt1.grade);
  });
  it('越权篡改+R29+后台态：scoring 篡改他人 id 拒；授权收回关弹窗；U6 syncFailed 重试同 id；R44', async () => {
    const wrapper = await mountEmployee(MyPerformance);
    const vm = wrapper.vm as any;
    const task = pushPendingTask('PT-T1', 'U1');
    await nextTick();
    vm.openSelf({ id: task.id });
    vm.scoring.id = 'PT2'; // 残留模型篡改他人任务 id
    vm.scoring.selfScore = 90;
    const pt2 = hdb.perfTasks.find(t => t.id === 'PT2')!;
    const pt2SelfBefore = pt2.selfScore;
    const logsBefore = hdb.changeLogs.length;
    await vm.saveScore();
    expect(pt2.selfScore).toBe(pt2SelfBefore);
    expect(pt2.status).toBe('managerDone');
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(toasts.value.some(t => t.type === 'error' && t.text === '无自评权限（仅本人）')).toBe(true);
    // R29：授权收回关残留评分弹窗。
    vm.openSelf({ id: task.id });
    expect(vm.scoring).toBeTruthy();
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.canView).toBe(false);
    expect(vm.scoring).toBeNull();
    expect(wrapper.text()).toContain('无自助门户访问权限');
    // 后台态：登录 userId 投影 U6；本人自评经 hrUpdate 回填，失败不本地双写。
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.POR_VIEW, HR_PERMS.PERF_VIEW]));
    selfMock.userId = 'U6';
    const t6 = pushPendingTask('PT-T6', 'U6');
    await nextTick();
    expect(vm.selfUserId).toBe('U6');
    expect(vm.myTasks.every((r: any) => r.userId === 'U6')).toBe(true);
    const backendRows: Record<string, any[]> = { perfTask: hdb.perfTasks.map(t => ({ ...t })) };
    let failOnce = true;
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'perfTask' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    vm.openSelf({ id: t6.id });
    vm.scoring.selfScore = 80;
    const localLogs = hdb.changeLogs.length;
    await vm.saveScore();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(hdb.perfTasks.find(t => t.id === t6.id)!.status).toBe('pending');
    expect(hdb.changeLogs).toHaveLength(localLogs);
    vm.openSelf({ id: t6.id });
    vm.scoring.selfScore = 80;
    await vm.saveScore();
    await flushPromises();
    expect(hdb.perfTasks.find(t => t.id === t6.id)!.status).toBe('selfDone');
    expect(vi.mocked(hrUpdate).mock.calls.map(c => (c[1] as any).id)).toEqual([t6.id, t6.id]);
    // R44：in-flight 第二击拒绝。
    const t7 = pushPendingTask('PT-T7', 'U6');
    backendRows.perfTask.push({ ...t7 });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vm.openSelf({ id: t7.id });
    vm.scoring.selfScore = 80;
    const callsBefore = vi.mocked(hrUpdate).mock.calls.length;
    const p1 = vm.saveScore();
    const p2 = vm.saveScore();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(vi.mocked(hrUpdate).mock.calls.length - callsBefore).toBe(1);
    expect(toasts.value.some(t => t.text === '评分写入进行中')).toBe(true);
  });
});
