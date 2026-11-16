// tests/unit/views/hr/rec-demand.spec.ts
// 20261116-chenweihua：招聘需求 + 职位发布页面级契约（P3 Task 4，同任务两页合测，FR-REC-01/02 / TC-REC-03）：
// 需求 CRUD（dept/post/headcount/deadline/reason）/编制余量校验消费 P0 headcountCheck（超编 overReason 必填）/
// 状态机 draft→pending→recruiting→closed（审批预留 REC_APPROVE 门）/驳回退回草稿/被职位引用需求禁删；
// 职位 CRUD（关联需求/JD/要求/薪资范围/地点/渠道）/open→paused→closed 状态门/薪资范围 SALARY_VIEW 双侧掩码
// （R49：展示列「授权可见」+留痕 maskSalary+编辑态闭合——无 SALARY_VIEW 弹窗无明文、保存保原薪资、新建拒绝）/
// 被面试或 Offer 引用职位禁删；
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 失败链可重试且草稿 id 复用。
// 测试侧兜底（组件本体不背，同 pay-social.spec.ts 先例）：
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
import Demand from '@/views/hr/recruit/demand.vue';
import Posting from '@/views/hr/recruit/posting.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { headcountUsage } from '@/views/hr/demo/logic';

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
  const host = mount(defineComponent({ name: 'RecDemandHost', render: () => h(page) }), {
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

// D5/P7 编制余量内（种子 RD1 同组合）；D4/P5 编制 count=5，需求 10 人无论在职几何必超编（种子 RD5 同靶）。
const NEW_DEMAND = {
  deptId: 'D5',
  postId: 'P7',
  headcount: 1,
  deadline: '2026-12-31',
  reason: '扩编补员（测试）',
  overReason: ''
};
const OVER_DEMAND = {
  deptId: 'D4',
  postId: 'P5',
  headcount: 10,
  deadline: '2026-12-31',
  reason: '新项目集中用人（测试）',
  overReason: ''
};
// 薪资特征值避开与种子 8000-16000 区间/日期数字同形（pay-structure 掩码用例经验）。
const NEW_POSTING = {
  demandId: 'RD1',
  title: '高级前端工程师（测试）',
  jd: '负责前端架构与组件体系建设（测试 JD）。',
  requirements: '本科及以上学历，5 年以上经验（测试要求）。',
  salaryMin: 13579,
  salaryMax: 24680,
  location: '上海',
  channel: '内推'
};

describe('招聘需求（P3 Task 4，FR-REC-01 / TC-REC-03）', () => {
  it('演示态装载 5 条种子需求并渲染部门/岗位/人数/状态；RD5 超编特批标记', async () => {
    const wrapper = await mountLoaded(Demand);
    expect(hdb.recruitDemands).toHaveLength(5);
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    const d5 = hdb.depts.find(d => d.id === 'D5')!;
    expect(wrapper.text()).toContain(d5.name);
    expect(wrapper.text()).toContain('超编特批'); // RD5 overReason 非空投影
    expect(wrapper.text()).toContain('招聘中'); // RD1 recruiting
    const rows = (wrapper.vm as any).demandRows as any[];
    expect(rows[0].deptName).toBe(d5.name);
    expect(rows[0].postName).toBe(hdb.posts.find(p => p.id === 'P7')!.name);
  });
  it('新建需求（编制余量内）：草稿落库+留痕+余量预览，草稿 id 打开弹窗一次生成', async () => {
    const wrapper = await mountLoaded(Demand);
    const usage = headcountUsage(hdb.headcounts, hdb.employees, { deptId: 'D5', postId: 'P7' });
    expect(usage.count - usage.onboard).toBeGreaterThanOrEqual(1); // 种子前提：余量内
    await clickWrapperButton(wrapper, '新建需求');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.id;
    expect(draftId).toBeTruthy();
    emitForm(wrapper, NEW_DEMAND);
    await nextTick();
    expect(vm.demandPreview).toContain('余量');
    await clickBodyButton('保存');
    expect(hdb.recruitDemands).toHaveLength(6);
    const added = hdb.recruitDemands[5];
    expect(added.id).toBe(draftId);
    expect(added.status).toBe('draft');
    expect(added.deptId).toBe('D5');
    expect(added.postId).toBe('P7');
    expect(added.headcount).toBe(1);
    expect(added.overReason).toBe('');
    expect(added.processInstanceId).toBe('');
    expect(added.createBy).toBe('HR');
    expect(added.createTime).toBeTruthy();
    expect(
      hdb.changeLogs.some(l => l.entity === 'recruitDemand' && l.entityId === added.id && l.field === '新增')
    ).toBe(true);
    expect(vm.editing).toBeNull();
  });
  it('超编校验（TC-REC-03）：超编无 overReason 拒保存零写入，补理由放行', async () => {
    const wrapper = await mountLoaded(Demand);
    const usage = headcountUsage(hdb.headcounts, hdb.employees, { deptId: 'D4', postId: 'P5' });
    expect(usage.count).toBe(5); // 种子编制口径
    const over = usage.onboard + 10 - usage.count;
    expect(over).toBeGreaterThan(0);
    await clickWrapperButton(wrapper, '新建需求');
    const vm = wrapper.vm as any;
    emitForm(wrapper, OVER_DEMAND);
    await nextTick();
    expect(vm.demandPreview).toContain(`超编 ${over}`);
    await clickBodyButton('保存');
    expect(hdb.recruitDemands).toHaveLength(5);
    expect(document.body.textContent).toContain('须填写超编理由');
    expect(vm.editing).toBeTruthy();
    emitForm(wrapper, { overReason: '总经理办公会特批（测试）' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.recruitDemands).toHaveLength(6);
    expect(hdb.recruitDemands[5].overReason).toBe('总经理办公会特批（测试）');
  });
  it('数据门：NaN/0/负数/小数人数、坏 deadline、不存在部门岗位拒保存零写入', async () => {
    const wrapper = await mountLoaded(Demand);
    await clickWrapperButton(wrapper, '新建需求');
    const vm = wrapper.vm as any;
    emitForm(wrapper, NEW_DEMAND);
    await nextTick();
    // NaN 只能残留模型构造（NInputNumber 清空产 null 由 required 拦）；直调后复位避免非法值进入渲染。
    for (const bad of [Number.NaN, 0, -1, 1.5]) {
      Object.assign(vm.editing, { headcount: bad });
      const pending = vm.saveDemand();
      vm.editing.headcount = 1;
      await pending;
      await nextTick();
      expect(hdb.recruitDemands).toHaveLength(5);
      expect(document.body.textContent).toContain('人数须为正整数');
    }
    emitForm(wrapper, { deadline: '2026-13-40' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.recruitDemands).toHaveLength(5);
    expect(document.body.textContent).toContain('期望到岗日须为有效日期');
    emitForm(wrapper, { ...NEW_DEMAND, deptId: 'D999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('部门不存在');
    emitForm(wrapper, { ...NEW_DEMAND, postId: 'P999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('岗位不存在');
    expect(hdb.recruitDemands).toHaveLength(5);
  });
  it('编辑草稿需求：写回真源不新增+留痕前后值；非草稿拒绝编辑；改到超编组合仍被校验', async () => {
    const wrapper = await mountLoaded(Demand);
    const vm = wrapper.vm as any;
    const rd3 = hdb.recruitDemands.find(d => d.id === 'RD3')!;
    vm.openEdit(rd3);
    await nextTick();
    expect(vm.editing.headcount).toBe(3);
    emitForm(wrapper, { headcount: 2, reason: '旺季扩编调整（测试）' });
    await nextTick();
    await clickBodyButton('保存');
    expect(rd3.headcount).toBe(2);
    expect(hdb.recruitDemands).toHaveLength(5);
    const log = hdb.changeLogs.find(l => l.entity === 'recruitDemand' && l.entityId === 'RD3' && l.field === '编辑')!;
    expect(log.before).toContain('3人');
    expect(log.after).toContain('2人');
    // 非草稿（RD1 recruiting）拒绝编辑
    vm.openEdit(hdb.recruitDemands.find(d => d.id === 'RD1')!);
    await nextTick();
    expect(vm.editing).toBeNull();
    expect(document.body.textContent).toContain('仅草稿状态可编辑');
    // 编辑改到超编组合（D4/P5×10）且无 overReason → 仍被编制校验拒绝
    vm.openEdit(rd3);
    await nextTick();
    emitForm(wrapper, { deptId: 'D4', postId: 'P5', headcount: 10 });
    await nextTick();
    await clickBodyButton('保存');
    expect(rd3.deptId).toBe('D8');
    expect(document.body.textContent).toContain('须填写超编理由');
  });
  it('状态机：draft→pending→recruiting→closed 全链留痕；非法迁移拒绝；驳回退回草稿', async () => {
    const wrapper = await mountLoaded(Demand);
    const vm = wrapper.vm as any;
    const rd3 = hdb.recruitDemands.find(d => d.id === 'RD3')!;
    await vm.demandAction(rd3, 'submit');
    expect(rd3.status).toBe('pending');
    await vm.demandAction(rd3, 'close'); // pending 不允许直接关闭
    expect(rd3.status).toBe('pending');
    expect(document.body.textContent).toContain('不允许');
    await vm.demandAction(rd3, 'approve');
    expect(rd3.status).toBe('recruiting');
    await vm.demandAction(rd3, 'submit'); // recruiting 不允许再提交
    expect(rd3.status).toBe('recruiting');
    await vm.demandAction(rd3, 'close');
    expect(rd3.status).toBe('closed');
    await vm.demandAction(rd3, 'approve'); // closed 终态
    expect(rd3.status).toBe('closed');
    // 成功迁移恰 3 笔（submit/approve/close），非法迁移零留痕
    const logs = hdb.changeLogs.filter(l => l.entity === 'recruitDemand' && l.entityId === 'RD3' && l.field === '状态');
    expect(logs).toHaveLength(3);
    expect(logs[0].before).toBe('draft');
    expect(logs[0].after).toBe('pending');
    // 驳回：RD2 pending → draft（审批预留，演示态 HR 直接确认）
    const rd2 = hdb.recruitDemands.find(d => d.id === 'RD2')!;
    await vm.demandAction(rd2, 'reject');
    expect(rd2.status).toBe('draft');
  });
  it('审批权限门（REC_APPROVE 预留）：持 REC_VIEW+REC_EDIT 无 REC_APPROVE，审批/驳回被拒零写入', async () => {
    const wrapper = await mountLoaded(Demand);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT]));
    await nextTick();
    const vm = wrapper.vm as any;
    const rd2 = hdb.recruitDemands.find(d => d.id === 'RD2')!;
    await vm.demandAction(rd2, 'approve');
    await vm.demandAction(rd2, 'reject');
    expect(rd2.status).toBe('pending');
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('无招聘审批权限');
  });
  it('引用禁删：RD3 被职位引用删除被拒；新建无引用需求删除+撤销恢复（R42 降权撤销被拦）', async () => {
    const wrapper = await mountLoaded(Demand);
    const vm = wrapper.vm as any;
    expect(hdb.jobPostings.some(p => p.demandId === 'RD3')).toBe(true);
    await vm.removeDemand(hdb.recruitDemands.find(d => d.id === 'RD3')!);
    await flushPromises();
    expect(hdb.recruitDemands).toHaveLength(5);
    expect(document.body.textContent).toContain('个职位引用，禁止删除');
    expect(hdb.changeLogs.some(l => l.entity === 'recruitDemand' && l.field === '删除')).toBe(false);
    // 新建无引用需求 → 删除 + 撤销
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_DEMAND);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.recruitDemands[5];
    await vm.removeDemand(added);
    await flushPromises();
    expect(hdb.recruitDemands).toHaveLength(5);
    expect(
      hdb.changeLogs.some(l => l.entity === 'recruitDemand' && l.entityId === added.id && l.field === '删除')
    ).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.recruitDemands).toHaveLength(6);
    expect(hdb.recruitDemands[5].id).toBe(added.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'recruitDemand' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await vm.removeDemand(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.recruitDemands.some(d => d.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无页面可见性与写入口（R31/R29）；deptManager 只读无写入口', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Demand);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无招聘查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口，均被权限门拒绝且零写入
    vm.editing = { ...NEW_DEMAND };
    await vm.saveDemand();
    await vm.demandAction(
      hdb.recruitDemands.find(d => d.id === 'RD3')!,
      'submit'
    );
    await vm.removeDemand(hdb.recruitDemands.find(d => d.id === 'RD3')!);
    expect(hdb.recruitDemands).toHaveLength(5);
    expect(hdb.recruitDemands.find(d => d.id === 'RD3')!.status).toBe('draft');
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
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建需求')).toBe(false);
    vm.editing = { ...NEW_DEMAND };
    await vm.saveDemand();
    expect(hdb.recruitDemands).toHaveLength(5);
  });
  it('后台态新建失败链：syncFailed 不本地双写，弹窗保留重试成功且草稿 id 复用', async () => {
    const wrapper = await mountLoaded(Demand);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { recruitDemand: hdb.recruitDemands.map(d => ({ ...d })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'recruitDemand' && failOnce) {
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
    emitForm(wrapper, NEW_DEMAND);
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(2);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId); // 草稿 id 一次生成重试复用
    expect(hdb.recruitDemands.some(d => d.id === firstId)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'recruitDemand')).toBe(false); // 后台态不本地留痕
  });
  it('后台态状态流转经 backendWrite 不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(Demand);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { recruitDemand: hdb.recruitDemands.map(d => ({ ...d })) };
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
    const rd3 = hdb.recruitDemands.find(d => d.id === 'RD3')!;
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.demandAction(rd3, 'submit');
    const p2 = vm.demandAction(rd3, 'submit'); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '需求写入进行中')).toBe(true);
    expect(hdb.recruitDemands.find(d => d.id === 'RD3')!.status).toBe('pending');
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'recruitDemand')).toHaveLength(0);
  });
});

describe('职位发布（P3 Task 4，FR-REC-02）', () => {
  it('演示态装载 5 条职位并渲染标题/关联需求/地点/渠道/薪资范围（hrAdmin 明文）', async () => {
    const wrapper = await mountLoaded(Posting);
    expect(hdb.jobPostings).toHaveLength(5);
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    expect(wrapper.text()).toContain('8000~12000'); // JP1 薪资范围明文
    expect(wrapper.text()).toContain('北京');
    const rows = (wrapper.vm as any).postingRows as any[];
    const d5 = hdb.depts.find(d => d.id === 'D5')!;
    expect(rows[0].demandText).toContain(d5.name);
    expect(rows[0].salaryText).toBe('8000~12000');
  });
  it('新建职位：关联需求落库 open+留痕薪资掩码（R49 写入侧）', async () => {
    const wrapper = await mountLoaded(Posting);
    await clickWrapperButton(wrapper, '新建职位');
    const vm = wrapper.vm as any;
    expect(vm.editing.id).toBeTruthy(); // 草稿 id 打开弹窗一次生成
    emitForm(wrapper, NEW_POSTING);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.jobPostings).toHaveLength(6);
    const added = hdb.jobPostings[5];
    expect(added.demandId).toBe('RD1');
    expect(added.status).toBe('open');
    expect(added.salaryMin).toBe(13579);
    expect(added.salaryMax).toBe(24680);
    const log = hdb.changeLogs.find(l => l.entity === 'jobPosting' && l.entityId === added.id && l.field === '新增')!;
    expect(log.after).toContain('薪资****~****');
    expect(log.after).not.toContain('13579');
    expect(vm.editing).toBeNull();
  });
  it('薪资门：下限>上限/NaN/负数/不存在需求拒保存零写入', async () => {
    const wrapper = await mountLoaded(Posting);
    await clickWrapperButton(wrapper, '新建职位');
    const vm = wrapper.vm as any;
    emitForm(wrapper, NEW_POSTING);
    await nextTick();
    emitForm(wrapper, { salaryMin: 24680, salaryMax: 13579 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.jobPostings).toHaveLength(5);
    expect(document.body.textContent).toContain('薪资下限不得高于上限');
    // NaN 残留模型直调（同需求页口径），直调后复位避免非法值进入渲染
    Object.assign(vm.editing, { salaryMin: Number.NaN, salaryMax: 24680 });
    const pending = vm.savePosting();
    vm.editing.salaryMin = 13579;
    await pending;
    await nextTick();
    expect(document.body.textContent).toContain('薪资须为非负有效数字');
    emitForm(wrapper, { salaryMin: -1, salaryMax: 24680 });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('薪资须为非负有效数字');
    emitForm(wrapper, { ...NEW_POSTING, demandId: 'RD999' });
    await nextTick();
    await clickBodyButton('保存');
    expect(document.body.textContent).toContain('关联需求不存在');
    expect(hdb.jobPostings).toHaveLength(5);
  });
  it('编辑职位：写回真源不新增+留痕双侧掩码；已关闭职位拒绝编辑', async () => {
    const wrapper = await mountLoaded(Posting);
    const vm = wrapper.vm as any;
    const jp1 = hdb.jobPostings.find(p => p.id === 'JP1')!;
    vm.openEdit(jp1);
    await nextTick();
    expect(vm.editing.salaryMin).toBe(8000);
    emitForm(wrapper, { title: '前端专家（测试）', salaryMin: 13579, salaryMax: 24680 });
    await nextTick();
    await clickBodyButton('保存');
    expect(jp1.title).toBe('前端专家（测试）');
    expect(jp1.salaryMin).toBe(13579);
    expect(hdb.jobPostings).toHaveLength(5);
    const log = hdb.changeLogs.find(l => l.entity === 'jobPosting' && l.entityId === 'JP1' && l.field === '编辑')!;
    expect(log.before).toContain('****');
    expect(log.after).toContain('****');
    expect(log.before + log.after).not.toContain('8000');
    expect(log.before + log.after).not.toContain('13579');
    // 已关闭（JP4 closed）拒绝编辑
    vm.openEdit(hdb.jobPostings.find(p => p.id === 'JP4')!);
    await nextTick();
    expect(vm.editing).toBeNull();
    expect(document.body.textContent).toContain('已关闭职位不可编辑');
  });
  it('状态机：open→paused→open→closed 留痕；closed 终态拒绝一切迁移', async () => {
    const wrapper = await mountLoaded(Posting);
    const vm = wrapper.vm as any;
    const jp1 = hdb.jobPostings.find(p => p.id === 'JP1')!;
    await vm.postingAction(jp1, 'pause');
    expect(jp1.status).toBe('paused');
    await vm.postingAction(jp1, 'resume');
    expect(jp1.status).toBe('open');
    await vm.postingAction(jp1, 'close');
    expect(jp1.status).toBe('closed');
    for (const action of ['pause', 'resume', 'close']) {
      await vm.postingAction(jp1, action);
      expect(jp1.status).toBe('closed');
    }
    expect(document.body.textContent).toContain('不允许');
    const logs = hdb.changeLogs.filter(l => l.entity === 'jobPosting' && l.entityId === 'JP1' && l.field === '状态');
    expect(logs).toHaveLength(3);
  });
  it('展示侧掩码（R49）：持 REC_VIEW 无 SALARY_VIEW 薪资列「授权可见」，补授权后明文', async () => {
    const wrapper = await mountLoaded(Posting);
    hdb.jobPostings[0].salaryMin = 13579;
    hdb.jobPostings[0].salaryMax = 24680;
    await nextTick();
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.REC_VIEW]));
    await nextTick();
    const firstRow = () => wrapper.findAll('tbody tr')[0];
    expect(firstRow().text()).toContain('授权可见');
    expect(firstRow().text()).not.toContain('13579');
    expect((wrapper.vm as any).postingRows[0].salaryText).toBe('授权可见');
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    expect(firstRow().text()).toContain('13579~24680');
    expect((wrapper.vm as any).postingRows[0].salaryText).toBe('13579~24680');
  });
  it('编辑态掩码闭合（R49 审查 C1）：REC_EDIT 无 SALARY_VIEW 弹窗无明文，保存保原薪资；新建拒绝', async () => {
    const wrapper = await mountLoaded(Posting);
    const vm = wrapper.vm as any;
    // 特征值避开种子数字同形；演示态先改真源，再以后台态精确授权（无 SALARY_VIEW 的编辑者）。
    hdb.jobPostings[0].salaryMin = 13579;
    hdb.jobPostings[0].salaryMax = 24680;
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.REC_VIEW, HR_PERMS.REC_EDIT]));
    const backendRows: Record<string, any[]> = { jobPosting: hdb.jobPostings.map(p => ({ ...p })) };
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    await nextTick();
    vm.openEdit({ id: 'JP1' });
    await flushPromises();
    await nextTick();
    // 模型不拷明文（null 占位）；弹窗 DOM 无明文也无薪资输入项（字段整体隐藏）
    expect(vm.editing).toBeTruthy();
    expect(vm.editing.salaryMin).toBeNull();
    expect(vm.editing.salaryMax).toBeNull();
    const modal = document.querySelector('.hr-posting__modal');
    expect(modal).toBeTruthy();
    expect(modal!.textContent).not.toContain('13579');
    expect(modal!.textContent).not.toContain('24680');
    expect(modal!.textContent).not.toContain('薪资下限');
    expect(modal!.textContent).not.toContain('薪资上限');
    // 只改非薪资字段保存：HrForm 全量 emit 的 null 占位不得回流破坏真源薪资（payload 保值）
    emitForm(wrapper, { title: '前端专家（掩码编辑）' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    const payload = vi.mocked(hrUpdate).mock.calls[0][1] as any;
    expect(payload.title).toBe('前端专家（掩码编辑）');
    expect(payload.salaryMin).toBe(13579);
    expect(payload.salaryMax).toBe(24680);
    const jp1 = hdb.jobPostings.find(p => p.id === 'JP1')!;
    expect(jp1.title).toBe('前端专家（掩码编辑）');
    expect(jp1.salaryMin).toBe(13579);
    expect(jp1.salaryMax).toBe(24680);
    expect(hdb.jobPostings).toHaveLength(5);
    expect(vm.editing).toBeNull();
    // 新建口径：薪资范围必填且无真源可保值 → 明确拒绝零写入
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...NEW_POSTING, salaryMin: null, salaryMax: null });
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).not.toHaveBeenCalled();
    expect(hdb.jobPostings).toHaveLength(5);
    expect(document.body.textContent).toContain('无薪资查看权限');
  });
  it('引用禁删：JP1 被面试/Offer 引用删除被拒；新建职位删除+撤销恢复', async () => {
    const wrapper = await mountLoaded(Posting);
    const vm = wrapper.vm as any;
    expect(hdb.interviews.some(iv => iv.postingId === 'JP1')).toBe(true);
    await vm.removePosting(hdb.jobPostings.find(p => p.id === 'JP1')!);
    await flushPromises();
    expect(hdb.jobPostings).toHaveLength(5);
    expect(document.body.textContent).toContain('被面试或 Offer 引用');
    expect(hdb.changeLogs.some(l => l.entity === 'jobPosting' && l.field === '删除')).toBe(false);
    // 新建无引用职位 → 删除 + 撤销
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_POSTING);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.jobPostings[5];
    await vm.removePosting(added);
    await flushPromises();
    expect(hdb.jobPostings).toHaveLength(5);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.jobPostings).toHaveLength(6);
    expect(hdb.jobPostings[5].id).toBe(added.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'jobPosting' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
  });
  it('employee 无页面可见性与写入口（R31/R29）；deptManager 只读无写入口', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Posting);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无招聘查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    vm.editing = { ...NEW_POSTING };
    await vm.savePosting();
    await vm.postingAction(
      hdb.jobPostings.find(p => p.id === 'JP1')!,
      'pause'
    );
    await vm.removePosting(hdb.jobPostings.find(p => p.id === 'JP1')!);
    expect(hdb.jobPostings).toHaveLength(5);
    expect(hdb.jobPostings.find(p => p.id === 'JP1')!.status).toBe('open');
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
    // deptManager：REC_VIEW 只读
    setDemoRole('deptManager');
    await nextTick();
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建职位')).toBe(false);
    vm.editing = { ...NEW_POSTING };
    await vm.savePosting();
    expect(hdb.jobPostings).toHaveLength(5);
  });
  it('后台态新建失败链：syncFailed 不本地双写，重试复用草稿 id', async () => {
    const wrapper = await mountLoaded(Posting);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { jobPosting: hdb.jobPostings.map(p => ({ ...p })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'jobPosting' && failOnce) {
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
    emitForm(wrapper, NEW_POSTING);
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(2);
    const firstId = (vi.mocked(hrCreate).mock.calls[0][1] as any).id;
    expect((vi.mocked(hrCreate).mock.calls[1][1] as any).id).toBe(firstId);
    expect(hdb.jobPostings.some(p => p.id === firstId)).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'jobPosting')).toBe(false);
  });
  it('后台态状态流转经 backendWrite 不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(Posting);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { jobPosting: hdb.jobPostings.map(p => ({ ...p })) };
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
    const jp1 = hdb.jobPostings.find(p => p.id === 'JP1')!;
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.postingAction(jp1, 'pause');
    const p2 = vm.postingAction(jp1, 'pause');
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '职位写入进行中')).toBe(true);
    expect(hdb.jobPostings.find(p => p.id === 'JP1')!.status).toBe('paused');
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'jobPosting')).toHaveLength(0);
  });
});
