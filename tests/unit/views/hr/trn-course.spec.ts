// tests/unit/views/hr/trn-course.spec.ts
// 20261116-chenweihua：培训四页页面级契约（P3 Task 10，同任务四页合测，FR-TRN-01~04 / TC-TRN-01~03）：
// 课程页——CRUD（类别/讲师/时长/学分/课件附件）/名称不重名/被计划或报名引用禁删；
// 计划页——CRUD（课程组合/预算/适用部门多选/年度）/状态机 draft→active→closed（启用前数据门 R32，
// 审批预留 processInstanceId 恒空）/仅草稿可编辑删除/被报名引用禁删；
// 报名页——报名（名额控制每计划每课程 10 人演示口径，满员拒；去重；仅启用中计划；课程须属计划；
// 员工在职+适用部门门）/签到 enrolled→attended/完成登记 attended→completed（成绩/学分/证书附件）
// →档案时间线沉淀（changeLogs entity=employee，candidate 沉淀口径）/取消释放名额/employee 仅本人报名；
// 记录页——完成记录列表+人均学时/学分（creditsSum 消费）/计划完成率（完成课程数/计划课程数 TC-TRN-03）/
// 部门覆盖统计，统计与列表同一角色可见口径。
// I1（perf-plan 先例口径）：课程/计划维护是全局配置动作——演示态写门收窄 hrAdmin（deptManager 拒），
// 后台态仍按 TRN_EDIT 码走；R31 写入口越权零写入零请求、R29 授权收回关弹窗、R44 in-flight 并发守卫、
// 后台态 syncFailed 失败链可重试且草稿 id 复用。
// P3-T10 审查 I1 补齐：后台态本人隔离实测（selfMock 置非空 userId）——U2 仅本人可见/统计同口径不泄露全员、
// 自助报名落本人+篡改他人拒+自助取消本人/他人单拒、未登录空串列表为空且报名被员工门拒（不泄露）。
// 测试侧兜底（perf-plan.spec.ts / perf-task.spec.ts 先例）：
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
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import Course from '@/views/hr/training/course.vue';
import Plan from '@/views/hr/training/plan.vue';
import Enrollment from '@/views/hr/training/enrollment.vue';
import Record from '@/views/hr/training/record.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { creditsSum } from '@/views/hr/demo/logic-talent';

const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;
// 后台态登录 userId 替身：页面 selfUserId 在后台态以此为准（payslip 先例，服务端登录态口径的前端投影）。
const selfMock = vi.hoisted(() => ({ userId: '' }));

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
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
  NTooltip,
  NUpload
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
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
  const host = mount(defineComponent({ name: 'TrnHost', render: () => h(page) }), {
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
async function clickWrapperButton(wrapper: any, text: string) {
  const btn = wrapper.findAll('button').find((b: any) => b.text() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  await btn!.trigger('click');
  await flushPromises();
  await nextTick();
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

const NEW_COURSE = {
  name: '测试课程（新增）',
  category: '专业',
  lecturer: '测试讲师',
  hours: 4,
  credits: 2,
  description: '测试课程大纲。',
  courseFiles: [{ name: '课件.pdf', url: 'demo://课件.pdf' }]
};
const NEW_PLAN = {
  name: '专项培训（测试）',
  year: 2026,
  courseIds: ['CO7', 'CO8'],
  budget: 20000,
  scopeDeptIds: ['D4', 'D5']
};
const CERT = [{ name: '结业证书.pdf', url: 'demo://结业证书.pdf' }];

describe('课程管理（P3 Task 10，FR-TRN-01）', () => {
  it('演示态装载 10 条种子课程并渲染类别/讲师/时长/学分/附件/引用计数', async () => {
    const wrapper = await mountLoaded(Course);
    expect(hdb.courses).toHaveLength(10);
    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    expect(wrapper.text()).toContain('新员工入职培训');
    expect(wrapper.text()).toContain('讲师1');
    const rows = (wrapper.vm as any).courseRows as any[];
    expect(rows[0].planRefCount).toBe(1); // CO1 被 TP1 引用
    expect(rows[0].enrollRefCount).toBe(10); // CO1 报名 10 条（20 人×3 门散布 6 门）
    expect(rows[6].planRefCount).toBe(1); // CO7 仅 TP2
    expect(rows[6].enrollRefCount).toBe(0);
    expect(rows[0].attachText).toContain('1'); // CO1 课件 1 份
  });
  it('新建课程：草稿 id 打开弹窗一次生成，附件落库+留痕', async () => {
    const wrapper = await mountLoaded(Course);
    await clickWrapperButton(wrapper, '新建课程');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_COURSE);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.courses).toHaveLength(11);
    const added = hdb.courses[10];
    expect(added.id).toBe(draftId);
    expect(added.name).toBe('测试课程（新增）');
    expect(added.category).toBe('专业');
    expect(added.hours).toBe(4);
    expect(added.credits).toBe(2);
    expect(added.attachments).toEqual(NEW_COURSE.courseFiles);
    expect(hdb.changeLogs.some(l => l.entity === 'course' && l.entityId === added.id && l.field === '新增')).toBe(true);
    expect(vm.editing).toBeNull();
  });
  it('数据门：重名/时长 NaN/时长非正/学分负/类别无效拒保存零写入', async () => {
    const wrapper = await mountLoaded(Course);
    await clickWrapperButton(wrapper, '新建课程');
    const vm = wrapper.vm as any;
    emitForm(wrapper, { ...NEW_COURSE, name: '新员工入职培训' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('课程名称已存在');
    emitForm(wrapper, NEW_COURSE);
    await nextTick();
    // NaN 只能残留模型构造（NInputNumber 清空产 null 由 required 拦）；直调后复位避免非法值进入渲染。
    Object.assign(vm.editing, { hours: Number.NaN });
    const pending = vm.saveCourse();
    vm.editing.hours = 4;
    await pending;
    await nextTick();
    expect(document.body.textContent).toContain('时长须为大于 0 的有效数字');
    emitForm(wrapper, { hours: 0 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('时长须为大于 0 的有效数字');
    emitForm(wrapper, { hours: 4, credits: -1 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('学分须为非负有效数字');
    emitForm(wrapper, { credits: 2, category: '不存在类别' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('课程类别无效');
    expect(hdb.courses).toHaveLength(10);
  });
  it('编辑课程：按 id 写回真源不新增+留痕前后值', async () => {
    const wrapper = await mountLoaded(Course);
    const vm = wrapper.vm as any;
    const co5 = hdb.courses.find(c => c.id === 'CO5')!;
    vm.openEdit(co5);
    await nextTick();
    expect(vm.editing.name).toBe('绩效面谈技巧');
    emitForm(wrapper, { name: '绩效面谈技巧（修订）', hours: 6 });
    await nextTick();
    await clickBodyButton('保存');
    expect(co5.name).toBe('绩效面谈技巧（修订）');
    expect(co5.hours).toBe(6);
    expect(hdb.courses).toHaveLength(10);
    const log = hdb.changeLogs.find(l => l.entity === 'course' && l.entityId === 'CO5' && l.field === '编辑')!;
    expect(log.before).toContain('绩效面谈技巧');
    expect(log.after).toContain('绩效面谈技巧（修订）');
    expect(log.after).toContain('6学时');
    expect(vm.editing).toBeNull();
  });
  it('引用禁删：CO1 被计划+报名引用拒删；新建无引用课程删除+撤销恢复（R42 降权撤销被拦）', async () => {
    const wrapper = await mountLoaded(Course);
    const vm = wrapper.vm as any;
    await vm.removeCourse(hdb.courses.find(c => c.id === 'CO1')!);
    await flushPromises();
    expect(hdb.courses).toHaveLength(10);
    expect(document.body.textContent).toContain('被 1 个计划、10 条报名引用，禁止删除');
    expect(hdb.changeLogs.some(l => l.entity === 'course' && l.field === '删除')).toBe(false);
    // 新建无引用课程 → 删除 + 撤销
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_COURSE);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.courses[10];
    await vm.removeCourse(added);
    await flushPromises();
    expect(hdb.courses).toHaveLength(10);
    expect(hdb.changeLogs.some(l => l.entity === 'course' && l.entityId === added.id && l.field === '删除')).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.courses).toHaveLength(11);
    expect(hdb.courses[10].id).toBe(added.id);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await vm.removeCourse(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.courses.some(c => c.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('越权（R31/R29）：无 TRN_VIEW 页面空态；employee 只读直调写入口零写入；授权收回关弹窗', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set());
    const wrapper = mountPage(Course);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无培训查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    // 后台段 hrList 空响应已清空 hdb，切回演示态须重新播种（setDemoMode 只切开关不装载）。
    setDemoMode(true);
    setDemoRole('employee');
    await reloadHrData();
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建课程')).toBe(false);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口，均被权限门拒绝且零写入
    vm.editing = { ...NEW_COURSE };
    await vm.saveCourse();
    await vm.removeCourse(hdb.courses.find(c => c.id === 'CO5')!);
    expect(hdb.courses).toHaveLength(10);
    expect(document.body.textContent).toContain('无培训编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.editing).toBeNull();
  });
  it('库维护收窄（I1）：deptManager 只读，直调 save/remove 零写入零请求；撤销复核同口径；收回关弹窗', async () => {
    const wrapper = await mountLoaded(Course);
    setDemoRole('deptManager');
    await nextTick();
    // TRN_VIEW 守卫不收：列表可见，但库维护写入口全部隐藏。
    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建课程')).toBe(false);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '编辑')).toBe(false);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    vm.openEdit(hdb.courses.find(c => c.id === 'CO5')!);
    expect(vm.editing).toBeNull();
    // 残留模型直调写入口：权限门先于数据门，零写入零请求。
    vm.editing = { ...NEW_COURSE };
    await vm.saveCourse();
    await vm.removeCourse(hdb.courses.find(c => c.id === 'CO5')!);
    expect(hdb.courses).toHaveLength(10);
    expect(hrCreate).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrRemove).not.toHaveBeenCalled();
    expect(hdb.changeLogs.some(l => l.entity === 'course')).toBe(false);
    expect(document.body.textContent).toContain('无培训编辑权限');
    // R42 撤销同口径：hrAdmin 删除后 toast 存续期切 deptManager，撤销闭包复核拦截零恢复零留痕。
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_COURSE);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.courses[10];
    await vm.removeCourse(added);
    await flushPromises();
    setDemoRole('deptManager');
    await nextTick();
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.courses.some(c => c.id === added.id)).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'course' && l.field === '撤销删除')).toBe(false);
    // R29：hrAdmin 打开编辑弹窗后切 deptManager（收窄后失权）→ 弹窗关闭。
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.editing).toBeNull();
  });
  it('后台态新建失败链：syncFailed 不本地双写，重试复用草稿 id；in-flight 守卫拒绝并发（R44）', async () => {
    const wrapper = await mountLoaded(Course);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { course: hdb.courses.map(c => ({ ...c })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'course' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_COURSE);
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    // R44：第一跑 in-flight 窗口内并发进入被拒
    const p1 = vm.saveCourse();
    const p2 = vm.saveCourse();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(toasts.value.some(t => t.text === '课程写入进行中')).toBe(true);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId); // 草稿 id 一次生成重试复用
    expect(hdb.courses.some(c => c.id === firstId)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'course')).toBe(false); // 后台态不本地留痕
  });
});

describe('培训计划（P3 Task 10，FR-TRN-02）', () => {
  it('演示态装载 2 条种子计划并渲染年度/课程数/预算/适用部门/状态', async () => {
    const wrapper = await mountLoaded(Plan);
    expect(hdb.trainingPlans).toHaveLength(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    expect(wrapper.text()).toContain('启用中'); // TP1 active
    expect(wrapper.text()).toContain('草稿'); // TP2 draft
    const rows = (wrapper.vm as any).planRows as any[];
    expect(rows[0].courseCount).toBe(6);
    expect(rows[0].budget).toBe(100000);
    expect(rows[1].scopeText).toContain('研发中心'); // D4
  });
  it('新建计划：草稿 id 一次生成，课程组合/预算/适用部门落库 draft+留痕，审批预留 processInstanceId 恒空', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建计划');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.trainingPlans).toHaveLength(3);
    const added = hdb.trainingPlans[2];
    expect(added.id).toBe(draftId);
    expect(added.status).toBe('draft');
    expect(added.year).toBe(2026);
    expect(added.courseIds).toEqual(['CO7', 'CO8']);
    expect(added.budget).toBe(20000);
    expect(added.scopeDeptIds).toEqual(['D4', 'D5']);
    expect(added.processInstanceId).toBe('');
    const log = hdb.changeLogs.find(l => l.entity === 'trainingPlan' && l.entityId === added.id && l.field === '新增')!;
    expect(log.after).toContain('2门课程');
    expect(vm.editing).toBeNull();
  });
  it('数据门：课程空/课程不存在/预算负/年度非四位整数/适用部门空或不存在拒保存零写入', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建计划');
    emitForm(wrapper, { ...NEW_PLAN, courseIds: [] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('计划课程必选');
    emitForm(wrapper, { courseIds: ['CO999'] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('课程不存在：CO999');
    emitForm(wrapper, { courseIds: NEW_PLAN.courseIds, budget: -1 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('预算须为非负有效数字');
    emitForm(wrapper, { budget: 20000, year: 20.5 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('年度须为四位整数年份');
    emitForm(wrapper, { year: 2026, scopeDeptIds: [] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('适用部门必选');
    emitForm(wrapper, { scopeDeptIds: ['D999'] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('部门不存在：D999');
    expect(hdb.trainingPlans).toHaveLength(2);
  });
  it('编辑草稿：TP2 写回真源不新增+留痕；非草稿 TP1 拒绝编辑', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    const tp2 = hdb.trainingPlans.find(p => p.id === 'TP2')!;
    vm.openEdit(tp2);
    await nextTick();
    expect(vm.editing.courseIds).toEqual(['CO7', 'CO8', 'CO9', 'CO10']);
    emitForm(wrapper, { budget: 60000, courseIds: ['CO7', 'CO8', 'CO9', 'CO10', 'CO1'] });
    await nextTick();
    await clickBodyButton('保存');
    expect(tp2.budget).toBe(60000);
    expect(tp2.courseIds).toHaveLength(5);
    expect(hdb.trainingPlans).toHaveLength(2);
    expect(hdb.changeLogs.some(l => l.entity === 'trainingPlan' && l.entityId === 'TP2' && l.field === '编辑')).toBe(
      true
    );
    vm.openEdit(hdb.trainingPlans.find(p => p.id === 'TP1')!);
    await nextTick();
    expect(vm.editing).toBeNull();
    expect(document.body.textContent).toContain('仅草稿状态可编辑');
  });
  it('状态机：draft→active→closed 留痕；启用前数据门（带病草稿拒启用）；非法迁移拒绝', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    // 带病草稿靶（历史数据口径）：课程引用悬空，启用前 R32 复核拒绝。
    hdb.trainingPlans.push({
      id: 'TP900',
      name: '带病草稿（靶）',
      year: 2026,
      courseIds: ['CO999'],
      budget: 1000,
      scopeDeptIds: ['D4'],
      status: 'draft',
      processInstanceId: ''
    });
    const tp900 = hdb.trainingPlans.find(p => p.id === 'TP900')!;
    await vm.planAction(tp900, 'activate');
    expect(tp900.status).toBe('draft');
    expect(document.body.textContent).toContain('课程不存在：CO999');
    tp900.courseIds = ['CO7'];
    await vm.planAction(tp900, 'close'); // draft 不允许直接关闭
    expect(tp900.status).toBe('draft');
    expect(document.body.textContent).toContain('不允许');
    await vm.planAction(tp900, 'activate');
    expect(tp900.status).toBe('active');
    await vm.planAction(tp900, 'activate'); // active 不允许再启用
    expect(tp900.status).toBe('active');
    await vm.planAction(tp900, 'close');
    expect(tp900.status).toBe('closed');
    await vm.planAction(tp900, 'activate'); // closed 终态
    expect(tp900.status).toBe('closed');
    const logs = hdb.changeLogs.filter(
      l => l.entity === 'trainingPlan' && l.entityId === 'TP900' && l.field === '状态'
    );
    expect(logs).toHaveLength(2);
    expect(logs[0].before).toBe('draft');
    expect(logs[0].after).toBe('active');
    expect(logs[1].after).toBe('closed');
  });
  it('引用禁删：非草稿拒删；草稿被报名引用拒删；无引用草稿删除+撤销恢复', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    await vm.removePlan(hdb.trainingPlans.find(p => p.id === 'TP1')!);
    await flushPromises();
    expect(hdb.trainingPlans).toHaveLength(2);
    expect(document.body.textContent).toContain('仅草稿状态可删除');
    // 新建草稿计划 → 挂一条报名引用 → 拒删
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.trainingPlans[2];
    hdb.trainingEnrollments.push({
      id: 'TE90001',
      planId: added.id,
      courseId: 'CO7',
      userId: 'U1',
      status: 'enrolled',
      score: 0,
      credits: 0,
      certificate: []
    });
    await vm.removePlan(added);
    await flushPromises();
    expect(hdb.trainingPlans).toHaveLength(3);
    expect(document.body.textContent).toContain('被 1 条报名引用，禁止删除');
    // 解除引用后删除 + 撤销
    hdb.trainingEnrollments.pop();
    await vm.removePlan(added);
    await flushPromises();
    expect(hdb.trainingPlans).toHaveLength(2);
    expect(hdb.changeLogs.some(l => l.entity === 'trainingPlan' && l.entityId === added.id && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.trainingPlans).toHaveLength(3);
    expect(hdb.trainingPlans[2].id).toBe(added.id);
  });
  it('越权+收窄（R31/R29/I1）：employee/deptManager 直调 save/remove/planAction 零写入零请求；收回关弹窗', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    for (const role of ['employee', 'deptManager'] as const) {
      setDemoRole(role);
      await nextTick();
      expect(wrapper.findAll('tbody tr')).toHaveLength(2);
      for (const text of ['新建计划', '编辑', '启用', '关闭', '删除']) {
        expect(
          wrapper.findAll('button').some((b: any) => b.text() === text),
          `按钮「${text}」应隐藏`
        ).toBe(false);
      }
      // 残留模型先清（上一轮拒绝路径保留弹窗），openCreate 拒绝不得新开模型。
      vm.editing = null;
      vm.openCreate();
      expect(vm.editing).toBeNull();
      vm.editing = { ...NEW_PLAN };
      await vm.savePlan();
      await vm.removePlan(hdb.trainingPlans.find(p => p.id === 'TP2')!);
      await vm.planAction(
        hdb.trainingPlans.find(p => p.id === 'TP2')!,
        'activate'
      );
      expect(hdb.trainingPlans).toHaveLength(2);
      expect(hdb.trainingPlans.find(p => p.id === 'TP2')!.status).toBe('draft');
    }
    expect(hrCreate).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrRemove).not.toHaveBeenCalled();
    expect(hdb.changeLogs.some(l => l.entity === 'trainingPlan')).toBe(false);
    expect(document.body.textContent).toContain('无培训编辑权限');
    // R29：hrAdmin 打开编辑弹窗后切 deptManager（收窄后失权）→ 弹窗关闭。
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('deptManager');
    await nextTick();
    expect(vm.editing).toBeNull();
    // 后台态精确授权：持 TRN_VIEW 无 TRN_EDIT，直调保存被拒零请求。
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.TRN_VIEW]));
    await nextTick();
    vm.editing = { ...NEW_PLAN };
    await vm.savePlan();
    expect(hrCreate).not.toHaveBeenCalled();
  });
  it('后台态新建失败链：syncFailed 不本地双写，重试复用草稿 id；状态流转经 backendWrite 不双写（R44）', async () => {
    const wrapper = await mountLoaded(Plan);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { trainingPlan: hdb.trainingPlans.map(p => ({ ...p })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'trainingPlan' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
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
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(2);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId);
    expect(hdb.trainingPlans.some(p => p.id === firstId)).toBe(true);
    expect(vm.editing).toBeNull();
    // R44：状态流转 in-flight 窗口内并发进入被拒
    const tp1 = hdb.trainingPlans.find(p => p.id === 'TP1')!;
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.planAction(tp1, 'close');
    const p2 = vm.planAction(tp1, 'close');
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '计划写入进行中')).toBe(true);
    expect(hdb.trainingPlans.find(p => p.id === 'TP1')!.status).toBe('closed');
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'trainingPlan')).toHaveLength(0);
  });
});

describe('培训报名（P3 Task 10，FR-TRN-03 / TC-TRN-01/02）', () => {
  it('演示态装载 60 条种子报名；employee 仅本人 3 条可见（他人报名不进 DOM）', async () => {
    const wrapper = await mountLoaded(Enrollment);
    expect(hdb.trainingEnrollments).toHaveLength(60);
    expect((wrapper.vm as any).enrollRows).toHaveLength(60);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20); // 引擎分页 20
    expect(wrapper.text()).toContain('项目管理实战');
    setDemoRole('employee');
    await nextTick();
    const rows = (wrapper.vm as any).enrollRows as any[];
    expect(rows).toHaveLength(3); // U1：CO1 enrolled / CO3 attended / CO5 completed
    expect(rows.every(r => r.userId === 'U1')).toBe(true);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
  });
  it('HR 指派报名：草稿 id 一次生成落库+留痕；计划启用门/课程归属门/员工在职门/适用部门门/去重门', async () => {
    const wrapper = await mountLoaded(Enrollment);
    const vm = wrapper.vm as any;
    await clickWrapperButton(wrapper, '新增报名');
    const draftId = vm.enrolling.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, { planId: 'TP2', courseId: 'CO7', userId: 'U21' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('仅启用中计划可报名');
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO7' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('课程不在计划课程组合内');
    emitForm(wrapper, { courseId: 'CO2', userId: 'U999' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('员工不存在或不在职');
    emitForm(wrapper, { userId: 'U196' }); // left 离职
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('员工不存在或不在职');
    // 适用部门门：窄范围启用计划（D4）拒 D9 员工 U21。
    hdb.trainingPlans.push({
      id: 'TP901',
      name: '窄范围计划（靶）',
      year: 2026,
      courseIds: ['CO2'],
      budget: 0,
      scopeDeptIds: ['D4'],
      status: 'active',
      processInstanceId: ''
    });
    emitForm(wrapper, { planId: 'TP901', userId: 'U21' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('员工不在计划适用部门范围');
    // 去重门：U1 已报名 TP1×CO1（种子 TE1 enrolled）。
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO1', userId: 'U1' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('已报名此课程');
    expect(hdb.trainingEnrollments).toHaveLength(60);
    // 合法指派：U21×TP1×CO2
    emitForm(wrapper, { courseId: 'CO2', userId: 'U21' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(61);
    const added = hdb.trainingEnrollments[60];
    expect(added.id).toBe(draftId);
    expect(added.status).toBe('enrolled');
    expect(added.userId).toBe('U21');
    expect(added.score).toBe(0);
    expect(added.credits).toBe(0);
    expect(added.certificate).toEqual([]);
    expect(
      hdb.changeLogs.some(l => l.entity === 'trainingEnrollment' && l.entityId === added.id && l.field === '新增')
    ).toBe(true);
    expect(vm.enrolling).toBeNull();
  });
  it('名额控制（TC-TRN-01）：CO1 已 9/10，U21 补满后 U22 满员拒；取消释放名额后放行', async () => {
    const wrapper = await mountLoaded(Enrollment);
    const vm = wrapper.vm as any;
    // 种子 TP1×CO1 非取消报名 9 条（10 条含 1 条 cancelled，取消不占名额）。
    const occupied = hdb.trainingEnrollments.filter(
      e => e.planId === 'TP1' && e.courseId === 'CO1' && e.status !== 'cancelled'
    ).length;
    expect(occupied).toBe(9);
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO1', userId: 'U21' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(61);
    const added = hdb.trainingEnrollments[60];
    // 满员拒：U22 第 11 人被拒，零写入。
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO1', userId: 'U22' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(61);
    expect(document.body.textContent).toContain('名额已满');
    expect(vm.enrolling).toBeTruthy();
    // 取消 U21 报名释放名额 → U22 放行。
    await vm.cancelEnroll(added);
    await flushPromises();
    expect(added.status).toBe('cancelled');
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(62);
    expect(hdb.trainingEnrollments[61].userId).toBe('U22');
  });
  it('employee 自助报名：userId 强制本人；篡改他人 userId 直调被拒零写入', async () => {
    const wrapper = await mountLoaded(Enrollment);
    setDemoRole('employee');
    await nextTick();
    await clickWrapperButton(wrapper, '我要报名');
    const vm = wrapper.vm as any;
    expect(vm.enrolling.userId).toBe('U1');
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO2' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(61);
    expect(hdb.trainingEnrollments[60].userId).toBe('U1');
    // 残留模型篡改他人 userId：本人门拒绝，零写入。
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO4', userId: 'U2' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hdb.trainingEnrollments).toHaveLength(61);
    expect(document.body.textContent).toContain('仅可报名本人');
  });
  it('签到：enrolled→attended 留痕；attended/completed 再签到拒绝', async () => {
    const wrapper = await mountLoaded(Enrollment);
    const vm = wrapper.vm as any;
    const te1 = hdb.trainingEnrollments.find(e => e.id === 'TE1')!;
    expect(te1.status).toBe('enrolled');
    await vm.attend(te1);
    await flushPromises();
    expect(te1.status).toBe('attended');
    const log = hdb.changeLogs.find(
      l => l.entity === 'trainingEnrollment' && l.entityId === 'TE1' && l.field === '签到'
    )!;
    expect(log.before).toBe('已报名');
    expect(log.after).toBe('已签到');
    await vm.attend(te1);
    await flushPromises();
    expect(document.body.textContent).toContain('仅已报名状态可签到');
    await vm.attend(hdb.trainingEnrollments.find(e => e.id === 'TE3')!); // completed
    await flushPromises();
    expect(hdb.trainingEnrollments.find(e => e.id === 'TE3')!.status).toBe('completed');
  });
  it('完成登记（TC-TRN-02）：attended→completed 成绩/学分/证书落库；档案时间线沉淀 entity=employee', async () => {
    const wrapper = await mountLoaded(Enrollment);
    const vm = wrapper.vm as any;
    const te2 = hdb.trainingEnrollments.find(e => e.id === 'TE2')!; // U1×CO3 attended
    expect(te2.status).toBe('attended');
    // enrolled 不可直接完成登记。
    vm.openComplete(hdb.trainingEnrollments.find(e => e.id === 'TE1')!);
    await nextTick();
    expect(vm.completing).toBeNull();
    expect(document.body.textContent).toContain('仅已签到状态可完成登记');
    vm.openComplete(te2);
    await nextTick();
    expect(vm.completing.credits).toBe(3); // 学分预填课程学分（CO3=3）
    // 数据门：成绩空/超 100/学分负/证书空拒保存零写入。
    await clickBodyButton('保存登记');
    expect(document.body.textContent).toContain('成绩须为 0~100 的有效数字');
    emitForm(wrapper, { score: 101 });
    await nextTick();
    await clickBodyButton('保存登记');
    expect(document.body.textContent).toContain('成绩须为 0~100 的有效数字');
    emitForm(wrapper, { score: 88, credits: -1 });
    await nextTick();
    await clickBodyButton('保存登记');
    expect(document.body.textContent).toContain('学分须为非负有效数字');
    emitForm(wrapper, { credits: 3, certificate: [] });
    await nextTick();
    await clickBodyButton('保存登记');
    expect(document.body.textContent).toContain('证书附件必传');
    expect(te2.status).toBe('attended');
    // 合法完成登记 → 落库 + 双留痕（报名单 + 档案时间线）。
    emitForm(wrapper, { certificate: CERT });
    await nextTick();
    await clickBodyButton('保存登记');
    expect(te2.status).toBe('completed');
    expect(te2.score).toBe(88);
    expect(te2.credits).toBe(3);
    expect(te2.certificate).toEqual(CERT);
    const log = hdb.changeLogs.find(
      l => l.entity === 'trainingEnrollment' && l.entityId === 'TE2' && l.field === '完成登记'
    )!;
    expect(log.after).toContain('88');
    const deposit = hdb.changeLogs.find(l => l.entity === 'employee' && l.entityId === 'U1' && l.field === '培训完成')!;
    expect(deposit.sourceDoc).toBe('TE2');
    expect(deposit.after).toContain('项目管理实战');
    expect(deposit.after).toContain('88');
    expect(deposit.after).toContain('3');
    expect(vm.completing).toBeNull();
    // completed 终态：再开完成登记被状态门拒。
    vm.openComplete(te2);
    expect(vm.completing).toBeNull();
  });
  it('取消报名：仅 enrolled 可取消；employee 可取消本人、他人被拒', async () => {
    const wrapper = await mountLoaded(Enrollment);
    const vm = wrapper.vm as any;
    const te1 = hdb.trainingEnrollments.find(e => e.id === 'TE1')!;
    await vm.attend(te1);
    await flushPromises();
    await vm.cancelEnroll(te1);
    await flushPromises();
    expect(te1.status).toBe('attended');
    expect(document.body.textContent).toContain('仅已报名状态可取消');
    setDemoRole('employee');
    await nextTick();
    // U2 的 enrolled 报名 TE5：他人单被拒零写入。
    const te5 = hdb.trainingEnrollments.find(e => e.id === 'TE5')!;
    expect(te5.userId).toBe('U2');
    expect(te5.status).toBe('enrolled');
    await vm.cancelEnroll(te5);
    await flushPromises();
    expect(te5.status).toBe('enrolled');
    expect(document.body.textContent).toContain('无培训编辑权限');
    // 本人 enrolled：先自助报名 CO2 再取消。
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO2' });
    await nextTick();
    await clickBodyButton('提交报名');
    const mine = hdb.trainingEnrollments[60];
    expect(mine.userId).toBe('U1');
    await vm.cancelEnroll(mine);
    await flushPromises();
    expect(mine.status).toBe('cancelled');
    expect(
      hdb.changeLogs.some(l => l.entity === 'trainingEnrollment' && l.entityId === mine.id && l.field === '取消报名')
    ).toBe(true);
  });
  it('越权（R31/R29）：无 TRN_VIEW 空态；employee 直调签到/完成被拒零写入；授权收回关弹窗；后台精确授权零请求', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set());
    const wrapper = mountPage(Enrollment);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无培训查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    setDemoMode(true);
    setDemoRole('employee');
    await reloadHrData();
    await nextTick();
    const vm = wrapper.vm as any;
    const te1 = hdb.trainingEnrollments.find(e => e.id === 'TE1')!;
    const te2 = hdb.trainingEnrollments.find(e => e.id === 'TE2')!;
    await vm.attend(te1);
    vm.openComplete(te2);
    expect(vm.completing).toBeNull();
    vm.completing = { id: 'TE2', score: 90, credits: 3, certificate: CERT };
    await vm.saveComplete();
    expect(te1.status).toBe('enrolled');
    expect(te2.status).toBe('attended');
    expect(hdb.changeLogs.some(l => l.field === '培训完成')).toBe(false);
    expect(document.body.textContent).toContain('无培训编辑权限');
    // R29：hrAdmin 打开报名/完成弹窗后降 employee → 弹窗关闭（报名模型非本人）。
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openEnroll();
    vm.openComplete(te2);
    await nextTick();
    expect(vm.enrolling).toBeTruthy();
    expect(vm.completing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.enrolling).toBeNull();
    expect(vm.completing).toBeNull();
    // 后台态精确授权：持 TRN_VIEW 无 TRN_EDIT，直调签到/完成被拒零请求。
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.TRN_VIEW]));
    await nextTick();
    await vm.attend(te1);
    vm.completing = { id: 'TE2', score: 90, credits: 3, certificate: CERT };
    await vm.saveComplete();
    expect(hrUpdate).not.toHaveBeenCalled();
  });
  it('后台态报名失败链：syncFailed 不双写重试复用草稿 id（R44）；完成登记经 backendWrite 不本地沉淀', async () => {
    const wrapper = await mountLoaded(Enrollment);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      trainingEnrollment: hdb.trainingEnrollments.map(e => ({ ...e })),
      trainingPlan: hdb.trainingPlans.map(p => ({ ...p })),
      course: hdb.courses.map(c => ({ ...c })),
      employee: hdb.employees.map(e => ({ ...e })),
      dept: hdb.depts.map(d => ({ ...d }))
    };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'trainingEnrollment' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO2', userId: 'U21' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.enrolling).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    // R44：in-flight 窗口内并发进入被拒
    const p1 = vm.saveEnroll();
    const p2 = vm.saveEnroll();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(toasts.value.some(t => t.text === '报名写入进行中')).toBe(true);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId);
    expect(hdb.trainingEnrollments.some(e => e.id === firstId)).toBe(true);
    expect(vm.enrolling).toBeNull();
    // 完成登记后台态：签到→完成经 backendWrite，不本地双写不本地沉淀（联动属后台应用层事务）。
    const logsBefore = hdb.changeLogs.length;
    await vm.attend(hdb.trainingEnrollments.find(e => e.id === 'TE1')!);
    await flushPromises();
    expect(hdb.trainingEnrollments.find(e => e.id === 'TE1')!.status).toBe('attended');
    vm.openComplete(hdb.trainingEnrollments.find(e => e.id === 'TE2')!);
    await nextTick();
    emitForm(wrapper, { score: 76, certificate: CERT });
    await nextTick();
    await clickBodyButton('保存登记');
    expect(hdb.trainingEnrollments.find(e => e.id === 'TE2')!.status).toBe('completed');
    expect(vm.completing).toBeNull();
    expect(hdb.changeLogs.slice(logsBefore)).toHaveLength(0); // 后台态不本地留痕不沉淀
  });
});

describe('培训记录与统计（P3 Task 10，FR-TRN-04 / TC-TRN-03）', () => {
  it('完成记录列表+统计：人均学时/学分（creditsSum）/计划完成率/部门覆盖口径正确', async () => {
    const wrapper = await mountLoaded(Record);
    const vm = wrapper.vm as any;
    // 种子 completed 15 条（j%4==2），覆盖 15 人、6 门课程；学时合计 64、学分合计 31。
    expect(vm.recordRows).toHaveLength(15);
    expect(vm.recordRows.every((r: any) => r.status === 'completed')).toBe(true);
    const stats = vm.stats;
    expect(stats.completedCount).toBe(15);
    expect(stats.people).toBe(15);
    expect(stats.totalHours).toBe(64);
    expect(stats.avgHours).toBe(4.27); // 64/15 round2
    expect(stats.totalCredits).toBe(31);
    expect(stats.totalCredits).toBe(creditsSum(hdb.trainingEnrollments)); // 规则层口径交叉验证
    expect(stats.avgCredits).toBe(2.07); // 31/15 round2
    // 部门覆盖：完成员工部门去重 9 个（D1/D3/D4/D5/D7/D8/D9/D11/D12）。
    expect(stats.deptCovered).toBe(9);
    expect(stats.deptCoverage).toBe(Math.round((9 / hdb.depts.length) * 100 * 100) / 100);
    // 计划完成率（TC-TRN-03）：TP1 六门全完成 100%；TP2 四门零完成 0%。
    const rates = vm.planRates as any[];
    expect(rates[0]).toMatchObject({ id: 'TP1', total: 6, done: 6, rate: 100 });
    expect(rates[1]).toMatchObject({ id: 'TP2', total: 4, done: 0, rate: 0 });
    expect(wrapper.text()).toContain('人均学时');
    expect(wrapper.text()).toContain('4.27');
    expect(wrapper.text()).toContain('100%');
  });
  it('统计随完成登记联动更新；employee 仅本人记录且统计同口径；无 TRN_VIEW 空态', async () => {
    const wrapper = await mountLoaded(Record);
    const vm = wrapper.vm as any;
    // 完成登记联动：新增一条 TP2×CO7 完成记录 → 学分合计 +5、TP2 完成率 25%。
    hdb.trainingEnrollments.push({
      id: 'TE90002',
      planId: 'TP2',
      courseId: 'CO7',
      userId: 'U21',
      status: 'completed',
      score: 90,
      credits: 5,
      certificate: CERT
    });
    await nextTick();
    expect(vm.recordRows).toHaveLength(16);
    expect(vm.stats.totalCredits).toBe(36);
    expect(vm.planRates[1]).toMatchObject({ done: 1, rate: 25 });
    // employee：仅本人完成记录（U1 种子 TE3×CO5 学分 2），统计同口径不泄露全员。
    setDemoRole('employee');
    await nextTick();
    expect(vm.recordRows).toHaveLength(1);
    expect(vm.recordRows[0].userId).toBe('U1');
    expect(vm.stats.totalCredits).toBe(2);
    expect(vm.stats.people).toBe(1);
    expect(vm.stats.avgHours).toBe(2); // CO5 学时 2
    // 无 TRN_VIEW：页面空态不塌陷。
    setDemoMode(false);
    setAuth(false, new Set());
    await nextTick();
    expect(wrapper.text()).toContain('无培训查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
  });
});

// P3-T10 审查 I1：后台态本人隔离实测。selfMock 置非空 userId 后，selfUserId 在 demoMode 翻转时
// 重算读取登录态（selfMock.userId 非响应式，须在 setDemoMode(false) 前置好）。后台数据经 hrList 回填，
// 与演示种子同集，隔离口径纯由 canSeeAll/selfUserId 决定，不依赖数据来源。
describe('培训后台态本人隔离（P3-T10 审查 I1）', () => {
  // 演示种子 → 快照为后台数据源 → 切后台态按登录 userId+精确授权回填 hdb。
  async function setupBackend(userId: string, codes: string[]) {
    await reloadHrData();
    const backendRows: Record<string, any[]> = {
      trainingEnrollment: hdb.trainingEnrollments.map(e => ({ ...e })),
      trainingPlan: hdb.trainingPlans.map(p => ({ ...p })),
      course: hdb.courses.map(c => ({ ...c })),
      employee: hdb.employees.map(e => ({ ...e })),
      dept: hdb.depts.map(d => ({ ...d }))
    };
    vi.mocked(hrList).mockImplementation(async (res: string) => (backendRows[res] ?? []).map(r => ({ ...r })));
    selfMock.userId = userId;
    setAuth(false, new Set(codes));
    setDemoMode(false);
    await reloadHrData();
    return backendRows;
  }

  it('后台态 U2 仅本人可见：enrollRows/recordRows/stats 同口径不泄露全员', async () => {
    await setupBackend('U2', [HR_PERMS.TRN_VIEW]);
    const enroll = mountPage(Enrollment);
    await flushPromises();
    await nextTick();
    const evm = enroll.vm as any;
    // U2 种子三条：TE4 cancelled CO2 / TE5 enrolled CO4 / TE6 attended CO6，无 completed。
    expect(evm.enrollRows).toHaveLength(3);
    expect(evm.enrollRows.every((r: any) => r.userId === 'U2')).toBe(true);
    expect(evm.enrollRows.map((r: any) => r.id).sort()).toEqual(['TE4', 'TE5', 'TE6']);
    // 他人报名不进 DOM（U1 的 TE1 等不可见）。
    expect(enroll.text()).not.toContain('新员工入职培训'); // CO1 仅 U1 等持有，U2 无
    const record = mountPage(Record);
    await flushPromises();
    await nextTick();
    const rvm = record.vm as any;
    expect(rvm.recordRows).toHaveLength(0); // U2 无 completed
    expect(rvm.stats.completedCount).toBe(0);
    expect(rvm.stats.people).toBe(0);
    expect(rvm.stats.totalCredits).toBe(0);
    expect(rvm.stats.totalHours).toBe(0);
    // 计划完成率仅本人可见口径：U2 无完成 → 两计划 done 0，不泄露全员 15 条完成。
    expect(rvm.planRates.every((r: any) => r.done === 0)).toBe(true);
  });

  it('后台态 employee 自助报名落 U2 + 自助取消本人；篡改他人 userId 直调被拒零写入', async () => {
    const backendRows = await setupBackend('U2', [HR_PERMS.TRN_VIEW]);
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      backendRows[res]?.push({ ...payload });
      return {};
    });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    const wrapper = mountPage(Enrollment);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    await clickWrapperButton(wrapper, '我要报名');
    expect(vm.enrolling.userId).toBe('U2'); // 自助报名 userId 强制本人
    // U2 未报 CO1（持有 CO2/CO4/CO6），TP1 全部门适用，CO1 名额 9/10 未满 → 合法。
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO1' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    const created = vi.mocked(hrCreate).mock.calls[0][1] as any;
    expect(created.userId).toBe('U2');
    expect(created.status).toBe('enrolled');
    expect(vm.enrolling).toBeNull();
    expect(hdb.trainingEnrollments.some(e => e.id === created.id && e.userId === 'U2')).toBe(true);
    // 自助取消本人 enrolled 单：经 backendWrite update，不本地双写。
    const mine = hdb.trainingEnrollments.find(e => e.id === created.id)!;
    const logsBefore = hdb.changeLogs.length;
    await vm.cancelEnroll(mine);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect((vi.mocked(hrUpdate).mock.calls[0][1] as any).status).toBe('cancelled');
    expect(hdb.trainingEnrollments.find(e => e.id === created.id)!.status).toBe('cancelled');
    expect(hdb.changeLogs.slice(logsBefore)).toHaveLength(0); // 后台态不本地留痕
    // 残留模型篡改他人 userId：本人门先于数据门拒绝，零额外写入。
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { planId: 'TP1', courseId: 'CO3', userId: 'U1' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('仅可报名本人');
    expect(hrCreate).toHaveBeenCalledTimes(1); // 未新增
  });

  it('后台态未登录（userId 空串）：列表为空不泄露，自助报名被员工门拒零写入', async () => {
    await setupBackend('', [HR_PERMS.TRN_VIEW]);
    const enroll = mountPage(Enrollment);
    await flushPromises();
    await nextTick();
    const evm = enroll.vm as any;
    expect(evm.enrollRows).toHaveLength(0); // 空串不匹配任何 userId
    expect(enroll.findAll('tbody tr')).toHaveLength(0);
    const record = mountPage(Record);
    await flushPromises();
    await nextTick();
    expect((record.vm as any).recordRows).toHaveLength(0);
    expect((record.vm as any).stats.completedCount).toBe(0);
    // 自助报名：userId 空串 → empMap.get('') 不存在 → 员工门拒，不泄露任何报名/他人数据。
    await clickWrapperButton(enroll, '我要报名');
    expect(evm.enrolling.userId).toBe('');
    emitForm(enroll, { planId: 'TP1', courseId: 'CO1' });
    await nextTick();
    await clickBodyButton('提交报名');
    expect(document.body.textContent).toContain('员工不存在或不在职');
    expect(hrCreate).not.toHaveBeenCalled();
    expect(hdb.trainingEnrollments).toHaveLength(60); // 零写入
  });
});
