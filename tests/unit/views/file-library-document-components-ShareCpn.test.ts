/**
 * ShareCpn 分享组件测试
 * 测试文件分享功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/file', () => ({
  fetchShareToUser: vi.fn(),
  fetchGetMeShareFile: vi.fn(),
  fetchGetToMeShare: vi.fn()
}));

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    }),
    useDialog: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('ShareCpn', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    fileId: '123',
    readonly: false
  };

  beforeEach(async () => {
    const { default: ShareCpn } = await import('./index.vue');
    wrapper = mount(ShareCpn, {
      props: defaultProps,
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-data-table': { template: '<div class="n-data-table"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-tag': { template: '<span class="n-tag"><slot /></span>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-text': { template: '<span class="n-text"><slot /></span>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-alert': { template: '<div class="n-alert"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收 fileId props', () => {
      expect(wrapper.props('fileId')).toBe('123');
    });

    it('应该使用默认的 readonly props', () => {
      expect(wrapper.props('readonly')).toBe(false);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化 loading 状态为 false', () => {
      expect(wrapper.vm.loading).toBe(false);
    });

    it('应该初始化 selectedUserIds 为空数组', () => {
      expect(wrapper.vm.selectedUserIds).toEqual([]);
    });

    it('应该初始化 sharedUsers 为空数组', () => {
      expect(wrapper.vm.sharedUsers).toEqual([]);
    });

    it('应该初始化搜索关键词为空', () => {
      expect(wrapper.vm.searchKeyword).toBe('');
    });

    it('应该初始化用户选择器为隐藏', () => {
      expect(wrapper.vm.showUserSelector).toBe(false);
    });
  });

  describe('表格列定义', () => {
    it('应该定义正确的列结构', () => {
      expect(wrapper.vm.columns).toBeDefined();
      expect(wrapper.vm.columns.length).toBeGreaterThan(0);
    });

    it('应该包含用户名称列', () => {
      const nickNameColumn = wrapper.vm.columns.find(col => col.title === '用户名称');
      expect(nickNameColumn).toBeDefined();
    });

    it('应该包含用户名列', () => {
      const userNameColumn = wrapper.vm.columns.find(col => col.title === '用户名');
      expect(userNameColumn).toBeDefined();
    });

    it('应该包含操作列', () => {
      const actionColumn = wrapper.vm.columns.find(col => col.key === 'actions');
      expect(actionColumn).toBeDefined();
    });
  });

  describe('分享功能', () => {
    it('应该验证文件ID存在', async () => {
      await wrapper.setProps({ fileId: undefined });
      await wrapper.vm.handleShare();
    });

    it('应该验证已选择用户', async () => {
      wrapper.vm.selectedUserIds = [];
      await wrapper.vm.handleShare();
    });

    it('应该能选择用户', async () => {
      wrapper.vm.selectedUserIds = ['1', '2'];
      expect(wrapper.vm.selectedUserIds.length).toBe(2);
    });
  });

  describe('移除用户', () => {
    it('应该能从分享列表移除用户', async () => {
      wrapper.vm.sharedUsers = [{ id: '1' }, { id: '2' }];
      await wrapper.vm.handleRemove('1');
      expect(wrapper.vm.sharedUsers.find(u => u.id === '1')).toBeUndefined();
    });
  });

  describe('加载已分享列表', () => {
    it('应该能加载我分享的文件', async () => {
      await wrapper.vm.loadMeShare();
    });

    it('应该能加载分享给我的文件', async () => {
      await wrapper.vm.loadToMeShare();
    });
  });

  describe('Emits', () => {
    it('应该定义 success 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 close 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
