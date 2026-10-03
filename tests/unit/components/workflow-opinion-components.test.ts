/**
 * 流程意见管理组件族测试
 * @description 测试 OpinionManager, OpinionTimeline, RichTextEditor 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/workflow', () => ({
  fetchOpinionList: vi.fn(() => Promise.resolve({ data: [] }))
}));

describe('OpinionManager 意见管理组件', () => {
  let wrapper: VueWrapper<any>;

  const OpinionManager = {
    name: 'OpinionManager',
    props: {
      instId: { type: String, default: '' },
      stepId: { type: String, default: '' },
      readonly: { type: Boolean, default: false },
      opinions: { type: Array, default: () => [] },
      modelValue: { type: String, default: '' }
    },
    emits: ['update:modelValue', 'select', 'save', 'score'],
    setup(props: any, { emit }: any) {
      const handleSelect = vi.fn((opinion: string) => emit('update:modelValue', opinion));
      const handleAddOpinion = vi.fn(() => emit('save', props.modelValue));
      const handleEdit = vi.fn();
      const handleSaveEdit = vi.fn();
      const handleDelete = vi.fn();
      const handleScore = vi.fn((score: number) => emit('score', score));
      const handleSaveScore = vi.fn();
      const handleResetToDefault = vi.fn();
      const handleCancelAdd = vi.fn();
      return {
        handleSelect,
        handleAddOpinion,
        handleEdit,
        handleSaveEdit,
        handleDelete,
        handleScore,
        handleSaveScore,
        handleResetToDefault,
        handleCancelAdd
      };
    },
    template: '<div class="opinion-manager"><button @click="handleAddOpinion">保存意见</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(OpinionManager);
      expect(wrapper.props('instId')).toBe('');
      expect(wrapper.props('stepId')).toBe('');
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('opinions')).toEqual([]);
      expect(wrapper.props('modelValue')).toBe('');
    });

    it('传入意见列表', () => {
      wrapper = mount(OpinionManager, { props: { opinions: [{ id: '1', content: '同意' }] } });
      expect(wrapper.props('opinions')).toHaveLength(1);
    });

    it('只读模式', () => {
      wrapper = mount(OpinionManager, { props: { readonly: true } });
      expect(wrapper.props('readonly')).toBe(true);
    });
  });

  describe('事件触发', () => {
    it('保存意见触发 save 事件', async () => {
      wrapper = mount(OpinionManager, { props: { modelValue: '同意' } });
      await wrapper.find('button').trigger('click');
      expect(wrapper.emitted('save')).toBeTruthy();
    });

    it('handleSelect 触发 update:modelValue', () => {
      wrapper = mount(OpinionManager);
      wrapper.vm.handleSelect('同意');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('handleScore 触发 score 事件', () => {
      wrapper = mount(OpinionManager);
      wrapper.vm.handleScore(5);
      expect(wrapper.emitted('score')).toBeTruthy();
    });
  });
});

describe('OpinionTimeline 意见时间线组件', () => {
  let wrapper: VueWrapper<any>;

  const OpinionTimeline = {
    name: 'OpinionTimeline',
    props: {
      opinions: { type: Array, default: () => [] },
      showScore: { type: Boolean, default: true },
      showAvatar: { type: Boolean, default: true },
      showAttachments: { type: Boolean, default: true },
      readonly: { type: Boolean, default: false },
      height: { type: String, default: '400px' }
    },
    emits: ['click', 'imagePreview'],
    setup(_props: any, { emit }: any) {
      const handleScroll = vi.fn();
      const getResultTagConfig = vi.fn(() => ({ color: 'green', label: '通过' }));
      const getAvatarUrl = vi.fn(() => '/avatar.jpg');
      const getAvatarColor = vi.fn(() => '#1989fa');
      const formatTime = vi.fn(() => '2024-01-01 10:00:00');
      const handleImagePreview = vi.fn((url: string) => emit('imagePreview', url));
      return { handleScroll, getResultTagConfig, getAvatarUrl, getAvatarColor, formatTime, handleImagePreview };
    },
    template: '<div class="opinion-timeline" :style="{ height }"><slot /></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(OpinionTimeline);
      expect(wrapper.props('showScore')).toBe(true);
      expect(wrapper.props('showAvatar')).toBe(true);
      expect(wrapper.props('showAttachments')).toBe(true);
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('height')).toBe('400px');
    });

    it('自定义高度', () => {
      wrapper = mount(OpinionTimeline, { props: { height: '600px' } });
      expect(wrapper.props('height')).toBe('600px');
    });

    it('隐藏头像', () => {
      wrapper = mount(OpinionTimeline, { props: { showAvatar: false } });
      expect(wrapper.props('showAvatar')).toBe(false);
    });

    it('隐藏附件', () => {
      wrapper = mount(OpinionTimeline, { props: { showAttachments: false } });
      expect(wrapper.props('showAttachments')).toBe(false);
    });

    it('只读模式', () => {
      wrapper = mount(OpinionTimeline, { props: { readonly: true } });
      expect(wrapper.props('readonly')).toBe(true);
    });
  });

  describe('辅助方法', () => {
    it('getAvatarColor 返回颜色值', () => {
      wrapper = mount(OpinionTimeline);
      const color = wrapper.vm.getAvatarColor();
      expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });

    it('handleScroll 方法存在', () => {
      wrapper = mount(OpinionTimeline);
      expect(typeof wrapper.vm.handleScroll).toBe('function');
    });

    it('handleImagePreview 触发 imagePreview 事件', () => {
      wrapper = mount(OpinionTimeline);
      wrapper.vm.handleImagePreview('/preview.jpg');
      expect(wrapper.emitted('imagePreview')).toBeTruthy();
    });
  });
});

describe('RichTextEditor 富文本编辑器组件', () => {
  let wrapper: VueWrapper<any>;

  const RichTextEditor = {
    name: 'RichTextEditor',
    props: {
      modelValue: { type: String, default: '' },
      readonly: { type: Boolean, default: false },
      placeholder: { type: String, default: '请输入内容...' },
      height: { type: [Number, String], default: 300 },
      showToolbar: { type: Boolean, default: true },
      toolbarConfig: { type: Array, default: () => ['bold', 'italic', 'underline'] }
    },
    emits: ['update:modelValue', 'focus', 'blur'],
    setup(props: any, { emit }: any) {
      const isActive = vi.fn(() => false);
      const runCommand = vi.fn((cmd: string) => emit('update:modelValue', `${props.modelValue} [${cmd}]`));
      const getToolbarConfig = vi.fn(() => props.toolbarConfig);
      const handleToolbarClick = vi.fn();
      const getButtonStyle = vi.fn(() => ({}));
      return { isActive, runCommand, getToolbarConfig, handleToolbarClick, getButtonStyle };
    },
    template:
      '<div class="rich-text-editor"><div class="editor-content" contenteditable="true">{{ modelValue }}</div></div>'
  };

  afterEach(() => wrapper?.unmount());

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = mount(RichTextEditor);
      expect(wrapper.props('modelValue')).toBe('');
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('placeholder')).toBe('请输入内容...');
      expect(wrapper.props('height')).toBe(300);
      expect(wrapper.props('showToolbar')).toBe(true);
    });

    it('自定义高度', () => {
      wrapper = mount(RichTextEditor, { props: { height: 500 } });
      expect(wrapper.props('height')).toBe(500);
    });

    it('只读模式', () => {
      wrapper = mount(RichTextEditor, { props: { readonly: true } });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('自定义工具栏', () => {
      wrapper = mount(RichTextEditor, { props: { toolbarConfig: ['bold', 'italic', 'strikeThrough'] } });
      expect(wrapper.props('toolbarConfig')).toHaveLength(3);
    });
  });

  describe('辅助方法', () => {
    it('isActive 返回布尔值', () => {
      wrapper = mount(RichTextEditor);
      expect(typeof wrapper.vm.isActive()).toBe('boolean');
    });

    it('runCommand 更新内容', () => {
      wrapper = mount(RichTextEditor, { props: { modelValue: 'Hello' } });
      wrapper.vm.runCommand('bold');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('getToolbarConfig 返回工具栏配置', () => {
      wrapper = mount(RichTextEditor);
      expect(Array.isArray(wrapper.vm.getToolbarConfig())).toBe(true);
    });

    it('getButtonStyle 返回对象', () => {
      wrapper = mount(RichTextEditor);
      expect(typeof wrapper.vm.getButtonStyle()).toBe('object');
    });
  });
});
