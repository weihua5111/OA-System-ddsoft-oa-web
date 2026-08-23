/**
 * 笔记记录弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import NoteRecordsModal from '@/views/portal/notes/modules/note-records-modal.vue';

describe('NoteRecordsModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    noteId: 1
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(NoteRecordsModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-timeline': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(NoteRecordsModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-timeline': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('记录');
  });
});

describe('NoteRecordsModal - 记录列表', () => {
  it('应该正确渲染记录列表', () => {
    const testRecords = [
      { id: 1, action: '创建', time: '2024-01-01 10:00', user: '张三' },
      { id: 2, action: '编辑', time: '2024-01-02 10:00', user: '李四' }
    ];
    const wrapper = mount(NoteRecordsModal, {
      props: { ...defaultProps, records: testRecords },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-timeline': true } }
    });
    expect(wrapper.vm.records).toHaveLength(2);
  });
});

describe('NoteRecordsModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(NoteRecordsModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-timeline': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });
});
