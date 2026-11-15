// tests/unit/views/hr/org-guards.spec.ts
// 20261115-chenweihua：终审 R49 I1 组织编制/岗位职级写边界守卫回填（R31/R29/R42 同口径）：
// employee 直调 saveHeadcount/saveLevel/removeLevel 被拒零写入零留痕、编制调整弹窗授权收回兜底关闭、
// 职级删除确认弹窗存续期角色切换后确认被拒。
// 测试侧兜底与 org.spec.ts 先例同口径：注册真 N* 组件、ResizeObserver stub、NDialogProvider 包裹、
// mock useAuth 截断 import 链；HrForm 受控契约——vm.editing 赋值后等一个 nextTick 回写再保存。
import { defineComponent, h, nextTick } from 'vue';
import type { Component } from 'vue';
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils';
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
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTooltip,
  NTree,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Org from '@/views/hr/core/org.vue';
import JobLevel from '@/views/hr/core/job-level.vue';
import { hdb } from '@/views/hr/demo/store';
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
  NDatePicker,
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
  NTree,
  NUpload
};

// attachTo body 的 wrapper 不 unmount 会残留 DOM 污染后续用例（R4），统一登记清理。
const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
  setDemoRole('hrAdmin');
});
beforeEach(async () => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  await reloadHrData();
});

function mountPage(page: Component) {
  const host = mount(
    defineComponent({
      name: 'OrgGuardHost',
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

describe('组织编制写边界（R49 I1）', () => {
  it('employee 直调 saveHeadcount 被拒：零写入零留痕', async () => {
    setDemoRole('employee');
    const wrapper = mountPage(Org);
    await nextTick();
    const hc = hdb.headcounts[0];
    const count = hc.count;
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).saveHeadcount(hc.id, count + 1, '扩编');
    expect(hc.count).toBe(count);
    expect(hdb.changeLogs.length).toBe(logs);
    expect(wrapper.text()).toContain('无编制调整权限');
  });
  it('调整弹窗存续期授权收回：兜底关闭（R29 同口径）', async () => {
    const wrapper = mountPage(Org);
    await nextTick();
    await findButtonByText(wrapper, '调整')!.trigger('click');
    await nextTick();
    expect(wrapper.findComponent(NModal).props('show')).toBe(true);
    setDemoRole('employee');
    await nextTick();
    expect(wrapper.findComponent(NModal).props('show')).toBe(false);
  });
});

describe('岗位职级写边界（R49 I1）', () => {
  it('employee 直调 saveLevel 被拒：零入表零留痕', async () => {
    setDemoRole('employee');
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const vm = wrapper.vm as any;
    const count = hdb.levels.length;
    const logs = hdb.changeLogs.length;
    vm.editing = { code: 'P6', name: '专业P6', sequence: '专业', salaryMin: 16000, salaryMax: 26000 };
    await nextTick();
    await vm.saveLevel();
    expect(hdb.levels.length).toBe(count);
    expect(hdb.changeLogs.length).toBe(logs);
    expect(wrapper.text()).toContain('无组织编辑权限');
  });
  it('employee 直调 removeLevel 被拒：不弹确认零删除', async () => {
    setDemoRole('employee');
    const wrapper = mountPage(JobLevel);
    await nextTick();
    const count = hdb.levels.length;
    (wrapper.vm as any).removeLevel(hdb.levels[0]);
    await flushPromises();
    expect(document.body.textContent).not.toContain('确认删除');
    expect(hdb.levels.length).toBe(count);
    expect(wrapper.text()).toContain('无组织编辑权限');
  });
  it('删除确认弹窗存续期降为 employee：点确认被拒零删除（R42 同口径）', async () => {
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
    vm.removeLevel(added);
    await flushPromises();
    expect(document.body.textContent).toContain('将删除职级「专业P6」');
    setDemoRole('employee');
    await nextTick();
    const confirmBtn = Array.from(document.querySelectorAll('.n-dialog button')).find(
      b => b.textContent?.trim() === '删除'
    );
    expect(confirmBtn).toBeTruthy();
    (confirmBtn as HTMLButtonElement).click();
    await flushPromises();
    await nextTick();
    expect(hdb.levels.some(l => l.id === added.id)).toBe(true);
    expect(wrapper.text()).toContain('无组织编辑权限');
  });
});