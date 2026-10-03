/**
 * useNaiveTable / useNaivePaginatedTable / useTableOperate / useNaiveTreeTable Hooks 单元测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultTransform, isTableColumnHasKey, useTableOperate } from '@/hooks/common/table';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/store/modules/app', () => ({
  useAppStore: () => ({
    locale: ref('zh-CN'),
    isMobile: ref(false)
  })
}));

describe('useTableOperate Hook 测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('基本返回值', () => {
    it('返回 drawerVisible', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { drawerVisible } = wrapper.vm.result;
      expect(drawerVisible).toBeDefined();
      expect(drawerVisible.value).toBe(false);
      wrapper.unmount();
    });

    it('返回 openDrawer / closeDrawer', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { openDrawer, closeDrawer } = wrapper.vm.result;
      expect(typeof openDrawer).toBe('function');
      expect(typeof closeDrawer).toBe('function');
      wrapper.unmount();
    });

    it('返回 operateType', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { operateType } = wrapper.vm.result;
      expect(operateType.value).toBe('add');
      wrapper.unmount();
    });

    it('返回 handleAdd 方法', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleAdd } = wrapper.vm.result;
      expect(typeof handleAdd).toBe('function');
      wrapper.unmount();
    });

    it('返回 handleEdit 方法', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleEdit } = wrapper.vm.result;
      expect(typeof handleEdit).toBe('function');
      wrapper.unmount();
    });

    it('返回 editingData', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { editingData } = wrapper.vm.result;
      expect(editingData).toBeDefined();
      expect(editingData.value).toBeNull();
      wrapper.unmount();
    });

    it('返回 checkedRowKeys', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { checkedRowKeys } = wrapper.vm.result;
      expect(checkedRowKeys).toBeDefined();
      expect(Array.isArray(checkedRowKeys.value)).toBe(true);
      wrapper.unmount();
    });

    it('返回 onBatchDeleted 和 onDeleted', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { onBatchDeleted, onDeleted } = wrapper.vm.result;
      expect(typeof onBatchDeleted).toBe('function');
      expect(typeof onDeleted).toBe('function');
      wrapper.unmount();
    });
  });

  describe('handleAdd 操作', () => {
    it('设置 operateType 为 add', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleAdd, operateType } = wrapper.vm.result;
      handleAdd();
      expect(operateType.value).toBe('add');
      wrapper.unmount();
    });

    it('打开抽屉', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleAdd, drawerVisible } = wrapper.vm.result;
      expect(drawerVisible.value).toBe(false);
      handleAdd();
      expect(drawerVisible.value).toBe(true);
      wrapper.unmount();
    });
  });

  describe('handleEdit 操作', () => {
    it('设置 operateType 为 edit', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleEdit, operateType } = wrapper.vm.result;
      handleEdit(1);
      expect(operateType.value).toBe('edit');
      wrapper.unmount();
    });

    it('设置 editingData', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleEdit, editingData } = wrapper.vm.result;
      handleEdit(1);
      expect(editingData.value).not.toBeNull();
      expect(editingData.value.name).toBe('test');
      wrapper.unmount();
    });

    it('打开抽屉', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleEdit, drawerVisible } = wrapper.vm.result;
      handleEdit(1);
      expect(drawerVisible.value).toBe(true);
      wrapper.unmount();
    });

    it('编辑不存在的数据时 editingData 为 null', () => {
      let wrapper: VueWrapper<any>;
      wrapper = mount({
        setup() {
          const data = ref([{ id: 1, name: 'test' }]);
          const result = useTableOperate(data, 'id', vi.fn());
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { handleEdit, editingData } = wrapper.vm.result;
      handleEdit(999);
      expect(editingData.value).toBeNull();
      wrapper.unmount();
    });
  });
});

describe('defaultTransform 函数测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('正确转换分页响应数据', () => {
    const result = defaultTransform({
      data: { rows: [{ id: 1 }, { id: 2 }], pageNum: 1, total: 10 },
      error: null
    });
    expect(result).toEqual({ data: [{ id: 1 }, { id: 2 }], pageNum: 1, total: 10 });
  });

  it('处理错误响应', () => {
    const result = defaultTransform({
      data: null,
      error: 'some error'
    });
    expect(result).toEqual({ data: [], pageNum: 1, total: 0 });
  });

  it('处理 null rows', () => {
    const result = defaultTransform({
      data: { rows: null as any, pageNum: 1, total: 0 },
      error: null
    });
    expect(result.data).toEqual([]);
  });
});

describe('isTableColumnHasKey 函数测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('返回 true 当 column 有 key 属性', () => {
    const result = isTableColumnHasKey({ key: 'test', title: 'Test' });
    expect(result).toBe(true);
  });

  it('返回 false 当 column 无 key 属性', () => {
    const result = isTableColumnHasKey({ title: 'Test' });
    expect(result).toBe(false);
  });
});
