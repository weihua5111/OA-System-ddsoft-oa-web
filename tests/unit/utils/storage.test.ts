/**
 * Storage 存储工具测试
 * 测试 src/utils/storage.ts 中所有导出
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localStg, localforage, sessionStg } from '@/utils/storage';

const mockLocalStorage = new Map<string, string>();
const mockSessionStorage = new Map<string, string>();
const mockLocalforageDB = new Map<string, unknown>();

vi.stubGlobal('localStorage', {
  getItem: (key: string) => mockLocalStorage.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => mockLocalStorage.set(key, value)),
  removeItem: vi.fn((key: string) => mockLocalStorage.delete(key)),
  clear: vi.fn(() => mockLocalStorage.clear()),
  get length() {
    return mockLocalStorage.size;
  },
  key: (i: number) => Array.from(mockLocalStorage.keys())[i] ?? null
});

vi.stubGlobal('sessionStorage', {
  getItem: (key: string) => mockSessionStorage.get(key) ?? null,
  setItem: vi.fn((key: string, value: string) => mockSessionStorage.set(key, value)),
  removeItem: vi.fn((key: string) => mockSessionStorage.delete(key)),
  clear: vi.fn(() => mockSessionStorage.clear()),
  get length() {
    return mockSessionStorage.size;
  },
  key: (i: number) => Array.from(mockSessionStorage.keys())[i] ?? null
});

vi.stubGlobal('import.meta', {
  env: {
    VITE_STORAGE_PREFIX: 'app_'
  }
});

// Mock localforage
vi.mock('localforage', () => ({
  default: {
    config: vi.fn(),
    getItem: vi.fn(async (key: string) => mockLocalforageDB.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: unknown) => {
      mockLocalforageDB.set(key, value);
      return value;
    }),
    removeItem: vi.fn(async (key: string) => mockLocalforageDB.delete(key)),
    clear: vi.fn(async () => mockLocalforageDB.clear()),
    LOCALSTORAGE: 'localStorageWrapper',
    INDEXEDDB: 'asyncStorage',
    WEBSQL: 'webSqlStorage'
  }
}));

describe('工具: storage 存储', () => {
  beforeEach(() => {
    mockLocalStorage.clear();
    mockSessionStorage.clear();
    mockLocalforageDB.clear();
    vi.clearAllMocks();
  });

  describe('localStg - localStorage', () => {
    describe('get', () => {
      it('应该返回已存储的值', () => {
        localStorage.setItem('app_token', '"jwt-abc123"');
        expect(localStg.get('token')).toBe('jwt-abc123');
      });

      it('应该返回 null 对于不存在的键', () => {
        expect(localStg.get('nonexistent')).toBeNull();
      });

      it('应该解析 JSON 对象值', () => {
        const user = { name: 'test', id: 1 };
        localStorage.setItem('app_user', JSON.stringify(user));
        expect(localStg.get('user')).toEqual(user);
      });

      it('应该返回 null 当值为 null 字符串（JSON.parse 返回 null）', () => {
        localStorage.setItem('app_nullval', 'null');
        expect(localStg.get('nullval')).toBeNull();
      });

      it('应该删除无效 JSON 值并返回 null', () => {
        localStorage.setItem('app_invalid', 'not-json');
        expect(localStg.get('invalid')).toBeNull();
        expect(localStorage.removeItem).toHaveBeenCalledWith('app_invalid');
      });

      it('应该处理布尔值 false', () => {
        localStorage.setItem('app_flag', 'false');
        expect(localStg.get('flag')).toBe(false);
      });

      it('应该处理数字 0', () => {
        localStorage.setItem('app_zero', '0');
        expect(localStg.get('zero')).toBe(0);
      });

      it('应该处理空对象 {}', () => {
        localStorage.setItem('app_emptyobj', '{}');
        expect(localStg.get('emptyobj')).toEqual({});
      });

      it('应该处理空数组 []', () => {
        localStorage.setItem('app_emptyarr', '[]');
        expect(localStg.get('emptyarr')).toEqual([]);
      });

      it('应该处理 Unicode 字符', () => {
        const unicode = '你好世界 🌍 مرحبا';
        localStorage.setItem('app_unicode', JSON.stringify(unicode));
        expect(localStg.get('unicode')).toBe(unicode);
      });

      it('应该处理特殊字符', () => {
        const special = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        localStorage.setItem('app_special', JSON.stringify(special));
        expect(localStg.get('special')).toBe(special);
      });

      it('应该处理超长字符串', () => {
        const long = 'a'.repeat(100000);
        localStorage.setItem('app_long', JSON.stringify(long));
        expect(localStg.get('long')).toBe(long);
      });
    });

    describe('set', () => {
      it('应该存储字符串值', () => {
        localStg.set('key', 'value');
        expect(localStorage.setItem).toHaveBeenCalledWith('app_key', '"value"');
      });

      it('应该覆盖已存在的值', () => {
        localStg.set('key', 'old');
        localStg.set('key', 'new');
        expect(localStg.get('key')).toBe('new');
      });

      it('应该存储对象值', () => {
        const obj = { name: 'test', age: 25 };
        localStg.set('obj', obj);
        expect(localStg.get('obj')).toEqual(obj);
      });

      it('应该存储数组值', () => {
        const arr = [1, 2, 3];
        localStg.set('arr', arr);
        expect(localStg.get('arr')).toEqual(arr);
      });

      it('应该存储布尔值 false', () => {
        localStg.set('flag', false);
        expect(localStg.get('flag')).toBe(false);
      });

      it('应该存储数字 0', () => {
        localStg.set('count', 0);
        expect(localStg.get('count')).toBe(0);
      });
    });

    describe('remove', () => {
      it('应该删除已存在的键', () => {
        localStg.set('todel', 'value');
        expect(localStg.has('todel')).toBe(true);
        localStg.remove('todel');
        expect(localStg.has('todel')).toBe(false);
      });

      it('删除不存在的键不应报错', () => {
        expect(() => localStg.remove('nonexistent')).not.toThrow();
      });

      it('删除后不影响其他键', () => {
        localStg.set('keep1', 'v1');
        localStg.set('remove', 'v2');
        localStg.set('keep2', 'v3');
        localStg.remove('remove');
        expect(localStg.get('keep1')).toBe('v1');
        expect(localStg.get('keep2')).toBe('v3');
        expect(localStg.has('remove')).toBe(false);
      });
    });

    describe('clear', () => {
      it('应该清除所有存储', () => {
        localStg.set('k1', 'v1');
        localStg.set('k2', 'v2');
        localStg.set('k3', 'v3');
        localStg.clear();
        expect(localStg.has('k1')).toBe(false);
        expect(localStg.has('k2')).toBe(false);
        expect(localStg.has('k3')).toBe(false);
        expect(localStorage.clear).toHaveBeenCalled();
      });

      it('清除空存储不应报错', () => {
        expect(() => localStg.clear()).not.toThrow();
      });
    });

    describe('has', () => {
      it('应该返回 true 对于已存在的键', () => {
        localStg.set('exists', 'val');
        expect(localStg.has('exists')).toBe(true);
      });

      it('应该返回 false 对于不存在的键', () => {
        expect(localStg.has('notexists')).toBe(false);
      });

      it('删除后应返回 false', () => {
        localStg.set('todel', 'v');
        localStg.remove('todel');
        expect(localStg.has('todel')).toBe(false);
      });

      it('清除后应返回 false', () => {
        localStg.set('k1', 'v1');
        localStg.set('k2', 'v2');
        localStg.clear();
        expect(localStg.has('k1')).toBe(false);
        expect(localStg.has('k2')).toBe(false);
      });
    });
  });

  describe('sessionStg - sessionStorage', () => {
    it('get 应该返回已存储的值', () => {
      sessionStorage.setItem('app_token', '"session-token"');
      expect(sessionStg.get('token')).toBe('session-token');
    });

    it('get 应该返回 null 对于不存在的键', () => {
      expect(sessionStg.get('nonexistent')).toBeNull();
    });

    it('set 应该存储字符串值', () => {
      sessionStg.set('key', 'value');
      expect(sessionStorage.setItem).toHaveBeenCalledWith('app_key', '"value"');
    });

    it('remove 应该删除已存在的键', () => {
      sessionStg.set('todel', 'v');
      sessionStg.remove('todel');
      expect(sessionStg.has('todel')).toBe(false);
    });

    it('clear 应该清除所有存储', () => {
      sessionStg.set('k1', 'v1');
      sessionStg.set('k2', 'v2');
      sessionStg.clear();
      expect(sessionStg.has('k1')).toBe(false);
      expect(sessionStg.has('k2')).toBe(false);
    });

    it('has 应该正确判断键存在性', () => {
      sessionStg.set('check', 'val');
      expect(sessionStg.has('check')).toBe(true);
      expect(sessionStg.has('notcheck')).toBe(false);
    });
  });

  describe('localforage - IndexedDB wrapper', () => {
    describe('getItem', () => {
      it('应该返回已存储的值', async () => {
        mockLocalforageDB.set('local_user', { name: 'test' });
        const result = await localforage.getItem<{ name: string }>('user');
        expect(result).toEqual({ name: 'test' });
      });

      it('应该返回 null 对于不存在的键', async () => {
        const result = await localforage.getItem('notexist');
        expect(result).toBeNull();
      });
    });

    describe('setItem', () => {
      it('应该存储字符串值', async () => {
        await localforage.setItem('key', 'value');
        expect(mockLocalforageDB.get('local_key')).toBe('value');
      });

      it('应该存储对象值', async () => {
        const obj = { name: 'test', age: 25 };
        await localforage.setItem('obj', obj);
        expect(mockLocalforageDB.get('local_obj')).toEqual(obj);
      });

      it('应该覆盖已存在的值', async () => {
        await localforage.setItem('key', 'old');
        await localforage.setItem('key', 'new');
        expect(mockLocalforageDB.get('local_key')).toBe('new');
      });

      it('应该返回存储的值', async () => {
        const val = 'testval';
        const result = await localforage.setItem('key', val);
        expect(result).toBe(val);
      });
    });

    describe('removeItem', () => {
      it('应该删除已存在的键', async () => {
        mockLocalforageDB.set('local_todel', 'value');
        await localforage.removeItem('todel');
        expect(mockLocalforageDB.has('local_todel')).toBe(false);
      });
    });

    describe('clear', () => {
      it('应该清除所有带前缀的键', async () => {
        mockLocalforageDB.set('local_k1', 'v1');
        mockLocalforageDB.set('local_k2', 'v2');
        await localforage.clear();
        expect(mockLocalforageDB.has('local_k1')).toBe(false);
        expect(mockLocalforageDB.has('local_k2')).toBe(false);
      });
    });
  });

  describe('前缀隔离', () => {
    it('local 和 session 应相互独立', () => {
      localStg.set('localonly', 'lv');
      sessionStg.set('sessiononly', 'sv');
      expect(localStg.get('localonly')).toBe('lv');
      expect(sessionStg.get('sessiononly')).toBe('sv');
      expect(localStg.get('sessiononly')).toBeNull();
      expect(sessionStg.get('localonly')).toBeNull();
    });

    it('clear 应只清除对应类型的存储', () => {
      localStg.set('local', 'lv');
      sessionStg.set('session', 'sv');
      localStg.clear();
      expect(localStg.has('local')).toBe(false);
      expect(sessionStg.has('session')).toBe(true);
    });
  });
});
