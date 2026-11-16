// tests/unit/views/hr/pay-social.spec.ts
// 20261116-chenweihua：社保方案 + 参保登记页面级契约（P2 Task 5，同任务两页合测，FR-PAY-03 / TC-PAY-03）：
// 方案 CRUD（city/year/六险一金比例 unit+personal/基数上下限）/比例 0-1 校验（NaN/null 守卫）/
// 同城市同年度重复拒绝/被参保引用方案禁删/删除撤销（R42）；
// 参保列表（员工/方案/基数/起止月）/登记（socialBaseClamp 钳位展示+写入，TC-PAY-03 上下限封顶）/
// 重复在缴拒绝/仅在职可参保/年度基数批量调整（选方案+新基数→批量 update+逐笔留痕，已停缴不动）/
// 停缴（endMonth≥startMonth）/月份格式门；
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 逐笔判定失败链可重试；
// T5 审查修复：C1 留痕基数 maskSalary（deptManager 台账不见明文）/I1 base 列 SALARY_VIEW 展示掩码/
// I2 批量逐笔按 id 重解析（批中途停缴/删除跳过，陈旧快照不得把 endMonth 写回在缴）。
// 测试侧兜底（组件本体不背，同 pay-structure.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例 allow 放行）；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 经验），还原真 Transition。
import { defineComponent, h, nextTick, watch } from 'vue';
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
import SocialScheme from '@/views/hr/payroll/social-scheme.vue';
import SocialEnrollment from '@/views/hr/payroll/social-enrollment.vue';
import ChangeLog from '@/views/hr/core/change-log.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { socialPersonal } from '@/views/hr/demo/logic-payroll';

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
// 后台态鉴权可控且响应式：默认拒绝；allow=true 全放行（写链路用例）。状态用 vue ref 承载：
// 页面 canView/canEdit computed 在求值期读 hasAuth，授权变更须触发失效重算（pay-structure 先例）。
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
  const host = mount(defineComponent({ name: 'PaySocialHost', render: () => h(page) }), {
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

const YEAR = Number(localTimestamp().slice(0, 4));
const THIS_MONTH = localTimestamp().slice(0, 7);
// 平铺表单模型（页面把 DTO 嵌套比例拍平承载），深圳新方案不与种子北京/上海撞城市年度。
const NEW_SCHEME = {
  city: '深圳',
  year: YEAR,
  pensionUnit: 0.15,
  pensionPersonal: 0.08,
  medicalUnit: 0.05,
  medicalPersonal: 0.02,
  unemploymentUnit: 0.007,
  unemploymentPersonal: 0.003,
  injuryUnit: 0.0014,
  maternityUnit: 0.0045,
  housingFundUnit: 0.05,
  housingFundPersonal: 0.05,
  baseMin: 2360,
  baseMax: 26421
};

// 缩小参保数据集供批量用例：88 笔串行写×响应式重算/整表 reload 在全量回归负载下会超默认 10s 时限，
// 逐笔判定/留痕/跳过契约与规模无关，取 6 笔 SS1 + 2 笔 SS2 即可覆盖全部分支（列表投影用例仍用全量种子）。
function shrinkEnrollments(): void {
  hdb.socialEnrollments = [
    ...hdb.socialEnrollments.filter(e => e.schemeId === 'SS1').slice(0, 6),
    ...hdb.socialEnrollments.filter(e => e.schemeId === 'SS2').slice(0, 2)
  ].map(e => ({ ...e }));
}

describe('社保方案（P2 Task 5，FR-PAY-03）', () => {
  it('演示态装载 2 条种子方案并渲染城市/年度/比例/基数上下限/参保引用数', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    expect(hdb.socialSchemes).toHaveLength(2);
    expect(wrapper.findAll('tbody tr')).toHaveLength(2);
    expect(wrapper.text()).toContain('北京');
    expect(wrapper.text()).toContain('上海');
    expect(wrapper.text()).toContain('16%'); // 养老单位 0.16 百分比投影
    expect(wrapper.text()).toContain('6821');
    expect(wrapper.text()).toContain('35283');
    const rows = (wrapper.vm as any).schemeRows as any[];
    const ss1Refs = hdb.socialEnrollments.filter(e => e.schemeId === 'SS1').length;
    expect(rows.find(r => r.id === 'SS1').refCount).toBe(ss1Refs);
    expect(ss1Refs).toBeGreaterThan(0);
  });
  it('新建方案保存入库：平铺比例映射回 DTO 嵌套结构、留痕、弹窗关闭', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    await clickWrapperButton(wrapper, '新建方案');
    emitForm(wrapper, NEW_SCHEME);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.socialSchemes).toHaveLength(3);
    const added = hdb.socialSchemes[2];
    expect(added.city).toBe('深圳');
    expect(added.year).toBe(YEAR);
    expect(added.pension).toEqual({ unit: 0.15, personal: 0.08 });
    expect(added.medical).toEqual({ unit: 0.05, personal: 0.02 });
    expect(added.unemployment).toEqual({ unit: 0.007, personal: 0.003 });
    expect(added.injury).toEqual({ unit: 0.0014 });
    expect(added.maternity).toEqual({ unit: 0.0045 });
    expect(added.housingFund).toEqual({ unit: 0.05, personal: 0.05 });
    expect(added.baseMin).toBe(2360);
    expect(added.baseMax).toBe(26421);
    expect(hdb.changeLogs.some(l => l.entity === 'socialScheme' && l.entityId === added.id && l.field === '新增')).toBe(
      true
    );
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('比例 0-1 校验（NaN/null 守卫）：越界/负值/NaN/null 均拒保存零写入', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    await clickWrapperButton(wrapper, '新建方案');
    const cases: [Record<string, any>, string][] = [
      [{ pensionUnit: 1.1 }, '0-1'],
      [{ medicalPersonal: -0.01 }, '0-1'],
      [{ housingFundPersonal: Number.NaN }, '0-1'],
      [{ unemploymentUnit: null }, '0-1'],
      [{ injuryUnit: 16 }, '0-1'] // 误把百分数当小数录入
    ];
    for (const [patch, msg] of cases) {
      emitForm(wrapper, { ...NEW_SCHEME, ...patch });
      await nextTick();
      await clickBodyButton('保存');
      expect(hdb.socialSchemes).toHaveLength(2);
      expect(document.body.textContent).toContain(msg);
      expect((wrapper.vm as any).editing).toBeTruthy();
    }
    // 边界值 0 与 1 合法（生育单位 0 是种子真实口径）
    emitForm(wrapper, { ...NEW_SCHEME, maternityUnit: 0, housingFundUnit: 1 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.socialSchemes).toHaveLength(3);
  });
  it('基数/年度门：下限高于上限、NaN 基数、坏年度拒保存零写入', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    await clickWrapperButton(wrapper, '新建方案');
    const cases: [Record<string, any>, string][] = [
      [{ baseMin: 30000, baseMax: 20000 }, '基数下限不得高于上限'],
      [{ baseMin: Number.NaN }, '基数须为非负有效数字'],
      [{ baseMax: -1 }, '基数须为非负有效数字'],
      [{ year: 12 }, '年度须为有效年份']
    ];
    for (const [patch, msg] of cases) {
      emitForm(wrapper, { ...NEW_SCHEME, ...patch });
      await nextTick();
      await clickBodyButton('保存');
      expect(hdb.socialSchemes).toHaveLength(2);
      expect(document.body.textContent).toContain(msg);
    }
  });
  it('同城市同年度重复拒绝；编辑自身不误伤', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    await clickWrapperButton(wrapper, '新建方案');
    emitForm(wrapper, { ...NEW_SCHEME, city: '北京' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.socialSchemes).toHaveLength(2);
    expect(document.body.textContent).toContain('该城市该年度已有社保方案');
    // 编辑 SS1 自身（北京同年）保存放行
    (wrapper.vm as any).editing = null;
    await nextTick();
    (wrapper.vm as any).openEdit(hdb.socialSchemes[0]);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.socialSchemes).toHaveLength(2);
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('编辑方案写回真源：比例与基数更新、留痕前后值', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    const ss = hdb.socialSchemes[0];
    (wrapper.vm as any).openEdit(ss);
    await nextTick();
    const model = (wrapper.vm as any).editing;
    expect(model.pensionUnit).toBe(0.16); // 嵌套 DTO 拍平回显
    expect(model.baseMin).toBe(6821);
    emitForm(wrapper, { pensionUnit: 0.17, baseMin: 7000 });
    await nextTick();
    await clickBodyButton('保存');
    expect(ss.pension.unit).toBe(0.17);
    expect(ss.baseMin).toBe(7000);
    expect(hdb.socialSchemes).toHaveLength(2); // 更新不新增
    const log = hdb.changeLogs.find(l => l.entity === 'socialScheme' && l.entityId === ss.id && l.field === '社保方案');
    expect(log).toBeTruthy();
    expect(log!.before).toContain('6821');
    expect(log!.after).toContain('7000');
  });
  it('引用禁删：被参保登记引用的方案删除被拒不产生留痕', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    await (wrapper.vm as any).removeScheme(hdb.socialSchemes[0]);
    await flushPromises();
    expect(hdb.socialSchemes).toHaveLength(2);
    expect(document.body.textContent).toContain('被参保登记引用');
    expect(hdb.changeLogs.some(l => l.entity === 'socialScheme' && l.field === '删除')).toBe(false);
  });
  it('删除无引用方案：删除+撤销恢复+留痕；降权后撤销被拦（R42）', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    await clickWrapperButton(wrapper, '新建方案');
    emitForm(wrapper, NEW_SCHEME);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.socialSchemes[2];
    await (wrapper.vm as any).removeScheme(added);
    await flushPromises();
    expect(hdb.socialSchemes).toHaveLength(2);
    expect(hdb.changeLogs.some(l => l.entity === 'socialScheme' && l.entityId === added.id && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.socialSchemes).toHaveLength(3);
    expect(hdb.socialSchemes[2].id).toBe(added.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'socialScheme' && l.entityId === added.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await (wrapper.vm as any).removeScheme(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.socialSchemes.some(s => s.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无页面可见性与写入口，直调保存/删除被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(SocialScheme);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无薪酬查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    const before = hdb.socialSchemes.length;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入编辑模型后直调保存/删除，仍被权限门拒绝且零写入
    vm.editing = { ...NEW_SCHEME };
    await vm.saveScheme();
    await vm.removeScheme(hdb.socialSchemes[0]);
    expect(hdb.socialSchemes).toHaveLength(before);
    expect(document.body.textContent).toContain('无薪酬编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openEdit(hdb.socialSchemes[0]);
    await nextTick();
    expect(vm.editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.editing).toBeNull();
  });
  it('后台态新建失败链：create 失败不本地双写，弹窗保留重试成功闭环（syncFailed）', async () => {
    const wrapper = await mountLoaded(SocialScheme);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { socialScheme: hdb.socialSchemes.map(s => ({ ...s })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'socialScheme' && failOnce) {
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
    emitForm(wrapper, NEW_SCHEME);
    await nextTick();
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    expect(hdb.socialSchemes.some(s => s.city === '深圳')).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.some(l => l.entity === 'socialScheme' && l.entityName?.includes('深圳'))).toBe(false);
  });
});

describe('参保登记（P2 Task 5，FR-PAY-03 / TC-PAY-03）', () => {
  it('演示态装载 175 条参保并渲染员工/方案/基数/起止月；U8/U9 基数已按上下限封顶', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    expect(hdb.socialEnrollments).toHaveLength(175);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20); // 引擎分页 20
    const rows = (wrapper.vm as any).enrollmentRows as any[];
    const first = rows[0];
    expect(first.userName).toBe(hdb.employees[0].name);
    expect(first.schemeName).toContain('北京');
    expect(wrapper.text()).toContain('北京');
    // 种子边界：U8 定薪低于下限→base=方案下限；U9 高于上限→base=方案上限（TC-PAY-03 种子口径）
    const u8 = hdb.socialEnrollments.find(e => e.userId === 'U8')!;
    const u9 = hdb.socialEnrollments.find(e => e.userId === 'U9')!;
    expect(u8.base).toBe(hdb.socialSchemes.find(s => s.id === u8.schemeId)!.baseMin);
    expect(u9.base).toBe(hdb.socialSchemes.find(s => s.id === u9.schemeId)!.baseMax);
  });
  it('登记：基数低于下限/高于上限自动钳位展示并写入（TC-PAY-03），留痕+个人月缴预估', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    // 种子在职全员有参保，构造一名无参保在职员工
    hdb.employees.push({ ...hdb.employees[0], id: 'U900', name: '测试员工', employeeNo: 'E900', deptId: 'D4' });
    await nextTick();
    await clickWrapperButton(wrapper, '参保登记');
    const vm = wrapper.vm as any;
    emitForm(wrapper, { userId: 'U900', schemeId: 'SS1', base: 100 });
    await nextTick();
    const ss1 = hdb.socialSchemes.find(s => s.id === 'SS1')!;
    // 钳位展示：低于下限 → 下限；socialPersonal 预估个人月缴
    expect(vm.enrollPreview).toContain(String(ss1.baseMin));
    const personal = socialPersonal(ss1.baseMin, ss1);
    expect(vm.enrollPreview).toContain(String(personal.social));
    expect(vm.enrollPreview).toContain(String(personal.housingFund));
    await clickBodyButton('保存');
    expect(hdb.socialEnrollments).toHaveLength(176);
    const added = hdb.socialEnrollments.find(e => e.userId === 'U900')!;
    expect(added.schemeId).toBe('SS1');
    expect(added.base).toBe(ss1.baseMin);
    expect(added.startMonth).toBe(THIS_MONTH);
    expect(added.endMonth).toBe('');
    expect(
      hdb.changeLogs.some(l => l.entity === 'socialEnrollment' && l.entityId === added.id && l.field === '参保登记')
    ).toBe(true);
    expect(vm.enrolling).toBeNull();
    // 高于上限 → 上限（先停缴再登记新员工验证上限分支）
    added.endMonth = THIS_MONTH;
    await nextTick();
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { userId: 'U900', schemeId: 'SS1', base: 999999 });
    await nextTick();
    expect(vm.enrollPreview).toContain(String(ss1.baseMax));
    await clickBodyButton('保存');
    const second = hdb.socialEnrollments.filter(e => e.userId === 'U900').slice(-1)[0];
    expect(second.base).toBe(ss1.baseMax);
  });
  it('登记门：NaN 基数/重复在缴/离职员工/坏起缴月拒保存零写入', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    const vm = wrapper.vm as any;
    const before = hdb.socialEnrollments.length;
    vm.openEnroll();
    await nextTick();
    // NaN 基数（残留模型直调须直接置模型：emitForm 经渲染队列生效，同步直调会读到旧模型；
    // NInputNumber 清空产 null 由 required 拦，NaN 只能残留模型构造）
    Object.assign(vm.enrolling, { userId: 'U1', schemeId: 'SS1', base: Number.NaN });
    const pending = vm.saveEnroll();
    vm.enrolling.base = null;
    await pending;
    await nextTick();
    expect(hdb.socialEnrollments).toHaveLength(before);
    expect(document.body.textContent).toContain('基数须为有效数字');
    // 重复在缴：U1 已有在缴参保
    emitForm(wrapper, { userId: 'U1', schemeId: 'SS1', base: 8000 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.socialEnrollments).toHaveLength(before);
    expect(document.body.textContent).toContain('已有在缴参保');
    // 离职员工
    const left = hdb.employees.find(e => e.empStatus === 'left')!;
    emitForm(wrapper, { userId: left.id });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.socialEnrollments).toHaveLength(before);
    expect(document.body.textContent).toContain('仅在职员工可参保');
    // 坏起缴月（月份串门在首个 await 前，同步直调拒后复位避免非法值进入渲染；直接置模型同上）
    hdb.employees.push({ ...hdb.employees[0], id: 'U900', name: '测试员工', employeeNo: 'E900', deptId: 'D4' });
    Object.assign(vm.enrolling, { userId: 'U900', schemeId: 'SS1', base: 8000, startMonth: '2026/01' });
    const p2 = vm.saveEnroll();
    vm.enrolling.startMonth = THIS_MONTH;
    await p2;
    await nextTick();
    expect(hdb.socialEnrollments).toHaveLength(before);
    expect(document.body.textContent).toContain('月份须为有效年月');
    expect(vm.enrolling).toBeTruthy();
  });
  it('年度基数批量调整：选方案+新基数→在缴参保批量 update+逐笔留痕，他方案/已停缴不动', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    shrinkEnrollments();
    await nextTick();
    // 先停缴一条 SS1 参保，验证批量调整跳过已停缴
    const stopped = hdb.socialEnrollments.find(e => e.schemeId === 'SS1')!;
    const stoppedBase = stopped.base;
    stopped.endMonth = THIS_MONTH;
    await nextTick();
    const targets = hdb.socialEnrollments.filter(e => e.schemeId === 'SS1' && e.endMonth === '' && e.base !== 8123);
    const ss2Before = hdb.socialEnrollments.filter(e => e.schemeId === 'SS2').map(e => e.base);
    await clickWrapperButton(wrapper, '年度基数调整');
    const vm = wrapper.vm as any;
    emitForm(wrapper, { schemeId: 'SS1', newBase: 8123 });
    await nextTick();
    expect(vm.adjustPreview).toContain(String(targets.length));
    expect(vm.adjustPreview).toContain('8123');
    const logsBefore = hdb.changeLogs.length;
    await clickBodyButton('保存');
    for (const en of targets) expect(en.base).toBe(8123);
    expect(stopped.base).toBe(stoppedBase); // 已停缴不动
    expect(hdb.socialEnrollments.filter(e => e.schemeId === 'SS2').map(e => e.base)).toEqual(ss2Before);
    const logs = hdb.changeLogs
      .slice(logsBefore)
      .filter(l => l.entity === 'socialEnrollment' && l.field === '基数调整');
    expect(logs).toHaveLength(targets.length); // 逐笔留痕
    expect(logs[0].after).toBe('基数****'); // C1 写入侧掩码：台账对 deptManager 可见，明文基数不得入留痕
    expect(vm.adjusting).toBeNull();
  });
  it('批量调整钳位与门：新基数低于下限统一钳到下限；NaN/无在缴记录拒绝', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    shrinkEnrollments();
    await nextTick();
    const vm = wrapper.vm as any;
    const ss1 = hdb.socialSchemes.find(s => s.id === 'SS1')!;
    vm.openAdjust();
    await nextTick();
    emitForm(wrapper, { schemeId: 'SS1', newBase: 100 });
    await nextTick();
    expect(vm.adjustPreview).toContain(String(ss1.baseMin));
    await clickBodyButton('保存');
    const targets = hdb.socialEnrollments.filter(e => e.schemeId === 'SS1' && e.endMonth === '');
    expect(targets.length).toBeGreaterThan(0);
    for (const en of targets) expect(en.base).toBe(ss1.baseMin);
    // NaN 拒绝零写入（残留模型直调，同上直接置模型）
    vm.openAdjust();
    await nextTick();
    Object.assign(vm.adjusting, { schemeId: 'SS1', newBase: Number.NaN });
    const pending = vm.saveAdjust();
    vm.adjusting.newBase = null;
    await pending;
    await nextTick();
    expect(document.body.textContent).toContain('基数须为有效数字');
    for (const en of targets) expect(en.base).toBe(ss1.baseMin);
    // 全部调整到同值后再调 → 无需调整记录提示（幂等空转不产生留痕）
    vm.adjusting = { schemeId: 'SS1', newBase: ss1.baseMin };
    await nextTick(); // 等 HrForm props 跟上替换后的模型，validate 才读得到新值
    const logsBefore = hdb.changeLogs.length;
    await vm.saveAdjust();
    expect(hdb.changeLogs).toHaveLength(logsBefore);
    expect(document.body.textContent).toContain('无在缴参保记录可调整');
  });
  it('停缴：endMonth 写入+留痕；重复停缴/早于起缴月/坏格式拒绝', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    const vm = wrapper.vm as any;
    const en = hdb.socialEnrollments[0];
    vm.openStop(en);
    await nextTick();
    expect(vm.stopping.endMonth).toBe(THIS_MONTH);
    await clickBodyButton('保存');
    expect(en.endMonth).toBe(THIS_MONTH);
    expect(
      hdb.changeLogs.some(l => l.entity === 'socialEnrollment' && l.entityId === en.id && l.field === '停缴')
    ).toBe(true);
    expect(vm.stopping).toBeNull();
    // 重复停缴拒绝
    vm.openStop(en);
    await nextTick();
    await vm.saveStop();
    expect(document.body.textContent).toContain('已停缴');
    // 早于起缴月拒绝
    const active = hdb.socialEnrollments.find(e => e.endMonth === '')!;
    vm.openStop(active);
    vm.stopping.endMonth = '2000-01';
    await vm.saveStop();
    expect(active.endMonth).toBe('');
    expect(document.body.textContent).toContain('停缴月不得早于起缴月');
    // 坏格式拒绝
    vm.stopping.endMonth = '2026-13';
    await vm.saveStop();
    expect(active.endMonth).toBe('');
    expect(document.body.textContent).toContain('月份须为有效年月');
    vm.stopping = null;
  });
  it('employee 无页面可见性与写入口，直调登记/调整/停缴被拒，三弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(SocialEnrollment);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无薪酬查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    const before = hdb.socialEnrollments.length;
    const baseBefore = hdb.socialEnrollments[0].base;
    vm.openEnroll();
    vm.openAdjust();
    vm.openStop(hdb.socialEnrollments[0]);
    expect(vm.enrolling).toBeNull();
    expect(vm.adjusting).toBeNull();
    expect(vm.stopping).toBeNull();
    // 残留调用路径：手工置入模型后直调三个写入口，均被权限门拒绝且零写入
    vm.enrolling = { userId: 'U900', schemeId: 'SS1', base: 8000, startMonth: THIS_MONTH };
    vm.adjusting = { schemeId: 'SS1', newBase: 8000 };
    vm.stopping = { id: hdb.socialEnrollments[0].id, endMonth: THIS_MONTH };
    await vm.saveEnroll();
    await vm.saveAdjust();
    await vm.saveStop();
    expect(hdb.socialEnrollments).toHaveLength(before);
    expect(hdb.socialEnrollments[0].base).toBe(baseBefore);
    expect(hdb.socialEnrollments[0].endMonth).toBe('');
    expect(document.body.textContent).toContain('无薪酬编辑权限');
    // R29：hrAdmin 打开三弹窗后收回授权 → 全部关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.enrolling = { userId: null, schemeId: null, base: null, startMonth: THIS_MONTH };
    vm.adjusting = { schemeId: null, newBase: null };
    vm.stopping = { id: hdb.socialEnrollments[0].id, endMonth: THIS_MONTH };
    setDemoRole('employee');
    await nextTick();
    expect(vm.enrolling).toBeNull();
    expect(vm.adjusting).toBeNull();
    expect(vm.stopping).toBeNull();
  });
  it('后台态批量调整失败链：逐笔 syncFailed 中止保留弹窗，重试只补剩余不重复写（R44 一并验证）', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    setDemoMode(false);
    setAuth(true, null);
    // 缩小数据集（演示批量用例同口径），首笔置已停缴验证跳过。
    shrinkEnrollments();
    hdb.socialEnrollments[0].endMonth = THIS_MONTH;
    const stoppedBase = hdb.socialEnrollments[0].base;
    await nextTick();
    const backendRows: Record<string, any[]> = {
      socialEnrollment: hdb.socialEnrollments.map(e => ({ ...e }))
    };
    let failSecondOnce = true;
    let updateCalls = 0;
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      updateCalls += 1;
      if (updateCalls === 2 && failSecondOnce) {
        failSecondOnce = false;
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
    const total = hdb.socialEnrollments.filter(
      e => e.schemeId === 'SS1' && e.endMonth === '' && e.base !== 9123
    ).length;
    vm.openAdjust();
    await nextTick();
    emitForm(wrapper, { schemeId: 'SS1', newBase: 9123 });
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    await clickBodyButton('保存');
    // 第 1 笔成功、第 2 笔失败 → 中止：共发 2 笔，弹窗保留可重试，不本地留痕
    expect(hrUpdate).toHaveBeenCalledTimes(2);
    expect(vm.adjusting).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    expect(backendRows.socialEnrollment.filter(e => e.schemeId === 'SS1' && e.base === 9123)).toHaveLength(1);
    await clickBodyButton('保存');
    // 重试跳过已调 1 笔，只补剩余 total-1 笔：总调用 2+(total-1)
    expect(hrUpdate).toHaveBeenCalledTimes(2 + total - 1);
    expect(
      backendRows.socialEnrollment.filter(e => e.schemeId === 'SS1' && e.endMonth === '').every(e => e.base === 9123)
    ).toBe(true);
    expect(vm.adjusting).toBeNull();
    expect(backendRows.socialEnrollment[0].base).toBe(stoppedBase); // 已停缴笔不被调整
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'socialEnrollment')).toHaveLength(0);
  });
  it('后台态停缴：经 backendWrite 路由不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = {
      socialEnrollment: hdb.socialEnrollments.map(e => ({ ...e }))
    };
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
    const en = hdb.socialEnrollments[0];
    vm.openStop(en);
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.saveStop();
    const p2 = vm.saveStop(); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '参保写入进行中')).toBe(true);
    expect(hdb.socialEnrollments[0].endMonth).toBe(THIS_MONTH);
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'socialEnrollment')).toHaveLength(0);
    expect(vm.stopping).toBeNull();
  });
  it('C1 留痕掩码：登记/调整留痕基数一律 ****，deptManager 变更台账不见明文基数', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    shrinkEnrollments();
    hdb.employees.push({ ...hdb.employees[0], id: 'U900', name: '测试员工', employeeNo: 'E900', deptId: 'D4' });
    await nextTick();
    const vm = wrapper.vm as any;
    // 登记：base 100 钳到 SS1 下限（6821），留痕后值不得出现明文钳位结果
    vm.openEnroll();
    await nextTick();
    emitForm(wrapper, { userId: 'U900', schemeId: 'SS1', base: 100 });
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.socialEnrollments.find(e => e.userId === 'U900')!;
    const enrollLog = hdb.changeLogs.find(
      l => l.entity === 'socialEnrollment' && l.entityId === added.id && l.field === '参保登记'
    )!;
    expect(enrollLog.after).toBe(`基数**** 起缴${THIS_MONTH}`);
    // 批量调整到 12345：逐笔 before/after 均掩码（基数=定薪基本工资钳位投影，属薪资敏感口径）
    vm.openAdjust();
    await nextTick();
    emitForm(wrapper, { schemeId: 'SS1', newBase: 12345 });
    await nextTick();
    await clickBodyButton('保存');
    const adjustLogs = hdb.changeLogs.filter(l => l.entity === 'socialEnrollment' && l.field === '基数调整');
    expect(adjustLogs.length).toBeGreaterThan(0);
    for (const l of adjustLogs) {
      expect(l.before).toBe('基数****');
      expect(l.after).toBe('基数****');
    }
    // 停缴留痕本就不含基数（在缴→停缴月），不得夹带明文
    const active = hdb.socialEnrollments.find(e => e.schemeId === 'SS1' && e.endMonth === '')!;
    vm.openStop(active);
    await nextTick();
    await clickBodyButton('保存');
    const stopLog = hdb.changeLogs.find(
      l => l.entity === 'socialEnrollment' && l.entityId === active.id && l.field === '停缴'
    )!;
    expect(stopLog.after).toBe(`停缴月${THIS_MONTH}`);
    expect(
      hdb.changeLogs.filter(l => l.entity === 'socialEnrollment').every(l => !/基数\d/.test(l.before + l.after))
    ).toBe(true);
    // deptManager 持 CHANGELOG_VIEW 不持 PAY/SALARY 码：台账可见但只见掩码（salary-mask.spec.ts 先例）
    setDemoRole('deptManager');
    const logPage = mountPage(ChangeLog);
    await flushPromises();
    await nextTick();
    (logPage.vm as any).fieldKeyword = '基数';
    await nextTick();
    expect(logPage.text()).toContain('基数****');
    expect(logPage.text()).not.toContain('12345');
    (logPage.vm as any).fieldKeyword = '参保登记';
    await nextTick();
    expect(logPage.text()).toContain('基数****');
    expect(logPage.text()).not.toContain('6821');
  });
  it('I1 展示侧掩码（R49）：持 PAY_VIEW 不持 SALARY_VIEW base 列「授权可见」，补授权后明文', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    // 特征值避开与工号/日期数字同形（pay-structure 掩码用例经验）；不重载源数组，种子仍供展示
    hdb.socialEnrollments[0].base = 12345;
    await nextTick();
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    const firstRow = () => wrapper.findAll('tbody tr')[0];
    expect(firstRow().text()).toContain('授权可见');
    expect(firstRow().text()).not.toContain('12345');
    expect((wrapper.vm as any).enrollmentRows[0].baseText).toBe('授权可见');
    // 补 SALARY_VIEW 授权 → 明文恢复（授权侧不回归）
    setAuth(false, new Set([HR_PERMS.PAY_VIEW, HR_PERMS.SALARY_VIEW]));
    await nextTick();
    expect(firstRow().text()).toContain('12345');
    expect((wrapper.vm as any).enrollmentRows[0].baseText).toBe('12345');
  });
  it('I2 批中并发变更（演示态）：首笔留痕后中途停缴第二笔，按 id 重解析跳过不写不留痕', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    shrinkEnrollments();
    await nextTick();
    const vm = wrapper.vm as any;
    const targets = hdb.socialEnrollments.filter(e => e.schemeId === 'SS1' && e.endMonth === '' && e.base !== 12345);
    expect(targets.length).toBeGreaterThan(2);
    const second = targets[1];
    const secondBase = second.base;
    vm.openAdjust();
    await nextTick();
    emitForm(wrapper, { schemeId: 'SS1', newBase: 12345 });
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    // 模拟批中并发：首笔留痕落库即同步停缴第二笔（flush sync 在写入循环让出前生效）
    const stopWatch = watch(
      () => hdb.changeLogs.length,
      n => {
        if (n === logsBefore + 1) second.endMonth = THIS_MONTH;
      },
      { flush: 'sync' }
    );
    await clickBodyButton('保存');
    stopWatch();
    expect(second.endMonth).toBe(THIS_MONTH); // 不得被陈旧快照写回在缴
    expect(second.base).toBe(secondBase); // 批中已停缴笔不调整
    const logs = hdb.changeLogs
      .slice(logsBefore)
      .filter(l => l.entity === 'socialEnrollment' && l.field === '基数调整');
    expect(logs).toHaveLength(targets.length - 1);
    expect(logs.some(l => l.entityId === second.id)).toBe(false);
    for (const en of targets.filter(e => e.id !== second.id)) expect(en.base).toBe(12345);
    expect(toasts.value.some(t => t.type === 'success' && t.text === `基数调整完成：${targets.length - 1} 人`)).toBe(
      true
    );
  });
  it('I2 批中并发变更（后台态）：中途停缴笔跳过，陈旧快照不得把 endMonth 写回在缴', async () => {
    const wrapper = await mountLoaded(SocialEnrollment);
    setDemoMode(false);
    setAuth(true, null);
    shrinkEnrollments();
    await nextTick();
    const targets = hdb.socialEnrollments.filter(e => e.schemeId === 'SS1' && e.endMonth === '' && e.base !== 9123);
    expect(targets.length).toBeGreaterThan(2);
    const secondId = targets[1].id;
    const secondBase = targets[1].base;
    const backendRows: Record<string, any[]> = {
      socialEnrollment: hdb.socialEnrollments.map(e => ({ ...e }))
    };
    let updateCalls = 0;
    vi.mocked(hrUpdate).mockImplementation(async (res: string, payload: any) => {
      updateCalls += 1;
      const rows = backendRows[res] ?? [];
      const idx = rows.findIndex(r => r.id === payload.id);
      if (idx >= 0) rows[idx] = { ...payload };
      if (updateCalls === 1) {
        // 模拟批中并发：首笔落库后另一经办停缴第二笔（回填后 hdb 即可见）
        rows.find(r => r.id === secondId)!.endMonth = THIS_MONTH;
      }
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      (backendRows[resource] ?? []).map(r => ({ ...r }))
    );
    const vm = wrapper.vm as any;
    vm.openAdjust();
    await nextTick();
    emitForm(wrapper, { schemeId: 'SS1', newBase: 9123 });
    await nextTick();
    await clickBodyButton('保存');
    // 第二笔被跳过：总调用 = 目标数 - 1，且无任何 payload 指向第二笔
    expect(hrUpdate).toHaveBeenCalledTimes(targets.length - 1);
    const payloads = vi.mocked(hrUpdate).mock.calls.map(c => c[1] as any);
    expect(payloads.some(p => p.id === secondId)).toBe(false);
    const backendSecond = backendRows.socialEnrollment.find(e => e.id === secondId)!;
    expect(backendSecond.endMonth).toBe(THIS_MONTH);
    expect(backendSecond.base).toBe(secondBase);
    expect(vm.adjusting).toBeNull();
  });
});
