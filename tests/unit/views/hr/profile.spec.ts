// tests/unit/views/hr/profile.spec.ts
// 20261115-chenweihua：360°档案页面级契约（TC-CORE-07/08/09、TC-SEC-02）：
// 姓名/部门真源投影与关键字段「由单据驱动变更」提示、employee 角色薪酬沿革不可见、
// 编辑非关键字段保存留痕、敏感字段默认掩码、员工不存在空态不崩溃、时间线合并留痕与单据倒序。
// 测试侧兜底（组件本体不背，同 roster.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NTabs 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按 roster.spec.ts 先例 mock 掉 useAuth；
// 4) 路由 mock 固定 id=U1（employees[0]）；其余员工经 props.id 覆盖（宿主 safeTransformRoute 自动补 props）。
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
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Profile from '@/views/hr/core/profile.vue';
import { hdb } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { maskBankCard, maskIdCard, maskPhone } from '@/views/hr/demo/logic';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('vue-router', () => ({ useRoute: () => ({ params: { id: 'U1' } }), useRouter: () => ({ push: vi.fn() }) }));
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
  NTabPane,
  NTabs,
  NTag,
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
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
});

function mountProfile(props: Record<string, any> = {}) {
  const host = mount(
    defineComponent({
      name: 'ProfileHost',
      render: () => h(Profile, props)
    }),
    { attachTo: document.body, global: { components: naiveComponents } }
  );
  wrappers.push(host);
  return host.findComponent(Profile);
}

describe('360°档案', () => {
  it('渲染员工姓名与部门真源；关键字段提示单据驱动（TC-CORE-07/09）', async () => {
    await reloadHrData();
    const wrapper = mountProfile();
    await flushPromises();
    await nextTick();
    const emp = hdb.employees[0];
    const deptName = hdb.depts.find(d => d.id === emp.deptId)!.name;
    expect(wrapper.text()).toContain(emp.name);
    expect(wrapper.text()).toContain(deptName);
    expect(wrapper.text()).toContain('由单据驱动变更');
  });
  it('employee 角色看不到薪酬沿革页签内容（TC-SEC-02）', async () => {
    setDemoRole('employee');
    const wrapper = mountProfile();
    await flushPromises();
    await nextTick();
    expect((wrapper.vm as any).canSalary).toBe(false);
    expect(wrapper.text()).not.toContain('薪酬沿革');
  });
  it('编辑地址保存并留痕（TC-CORE-08）', async () => {
    await reloadHrData();
    const wrapper = mountProfile();
    await flushPromises();
    await nextTick();
    const before = hdb.changeLogs.length;
    await (wrapper.vm as any).saveBasic({ address: '新地址 100 号' });
    expect(hdb.employees[0].address).toBe('新地址 100 号');
    expect(hdb.changeLogs.length).toBe(before + 1);
    const log = hdb.changeLogs[hdb.changeLogs.length - 1];
    expect(log.entity).toBe('employee');
    expect(log.entityId).toBe(hdb.employees[0].id);
    expect(log.field).toBe('address');
    expect(log.after).toBe('新地址 100 号');
  });
  it('敏感字段默认掩码，明文不出现在档案文本中', async () => {
    await reloadHrData();
    const wrapper = mountProfile();
    await flushPromises();
    await nextTick();
    const emp = hdb.employees[0];
    expect(wrapper.text()).toContain(maskPhone(emp.phone));
    expect(wrapper.text()).toContain(maskIdCard(emp.idCard));
    expect(wrapper.text()).toContain(maskBankCard(emp.bankCard));
    expect(wrapper.text()).not.toContain(emp.phone);
    expect(wrapper.text()).not.toContain(emp.idCard);
    expect(wrapper.text()).not.toContain(emp.bankCard);
  });
  it('员工不存在时显示空态提示不崩溃', async () => {
    const wrapper = mountProfile({ id: 'GHOST' });
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('未找到该员工');
    expect(wrapper.findComponent(NTabs).exists()).toBe(false);
    // 空态下保存入口不产生写入与留痕
    const logs = hdb.changeLogs.length;
    await (wrapper.vm as any).saveBasic({ address: '幽灵地址' });
    expect(hdb.changeLogs.length).toBe(logs);
  });
  it('时间线合并留痕与单据按时间倒序', async () => {
    await reloadHrData();
    // U11（employees[10]）：有 CL11 地址留痕（shift(-11)）与异动单 TR1（shift(-7)）
    const wrapper = mountProfile({ id: 'U11' });
    await flushPromises();
    await nextTick();
    const tab = wrapper.findAll('.n-tabs-tab').find(t => t.text().includes('异动时间线'));
    expect(tab).toBeTruthy();
    await tab!.trigger('click');
    await nextTick();
    const text = wrapper.text();
    expect(text).toContain('TR1');
    expect(text).toContain('旧地址10');
    expect(text.indexOf('TR1')).toBeLessThan(text.indexOf('旧地址10'));
  });
});
