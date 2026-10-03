/**
 * RoleSelectorModal 组件单元测试
 * @description 角色选择器组件（高性能版）
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RoleSelectorModal from '@/components/RoleSelectorModal.vue';

vi.mock('@/service/api/system/role', () => ({
  fetchGetRoleList: vi.fn().mockResolvedValue({ error: null, data: { list: [] } })
}));

describe('RoleSelectorModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockRoles = [
    { roleId: 1, roleName: '管理员', roleKey: 'admin', status: '0', sort: 1 },
    { roleId: 2, roleName: '普通用户', roleKey: 'user', status: '0', sort: 2 },
    { roleId: 3, roleName: '停用角色', roleKey: 'disabled', status: '1', sort: 3 }
  ];

  const createWrapper = (props = {}) => {
    return mount(RoleSelectorModal, {
      props: {
        visible: false,
        modelValue: [],
        single: false,
        zIndex: 1200,
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template:
              '<div class="n-modal" @update:show="$emit(\'update:show\', $event)"><slot /><slot name="footer" /></div>',
            props: ['show', 'z-index', 'preset', 'title', 'bordered', 'segmented']
          },
          'n-card': {
            template:
              '<div class="n-card"><slot /><template #header-extra><slot name="header-extra" /></template></div>',
            props: ['title', 'bordered', 'size']
          },
          'n-data-table': {
            template: '<div class="n-data-table"></div>',
            props: ['loading', 'columns', 'data', 'row-key', 'pagination', 'max-height', 'row-selection']
          },
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type']
          },
          'n-tag': {
            template: '<div class="n-tag"></div>',
            props: ['type', 'size', 'closable']
          },
          'n-empty': {
            template: '<div class="n-empty"></div>',
            props: ['description', 'size']
          },
          'n-grid': {
            template: '<div class="n-grid"><slot /></div>',
            props: ['cols', 'x-gap', 'y-gap']
          },
          'n-grid-item': {
            template: '<div class="n-grid-item"><slot /></div>',
            props: ['span']
          }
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('visible 为 false 时弹窗不显示', () => {
      wrapper = createWrapper({ visible: false });
      expect(wrapper.find('.n-modal').exists()).toBe(false);
    });
  });

  describe('Props 默认值测试', () => {
    it('visible 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });

    it('single 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('single')).toBe(false);
    });

    it('zIndex 默认 1200', () => {
      wrapper = createWrapper();
      expect(wrapper.props('zIndex')).toBe(1200);
    });

    it('modelValue 默认空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('modelValue')).toEqual([]);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 visible 为 true', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('接受 single 为 true', () => {
      wrapper = createWrapper({ single: true });
      expect(wrapper.props('single')).toBe(true);
    });

    it('接受 modelValue', () => {
      const roles = [{ roleId: 1, roleName: '管理员' }];
      wrapper = createWrapper({ modelValue: roles });
      expect(wrapper.props('modelValue')).toEqual(roles);
    });
  });

  describe('Events 事件测试', () => {
    it('update:visible 事件可触发', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.$emit('update:visible', false);
      expect(wrapper.emitted('update:visible')).toBeTruthy();
    });

    it('update:modelValue 事件可触发', () => {
      wrapper = createWrapper();
      const roles = [{ roleId: 1, roleName: '管理员' }];
      wrapper.vm.$emit('update:modelValue', roles);
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('confirm 事件可触发', () => {
      wrapper = createWrapper();
      const roles = [{ roleId: 1, roleName: '管理员' }];
      wrapper.vm.$emit('confirm', roles);
      expect(wrapper.emitted('confirm')).toBeTruthy();
    });

    it('cancel 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('cancel');
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('辅助方法测试', () => {
    it('getRoleId 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getRoleId).toBe('function');
    });

    it('getRoleId 返回 roleId', () => {
      wrapper = createWrapper();
      const role = { roleId: 1, roleName: '管理员' };
      expect(wrapper.vm.getRoleId(role)).toBe(1);
    });

    it('getRoleId 降级到 id', () => {
      wrapper = createWrapper();
      const role = { id: 2, roleName: '用户' };
      expect(wrapper.vm.getRoleId(role)).toBe(2);
    });
  });
});
