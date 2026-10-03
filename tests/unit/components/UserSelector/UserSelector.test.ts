/**
 * UserSelector 用户选择器组件 单元测试
 * @description 支持单选/多选模式的用户选择弹窗组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UserSelector from '@/views/_business/workflow/workflow/components/UserSelector.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

const stubComponents = {
  'n-modal': {
    template: '<div class="n-modal" v-if="show"><slot /></div>',
    props: ['show', 'preset', 'title', 'class'],
    emits: ['update:show']
  },
  'n-card': {
    template: '<div class="n-card"><slot /></div>'
  },
  'n-input': {
    template: '<input class="n-input" :value="value" @input="$emit(\'update:value\', $event.target.value)" />',
    props: ['value', 'placeholder', 'clearable']
  },
  'n-tree': {
    template: '<div class="n-tree"><slot /></div>',
    props: ['blockLine', 'selectable', 'data', 'onUpdate:selectedKeys']
  },
  'n-button': {
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>',
    props: ['text', 'type', 'size']
  },
  'n-space': {
    template: '<div class="n-space"><slot /></div>',
    props: ['justify']
  },
  'n-spin': {
    template: '<div class="n-spin"><slot /></div>',
    props: ['show']
  },
  'n-empty': {
    template: '<div class="n-empty"></div>'
  },
  'n-tabs': {
    template: '<div class="n-tabs"><slot /></div>'
  },
  'n-tab-pane': {
    template: '<div class="n-tab-pane"><slot /></div>',
    props: ['title']
  }
};

const mockTreeData = [
  {
    key: 'dept-1',
    label: '技术部',
    children: [
      { key: 'user-1', label: '张三', loginName: 'zhangsan', deptName: '技术部' },
      { key: 'user-2', label: '李四', loginName: 'lisi', deptName: '技术部' }
    ]
  },
  {
    key: 'dept-2',
    label: '产品部',
    children: [{ key: 'user-3', label: '王五', loginName: 'wangwu', deptName: '产品部' }]
  }
];

describe('UserSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UserSelector as any, {
      props: {
        visible: false,
        multiple: false,
        limit: 0,
        defaultValues: [],
        treeData: [],
        ...props
      },
      global: {
        stubs: stubComponents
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

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect((wrapper.vm as any).$options.name).toBe('UserSelector');
    });
  });

  describe('Props 默认值验证', () => {
    it('visible 默认值为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });

    it('multiple 默认值为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('multiple')).toBe(false);
    });

    it('limit 默认值为 0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('limit')).toBe(0);
    });

    it('defaultValues 默认值为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('defaultValues')).toEqual([]);
    });

    it('treeData 默认值为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('treeData')).toEqual([]);
    });
  });

  describe('Props 自定义值验证', () => {
    it('接受 visible: true', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('接受 multiple: true', () => {
      wrapper = createWrapper({ multiple: true });
      expect(wrapper.props('multiple')).toBe(true);
    });

    it('接受自定义 limit', () => {
      wrapper = createWrapper({ limit: 5 });
      expect(wrapper.props('limit')).toBe(5);
    });

    it('接受自定义 defaultValues', () => {
      wrapper = createWrapper({ defaultValues: ['user-1', 'user-2'] });
      expect(wrapper.props('defaultValues')).toEqual(['user-1', 'user-2']);
    });

    it('接受自定义 treeData', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      expect(wrapper.props('treeData')).toEqual(mockTreeData);
    });
  });

  describe('内部状态验证', () => {
    it('loading 初始为 false', () => {
      wrapper = createWrapper();
      expect((wrapper.vm as any).loading).toBe(false);
    });

    it('searchKeyword 初始为空字符串', () => {
      wrapper = createWrapper();
      expect((wrapper.vm as any).searchKeyword).toBe('');
    });

    it('selectedKeys 初始为空数组', () => {
      wrapper = createWrapper();
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
    });

    it('selectedUsers 初始为空数组', () => {
      wrapper = createWrapper();
      expect((wrapper.vm as any).selectedUsers).toEqual([]);
    });

    it('defaultValues 变化时同步 selectedKeys', async () => {
      wrapper = createWrapper({ defaultValues: ['user-1'] });
      expect((wrapper.vm as any).selectedKeys).toEqual(['user-1']);
    });

    it('defaultValues 为空时 selectedKeys 为空', async () => {
      wrapper = createWrapper({ defaultValues: [] });
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
      expect((wrapper.vm as any).selectedUsers).toEqual([]);
    });
  });

  describe('计算属性测试', () => {
    it('filteredTreeData 无搜索关键词时返回原始数据', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      expect((wrapper.vm as any).filteredTreeData).toEqual(mockTreeData);
    });

    it('filteredTreeData 按节点名称过滤', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      (wrapper.vm as any).searchKeyword = '张三';
      expect((wrapper.vm as any).filteredTreeData.length).toBeGreaterThan(0);
    });

    it('filteredTreeData 按 label 匹配', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      (wrapper.vm as any).searchKeyword = '技术';
      const filtered = (wrapper.vm as any).filteredTreeData;
      expect(filtered.length).toBeGreaterThan(0);
    });

    it('filteredTreeData 关键词为空时返回全部', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      (wrapper.vm as any).searchKeyword = '';
      expect((wrapper.vm as any).filteredTreeData).toEqual(mockTreeData);
    });

    it('filteredTreeData 递归过滤子节点', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      (wrapper.vm as any).searchKeyword = 'zhangsan';
      const filtered = (wrapper.vm as any).filteredTreeData;
      expect(filtered.length).toBeGreaterThan(0);
    });

    it('filteredTreeData 不区分大小写', () => {
      wrapper = createWrapper({ treeData: mockTreeData });
      (wrapper.vm as any).searchKeyword = 'ZHANGSAN';
      const filtered = (wrapper.vm as any).filteredTreeData;
      expect(filtered.length).toBeGreaterThan(0);
    });
  });

  describe('方法测试', () => {
    it('handleNodeClick 单选模式选中用户节点', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: false });
      const option = { key: 'user-1', label: '张三', loginName: 'zhangsan', deptName: '技术部' };
      (wrapper.vm as any).handleNodeClick(option);
      expect((wrapper.vm as any).selectedKeys).toContain('user-1');
    });

    it('handleNodeClick 单选模式覆盖之前的选中', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: false });
      (wrapper.vm as any).handleNodeClick({ key: 'user-1', label: '张三' });
      (wrapper.vm as any).handleNodeClick({ key: 'user-2', label: '李四' });
      expect((wrapper.vm as any).selectedKeys).toEqual(['user-2']);
      expect((wrapper.vm as any).selectedUsers.length).toBe(1);
    });

    it('handleNodeClick 多选模式添加选中', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: true });
      const option = { key: 'user-1', label: '张三', loginName: 'zhangsan', deptName: '技术部' };
      (wrapper.vm as any).handleNodeClick(option);
      expect((wrapper.vm as any).selectedKeys).toContain('user-1');
    });

    it('handleNodeClick 多选模式再次点击取消选中', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: true });
      const option = { key: 'user-1', label: '张三', loginName: 'zhangsan' };
      (wrapper.vm as any).handleNodeClick(option);
      expect((wrapper.vm as any).selectedKeys).toContain('user-1');
      (wrapper.vm as any).handleNodeClick(option);
      expect((wrapper.vm as any).selectedKeys).not.toContain('user-1');
    });

    it('handleNodeClick 多选模式 limit 为 0 时不限制', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: true, limit: 0 });
      (wrapper.vm as any).handleNodeClick({ key: 'user-1', label: '张三', loginName: 'zhangsan' });
      (wrapper.vm as any).handleNodeClick({ key: 'user-2', label: '李四', loginName: 'lisi' });
      (wrapper.vm as any).handleNodeClick({ key: 'user-3', label: '王五', loginName: 'wangwu' });
      expect((wrapper.vm as any).selectedKeys.length).toBe(3);
    });

    it('handleNodeClick 部门节点（带 children）不触发选中', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: false });
      const option = { key: 'dept-1', label: '技术部', children: [{ key: 'user-1', label: '张三' }] };
      (wrapper.vm as any).handleNodeClick(option);
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).handleConfirm).toBe('function');
    });

    it('handleConfirm 触发 confirm 事件', () => {
      wrapper = createWrapper({ multiple: false });
      wrapper.vm.$emit = vi.fn();
      (wrapper.vm as any).handleConfirm();
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('confirm', expect.any(Object));
    });

    it('handleConfirm 触发 update:visible 事件', () => {
      wrapper = createWrapper({ visible: true, multiple: false });
      wrapper.vm.$emit = vi.fn();
      (wrapper.vm as any).handleConfirm();
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('update:visible', false);
    });

    it('handleConfirm 单选模式无选中时返回 null', () => {
      wrapper = createWrapper({ multiple: false });
      wrapper.vm.$emit = vi.fn();
      (wrapper.vm as any).handleConfirm();
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('confirm', null);
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).handleCancel).toBe('function');
    });

    it('handleCancel 清空选中状态', () => {
      wrapper = createWrapper({ multiple: true });
      (wrapper.vm as any).selectedKeys = ['user-1', 'user-2'];
      (wrapper.vm as any).selectedUsers = [{ key: 'user-1' }, { key: 'user-2' }];
      (wrapper.vm as any).handleCancel();
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
      expect((wrapper.vm as any).selectedUsers).toEqual([]);
    });

    it('handleCancel 触发 cancel 和 update:visible', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.$emit = vi.fn();
      (wrapper.vm as any).handleCancel();
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('cancel');
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('update:visible', false);
    });

    it('handleClear 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).handleClear).toBe('function');
    });

    it('handleClear 清空选中', () => {
      wrapper = createWrapper();
      (wrapper.vm as any).selectedKeys = ['user-1'];
      (wrapper.vm as any).selectedUsers = [{ key: 'user-1' }];
      (wrapper.vm as any).handleClear();
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
      expect((wrapper.vm as any).selectedUsers).toEqual([]);
    });

    it('handleRemove 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).handleRemove).toBe('function');
    });

    it('handleRemove 移除指定 key 的选中项', () => {
      wrapper = createWrapper();
      (wrapper.vm as any).selectedKeys = ['user-1', 'user-2'];
      (wrapper.vm as any).selectedUsers = [{ key: 'user-1' }, { key: 'user-2' }];
      (wrapper.vm as any).handleRemove('user-1');
      expect((wrapper.vm as any).selectedKeys).not.toContain('user-1');
      expect((wrapper.vm as any).selectedUsers.find((u: any) => u.key === 'user-1')).toBeUndefined();
    });

    it('handleRemove 不存在的 key 不报错', () => {
      wrapper = createWrapper();
      expect(() => (wrapper.vm as any).handleRemove('non-existent')).not.toThrow();
    });

    it('show 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).show).toBe('function');
    });

    it('show 触发 update:visible: true', () => {
      wrapper = createWrapper({ visible: false });
      wrapper.vm.$emit = vi.fn();
      (wrapper.vm as any).show();
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('update:visible', true);
    });

    it('hide 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).hide).toBe('function');
    });

    it('hide 触发 update:visible: false', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.$emit = vi.fn();
      (wrapper.vm as any).hide();
      expect(wrapper.vm.$emit).toHaveBeenCalledWith('update:visible', false);
    });

    it('reset 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).reset).toBe('function');
    });

    it('reset 清空所有状态', () => {
      wrapper = createWrapper();
      (wrapper.vm as any).selectedKeys = ['user-1'];
      (wrapper.vm as any).selectedUsers = [{ key: 'user-1' }];
      (wrapper.vm as any).searchKeyword = 'test';
      (wrapper.vm as any).reset();
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
      expect((wrapper.vm as any).selectedUsers).toEqual([]);
      expect((wrapper.vm as any).searchKeyword).toBe('');
    });
  });

  describe('暴露方法测试 (defineExpose)', () => {
    it('暴露 show 方法', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).show).toBe('function');
    });

    it('暴露 hide 方法', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).hide).toBe('function');
    });

    it('暴露 reset 方法', () => {
      wrapper = createWrapper();
      expect(typeof (wrapper.vm as any).reset).toBe('function');
    });
  });

  describe('watch 行为验证', () => {
    it('visible 变为 false 时重置 searchKeyword', async () => {
      wrapper = createWrapper({ visible: true, treeData: mockTreeData });
      (wrapper.vm as any).searchKeyword = 'test';
      await wrapper.setProps({ visible: false });
      expect((wrapper.vm as any).searchKeyword).toBe('');
    });

    it('defaultValues 变化时同步更新 selectedKeys', async () => {
      wrapper = createWrapper({ defaultValues: [] });
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
      await wrapper.setProps({ defaultValues: ['user-1', 'user-2'] });
      expect((wrapper.vm as any).selectedKeys).toEqual(['user-1', 'user-2']);
    });
  });

  describe('边界场景', () => {
    it('treeData 为空时 filteredTreeData 也为空', () => {
      wrapper = createWrapper({ treeData: [] });
      expect((wrapper.vm as any).filteredTreeData).toEqual([]);
    });

    it('多次调用 handleClear 不报错', () => {
      wrapper = createWrapper();
      (wrapper.vm as any).handleClear();
      (wrapper.vm as any).handleClear();
      expect((wrapper.vm as any).selectedKeys).toEqual([]);
    });

    it('组件可正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('多选模式下选中用户节点时构建完整的用户对象', () => {
      wrapper = createWrapper({ treeData: mockTreeData, multiple: true });
      const option = { key: 'user-1', label: '张三', loginName: 'zhangsan', deptName: '技术部' };
      (wrapper.vm as any).handleNodeClick(option);
      const user = (wrapper.vm as any).selectedUsers[0];
      expect(user.key).toBe('user-1');
      expect(user.userId).toBe('user-1');
      expect(user.name).toBe('张三');
      expect(user.loginName).toBe('zhangsan');
      expect(user.deptName).toBe('技术部');
    });
  });
});
