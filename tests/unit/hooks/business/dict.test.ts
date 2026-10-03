/**
 * useDict Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDict } from '@/hooks/business/dict';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/service/api/system', () => ({
  fetchGetDictDataByType: vi.fn().mockResolvedValue({
    data: [
      { dictValue: '0', dictLabel: '男' },
      { dictValue: '1', dictLabel: '女' }
    ],
    error: null
  })
}));

describe('useDict Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 data ref', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { data } = wrapper.vm.result;
      expect(data).toBeDefined();
      wrapper.unmount();
    });

    it('返回 record ref', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { record } = wrapper.vm.result;
      expect(record).toBeDefined();
      wrapper.unmount();
    });

    it('返回 options ref', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { options } = wrapper.vm.result;
      expect(options).toBeDefined();
      wrapper.unmount();
    });

    it('返回 getData 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getData } = wrapper.vm.result;
      expect(typeof getData).toBe('function');
      wrapper.unmount();
    });

    it('返回 getRecord 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getRecord } = wrapper.vm.result;
      expect(typeof getRecord).toBe('function');
      wrapper.unmount();
    });

    it('返回 getOptions 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { getOptions } = wrapper.vm.result;
      expect(typeof getOptions).toBe('function');
      wrapper.unmount();
    });

    it('返回 transformDictData 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { transformDictData } = wrapper.vm.result;
      expect(typeof transformDictData).toBe('function');
      wrapper.unmount();
    });
  });

  describe('immediate=true 行为', () => {
    it('立即加载数据', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', true);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      expect(wrapper.vm.result).toBeDefined();
      wrapper.unmount();
    });
  });

  describe('immediate=false 行为', () => {
    it('延迟加载数据', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { data } = wrapper.vm.result;
      expect(data.value).toEqual([]);
      wrapper.unmount();
    });
  });

  describe('transformDictData 方法', () => {
    it('处理空值', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { transformDictData } = wrapper.vm.result;
      expect(transformDictData(null as any)).toBeUndefined();
      wrapper.unmount();
    });

    it('处理 undefined', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { transformDictData } = wrapper.vm.result;
      expect(transformDictData(undefined as any)).toBeUndefined();
      wrapper.unmount();
    });

    it('处理空数组', () => {
      wrapper = mount({
        setup() {
          const result = useDict('gender', false);
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { transformDictData } = wrapper.vm.result;
      expect(transformDictData([])).toBeUndefined();
      wrapper.unmount();
    });
  });
});
