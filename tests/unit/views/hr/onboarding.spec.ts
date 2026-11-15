// tests/unit/views/hr/onboarding.spec.ts
// 20261115-chenweihua：入职管理页面级契约（TC-CORE-14/15/16 页面侧）：5 条种子装载与手机号掩码、
// 新建即存草稿并开抽屉（含入职准备清单）、清单逐项勾选写回、真实按钮驱动 draft→pending→approved
// 全链路后生效建档、工号冲突错误提示且不建档、employee 角色写边界（R29：无入口+直调写函数被拒+编辑抽屉兜底关闭）。
// 测试侧兜底（组件本体不背，同 roster.spec.ts/profile.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDataTable/NDrawer 测量依赖会抛错，本文件补 stub；
// 3) perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，vue-router 已被 mock，
//    不截断这条链会在 import 期崩，按 roster.spec.ts 先例 mock 掉 useAuth；
// 4) NDrawer teleport 到 body，抽屉内按钮/文本断言统一走 document.body。
import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NAlert,
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip,
  NUpload
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Onboarding from '@/views/hr/core/onboarding.vue';
import HrDocDrawer from '@/views/hr/components/hr-doc-drawer.vue';
import HrForm from '@/views/hr/components/hr-form.vue';
import { hdb } from '@/views/hr/demo/store';
import { reloadHrData } from '@/views/hr/demo/source';
import { setDemoMode, setDemoRole } from '@/views/hr/demo/mode';
import { maskPhone } from '@/views/hr/demo/logic';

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
  NDrawer,
  NDrawerContent,
  NEmpty,
  NFormItem,
  NInput,
  NInputNumber,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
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

function mountOnboarding() {
  const host = mount(defineComponent({ name: 'OnboardingHost', render: () => h(Onboarding) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(host);
  return host.findComponent(Onboarding);
}
function wrapperButton(wrapper: ReturnType<typeof mountOnboarding>, text: string) {
  return wrapper.findAll('button').find(b => b.text() === text);
}
// 抽屉 teleport 到 body，按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

describe('入职管理', () => {
  it('演示态装载 5 条种子入职单且手机号掩码', async () => {
    await reloadHrData();
    const wrapper = mountOnboarding();
    await flushPromises();
    await nextTick();
    expect(hdb.onboardings).toHaveLength(5);
    expect(wrapper.findAll('tbody tr')).toHaveLength(5);
    const text = wrapper.text();
    hdb.onboardings.forEach(ob => expect(text).toContain(ob.name));
    expect(text).toContain(maskPhone(hdb.onboardings[0].phone));
    expect(text).not.toContain(hdb.onboardings[0].phone);
  });
  it('新建入职单：草稿即存入库并打开抽屉，清单在抽屉内可见', async () => {
    await reloadHrData();
    const wrapper = mountOnboarding();
    await flushPromises();
    await nextTick();
    const btn = wrapperButton(wrapper, '新建入职单');
    expect(btn).toBeTruthy();
    await btn!.trigger('click');
    await flushPromises();
    await nextTick();
    expect(hdb.onboardings).toHaveLength(6);
    const draft = hdb.onboardings[5];
    expect(draft.status).toBe('draft');
    expect(draft.checklist).toHaveLength(4);
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(true);
    const body = document.body.textContent ?? '';
    expect(body).toContain('单据详情');
    expect(body).toContain('入职准备清单');
    expect(body).toContain('IT 账号开通');
  });
  it('状态链路 draft→pending→approved 后生效按钮出现，生效建档并回填工号', async () => {
    await reloadHrData();
    const wrapper = mountOnboarding();
    await flushPromises();
    await nextTick();
    const ob = hdb.onboardings[1]; // draft
    (wrapper.vm as any).openDetail(ob);
    await nextTick();
    await clickBodyButton('提交送审');
    expect(ob.status).toBe('pending');
    await clickBodyButton('模拟审批通过');
    expect(ob.status).toBe('approved');
    const empBefore = hdb.employees.length;
    await clickBodyButton('生效建档');
    expect(ob.status).toBe('effected');
    expect(hdb.employees.length).toBe(empBefore + 1);
    expect(ob.employeeNo).toBe(hdb.employees[hdb.employees.length - 1].employeeNo);
    expect(document.body.textContent).toContain('已生效');
  });
  it('工号冲突生效失败：错误提示且不建档、状态不变', async () => {
    await reloadHrData();
    const wrapper = mountOnboarding();
    await flushPromises();
    await nextTick();
    const ob = hdb.onboardings[0]; // approved
    ob.employeeNo = hdb.employees[0].employeeNo; // 强制冲突
    const empBefore = hdb.employees.length;
    const btn = wrapper.findAll('tbody button').find(b => b.text() === '生效');
    expect(btn).toBeTruthy();
    await btn!.trigger('click');
    await flushPromises();
    expect(hdb.employees.length).toBe(empBefore);
    expect(ob.status).toBe('approved');
    expect(document.body.textContent).toContain('工号冲突');
  });
  it('清单逐项勾选写回 doc.checklist，只读态显示完成文案', async () => {
    await reloadHrData();
    const wrapper = mountOnboarding();
    await flushPromises();
    await nextTick();
    const ob = hdb.onboardings[1]; // draft
    (wrapper.vm as any).openDetail(ob);
    await nextTick();
    const form = wrapper.findComponent(HrForm);
    expect(form.exists()).toBe(true);
    // 经 HrForm 受控契约提交勾选结果（select 值 '1'=完成），验证页面模型适配器写回真源
    const model = { ...(form.props('modelValue') as Record<string, any>), checklistDone_0: '1' };
    form.vm.$emit('update:modelValue', model);
    await nextTick();
    expect(ob.checklist[0].done).toBe(true);
    expect(ob.checklist[1].done).toBe(false);
    // 只读态（approved）清单显示完成文案而非原始布尔/JSON
    (wrapper.vm as any).openDetail(hdb.onboardings[0]);
    await nextTick();
    const body = document.body.textContent ?? '';
    expect(body).toContain('IT 账号开通（IT）');
    expect(body).toContain('未完成');
  });
  it('employee 角色无新建/生效入口，直调写函数被拒，编辑抽屉兜底关闭（R29）', async () => {
    await reloadHrData();
    setDemoRole('employee');
    const wrapper = mountOnboarding();
    await flushPromises();
    await nextTick();
    expect(wrapperButton(wrapper, '新建入职单')).toBeUndefined();
    expect(wrapper.findAll('tbody button').some(b => b.text() === '生效')).toBe(false);
    const ob = hdb.onboardings[0]; // approved
    const empBefore = hdb.employees.length;
    await (wrapper.vm as any).effectDoc(ob);
    expect(hdb.employees.length).toBe(empBefore);
    expect(ob.status).toBe('approved');
    expect(document.body.textContent).toContain('无入职生效权限');
    await (wrapper.vm as any).onCreate();
    expect(hdb.onboardings).toHaveLength(5);
    // 编辑面兜底：hrAdmin 打开草稿抽屉后收回授权 → 抽屉关闭，不留残留编辑面
    setDemoRole('hrAdmin');
    await nextTick();
    (wrapper.vm as any).openDetail(hdb.onboardings[1]);
    await nextTick();
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(true);
    setDemoRole('employee');
    await nextTick();
    expect(wrapper.findComponent(HrDocDrawer).props('show')).toBe(false);
  });
});
