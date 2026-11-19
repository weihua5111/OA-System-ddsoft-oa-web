// tests/unit/views/hr/roster.spec.ts
// 20261115-chenweihua：花名册是 /hr 第一个真实业务页，这里锁死页面级契约：
// 演示态 200 员工装载与状态筛选（TC-CORE-06）、行点击跳档案、手机号默认掩码（敏感脱敏）、
// 批量删除必须先弹确认且可撤销（破坏性操作规范）、关键字筛选后导出/计数与引擎同口径（R23）。
// 测试侧兜底（组件本体不背）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，按 engines.spec.ts 先例注册真组件（R6）；
// 2) jsdom 无 ResizeObserver，NDataTable/NTreeSelect 测量依赖会抛错，本文件补 stub；
// 3) useDialog 需要 NDialogProvider 包裹（简报 Step 5），用宿主组件包一层再 findComponent 取页面 vm；
// 4) perms.ts 模块级引 useAuth → auth store → hooks/common/router → @/router 顶层 createRouter，
//    而 vue-router 已被 mock 成只有 useRoute/useRouter，不截断这条链会在 import 期崩；
//    演示态鉴权走角色集不经宿主，按 perms.spec.ts 先例 mock 掉 useAuth。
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
import { afterEach, describe, expect, it, vi } from 'vitest';
import Roster from '@/views/hr/core/roster.vue';
import { hdb } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { maskPhone } from '@/views/hr/demo/logic';
import { exportRows } from '@/views/hr/demo/hr-io';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
// R23：导出替身只捕获入参（行数/列/文件名），不产生真实 Blob 下载；解析/校验保持真实。
vi.mock('@/views/hr/demo/hr-io', async importOriginal => {
  const mod = await importOriginal<typeof import('@/views/hr/demo/hr-io')>();
  return { ...mod, exportRows: vi.fn() };
});
const pushMock = vi.fn();
vi.mock('vue-router', () => ({ useRoute: () => ({ params: {}, query: {} }), useRouter: () => ({ push: pushMock }) }));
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
});

function mountRoster() {
  const host = mount(
    defineComponent({
      name: 'RosterHost',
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

describe('花名册', () => {
  it('演示态加载 200 员工并按状态筛选（TC-CORE-06）', async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
    const wrapper = mountRoster();
    await nextTick();
    await nextTick();
    expect(wrapper.text()).toContain('共 200 条');
    // 状态筛选=离职 → 20 条（种子 175-194）
    (wrapper.vm as any).statusFilter = 'left';
    await nextTick();
    expect(wrapper.text()).toContain('共 20 条');
  });
  it('关键字筛选后导出行数=命中数，计数与引擎同口径（审查 R23）', async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
    const wrapper = mountRoster();
    await nextTick();
    // 种子姓名 20 种循环（SURNAMES[i%10]+GIVEN[i%20]），'张伟' 命中 i%20===0 共 10 人
    await wrapper.find('input[placeholder="搜索关键字"]').setValue('张伟');
    await nextTick();
    expect(wrapper.text()).toContain('共 10 条');
    await findButtonByText(wrapper, '导出')!.trigger('click');
    await flushPromises();
    expect(exportRows).toHaveBeenCalledTimes(1);
    const [rows, cols, filename] = vi.mocked(exportRows).mock.calls[0];
    expect(rows).toHaveLength(10);
    expect(rows.every((r: any) => String(r.name).includes('张伟'))).toBe(true);
    expect(cols.map((c: any) => c.key)).not.toContain('phone');
    expect(filename).toBe('员工花名册');
    expect(wrapper.text()).toContain('已导出 10 条');
  });
  it('点击行跳转档案详情', async () => {
    const wrapper = mountRoster();
    await nextTick();
    (wrapper.vm as any).openProfile(hdb.employees[0]);
    expect(pushMock).toHaveBeenCalledWith(`/hr/core/profile/${hdb.employees[0].id}`);
  });
  it('手机号列默认掩码，明文不出现在列表文本中', async () => {
    const wrapper = mountRoster();
    await nextTick();
    const first = hdb.employees[0];
    expect(wrapper.text()).toContain(maskPhone(first.phone));
    expect(wrapper.text()).not.toContain(first.phone);
  });
  it('批量删除先弹确认，确认后删除并可撤销', async () => {
    await reloadHrData();
    const wrapper = mountRoster();
    await nextTick();
    const batchBtn = findButtonByText(wrapper, '批量删除');
    expect(batchBtn).toBeTruthy();
    expect(batchBtn!.attributes('disabled')).toBeDefined();

    await wrapper.find('tbody .n-data-table-td--selection .n-checkbox').trigger('click');
    expect(batchBtn!.attributes('disabled')).toBeUndefined();
    await batchBtn!.trigger('click');
    await flushPromises();
    // 破坏性操作必须先弹确认框，未确认前数据不动
    expect(document.body.textContent).toContain('将删除 1 名员工档案（逻辑删除），是否继续？');
    expect(hdb.employees.length).toBe(200);

    const confirmBtn = Array.from(document.querySelectorAll('.n-dialog button')).find(b => b.textContent === '删除');
    expect(confirmBtn).toBeTruthy();
    (confirmBtn as HTMLButtonElement).click();
    await flushPromises();
    await nextTick();
    expect(hdb.employees.length).toBe(199);
    expect(wrapper.text()).toContain('已删除 1 人');

    await wrapper.find('.hr-toast__undo').trigger('click');
    expect(hdb.employees.length).toBe(200);
  });
});
