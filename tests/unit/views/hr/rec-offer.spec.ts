// tests/unit/views/hr/rec-offer.spec.ts
// 20261116-chenweihua：Offer 管理页面级契约（P3 Task 6，FR-REC-05）：Offer CRUD（候选人/职位/职级/
// 薪资掩码/入职日/有效期，岗位随职位关联需求真源推导）；状态机 draft→pending→sent→accepted/rejected/
// expired（审批预留 approve/back 走 REC_APPROVE）；expireDate 门（过期不可接受，自动标记过期并沉淀）；
// 接受→入职联动与拒绝/过期→人才沉淀经 talent-effects（本文件验页面接线，联动细节见 talent-effects.spec）；
// R49 薪资掩码双侧含编辑态闭合（posting.vue 先例）；R31 写入口越权零写入、R29 授权收回关弹窗、
// R44 in-flight 并发守卫、后台态 syncFailed 失败链可重试且草稿 id 复用。
// 测试侧兜底（组件本体不背，同 rec-candidate.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例 allow/codes 放行）；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 经验），还原真 Transition。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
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
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hrAcceptOffer } from '@/service/api/hr-actions';
import * as authModule from '@/hooks/business/auth';
import Offer from '@/views/hr/recruit/offer.vue';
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
// B4-T2：Offer 专用动作端点替身（accept/deposit/action；hrEffect 为 source.ts 传递依赖）。
vi.mock('@/service/api/hr-actions', () => ({
  hrEffect: vi.fn().mockResolvedValue(undefined),
  hrAcceptOffer: vi.fn().mockResolvedValue({ message: '已接受', onboardingId: 'OB9' }),
  hrDepositOffer: vi.fn().mockResolvedValue(undefined),
  hrOfferAction: vi.fn().mockResolvedValue(undefined)
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
// 后台态鉴权可控且响应式：默认拒绝；allow=true 全放行或 codes 精确授予。状态用 vue ref 承载：
// 页面 canView/canEdit computed 在求值期读 hasAuth，授权变更须触发失效重算（pay-social 先例）。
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
  const host = mount(defineComponent({ name: 'RecOfferHost', render: () => h(page) }), {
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

// CA20 无种子 Offer（种子 OFR1-8→CA2-CA9）；日期取远未来固定串，任何运行日都在有效期门内；
// 薪资特征值 13579 避开种子 9000-13000 与日期数字同形（rec-demand 掩码用例经验）。
const NEW_OFFER = {
  candidateId: 'CA20',
  postingId: 'JP1',
  levelId: 'L3',
  salary: 13579,
  entryDate: '2099-12-20',
  expireDate: '2099-12-10'
};

describe('Offer 管理（P3 Task 6，FR-REC-05）', () => {
  it('演示态装载 8 条 Offer：候选人/岗位/职级/薪资/状态渲染，hrAdmin 薪资明文可见', async () => {
    const wrapper = await mountLoaded(Offer);
    expect(hdb.offers).toHaveLength(8);
    expect(wrapper.findAll('tbody tr')).toHaveLength(8);
    const rows = (wrapper.vm as any).offerRows as any[];
    expect(rows[0].candidateName).toBe(hdb.candidates.find(c => c.id === 'CA2')!.name);
    expect(rows[3].salaryText).toBe('12000'); // OFR4
    expect(rows[3].statusText).toBe('已接受');
    expect(rows[5].statusText).toBe('已过期');
    expect(wrapper.text()).toContain('12000');
  });
  it('展示掩码（R49）：deptManager 无 SALARY_VIEW 薪资列「授权可见」，明文不进列表', async () => {
    await reloadHrData();
    setDemoRole('deptManager');
    const wrapper = mountPage(Offer);
    await flushPromises();
    await nextTick();
    const rows = (wrapper.vm as any).offerRows as any[];
    expect(rows.every(r => r.salaryText === '授权可见')).toBe(true);
    expect(wrapper.text()).not.toContain('12000');
    expect(wrapper.text()).not.toContain('9000');
  });
  it('新建 Offer：草稿 id 一次生成+岗位随职位需求推导+留痕薪资掩码', async () => {
    const wrapper = await mountLoaded(Offer);
    await clickWrapperButton(wrapper, '新建 Offer');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_OFFER);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.offers).toHaveLength(9);
    const added = hdb.offers[8];
    expect(added.id).toBe(draftId);
    expect(added.status).toBe('draft');
    expect(added.candidateId).toBe('CA20');
    expect(added.postId).toBe('P7'); // JP1→RD1 需求岗位真源，不另建第二份口径
    expect(added.levelId).toBe('L3');
    expect(added.salary).toBe(13579);
    expect(added.processInstanceId).toBe('');
    const log = hdb.changeLogs.find(l => l.entity === 'offer' && l.entityId === added.id && l.field === '新增')!;
    expect(log.after).toContain('****');
    expect(log.after).not.toContain('13579'); // 薪资明文不进变更台账（R49 写入侧）
    expect(vm.editing).toBeNull();
  });
  it('数据门：不存在候选人/职位/职级/孤儿职位需求/坏薪资/坏日期/有效期晚于入职日拒保存零写入', async () => {
    const wrapper = await mountLoaded(Offer);
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...NEW_OFFER, candidateId: 'CA999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('候选人不存在');
    emitForm(wrapper, { ...NEW_OFFER, postingId: 'JP999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('职位不存在');
    emitForm(wrapper, { ...NEW_OFFER, levelId: 'L999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('职级不存在');
    // 孤儿职位（关联需求不存在）：岗位推导无真源，拒绝
    hdb.jobPostings.push({
      id: 'JPX',
      demandId: 'RD999',
      title: '孤儿职位',
      jd: '',
      requirements: '',
      salaryMin: 0,
      salaryMax: 0,
      location: '',
      channel: '内推',
      status: 'open'
    });
    emitForm(wrapper, { ...NEW_OFFER, postingId: 'JPX' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('职位关联需求不存在');
    emitForm(wrapper, { ...NEW_OFFER, salary: -1 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('薪资须为非负有效数字');
    // NaN 只能残留模型构造（NInputNumber 清空产 null 走必填门）；直调后复位避免非法值进入渲染。
    Object.assign(vm.editing, { salary: Number.NaN });
    const pending = vm.saveOffer();
    vm.editing.salary = 13579;
    await pending;
    await nextTick();
    expect(document.body.textContent).toContain('薪资须为非负有效数字');
    emitForm(wrapper, { ...NEW_OFFER, salary: null });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('Offer 薪资必填'); // 必填门先于数据门
    emitForm(wrapper, { ...NEW_OFFER, entryDate: '2099-13-40' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('入职日须为有效日期');
    // 坏日期用数值越界串（非数值串会让 NDatePicker tsOf 产 Invalid Date 渲染崩溃，interview 先例同口径）
    emitForm(wrapper, { ...NEW_OFFER, expireDate: '2099-13-40' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('有效期须为有效日期');
    emitForm(wrapper, { ...NEW_OFFER, expireDate: '2099-12-25' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('有效期不得晚于入职日');
    expect(hdb.offers).toHaveLength(8);
  });
  it('编辑草稿：薪资/有效期写回真源+留痕；非草稿拒绝编辑', async () => {
    const wrapper = await mountLoaded(Offer);
    const vm = wrapper.vm as any;
    const ofr1 = hdb.offers.find(o => o.id === 'OFR1')!;
    vm.openEdit(ofr1);
    await nextTick();
    expect(vm.editing.salary).toBe(9000);
    emitForm(wrapper, { salary: 9500, entryDate: '2099-12-20', expireDate: '2099-11-30' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.offers).toHaveLength(8);
    expect(ofr1.salary).toBe(9500);
    expect(ofr1.entryDate).toBe('2099-12-20');
    expect(ofr1.expireDate).toBe('2099-11-30');
    expect(ofr1.status).toBe('draft');
    expect(hdb.changeLogs.some(l => l.entity === 'offer' && l.entityId === 'OFR1' && l.field === '编辑')).toBe(true);
    vm.openEdit(hdb.offers.find(o => o.id === 'OFR2')!); // pending
    await nextTick();
    expect(vm.editing).toBeNull();
    expect(document.body.textContent).toContain('仅草稿状态可编辑');
  });
  it('编辑态薪资掩码闭合（R49，posting 先例）：无 SALARY_VIEW 字段隐藏模型不拷明文，保存保真源；收回即清/重授补回；新建拒绝', async () => {
    const wrapper = await mountLoaded(Offer);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT]));
    await nextTick();
    const vm = wrapper.vm as any;
    const ofr1 = hdb.offers.find(o => o.id === 'OFR1')!;
    vm.openEdit(ofr1);
    await nextTick();
    expect(vm.editing.salary).toBeNull(); // 明文不入模型
    expect(document.body.textContent).not.toContain('Offer 薪资'); // 字段整体隐藏
    // 后台态保存：hrUpdate payload 薪资保留真源原值（null 占位不得回流覆盖）
    const backendRows: Record<string, any[]> = { offer: hdb.offers.map(o => ({ ...o })) };
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    emitForm(wrapper, { entryDate: '2099-12-20', expireDate: '2099-11-30' });
    await nextTick();
    await clickBodyButton('保存');
    const updateCall = vi.mocked(hrUpdate).mock.calls.find(c => c[0] === 'offer')!;
    expect((updateCall[1] as any).salary).toBe(9000);
    // 弹窗存续期授权变更：重授按 id 从真源补回，收回即清明文
    vm.openEdit(hdb.offers.find(o => o.id === 'OFR1')!);
    await nextTick();
    expect(vm.editing.salary).toBeNull();
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    expect(vm.editing.salary).toBe(9000);
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT]));
    await nextTick();
    expect(vm.editing.salary).toBeNull();
    // 新建无真源可保值且薪资必填：明确拒绝（模型注入明文也不吃）
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_OFFER);
    await nextTick();
    await clickBodyButton('保存');
    expect(toasts.value.some(t => t.type === 'error' && t.text.includes('无薪资查看权限，不能新建 Offer'))).toBe(true);
    expect(vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'offer')).toHaveLength(0);
  });
  it('状态机全链：draft 送审→审批发放→接受联动建档；拒绝/过期沉淀人才库；终态拒一切迁移', async () => {
    const wrapper = await mountLoaded(Offer);
    const vm = wrapper.vm as any;
    const ofr1 = hdb.offers.find(o => o.id === 'OFR1')!; // draft，CA2
    await vm.offerAction(ofr1, 'submit');
    expect(ofr1.status).toBe('pending');
    await vm.offerAction(ofr1, 'approve');
    expect(ofr1.status).toBe('sent');
    await vm.offerAction(ofr1, 'accept');
    expect(ofr1.status).toBe('accepted');
    // 接受→入职联动（talent-effects 接线）：candidateId 真源生成待入职
    expect(hdb.onboardings).toHaveLength(6);
    const ob = hdb.onboardings.find(o => o.candidateId === 'CA2')!;
    expect(ob.salary).toBe(ofr1.salary);
    expect(ob.deptId).toBe('D5'); // JP1→RD1
    expect(ob.plannedEntryDate).toBe(ofr1.entryDate);
    const statusLog = hdb.changeLogs.find(
      l => l.entity === 'offer' && l.entityId === 'OFR1' && l.field === '状态' && l.after === 'accepted'
    )!;
    expect(statusLog.before).toBe('sent');
    // 拒绝：OFR3 sent→rejected，CA4 已沉淀 TL7 → 同步+跟进不新建
    const ofr3 = hdb.offers.find(o => o.id === 'OFR3')!;
    await vm.offerAction(ofr3, 'reject');
    expect(ofr3.status).toBe('rejected');
    expect(hdb.talents).toHaveLength(8);
    expect(hdb.talents.find(t => t.id === 'TL7')!.follows.some(f => f.text.includes('Offer 拒绝'))).toBe(true);
    // 过期：OFR7 sent→expired，CA8 未沉淀 → 新建回填
    const ofr7 = hdb.offers.find(o => o.id === 'OFR7')!;
    await vm.offerAction(ofr7, 'expire');
    expect(ofr7.status).toBe('expired');
    expect(hdb.talents).toHaveLength(9);
    expect(hdb.candidates.find(c => c.id === 'CA8')!.talentId).toBeTruthy();
    // 终态拒一切迁移零留痕
    for (const action of ['submit', 'approve', 'back', 'accept', 'reject', 'expire'] as const) {
      await vm.offerAction(ofr1, action);
      await vm.offerAction(ofr3, action);
      await vm.offerAction(ofr7, action);
    }
    expect(ofr1.status).toBe('accepted');
    expect(ofr3.status).toBe('rejected');
    expect(ofr7.status).toBe('expired');
    expect(hdb.onboardings).toHaveLength(6);
    expect(hdb.talents).toHaveLength(9);
  });
  it('过期门：expireDate 已过的 sent Offer 不可接受，自动标记过期并沉淀，零入职写入', async () => {
    const wrapper = await mountLoaded(Offer);
    const vm = wrapper.vm as any;
    const ofr3 = hdb.offers.find(o => o.id === 'OFR3')!; // sent，CA4
    ofr3.expireDate = '2000-01-01';
    await vm.offerAction(ofr3, 'accept');
    expect(ofr3.status).toBe('expired');
    expect(hdb.onboardings).toHaveLength(5);
    expect(hdb.talents.find(t => t.id === 'TL7')!.follows.some(f => f.text.includes('Offer 过期'))).toBe(true);
    expect(toasts.value.some(t => t.type === 'warning' && t.text.includes('已过有效期'))).toBe(true);
    const log = hdb.changeLogs.find(l => l.entity === 'offer' && l.entityId === 'OFR3' && l.field === '状态')!;
    expect(log.before).toBe('sent');
    expect(log.after).toBe('expired');
  });
  it('审批预留权限门：approve/back 走 REC_APPROVE，deptManager/仅 REC_EDIT 均被拦零迁移', async () => {
    const wrapper = await mountLoaded(Offer);
    const vm = wrapper.vm as any;
    const ofr2 = hdb.offers.find(o => o.id === 'OFR2')!; // pending
    setDemoRole('deptManager');
    await nextTick();
    await vm.offerAction(ofr2, 'approve');
    expect(ofr2.status).toBe('pending');
    expect(toasts.value.some(t => t.text === '无招聘审批权限')).toBe(true);
    await vm.offerAction(
      hdb.offers.find(o => o.id === 'OFR3')!,
      'accept'
    );
    expect(hdb.offers.find(o => o.id === 'OFR3')!.status).toBe('sent');
    expect(toasts.value.some(t => t.text === '无招聘编辑权限')).toBe(true);
    // 后台态仅 REC_VIEW+REC_EDIT（无 REC_APPROVE）：approve/back 同被拦
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT]));
    await nextTick();
    await vm.offerAction(ofr2, 'approve');
    await vm.offerAction(ofr2, 'back');
    expect(ofr2.status).toBe('pending');
    expect(vi.mocked(hrUpdate).mock.calls.filter(c => c[0] === 'offer')).toHaveLength(0);
  });
  it('删除：仅草稿可删+撤销恢复（R42 降权撤销被拦）；非草稿禁删', async () => {
    const wrapper = await mountLoaded(Offer);
    const vm = wrapper.vm as any;
    await vm.removeOffer(hdb.offers.find(o => o.id === 'OFR2')!); // pending
    await flushPromises();
    expect(hdb.offers).toHaveLength(8);
    expect(document.body.textContent).toContain('仅草稿状态可删除');
    const ofr1 = hdb.offers.find(o => o.id === 'OFR1')!;
    await vm.removeOffer(ofr1);
    await flushPromises();
    expect(hdb.offers).toHaveLength(7);
    expect(hdb.changeLogs.some(l => l.entity === 'offer' && l.entityId === 'OFR1' && l.field === '删除')).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.offers).toHaveLength(8);
    expect(hdb.offers.some(o => o.id === 'OFR1')).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'offer' && l.entityId === 'OFR1' && l.field === '撤销删除')).toBe(
      true
    );
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await vm.removeOffer(hdb.offers.find(o => o.id === 'OFR1')!);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.entity === 'offer' && l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.offers.some(o => o.id === 'OFR1')).toBe(false);
    expect(hdb.changeLogs.filter(l => l.entity === 'offer' && l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无页面可见性与写入口（R31/R29）；deptManager 只读无写入口', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Offer);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无招聘查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口，均被权限门拒绝且零写入
    vm.editing = { ...NEW_OFFER };
    await vm.saveOffer();
    await vm.offerAction(
      hdb.offers.find(o => o.id === 'OFR3')!,
      'accept'
    );
    await vm.removeOffer(hdb.offers.find(o => o.id === 'OFR1')!);
    expect(hdb.offers).toHaveLength(8);
    expect(hdb.offers.find(o => o.id === 'OFR3')!.status).toBe('sent');
    expect(hdb.onboardings).toHaveLength(5);
    expect(hdb.talents).toHaveLength(8);
    expect(document.body.textContent).toContain('无招聘编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCreate();
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.editing).toBeNull();
    // deptManager：REC_VIEW 只读，列表可见但无新建按钮，直调保存被拒
    setDemoRole('deptManager');
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(8);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建 Offer')).toBe(false);
    vm.editing = { ...NEW_OFFER };
    await vm.saveOffer();
    expect(hdb.offers).toHaveLength(8);
  });
  it('后台态新建失败链：syncFailed 不本地双写，重试复用草稿 id；成功经后台回填不本地留痕', async () => {
    const wrapper = await mountLoaded(Offer);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { offer: hdb.offers.map(o => ({ ...o })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'offer' && failOnce) {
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
    const draftId = vm.editing.id;
    emitForm(wrapper, NEW_OFFER);
    await nextTick();
    await clickBodyButton('保存');
    expect(vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'offer')).toHaveLength(1);
    expect(vm.editing).toBeTruthy(); // 失败保留弹窗可重试
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    const calls = vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'offer');
    expect(calls).toHaveLength(2);
    expect((calls[1][1] as any).id).toBe(draftId); // 草稿 id 一次生成重试复用
    expect(hdb.offers.some(o => o.id === draftId)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'offer')).toBe(false); // 后台态不本地留痕
  });
  it('后台态接受：走 accept 专用端点（入职投影后端联动），不本地双写不本地留痕（B4-T2）', async () => {
    const wrapper = await mountLoaded(Offer);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { offer: hdb.offers.map(o => ({ ...o })) };
    vi.mocked(hrAcceptOffer).mockImplementation(async (id: string) => {
      const row = backendRows.offer.find(o => o.id === id);
      if (row) row.status = 'accepted';
      return { message: '已接受 Offer', onboardingId: 'OB9' };
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    await vm.offerAction(
      hdb.offers.find(o => o.id === 'OFR3')!,
      'accept'
    );
    await flushPromises();
    expect(hrAcceptOffer).toHaveBeenCalledWith('OFR3');
    expect(hrUpdate).not.toHaveBeenCalled(); // 不再走通用 CRUD 编排
    expect(hdb.offers.find(o => o.id === 'OFR3')!.status).toBe('accepted'); // 经回填呈现
    expect(hdb.onboardings.find(o => o.candidateId === 'CA4')).toBeUndefined(); // 不本地双写
    expect(hdb.changeLogs.some(l => l.entity === 'offer' || l.entity === 'onboarding' || l.entity === 'talent')).toBe(
      false
    );
    vi.mocked(hrAcceptOffer).mockReset().mockResolvedValue({ message: '已接受', onboardingId: 'OB9' });
  });
  it('后台态 in-flight 守卫拒绝并发保存（R44）', async () => {
    const wrapper = await mountLoaded(Offer);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { offer: hdb.offers.map(o => ({ ...o })) };
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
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
    emitForm(wrapper, NEW_OFFER);
    await nextTick();
    const p1 = vm.saveOffer();
    const p2 = vm.saveOffer(); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'offer')).toHaveLength(1);
    expect(toasts.value.some(t => t.text === 'Offer 写入进行中')).toBe(true);
  });
});
