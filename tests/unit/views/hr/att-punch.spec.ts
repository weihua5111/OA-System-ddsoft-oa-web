// tests/unit/views/hr/att-punch.spec.ts
// 20261116-chenweihua：打卡记录管理页面级契约（P1 Task 6，FR-ATT-04 / TC-ATT-13）：
// 列表（员工/时间/来源标签/备注）+日期范围筛选+关键字+分页；
// Excel 导入逐行校验（工号存在/时间格式）→NDialog pre-line 错误报告（R24）→有效行入库 source='import'；
// 缺省时间本地口径（HH:mm 补本地今天）；手工补录 source='manual' 留痕；删除确认+撤销（R42）；
// R31 写入口越权零写入、R29 授权收回关弹窗、R25 后台态「已提交 N 条」措辞、R44 in-flight 并发守卫。
// 口径：本页只写打卡，日汇总重算由 T9 recalcDaily 统一接管（不在本页断言重算）。
// 测试侧兜底（组件本体不背，同 att-shift.spec.ts / roster-guards.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth（后台态用例以 authMock.allow 放行）；
// 4) useDialog 需要 NDialogProvider 包裹（roster.spec.ts 先例），宿主组件包一层再 findComponent 取页面 vm；
// 5) hr-io 的 parseWorkbook 以替身接住（roster-guards 先例），校验层吃行对象不产生真实解析；
// 6) VTU 默认 stub transition 会破坏 NModal 焦点陷阱结构（T4 轮2 经验），还原真 Transition。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NDialogProvider,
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
import { hrCreate, hrList } from '@/service/api/hr';
import Punch from '@/views/hr/attendance/punch.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import HrCrudTable from '@/views/hr/components/hr-crud-table.vue';
import { hdb, localTimestamp, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { parseWorkbook } from '@/views/hr/demo/hr-io';
import { SEED_TODAY } from '@/views/hr/demo/seed';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn(), parseWorkbook: vi.fn() };
});
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: vi.fn() }) }));
// 后台态鉴权可控：默认 false；后台态用例置 true 放行以隔离权限门（att-schedule.spec.ts 先例）。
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
  toasts.value = [];
  vi.mocked(parseWorkbook).mockReset();
  vi.mocked(hrList).mockReset().mockResolvedValue([]);
  vi.mocked(hrCreate).mockReset();
});

function mountPage(page: any) {
  const host = mount(
    defineComponent({
      name: 'PunchHost',
      render: () => h(NDialogProvider, null, { default: () => h(page) })
    }),
    {
      attachTo: document.body,
      // VTU 默认 stub transition 会渲染 <transition-stub> 非 DIV 节点，NModal 内 VFocusTrap
      // 定位主内容误落尾哨兵 → 弹窗内 focus 被抢回（T4 轮2 经验），还原真 Transition。
      global: { components: naiveComponents, stubs: { transition: false, 'transition-group': false } }
    }
  );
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
// 确认层按钮限定在 popover 内找，避免命中表格行内同名触发按钮。
async function clickPopoverButton(text: string) {
  const btn = Array.from(document.querySelectorAll('.n-popover button')).find(
    b => (b.textContent ?? '').trim() === text
  );
  expect(btn, `确认层按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}
function emitForm(wrapper: any, patch: Record<string, any>) {
  const form = wrapper.findComponent(HrForm);
  expect(form.exists()).toBe(true);
  form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), ...patch });
}
// 导入事件替身：parseWorkbook 已被 mock，文件内容不参与解析，只需满足 files/arrayBuffer 形状。
function fakeImportEvent() {
  return {
    target: { files: [{ arrayBuffer: async () => new ArrayBuffer(0) }], value: 'x' }
  } as unknown as Event;
}
// 日期运算全 UTC：输入日确定则输出确定（种子 dayShift / att-schedule.spec.ts 同口径）。
function dateShift(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
// NDatePicker 值域是本地时间戳：本地零点构造，与页面 fmtLocal 本地 getters 互逆。
function ts(date: string): number {
  return new Date(`${date}T00:00:00`).getTime();
}
const YESTERDAY = dateShift(SEED_TODAY, -1);
function firstMember() {
  const g = hdb.attendanceGroups.find(x => x.kind === 'fixed')!;
  return hdb.employees.find(e => e.id === g.memberIds[0])!;
}

describe('打卡记录管理（P1 Task 6）', () => {
  it('演示态装载种子：员工/时间/来源标签/备注渲染，分页 20 行不整表渲染', async () => {
    const wrapper = await mountLoaded(Punch);
    const vm = wrapper.vm as any;
    expect(hdb.punchRecords.length).toBeGreaterThan(20);
    expect(vm.punchRows).toHaveLength(hdb.punchRecords.length);
    // 派生列：员工姓名+工号可搜索；按时间倒序，最新在前
    const seed = hdb.punchRecords[0];
    const emp = hdb.employees.find(e => e.id === seed.userId)!;
    const row = vm.punchRows.find((r: any) => r.id === seed.id);
    expect(row.userName).toBe(emp.name);
    expect(row.employeeNo).toBe(emp.employeeNo);
    const times = vm.punchRows.map((r: any) => r.time);
    expect([...times].sort().reverse()).toEqual(times);
    // 引擎分页：首屏 20 行 + 分页条；来源标签渲染（种子含 device/manual/import 三源）
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    expect(wrapper.findComponent(NPagination).exists()).toBe(true);
    expect(wrapper.text()).toContain('设备');
    const sources = new Set(hdb.punchRecords.map(p => p.source));
    expect(sources.has('manual')).toBe(true);
    expect(sources.has('import')).toBe(true);
  });
  it('日期范围筛选+关键字：昨日+姓名关键字命中含目标打卡（同名多人合法）', async () => {
    const wrapper = await mountLoaded(Punch);
    const vm = wrapper.vm as any;
    const emp = firstMember();
    // 种子边界：固定班首成员昨日恰两条（09:29 上班卡 / 18:05 下班卡），常规抽样避开
    const target = hdb.punchRecords.filter(p => p.userId === emp.id && p.time.startsWith(YESTERDAY));
    expect(target.map(p => p.time).sort()).toEqual([`${YESTERDAY} 09:29:00`, `${YESTERDAY} 18:05:00`]);
    vm.dateRange = [ts(YESTERDAY), ts(YESTERDAY)];
    await nextTick();
    expect(vm.filteredRows.every((r: any) => r.time.startsWith(YESTERDAY))).toBe(true);
    expect(vm.filteredRows.length).toBe(hdb.punchRecords.filter(p => p.time.startsWith(YESTERDAY)).length);
    // P3-R1（日期无关口径）：P0 姓名 SURNAMES[i%10]+GIVEN[i%20] 周期 20，200 人必有同名多人；
    // 引擎 searchKeys includes 命中全部同名员工是合法行为。昨日为工作日时常规抽样给同名成员
    // 各混入 2 条，「恰 2 行」只在昨日恰为周末（无抽样）时侥幸成立——旧断言的日期边界缺陷。
    // 改为：按引擎同一谓词（昨日 + 任一 searchKey includes 姓名）从种子推导期望集，
    // 断言结果集与推导一致（不漏不多），且目标成员昨日 2 条特定时刻打卡必在其中。
    const search = wrapper.find('input[placeholder="搜索关键字"]');
    await search.setValue(emp.name);
    await nextTick();
    const kw = emp.name.trim().toLowerCase();
    const empMap = new Map(hdb.employees.map(e => [e.id, e]));
    const searchKeys = ['userName', 'employeeNo', 'time', 'remark'];
    const expectedIds = hdb.punchRecords
      .filter(p => p.time.startsWith(YESTERDAY))
      .map(p => ({
        ...p,
        userName: empMap.get(p.userId)?.name ?? p.userId,
        employeeNo: empMap.get(p.userId)?.employeeNo ?? ''
      }))
      .filter(r =>
        searchKeys.some(k =>
          String((r as any)[k] ?? '')
            .toLowerCase()
            .includes(kw)
        )
      )
      .map(p => p.id)
      .sort();
    const got = (wrapper.findComponent(HrCrudTable).vm as any).filtered as any[];
    expect(got.map(r => r.id).sort()).toEqual(expectedIds);
    // 所有结果行均为昨日+同名（同名多人是合法 includes 行为，非缺陷）
    expect(got.every(r => r.time.startsWith(YESTERDAY) && r.userName.includes(emp.name))).toBe(true);
    // 目标成员昨日 2 条特定时刻打卡必在结果中
    expect(
      got
        .filter(r => r.userId === emp.id)
        .map(r => r.time)
        .sort()
    ).toEqual([`${YESTERDAY} 09:29:00`, `${YESTERDAY} 18:05:00`]);
    // 同名成员数有限（姓名周期 20 × 部门步长 12 → 组内同名 ≤3 人 ×2 条），昨日命中必在一屏内，
    // DOM 行数与目标时刻可直接断言；若种子扩容超屏，此断言显式失败提示改用分页口径。
    expect(got.length).toBeLessThanOrEqual(20);
    expect(wrapper.findAll('tbody tr')).toHaveLength(got.length);
    expect(wrapper.text()).toContain(`${YESTERDAY} 09:29:00`);
    expect(wrapper.text()).toContain(`${YESTERDAY} 18:05:00`);
    // 清空范围恢复全量
    vm.dateRange = null;
    await search.setValue('');
    await nextTick();
    expect(vm.filteredRows).toHaveLength(hdb.punchRecords.length);
  });
  it('Excel 导入逐行校验（TC-ATT-13）：错误报告 pre-line 逐行列出，有效行入库 source=import 并留痕', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    vi.mocked(parseWorkbook).mockResolvedValue([
      { 工号: emp.employeeNo, 打卡时间: `${YESTERDAY} 09:00`, 备注: '导入补登' },
      { 工号: 'NOEXIST', 打卡时间: `${YESTERDAY} 09:00` },
      { 工号: emp.employeeNo, 打卡时间: '2026-13-01 09:00' },
      { 工号: emp.employeeNo, 打卡时间: `${YESTERDAY} 25:00` },
      { 工号: '  ', 打卡时间: `${YESTERDAY} 09:00` },
      { 工号: emp.employeeNo, 打卡时间: '' }
    ]);
    const before = hdb.punchRecords.length;
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    await flushPromises();
    await nextTick();
    // NDialog 错误报告：标题通过/失败计数，内容逐行且 pre-line 保留换行（R24）
    const dlg = document.querySelector('.n-dialog');
    expect(dlg, '导入错误报告应弹 NDialog').toBeTruthy();
    expect(dlg!.textContent).toContain('1 通过 / 5 失败');
    expect(dlg!.textContent).toContain('第2行：工号不存在：NOEXIST');
    expect(dlg!.textContent).toContain('第3行：时间格式错误');
    expect(dlg!.textContent).toContain('第4行：时间格式错误');
    expect(dlg!.textContent).toContain('第5行：工号不能为空');
    expect(dlg!.textContent).toContain('第6行：打卡时间不能为空');
    const contentDiv = dlg!.querySelector('.n-dialog__content div') as HTMLElement;
    expect(contentDiv.style.whiteSpace).toBe('pre-line');
    // 有效行入库：source='import'，秒缺省补 :00 与种子口径一致，逐条留痕
    expect(hdb.punchRecords).toHaveLength(before + 1);
    const added = hdb.punchRecords[hdb.punchRecords.length - 1];
    expect(added).toMatchObject({
      userId: emp.id,
      time: `${YESTERDAY} 09:00:00`,
      source: 'import',
      remark: '导入补登'
    });
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ entity: 'punchRecord', entityId: added.id, entityName: emp.name, field: '导入' });
    expect(mine[0].after).toContain(`${YESTERDAY} 09:00:00`);
    expect(toasts.value.some(t => t.text === '成功导入 1 条打卡')).toBe(true);
  });
  it('导入缺省时间本地口径：HH:mm 补本地今天；损坏文件明确报错且可重选', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    vi.mocked(parseWorkbook).mockResolvedValue([{ 工号: emp.employeeNo, 打卡时间: '09:15' }]);
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    await flushPromises();
    const added = hdb.punchRecords[hdb.punchRecords.length - 1];
    expect(added.time).toBe(`${localTimestamp().slice(0, 10)} 09:15:00`);
    expect(added.source).toBe('import');
    // 损坏文件：解析失败不产生未处理 rejection，提示后 input 复位可重选同一文件
    vi.mocked(parseWorkbook).mockRejectedValue(new Error('bad file'));
    const ev = fakeImportEvent();
    const before = hdb.punchRecords.length;
    await (wrapper.vm as any).onImportFile(ev);
    await flushPromises();
    expect(hdb.punchRecords).toHaveLength(before);
    expect(document.body.textContent).toContain('文件解析失败');
    expect((ev.target as any).value).toBe('');
  });
  it('手工补录：表单保存入库 source=manual 留痕；HH:mm 缺省日期取本地今天', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    await clickWrapperButton(wrapper, '手工补录');
    emitForm(wrapper, { userId: emp.id, time: `${YESTERDAY} 08:00`, remark: '忘打卡' });
    await nextTick();
    const logs = hdb.changeLogs.length;
    await clickBodyButton('保存');
    const added = hdb.punchRecords[hdb.punchRecords.length - 1];
    expect(added).toMatchObject({
      userId: emp.id,
      time: `${YESTERDAY} 08:00:00`,
      source: 'manual',
      remark: '忘打卡'
    });
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      entity: 'punchRecord',
      entityId: added.id,
      entityName: emp.name,
      field: '手工补录',
      before: ''
    });
    expect(mine[0].after).toContain(`${YESTERDAY} 08:00:00`);
    expect((wrapper.vm as any).editing).toBeNull();
    // HH:mm-only：日期补本地今天（localTimestamp 口径，非 UTC）
    await clickWrapperButton(wrapper, '手工补录');
    emitForm(wrapper, { userId: emp.id, time: '08:30', remark: '' });
    await nextTick();
    await clickBodyButton('保存');
    const second = hdb.punchRecords[hdb.punchRecords.length - 1];
    expect(second.time).toBe(`${localTimestamp().slice(0, 10)} 08:30:00`);
    expect(second.source).toBe('manual');
  });
  it('补录校验门：非法时间/不存在员工/必填缺失均拒保存零写入', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    const before = hdb.punchRecords.length;
    await clickWrapperButton(wrapper, '手工补录');
    emitForm(wrapper, { userId: emp.id, time: '8:00' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.punchRecords).toHaveLength(before);
    expect(document.body.textContent).toContain('打卡时间');
    expect((wrapper.vm as any).editing).toBeTruthy();
    // 非法日历日（2026-02-30）同样拦截
    emitForm(wrapper, { userId: emp.id, time: '2026-02-30 09:00' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.punchRecords).toHaveLength(before);
    // 残留模型直调：不存在员工拒绝
    emitForm(wrapper, { userId: 'GHOST', time: `${YESTERDAY} 09:00` });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.punchRecords).toHaveLength(before);
    expect(document.body.textContent).toContain('员工不存在');
    // 必填缺失：HrForm validate 拦截
    emitForm(wrapper, { userId: emp.id, time: '' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.punchRecords).toHaveLength(before);
    expect((wrapper.vm as any).editing).toBeTruthy();
  });
  it('删除：先弹确认，确认后删除留痕，撤销恢复原位+补痕；降权后撤销被拦（R42）', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    // 造一条今日最晚打卡：倒序排首行，行内按钮可定位
    await clickWrapperButton(wrapper, '手工补录');
    emitForm(wrapper, { userId: emp.id, time: `${SEED_TODAY} 23:59`, remark: '待删' });
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.punchRecords[hdb.punchRecords.length - 1];
    const originalIdx = hdb.punchRecords.length - 1;
    const delBtn = wrapper
      .findAll('tbody tr')[0]
      .findAll('button')
      .find((b: any) => b.text() === '删除');
    expect(delBtn).toBeTruthy();
    await delBtn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(hdb.punchRecords.some(p => p.id === added.id)).toBe(true); // 未确认前不动数据
    await clickPopoverButton('删除');
    expect(hdb.punchRecords.some(p => p.id === added.id)).toBe(false);
    expect(hdb.changeLogs.some(l => l.entity === 'punchRecord' && l.entityId === added.id && l.field === '删除')).toBe(
      true
    );
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.punchRecords[originalIdx].id).toBe(added.id);
    const undoLog = hdb.changeLogs.find(
      l => l.entity === 'punchRecord' && l.entityId === added.id && l.field === '撤销删除'
    );
    expect(undoLog).toBeTruthy();
    expect(undoLog!.after).toContain(`${SEED_TODAY} 23:59:00`);
    // 再删一次，toast 存续期角色切为 employee：撤销闭包权限复核拦截，零恢复零留痕
    await (wrapper.vm as any).removePunch(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.punchRecords.some(p => p.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无写入口，直调导入/补录/删除被拒零写入，补录弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Punch);
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '手工补录')).toBe(false);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '导入')).toBe(false);
    expect(wrapper.findAll('tbody button')).toHaveLength(0);
    const before = hdb.punchRecords.length;
    // 直调导入：不解析文件零入库
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    expect(parseWorkbook).not.toHaveBeenCalled();
    expect(hdb.punchRecords).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    // 直调删除：零删除
    await (wrapper.vm as any).removePunch(hdb.punchRecords[0]);
    expect(hdb.punchRecords).toHaveLength(before);
    // 残留调用路径：手工置入补录模型后直调保存，仍被权限门拒绝且零写入
    (wrapper.vm as any).openCreate();
    expect((wrapper.vm as any).editing).toBeNull();
    (wrapper.vm as any).editing = { userId: hdb.punchRecords[0].userId, time: '09:00', remark: '' };
    await (wrapper.vm as any).savePunch();
    expect(hdb.punchRecords).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    // R29：hrAdmin 打开补录弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openCreate();
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('后台态导入：逐条经 backendWrite 路由不本地双写，措辞「已提交 N 条」（R25）', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    // 切后台态但不重载源数组：员工仍为种子供工号校验（att-schedule.spec.ts 同口径）。
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: any[] = [];
    vi.mocked(hrCreate).mockImplementation(async (_res: string, payload: any) => {
      backendRows.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      resource === 'punchRecord' ? backendRows.map(r => ({ ...r })) : []
    );
    vi.mocked(parseWorkbook).mockResolvedValue([
      { 工号: emp.employeeNo, 打卡时间: `${YESTERDAY} 09:00` },
      { 工号: emp.employeeNo, 打卡时间: `${YESTERDAY} 18:00` }
    ]);
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    await flushPromises();
    await nextTick();
    expect(hrCreate).toHaveBeenCalledTimes(2);
    expect(vi.mocked(hrCreate).mock.calls.every(c => c[0] === 'punchRecord')).toBe(true);
    // 回填后本地表即后台表：不本地双写、不本地留痕（后台态留痕由后端事务负责）
    expect(hdb.punchRecords).toHaveLength(2);
    expect(hdb.changeLogs.slice(logs).filter(l => l.entity === 'punchRecord')).toHaveLength(0);
    expect(toasts.value.some(t => t.text === '已提交 2 条（失败见逐条提示）')).toBe(true);
  });
  it('后台态并发导入：in-flight 守卫拒绝第二次进入，不重复提交（R44）', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: any[] = [];
    vi.mocked(hrCreate).mockImplementation(async (_res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      resource === 'punchRecord' ? backendRows.map(r => ({ ...r })) : []
    );
    vi.mocked(parseWorkbook).mockResolvedValue([{ 工号: emp.employeeNo, 打卡时间: `${YESTERDAY} 09:00` }]);
    const vm = wrapper.vm as any;
    const p1 = vm.onImportFile(fakeImportEvent());
    const p2 = vm.onImportFile(fakeImportEvent()); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    expect(hrCreate).toHaveBeenCalledTimes(1);
    expect(toasts.value.some(t => t.text === '打卡写入进行中')).toBe(true);
  });
  it('守卫早退复位 input：无权限/in-flight 拒绝后重选同一文件仍可触发（T6 审查 Minor-1）', async () => {
    const wrapper = await mountLoaded(Punch);
    const emp = firstMember();
    // 无权限守卫：employee 直调导入被拒，input 须复位（否则重选同一文件不触发 change）
    setDemoRole('employee');
    await nextTick();
    const denied = fakeImportEvent();
    await (wrapper.vm as any).onImportFile(denied);
    expect((denied.target as any).value).toBe('');
    expect(parseWorkbook).not.toHaveBeenCalled();
    // in-flight 守卫：后台态慢写下第二次进入被拒，其 input 同样须复位
    setDemoRole('hrAdmin');
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: any[] = [];
    vi.mocked(hrCreate).mockImplementation(async (_res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      resource === 'punchRecord' ? backendRows.map(r => ({ ...r })) : []
    );
    vi.mocked(parseWorkbook).mockResolvedValue([{ 工号: emp.employeeNo, 打卡时间: `${YESTERDAY} 09:00` }]);
    const vm = wrapper.vm as any;
    const ev1 = fakeImportEvent();
    const ev2 = fakeImportEvent();
    const p1 = vm.onImportFile(ev1);
    const p2 = vm.onImportFile(ev2);
    await Promise.all([p1, p2]);
    await flushPromises();
    expect((ev2.target as any).value).toBe('');
    expect(toasts.value.some(t => t.text === '打卡写入进行中')).toBe(true);
  });
});
