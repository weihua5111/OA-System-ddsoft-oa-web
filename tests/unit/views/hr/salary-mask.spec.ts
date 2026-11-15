// tests/unit/views/hr/salary-mask.spec.ts
// 20261115-chenweihua：终审 R49 C1 展示侧契约——薪资金额按 SALARY_VIEW 独立掩码：
// 异动前后对照卡+抽屉只读对照、入职定薪只读抽屉、转正调薪只读抽屉，无授权角色（deptManager/employee）
// 一律「授权可见」且不出现明文金额；编辑态薪资拟定字段对无授权者隐藏且数据层原值不被缺键清零；
// 生效留痕写入侧掩码后，变更台账（deptManager）与档案时间线（employee）不出现明文金额。
// 测试侧兜底与 transfer.spec.ts/onboarding.spec.ts 先例同口径：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、mock useAuth 截断 import 链；NDrawer/NModal teleport 到 body，文本断言走 document.body。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import type { Component } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Transfer from '@/views/hr/core/transfer.vue';
import Onboarding from '@/views/hr/core/onboarding.vue';
import Regularization from '@/views/hr/core/regularization.vue';
import ChangeLog from '@/views/hr/core/change-log.vue';
import Profile from '@/views/hr/core/profile.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { effectTransfer } from '@/views/hr/demo/hr-effects';
import { hdb } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import type { DemoRole } from '@/views/hr/demo/mode';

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
  NCard,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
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
  setDemoRole('hrAdmin');
});
beforeEach(() => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
});

function mountPage(page: Component, props: Record<string, any> = {}) {
  const host = mount(defineComponent({ name: 'SalaryMaskHost', render: () => h(page, props) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(host);
  return host.findComponent(page);
}
async function openAsRole(page: Component, role: DemoRole) {
  await reloadHrData();
  setDemoRole(role);
  const wrapper = mountPage(page);
  await flushPromises();
  await nextTick();
  return wrapper;
}

describe('异动页薪资金额掩码（R49 C1）', () => {
  it('hrAdmin 对照卡与抽屉仍见明文前后值（授权侧不回归）', async () => {
    await reloadHrData();
    const doc = hdb.transfers[0]; // TR1：10000 → 12000
    doc.status = 'approved';
    const wrapper = mountPage(Transfer);
    await nextTick();
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    expect(wrapper.text()).toContain('12000');
    expect(document.body.textContent).toContain('10000 → 12000');
  });
  it.each(['deptManager', 'employee'] as const)('%s：对照卡+抽屉金额以「授权可见」占位，不出现明文', async role => {
    const wrapper = await openAsRole(Transfer, role);
    const doc = hdb.transfers[0];
    doc.status = 'approved';
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    // 对照卡在页面子树、抽屉 teleport 到 body，两处都不得出现明文金额
    expect(wrapper.text()).toContain('授权可见');
    expect(wrapper.text()).not.toContain('10000');
    expect(wrapper.text()).not.toContain('12000');
    expect(document.body.textContent).toContain('授权可见');
    expect(document.body.textContent).not.toContain('10000');
    expect(document.body.textContent).not.toContain('12000');
  });
  it('deptManager 编辑草稿：薪资拟定字段隐藏，缺键写回不清零数据层原值', async () => {
    await reloadHrData();
    setDemoRole('deptManager');
    const doc = hdb.transfers[0]; // 种子草稿，after.salary=12000
    const wrapper = mountPage(Transfer);
    await nextTick();
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    const keys = (form.props('sections') as { fields: { key: string }[] }[]).flatMap(s => s.fields.map(f => f.key));
    expect(keys).not.toContain('after_salary');
    expect(form.props('modelValue')).not.toHaveProperty('after_salary');
    expect(document.body.textContent).not.toContain('12000');
    // 全量 emit 改部门：薪资键缺失不得把 after.salary 清零
    const otherDept = hdb.depts.find(d => d.id !== doc.after.deptId)!.id;
    form.vm.$emit('update:modelValue', { ...(form.props('modelValue') as Record<string, any>), after_deptId: otherDept });
    await nextTick();
    expect(doc.after.deptId).toBe(otherDept);
    expect(doc.after.salary).toBe(12000);
  });
});

describe('入职页定薪掩码（R49 C1）', () => {
  it('hrAdmin 只读抽屉仍见定薪明文（授权侧不回归）', async () => {
    await reloadHrData();
    const wrapper = mountPage(Onboarding);
    await nextTick();
    (wrapper.vm as any).openDetail(hdb.onboardings[0]); // OB1 approved，salary=8000
    await nextTick();
    expect(document.body.textContent).toContain('8000');
  });
  it.each(['deptManager', 'employee'] as const)('%s：只读抽屉定薪「授权可见」，不出现明文', async role => {
    const wrapper = await openAsRole(Onboarding, role);
    (wrapper.vm as any).openDetail(hdb.onboardings[0]);
    await nextTick();
    expect(document.body.textContent).toContain('授权可见');
    expect(document.body.textContent).not.toContain('8000');
  });
});

describe('转正页调薪掩码（R49 C1）', () => {
  it('hrAdmin 只读抽屉仍见调薪明文（授权侧不回归）', async () => {
    await reloadHrData();
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    const wrapper = mountPage(Regularization);
    await nextTick();
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    expect(document.body.textContent).toContain('15000');
  });
  it.each(['deptManager', 'employee'] as const)('%s：只读抽屉调薪「授权可见」，不出现明文', async role => {
    const wrapper = await openAsRole(Regularization, role);
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    (wrapper.vm as any).openDetail(doc);
    await nextTick();
    expect(document.body.textContent).toContain('授权可见');
    expect(document.body.textContent).not.toContain('15000');
  });
});

describe('台账与时间线二次泄露防线（R49 C1 集成）', () => {
  it('生效留痕掩码后：deptManager 变更台账不出现明文金额', async () => {
    await reloadHrData();
    const doc = hdb.transfers[0];
    doc.status = 'approved';
    expect(effectTransfer(doc).ok).toBe(true);
    setDemoRole('deptManager');
    const wrapper = mountPage(ChangeLog);
    await flushPromises();
    await nextTick();
    expect(wrapper.text()).toContain('****');
    expect(wrapper.text()).not.toContain('12000');
    expect(wrapper.text()).not.toContain('10000');
  });
  it('生效留痕掩码后：employee 档案时间线不出现明文金额', async () => {
    await reloadHrData();
    const doc = hdb.transfers[0];
    doc.status = 'approved';
    expect(effectTransfer(doc).ok).toBe(true);
    setDemoRole('employee');
    const wrapper = mountPage(Profile, { id: doc.userId });
    await flushPromises();
    await nextTick();
    const tab = wrapper.findAll('.n-tabs-tab').find(t => t.text() === '异动时间线');
    expect(tab).toBeTruthy();
    await tab!.trigger('click');
    await nextTick();
    expect(wrapper.text()).toContain('****');
    expect(wrapper.text()).not.toContain('12000');
    expect(wrapper.text()).not.toContain('10000');
  });
});