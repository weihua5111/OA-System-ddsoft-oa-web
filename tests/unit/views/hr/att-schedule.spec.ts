// tests/unit/views/hr/att-schedule.spec.ts
// 20261116-chenweihua：排班管理页面级契约（P1 Task 5，FR-ATT-03 / TC-ATT-03）：
// 排班制组选择/成员×日期月视图/月切换/批量排班落位/同日唯一（批量覆盖=更新而非重复插入）/
// 复制上周（源周→目标周映射、空源不写）/单元格改班/批量校验门/成员分页（大组不整页渲染）/
// R31 写入口越权零写入、R29 授权收回关单元格编辑。
// 测试侧兜底（组件本体不背，同 att-shift.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDatePicker/NSelect 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按先例 mock 掉 useAuth。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDatePicker,
  NEmpty,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hrCreate, hrList } from '@/service/api/hr';
import Schedule from '@/views/hr/attendance/schedule.vue';
import { hdb, toasts } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { SEED_TODAY } from '@/views/hr/demo/seed';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }), useRouter: () => ({ push: vi.fn() }) }));
// 后台态鉴权可控：默认 false；并发守卫用例置 true 放行以隔离权限门（reminder.spec.ts R44 先例）。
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
  NDatePicker,
  NEmpty,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTooltip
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
});

function mountPage(page: any) {
  const host = mount(defineComponent({ name: 'HrPageHost', render: () => h(page) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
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
// 日期运算全 UTC：输入日确定则输出确定，不受运行时时区跨日影响（与种子 dayShift 同口径）。
function dateShift(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function mondayOf(date: string): string {
  const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return dateShift(date, -dow);
}
// NDatePicker 值域是本地时间戳：本地零点构造，与页面 fmtLocal 本地 getters 互逆。
function ts(date: string): number {
  return new Date(`${date}T00:00:00`).getTime();
}
function dupKeys(): string[] {
  const seen = new Set<string>();
  const dups: string[] = [];
  hdb.schedules.forEach(s => {
    const key = `${s.userId}|${s.date}`;
    if (seen.has(key)) dups.push(key);
    seen.add(key);
  });
  return dups;
}
function scheduledGroup() {
  return hdb.attendanceGroups.find(g => g.kind === 'scheduled')!;
}

describe('排班管理（P1 Task 5）', () => {
  it('默认选中排班制组：候选仅 scheduled，成员×日期网格渲染种子班次', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    expect(vm.groupOptions.map((o: any) => o.value)).toEqual([ag.id]);
    expect(vm.groupId).toBe(ag.id);
    expect(vm.members).toHaveLength(ag.memberIds.length);
    // 演示组约 17 人 ≤ 页容量：直接渲染，不出分页
    expect(wrapper.findComponent(NPagination).exists()).toBe(false);
    const seedRow = hdb.schedules[0];
    vm.month = seedRow.date.slice(0, 7);
    await nextTick();
    expect(wrapper.findAll('thead th')).toHaveLength(vm.monthDates.length + 1);
    expect(wrapper.findAll('tbody tr')).toHaveLength(ag.memberIds.length);
    // 精确定位种子行对应单元格：成员行序 × 日期列序
    const mi = vm.members.findIndex((m: any) => m.id === seedRow.userId);
    const di = vm.monthDates.indexOf(seedRow.date);
    expect(mi).toBeGreaterThanOrEqual(0);
    expect(di).toBeGreaterThanOrEqual(0);
    const cell = wrapper.findAll('tbody tr')[mi].findAll('td')[di + 1];
    const shift = hdb.shifts.find(s => s.id === seedRow.shiftId)!;
    expect(cell.text()).toBe(shift.name);
    expect(vm.scheduleOf(seedRow.userId, seedRow.date).shiftId).toBe(seedRow.shiftId);
  });
  it('月切换：上一月/下一月按钮步进且日期列数随月变化', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    vm.month = '2026-02';
    await nextTick();
    expect(vm.monthDates).toHaveLength(28);
    expect(wrapper.findAll('thead th')).toHaveLength(29);
    await clickWrapperButton(wrapper, '下一月');
    expect(vm.month).toBe('2026-03');
    expect(vm.monthDates).toHaveLength(31);
    await clickWrapperButton(wrapper, '上一月');
    await clickWrapperButton(wrapper, '上一月');
    expect(vm.month).toBe('2026-01');
    expect(vm.monthDates).toHaveLength(31);
  });
  it('批量排班：日期范围×班次为全组成员逐日落位并留痕', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    const start = dateShift(SEED_TODAY, 1);
    const end = dateShift(SEED_TODAY, 3);
    const before = hdb.schedules.length;
    vm.batchRange = [ts(start), ts(end)];
    vm.batchShiftId = 'SH2';
    await vm.applyBatch();
    await flushPromises();
    expect(hdb.schedules.length).toBe(before + ag.memberIds.length * 3);
    ag.memberIds.forEach(userId => {
      [start, dateShift(start, 1), end].forEach(date => {
        expect(vm.scheduleOf(userId, date)?.shiftId).toBe('SH2');
      });
    });
    expect(dupKeys()).toEqual([]);
    expect(hdb.changeLogs.filter(l => l.entity === 'schedule' && l.field === '批量排班')).toHaveLength(
      ag.memberIds.length * 3
    );
    expect(document.body.textContent).toContain('批量排班完成');
  });
  it('同日唯一（TC-ATT-03 口径）：批量覆盖同人同日=更新 shiftId 而非重复插入，重复同班零写入', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    const day = hdb.schedules[0].date; // 种子工作日：全组成员该日必有排班行
    const oldShifts = new Map(ag.memberIds.map(id => [id, vm.scheduleOf(id, day).shiftId]));
    const before = hdb.schedules.length;
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = 'SH3';
    await vm.applyBatch();
    await flushPromises();
    expect(hdb.schedules.length).toBe(before); // 覆盖不增行
    expect(dupKeys()).toEqual([]);
    ag.memberIds.forEach(id => {
      expect(vm.scheduleOf(id, day).shiftId).toBe('SH3');
    });
    const changed = ag.memberIds.filter(id => oldShifts.get(id) !== 'SH3').length;
    const logs = hdb.changeLogs.filter(l => l.entity === 'schedule' && l.field === '批量排班');
    expect(logs).toHaveLength(changed);
    expect(logs.every(l => l.before && l.after.includes('晚班'))).toBe(true);
    // 幂等：同范围同班次再跑一遍，零写入零留痕
    const logCount = hdb.changeLogs.length;
    await vm.applyBatch();
    await flushPromises();
    expect(hdb.schedules.length).toBe(before);
    expect(hdb.changeLogs.length).toBe(logCount);
  });
  it('复制上周：源周逐日映射到目标周（含既有行覆盖更新），源周不动', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    const srcMon = dateShift(mondayOf(SEED_TODAY), 7);
    const tgtMon = dateShift(srcMon, 7);
    // 构造源周：整周早班，再把一人一天改成晚班，保证复制断言能区分逐日班次
    vm.batchRange = [ts(srcMon), ts(dateShift(srcMon, 6))];
    vm.batchShiftId = 'SH2';
    await vm.applyBatch();
    await vm.onCellShift(ag.memberIds[0], dateShift(srcMon, 2), 'SH3');
    // 目标周预置一条不同班次：复制须覆盖更新而非重复插入
    await vm.onCellShift(ag.memberIds[1], tgtMon, 'SH1');
    const srcSnapshot = hdb.schedules
      .filter(s => s.date >= srcMon && s.date <= dateShift(srcMon, 6))
      .map(s => `${s.userId}|${s.date}|${s.shiftId}`)
      .sort();
    const before = hdb.schedules.length;
    // 目标周任一天均可触发：周一归一化后整周映射
    vm.copyTargetDate = ts(dateShift(tgtMon, 3));
    await vm.copyLastWeek();
    await flushPromises();
    expect(hdb.schedules.length).toBe(before + ag.memberIds.length * 7 - 1);
    expect(dupKeys()).toEqual([]);
    ag.memberIds.forEach(userId => {
      for (let i = 0; i < 7; i += 1) {
        const src = vm.scheduleOf(userId, dateShift(srcMon, i));
        const tgt = vm.scheduleOf(userId, dateShift(tgtMon, i));
        expect(tgt?.shiftId).toBe(src.shiftId);
      }
    });
    expect(
      hdb.schedules
        .filter(s => s.date >= srcMon && s.date <= dateShift(srcMon, 6))
        .map(s => `${s.userId}|${s.date}|${s.shiftId}`)
        .sort()
    ).toEqual(srcSnapshot);
    expect(hdb.changeLogs.filter(l => l.entity === 'schedule' && l.field === '复制上周')).toHaveLength(
      ag.memberIds.length * 7
    );
  });
  it('复制上周空源：源周无排班行时提示且不写入', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    vm.copyTargetDate = ts(dateShift(mondayOf(SEED_TODAY), 56));
    const before = hdb.schedules.length;
    await vm.copyLastWeek();
    await flushPromises();
    expect(hdb.schedules.length).toBe(before);
    expect(document.body.textContent).toContain('上周无排班');
    expect(hdb.changeLogs.some(l => l.field === '复制上周')).toBe(false);
  });
  it('单元格改班：点击进入编辑，选班写入（新建/更新）并留痕，编辑态复位', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    const date = dateShift(SEED_TODAY, 2);
    vm.month = date.slice(0, 7);
    await nextTick();
    vm.openCellEdit(ag.memberIds[0], date);
    await nextTick();
    expect(vm.cellEdit).toEqual({ userId: ag.memberIds[0], date });
    expect(wrapper.findComponent(NTable).findComponent(NSelect).exists()).toBe(true);
    await vm.onCellShift(ag.memberIds[0], date, 'SH3');
    await flushPromises();
    expect(vm.scheduleOf(ag.memberIds[0], date).shiftId).toBe('SH3');
    expect(vm.cellEdit).toBeNull();
    const before = hdb.schedules.length;
    await vm.onCellShift(ag.memberIds[0], date, 'SH2');
    await flushPromises();
    expect(hdb.schedules.length).toBe(before); // 更新不增行
    expect(vm.scheduleOf(ag.memberIds[0], date).shiftId).toBe('SH2');
    const logs = hdb.changeLogs.filter(l => l.entity === 'schedule' && l.field === '改班');
    expect(logs).toHaveLength(2);
    expect(logs[1].before).toContain('晚班');
    expect(logs[1].after).toContain('早班');
  });
  it('批量校验门：缺范围/缺班次/超 62 天/班次不存在/非排班制组均拒绝零写入', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const before = hdb.schedules.length;
    const day = dateShift(SEED_TODAY, 1);
    vm.batchRange = null;
    vm.batchShiftId = 'SH2';
    await vm.applyBatch();
    expect(document.body.textContent).toContain('请选择日期范围');
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = null;
    await vm.applyBatch();
    expect(document.body.textContent).toContain('请选择班次');
    vm.batchRange = [ts(day), ts(dateShift(day, 62))];
    vm.batchShiftId = 'SH2';
    await vm.applyBatch();
    expect(document.body.textContent).toContain('62');
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = 'SHX';
    await vm.applyBatch();
    expect(document.body.textContent).toContain('班次不存在');
    // 残留 groupId 指向固定班组：写入口按「仅排班制」复核拒绝
    vm.batchShiftId = 'SH2';
    vm.groupId = hdb.attendanceGroups.find(g => g.kind === 'fixed')!.id;
    await vm.applyBatch();
    expect(document.body.textContent).toContain('排班制');
    expect(hdb.schedules.length).toBe(before);
    expect(hdb.changeLogs.some(l => l.entity === 'schedule')).toBe(false);
  });
  it('employee 无写入口：批量/复制/改班直调全拒零写入，R29 收权关单元格编辑', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountPage(Schedule);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(wrapper.findAll('button').some((b: any) => b.text() === '批量排班')).toBe(false);
    expect(wrapper.findAll('button').some((b: any) => b.text() === '复制上周')).toBe(false);
    const ag = scheduledGroup();
    const day = dateShift(SEED_TODAY, 1);
    const before = hdb.schedules.length;
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = 'SH2';
    await vm.applyBatch();
    vm.copyTargetDate = ts(day);
    await vm.copyLastWeek();
    await vm.onCellShift(ag.memberIds[0], day, 'SH2');
    await flushPromises();
    expect(hdb.schedules.length).toBe(before);
    expect(hdb.changeLogs.some(l => l.entity === 'schedule')).toBe(false);
    expect(document.body.textContent).toContain('无考勤编辑权限');
    vm.openCellEdit(ag.memberIds[0], day);
    expect(vm.cellEdit).toBeNull();
    // R29：hrAdmin 进入单元格编辑后收回授权 → 编辑态关闭
    setDemoRole('hrAdmin');
    await nextTick();
    vm.openCellEdit(ag.memberIds[0], day);
    expect(vm.cellEdit).toBeTruthy();
    setDemoRole('employee');
    await nextTick();
    expect(vm.cellEdit).toBeNull();
  });
  it('空态不塌陷：无排班制组/组无成员均渲染空态容器，写入口拒绝', async () => {
    await reloadHrData();
    hdb.attendanceGroups.forEach(g => {
      g.kind = 'fixed';
    });
    const wrapper = mountPage(Schedule);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.groupOptions).toEqual([]);
    expect(vm.groupId).toBeNull();
    expect(wrapper.find('.hr-schedule__empty').exists()).toBe(true);
    expect(wrapper.findComponent(NEmpty).exists()).toBe(true);
    const day = dateShift(SEED_TODAY, 1);
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = 'SH2';
    const before = hdb.schedules.length;
    await vm.applyBatch();
    expect(hdb.schedules.length).toBe(before);
    // 组存在但无成员：同样空态承载
    await reloadHrData();
    scheduledGroup().memberIds = [];
    const wrapper2 = mountPage(Schedule);
    await flushPromises();
    await nextTick();
    expect(wrapper2.find('.hr-schedule__empty').exists()).toBe(true);
    expect(document.body.textContent).toContain('成员');
  });
  it('大组成员分页：25 人组只渲染 20 行，批量仍覆盖全组成员', async () => {
    await reloadHrData();
    const ag = scheduledGroup();
    const extra = hdb.employees
      .filter(e => (e.empStatus === 'regular' || e.empStatus === 'probation') && !ag.memberIds.includes(e.id))
      .slice(0, 25 - ag.memberIds.length);
    ag.memberIds.push(...extra.map(e => e.id));
    const wrapper = mountPage(Schedule);
    await flushPromises();
    await nextTick();
    const vm = wrapper.vm as any;
    expect(vm.members).toHaveLength(25);
    expect(vm.pagedMembers).toHaveLength(20);
    expect(wrapper.findAll('tbody tr')).toHaveLength(20);
    expect(wrapper.findComponent(NPagination).exists()).toBe(true);
    vm.memberPage = 2;
    await nextTick();
    expect(vm.pagedMembers).toHaveLength(5);
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    // 批量写入口径是全组成员而非当前页
    const day = dateShift(SEED_TODAY, 1);
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = 'SH2';
    const before = hdb.schedules.length;
    await vm.applyBatch();
    await flushPromises();
    expect(hdb.schedules.length).toBe(before + 25);
    ag.memberIds.forEach(id => {
      expect(vm.scheduleOf(id, day)?.shiftId).toBe('SH2');
    });
  });
  it('复制上周幂等：有源但目标周已一致时提示无变化，区别于空源文案', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const srcMon = dateShift(mondayOf(SEED_TODAY), 7);
    const tgtMon = dateShift(srcMon, 7);
    vm.batchRange = [ts(srcMon), ts(dateShift(srcMon, 6))];
    vm.batchShiftId = 'SH2';
    await vm.applyBatch();
    vm.copyTargetDate = ts(tgtMon);
    await vm.copyLastWeek();
    await flushPromises();
    const before = hdb.schedules.length;
    const logCount = hdb.changeLogs.length;
    // 第二次复制：源周有排班但目标周已一致 → 幂等 no-op，文案不得误报「上周无排班可复制」
    await vm.copyLastWeek();
    await flushPromises();
    await nextTick();
    expect(hdb.schedules.length).toBe(before);
    expect(hdb.changeLogs.length).toBe(logCount);
    expect(document.body.textContent).toContain('目标周与上周一致，无变化');
    expect(document.body.textContent).not.toContain('上周无排班可复制');
  });
  it('单元格改班成员归属：非当前组成员拒绝零写入零留痕，组成员正常', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    const outsider = hdb.employees.find(e => !ag.memberIds.includes(e.id))!;
    expect(outsider).toBeTruthy();
    const day = dateShift(SEED_TODAY, 1);
    const before = hdb.schedules.length;
    await vm.onCellShift(outsider.id, day, 'SH2');
    await flushPromises();
    await nextTick();
    expect(vm.scheduleOf(outsider.id, day)).toBeUndefined();
    expect(hdb.schedules.length).toBe(before);
    expect(hdb.changeLogs.some(l => l.entity === 'schedule')).toBe(false);
    expect(document.body.textContent).toContain('不在当前考勤组');
    // 守卫只拦非组成员：同日正式成员照常写入
    await vm.onCellShift(ag.memberIds[0], day, 'SH2');
    await flushPromises();
    expect(vm.scheduleOf(ag.memberIds[0], day)?.shiftId).toBe('SH2');
  });
  it('后台态并发批量：in-flight 守卫拒绝第二次进入，全表无重复键（R44）', async () => {
    const wrapper = await mountLoaded(Schedule);
    const vm = wrapper.vm as any;
    const ag = scheduledGroup();
    const day = dateShift(SEED_TODAY, 1);
    vm.batchRange = [ts(day), ts(day)];
    vm.batchShiftId = 'SH2';
    // 切后台态但不重载源数组：组/成员/班次仍为种子（reminder.spec.ts R44 用例同口径）。
    // hrCreate 延迟模拟 in-flight 窗口；hrList('schedule') 返回模拟后台表，
    // backendWrite→reloadDataset 回填链路与真实一致。无守卫时两跑都在回填前读到「无行」，
    // 会各自 create 同人同日第二条。
    setDemoMode(false);
    authMock.allow = true;
    const backendRows: any[] = [];
    vi.mocked(hrCreate).mockClear();
    vi.mocked(hrCreate).mockImplementation(async (_res: string, payload: any) => {
      await new Promise(resolve => {
        setTimeout(resolve, 5);
      });
      backendRows.push({ ...payload });
      return {};
    });
    vi.mocked(hrList).mockImplementation(async (resource: string) =>
      resource === 'schedule' ? backendRows.map(r => ({ ...r })) : []
    );
    const p1 = vm.applyBatch();
    const p2 = vm.applyBatch(); // 不 await 第一跑：守卫必须在 in-flight 窗口内拒绝
    await Promise.all([p1, p2]);
    await flushPromises();
    await nextTick();
    expect(dupKeys()).toEqual([]);
    expect(hrCreate).toHaveBeenCalledTimes(ag.memberIds.length);
    expect(document.body.textContent).toContain('排班写入进行中');
    ag.memberIds.forEach(id => {
      expect(vm.scheduleOf(id, day)?.shiftId).toBe('SH2');
    });
    // 复位 mock 与演示态，防实现泄漏到后续用例（R45 口径）
    vi.mocked(hrCreate).mockReset();
    vi.mocked(hrList).mockReset();
    vi.mocked(hrList).mockResolvedValue([]);
    setDemoMode(true);
  });
});
