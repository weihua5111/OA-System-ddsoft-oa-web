/**
 * 拖拽排序弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import DraggableModal from '@/views/portal/carousel/components/DraggableModal.vue';

describe('DraggableModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    list: []
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(DraggableModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-button': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(DraggableModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-button': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('拖拽排序');
  });
});

describe('DraggableModal - 列表操作', () => {
  it('应该正确渲染列表项', () => {
    const testList = [
      { id: 1, name: '项目1' },
      { id: 2, name: '项目2' },
      { id: 3, name: '项目3' }
    ];
    const wrapper = mount(DraggableModal, {
      props: { visible: true, list: testList },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-button': true } }
    });
    expect(wrapper.findAll('.drag-item').length).toBe(3);
  });
});

describe('DraggableModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(DraggableModal, {
      props: { visible: true, list: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-button': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该正确保存排序', () => {
    const wrapper = mount(DraggableModal, {
      props: { visible: true, list: [] },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-button': true } }
    });
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
