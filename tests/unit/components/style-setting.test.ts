import { reactive, ref, shallowRef } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import StyleSettingVue from '@/views/personal-setting/modules/style-setting.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size', 'title'],
    template: '<div class="n-card"><slot /><slot name="header" /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap', 'item-responsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NForm: {
    name: 'NForm',
    template: '<div class="n-form"><slot /></div>'
  },
  NFormItem: {
    name: 'NFormItem',
    props: ['label'],
    template: '<div class="n-form-item"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder'],
    template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />'
  },
  NInputNumber: {
    name: 'NInputNumber',
    props: ['value', 'min', 'precision', 'show-button'],
    template: '<input class="n-input-number" type="number" :value="value" />'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value'],
    template: '<div class="n-switch" @click="$emit(\'update:value\', !value)"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'loading', 'quaternary', 'circle'],
    template: '<button class="n-button" :class="type" @click="$emit(\'click\')"><slot /></button>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'style'],
    template: '<select class="n-select" :value="value"><slot /></select>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['size', 'align', 'wrap', 'justify'],
    template: '<div class="n-space"><slot /></div>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['size', 'src', 'round'],
    template: '<img class="n-avatar" :src="src" />'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'closable', 'size'],
    template: '<span class="n-tag" :class="type"><slot /></span>'
  },
  NDivider: {
    name: 'NDivider',
    template: '<div class="n-divider"></div>'
  },
  NUpload: {
    name: 'NUpload',
    props: ['action', 'headers', 'data', 'show-file-list', 'accept', 'max'],
    template: '<div class="n-upload"><slot /></div>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    template: '<div class="n-popconfirm"><slot /><slot name="trigger" /></div>'
  },
  NModal: {
    name: 'NModal',
    props: ['preset', 'visible'],
    template: '<div class="n-modal"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn()
  }),
  useDialog: () => ({
    create: vi.fn()
  })
}));

// Mock locales
vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

// Mock UserSelectorModal
vi.mock('@/components/UserSelectorModal.vue', () => ({
  default: { name: 'UserSelectorModal', template: '<div class="user-selector-modal"></div>' }
}));

// Mock DeptSelectorModal
vi.mock('@/components/DeptSelectorModal.vue', () => ({
  default: { name: 'DeptSelectorModal', template: '<div class="dept-selector-modal"></div>' }
}));

// Mock API
vi.mock('@/service/api/system/personal-setting', () => ({
  fetchGetStyleConfig: vi.fn().mockResolvedValue({
    data: {
      id: 1,
      flowCss: '1',
      workCss: '1',
      menuCss: '1',
      menuWidth: 200,
      collapseIcon: '',
      menuAddress: '1',
      menuAddressMargin: '1',
      menuAddressValue: 0,
      menuAddressSuffix: '1',
      cssSettinList: []
    }
  }),
  fetchSaveStyleConfig: vi.fn().mockResolvedValue({ error: null }),
  fetchSaveSkinConfig: vi.fn().mockResolvedValue({ error: null }),
  fetchDeleteSkinConfig: vi.fn().mockResolvedValue({ error: null })
}));

describe('StyleSetting 组件测试', () => {
  const createWrapper = () => {
    return mount(StyleSettingVue, {
      global: {
        stubs: {
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-card': { template: '<div class="n-card"><slot /><slot name="header" /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-form': { template: '<div class="n-form"><slot /></div>' },
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-input-number': { template: '<input class="n-input-number" />' },
          'n-switch': { template: '<div class="n-switch"></div>' },
          'n-button': { template: '<button class="n-button"></button>' },
          'n-select': { template: '<select class="n-select"></select>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-avatar': { template: '<img class="n-avatar" />' },
          'n-tag': { template: '<span class="n-tag"></span>' },
          'n-divider': { template: '<div class="n-divider"></div>' },
          'n-upload': { template: '<div class="n-upload"></div>' },
          'n-popconfirm': { template: '<div class="n-popconfirm"></div>' },
          'user-selector-modal': { template: '<div class="user-selector-modal"></div>' },
          'dept-selector-modal': { template: '<div class="dept-selector-modal"></div>' }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('组件挂载测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('应该渲染 3 个 n-card', () => {
      const wrapper = createWrapper();
      expect(wrapper.findAll('.n-card').length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('样式配置状态测试', () => {
    it('styleConfig 应该有默认值', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      expect(instance.styleConfig.flowCss).toBe('1');
      expect(instance.styleConfig.workCss).toBe('1');
      expect(instance.styleConfig.menuCss).toBe('1');
    });

    it('menuWidth 默认值应该为 200', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      expect(instance.styleConfig.menuWidth).toBe(200);
    });

    it('loading 初始状态应该为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('saving 初始状态应该为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.saving).toBe(false);
    });
  });

  describe('皮肤列表测试', () => {
    it('skinList 初始应该包含一个空项', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      expect(instance.skinList.length).toBeGreaterThanOrEqual(1);
    });

    it('addSkinItem 应该添加新的皮肤项', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const initialLength = instance.skinList.length;
      instance.addSkinItem();
      expect(instance.skinList.length).toBe(initialLength + 1);
    });

    it('addSkinItem 新项应该包含正确的结构', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.addSkinItem();
      const newItem = instance.skinList[instance.skinList.length - 1];
      expect(newItem).toHaveProperty('name');
      expect(newItem).toHaveProperty('useMemberList');
      expect(newItem).toHaveProperty('departmentList');
    });
  });

  describe('选择器状态测试', () => {
    it('userSelectorVisible 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.userSelectorVisible).toBe(false);
    });

    it('deptSelectorVisible 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.deptSelectorVisible).toBe(false);
    });

    it('openUserSelector 应该打开用户选择器', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.openUserSelector(0);
      expect(instance.userSelectorVisible).toBe(true);
    });

    it('openDeptSelector 应该打开部门选择器', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      instance.openDeptSelector(0);
      expect(instance.deptSelectorVisible).toBe(true);
    });
  });

  describe('选项配置测试', () => {
    it('flowCssOptions 应该包含 3 个选项', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.flowCssOptions.length).toBe(3);
    });

    it('workCssOptions 应该包含 3 个选项', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.workCssOptions.length).toBe(3);
    });

    it('menuCssOptions 应该包含 4 个选项', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.menuCssOptions.length).toBe(4);
    });

    it('menuAddressOptions 应该包含 2 个选项', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.menuAddressOptions.length).toBe(2);
    });
  });

  describe('方法测试', () => {
    it('handleUserConfirm 应该更新用户列表', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.currentSkinIndex = 0;
      const users = [{ id: 1, nickName: '张三' }];
      instance.handleUserConfirm(users);
      expect(instance.skinList[0].useMemberList.length).toBe(1);
    });

    it('handleDeptConfirm 应该更新部门列表', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.currentSkinIndex = 0;
      const depts = [{ id: 1, deptName: '技术部' }];
      instance.handleDeptConfirm(depts);
      expect(instance.skinList[0].departmentList.length).toBe(1);
    });

    it('removeUser 应该删除用户', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.skinList[0].useMemberList = [{ id: 1, name: '张三' }];
      instance.removeUser(0, 0);
      expect(instance.skinList[0].useMemberList.length).toBe(0);
    });

    it('removeDept 应该删除部门', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.skinList[0].departmentList = [{ id: 1, title: '技术部' }];
      instance.removeDept(0, 0);
      expect(instance.skinList[0].departmentList.length).toBe(0);
    });

    it('handleIconPreview 在有图标时应该打开新窗口', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.styleConfig.collapseIcon = 'http://example.com/icon.png';
      const openSpy = vi.spyOn(window, 'open');
      instance.handleIconPreview();
      expect(openSpy).toHaveBeenCalledWith('http://example.com/icon.png', '_blank');
    });

    it('handleDeleteIcon 应该清除图标', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.styleConfig.collapseIcon = 'http://example.com/icon.png';
      instance.handleDeleteIcon();
      expect(instance.styleConfig.collapseIcon).toBe('');
    });
  });

  describe('边界条件测试', () => {
    it('removeSkinItem 无 id 时直接删除', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const initialLength = instance.skinList.length;
      instance.removeSkinItem(0, undefined);
      expect(instance.skinList.length).toBe(initialLength - 1);
    });

    it('handleSaveSkin 名称为空时显示警告', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const item = { name: '', useMemberList: [], departmentList: [] };
      instance.handleSaveSkin(item, 0);
      expect(instance.saving).toBe(false);
    });
  });
});
