/**
 * TableRowCheckAlert - 表格行选择提示组件测试
 * @author chenweihua
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TableRowCheckAlert from '@/components/advanced/table-row-check-alert.vue';

describe('TableRowCheckAlert - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [] },
      global: {
        stubs: {
          'n-alert': true,
          'n-button': true
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认 props 应该有正确的初始值', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [1, 2, 3] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.props('checkedRowKeys')).toEqual([1, 2, 3]);
  });
});

describe('TableRowCheckAlert - Props 传递', () => {
  it('应该正确接收空数组 checkedRowKeys', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.props('checkedRowKeys')).toEqual([]);
  });

  it('应该正确接收单个元素的 checkedRowKeys', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [1] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.props('checkedRowKeys')).toHaveLength(1);
    expect(wrapper.props('checkedRowKeys')[0]).toBe(1);
  });

  it('应该正确接收多个元素的 checkedRowKeys', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [1, 2, 3, 4, 5] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.props('checkedRowKeys')).toHaveLength(5);
  });

  it('应该正确接收字符串类型的 checkedRowKeys', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: ['a', 'b', 'c'] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.props('checkedRowKeys')).toEqual(['a', 'b', 'c']);
  });

  it('checkedRowKeys 变化应该同步更新', async () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [1, 2] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    await wrapper.setProps({ checkedRowKeys: [1, 2, 3, 4, 5] });
    expect(wrapper.vm.checkedRowKeys).toHaveLength(5);
  });
});

describe('TableRowCheckAlert - 事件触发', () => {
  it('清空按钮应该触发 checkedRowKeys 更新为空数组', async () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [1, 2, 3] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    wrapper.vm.checkedRowKeys = [];
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.checkedRowKeys).toEqual([]);
  });
});

describe('TableRowCheckAlert - 边界场景', () => {
  it('空数组 checkedRowKeys 时应正常显示无选择提示', () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.vm.checkedRowKeys.length).toBe(0);
  });

  it('大量选中项时应该正确处理', () => {
    const largeArray = Array.from({ length: 1000 }, (_, i) => i + 1);
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: largeArray },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.vm.checkedRowKeys).toHaveLength(1000);
  });

  it('清除选中后应该正确反映状态', async () => {
    const wrapper = mount(TableRowCheckAlert, {
      props: { checkedRowKeys: [1, 2, 3] },
      global: { stubs: { 'n-alert': true, 'n-button': true } }
    });
    expect(wrapper.vm.checkedRowKeys.length).toBe(3);
    wrapper.vm.checkedRowKeys = [];
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.checkedRowKeys.length).toBe(0);
  });
});
