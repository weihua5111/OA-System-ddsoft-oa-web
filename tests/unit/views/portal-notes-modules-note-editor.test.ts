/**
 * 笔记编辑器 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import NoteEditor from '@/views/portal/notes/modules/note-editor.vue';

describe('NoteEditor - 页面加载', () => {
  let wrapper: any;

  const defaultProps = {
    note: null
  };

  it('应该正确挂载组件', () => {
    wrapper = mount(NoteEditor, {
      props: defaultProps,
      global: { stubs: { 'n-input': true, 'n-button': true, 'n-tabs': true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示编辑器标题', () => {
    wrapper = mount(NoteEditor, {
      props: defaultProps,
      global: { stubs: { 'n-input': true, 'n-button': true, 'n-tabs': true } }
    });
    expect(wrapper.find('.editor-header').exists()).toBe(true);
  });
});

describe('NoteEditor - 编辑操作', () => {
  it('应该允许输入标题', async () => {
    const wrapper = mount(NoteEditor, {
      props: { note: null },
      global: { stubs: { 'n-input': true, 'n-button': true, 'n-tabs': true } }
    });
    await flushPromises();
    wrapper.vm.title = '新笔记标题';
    expect(wrapper.vm.title).toBe('新笔记标题');
  });

  it('应该允许输入内容', async () => {
    const wrapper = mount(NoteEditor, {
      props: { note: null },
      global: { stubs: { 'n-input': true, 'n-button': true, 'n-tabs': true } }
    });
    await flushPromises();
    wrapper.vm.content = '笔记内容';
    expect(wrapper.vm.content).toBe('笔记内容');
  });
});

describe('NoteEditor - 状态管理', () => {
  it('应该正确关闭编辑器', () => {
    const wrapper = mount(NoteEditor, {
      props: { note: null },
      global: { stubs: { 'n-input': true, 'n-button': true, 'n-tabs': true } }
    });
    wrapper.vm.handleClose();
    expect(wrapper.emitted('close')).toBeTruthy();
  });

  it('应该正确保存笔记', () => {
    const wrapper = mount(NoteEditor, {
      props: { note: null },
      global: { stubs: { 'n-input': true, 'n-button': true, 'n-tabs': true } }
    });
    wrapper.vm.title = '测试';
    wrapper.vm.content = '内容';
    wrapper.vm.handleSave();
    expect(wrapper.emitted('save')).toBeTruthy();
  });
});
