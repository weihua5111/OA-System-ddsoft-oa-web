import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AiNativeShell from '../AiNativeShell.vue';

const SCHEMA = {
  uiSchemaId: 'ai-native-workbench',
  fallback: { classicRoute: '/workbench' },
  component: 'page',
  children: [
    { component: 'input', name: 'goal', label: '目标' },
    { component: 'button', label: '交给智能体执行', action: 'agent.task.create', payload: { riskLevel: 3 } }
  ]
};

describe('WEB-AI-01-02 高风险确认门禁组件行为', () => {
  it('首次点击弹出确认，取消不 emit，确认后仅 emit 一次且关闭对话框', async () => {
    const wrapper = mount(AiNativeShell, {
      props: { schema: SCHEMA },
      attachTo: document.body
    });

    const actionButton = wrapper.findAll('button').find(b => b.text() === '交给智能体执行');
    expect(actionButton).toBeTruthy();
    await actionButton!.trigger('click');
    expect(wrapper.find('.ans-confirm').exists()).toBe(true);
    expect(wrapper.emitted('action')).toBeUndefined();

    const cancelButton = wrapper.findAll('.ans-confirm button').find(b => b.text() === '取消');
    await cancelButton!.trigger('click');
    expect(wrapper.find('.ans-confirm').exists()).toBe(false);
    expect(wrapper.emitted('action')).toBeUndefined();

    await actionButton!.trigger('click');
    const confirmButton = wrapper.findAll('.ans-confirm button').find(b => b.text() === '确认执行');
    await confirmButton!.trigger('click');
    expect(wrapper.find('.ans-confirm').exists()).toBe(false);
    expect(wrapper.emitted('action')).toHaveLength(1);
    expect(wrapper.emitted('action')?.[0][0]).toMatchObject({ action: 'agent.task.create' });

    wrapper.unmount();
  });

  it('降级态展示固定视口提示并可生成人工接手上下文', async () => {
    const wrapper = mount(AiNativeShell, {
      props: { schema: SCHEMA, aiAvailable: false, failureReason: 'AI 服务不可用' }
    });
    expect(wrapper.find('.ans-alert[role="alert"]').text()).toContain('AI 服务不可用');
    const takeover = wrapper.findAll('button').find(b => b.text() === '人工接手');
    await takeover!.trigger('click');
    expect(wrapper.emitted('handoff')).toHaveLength(1);
    expect(wrapper.emitted('handoff')?.[0][0]).toMatchObject({ classicRoute: '/workbench' });
    wrapper.unmount();
  });
});
