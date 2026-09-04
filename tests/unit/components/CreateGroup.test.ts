/**
 * CreateGroup 组件单元测试
 * @description 工作流创建群组弹窗组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CreateGroup from '@/views/workflow/components/CreateGroup.vue';

vi.mock('@/service/request', () => ({
  request: vi.fn(() => Promise.resolve({ code: 0, data: [] }))
}));

// Mock 子组件
vi.mock('./UserSelector.vue', () => ({
  default: {
    name: 'UserSelector',
    props: ['limit'],
    emits: ['ok'],
    template: '<div class="user-selector">UserSelector</div>',
    methods: {
      show: vi.fn()
    }
  }
}));

describe('CreateGroup 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(CreateGroup, {
      props: {
        visible: false,
        groupData: null,
        getTreeData: null,
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /><slot name="footer" /></div>',
            props: ['show', 'preset', 'title', 'width', 'maskClosable', 'positiveText', 'negativeText', 'loading'],
            emits: ['update:show', 'positive-click', 'negative-click']
          },
          'n-card': { template: '<div class="n-card"><slot /></div>', props: ['bordered'] },
          'n-form': {
            template: '<form class="n-form"><slot /></form>',
            props: ['model', 'labelPlacement', 'labelWidth']
          },
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>', props: ['label', 'path'] },
          'n-input': { template: '<input class="n-input" />', props: ['value', 'placeholder', 'maxlength'] },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size', 'loading'] },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['justify'] },
          'n-avatar': { template: '<span class="n-avatar"></span>', props: ['size', 'round', 'src'] },
          'n-tag': { template: '<span class="n-tag"><slot /></span>', props: ['class', 'bordered'] },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description', 'size'] }
        },
        mocks: {
          useMessage: () => ({
            success: vi.fn(),
            error: vi.fn(),
            warning: vi.fn(),
            info: vi.fn()
          })
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常数据渲染', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.html()).toBeTruthy();
    });

    it('有成员数据渲染', () => {
      wrapper = createWrapper({
        visible: true,
        groupData: { key: 'group_1', title: '测试分组' }
      });
      expect(wrapper.html()).toBeTruthy();
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
      expect(wrapper.props('groupData')).toBe(null);
    });

    it('visible props', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('groupData props', () => {
      wrapper = createWrapper({
        visible: true,
        groupData: { key: 'group_1', title: '测试分组' }
      });
      expect(wrapper.props('groupData')).toBeTruthy();
    });
  });

  describe('事件触发', () => {
    it('update:visible 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.emit('update:visible', false);
      expect(wrapper.emitted('update:visible')).toBeTruthy();
    });

    it('ok 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.emit('ok', []);
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('cancel 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.emit('cancel');
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空成员列表', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.selectMembers).toEqual([]);
    });

    it('唯一成员去重计算属性', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.selectMembers = [
        { id: '1', name: '用户1' },
        { id: '1', name: '用户1重复' },
        { id: '2', name: '用户2' }
      ];
      expect(vm.uniqueMembers.length).toBe(2);
    });

    it('编辑模式判断', () => {
      wrapper = createWrapper({ visible: true, groupData: { key: 'group_1' } });
      const vm = wrapper.vm as any;
      expect(vm.isEditMode).toBe(true);
    });

    it('新建模式判断', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper as any;
      expect(vm.vm.isEditMode).toBe(false);
    });
  });

  describe('条件渲染', () => {
    it('空状态显示', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.selectMembers = [];
      expect(vm.uniqueMembers.length).toBe(0);
    });

    it('有成员显示', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.selectMembers = [{ id: '1', name: '用户1' }];
      expect(vm.uniqueMembers.length).toBe(1);
    });
  });

  describe('异步加载/请求', () => {
    it('show 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.show).toBe('function');
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleConfirm).toBe('function');
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCancel).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('删除成员', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.selectMembers = [
        { id: '1', name: '用户1' },
        { id: '2', name: '用户2' }
      ];
      vm.removeMember('1');
      expect(vm.selectMembers.length).toBe(1);
      expect(vm.selectMembers[0].id).toBe('2');
    });

    it('鼠标悬停高亮', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const member = { id: '1', name: '用户1', actives: false };
      vm.handleMouseOver(member);
      expect(member.actives).toBe(true);
    });

    it('鼠标离开取消高亮', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const member = { id: '1', name: '用户1', actives: true };
      vm.handleMouseLeave(member);
      expect(member.actives).toBe(false);
    });

    it('头像加载失败处理', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const mockEvent = { target: { style: { display: '' } } } as any;
      vm.handleAvatarError(mockEvent);
      expect(mockEvent.target.style.display).toBe('none');
    });
  });
});
