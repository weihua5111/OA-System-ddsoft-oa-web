// tests/unit/views/hr/regularization.spec.ts
// 20261115-chenweihua：转正管理页面级契约（审查 R37）：驳回单仍属在途（可重新提交）——
// 存在驳回单的员工不再进入「发起转正」候选，避免另建新单造成跨单重复生效覆盖档案。
// 测试侧兜底与 onboarding.spec.ts 先例同口径：注册真 N* 组件（R6 只禁组件本体手动 import）、
// ResizeObserver stub、mock useAuth 截断 import 链；NModal teleport 到 body，组件树断言不受影响。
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
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NTimeline,
  NTimelineItem,
  NTooltip
} from 'naive-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Regularization from '@/views/hr/core/regularization.vue';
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
  NTag,
  NTimeline,
  NTimelineItem,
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
});

function mountRegularization() {
  const host = mount(defineComponent({ name: 'RegularizationHost', render: () => h(Regularization) }), {
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(host);
  return host.findComponent(Regularization);
}

describe('转正管理页面（R37）', () => {
  it('驳回单存在时该员工不可另建：发起候选排除驳回单员工', async () => {
    await reloadHrData();
    const rejected = hdb.regularizations[0]; // 种子 RG1（U151，试用期）
    rejected.status = 'rejected';
    const wrapper = mountRegularization();
    await flushPromises();
    await nextTick();
    const btn = wrapper.findAll('button').find(b => b.text() === '发起转正');
    expect(btn).toBeTruthy();
    await btn!.trigger('click');
    await flushPromises();
    await nextTick();
    // HrPage 头部另有角色切换 NSelect，按 placeholder 定位发起弹窗内的员工选择器
    const select = wrapper
      .findAllComponents(NSelect)
      .find(s => String(s.props('placeholder') ?? '').includes('试用期员工'));
    expect(select).toBeTruthy();
    const options = select!.props('options') as { label: string; value: string }[];
    expect(options.some(o => o.value === rejected.userId)).toBe(false);
    // 对照：无在途单的试用期员工仍在候选（种子 RG1-RG8 覆盖 U151-U158，U159 无单）
    expect(options.some(o => o.value === 'U159')).toBe(true);
  });
});
