/**
 * useDownload Hook 单元测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDownload } from '@/hooks/business/download';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/constants/common', () => ({
  errorCodeRecord: {
    default: 'Operation failed',
    401: 'Unauthorized',
    403: 'Forbidden',
    500: 'Server error'
  }
}));

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: vi.fn().mockReturnValue('mock-token')
  }
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: vi.fn().mockReturnValue({ baseURL: 'http://localhost:8080' })
}));

vi.mock('@/utils/common', () => ({
  transformToURLSearchParams: vi.fn().mockReturnValue('param1=value1')
}));

vi.mock('streamsaver', () => ({
  default: {
    mitm: '/streamsaver/mitm.html',
    createWriteStream: vi.fn().mockReturnValue({
      getWriter: vi.fn().mockReturnValue({
        write: vi.fn(),
        close: vi.fn()
      })
    })
  }
}));

describe('useDownload Hook 测试', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('$loading', {
      startLoading: vi.fn(),
      endLoading: vi.fn()
    });
    vi.stubGlobal('$message', {
      success: vi.fn(),
      error: vi.fn()
    });
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基本返回值', () => {
    it('返回 oss 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { oss } = wrapper.vm.result;
      expect(typeof oss).toBe('function');
      wrapper.unmount();
    });

    it('返回 zip 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { zip } = wrapper.vm.result;
      expect(typeof zip).toBe('function');
      wrapper.unmount();
    });

    it('返回 download 方法', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { download } = wrapper.vm.result;
      expect(typeof download).toBe('function');
      wrapper.unmount();
    });
  });

  describe('download 方法', () => {
    it('接受 url, params, filename 参数', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { download } = wrapper.vm.result;
      expect(() => download('/api/test', { id: 1 }, 'test.xlsx')).not.toThrow();
      wrapper.unmount();
    });

    it('返回 Promise', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { download } = wrapper.vm.result;
      const result = download('/api/test', {}, 'test.xlsx');
      expect(result).toBeInstanceOf(Promise);
      wrapper.unmount();
    });
  });

  describe('oss 方法', () => {
    it('接受 ossId 参数', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { oss } = wrapper.vm.result;
      expect(() => oss(12345)).not.toThrow();
      wrapper.unmount();
    });

    it('返回 Promise', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { oss } = wrapper.vm.result;
      const result = oss(12345);
      expect(result).toBeInstanceOf(Promise);
      wrapper.unmount();
    });
  });

  describe('zip 方法', () => {
    it('接受 url 和 filename 参数', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { zip } = wrapper.vm.result;
      expect(() => zip('/api/download/file.zip', 'archive.zip')).not.toThrow();
      wrapper.unmount();
    });

    it('返回 Promise', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { zip } = wrapper.vm.result;
      const result = zip('/api/download/file.zip', 'archive.zip');
      expect(result).toBeInstanceOf(Promise);
      wrapper.unmount();
    });
  });

  describe('边界条件', () => {
    it('处理空参数', () => {
      wrapper = mount({
        setup() {
          const result = useDownload();
          return { result };
        },
        render() {
          return this.$slots.default?.();
        }
      });
      const { download } = wrapper.vm.result;
      expect(() => download('/api/test', {}, '')).not.toThrow();
      wrapper.unmount();
    });
  });
});
