// tests/unit/views/hr/pay-structure.spec.ts
// 20261116-chenweihua：薪资结构 + 定薪档案页面级契约（P2 Task 4，同任务两页合测，FR-PAY-01/02）：
// 结构 CRUD+薪资项行项目（name/kind/taxable/socialBase/formula/amount）/公式变量存在性门（TC-PAY-01）/
// 行项目名/金额门/被定薪引用结构禁删/被版本引用薪资项禁删/删除撤销（R42）；
// 定薪列表（员工/结构/当前版本生效日/基本工资）+版本链抽屉（HrTimeline+明细，TC-PAY-02 历史版本可查）/
// 手动定薪+调薪（新版本 effectDate+sourceDoc 留痕，写入侧 maskSalary）/重复定薪拒绝/金额日期门/
// 双投影口径（调薪只写 salaryProfileVersions，不跨写 P0 salaryHistory）；
// SALARY_VIEW 展示侧掩码「授权可见」（P0 R49，后台态细粒度 hasAuth 隔离 PAY_VIEW 与 SALARY_VIEW）；
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 失败链可重试；
// 审查修复轮：R49 编辑态掩码（持 PAY_EDIT 不持 SALARY_VIEW 弹窗无明文+保存沿用原版本金额）、
// I1 草稿 id 一次生成（结构成功后项失败/版本成功后档案失败，重试复用 id 无孤儿/重复/幻影）。
// 测试侧兜底（组件本体不背，同 att-shift.spec.ts / att-balance.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal/NDrawer 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例 allow 放行，掩码用例 codes 细粒度）；
// 4) NModal/NDrawer/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 轮2 经验），还原真 Transition。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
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
  NSwitch,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import SalaryStructure from '@/views/hr/payroll/salary-structure.vue';
import SalaryProfile from '@/views/hr/payroll/salary-profile.vue';
import VersionDrawer from '@/views/hr/payroll/profile/version-drawer.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { HR_PERMS } from '@/views/hr/core/perms';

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
// 后台态鉴权可控且响应式：默认拒绝；allow=true 全放行（写链路用例）；codes 非空时按码细粒度放行
// （掩码用例须构造「持 PAY_VIEW 不持 SALARY_VIEW」的后台角色，演示三角色均不持 PAY 码无法构造）。
// 状态用 vue ref 承载：页面 canSalary 等 computed 在求值期读 hasAuth，授权变更须触发失效重算，
// 普通对象替换不响应式会让掩码态停留旧值（真实宿主鉴权 store 本身响应式，此为其测试替身）。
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
  NSwitch,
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
  const host = mount(defineComponent({ name: 'PayStructureHost', render: () => h(page) }), {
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
// 弹窗/抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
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
const TODAY = localTimestamp().slice(0, 10);
function itemRow(name: string, extra: Record<string, any> = {}) {
  return { name, kind: 'earning', taxable: '1', socialBase: '0', formula: '', amount: 1000, ...extra };
}
const NEW_STRUCTURE = {
  name: '测试薪资结构',
  scope: '测试序列',
  items: [itemRow('基本工资', { socialBase: '1' }), itemRow('扣款', { kind: 'deduction', taxable: '0', amount: 0 })]
};

describe('薪资结构（P2 Task 4，FR-PAY-01）', () => {
  it('演示态装载 2 条种子结构并渲染薪资项数/定薪引用数', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    expect(hdb.salaryStructures).toHaveLength(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    expect(wrapper.text()).toContain('标准薪资结构');
    expect(wrapper.text()).toContain('销售薪资结构');
    const rows = (wrapper.vm as any).structureRows as any[];
    expect(rows.find(r => r.id === 'ST1').itemCount).toBe(7);
    expect(rows.find(r => r.id === 'ST2').itemCount).toBe(8);
    const st1Refs = hdb.salaryProfiles.filter(p => p.structureId === 'ST1').length;
    expect(rows.find(r => r.id === 'ST1').refCount).toBe(st1Refs);
    expect(st1Refs).toBeGreaterThan(0);
  });
  it('新建结构+行项目保存入库：itemIds 同步、薪资项落库、留痕不写金额', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    await clickWrapperButton(wrapper, '新建结构');
    emitForm(wrapper, NEW_STRUCTURE);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryStructures).toHaveLength(3);
    const added = hdb.salaryStructures[2];
    expect(added.name).toBe('测试薪资结构');
    expect(added.scope).toBe('测试序列');
    expect(added.itemIds).toHaveLength(2);
    const items = hdb.salaryItems.filter(x => x.structureId === added.id);
    expect(items).toHaveLength(2);
    expect(items[0].name).toBe('基本工资');
    expect(items[0].socialBase).toBe(true);
    expect(items[1].kind).toBe('deduction');
    expect(items[1].taxable).toBe(false);
    expect(added.itemIds).toEqual(items.map(x => x.id));
    const log = hdb.changeLogs.find(
      l => l.entity === 'salaryStructure' && l.entityId === added.id && l.field === '新增'
    );
    expect(log).toBeTruthy();
    expect(log!.after).toContain('测试薪资结构');
    expect(log!.after).not.toContain('1000'); // 金额不进留痕（敏感口径统一）
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('公式变量存在性门（TC-PAY-01）：白名单变量放行，未知变量拒保存零写入', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    await clickWrapperButton(wrapper, '新建结构');
    emitForm(wrapper, {
      ...NEW_STRUCTURE,
      items: [itemRow('加班费', { formula: 'attendance.overtimeHours × 基本工资/21.75/8' })]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryStructures).toHaveLength(3); // 白名单变量放行
    // 未知变量：拒保存零写入，提示点名未知变量
    await clickWrapperButton(wrapper, '新建结构');
    emitForm(wrapper, {
      ...NEW_STRUCTURE,
      name: '坏公式结构',
      items: [itemRow('加班费', { formula: 'attendance.badVar + sales.unknown' })]
    });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryStructures).toHaveLength(3);
    expect(document.body.textContent).toContain('公式变量不存在');
    expect(document.body.textContent).toContain('attendance.badVar');
    expect((wrapper.vm as any).editing).toBeTruthy();
    // 种子销售结构公式（sales.revenue）编辑保存不回归
    (wrapper.vm as any).editing = null;
    await nextTick();
    const formulaErrs = toasts.value.filter(t => t.text.includes('公式变量不存在')).length;
    (wrapper.vm as any).openEdit(hdb.salaryStructures[1]);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryStructures).toHaveLength(3);
    expect(toasts.value.filter(t => t.text.includes('公式变量不存在')).length).toBe(formulaErrs);
  });
  it('行项目门：空名称/重名/负金额/NaN/null 金额/空行集均拒保存零写入', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    await clickWrapperButton(wrapper, '新建结构');
    const cases: [Record<string, any>[], string][] = [
      [[itemRow('')], '薪资项名称必填'],
      [[itemRow('基本工资'), itemRow('基本工资')], '薪资项名称重复'],
      [[itemRow('基本工资', { amount: -1 })], '金额须为非负有效数字'],
      [[itemRow('基本工资', { amount: Number.NaN })], '金额须为非负有效数字'],
      [[itemRow('基本工资', { amount: null })], '金额须为非负有效数字']
    ];
    for (const [items, msg] of cases) {
      emitForm(wrapper, { ...NEW_STRUCTURE, items });
      await nextTick();
      await clickBodyButton('保存');
      expect(hdb.salaryStructures).toHaveLength(2);
      expect(document.body.textContent).toContain(msg);
      expect((wrapper.vm as any).editing).toBeTruthy();
    }
    // 空行集：HrForm required 拦截
    emitForm(wrapper, { ...NEW_STRUCTURE, items: [] });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryStructures).toHaveLength(2);
  });
  it('编辑结构写回真源：薪资项按 id 更新不重复落库，留痕前后值', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    const st = hdb.salaryStructures[0];
    const itemsBefore = hdb.salaryItems.length;
    (wrapper.vm as any).openEdit(st);
    await nextTick();
    const rows = (wrapper.vm as any).editing.items as any[];
    expect(rows).toHaveLength(7);
    expect(rows[0].taxable).toBe('1'); // 布尔转选项值回显
    rows[0].amount = 500;
    emitForm(wrapper, { scope: '非销售序列（改）' });
    await nextTick();
    await clickBodyButton('保存');
    expect(st.scope).toBe('非销售序列（改）');
    expect(hdb.salaryItems).toHaveLength(itemsBefore); // 更新不新增
    expect(hdb.salaryItems.find(x => x.id === st.itemIds[0])!.amount).toBe(500);
    expect(st.itemIds).toHaveLength(7);
    expect(
      hdb.changeLogs.some(l => l.entity === 'salaryStructure' && l.entityId === st.id && l.field === '薪资结构')
    ).toBe(true);
  });
  it('引用禁删：被定薪档案引用的结构删除被拒不产生留痕', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    await (wrapper.vm as any).removeStructure(hdb.salaryStructures[0]);
    await flushPromises();
    expect(hdb.salaryStructures).toHaveLength(2);
    expect(document.body.textContent).toContain('被定薪档案引用');
    expect(hdb.changeLogs.some(l => l.entity === 'salaryStructure' && l.field === '删除')).toBe(false);
  });
  it('被定薪版本引用的薪资项禁删：编辑移除基本工资行被拒零写入', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    (wrapper.vm as any).openEdit(hdb.salaryStructures[0]);
    await nextTick();
    const kept = ((wrapper.vm as any).editing.items as any[]).filter(r => r.name !== '基本工资');
    emitForm(wrapper, { items: kept });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryItems.filter(x => x.structureId === 'ST1')).toHaveLength(7);
    expect(document.body.textContent).toContain('定薪版本引用');
    expect((wrapper.vm as any).editing).toBeTruthy();
  });
  it('删除无引用结构：确认后删除连带薪资项，撤销恢复+留痕；降权后撤销被拦（R42）', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    await clickWrapperButton(wrapper, '新建结构');
    emitForm(wrapper, NEW_STRUCTURE);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.salaryStructures[2];
    const addedItemIds = [...added.itemIds];
    const itemsBefore = hdb.salaryItems.length;
    await (wrapper.vm as any).removeStructure(added);
    await flushPromises();
    expect(hdb.salaryStructures).toHaveLength(2);
    expect(hdb.salaryItems).toHaveLength(itemsBefore - 2); // 连带薪资项一并删除
    expect(
      hdb.changeLogs.some(l => l.entity === 'salaryStructure' && l.entityId === added.id && l.field === '删除')
    ).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.salaryStructures).toHaveLength(3);
    expect(hdb.salaryStructures[2].id).toBe(added.id);
    expect(hdb.salaryItems.filter(x => addedItemIds.includes(x.id))).toHaveLength(2);
    expect(
      hdb.changeLogs.some(l => l.entity === 'salaryStructure' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await (wrapper.vm as any).removeStructure(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.salaryStructures.some(s => s.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无页面可见性与写入口，直调保存/删除被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(SalaryStructure);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无薪酬查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const before = hdb.salaryStructures.length;
    await (wrapper.vm as any).removeStructure(hdb.salaryStructures[0]);
    expect(hdb.salaryStructures).toHaveLength(before);
    expect(document.body.textContent).toContain('无薪酬编辑权限');
    (wrapper.vm as any).openCreate();
    expect((wrapper.vm as any).editing).toBeNull();
    // 残留调用路径：手工置入编辑模型后直调保存，仍被权限门拒绝且零写入
    (wrapper.vm as any).editing = { ...NEW_STRUCTURE };
    await (wrapper.vm as any).saveStructure();
    expect(hdb.salaryStructures).toHaveLength(before);
    expect(document.body.textContent).toContain('无薪酬编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openEdit(hdb.salaryStructures[0]);
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('后台态新建失败链：结构 create 失败不发薪资项，弹窗保留重试成功闭环（syncFailed）', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { salaryStructure: [], salaryItem: [] };
    let failStructureOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'salaryStructure' && failStructureOnce) {
        failStructureOnce = false;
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
    emitForm(wrapper, NEW_STRUCTURE);
    await nextTick();
    await clickBodyButton('保存');
    // 结构失败 → 不继续发薪资项（否则后台孤儿行）、不本地双写，弹窗保留可重试
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vi.mocked(hrCreate).mock.calls[0][0]).toBe('salaryStructure');
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    // 重试：结构+2 薪资项均成功回填（含首次失败共 4 次 create），弹窗关闭，不本地留痕（后台态留痕由后端事务负责）
    expect(hrCreate).toHaveBeenCalledTimes(4);
    expect(hdb.salaryStructures.some(s => s.name === '测试薪资结构')).toBe(true);
    expect(hdb.salaryItems.filter(x => x.name === '扣款')).toHaveLength(1);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'salaryStructure' && l.entityName === '测试薪资结构')).toBe(false);
  });
  it('后台态结构成功后项失败：重试复用草稿 id，无孤儿结构/重复薪资项（I1）', async () => {
    const wrapper = await mountLoaded(SalaryStructure);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { salaryStructure: [], salaryItem: [] };
    let failItemOnce = true;
    // 幂等 create 替身：按 id 去重（真实后端按主键冲突拒绝/去重）——id 稳定是重试幂等的前提，
    // 若页面重试换新 id，此替身下会落重复行，正是审查指出的孤儿结构/重复项根因。
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'salaryItem' && failItemOnce) {
        failItemOnce = false;
        throw new Error('backend down');
      }
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      else rows.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, NEW_STRUCTURE);
    await nextTick();
    await clickBodyButton('保存');
    // 结构 create 成功、首笔薪资项失败 → 中止弹窗保留；草稿 id 一次生成已挂模型/行对象
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(vm.editing).toBeTruthy();
    const structureId = vm.editing.id;
    const itemIds = (vm.editing.items as any[]).map(r => r.id);
    expect(structureId).toBeTruthy();
    expect(itemIds.every(Boolean)).toBe(true);
    await clickBodyButton('保存');
    // 重试复用同一批 id：结构不另起新 id（首笔成功的结构不成孤儿），薪资项不重复落库
    const structureCalls = vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'salaryStructure');
    expect(structureCalls.map(c => (c[1] as any).id)).toEqual([structureId, structureId]);
    const itemCalls = vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'salaryItem');
    expect(itemCalls.map(c => (c[1] as any).id)).toEqual([itemIds[0], itemIds[0], itemIds[1]]);
    expect(backendRows.salaryStructure).toHaveLength(1);
    expect(backendRows.salaryItem).toHaveLength(2);
    expect(hdb.salaryStructures.filter(s => s.name === '测试薪资结构')).toHaveLength(1);
    expect(hdb.salaryItems.filter(x => x.structureId === structureId)).toHaveLength(2);
    expect(vm.editing).toBeNull();
  });
});

describe('定薪档案（P2 Task 4，FR-PAY-02）', () => {
  it('演示态装载 175 条定薪并渲染员工/结构/当前版本生效日/基本工资', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    expect(hdb.salaryProfiles).toHaveLength(175);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20); // 引擎分页 20
    const rows = (wrapper.vm as any).profileRows as any[];
    const first = rows[0];
    expect(first.userName).toBe(hdb.employees[0].name);
    expect(first.structureName).toBe('标准薪资结构');
    // U1 i=0 调薪后基本工资 9000，当前版本生效日=年度调薪版
    expect(first.baseSalary).toBe(9000);
    const current = hdb.salaryProfileVersions.find(v => v.id === hdb.salaryProfiles[0].currentVersionId)!;
    expect(first.effectDate).toBe(current.effectDate);
    expect(wrapper.text()).toContain('9000');
    expect(wrapper.text()).toContain('标准薪资结构');
  });
  it('版本链抽屉：HrTimeline 倒序投影版本+明细，当前版本标记（TC-PAY-02）', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    (wrapper.vm as any).openVersions(hdb.salaryProfiles[0]);
    await flushPromises();
    await nextTick();
    const drawer = wrapper.findComponent(VersionDrawer);
    expect(drawer.exists()).toBe(true);
    const items = (drawer.vm as any).items as { time: string; title: string; detail?: string }[];
    expect(items).toHaveLength(2);
    expect(items[0].title).toContain('年度调薪');
    expect(items[0].title).toContain('当前版本');
    expect(items[1].title).toContain('入职定薪');
    expect(items[0].time >= items[1].time).toBe(true);
    expect(items[0].detail).toContain('基本工资：9000');
    expect(items[1].detail).toContain('基本工资：8000');
    expect(document.body.textContent).toContain('版本链');
  });
  it('手动定薪：新版本+档案落库、currentVersion 指向新版、留痕掩码不写明文（R49）', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    // 种子在职 175 人全员有定薪，构造一名无定薪在职员工供手动定薪
    hdb.employees.push({ ...hdb.employees[0], id: 'U900', name: '测试员工', employeeNo: 'E900', deptId: 'D4' });
    await nextTick();
    await clickWrapperButton(wrapper, '手动定薪');
    emitForm(wrapper, { userId: 'U900', structureId: 'ST1' });
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    // 选结构后按结构薪资项预填金额行（默认值 0）
    expect(vm.editing.items).toHaveLength(7);
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = 8000;
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '入职定薪' });
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    await clickBodyButton('保存');
    expect(hdb.salaryProfiles).toHaveLength(176);
    const added = hdb.salaryProfiles.find(p => p.userId === 'U900')!;
    expect(added.structureId).toBe('ST1');
    const version = hdb.salaryProfileVersions.find(v => v.id === added.currentVersionId)!;
    expect(version.profileId).toBe(added.id);
    expect(version.effectDate).toBe(TODAY);
    expect(version.sourceDoc).toBe('入职定薪');
    expect(version.items.find(x => x.itemId === 'SI1')!.amount).toBe(8000);
    const log = hdb.changeLogs.slice(logsBefore).find(l => l.entity === 'salaryProfile' && l.field === '定薪');
    expect(log).toBeTruthy();
    expect(log!.after).toContain('****');
    expect(log!.after).not.toContain('8000'); // 写入侧掩码：台账对 deptManager 可见，明文不得入留痕
    expect(vm.editing).toBeNull();
  });
  it('调薪：新版本入链、currentVersion 更新、双投影不跨写 P0 salaryHistory、留痕掩码', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    const profile = hdb.salaryProfiles[0];
    const versionsBefore = hdb.salaryProfileVersions.filter(v => v.profileId === profile.id).length;
    const historyBefore = hdb.salaryHistory.length;
    (wrapper.vm as any).openAdjust(profile);
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.editing.items.find((r: any) => r.name === '基本工资').amount).toBe(9000); // 按当前版本预填
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = 12000;
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '手动调薪' });
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    await clickBodyButton('保存');
    const versions = hdb.salaryProfileVersions.filter(v => v.profileId === profile.id);
    expect(versions).toHaveLength(versionsBefore + 1);
    const added = versions[versions.length - 1];
    expect(added.sourceDoc).toBe('手动调薪');
    expect(profile.currentVersionId).toBe(added.id);
    expect((wrapper.vm as any).profileRows[0].baseSalary).toBe(12000);
    // 双投影口径：演示期调薪只写 salaryProfileVersions，P0 salaryHistory 不跨写（后端统一后单一真源）
    expect(hdb.salaryHistory).toHaveLength(historyBefore);
    const log = hdb.changeLogs.slice(logsBefore).find(l => l.entity === 'salaryProfile' && l.field === '调薪');
    expect(log).toBeTruthy();
    expect(log!.before).toContain('****');
    expect(log!.after).toContain('****');
    expect(log!.after).not.toContain('12000');
    expect(log!.before).not.toContain('9000');
    // 版本链抽屉即时反映 3 版
    (wrapper.vm as any).openVersions(profile);
    await nextTick();
    expect((wrapper.findComponent(VersionDrawer).vm as any).items).toHaveLength(3);
  });
  it('重复定薪拒绝+仅在职可定薪：残留模型直调均被拒零写入', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    const vm = wrapper.vm as any;
    vm.openSetting();
    await nextTick();
    emitForm(wrapper, { userId: 'U1', structureId: 'ST1', effectDate: TODAY, sourceDoc: '入职定薪' });
    await nextTick();
    vm.editing.items = [{ itemId: 'SI1', name: '基本工资', amount: 8000 }];
    await clickBodyButton('保存');
    expect(hdb.salaryProfiles).toHaveLength(175);
    expect(document.body.textContent).toContain('已有定薪档案');
    // 离职员工不可定薪
    const left = hdb.employees.find(e => e.empStatus === 'left')!;
    emitForm(wrapper, { userId: left.id });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryProfiles).toHaveLength(175);
    expect(document.body.textContent).toContain('仅在职员工可定薪');
    expect(vm.editing).toBeTruthy();
  });
  it('金额/日期门：负金额/NaN 金额/坏生效日期拒保存零写入', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    const vm = wrapper.vm as any;
    vm.openAdjust(hdb.salaryProfiles[0]);
    await nextTick();
    const versionsBefore = hdb.salaryProfileVersions.length;
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = -1;
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '手动调薪' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryProfileVersions).toHaveLength(versionsBefore);
    expect(document.body.textContent).toContain('金额须为非负有效数字');
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = Number.NaN;
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.salaryProfileVersions).toHaveLength(versionsBefore);
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = 9000;
    await nextTick();
    // 坏生效日期走残留模型直调：NDatePicker 真组件产不出非法格式串，直接喂模型会在渲染期炸 date-fns，
    // 故同步调用（门在首个 await 前执行）拒绝后立即复位，不让非法值进入渲染 flush。
    vm.editing.effectDate = '2026/01/01';
    const pending = vm.saveProfile();
    vm.editing.effectDate = null;
    await pending;
    await nextTick();
    expect(hdb.salaryProfileVersions).toHaveLength(versionsBefore);
    expect(document.body.textContent).toContain('生效日期须为有效日期');
    expect(vm.editing).toBeTruthy();
  });
  it('SALARY_VIEW 掩码（R49）：持 PAY_VIEW 不持 SALARY_VIEW 列表与抽屉均「授权可见」，补授权后明文', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    // 演示三角色均不持 PAY 码，掩码分支须以后台态细粒度 hasAuth 构造（不重载源数组，种子仍供展示）
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    // 金额掩码断言限定首行（U1 基本工资 9000）：全表断言会误伤工号数字（如 20190007 含 9000 子串）
    const firstRow = () => wrapper.findAll('tbody tr')[0];
    expect(firstRow().text()).toContain('授权可见');
    expect(firstRow().text()).not.toContain('9000');
    (wrapper.vm as any).openVersions(hdb.salaryProfiles[0]);
    await flushPromises();
    await nextTick();
    const drawer = wrapper.findComponent(VersionDrawer);
    expect((drawer.vm as any).items[0].detail).toContain('基本工资：授权可见');
    expect((drawer.vm as any).items[0].detail).not.toContain('9000');
    expect(document.body.textContent).toContain('基本工资：授权可见');
    // 补 SALARY_VIEW 授权 → 明文恢复（授权侧不回归）
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    expect(firstRow().text()).toContain('9000');
    expect((drawer.vm as any).items[0].detail).toContain('基本工资：9000');
  });
  it('employee 无页面可见性与写入口，直调保存被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(SalaryProfile);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无薪酬查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    const before = hdb.salaryProfileVersions.length;
    vm.openSetting();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入编辑模型后直调保存，仍被权限门拒绝且零写入
    vm.editing = { userId: 'U1', structureId: 'ST1', effectDate: TODAY, sourceDoc: '越权', items: [] };
    await vm.saveProfile();
    expect(hdb.salaryProfileVersions).toHaveLength(before);
    expect(document.body.textContent).toContain('无薪酬编辑权限');
    // R29：hrAdmin 打开调薪弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openAdjust(hdb.salaryProfiles[0]);
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.editing).toBeNull();
  });
  it('后台态调薪：经 backendWrite 路由不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      salaryProfileVersion: hdb.salaryProfileVersions.map(v => ({ ...v })),
      salaryProfile: hdb.salaryProfiles.map(p => ({ ...p }))
    };
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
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
    vm.openAdjust(hdb.salaryProfiles[0]);
    await nextTick();
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = 13000;
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '后台调薪' });
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.saveProfile();
    const p2 = vm.saveProfile(); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(1); // 版本 create 一次，第二次进入被守卫拒绝
    expect(hrUpdate).toHaveBeenCalledTimes(1); // 档案 currentVersionId update 一次
    expect(toasts.value.some(t => t.text === '定薪写入进行中')).toBe(true);
    expect(hdb.salaryProfileVersions.some(v => v.sourceDoc === '后台调薪')).toBe(true);
    expect(hdb.salaryProfiles[0].currentVersionId).not.toBe('SPV2');
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'salaryProfile')).toHaveLength(0);
    expect(vm.editing).toBeNull();
  });
  it('后台态调薪失败链：版本 create 失败不更新档案，弹窗保留重试成功闭环（syncFailed）', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      salaryProfileVersion: hdb.salaryProfileVersions.map(v => ({ ...v })),
      salaryProfile: hdb.salaryProfiles.map(p => ({ ...p }))
    };
    let failVersionOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'salaryProfileVersion' && failVersionOnce) {
        failVersionOnce = false;
        throw new Error('backend down');
      }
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
    vm.openAdjust(hdb.salaryProfiles[0]);
    await nextTick();
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = 14000;
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '失败重试调薪' });
    await nextTick();
    await clickBodyButton('保存');
    // 版本失败 → 中止成对链：档案 update 未发出、currentVersion 不变，弹窗保留可重试
    expect(hrUpdate).not.toHaveBeenCalled();
    expect(hdb.salaryProfiles[0].currentVersionId).toBe('SPV2');
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    expect(hdb.salaryProfileVersions.some(v => v.sourceDoc === '失败重试调薪')).toBe(true);
    const current = hdb.salaryProfileVersions.find(v => v.id === hdb.salaryProfiles[0].currentVersionId)!;
    expect(current.sourceDoc).toBe('失败重试调薪');
    expect(vm.editing).toBeNull();
  });
  it('持 PAY_EDIT 不持 SALARY_VIEW：调薪/定薪弹窗无明文，保存沿用原版本金额（R49 编辑态掩码）', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.PAY_EDIT, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    const vm = wrapper.vm as any;
    const profile = hdb.salaryProfiles[0];
    const oldItems = hdb.salaryProfileVersions.find(v => v.id === profile.currentVersionId)!.items.map(x => ({ ...x }));
    // 先持授权打开弹窗再收回 SALARY_VIEW：已灌入草稿的明文须即清，不得残留模型
    vm.openAdjust(profile);
    await nextTick();
    expect(vm.editing.items.find((r: any) => r.name === '基本工资').amount).toBe(9000);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.PAY_EDIT]));
    await nextTick();
    expect(vm.editing.items.every((r: any) => r.amount === null)).toBe(true);
    const modal = document.querySelector('.hr-profile__modal')!;
    expect(modal.textContent).toContain('授权可见');
    expect(modal.textContent).not.toContain('9000');
    expect(modal.querySelectorAll('.hr-profile__item-amount')).toHaveLength(0); // 无可编辑金额输入
    // 残留直调写金额也被拦：掩码态金额键不入草稿
    vm.setItemAmount(0, 12345);
    expect(vm.editing.items[0].amount).toBeNull();
    const backendRows: Record<string, any[]> = {
      salaryProfileVersion: hdb.salaryProfileVersions.map(v => ({ ...v })),
      salaryProfile: hdb.salaryProfiles.map(p => ({ ...p }))
    };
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
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '掩码调薪' });
    await nextTick();
    await clickBodyButton('保存');
    // 保存不改金额：新版本逐项沿用原当前版本金额（null 占位/回流残值均不入草稿）
    const versions = hdb.salaryProfileVersions.filter(v => v.profileId === profile.id);
    const added = versions[versions.length - 1];
    expect(added.sourceDoc).toBe('掩码调薪');
    expect(added.items).toHaveLength(oldItems.length);
    for (const old of oldItems) {
      expect(added.items.find(x => x.itemId === old.itemId)!.amount).toBe(old.amount);
    }
    expect(added.items.find(x => x.itemId === 'SI1')!.amount).toBe(9000);
    expect(vm.editing).toBeNull();
    // 手动定薪弹窗同口径：选结构后金额行 null 占位 + 「授权可见」，无明文输入
    vm.openSetting();
    await nextTick();
    emitForm(wrapper, { structureId: 'ST1' });
    await flushPromises();
    await nextTick();
    expect(vm.editing.items).toHaveLength(7);
    expect(vm.editing.items.every((r: any) => r.amount === null)).toBe(true);
    expect(document.querySelector('.hr-profile__modal')!.textContent).toContain('授权可见');
    expect(document.querySelectorAll('.hr-profile__item-amount')).toHaveLength(0);
  });
  it('后台态版本成功后档案失败：重试复用版本 id，无幻影版本（I1）', async () => {
    const wrapper = await mountLoaded(SalaryProfile);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      salaryProfileVersion: hdb.salaryProfileVersions.map(v => ({ ...v })),
      salaryProfile: hdb.salaryProfiles.map(p => ({ ...p }))
    };
    let failProfileOnce = true;
    // 幂等 create 替身：按 id 去重（真实后端按主键冲突拒绝/去重），id 稳定重试才不产幻影版本。
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      else rows.push({ ...payload });
      return {};
    });
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'salaryProfile' && failProfileOnce) {
        failProfileOnce = false;
        throw new Error('backend down');
      }
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openAdjust(hdb.salaryProfiles[0]);
    await nextTick();
    const versionId = vm.editing.versionId;
    expect(versionId).toBeTruthy(); // 版本 id 打开弹窗时一次生成挂模型
    vm.editing.items.find((r: any) => r.name === '基本工资').amount = 15000;
    emitForm(wrapper, { effectDate: TODAY, sourceDoc: '幻影重试调薪' });
    await nextTick();
    await clickBodyButton('保存');
    // 版本 create 成功、档案 update 失败 → 中止弹窗保留，currentVersion 不变
    expect(vm.editing).toBeTruthy();
    expect(hdb.salaryProfiles[0].currentVersionId).toBe('SPV2');
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    // 重试复用版本 id：两次 create 同 id，链上仅一新版本，首笔不成幻影
    const versionCalls = vi.mocked(hrCreate).mock.calls.filter(c => c[0] === 'salaryProfileVersion');
    expect(versionCalls.map(c => (c[1] as any).id)).toEqual([versionId, versionId]);
    const versions = hdb.salaryProfileVersions.filter(v => v.profileId === hdb.salaryProfiles[0].id);
    expect(versions).toHaveLength(3);
    expect(versions.filter(v => v.sourceDoc === '幻影重试调薪')).toHaveLength(1);
    expect(hdb.salaryProfiles[0].currentVersionId).toBe(versionId);
    expect(vm.editing).toBeNull();
  });
});
