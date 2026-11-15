// src/views/hr/components/__tests__/hr-doc-drawer.spec.ts
// 20261115-chenweihua：R42 引擎加固回归——单据抽屉两条契约：
// 1) rejected 单「重新提交」与「提交送审」同口径走 formRef.validate()：清空必填后重提被拦截
//    （不 emit resubmit），补齐合法值后方可重提（T15 审查证实的绕过路径）；
// 2) footer 状态流转（draft→pending→approved→rejected）不得触发 Vue「Duplicate keys found during
//    update」警告（T11/T13/T15 多页复现）。根因在本仓 naive-ui 2.45.3 Space 内部包装 div 硬编码
//    key:1，故修复为 footer 改等价 flex 容器 + 各按钮/模板分支稳定唯一 key，本用例锁死不回归。
// 测试侧兜底（组件本体不背，同 hr-sensitive.spec.ts 先例）：
// 1) vitest 只挂 @vitejs/plugin-vue，模板 N* 按名解析不到，注册真组件（R6 只禁组件本体手动 import）；
// 2) jsdom 无 ResizeObserver，NDrawer/NScrollbar 测量依赖会抛错，本文件补 stub；
// 3) NDrawer teleport 到 body，footer 按钮断言统一走 document.body；attachTo 的 wrapper 统一 unmount（R4）。
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NTag,
  NTimeline,
  NTimelineItem,
  NUpload
} from 'naive-ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HrDocBase } from '@/types/api/hr/core';
import HrDocDrawer from '../hr-doc-drawer.vue';
import type { HrSection } from '../hr-form.vue';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe = vi.fn();
    unobserve = vi.fn();
    disconnect = vi.fn();
  }
);

const naiveComponents = {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NTag,
  NTimeline,
  NTimelineItem,
  NUpload
};

const wrappers: { unmount(): void }[] = [];
afterEach(() => {
  wrappers.forEach(w => w.unmount());
  wrappers.length = 0;
});

const sections: HrSection[] = [
  {
    title: '奖惩信息',
    fields: [
      {
        key: 'userId',
        label: '员工',
        type: 'select',
        required: true,
        options: [{ label: '张三（E001）', value: 'U1' }]
      },
      {
        key: 'category',
        label: '类别',
        type: 'select',
        required: true,
        options: [{ label: '季度之星', value: '季度之星' }]
      },
      { key: 'reason', label: '事由', type: 'textarea', required: true },
      { key: 'effectDate', label: '生效日期', type: 'date', required: true },
      { key: 'amount', label: '金额', type: 'number' }
    ]
  }
];
const validModel = { userId: 'U1', category: '季度之星', reason: '业绩突出', effectDate: '2026-11-15', amount: 2000 };

function makeDoc(status: HrDocBase['status']): HrDocBase {
  return {
    id: 'RP9',
    status,
    processInstanceId: '',
    approvedBy: '',
    approvedTime: '',
    approvalComment: '',
    createBy: 'HR',
    createTime: '2026-11-15 09:00:00'
  };
}

function mountDrawer(status: HrDocBase['status'], modelValue: Record<string, any>, canApprove = false) {
  const wrapper = mount(HrDocDrawer, {
    props: { show: true, doc: makeDoc(status), sections, modelValue, canApprove },
    attachTo: document.body,
    global: { components: naiveComponents }
  });
  wrappers.push(wrapper);
  return wrapper;
}
// 抽屉 teleport 到 body，footer 按钮不在 wrapper DOM 子树内，按文本在 body 全量定位。
async function clickBodyButton(text: string) {
  const btn = Array.from(document.querySelectorAll('button')).find(b => (b.textContent ?? '').trim() === text);
  expect(btn, `按钮「${text}」应存在`).toBeTruthy();
  (btn as HTMLButtonElement).click();
  await flushPromises();
  await nextTick();
}

describe('HrDocDrawer（R42 引擎加固）', () => {
  it('rejected 单清空必填后点「重新提交」被 validate 拦截，不 emit resubmit', async () => {
    const wrapper = mountDrawer('rejected', { ...validModel, reason: '' });
    await nextTick();
    await clickBodyButton('重新提交');
    expect(wrapper.emitted('action')).toBeUndefined();
    expect(document.body.textContent).toContain('事由必填');
  });
  it('rejected 单合法值可重提：emit action=resubmit', async () => {
    const wrapper = mountDrawer('rejected', { ...validModel });
    await nextTick();
    await clickBodyButton('重新提交');
    expect(wrapper.emitted('action')).toEqual([['resubmit', '']]);
  });
  it('draft 单清空必填后点「提交送审」仍被拦截（与重提共用同一校验逻辑）', async () => {
    const wrapper = mountDrawer('draft', { ...validModel, reason: '', effectDate: '' });
    await nextTick();
    await clickBodyButton('提交送审');
    expect(wrapper.emitted('action')).toBeUndefined();
    expect(document.body.textContent).toContain('事由必填');
    expect(document.body.textContent).toContain('生效日期必填');
  });
  it('footer 状态流转不触发 Duplicate keys 警告（稳定唯一 key）', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const wrapper = mountDrawer('draft', { ...validModel }, true);
      await nextTick();
      // 状态逐站流转（顺序敏感，故展开写而非循环内 await）
      const goto = async (status: HrDocBase['status']) => {
        await wrapper.setProps({ doc: makeDoc(status) });
        await flushPromises();
        await nextTick();
      };
      await goto('pending');
      await goto('approved');
      await goto('rejected');
      await goto('draft');
      const dup = warnSpy.mock.calls.filter(args => args.some(a => String(a).includes('Duplicate keys')));
      expect(dup, `Duplicate keys 警告：${JSON.stringify(dup)}`).toHaveLength(0);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
