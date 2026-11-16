// tests/unit/views/hr/att-shift.spec.ts
// 20261116-chenweihua：班次管理 + 考勤组管理页面级契约（P1 Task 4，同任务两页合测）：
// 班次 CRUD 留痕/HH:mm 格式门/负数阈值门/被考勤组引用禁删/删除撤销；
// 考勤组 CRUD/固定班必须关联班次/排班制提示去排班页/成员部门多选与加班开关/成员有排班禁删/撤销；
// R31 写入口越权零写入（保存/删除/撤销）、R29 授权收回关弹窗、R42 撤销闭包权限复核+恢复留痕。
// 测试侧兜底（组件本体不背，同 certificate.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NModal 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth；
// 4) NModal/NPopconfirm teleport 到 body，弹层内按钮/文本断言统一走 document.body。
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
  NTreeSelect,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Shift from '@/views/hr/attendance/shift.vue';
import Group from '@/views/hr/attendance/group.vue';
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
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => routerMock }));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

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
  NTreeSelect,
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
  toasts.value = [];
  routerMock.push.mockClear();
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'HrPageHost', render: () => h(page) }), {
    attachTo: document.body,
    // VTU 默认 stub transition 会渲染 <transition-stub> 非 DIV 节点，NModal 内 VFocusTrap.getMainEl
    // 按「下一个 DIV 兄弟」定位主内容会误落到尾哨兵 → 弹窗内任何 focus 都被抢回哨兵，
    // NTreeSelect 过滤输入聚焦即被 blur 关菜单。还原真 Transition 保证焦点陷阱结构正确。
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
const NEW_SHIFT = {
  name: '通宵班',
  workStart: '22:00',
  workEnd: '06:00',
  flexMinutes: 0,
  breakStart: '02:00',
  breakEnd: '03:00',
  lateThreshold: 10,
  earlyThreshold: 10
};

describe('班次管理（P1 Task 4）', () => {
  it('演示态装载 3 条种子并渲染时段/引用计数', async () => {
    const wrapper = await mountLoaded(Shift);
    expect(hdb.shifts).toHaveLength(3);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
    expect(wrapper.text()).toContain('标准班');
    expect(wrapper.text()).toContain('09:00 ~ 18:00');
    // 种子三组 shiftId 均为 SH1 → 引用计数 3
    const rows = (wrapper.vm as any).shiftRows as any[];
    expect(rows.find(r => r.id === 'SH1').refCount).toBe(3);
    expect(rows.find(r => r.id === 'SH2').refCount).toBe(0);
  });
  it('新建班次：弹窗表单保存入库并留痕', async () => {
    const wrapper = await mountLoaded(Shift);
    await clickWrapperButton(wrapper, '新建班次');
    emitForm(wrapper, NEW_SHIFT);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(4);
    const added = hdb.shifts[3];
    expect(added.name).toBe('通宵班');
    expect(added.workStart).toBe('22:00');
    expect(added.workEnd).toBe('06:00');
    expect(hdb.changeLogs.some(l => l.entity === 'shift' && l.entityId === added.id && l.field === '新增')).toBe(true);
    expect((wrapper.vm as any).editing).toBeNull();
  });
  it('时间格式门：非 HH:mm 拒绝保存零写入', async () => {
    const wrapper = await mountLoaded(Shift);
    await clickWrapperButton(wrapper, '新建班次');
    emitForm(wrapper, { ...NEW_SHIFT, workStart: '9:00' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(3);
    expect(document.body.textContent).toContain('HH:mm');
    expect((wrapper.vm as any).editing).toBeTruthy();
  });
  it('阈值门：负数迟到阈值拒绝保存零写入', async () => {
    const wrapper = await mountLoaded(Shift);
    await clickWrapperButton(wrapper, '新建班次');
    emitForm(wrapper, { ...NEW_SHIFT, lateThreshold: -5 });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(3);
    expect(document.body.textContent).toContain('不能为负');
  });
  it('休息时段成对门：半开区间两向均拒保存零写入，全空放行（I1）', async () => {
    const wrapper = await mountLoaded(Shift);
    await clickWrapperButton(wrapper, '新建班次');
    // 只填开始：规则层 toMinutes('')=0 会把 00:00~breakEnd 当休息扣除，必须拦
    emitForm(wrapper, { ...NEW_SHIFT, breakStart: '02:00', breakEnd: '' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(3);
    expect(document.body.textContent).toContain('休息时段须成对填写或全空');
    // 只填结束：反向同样拦
    emitForm(wrapper, { ...NEW_SHIFT, breakStart: '', breakEnd: '03:00' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(3);
    expect((wrapper.vm as any).editing).toBeTruthy();
    // 全空合法：无休息班次可保存
    emitForm(wrapper, { ...NEW_SHIFT, breakStart: '', breakEnd: '' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(4);
    expect(hdb.shifts[3].breakStart).toBe('');
    expect(hdb.shifts[3].breakEnd).toBe('');
  });
  it('数值门：非数字阈值拒绝保存零写入，NaN 不得绕过负数门（Minor-4）', async () => {
    const wrapper = await mountLoaded(Shift);
    await clickWrapperButton(wrapper, '新建班次');
    emitForm(wrapper, { ...NEW_SHIFT, lateThreshold: 'abc' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(3);
    expect(document.body.textContent).toContain('须为有效数字');
    expect((wrapper.vm as any).editing).toBeTruthy();
    // 残留模型直调路径：NaN 字面量同样被拒
    emitForm(wrapper, { ...NEW_SHIFT, flexMinutes: Number.NaN });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.shifts).toHaveLength(3);
  });
  it('编辑班次写回真源并留痕前后值', async () => {
    const wrapper = await mountLoaded(Shift);
    const sh = hdb.shifts[1];
    (wrapper.vm as any).openEdit(sh);
    await nextTick();
    emitForm(wrapper, { lateThreshold: 15 });
    await nextTick();
    await clickBodyButton('保存');
    expect(sh.lateThreshold).toBe(15);
    expect(
      hdb.changeLogs.some(
        l => l.entity === 'shift' && l.entityId === sh.id && l.field === '班次信息' && l.after.includes('迟到15')
      )
    ).toBe(true);
  });
  it('引用禁删：被考勤组引用的班次删除被拒不产生留痕', async () => {
    const wrapper = await mountLoaded(Shift);
    await (wrapper.vm as any).removeShift(hdb.shifts[0]);
    await flushPromises();
    expect(hdb.shifts).toHaveLength(3);
    expect(document.body.textContent).toContain('被考勤组引用');
    expect(hdb.changeLogs.some(l => l.entity === 'shift' && l.field === '删除')).toBe(false);
  });
  it('删除无引用班次：先弹确认，确认后删除并可撤销恢复原位+留痕（R42）', async () => {
    const wrapper = await mountLoaded(Shift);
    await clickWrapperButton(wrapper, '新建班次');
    emitForm(wrapper, NEW_SHIFT);
    await nextTick();
    await clickBodyButton('保存');
    const added = hdb.shifts[3];
    // 行内删除按钮：新班次在第 4 行
    const delBtn = wrapper
      .findAll('tbody tr')[3]
      .findAll('button')
      .find((b: any) => b.text() === '删除');
    expect(delBtn).toBeTruthy();
    await delBtn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(hdb.shifts).toHaveLength(4); // 未确认前不动数据
    await clickPopoverButton('删除');
    expect(hdb.shifts).toHaveLength(3);
    expect(hdb.changeLogs.some(l => l.entity === 'shift' && l.entityId === added.id && l.field === '删除')).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.shifts).toHaveLength(4);
    expect(hdb.shifts[3].id).toBe(added.id);
    const log = hdb.changeLogs.find(l => l.entity === 'shift' && l.entityId === added.id && l.field === '撤销删除');
    expect(log).toBeTruthy();
    expect(log!.after).toContain('通宵班');
    // 再删一次，toast 存续期角色切为 employee：撤销闭包权限复核拦截，零恢复零留痕
    await (wrapper.vm as any).removeShift(added);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.shifts.some(s => s.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无班次写入口，直调保存/删除被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Shift);
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建班次')).toBe(false);
    expect(wrapper.findAll('tbody button')).toHaveLength(0);
    const before = hdb.shifts.length;
    await (wrapper.vm as any).removeShift(hdb.shifts[2]);
    expect(hdb.shifts).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    (wrapper.vm as any).openCreate();
    expect((wrapper.vm as any).editing).toBeNull();
    // 残留调用路径：手工置入编辑模型后直调保存，仍被权限门拒绝且零写入
    (wrapper.vm as any).editing = { ...NEW_SHIFT };
    await (wrapper.vm as any).saveShift();
    expect(hdb.shifts).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    // R29：hrAdmin 打开编辑弹窗后收回授权 → 弹窗关闭
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openEdit(hdb.shifts[0]);
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect((wrapper.vm as any).editing).toBeNull();
  });
});

describe('考勤组管理（P1 Task 4）', () => {
  it('演示态装载 3 条种子并渲染制度/班次/成员数', async () => {
    const wrapper = await mountLoaded(Group);
    expect(hdb.attendanceGroups).toHaveLength(3);
    expect(wrapper.findAll('tbody tr')).toHaveLength(3);
    const text = wrapper.text();
    expect(text).toContain('研发固定班');
    expect(text).toContain('固定班');
    expect(text).toContain('排班制');
    expect(text).toContain('自由工时');
    expect(text).toContain('标准班');
    const rows = (wrapper.vm as any).groupRows as any[];
    expect(rows.find(r => r.id === 'AG1').memberCount).toBe(hdb.attendanceGroups[0].memberIds.length);
  });
  it('新建固定班组：表单+成员/部门多选+加班开关保存入库并留痕', async () => {
    const wrapper = await mountLoaded(Group);
    await clickWrapperButton(wrapper, '新建考勤组');
    emitForm(wrapper, { name: '测试固定组', kind: 'fixed', shiftId: 'SH2' });
    await nextTick();
    // 成员为页面直渲 NSelect multiple；部门为 NTreeSelect multiple（NSelect 不支持树形 options，轮2 修正）
    const multis = wrapper.findAllComponents(NSelect).filter((s: any) => s.props('multiple') === true);
    expect(multis).toHaveLength(1);
    multis[0].vm.$emit('update:value', ['U1', 'U2']);
    const deptTree = wrapper.findComponent(NTreeSelect);
    expect(deptTree.exists()).toBe(true);
    expect(deptTree.props('multiple')).toBe(true);
    deptTree.vm.$emit('update:value', ['D4']);
    await nextTick();
    // 页头 HrDemoSwitch 也含 NSwitch，加班开关限定在弹窗子树内定位，避免误触演示开关。
    wrapper.findComponent(NModal).findComponent(NSwitch).vm.$emit('update:value', true);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.attendanceGroups).toHaveLength(4);
    const added = hdb.attendanceGroups[3];
    expect(added.name).toBe('测试固定组');
    expect(added.kind).toBe('fixed');
    expect(added.shiftId).toBe('SH2');
    expect(added.memberIds).toEqual(['U1', 'U2']);
    expect(added.deptIds).toEqual(['D4']);
    expect(added.overtimeEnabled).toBe(true);
    expect(
      hdb.changeLogs.some(l => l.entity === 'attendanceGroup' && l.entityId === added.id && l.field === '新增')
    ).toBe(true);
  });
  it('部门多选 NTreeSelect：树形 options+子部门名过滤命中+tag 回显部门名（I2 轮2）', async () => {
    const wrapper = await mountLoaded(Group);
    await clickWrapperButton(wrapper, '新建考勤组');
    // NSelect 不支持树形 options（filterOptions 仅递归 type:'group'，createValOptMap 只映射顶层）：
    // 部门必须走 NTreeSelect（roster.vue 真先例），否则子部门搜不到、选中 tag 显示裸 id。
    const tree = wrapper.findComponent(NTreeSelect);
    expect(tree.exists()).toBe(true);
    expect(tree.props('multiple')).toBe(true);
    const options = tree.props('options') as any[];
    // 种子三层：D1 根；D2-D8 挂 D1；D9/D10 挂 D8；D11/D12 挂 D4 —— 根仅 D1，key/label/children 字段
    expect(options).toHaveLength(1);
    expect(options[0].key).toBe('D1');
    expect(options[0].label).toBe('总经办');
    const d4 = options[0].children.find((o: any) => o.key === 'D4');
    expect(d4.label).toBe('研发中心');
    expect(d4.children.map((o: any) => o.key)).toEqual(['D11', 'D12']);
    const d8 = options[0].children.find((o: any) => o.key === 'D8');
    expect(d8.children.map((o: any) => o.key)).toEqual(['D9', 'D10']);
    // 叶子不带空 children（避免渲染无效展开箭头）；全部 12 个部门都在树内可达
    expect(d4.children[0].children).toBeUndefined();
    const count = (list: any[]): number => list.reduce((n, o) => n + 1 + count(o.children ?? []), 0);
    expect(count(options)).toBe(hdb.depts.length);
    // 行为级：打开下拉，按两层深的子部门名（D11 运营部）过滤可命中——前轮 NSelect 平铺映射搜不到
    await tree.find('.n-base-selection').trigger('click');
    await flushPromises();
    await nextTick();
    const filterInput = tree.find('input');
    expect(filterInput.exists()).toBe(true);
    await filterInput.setValue('运营');
    await flushPromises();
    await nextTick();
    const menu = document.querySelector('.n-tree-select-menu');
    expect(menu, '下拉菜单应已打开').toBeTruthy();
    expect(menu!.textContent).toContain('运营部');
    expect(menu!.textContent).not.toContain('财务部');
    // 点击命中节点：真组件 emit 写回 editing.deptIds；选中 tag 显示部门名而非裸 id
    const node = Array.from(menu!.querySelectorAll('.n-tree-node-content')).find(n =>
      (n.textContent ?? '').includes('运营部')
    );
    expect(node, '过滤后应渲染「运营部」节点').toBeTruthy();
    (node as HTMLElement).click();
    await flushPromises();
    await nextTick();
    expect((wrapper.vm as any).editing.deptIds).toEqual(['D11']);
    const selectionText = tree.find('.n-base-selection').text();
    expect(selectionText).toContain('运营部');
    expect(selectionText).not.toContain('D11');
    // 多选写回保留断言：父+子两节点保存入库
    emitForm(wrapper, { name: '树选组', kind: 'fixed', shiftId: 'SH2' });
    await nextTick();
    tree.vm.$emit('update:value', ['D4', 'D11']);
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.attendanceGroups[3].deptIds).toEqual(['D4', 'D11']);
  });
  it('非固定班组保存清空残留 shiftId，不留隐形引用（Minor-3）', async () => {
    const wrapper = await mountLoaded(Group);
    await clickWrapperButton(wrapper, '新建考勤组');
    emitForm(wrapper, { name: '排班组', kind: 'scheduled', shiftId: 'SH1' });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.attendanceGroups).toHaveLength(4);
    expect(hdb.attendanceGroups[3].kind).toBe('scheduled');
    expect(hdb.attendanceGroups[3].shiftId).toBe('');
  });
  it('固定班未关联班次拒绝保存零写入', async () => {
    const wrapper = await mountLoaded(Group);
    await clickWrapperButton(wrapper, '新建考勤组');
    emitForm(wrapper, { name: '缺班次组', kind: 'fixed', shiftId: null });
    await nextTick();
    await clickBodyButton('保存');
    expect(hdb.attendanceGroups).toHaveLength(3);
    expect((wrapper.vm as any).editing).toBeTruthy();
  });
  it('排班制组：弹窗内提示去排班页并可跳转', async () => {
    const wrapper = await mountLoaded(Group);
    await clickWrapperButton(wrapper, '新建考勤组');
    emitForm(wrapper, { name: '新排班组', kind: 'scheduled' });
    await nextTick();
    expect(document.body.textContent).toContain('排班页');
    await clickBodyButton('去排班');
    expect(routerMock.push).toHaveBeenCalledWith('/hr/attendance/schedule');
  });
  it('编辑考勤组写回真源并留痕，工作副本不污染真源', async () => {
    const wrapper = await mountLoaded(Group);
    const ag = hdb.attendanceGroups[0];
    const beforeMembers = [...ag.memberIds];
    (wrapper.vm as any).openEdit(ag);
    await nextTick();
    emitForm(wrapper, { name: '研发固定班-改' });
    await nextTick();
    (wrapper.vm as any).editing.memberIds.push('U1');
    expect(ag.memberIds).toEqual(beforeMembers); // 未保存前真源不动
    await clickBodyButton('保存');
    expect(ag.name).toBe('研发固定班-改');
    expect(ag.memberIds).toHaveLength(beforeMembers.length + 1);
    expect(
      hdb.changeLogs.some(
        l =>
          l.entity === 'attendanceGroup' &&
          l.entityId === ag.id &&
          l.field === '考勤组信息' &&
          l.after.includes('研发固定班-改')
      )
    ).toBe(true);
  });
  it('引用禁删：成员存在排班记录的考勤组删除被拒', async () => {
    const wrapper = await mountLoaded(Group);
    const scheduled = hdb.attendanceGroups.find(g => g.kind === 'scheduled')!;
    expect(hdb.schedules.some(s => scheduled.memberIds.includes(s.userId))).toBe(true);
    await (wrapper.vm as any).removeGroup(scheduled);
    await flushPromises();
    expect(hdb.attendanceGroups).toHaveLength(3);
    expect(document.body.textContent).toContain('排班');
    expect(hdb.changeLogs.some(l => l.entity === 'attendanceGroup' && l.field === '删除')).toBe(false);
  });
  it('删除无排班引用的组：确认后删除，撤销恢复+留痕；降权后撤销被拦（R42）', async () => {
    const wrapper = await mountLoaded(Group);
    const free = hdb.attendanceGroups.find(g => g.kind === 'free')!;
    expect(hdb.schedules.some(s => free.memberIds.includes(s.userId))).toBe(false);
    await (wrapper.vm as any).removeGroup(free);
    await flushPromises();
    await nextTick();
    expect(hdb.attendanceGroups).toHaveLength(2);
    expect(
      hdb.changeLogs.some(l => l.entity === 'attendanceGroup' && l.entityId === free.id && l.field === '删除')
    ).toBe(true);
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.attendanceGroups).toHaveLength(3);
    expect(hdb.attendanceGroups[2].id).toBe(free.id);
    expect(
      hdb.changeLogs.some(l => l.entity === 'attendanceGroup' && l.entityId === free.id && l.field === '撤销删除')
    ).toBe(true);
    // 再删一次，toast 存续期降为 employee：撤销闭包复核拦截
    await (wrapper.vm as any).removeGroup(free);
    await flushPromises();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.attendanceGroups.some(g => g.id === free.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
  it('employee 无考勤组写入口，直调保存/删除被拒，编辑弹窗兜底关闭（R31/R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Group);
    await flushPromises();
    await nextTick();
    expect(wrapper.findAll('button').some((b: any) => b.text() === '新建考勤组')).toBe(false);
    expect(wrapper.findAll('tbody button')).toHaveLength(0);
    const before = hdb.attendanceGroups.length;
    await (wrapper.vm as any).removeGroup(hdb.attendanceGroups[2]);
    expect(hdb.attendanceGroups).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    (wrapper.vm as any).openCreate();
    expect((wrapper.vm as any).editing).toBeNull();
    (wrapper.vm as any).editing = {
      name: '越权组',
      kind: 'fixed',
      shiftId: 'SH1',
      memberIds: [],
      deptIds: [],
      overtimeEnabled: false
    };
    await (wrapper.vm as any).saveGroup();
    expect(hdb.attendanceGroups).toHaveLength(before);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openEdit(hdb.attendanceGroups[0]);
    await nextTick();
    expect((wrapper.vm as any).editing).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect((wrapper.vm as any).editing).toBeNull();
  });
});
