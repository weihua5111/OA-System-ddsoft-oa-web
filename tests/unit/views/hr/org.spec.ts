// tests/unit/views/hr/org.spec.ts
// 20261115-chenweihua：组织与编制 + 岗位职级两页的页面级契约（TC-CORE-01/02/05）：
// 编制行在编统计与超编标红（含 0=零编制，审查 R26）、调整编制留痕、非法编制拦截、
// 调整弹窗理由必填（含纯空格拦截与 trim 落库，附带 Minor-2）；
// 职级 CRUD（必填校验/编码去重/带宽倒挂/删除确认与撤销/引用中禁删）、岗位只读投影。
// 测试侧兜底（组件本体不背，同 roster.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NTree 测量依赖会抛错，本文件补 stub；
// 3) useDialog 需要 NDialogProvider 包裹，用宿主组件包一层再 findComponent 取页面 vm；
// 4) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按 roster.spec.ts 先例 mock 掉 useAuth；
// 5) HrForm 是受控组件，validate 读的是 props：vm.editing 赋值后须等一个 nextTick 回写再保存。
import { defineComponent, h, nextTick } from 'vue';
import type { Component } from 'vue';
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDialogProvider,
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
  NTooltip,
  NTree
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Org from '@/views/hr/core/org.vue';
import JobLevel from '@/views/hr/core/job-level.vue';
import HrCrudTable from '@/views/hr/components/hr-crud-table.vue';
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
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NTree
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
});

function mountPage(page: Component) {
  const host = mount(
    defineComponent({
      name: 'HrPageHost',
      render: () => h(NDialogProvider, null, { default: () => h(page) })
    }),
    { attachTo: document.body, global: { components: naiveComponents } }
  );
  wrappers.push(host);
  return host.findComponent(page);
}

function findButtonByText(root: { findAll(selector: string): DOMWrapper<Element>[] }, text: string) {
  return root.findAll('button').find(b => b.text() === text);
}

describe('组织与编制', () => {
  it('编制行含在编统计，超编行标红（TC-CORE-01/02）', async () => {
    setDemoMode(true);
    await reloadHrData();
    const wrapper = mountPage(Org);
    await nextTick();
    const rows = (wrapper.vm as any).headcountRows as any[];
    expect(rows.length).toBe(hdb.headcounts.length);
    rows.forEach(r => expect(typeof r.onboard).toBe('number'));
    // 构造超编：把某行编制改为 0 以上小于在编
    const target = rows.find(r => r.onboard > 0)!;
    const hc = hdb.headcounts.find(x => x.id === target.id)!;
    hc.count = target.onboard - 1;
    await nextTick();
    expect((wrapper.vm as any).headcountRows.find((r: any) => r.id === hc.id).over).toBe(true);
  });
  it('调整编制写留痕（TC-CORE-05）', async () => {
    const wrapper = mountPage(Org);
    await nextTick();
    const before = hdb.changeLogs.length;
    await (wrapper.vm as any).saveHeadcount(hdb.headcounts[0].id, 99, '扩编');
    expect(hdb.changeLogs.length).toBe(before + 1);
    expect(hdb.headcounts[0].count).toBe(99);
  });
  it('非法编制（负数/小数）被拦截且不写留痕', async () => {
    await reloadHrData();
    const wrapper = mountPage(Org);
    await nextTick();
    const hc = hdb.headcounts[0];
    const count = hc.count;
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).saveHeadcount(hc.id, -1, '缩编');
    await (wrapper.vm as any).saveHeadcount(hc.id, 1.5, '扩编');
    expect(hc.count).toBe(count);
    expect(hdb.changeLogs.length).toBe(logs);
    expect(wrapper.text()).toContain('编制必须为非负整数');
  });
  it('调整弹窗：理由必填才可保存，保存后弹窗关闭并留痕', async () => {
    await reloadHrData();
    const wrapper = mountPage(Org);
    await nextTick();
    const adjust = findButtonByText(wrapper, '调整');
    expect(adjust).toBeTruthy();
    await adjust!.trigger('click');
    await nextTick();
    expect(document.body.textContent).toContain('调整编制');
    const saveBtn = () => Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === '保存');
    expect(saveBtn()!.hasAttribute('disabled')).toBe(true);
    const reason = document.querySelector('input[placeholder="调整理由（必填）"]') as HTMLInputElement;
    expect(reason).toBeTruthy();
    await new DOMWrapper(reason).setValue('扩编');
    expect(saveBtn()!.hasAttribute('disabled')).toBe(false);
    const logs = hdb.changeLogs.length;
    saveBtn()!.click();
    await flushPromises();
    await nextTick();
    expect(hdb.headcounts[0].reason).toBe('扩编');
    expect(hdb.changeLogs.length).toBe(logs + 1);
    expect(wrapper.text()).toContain('编制已调整');
    expect(wrapper.findComponent(NModal).props('show')).toBe(false);
  });
  it('编制为 0 按零编制预警：有人在编即超编标红（审查 R26）', async () => {
    await reloadHrData();
    const wrapper = mountPage(Org);
    await nextTick();
    const rows = (wrapper.vm as any).headcountRows as any[];
    const target = rows.find(r => r.onboard > 0)!;
    const hc = hdb.headcounts.find(x => x.id === target.id)!;
    hc.count = 0;
    await nextTick();
    const row = (wrapper.vm as any).headcountRows.find((r: any) => r.id === hc.id);
    expect(row.over).toBe(true);
    expect(row.gap).toBe(-target.onboard);
    const tr = wrapper
      .findAll('tbody tr')
      .find(t => t.text().includes(row.deptName) && t.text().includes(row.postName));
    const tag = tr!.findComponent(NTag);
    expect(tag.text()).toBe(`超编 ${target.onboard}`);
    expect(tag.props('type')).toBe('error');
    // count=0 且无人在编：gap=0 不预警，满编绿（裁决认可口径）
    const zero = rows.find(r => r.onboard === 0)!;
    const zhc = hdb.headcounts.find(x => x.id === zero.id)!;
    zhc.count = 0;
    await nextTick();
    const zrow = (wrapper.vm as any).headcountRows.find((r: any) => r.id === zhc.id);
    expect(zrow.over).toBe(false);
    expect(zrow.gap).toBe(0);
    const ztr = wrapper
      .findAll('tbody tr')
      .find(t => t.text().includes(zrow.deptName) && t.text().includes(zrow.postName));
    const ztag = ztr!.findComponent(NTag);
    expect(ztag.text()).toBe('满编');
    expect(ztag.props('type')).toBe('success');
  });
  it('纯空格调整理由被拦截不留痕，落库与留痕用 trim 后文本（Minor-2）', async () => {
    await reloadHrData();
    const wrapper = mountPage(Org);
    await nextTick();
    const hc = hdb.headcounts[0];
    const count = hc.count;
    const reason = hc.reason;
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).saveHeadcount(hc.id, count + 1, '   ');
    expect(hc.count).toBe(count);
    expect(hc.reason).toBe(reason);
    expect(hdb.changeLogs.length).toBe(logs);
    expect(wrapper.text()).toContain('调整理由必填');
    await (wrapper.vm as any).saveHeadcount(hc.id, count + 1, '  扩编  ');
    expect(hc.count).toBe(count + 1);
    expect(hc.reason).toBe('扩编');
    expect(hdb.changeLogs.length).toBe(logs + 1);
    expect(hdb.changeLogs[hdb.changeLogs.length - 1].sourceDoc).toBe('扩编');
  });
  it('调整弹窗：纯空格理由保存按钮仍禁用（Minor-2）', async () => {
    await reloadHrData();
    const wrapper = mountPage(Org);
    await nextTick();
    const adjust = findButtonByText(wrapper, '调整');
    await adjust!.trigger('click');
    await nextTick();
    const reason = document.querySelector('input[placeholder="调整理由（必填）"]') as HTMLInputElement;
    await new DOMWrapper(reason).setValue('   ');
    const saveBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.trim() === '保存');
    expect(saveBtn!.hasAttribute('disabled')).toBe(true);
  });
});

describe('岗位职级', () => {
  it('岗位只读列表投影职级名与必需证照，无行操作', async () => {
    await reloadHrData();
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const rows = (wrapper.vm as any).postRows as any[];
    expect(rows.length).toBe(hdb.posts.length);
    expect(rows[0].levelName).toBe('专业P1');
    expect(rows[11].levelName).toBe('操作O1');
    expect(rows[5].certText).toBe('会计从业资格证');
    expect(wrapper.text()).toContain('会计从业资格证');
    const tables = wrapper.findAllComponents(HrCrudTable);
    expect(tables.length).toBe(2);
    // 职级表有编辑/删除行操作；岗位表只读，不得出现行操作按钮
    expect(tables[0].findAll('button').some(b => b.text() === '编辑')).toBe(true);
    expect(tables[1].findAll('button').some(b => b.text() === '编辑' || b.text() === '删除')).toBe(false);
  });
  it('职级新增：必填拦截，填写后入表并留痕', async () => {
    await reloadHrData();
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const vm = wrapper.vm as any;
    const count = hdb.levels.length;
    const logs = hdb.changeLogs.length;
    vm.openCreate();
    await flushPromises();
    await nextTick();
    await vm.saveLevel();
    expect(hdb.levels.length).toBe(count);
    expect(document.body.textContent).toContain('职级编码必填');
    expect(document.body.textContent).toContain('职级名称必填');
    vm.editing = { code: 'P6', name: '专业P6', sequence: '专业', salaryMin: 16000, salaryMax: 26000 };
    await nextTick();
    await vm.saveLevel();
    await flushPromises();
    expect(hdb.levels.length).toBe(count + 1);
    expect(hdb.changeLogs.length).toBe(logs + 1);
    const added = hdb.levels.find(l => l.code === 'P6')!;
    expect(added.name).toBe('专业P6');
    expect(added.sequence).toBe('专业');
    expect(wrapper.text()).toContain('职级已新增');
    expect(vm.editing).toBeNull();
  });
  it('职级编码重复与带宽倒挂被拦截', async () => {
    await reloadHrData();
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const vm = wrapper.vm as any;
    const count = hdb.levels.length;
    vm.openCreate();
    await flushPromises();
    vm.editing = { code: 'P1', name: '重复编码', sequence: '专业', salaryMin: null, salaryMax: null };
    await nextTick();
    await vm.saveLevel();
    expect(hdb.levels.length).toBe(count);
    expect(wrapper.text()).toContain('职级编码 P1 已存在');
    vm.editing = { code: 'X9', name: '倒挂', sequence: '技术', salaryMin: 20000, salaryMax: 10000 };
    await nextTick();
    await vm.saveLevel();
    expect(hdb.levels.length).toBe(count);
    expect(wrapper.text()).toContain('带宽下限不能大于上限');
  });
  it('职级编辑：改名保存并留痕前后值', async () => {
    await reloadHrData();
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const vm = wrapper.vm as any;
    const target = hdb.levels[0];
    vm.openEdit(target);
    await flushPromises();
    expect(vm.editing.code).toBe(target.code);
    vm.editing = { ...vm.editing, name: '专业P1-改' };
    await nextTick();
    const logs = hdb.changeLogs.length;
    await vm.saveLevel();
    await flushPromises();
    expect(hdb.levels[0].name).toBe('专业P1-改');
    expect(hdb.levels[0].code).toBe(target.code);
    expect(hdb.changeLogs.length).toBe(logs + 1);
    const log = hdb.changeLogs[hdb.changeLogs.length - 1];
    expect(log.entity).toBe('jobLevel');
    expect(log.before).toContain('专业P1');
    expect(log.after).toContain('专业P1-改');
    expect(vm.editing).toBeNull();
  });
  it('职级删除：引用中禁删；未引用先弹确认，删除后可撤销', async () => {
    await reloadHrData();
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const vm = wrapper.vm as any;
    const logs = hdb.changeLogs.length;
    // 种子职级 L1-L12 均被岗位/员工引用，直接禁删且不弹确认
    vm.removeLevel(hdb.levels[0]);
    await flushPromises();
    expect(document.body.textContent).not.toContain('确认删除');
    expect(wrapper.text()).toContain('不能删除');
    expect(hdb.levels.length).toBe(12);
    // 新建一个未引用职级再走删除确认流程
    vm.openCreate();
    await flushPromises();
    vm.editing = { code: 'P6', name: '专业P6', sequence: '专业', salaryMin: null, salaryMax: null };
    await nextTick();
    await vm.saveLevel();
    await flushPromises();
    const added = hdb.levels.find(l => l.code === 'P6')!;
    vm.removeLevel(added);
    await flushPromises();
    expect(document.body.textContent).toContain('将删除职级「专业P6」，是否继续？');
    expect(hdb.levels.some(l => l.id === added.id)).toBe(true);
    const confirmBtn = Array.from(document.querySelectorAll('.n-dialog button')).find(
      b => b.textContent?.trim() === '删除'
    );
    expect(confirmBtn).toBeTruthy();
    (confirmBtn as HTMLButtonElement).click();
    await flushPromises();
    await nextTick();
    expect(hdb.levels.some(l => l.id === added.id)).toBe(false);
    expect(hdb.changeLogs.length).toBe(logs + 2);
    expect(wrapper.text()).toContain('已删除职级');
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.levels.some(l => l.id === added.id)).toBe(true);
  });
  it('职级撤销删除：hrAdmin 撤销恢复并留痕；toast 存续期降为 employee 点撤销不恢复（R42）', async () => {
    await reloadHrData();
    toasts.value = [];
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const vm = wrapper.vm as any;
    // 种子职级均被引用，先新建一个未引用职级再走删除确认流程
    vm.openCreate();
    await flushPromises();
    vm.editing = { code: 'P6', name: '专业P6', sequence: '专业', salaryMin: null, salaryMax: null };
    await nextTick();
    await vm.saveLevel();
    await flushPromises();
    const added = hdb.levels.find(l => l.code === 'P6')!;
    const removeViaDialog = async () => {
      vm.removeLevel(added);
      await flushPromises();
      const confirms = Array.from(document.querySelectorAll('.n-dialog button')).filter(
        b => b.textContent?.trim() === '删除'
      );
      expect(confirms.length).toBeGreaterThan(0);
      (confirms[confirms.length - 1] as HTMLButtonElement).click();
      await flushPromises();
      await nextTick();
    };
    await removeViaDialog();
    expect(hdb.levels.some(l => l.id === added.id)).toBe(false);
    // hrAdmin 撤销：恢复并补「撤销删除」留痕（记对象名）
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.levels.some(l => l.id === added.id)).toBe(true);
    const log = hdb.changeLogs.find(l => l.entity === 'jobLevel' && l.entityId === added.id && l.field === '撤销删除');
    expect(log).toBeTruthy();
    expect(log!.after).toContain('专业P6');
    // 再删一次，toast 存续期角色切为 employee：点撤销被闭包权限复核拦截，零恢复零留痕
    await removeViaDialog();
    setDemoRole('employee');
    await nextTick();
    const undoLogs = hdb.changeLogs.filter(l => l.field === '撤销删除').length;
    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.levels.some(l => l.id === added.id)).toBe(false);
    expect(hdb.changeLogs.filter(l => l.field === '撤销删除').length).toBe(undoLogs);
  });
});
