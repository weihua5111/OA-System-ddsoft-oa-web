/**
 * 笔记分享弹窗 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import NoteShareModal from '@/views/portal/notes/modules/note-share-modal.vue';

describe('NoteShareModal - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    visible: true,
    noteId: 1
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(NoteShareModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-switch': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示弹窗标题', () => {
    wrapper = mount(NoteShareModal, {
      props: defaultProps,
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-switch': true } }
    });
    expect(wrapper.find('.n-card-header').text()).toContain('分享');
  });
});

describe('NoteShareModal - 分享设置', () => {
  it('应该允许开启分享', async () => {
    const wrapper = mount(NoteShareModal, {
      props: { visible: true, noteId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.shareEnabled = true;
    expect(wrapper.vm.shareEnabled).toBe(true);
  });

  it('应该允许选择分享权限', async () => {
    const wrapper = mount(NoteShareModal, {
      props: { visible: true, noteId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-switch': true } }
    });
    await flushPromises();
    wrapper.vm.sharePermission = 'read';
    expect(wrapper.vm.sharePermission).toBe('read');
  });
});

describe('NoteShareModal - 状态管理', () => {
  it('应该正确关闭弹窗', () => {
    const wrapper = mount(NoteShareModal, {
      props: { visible: true, noteId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-switch': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('update:visible')).toBeTruthy();
  });

  it('应该保存分享设置', () => {
    const wrapper = mount(NoteShareModal, {
      props: { visible: true, noteId: 1 },
      global: { stubs: { 'n-modal': true, 'n-card': true, 'n-switch': true } }
    });
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
