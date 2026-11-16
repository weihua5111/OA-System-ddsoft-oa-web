// tests/unit/views/hr/perf-plan.spec.ts
// 20261116-chenweihua：绩效指标库 + 考核方案页面级契约（P3 Task 7，同任务两页合测，FR-PER-01/02 / TC-PER-01）：
// 指标 CRUD（定义/口径/数据来源 manual|system|okr/权重范围/适用序列）/被方案引用指标禁删；
// 方案 CRUD（周期/适用部门多选/KPI 模板行项目 indicatorId+weight）/validateWeights 合计 100 校验
// （含 >2 位小数 100.014 拒绝——消费 T2 审查 Minor-1 修复后的规则层）/强制分布 gradeRatios 配置门/
// 状态机 draft→active→closed（启用前权重+分布双门，审批预留 processInstanceId 恒空）/被任务引用方案禁删；
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 失败链可重试且草稿 id 复用。
// I1（P3-T7 审查裁决）：库/方案维护是全局配置动作——演示态写门收窄 hrAdmin（deptManager 持 PERF_EDIT 仍拒，
// 该码留给 Task 8 本部门 managerScore 消费），后台态仍按码走；deptManager 负向直调写入口零写入零请求。
// 测试侧兜底（组件本体不背，同 rec-demand.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例 allow/codes 放行）；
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
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import Indicator from '@/views/hr/performance/indicator.vue';
import Plan from '@/views/hr/performance/plan.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

// 测试替身导出 setAuthMock（真模块无此导出，cast 取用避免 TS2305）。
const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
// 后台态鉴权可控且响应式：默认拒绝；allow=true 全放行或 codes 精确授予（pay-social 先例）。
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
  NTooltip
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoMode(true);
  setDemoRole('hrAdmin');
  setAuth(false, null);
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  toasts.value = [];
  setAuth(false, null);
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
  vi.mocked(hrUpdate).mockReset();
  vi.mocked(hrRemove).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PerfPlanHost', render: () => h(page) }), {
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

const NEW_INDICATOR = {
  name: '交付及时率（测试）',
  definition: '按承诺日期交付的需求占比（测试口径）。',
  dataSource: 'system',
  weightMin: 5,
  weightMax: 50,
  sequence: '技术'
};
// 与种子 PP1 同构的强制分布（合计 100）；KPI 权重 60+40=100 且均在指标权重范围内
// （PI1 范围 5~60、PI2 范围 10~60）。
const GRADE_RATIOS = [
  { grade: 'S', ratio: 10 },
  { grade: 'A', ratio: 20 },
  { grade: 'B', ratio: 40 },
  { grade: 'C', ratio: 20 },
  { grade: 'D', ratio: 10 }
];
const NEW_PLAN = {
  name: '半年度考核（测试）',
  cycle: 'halfYear',
  scopeDeptIds: ['D5'],
  items: [
    { indicatorId: 'PI1', weight: 60 },
    { indicatorId: 'PI2', weight: 40 }
  ],
  gradeRatios: GRADE_RATIOS.map(r => ({ ...r }))
};

describe('绩效指标库（P3 Task 7，FR-PER-01）', () => {
  it('演示态装载 12 条种子指标并渲染名称/数据来源/权重范围/序列；方案引用计数投影', async () => {
    const wrapper = await mountLoaded(Indicator);
    expect(hdb.perfIndicators).toHaveLength(12);
    expect(wrapper.findAll('tbody tr')).toHaveLength(12);
    expect(wrapper.text()).toContain('业绩目标');
    expect(wrapper.text()).toContain('手工'); // PI1 manual
    expect(wrapper.text()).toContain('5~60'); // PI1 权重范围
    const rows = (wrapper.vm as any).indicatorRows as any[];
    expect(rows[0].refCount).toBe(2); // PI1 被 PP1/PP2 引用
    expect(rows[3].refCount).toBe(1); // PI4 仅 PP1
    expect(rows[4].refCount).toBe(0); // PI5 无引用
  });
  it('新建指标：草稿 id 打开弹窗一次生成，落库+留痕', async () => {
    const wrapper = await mountLoaded(Indicator);
    await clickWrapperButton(wrapper, '新建指标');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_INDICATOR);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.perfIndicators).toHaveLength(13);
    const added = hdb.perfIndicators[12];
    expect(added.id).toBe(draftId);
    expect(added.name).toBe('交付及时率（测试）');
    expect(added.dataSource).toBe('system');
    expect(added.weightMin).toBe(5);
    expect(added.weightMax).toBe(50);
    expect(added.sequence).toBe('技术');
    expect(
      hdb.changeLogs.some(l => l.entity === 'perfIndicator' && l.entityId === added.id && l.field === '新增')
    ).toBe(true);
    expect(vm.editing).toBeNull();
  });
  it('数据门：重名/NaN/负数/超 100/下限高于上限拒保存零写入', async () => {
    const wrapper = await mountLoaded(Indicator);
    await clickWrapperButton(wrapper, '新建指标');
    const vm = wrapper.vm as any;
    emitForm(wrapper, { ...NEW_INDICATOR, name: '业绩目标' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.perfIndicators).toHaveLength(12);
    expect(document.body.textContent).toContain('指标名称已存在');
    emitForm(wrapper, NEW_INDICATOR);
    await nextTick();
    // NaN 只能残留模型构造（NInputNumber 清空产 null 由 required 拦）；直调后复位避免非法值进入渲染。
    Object.assign(vm.editing, { weightMin: Number.NaN });
    const pending = vm.saveIndicator();
    vm.editing.weightMin = 5;
    await pending;
    await nextTick();
    expect(document.body.textContent).toContain('权重范围须为 0~100 的有效数字');
    for (const bad of [
      { weightMin: -1, weightMax: 50 },
      { weightMin: 5, weightMax: 101 },
      { weightMin: 5, weightMax: 0 }
    ]) {
      emitForm(wrapper, bad);
      await nextTick();
      await clickBodyButton('保存');
      expect(document.body.textContent).toContain('权重范围须为 0~100 的有效数字');
    }
    emitForm(wrapper, { weightMin: 50, weightMax: 20 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('权重下限不得高于上限');
    expect(hdb.perfIndicators).toHaveLength(12);
  });
  it('编辑指标：按 id 写回真源不新增+留痕前后值', async () => {
    const wrapper = await mountLoaded(Indicator);
    const vm = wrapper.vm as any;
    const pi5 = hdb.perfIndicators.find(x => x.id === 'PI5')!;
    vm.openEdit(pi5);
    await nextTick();
    expect(vm.editing.name).toBe('团队协作');
    emitForm(wrapper, { name: '团队协作（修订）', weightMax: 45 });
    await nextTick();
    await clickBodyButton('保存');
    expect(pi5.name).toBe('团队协作（修订）');
    expect(pi5.weightMax).toBe(45);
    expect(hdb.perfIndicators).toHaveLength(12);
    const log = hdb.changeLogs.find(l => l.entity === 'perfIndicator' && l.entityId === 'PI5' && l.field === '编辑')!;
    expect(log.before).toContain('团队协作');
    expect(log.after).toContain('团队协作（修订）');
    expect(log.after).toContain('45');
    expect(vm.editing).toBeNull();
  });
  it('引用禁删：PI1 被方案引用删除被拒；新建无引用指标删除+撤销恢复（R42 降权撤销被拦）', async () => {
    const wrapper = await mountLoaded(Indicator);
    const vm = wrapper.vm as any;
    await vm.removeIndicator(hdb.perfIndicators.find(x => x.id === 'PI1')!);
    await flushPromises();
    expect(hdb.perfIndicators).toHaveLength(12);
    expect(document.body.textContent).toContain('被 2 个方案引用，禁止删除');
    expect(hdb.changeLogs.some(l => l.entity === 'perfIndicator' && l.field === '删除')).toBe(false);
    // 新建无引用指标 → 删除 + 撤销
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_INDICATOR);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.perfIndicators[12];
    await vm.removeIndicator(added);
    await flushPromises();
    expect(hdb.perfIndicators).toHaveLength(12);
    expect(
      hdb.changeLogs.some(l => l.entity === 'perfIndicator' && l.entityId === added.id && l.field === '删除')
    ).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.perfIndicators).toHaveLength(13);
    expect(hdb.perfIndicators[12].id).toBe(added.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'perfIndicator' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await vm.removeIndicator(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.perfIndicators.some(x => x.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('越权（R31/R29）：无 PERF_VIEW 页面空态；employee 只读无写入口；授权收回关弹窗', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set());
    const wrapper = mountPage(Indicator);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无绩效查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    // employee 持 PERF_VIEW（本人绩效查看）：列表可见但无写入口。
    // 后台段 hrList 空响应已清空 hdb，切回演示态须重新播种（setDemoMode 只切开关不装载）。
    setDemoMode(true);
    setDemoRole('employee');
    await reloadHrData();
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(12);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建指标')).toBe(false);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口，均被权限门拒绝且零写入
    vm.editing = { ...NEW_INDICATOR };
    await vm.saveIndicator();
    await vm.removeIndicator(hdb.perfIndicators.find(x => x.id === 'PI5')!);
    expect(hdb.perfIndicators).toHaveLength(12);
    expect(document.body.textContent).toContain('无绩效编辑权限');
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
    const wrapper = await mountLoaded(Indicator);
    setDemoRole('deptManager');
    await nextTick();
    // PERF_VIEW 守卫不收：列表可见，但库维护写入口全部隐藏。
    expect(wrapper.findAll('tbody tr')).toHaveLength(12);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建指标')).toBe(false);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '编辑')).toBe(false);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    vm.openEdit(hdb.perfIndicators.find(x => x.id === 'PI5')!);
    expect(vm.editing).toBeNull();
    // 残留模型直调写入口：权限门先于数据门，零写入零请求（PI5 无引用，排除引用禁删干扰）。
    vm.editing = { ...NEW_INDICATOR };
    await vm.saveIndicator();
    await vm.removeIndicator(hdb.perfIndicators.find(x => x.id === 'PI5')!);
    expect(hdb.perfIndicators).toHaveLength(12);
    expect(hrCreate).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrRemove).not.toHaveBeenCalled();
    expect(hdb.changeLogs.some(l => l.entity === 'perfIndicator')).toBe(false);
    expect(document.body.textContent).toContain('无绩效编辑权限');
    // R42 撤销同口径：hrAdmin 删除后 toast 存续期切 deptManager，撤销闭包复核拦截零恢复零留痕。
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_INDICATOR);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.perfIndicators[12];
    await vm.removeIndicator(added);
    await flushPromises();
    setDemoRole('deptManager');
    await nextTick();
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.perfIndicators.some(x => x.id === added.id)).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'perfIndicator' && l.field === '撤销删除')).toBe(false);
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
    const wrapper = await mountLoaded(Indicator);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { perfIndicator: hdb.perfIndicators.map(x => ({ ...x })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'perfIndicator' && failOnce) {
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
    emitForm(wrapper, NEW_INDICATOR);
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    // R44：第一跑 in-flight 窗口内并发进入被拒
    const p1 = vm.saveIndicator();
    const p2 = vm.saveIndicator();
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(toasts.value.some(t => t.text === '指标写入进行中')).toBe(true);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId); // 草稿 id 一次生成重试复用
    expect(hdb.perfIndicators.some(x => x.id === firstId)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'perfIndicator')).toBe(false); // 后台态不本地留痕
  });
});

describe('考核方案（P3 Task 7，FR-PER-02 / TC-PER-01）', () => {
  it('演示态装载 2 条种子方案并渲染周期/范围/权重合计/分布/状态；PP2 权重 90 校验靶标记', async () => {
    const wrapper = await mountLoaded(Plan);
    expect(hdb.perfPlans).toHaveLength(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    expect(wrapper.text()).toContain('季度'); // PP1 quarter
    expect(wrapper.text()).toContain('启用中'); // PP1 active
    expect(wrapper.text()).toContain('S10/A20/B40/C20/D10');
    const rows = (wrapper.vm as any).planRows as any[];
    expect(rows[0].weightSum).toBe(100);
    expect(rows[0].weightOk).toBe(true);
    expect(rows[1].weightSum).toBe(90);
    expect(rows[1].weightOk).toBe(false);
    expect(rows[1].weightText).toContain('90');
    expect(rows[1].weightText).toContain('≠100');
  });
  it('新建方案：草稿 id 一次生成，行项目/分布/适用部门落库 draft+留痕，审批预留 processInstanceId 恒空', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建方案');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    expect(vm.planPreview).toContain('权重合计 100');
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(3);
    const added = hdb.perfPlans[2];
    expect(added.id).toBe(draftId);
    expect(added.status).toBe('draft');
    expect(added.cycle).toBe('halfYear');
    expect(added.scopeDeptIds).toEqual(['D5']);
    expect(added.items).toEqual(NEW_PLAN.items);
    expect(added.gradeRatios).toEqual(GRADE_RATIOS);
    expect(added.processInstanceId).toBe('');
    const log = hdb.changeLogs.find(l => l.entity === 'perfPlan' && l.entityId === added.id && l.field === '新增')!;
    expect(log.after).toContain('业绩目标×60');
    expect(log.after).toContain('S10%');
    expect(vm.editing).toBeNull();
  });
  it('权重校验（TC-PER-01）：合计 90 拒保存零写入；100.014（>2 位小数）拒绝；补到 100 放行', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建方案');
    const vm = wrapper.vm as any;
    emitForm(wrapper, {
      ...NEW_PLAN,
      items: [
        { indicatorId: 'PI1', weight: 60 },
        { indicatorId: 'PI2', weight: 30 }
      ]
    });
    await nextTick();
    expect(vm.planPreview).toContain('权重合计 90');
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(2);
    expect(document.body.textContent).toContain('权重合计 90，须为 100');
    expect(vm.editing).toBeTruthy();
    // >2 位小数：raw 100.014 超容差，不得被 round2 先行放宽（T2 审查 Minor-1 修复口径）
    emitForm(wrapper, {
      items: [
        { indicatorId: 'PI1', weight: 50.007 },
        { indicatorId: 'PI2', weight: 50.007 }
      ]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(2);
    expect(document.body.textContent).toContain('权重合计 100.01，须为 100');
    emitForm(wrapper, { items: NEW_PLAN.items });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(3);
  });
  it('权重容差边界：99.99 合格放行（容差 0.01 含等号）', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建方案');
    emitForm(wrapper, {
      ...NEW_PLAN,
      items: [
        { indicatorId: 'PI1', weight: 59.99 },
        { indicatorId: 'PI2', weight: 40 }
      ]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(3);
    expect(hdb.perfPlans[2].items[0].weight).toBe(59.99);
  });
  it('分布配置门：比例合计≠100/空等级名/重复等级/NaN 比例拒保存；修正放行', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建方案');
    const vm = wrapper.vm as any;
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    emitForm(wrapper, { gradeRatios: GRADE_RATIOS.map(r => ({ ...r, ratio: r.grade === 'D' ? 0 : r.ratio })) });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(2);
    expect(document.body.textContent).toContain('强制分布比例合计 90，须为 100');
    emitForm(wrapper, { gradeRatios: [{ grade: '', ratio: 100 }] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('等级名称必填');
    emitForm(wrapper, {
      gradeRatios: [
        { grade: 'S', ratio: 50 },
        { grade: 'S', ratio: 50 }
      ]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('等级重复：S');
    // NaN 残留模型直调（同指标页口径），直调后复位避免非法值进入渲染
    emitForm(wrapper, { gradeRatios: GRADE_RATIOS.map(r => ({ ...r })) });
    await nextTick();
    vm.editing.gradeRatios[0].ratio = Number.NaN;
    const pending = vm.savePlan();
    vm.editing.gradeRatios[0].ratio = 10;
    await pending;
    await nextTick();
    expect(document.body.textContent).toContain('比例须为 0~100 的有效数字');
    expect(hdb.perfPlans).toHaveLength(2);
    await clickBodyButton('保存');
    expect(hdb.perfPlans).toHaveLength(3);
  });
  it('行项目与范围门：指标不存在/重复指标/权重超指标范围/权重非正/适用部门空或不存在拒保存', async () => {
    const wrapper = await mountLoaded(Plan);
    await clickWrapperButton(wrapper, '新建方案');
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    emitForm(wrapper, { items: [{ indicatorId: 'PI999', weight: 100 }] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('指标不存在');
    emitForm(wrapper, {
      items: [
        { indicatorId: 'PI1', weight: 50 },
        { indicatorId: 'PI1', weight: 50 }
      ]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('指标重复：业绩目标');
    emitForm(wrapper, {
      items: [
        { indicatorId: 'PI1', weight: 70 },
        { indicatorId: 'PI2', weight: 30 }
      ]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('超出指标权重范围 5~60');
    emitForm(wrapper, {
      items: [
        { indicatorId: 'PI1', weight: 0 },
        { indicatorId: 'PI2', weight: 100 }
      ]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('权重须为大于 0 的有效数字');
    emitForm(wrapper, { items: NEW_PLAN.items, scopeDeptIds: [] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('适用部门必选');
    emitForm(wrapper, { scopeDeptIds: ['D999'] });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('部门不存在');
    expect(hdb.perfPlans).toHaveLength(2);
  });
  it('编辑草稿：PP2 补权重写回真源不新增+留痕；非草稿 PP1 拒绝编辑', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    const pp2 = hdb.perfPlans.find(p => p.id === 'PP2')!;
    vm.openEdit(pp2);
    await nextTick();
    expect(vm.editing.items).toHaveLength(3);
    expect(vm.editing.scopeDeptIds).toEqual(['D4', 'D5']);
    emitForm(wrapper, { items: [...pp2.items.map(x => ({ ...x })), { indicatorId: 'PI4', weight: 10 }] });
    await nextTick();
    await clickBodyButton('保存');
    expect(pp2.items).toHaveLength(4);
    expect(pp2.items[3]).toEqual({ indicatorId: 'PI4', weight: 10 });
    expect(hdb.perfPlans).toHaveLength(2);
    const log = hdb.changeLogs.find(l => l.entity === 'perfPlan' && l.entityId === 'PP2' && l.field === '编辑')!;
    expect(log.before).toContain('业绩目标×40');
    expect(log.after).toContain('客户满意度×10');
    vm.openEdit(hdb.perfPlans.find(p => p.id === 'PP1')!);
    await nextTick();
    expect(vm.editing).toBeNull();
    expect(document.body.textContent).toContain('仅草稿状态可编辑');
  });
  it('状态机：draft→active→closed 留痕；启用前权重门（PP2 合计 90 拒启用）；非法迁移拒绝', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    const pp2 = hdb.perfPlans.find(p => p.id === 'PP2')!;
    await vm.planAction(pp2, 'activate');
    expect(pp2.status).toBe('draft');
    expect(document.body.textContent).toContain('权重合计 90，须为 100 才能启用');
    // 补齐权重后启用
    vm.openEdit(pp2);
    await nextTick();
    emitForm(wrapper, { items: [...pp2.items.map(x => ({ ...x })), { indicatorId: 'PI4', weight: 10 }] });
    await nextTick();
    await clickBodyButton('保存');
    await vm.planAction(pp2, 'close'); // draft 不允许直接关闭
    expect(pp2.status).toBe('draft');
    expect(document.body.textContent).toContain('不允许');
    await vm.planAction(pp2, 'activate');
    expect(pp2.status).toBe('active');
    await vm.planAction(pp2, 'activate'); // active 不允许再启用
    expect(pp2.status).toBe('active');
    await vm.planAction(pp2, 'close');
    expect(pp2.status).toBe('closed');
    await vm.planAction(pp2, 'activate'); // closed 终态
    expect(pp2.status).toBe('closed');
    const logs = hdb.changeLogs.filter(l => l.entity === 'perfPlan' && l.entityId === 'PP2' && l.field === '状态');
    expect(logs).toHaveLength(2);
    expect(logs[0].before).toBe('draft');
    expect(logs[0].after).toBe('active');
    expect(logs[1].after).toBe('closed');
  });
  it('引用禁删：非草稿拒删；草稿被任务引用拒删；无引用草稿删除+撤销恢复', async () => {
    const wrapper = await mountLoaded(Plan);
    const vm = wrapper.vm as any;
    await vm.removePlan(hdb.perfPlans.find(p => p.id === 'PP1')!);
    await flushPromises();
    expect(hdb.perfPlans).toHaveLength(2);
    expect(document.body.textContent).toContain('仅草稿状态可删除');
    // 新建草稿方案 → 挂一条任务引用 → 拒删
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.perfPlans[2];
    hdb.perfTasks.push({
      id: 'PT90001',
      planId: added.id,
      userId: 'E1',
      period: '2026-H2',
      items: [],
      selfScore: 0,
      managerScore: 0,
      grade: '',
      status: 'pending',
      okrRef: ''
    });
    await vm.removePlan(added);
    await flushPromises();
    expect(hdb.perfPlans).toHaveLength(3);
    expect(document.body.textContent).toContain('被 1 个考核任务引用，禁止删除');
    expect(hdb.changeLogs.some(l => l.entity === 'perfPlan' && l.field === '删除')).toBe(false);
    // 解除引用后删除 + 撤销
    hdb.perfTasks.pop();
    await vm.removePlan(added);
    await flushPromises();
    expect(hdb.perfPlans).toHaveLength(2);
    expect(hdb.changeLogs.some(l => l.entity === 'perfPlan' && l.entityId === added.id && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.perfPlans).toHaveLength(3);
    expect(hdb.perfPlans[2].id).toBe(added.id);
    expect(hdb.changeLogs.some(l => l.entity === 'perfPlan' && l.entityId === added.id && l.field === '撤销删除')).toBe(
      true
    );
  });
  it('越权（R31/R29）：无 PERF_VIEW 页面空态；employee 只读直调写入口零写入；授权收回关弹窗', async () => {
    await reloadHrData();
    setDemoMode(false);
    setAuth(false, new Set());
    const wrapper = mountPage(Plan);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无绩效查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    // 后台段空响应已清空 hdb，切回演示态须重新播种（setDemoMode 只切开关不装载）。
    setDemoMode(true);
    setDemoRole('employee');
    await reloadHrData();
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建方案')).toBe(false);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    vm.editing = { ...NEW_PLAN };
    await vm.savePlan();
    await vm.planAction(
      hdb.perfPlans.find(p => p.id === 'PP2')!,
      'activate'
    );
    await vm.removePlan(hdb.perfPlans.find(p => p.id === 'PP2')!);
    expect(hdb.perfPlans).toHaveLength(2);
    expect(hdb.perfPlans.find(p => p.id === 'PP2')!.status).toBe('draft');
    expect(document.body.textContent).toContain('无绩效编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.editing).toBeNull();
    // 后台态精确授权：持 PERF_VIEW 无 PERF_EDIT，直调保存被拒零请求
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PERF_VIEW]));
    await nextTick();
    vm.editing = { ...NEW_PLAN };
    await vm.savePlan();
    expect(hrCreate).not.toHaveBeenCalled();
  });
  it('方案维护收窄（I1）：deptManager 只读，直调 save/remove/planAction 零写入零请求；撤销复核；收回关弹窗', async () => {
    const wrapper = await mountLoaded(Plan);
    setDemoRole('deptManager');
    await nextTick();
    // PERF_VIEW 守卫不收：列表可见，但方案维护写入口（新建/编辑/启用/关闭/删除）全部隐藏。
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    for (const text of ['新建方案', '编辑', '启用', '关闭', '删除']) {
      expect(
        wrapper.findAll('button').some((b: any) => b.text() === text),
        `按钮「${text}」应隐藏`
      ).toBe(false);
    }
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    vm.openEdit(hdb.perfPlans.find(p => p.id === 'PP2')!);
    expect(vm.editing).toBeNull();
    // 残留模型直调写入口：权限门先于数据/状态门（PP2 权重 90 靶不得先触发权重提示），零写入零请求。
    vm.editing = { ...NEW_PLAN };
    await vm.savePlan();
    await vm.removePlan(hdb.perfPlans.find(p => p.id === 'PP2')!);
    await vm.planAction(
      hdb.perfPlans.find(p => p.id === 'PP2')!,
      'activate'
    );
    await vm.planAction(
      hdb.perfPlans.find(p => p.id === 'PP1')!,
      'close'
    );
    expect(hdb.perfPlans).toHaveLength(2);
    expect(hdb.perfPlans.find(p => p.id === 'PP2')!.status).toBe('draft');
    expect(hdb.perfPlans.find(p => p.id === 'PP1')!.status).toBe('active');
    expect(hrCreate).not.toHaveBeenCalled();
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hrRemove).not.toHaveBeenCalled();
    expect(hdb.changeLogs.some(l => l.entity === 'perfPlan')).toBe(false);
    expect(document.body.textContent).toContain('无绩效编辑权限');
    expect(document.body.textContent).not.toContain('权重合计 90，须为 100 才能启用');
    // R42 撤销同口径：hrAdmin 删除草稿后 toast 存续期切 deptManager，撤销闭包复核拦截零恢复零留痕。
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_PLAN);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.perfPlans[2];
    await vm.removePlan(added);
    await flushPromises();
    setDemoRole('deptManager');
    await nextTick();
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.perfPlans.some(p => p.id === added.id)).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'perfPlan' && l.field === '撤销删除')).toBe(false);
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
  it('后台态新建失败链：syncFailed 不本地双写，弹窗保留重试成功且草稿 id 复用', async () => {
    const wrapper = await mountLoaded(Plan);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { perfPlan: hdb.perfPlans.map(p => ({ ...p })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'perfPlan' && failOnce) {
        failOnce = false;
        throw new Error('backend down');
      }
      backendRows[res]?.push({ ...payload });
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
    expect(hdb.perfPlans.some(p => p.id === firstId)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'perfPlan')).toBe(false); // 后台态不本地留痕
  });
  it('后台态状态流转经 backendWrite 不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(Plan);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { perfPlan: hdb.perfPlans.map(p => ({ ...p })) };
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
    const pp1 = hdb.perfPlans.find(p => p.id === 'PP1')!;
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.planAction(pp1, 'close');
    const p2 = vm.planAction(pp1, 'close'); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '方案写入进行中')).toBe(true);
    expect(hdb.perfPlans.find(p => p.id === 'PP1')!.status).toBe('closed');
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'perfPlan')).toHaveLength(0);
  });
});
