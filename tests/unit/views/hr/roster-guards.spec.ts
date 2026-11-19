// tests/unit/views/hr/roster-guards.spec.ts
// 20261115-chenweihua：终审 R49 花名册三件事的页面级契约：
// I1——写边界守卫回填（R31/R42 同口径）：导出/导入/批量删除直调被拒零写入、确认弹窗存续期
// 角色切换后确认被拒、toast 撤销闭包复核；
// I2——导入建档/批量删除/撤销恢复逐人留痕（FR-CORE-08）；
// M1——phone 搜索 oracle：无 PROFILE_EDIT 者关键字不纳入手机号列，精确手机号搜不到人。
// 测试侧兜底与 roster.spec.ts 先例同口径：注册真 N* 组件、ResizeObserver stub、NDialogProvider 包裹、
// mock useAuth 截断 import 链；hr-io 的 exportRows/parseWorkbook 以替身接住，不产生真实下载/解析。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import type { DOMWrapper, VueWrapper } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDialogProvider,
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NTreeSelect
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Roster from '@/views/hr/core/roster.vue';
import { hdb, localTimestamp } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { exportRows, parseWorkbook } from '@/views/hr/demo/hr-io';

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
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push: vi.fn() }) }));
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
  NEmpty,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NTreeSelect
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoRole('hrAdmin');
  vi.mocked(parseWorkbook).mockReset();
});
beforeEach(async () => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  await reloadHrData();
});

function mountRoster() {
  const host = mount(
    defineComponent({
      name: 'RosterGuardHost',
      render: () => h(NDialogProvider, null, { default: () => h(Roster) })
    }),
    { attachTo: document.body, global: { components: naiveComponents } }
  );
  wrappers.push(host);
  return host.findComponent(Roster);
}
function findButtonByText(root: VueWrapper | DOMWrapper<Element>, text: string): DOMWrapper<Element> | undefined {
  return root.findAll('button').find(b => b.text() === text);
}
// 导入事件替身：parseWorkbook 已被 mock，文件内容不参与解析，只需满足 files/arrayBuffer 形状。
function fakeImportEvent() {
  return {
    target: { files: [{ arrayBuffer: async () => new ArrayBuffer(0) }], value: '' }
  } as unknown as Event;
}
async function confirmDialog() {
  const btn = Array.from(document.querySelectorAll('.n-dialog button')).find(b => b.textContent === '删除');
  expect(btn).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

describe('花名册写边界守卫（R49 I1）', () => {
  it('employee 直调导出被拒：零导出零写入', async () => {
    setDemoRole('employee');
    const wrapper = mountRoster();
    await nextTick();
    await (wrapper.vm as any).onExport();
    expect(exportRows).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('无花名册导出权限');
  });
  it('employee 直调导入被拒：不解析文件零建档', async () => {
    setDemoRole('employee');
    const wrapper = mountRoster();
    await nextTick();
    const count = hdb.employees.length;
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    expect(parseWorkbook).not.toHaveBeenCalled();
    expect(hdb.employees.length).toBe(count);
    expect(wrapper.text()).toContain('无花名册导入权限');
  });
  it('employee 直调批量删除被拒：不弹确认零删除', async () => {
    setDemoRole('employee');
    const wrapper = mountRoster();
    await nextTick();
    const count = hdb.employees.length;
    (wrapper.vm as any).checkedKeys = [hdb.employees[0].id];
    await (wrapper.vm as any).onBatchDelete();
    await flushPromises();
    expect(document.body.textContent).not.toContain('将删除');
    expect(hdb.employees.length).toBe(count);
    expect(wrapper.text()).toContain('无档案编辑权限');
  });
  it('确认弹窗存续期降为 employee：点确认被拒零删除（R42 同口径）', async () => {
    const wrapper = mountRoster();
    await nextTick();
    await wrapper.find('tbody .n-data-table-td--selection .n-checkbox').trigger('click');
    await findButtonByText(wrapper, '批量删除')!.trigger('click');
    await flushPromises();
    expect(document.body.textContent).toContain('将删除 1 名员工档案');
    setDemoRole('employee');
    await nextTick();
    const count = hdb.employees.length;
    await confirmDialog();
    expect(hdb.employees.length).toBe(count);
    expect(wrapper.text()).toContain('无档案编辑权限');
  });
  it('toast 存续期降为 employee：点撤销不恢复零留痕（R42 同口径）', async () => {
    const wrapper = mountRoster();
    await nextTick();
    await wrapper.find('tbody .n-data-table-td--selection .n-checkbox').trigger('click');
    await findButtonByText(wrapper, '批量删除')!.trigger('click');
    await flushPromises();
    await confirmDialog();
    expect(hdb.employees.length).toBe(199);
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.employees.length).toBe(199);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
});

describe('花名册审计留痕（R49 I2）', () => {
  it('导入建档逐人留痕，缺省入职日期取本地日历日（M3）', async () => {
    vi.mocked(parseWorkbook).mockResolvedValue([{ 工号: '20269901', 姓名: '导入甲', 手机号: '13812345678' }]);
    const wrapper = mountRoster();
    await nextTick();
    const count = hdb.employees.length;
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).onImportFile(fakeImportEvent());
    await flushPromises();
    expect(hdb.employees.length).toBe(count + 1);
    const added = hdb.employees.find(e => e.employeeNo === '20269901')!;
    expect(added.entryDate).toBe(localTimestamp().slice(0, 10));
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({
      entity: 'employee',
      entityId: added.id,
      entityName: '导入甲',
      field: '导入建档',
      before: '',
      after: '20269901/导入甲'
    });
  });
  it('批量删除逐人留痕前后值；hrAdmin 撤销恢复并补「撤销删除」留痕', async () => {
    const wrapper = mountRoster();
    await nextTick();
    const target = hdb.employees[0];
    const snapshot = `${target.employeeNo}/${target.name}`;
    await wrapper.find('tbody .n-data-table-td--selection .n-checkbox').trigger('click');
    const logs = hdb.changeLogs.length;
    await findButtonByText(wrapper, '批量删除')!.trigger('click');
    await flushPromises();
    await confirmDialog();
    expect(hdb.employees.length).toBe(199);
    const delLog = hdb.changeLogs.slice(logs).find(l => l.field === '删除')!;
    expect(delLog).toMatchObject({ entity: 'employee', entityId: target.id, before: snapshot, after: '' });
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.employees.length).toBe(200);
    const undoLog = hdb.changeLogs.find(l => l.field === '撤销删除' && l.entityId === target.id)!;
    expect(undoLog).toMatchObject({ before: '', after: snapshot });
  });
});

describe('phone 搜索 oracle（R49 M1）', () => {
  it('hrAdmin 可用完整手机号精确命中；employee 同关键字零命中且姓名搜索不受影响', async () => {
    const wrapper = mountRoster();
    await nextTick();
    const phone = hdb.employees[0].phone;
    const search = wrapper.find('input[placeholder="搜索关键字"]');
    await search.setValue(phone);
    await nextTick();
    expect(wrapper.text()).toContain('共 1 条');
    // 角色切走：phone 不再纳入搜索键，同一关键字不得命中（掩码列不可做精确探针）
    setDemoRole('employee');
    await nextTick();
    expect(wrapper.text()).toContain('共 0 条');
    await search.setValue(hdb.employees[0].name);
    await nextTick();
    expect(wrapper.text()).not.toContain('共 0 条');
  });
});
