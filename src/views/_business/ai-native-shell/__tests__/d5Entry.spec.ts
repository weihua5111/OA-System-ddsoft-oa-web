import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import D5CapabilityEntry from '../D5CapabilityEntry.vue';

const NButtonStub = defineComponent({
  name: 'NButton',
  setup(_, { slots }) {
    return () => h('button', { type: 'button' }, slots.default?.());
  }
});

const NInputStub = defineComponent({
  name: 'NInput',
  props: { value: String, size: String },
  emits: ['update:value'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        value: props.value,
        onInput: (event: Event) => emit('update:value', (event.target as HTMLInputElement).value)
      });
  }
});

const stubs = { NButton: NButtonStub, NInput: NInputStub };

describe('D5 能力投影入口：L3 确认与人工接手回退', () => {
  it('展示八张任务卡，选中卡投影出三条已注册 Action', () => {
    const wrapper = mount(D5CapabilityEntry, {
      props: { policySource: 'policy-kernel' },
      global: { stubs }
    });
    expect(wrapper.findAll('.d5-card')).toHaveLength(8);
    expect(wrapper.find('.d5-projection').attributes('data-d5-card')).toBe('D5-01-01');
    expect(wrapper.text()).toContain('3 个同源动作');
    for (const label of ['查询项目', '生成计划草稿', '迁移项目状态']) {
      expect(wrapper.findAll('button').some(b => b.text() === label)).toBe(true);
    }
    wrapper.unmount();
  });

  it('L3 写操作经后端策略来源二次确认，取消不触发动作，确认只触发一次', async () => {
    const wrapper = mount(D5CapabilityEntry, {
      props: { policySource: 'policy-kernel' },
      global: { stubs }
    });
    const actionButton = wrapper.findAll('button').find(b => b.text() === '迁移项目状态');
    expect(actionButton).toBeTruthy();
    await actionButton!.trigger('click');
    expect(wrapper.find('.ans-confirm[role="alertdialog"]').exists()).toBe(true);
    expect(wrapper.emitted('action')).toBeUndefined();

    await wrapper
      .findAll('.ans-confirm button')
      .find(b => b.text() === '取消')!
      .trigger('click');
    expect(wrapper.find('.ans-confirm').exists()).toBe(false);
    expect(wrapper.emitted('action')).toBeUndefined();

    await actionButton!.trigger('click');
    await wrapper
      .findAll('.ans-confirm button')
      .find(b => b.text() === '确认执行')!
      .trigger('click');
    expect(wrapper.find('.ans-confirm').exists()).toBe(false);
    expect(wrapper.emitted('action')).toHaveLength(1);
    expect(wrapper.emitted('action')?.[0][0]).toMatchObject({ action: 'd50101.project.status.transit' });
    wrapper.unmount();
  });

  it('AI 不可用时一键人工接手回到任务卡真实经典路由', async () => {
    const wrapper = mount(D5CapabilityEntry, {
      props: { aiAvailable: false, failureReason: 'AI 服务不可用', policySource: 'policy-kernel' },
      global: { stubs }
    });
    expect(wrapper.find('.ans-alert[role="alert"]').text()).toContain('AI 服务不可用');
    await wrapper
      .findAll('button')
      .find(b => b.text() === '人工接手')!
      .trigger('click');
    expect(wrapper.emitted('handoff')).toHaveLength(1);
    expect(wrapper.emitted('handoff')?.[0][0]).toMatchObject({ classicRoute: '/pm/projects' });
    expect(wrapper.emitted('fallback')).toEqual([['/pm/projects']]);
    wrapper.unmount();
  });

  it('意图匹配切换任务卡，打开经典页面按钮携带该卡回退路由', async () => {
    const wrapper = mount(D5CapabilityEntry, {
      props: { policySource: 'policy-kernel' },
      global: { stubs }
    });
    await wrapper.find('.d5-entry-intent input').setValue('指标归因');
    await wrapper
      .findAll('button')
      .find(b => b.text() === '匹配意图')!
      .trigger('click');
    expect(wrapper.find('.d5-entry-match').text()).toContain('d50402.indicator.anomaly');
    expect(wrapper.find('.d5-projection').attributes('data-d5-card')).toBe('D5-04-02');

    await wrapper
      .findAll('button')
      .find(b => b.text() === '打开经典页面')!
      .trigger('click');
    expect(wrapper.emitted('fallback')).toEqual([['/indicator/monitor']]);
    wrapper.unmount();
  });
});
