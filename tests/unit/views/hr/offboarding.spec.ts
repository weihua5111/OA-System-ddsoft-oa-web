// tests/unit/views/hr/offboarding.spec.ts
// 20261115-chenweihua：离职管理页面级契约（TC-CORE-21/22 页面侧 + 前序裁决口径）：
// 交接未完成生效被拒并列明缺项、全勾后生效停用账号+终止合同、生效幂等不重复留痕；
// R31 employee 越权直调生效/提交送审被拒且零写入；R32 后台态状态门与交接门禁先于 backendWrite 路由；
// 交接清单逐项勾选写回（抽屉 sections select 本地编辑 + 审批后 NCheckbox 面板走 backendWrite/update）；
// 新建即存草稿并开抽屉（含交接清单）。
// R39-R41 修复用例：后台态连续勾选防丢失更新（乐观写+回填后按 id 重解析）、updateHandover 越权被拒、
// 附件保存后只读名称列表、草稿态交接清单添加/删除项（演示落真源 + 后台 backendWrite/update 同口径）。
// 测试侧兜底与 onboarding.spec.ts 先例同口径：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、mock useAuth 截断 import 链（perms.ts→auth store→@/router）、attachTo 清理（R4）。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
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
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrList, hrUpdate } from '@/service/api/hr';
import Offboarding from '@/views/hr/core/offboarding.vue';
import HrDocDrawer from '@/views/hr/components/hr-doc-drawer.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: vi.fn() }) }));
// R32 用例需后台态鉴权放行以隔离权限门、专验状态门/交接门禁次序；默认 false 与先例一致。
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
  NCard,
  NCheckbox,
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
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  authMock.allow = false;
});

function mountOffboarding() {
  const host = mount(defineComponent({ name: 'OffboardingHost', render: () => h(Offboarding) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(host);
  return host.findComponent(Offboarding);
}
function wrapperButton(wrapper: ReturnType<typeof mountOffboarding>, text: string) {
  return wrapper.findAll('button').find(b => b.text() === text);
}
// 抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位（textContent 需 trim）。
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}
async function mountLoaded() {
  await reloadHrData();
  const wrapper = mountOffboarding();
  await flushPromises();
  await nextTick();
  return wrapper;
}

describe('离职管理', () => {
  it('交接未完成时生效被拒并提示缺项（TC-CORE-21）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const before = emp.empStatus;
    const r = (wrapper.vm as any).doEffect(doc);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('工作交接');
    // 零写入：档案状态/单据状态不变，错误提示列出缺项
    expect(emp.empStatus).toBe(before);
    expect(doc.status).toBe('approved');
    await nextTick();
    expect(document.body.textContent).toContain('交接未完成');
  });
  it('全部勾选后生效成功（TC-CORE-22）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    doc.handover.forEach((x: any) => {
      x.done = true;
    });
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const contract = hdb.contracts.find(c => c.userId === doc.userId)!;
    const r = (wrapper.vm as any).doEffect(doc);
    expect(r.ok).toBe(true);
    expect(doc.status).toBe('effected');
    expect(emp.empStatus).toBe('left');
    expect(emp.accountActive).toBe(false);
    expect(emp.leaveReason).toBe(doc.type);
    expect(contract.contractStatus).toBe('terminated');
  });
  it('生效幂等：已生效单重复生效不追加留痕', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'effected';
    const logsBefore = hdb.changeLogs.length;
    const r = (wrapper.vm as any).doEffect(doc);
    expect(r.ok).toBe(true);
    expect(r.msg).toContain('已生效');
    expect(hdb.changeLogs.length).toBe(logsBefore);
    expect(doc.status).toBe('effected');
  });
  it('employee 角色无生效入口，直调生效被拒且零写入（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountOffboarding();
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('tbody button').some(b => b.text() === '生效')).toBe(false);
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    doc.handover.forEach((x: any) => {
      x.done = true;
    });
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const before = emp.empStatus;
    const r = (wrapper.vm as any).doEffect(doc);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('无离职生效权限');
    expect(emp.empStatus).toBe(before);
    expect(doc.status).toBe('approved');
  });
  it('employee 点「提交送审」被拒：状态不变并提示无权限（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountOffboarding();
    await flushPromises();
    await nextTick();
    toasts.value = [];
    const doc = hdb.offboardings[0]; // draft
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    await clickBodyButton('提交送审');
    expect(doc.status).toBe('draft');
    expect(document.body.textContent).toContain('无离职单据操作权限');
  });
  it('后台态状态门先于路由：draft 单拒绝且不发出 hrUpdate（R32）', async () => {
    const wrapper = await mountLoaded();
    toasts.value = [];
    const doc = hdb.offboardings[1]; // draft
    authMock.allow = true;
    setDemoMode(false);
    vi.mocked(hrUpdate).mockClear();
    const r = (wrapper.vm as any).doEffect(doc);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(r.ok).toBe(false);
    expect(doc.status).toBe('draft');
    expect(r.msg).toContain('仅已审批通过的离职单可生效');
    setDemoMode(true);
  });
  it('后台态交接门禁先于路由：交接未完成不发出 hrUpdate（R32）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'approved'; // 交接仍全未完成
    authMock.allow = true;
    setDemoMode(false);
    vi.mocked(hrUpdate).mockClear();
    const r = (wrapper.vm as any).doEffect(doc);
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('交接未完成');
    expect(doc.status).toBe('approved');
    setDemoMode(true);
  });
  it('审批后交接面板逐项勾选写回，全勾后可生效', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    // 面板渲染逐项 NCheckbox（4 项），审批后可编辑； scoped 到 NCard 面板，排除列表选择列内置勾选框
    expect(wrapper.findComponent(NCard).findAllComponents(NCheckbox)).toHaveLength(doc.handover.length);
    await (wrapper.vm as any).updateHandover(0, true);
    expect(doc.handover[0].done).toBe(true);
    expect(doc.handover[1].done).toBe(false);
    doc.handover.forEach((x: any) => {
      x.done = true;
    });
    const r = (wrapper.vm as any).doEffect(doc);
    expect(r.ok).toBe(true);
  });
  it('审批后交接勾选走 backendWrite/update（后台态路由）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    authMock.allow = true;
    setDemoMode(false);
    vi.mocked(hrUpdate).mockClear();
    await (wrapper.vm as any).updateHandover(0, true);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(hrUpdate).mock.calls[0][1] as any;
    expect(payload.handover[0].done).toBe(true);
    setDemoMode(true);
  });
  it('新建离职单：草稿即存入库并开抽屉，含交接清单与发起候选排除在途单', async () => {
    const wrapper = await mountLoaded();
    const btn = wrapperButton(wrapper, '新建离职单');
    expect(btn).toBeTruthy();
    // 种子两条离职单（U151/U152）在途，发起候选须排除；选一名无在途单的在职员工
    const candidate = hdb.employees.find(
      e => (e.empStatus === 'regular' || e.empStatus === 'probation') && !hdb.offboardings.some(o => o.userId === e.id)
    )!;
    (wrapper.vm as any).setCreateUser(candidate.id);
    await (wrapper.vm as any).onCreate();
    await flushPromises();
    await nextTick();
    expect(hdb.offboardings).toHaveLength(3);
    const draft = hdb.offboardings[2];
    expect(draft.status).toBe('draft');
    expect(draft.userId).toBe(candidate.id);
    expect(draft.handover).toHaveLength(4);
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(true);
    expect(document.body.textContent).toContain('交接清单');
  });
  it('抽屉编辑态交接清单经 sections select 写回 doc.handover', async () => {
    const wrapper = await mountLoaded();
    const candidate = hdb.employees.find(
      e => (e.empStatus === 'regular' || e.empStatus === 'probation') && !hdb.offboardings.some(o => o.userId === e.id)
    )!;
    (wrapper.vm as any).setCreateUser(candidate.id);
    await (wrapper.vm as any).onCreate();
    await flushPromises();
    await nextTick();
    const draft = hdb.offboardings[2];
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    const model = { ...(form.props('modelValue') as Record<string, any>), handoverDone_0: '1' };
    form.vm.$emit('update:modelValue', model);
    await nextTick();
    expect(draft.handover[0].done).toBe(true);
    expect(draft.handover[1].done).toBe(false);
  });
  it('后台态连续勾选不丢失更新：第二次 payload 保留已确认项，回填后面板跟随新真源（R39）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    authMock.allow = true;
    setDemoMode(false);
    vi.mocked(hrUpdate).mockClear();
    // 模拟后端持久化：hrUpdate 落库、hrList 回填最新行（reloadDataset 整数组替换）；
    // 第二次写入时后端另有人确认了第 3 项，验证回填后面板以新真源为准而非旧行引用。
    let saved: any = null;
    let writes = 0;
    vi.mocked(hrUpdate).mockImplementation(async (_res, payload) => {
      writes += 1;
      saved = JSON.parse(JSON.stringify(payload));
      if (writes === 2) saved.handover[2].done = true;
    });
    vi.mocked(hrList).mockImplementation(async () => (saved ? [saved] : []));
    await (wrapper.vm as any).updateHandover(0, true);
    await flushPromises();
    await (wrapper.vm as any).updateHandover(1, true);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(2);
    const second = vi.mocked(hrUpdate).mock.calls[1][1] as any;
    expect(second.handover[0].done).toBe(true);
    expect(second.handover[1].done).toBe(true);
    await nextTick();
    expect(hdb.offboardings[0].handover[2].done).toBe(true);
    // 面板进度来自 current——若仍指旧行会显示 2/4，跟随新真源才是 3/4
    expect(wrapper.findComponent(NCard).text()).toContain('已完成 3/4 项');
    vi.mocked(hrUpdate).mockReset();
    vi.mocked(hrList).mockResolvedValue([]);
    setDemoMode(true);
  });
  it('employee 直调 updateHandover 被拒：零写入且面板禁用（R31）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountOffboarding();
    await flushPromises();
    await nextTick();
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    await (wrapper.vm as any).updateHandover(0, true);
    expect(doc.handover[0].done).toBe(false);
    const boxes = wrapper.findComponent(NCard).findAllComponents(NCheckbox);
    expect(boxes).toHaveLength(doc.handover.length);
    expect(boxes.every(c => c.props('disabled'))).toBe(true);
  });
  it('新建单含附件保存后只读显示名称（R40）', async () => {
    const wrapper = await mountLoaded();
    const candidate = hdb.employees.find(
      e => (e.empStatus === 'regular' || e.empStatus === 'probation') && !hdb.offboardings.some(o => o.userId === e.id)
    )!;
    (wrapper.vm as any).setCreateUser(candidate.id);
    await (wrapper.vm as any).onCreate();
    await flushPromises();
    await nextTick();
    const draft = hdb.offboardings[2];
    const form = wrapper.findComponent(HrForm);
    const model = {
      ...(form.props('modelValue') as Record<string, any>),
      lastWorkDate: '2026-12-31',
      attachments: [{ name: '离职申请书.pdf', url: 'demo://离职申请书.pdf' }]
    };
    form.vm.$emit('update:modelValue', model);
    await nextTick();
    expect(draft.attachments).toHaveLength(1);
    await clickBodyButton('提交送审');
    expect(draft.status).toBe('pending');
    expect(document.body.textContent).toContain('离职申请书.pdf');
  });
  it('草稿态交接面板添加项：长度+1 落真源，逐项删除还原（R41）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[1]; // draft
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    const before = doc.handover.length;
    const card = wrapper.findComponent(NCard);
    const inputs = card.findAll('input[type="text"]');
    expect(inputs).toHaveLength(2);
    await inputs[0].setValue('门禁卡回收');
    await inputs[1].setValue('行政');
    const addBtn = card.findAll('button').find(b => b.text() === '添加项');
    expect(addBtn).toBeTruthy();
    await addBtn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(doc.handover).toHaveLength(before + 1);
    expect(doc.handover[before]).toMatchObject({ item: '门禁卡回收', owner: '行政', done: false });
    expect(hdb.offboardings[1].handover).toHaveLength(before + 1);
    expect(card.text()).toContain('门禁卡回收');
    const delBtns = card.findAll('button').filter(b => b.text() === '删除');
    expect(delBtns).toHaveLength(before + 1);
    await delBtns[before].trigger('click');
    await flushPromises();
    await nextTick();
    expect(doc.handover).toHaveLength(before);
    expect(doc.handover.some(x => x.item === '门禁卡回收')).toBe(false);
  });
  it('草稿态添加项走 backendWrite/update：payload 含新项且回填后面板跟随新行（R41）', async () => {
    const wrapper = await mountLoaded();
    const doc = hdb.offboardings[1]; // draft
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    authMock.allow = true;
    setDemoMode(false);
    vi.mocked(hrUpdate).mockClear();
    let saved: any = null;
    vi.mocked(hrUpdate).mockImplementation(async (_res, payload) => {
      saved = JSON.parse(JSON.stringify(payload));
    });
    vi.mocked(hrList).mockImplementation(async () => (saved ? [saved] : []));
    const before = doc.handover.length;
    const card = wrapper.findComponent(NCard);
    const inputs = card.findAll('input[type="text"]');
    await inputs[0].setValue('门禁卡回收');
    await inputs[1].setValue('行政');
    await card
      .findAll('button')
      .find(b => b.text() === '添加项')!
      .trigger('click');
    await flushPromises();
    await nextTick();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(hrUpdate).mock.calls[0][1] as any;
    expect(payload.handover).toHaveLength(before + 1);
    expect(payload.handover[before]).toMatchObject({ item: '门禁卡回收', owner: '行政', done: false });
    expect(hdb.offboardings[0].id).toBe(doc.id);
    expect(wrapper.findComponent(NCard).text()).toContain('门禁卡回收');
    vi.mocked(hrUpdate).mockReset();
    vi.mocked(hrList).mockResolvedValue([]);
    setDemoMode(true);
  });
});
