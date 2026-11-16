// tests/unit/views/hr/pay-tax.spec.ts
// 20261116-chenweihua：专项附加扣除页面级契约（P2 Task 6，FR-PAY-04）：
// 7 类申报 CRUD（kind select/monthlyAmount>0/year）/同员工同类同年重复拒绝（编辑自身不误伤）/
// HR 审核标记（reviewed toggle+留痕）/删除撤销（R42）/导出申报口径文件（exportRows 按筛选，R23 引擎同口径）；
// 扣除金额是政策定额非薪资派生：展示与留痕均不掩码（口径区别于参保基数=定薪投影，T5 C1 不适用本页）；
// 编辑变更口径后 reviewed 重置待重审（核算只消费 reviewed 记录，改额不重审会静默放行）；
// R31 写入口越权零写入、R29 授权收回关弹窗、R44 in-flight 并发守卫、后台态 syncFailed 判定失败链可重试；
// 草稿 id 打开弹窗一次生成，失败重试复用同 id（T4 I1 口径，防重试幻影记录）。
// 测试侧兜底（组件本体不背，同 pay-social.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例 allow 放行）；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body；
// 5) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 经验），还原真 Transition；
// 6) hr-io 的 exportRows 以替身接住（att-monthly 先例），导出断言吃调用参数不产生真实下载。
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
  NSwitch,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import * as authModule from '@/hooks/business/auth';
import TaxDeduction from '@/views/hr/payroll/tax-deduction.vue';
import { HR_PERMS } from '@/views/hr/core/perms';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows } from '@/views/hr/demo/hr-io';
import { seedTaxDeductions } from '@/views/hr/demo/seed-payroll';

// 测试替身导出 setAuthMock（真模块无此导出，cast 取用避免 TS2305）。
const setAuth = (authModule as any).setAuthMock as (allow: boolean, codes: Set<string> | null) => void;

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn() };
});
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
  vi.mocked(exportRows).mockReset();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'PayTaxHost', render: () => h(page) }), {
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
// 新申报取次年避开种子年度撞重复门；U1 种子首员工在职。
const NEW_DED = { userId: 'U1', kind: '继续教育', monthlyAmount: 400, year: YEAR + 1 };

describe('专项附加扣除（P2 Task 6，FR-PAY-04）', () => {
  it('演示态装载种子申报并渲染员工/类别/月度扣除额/年度/审核状态', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    expect(hdb.taxDeductions.length).toBe(seedTaxDeductions.length);
    expect(hdb.taxDeductions.length).toBeGreaterThan(0);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20); // 引擎分页 20
    const rows = (wrapper.vm as any).deductionRows as any[];
    const first = hdb.taxDeductions[0];
    expect(rows[0].userName).toBe(hdb.employees.find(e => e.id === first.userId)!.name);
    expect(rows[0].reviewedText).toBe(first.reviewed ? '已审核' : '未审核');
    expect(wrapper.text()).toContain(first.kind);
    expect(wrapper.text()).toContain(String(first.monthlyAmount));
  });
  it('新增申报保存入库：reviewed 初始 false、留痕金额明文（政策定额不掩码）、弹窗关闭', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const before = hdb.taxDeductions.length;
    await clickWrapperButton(wrapper, '新增申报');
    const vm = wrapper.vm as any;
    const draftId = vm.editing.draftId;
    expect(draftId).toBeTruthy(); // 草稿 id 打开弹窗即一次生成（T4 I1）
    emitForm(wrapper, NEW_DED);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.taxDeductions).toHaveLength(before + 1);
    const added = hdb.taxDeductions.find(d => d.id === draftId)!;
    expect(added.userId).toBe('U1');
    expect(added.kind).toBe('继续教育');
    expect(added.monthlyAmount).toBe(400);
    expect(added.year).toBe(YEAR + 1);
    expect(added.reviewed).toBe(false);
    const log = hdb.changeLogs.find(
      l => l.entity === 'taxDeduction' && l.entityId === added.id && l.field === '申报登记'
    );
    expect(log).toBeTruthy();
    expect(log!.after).toContain('400'); // 政策定额非薪资派生，留痕明文（区别于参保基数掩码口径）
    expect(vm.editing).toBeNull();
  });
  it('同员工同类同年重复拒绝零写入；同年不同类放行；编辑自身不误伤', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const d0 = hdb.taxDeductions[0];
    const before = hdb.taxDeductions.length;
    await clickWrapperButton(wrapper, '新增申报');
    emitForm(wrapper, { userId: d0.userId, kind: d0.kind, monthlyAmount: 999, year: d0.year });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.taxDeductions).toHaveLength(before);
    expect(document.body.textContent).toContain('该员工该年度已有同类申报');
    expect(vm.editing).toBeTruthy();
    // 同年不同类放行（取该员工该年度未申报的类别）
    const used = new Set(hdb.taxDeductions.filter(d => d.userId === d0.userId && d.year === d0.year).map(d => d.kind));
    const freeKind = [
      '子女教育',
      '继续教育',
      '大病医疗',
      '住房贷款利息',
      '住房租金',
      '赡养老人',
      '3岁以下婴幼儿照护'
    ].find(k => !used.has(k as any))!;
    emitForm(wrapper, { kind: freeKind });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.taxDeductions).toHaveLength(before + 1);
    // 编辑自身（同员工同类同年）保存放行
    vm.openEdit(hdb.taxDeductions[0]);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.taxDeductions).toHaveLength(before + 1);
    expect(vm.editing).toBeNull();
  });
  it('数据门：金额 0/负/NaN、坏年度、非法类别、离职员工拒保存零写入', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const before = hdb.taxDeductions.length;
    await clickWrapperButton(wrapper, '新增申报');
    const cases: [Record<string, any>, string][] = [
      [{ monthlyAmount: 0 }, '月度扣除额须为大于 0'],
      [{ monthlyAmount: -100 }, '月度扣除额须为大于 0'],
      [{ year: 12 }, '年度须为有效年份'],
      [{ kind: '不存在的类别' }, '扣除类别不合法']
    ];
    for (const [patch, msg] of cases) {
      emitForm(wrapper, { ...NEW_DED, ...patch });
      await nextTick();
      await clickBodyButton('保存');
      expect(hdb.taxDeductions).toHaveLength(before);
      expect(document.body.textContent).toContain(msg);
    }
    // 离职员工
    const left = hdb.employees.find(e => e.empStatus === 'left')!;
    emitForm(wrapper, { ...NEW_DED, userId: left.id });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.taxDeductions).toHaveLength(before);
    expect(document.body.textContent).toContain('仅在职员工可申报');
    // NaN 金额（残留模型直调须直接置模型：emitForm 经渲染队列生效，同步直调会读到旧模型；
    // NInputNumber 清空产 null 由 required 拦，NaN 只能残留模型构造，pay-social 先例）
    Object.assign(vm.editing, { ...NEW_DED, monthlyAmount: Number.NaN });
    const pending = vm.saveDeduction();
    vm.editing.monthlyAmount = null;
    await pending;
    await nextTick();
    expect(hdb.taxDeductions).toHaveLength(before);
    expect(document.body.textContent).toContain('月度扣除额须为大于 0');
    expect(vm.editing).toBeTruthy();
  });
  it('编辑写回真源：金额/年度更新+留痕前后值明文；变更口径后 reviewed 重置待重审', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const d = hdb.taxDeductions.find(x => x.reviewed)!;
    const oldAmount = d.monthlyAmount;
    vm.openEdit(d);
    await nextTick();
    expect(vm.editing.monthlyAmount).toBe(oldAmount); // 回显真源
    emitForm(wrapper, { monthlyAmount: 2500 });
    await nextTick();
    await clickBodyButton('保存');
    expect(d.monthlyAmount).toBe(2500);
    expect(d.reviewed).toBe(false); // 核算只消费 reviewed，改额须重审
    const log = hdb.changeLogs.find(l => l.entity === 'taxDeduction' && l.entityId === d.id && l.field === '申报编辑')!;
    expect(log.before).toContain(String(oldAmount));
    expect(log.after).toContain('2500');
    expect(vm.editing).toBeNull();
  });
  it('HR 审核标记：未审核→已审核→取消审核往返，逐次留痕前后状态', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const d = hdb.taxDeductions.find(x => !x.reviewed)!;
    await vm.toggleReviewed(d);
    await flushPromises();
    expect(d.reviewed).toBe(true);
    const onLog = hdb.changeLogs.find(
      l => l.entity === 'taxDeduction' && l.entityId === d.id && l.field === '审核' && l.after === '已审核'
    )!;
    expect(onLog.before).toBe('未审核');
    expect(onLog.entityName).toContain(d.kind);
    await vm.toggleReviewed(d);
    await flushPromises();
    expect(d.reviewed).toBe(false);
    expect(
      hdb.changeLogs.some(
        l =>
          l.entity === 'taxDeduction' &&
          l.entityId === d.id &&
          l.field === '审核' &&
          l.before === '已审核' &&
          l.after === '未审核'
      )
    ).toBe(true);
  });
  it('删除+撤销恢复+留痕；降权后撤销被拦（R42）', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const d = hdb.taxDeductions[hdb.taxDeductions.length - 1];
    const before = hdb.taxDeductions.length;
    await vm.removeDeduction(d);
    await flushPromises();
    expect(hdb.taxDeductions).toHaveLength(before - 1);
    expect(hdb.changeLogs.some(l => l.entity === 'taxDeduction' && l.entityId === d.id && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.taxDeductions).toHaveLength(before);
    expect(hdb.taxDeductions.some(x => x.id === d.id)).toBe(true);
    expect(hdb.changeLogs.some(l => l.entity === 'taxDeduction' && l.entityId === d.id && l.field === '撤销删除')).toBe(
      true
    );
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截，零恢复零留痕
    await vm.removeDeduction(hdb.taxDeductions.find(x => x.id === d.id)!);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.taxDeductions.some(x => x.id === d.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('删除→窗口内重建同键→撤销被拒：唯一门复查防双记录（T7 扣除翻倍个税少算）', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const d = hdb.taxDeductions[0];
    const key = { userId: d.userId, kind: d.kind, year: d.year };
    await vm.removeDeduction(d);
    await flushPromises();
    const afterDelete = hdb.taxDeductions.length;
    // toast 存续期内新建同 userId+kind+year 申报（新 id，唯一门放行）
    vm.openCreate();
    await nextTick();
    emitForm(wrapper, { ...key, monthlyAmount: 500 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.taxDeductions).toHaveLength(afterDelete + 1);
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    // 撤销闭包复查唯一门：同键已存在则拒绝回插，零恢复零留痕
    expect(hdb.taxDeductions).toHaveLength(afterDelete + 1);
    const sameKey = hdb.taxDeductions.filter(
      x => x.userId === key.userId && x.kind === key.kind && x.year === key.year
    );
    expect(sameKey).toHaveLength(1);
    expect(sameKey[0].monthlyAmount).toBe(500); // 存活的是新建记录，非旧记录回插
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
    expect(document.body.textContent).toContain('该员工该年度已有同类申报');
  });
  it('toast 存续期演示→后台切换：撤销拒绝把演示记录回插后台数组（幻影）', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    const d = hdb.taxDeductions[0];
    await vm.removeDeduction(d);
    await flushPromises();
    // 切后台并整轮替换数据源（hrList 默认空数组）：删除闭包捕获的是演示记录
    setDemoMode(false);
    setAuth(true, null);
    await reloadHrData();
    await flushPromises();
    const backendRows = hdb.taxDeductions;
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.taxDeductions).toBe(backendRows); // 数组身份未动，零回插
    expect(hdb.taxDeductions.some(x => x.id === d.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
    expect(document.body.textContent).toContain('已切换后台数据源');
  });
  it('导出申报口径：exportRows 按页面筛选+引擎关键字（R23），列含月度扣除额明文', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    const vm = wrapper.vm as any;
    vm.filterYear = YEAR;
    vm.filterReviewed = '1';
    await nextTick();
    const expected = hdb.taxDeductions.filter(d => d.year === YEAR && d.reviewed);
    await vm.onExport();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, cols, filename] = vi.mocked(exportRows).mock.calls[0] as any[];
    expect(rows).toHaveLength(expected.length);
    expect(rows.every((r: any) => r.reviewedText === '已审核' && r.year === YEAR)).toBe(true);
    expect(cols.some((c: any) => c.key === 'monthlyAmount' && c.title === '月度扣除额')).toBe(true);
    expect(filename).toBe('专项附加扣除申报');
    expect(toasts.value.some(t => t.type === 'success' && t.text === `已导出 ${expected.length} 条`)).toBe(true);
    // 引擎关键字过滤同口径进导出（R23）
    const name = hdb.employees.find(e => e.id === expected[0].userId)!.name;
    await wrapper.find('input[placeholder="搜索关键字"]').setValue(name);
    await vm.onExport();
    const [rows2] = vi.mocked(exportRows).mock.calls[1] as any[];
    expect(rows2.length).toBe(
      expected.filter(d => hdb.employees.find(e => e.id === d.userId)!.name.includes(name)).length
    );
    expect(rows2.length).toBeGreaterThan(0);
    // 类别筛选叠加
    vm.filterKind = '子女教育';
    vm.filterReviewed = null;
    await nextTick();
    await vm.onExport();
    const [rows3] = vi.mocked(exportRows).mock.calls[2] as any[];
    expect(rows3.every((r: any) => r.kind === '子女教育')).toBe(true);
  });
  it('金额展示不掩码：仅 PAY_VIEW 无 SALARY_VIEW 仍明文（政策定额非薪资派生，区别于参保基数）', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    hdb.taxDeductions[0].monthlyAmount = 12345; // 特征值避开与工号/日期数字同形
    await nextTick();
    setDemoMode(false);
    setAuth(false, new Set([HR_PERMS.PAY_VIEW]));
    await nextTick();
    const firstRow = wrapper.findAll('tbody tr')[0];
    expect(firstRow.text()).toContain('12345');
    expect(firstRow.text()).not.toContain('授权可见');
  });
  it('employee 无页面可见性与写入口，直调保存/审核/删除/导出被拒，弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(TaxDeduction);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('无薪酬查看权限');
    expect(wrapper.findAll('tbody tr')).toHaveLength(0);
    const vm = wrapper.vm as any;
    const before = hdb.taxDeductions.length;
    const reviewedBefore = hdb.taxDeductions[0].reviewed;
    vm.openCreate();
    expect(vm.editing).toBeNull();
    // 残留调用路径：手工置入模型后直调写入口与导出，均被权限门拒绝且零写入零导出
    vm.editing = { ...NEW_DED };
    await vm.saveDeduction();
    await vm.toggleReviewed(hdb.taxDeductions[0]);
    await vm.removeDeduction(hdb.taxDeductions[0]);
    await vm.onExport();
    expect(hdb.taxDeductions).toHaveLength(before);
    expect(hdb.taxDeductions[0].reviewed).toBe(reviewedBefore);
    expect(exportRows).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('无薪酬编辑权限');
    expect(document.body.textContent).toContain('无薪酬查看权限');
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
  it('后台态新建失败链：create 失败不本地双写，重试复用同草稿 id 成功闭环（syncFailed+T4 I1）', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    setDemoMode(false);
    setAuth(true, null);
    const backendRows: Record<string, any[]> = { taxDeduction: hdb.taxDeductions.map(d => ({ ...d })) };
    let failOnce = true;
    vi.mocked(hrCreate).mockImplementation(async (res: string, payload: any) => {
      if (res === 'taxDeduction' && failOnce) {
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
    const draftId = vm.editing.draftId;
    emitForm(wrapper, NEW_DED);
    await nextTick();
    const logsBefore = hdb.changeLogs.length;
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(vm.editing).toBeTruthy();
    expect(toasts.value.some(t => t.type === 'error' && t.text === '同步失败，请重试')).toBe(true);
    await clickBodyButton('保存');
    expect(hrCreate).toHaveBeenCalledTimes(2);
    // 重试复用同草稿 id：换新 id 重发会在后端留下幻影记录（T4 I1 口径）
    const ids = vi.mocked(hrCreate).mock.calls.map(c => (c[1] as any).id);
    expect(ids).toEqual([draftId, draftId]);
    expect(hdb.taxDeductions.some(d => d.id === draftId && d.kind === '继续教育')).toBe(true);
    expect(vm.editing).toBeNull();
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'taxDeduction')).toHaveLength(0);
  });
  it('后台态审核：经 backendWrite 路由不本地双写；in-flight 守卫拒绝并发进入（R44）', async () => {
    const wrapper = await mountLoaded(TaxDeduction);
    setDemoMode(false);
    setAuth(true, null);
    const d = hdb.taxDeductions.find(x => !x.reviewed)!;
    const backendRows: Record<string, any[]> = { taxDeduction: hdb.taxDeductions.map(x => ({ ...x })) };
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
    const logsBefore = hdb.changeLogs.length;
    const p1 = vm.toggleReviewed(d);
    const p2 = vm.toggleReviewed(d); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrUpdate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '扣除写入进行中')).toBe(true);
    expect(hdb.taxDeductions.find(x => x.id === d.id)!.reviewed).toBe(true);
    expect(hdb.changeLogs.slice(logsBefore).filter(l => l.entity === 'taxDeduction')).toHaveLength(0);
  });
});
