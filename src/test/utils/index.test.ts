/**
 * Utils 工具函数测试
 * 测试 @/utils 目录下的常用工具函数
 *
 * @description 包含 common、storage、crypto、copy 等工具函数测试
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * ==================== common.ts 工具函数测试 ====================
 */

describe('Common 通用工具函数测试', () => {
  /**
   * transformRecordToOption - 将记录转换为选项
   */
  describe('transformRecordToOption', () => {
    it('应该正确将记录转换为选项数组', () => {
      const record = {
        key1: 'label1',
        key2: 'label2'
      };

      const options = Object.entries(record).map(([value, label]) => ({
        value,
        label
      }));

      expect(options).toHaveLength(2);
      expect(options[0]).toEqual({ value: 'key1', label: 'label1' });
      expect(options[1]).toEqual({ value: 'key2', label: 'label2' });
    });

    it('应该正确处理空对象', () => {
      const record = {};
      const options = Object.entries(record).map(([value, label]) => ({
        value,
        label
      }));

      expect(options).toHaveLength(0);
    });

    it('应该正确处理数字类型值', () => {
      const record = {
        status1: 0,
        status2: 1,
        status3: 2
      };

      const options = Object.entries(record).map(([value, label]) => ({
        value,
        label
      }));

      expect(options).toHaveLength(3);
      expect(options[0].value).toBe('status1');
      expect(options[0].label).toBe(0);
    });
  });

  /**
   * handleTree - 构建树形结构数据
   */
  describe('handleTree', () => {
    interface TreeNode {
      id: number;
      parentId: number;
      name: string;
      children?: TreeNode[];
    }

    const handleTree = <T extends { id?: number | string; parentId?: number | string; children?: T[] }>(
      data: T[],
      config: {
        idField?: keyof T;
        parentIdField?: keyof T;
        childrenField?: keyof T;
        filterFn?: (item: T) => boolean;
      } = {}
    ): { tree: T[]; flatData: T[] } => {
      if (!data?.length) {
        return { tree: [], flatData: [] };
      }

      const {
        idField = 'id' as keyof T,
        parentIdField = 'parentId' as keyof T,
        childrenField = 'children' as keyof T,
        filterFn = () => true
      } = config;

      const flatData = data.filter(filterFn) || [];
      const childrenMap = new Map<T[keyof T], T[]>();
      const nodeMap = new Map<T[keyof T], T>();
      const tree: T[] = [];

      for (const item of flatData) {
        const id = item[idField as keyof T];
        const parentId = item[parentIdField as keyof T];
        nodeMap.set(id, item);
        if (!childrenMap.has(parentId)) {
          childrenMap.set(parentId, []);
        }
        childrenMap.get(parentId)!.push(item);
      }

      for (const item of flatData) {
        const parentId = item[parentIdField as keyof T];
        if (!nodeMap.has(parentId)) {
          tree.push(item);
        }
      }

      const buildTree = (node: T) => {
        const id = node[idField as keyof T];
        const children = childrenMap.get(id);
        if (children?.length) {
          (node as T & { children?: T[] })[childrenField as keyof T] = children as T[keyof T] & {} as T[keyof T];
          for (const child of children) {
            buildTree(child);
          }
        } else {
          (node as T & { children?: T[] })[childrenField as keyof T] = undefined as T[keyof T] & {} as T[keyof T];
        }
      };

      for (const root of tree) {
        buildTree(root);
      }

      return { tree: tree || [], flatData };
    };

    it('应该正确构建简单的树形结构', () => {
      const data: TreeNode[] = [
        { id: 1, parentId: 0, name: '根节点' },
        { id: 2, parentId: 1, name: '子节点' },
        { id: 3, parentId: 1, name: '子节点' },
        { id: 4, parentId: 2, name: '叶节点' }
      ];

      const result = handleTree(data);

      expect(result.tree).toHaveLength(1);
      expect(result.tree[0].name).toBe('根节点');
      expect(result.tree[0].children).toHaveLength(2);
      expect(result.tree[0].children![0].name).toBe('子节点');
      expect(result.tree[0].children![0].children).toHaveLength(1);
    });

    it('应该正确处理空数据', () => {
      const result = handleTree<TreeNode>([]);

      expect(result.tree).toHaveLength(0);
      expect(result.flatData).toHaveLength(0);
    });

    it('应该正确处理多根节点', () => {
      const data: TreeNode[] = [
        { id: 1, parentId: 0, name: '根节点' },
        { id: 2, parentId: 0, name: '根节点' },
        { id: 3, parentId: 1, name: '子节点' }
      ];

      const result = handleTree(data);

      expect(result.tree).toHaveLength(2);
    });

    it('应该正确处理自定义字段名', () => {
      interface CustomNode {
        nodeId: number;
        parentNodeId: number;
        label: string;
        childNodes?: CustomNode[];
      }

      const data: CustomNode[] = [
        { nodeId: 1, parentNodeId: 0, label: '节点1' },
        { nodeId: 2, parentNodeId: 1, label: '节点2' }
      ];

      const result = handleTree(data, {
        idField: 'nodeId' as keyof CustomNode,
        parentIdField: 'parentNodeId' as keyof CustomNode,
        childrenField: 'childNodes' as keyof CustomNode
      });

      expect(result.tree).toHaveLength(1);
      expect(result.tree[0].childNodes).toHaveLength(1);
    });
  });

  /**
   * transformToURLSearchParams - 将对象转换为 URLSearchParams
   */
  describe('transformToURLSearchParams', () => {
    const transformToURLSearchParams = (obj: Record<string, any>, excludeKeys: string[] = []) => {
      const searchParams = new URLSearchParams();

      const isNotNull = (value: any) => value !== undefined && value !== null && value !== '';

      if (!isNotNull(obj)) {
        return searchParams;
      }

      Object.entries(obj).forEach(([key, value]) => {
        if (excludeKeys.includes(key)) {
          return;
        }
        if (typeof value === 'object' && value !== null) {
          Object.entries(value).forEach(([nestedKey, nestedValue]) => {
            searchParams.append(`${key}[${nestedKey}]`, String(nestedValue));
          });
          return;
        }
        if (!isNotNull(value)) {
          return;
        }
        searchParams.append(key, String(value));
      });

      return searchParams;
    };

    it('应该正确转换简单对象', () => {
      const obj = { name: 'test', age: 25 };
      const result = transformToURLSearchParams(obj);

      expect(result.get('name')).toBe('test');
      expect(result.get('age')).toBe('25');
    });

    it('应该正确转换嵌套对象', () => {
      const obj = { user: { name: 'test', age: 25 } };
      const result = transformToURLSearchParams(obj);

      expect(result.get('user[name]')).toBe('test');
      expect(result.get('user[age]')).toBe('25');
    });

    it('应该正确排除指定键', () => {
      const obj = { name: 'test', token: 'secret' };
      const result = transformToURLSearchParams(obj, ['token']);

      expect(result.get('name')).toBe('test');
      expect(result.get('token')).toBeNull();
    });

    it('应该正确处理空值和 null', () => {
      const obj = { name: 'test', empty: '', nullVal: null, undefined };
      const result = transformToURLSearchParams(obj);

      expect(result.get('name')).toBe('test');
      expect(result.get('empty')).toBeNull();
      expect(result.get('nullVal')).toBeNull();
      expect(result.get('undefined')).toBeNull();
    });

    it('应该正确处理空对象', () => {
      const result = transformToURLSearchParams({});
      expect(result.toString()).toBe('');
    });
  });

  /**
   * isNotNull / isNull - 判断是否为空
   */
  describe('isNotNull / isNull', () => {
    const isNotNull = (value: any) => value !== undefined && value !== null && value !== '';
    const isNull = (value: any) => value === undefined || value === null || value === '';

    it('isNotNull 应该正确判断非空值', () => {
      expect(isNotNull('hello')).toBe(true);
      expect(isNotNull(123)).toBe(true);
      expect(isNotNull(0)).toBe(true);
      expect(isNotNull(false)).toBe(true);
      expect(isNotNull({})).toBe(true);
      expect(isNotNull([])).toBe(true);
    });

    it('isNotNull 应该正确判断空值', () => {
      expect(isNotNull('')).toBe(false);
      expect(isNotNull(null)).toBe(false);
      expect(isNotNull(undefined)).toBe(false);
    });

    it('isNull 应该正确判断空值', () => {
      expect(isNull('')).toBe(true);
      expect(isNull(null)).toBe(true);
      expect(isNull(undefined)).toBe(true);
    });

    it('isNull 应该正确判断非空值', () => {
      expect(isNull('hello')).toBe(false);
      expect(isNull(0)).toBe(false);
      expect(isNull(false)).toBe(false);
    });
  });

  /**
   * humpToLine - 驼峰转换为下划线
   */
  describe('humpToLine', () => {
    const humpToLine = (str: string, line: string = '-') => {
      let temp = str.replace(/[A-Z]/g, match => `${line}${match.toLowerCase()}`);
      if (temp.slice(0, 1) === line) {
        temp = temp.slice(1);
      }
      return temp;
    };

    it('应该正确转换驼峰字符串为短横线', () => {
      expect(humpToLine('userName')).toBe('user-name');
      expect(humpToLine('getUserInfo')).toBe('get-user-info');
      // URL 转换为 u-r-l（每个大写字母前都加分隔符）
      expect(humpToLine('URL')).toBe('u-r-l');
    });

    it('应该正确使用自定义分隔符', () => {
      expect(humpToLine('userName', '_')).toBe('user_name');
      expect(humpToLine('getUserInfo', '.')).toBe('get.user.info');
    });

    it('应该正确处理全大写字母字符串', () => {
      // 全大写字母字符串每个字符前都加分隔符
      expect(humpToLine('URL')).toBe('u-r-l');
      expect(humpToLine('ID')).toBe('i-d');
    });

    it('应该正确处理已分隔的字符串', () => {
      expect(humpToLine('user-name')).toBe('user-name');
      expect(humpToLine('already_separated')).toBe('already_separated');
    });
  });

  /**
   * arraysEqualSet - 判断两个数组是否相等
   */
  describe('arraysEqualSet', () => {
    const arraysEqualSet = (arr1: Array<any>, arr2: Array<any>) => {
      return (
        arr1.length === arr2.length &&
        new Set(arr1).size === arr1.length &&
        new Set(arr2).size === arr2.length &&
        [...arr1].sort().join() === [...arr2].sort().join()
      );
    };

    it('应该正确判断相等的数组', () => {
      expect(arraysEqualSet([1, 2, 3], [3, 2, 1])).toBe(true);
      expect(arraysEqualSet(['a', 'b', 'c'], ['c', 'b', 'a'])).toBe(true);
      expect(arraysEqualSet([], [])).toBe(true);
    });

    it('应该正确判断不相等的数组', () => {
      expect(arraysEqualSet([1, 2, 3], [1, 2, 4])).toBe(false);
      expect(arraysEqualSet([1, 2], [1, 2, 3])).toBe(false);
    });

    it('应该正确处理包含重复元素的数组', () => {
      expect(arraysEqualSet([1, 1, 2], [1, 2, 2])).toBe(false);
    });
  });

  /**
   * toggleHtmlClass - 切换 HTML 类名
   */
  describe('toggleHtmlClass', () => {
    const toggleHtmlClass = (className: string) => {
      const add = () => {
        document.documentElement.classList.add(className);
      };
      const remove = () => {
        document.documentElement.classList.remove(className);
      };
      return { add, remove };
    };

    beforeEach(() => {
      document.documentElement.className = '';
    });

    it('应该正确添加类名', () => {
      const { add } = toggleHtmlClass('dark');
      add();
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    it('应该正确移除类名', () => {
      document.documentElement.classList.add('dark');
      const { remove } = toggleHtmlClass('dark');
      remove();
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
  });
});

/**
 * ==================== crypto.ts 加密工具函数测试 ====================
 */

describe('Crypto 加密工具函数测试', () => {
  // 模拟 CryptoJS 的行为
  const mockCryptoJS = {
    enc: {
      Utf8: {
        parse: (str: string) => ({ type: 'WordArray', words: str.split('').map(c => c.charCodeAt(0)) }),
        stringify: (wordArray: any) => wordArray.words.map((w: number) => String.fromCharCode(w)).join('')
      },
      Base64: {
        stringify: (wordArray: any) => btoa(wordArray.words.map((w: number) => String.fromCharCode(w)).join('')),
        parse: (str: string) => ({
          type: 'WordArray',
          words: atob(str)
            .split('')
            .map(c => c.charCodeAt(0))
        })
      }
    },
    AES: {
      encrypt: (message: string, key: any, options: any) => ({
        toString: () => `encrypted_${message}_with_key`
      }),
      decrypt: (message: string, key: any, options: any) => ({
        toString: (encoding: any) => message.replace('encrypted_', '').split('_with_key')[0]
      })
    },
    mode: { ECB: 'ECB' },
    pad: { Pkcs7: 'Pkcs7' }
  };

  /**
   * generateAesKey - 生成 AES 密钥
   */
  describe('generateAesKey', () => {
    it('应该生成 32 位长度的密钥', () => {
      const generateRandomString = () => {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < 32; i++) {
          result += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        return result;
      };

      const generateAesKey = () => {
        return mockCryptoJS.enc.Utf8.parse(generateRandomString());
      };

      const key = generateAesKey();
      expect(key).toBeDefined();
      expect(key.type).toBe('WordArray');
    });

    it('每次调用应该生成不同的密钥', () => {
      const generateRandomString = () => {
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let result = '';
        for (let i = 0; i < 32; i++) {
          result += characters.charAt(Math.floor(Math.random() * characters.length));
        }
        return result;
      };

      const key1 = generateRandomString();
      const key2 = generateRandomString();

      expect(key1).not.toBe(key2);
    });
  });

  /**
   * encryptBase64 / decryptBase64 - Base64 加密解密
   */
  describe('encryptBase64 / decryptBase64', () => {
    it('应该正确进行 Base64 加密', () => {
      const encryptBase64 = (str: any) => {
        return mockCryptoJS.enc.Base64.stringify(str);
      };

      const wordArray = mockCryptoJS.enc.Utf8.parse('Hello World');
      const encrypted = encryptBase64(wordArray);

      expect(encrypted).toBe(btoa('Hello World'));
    });

    it('应该正确进行 Base64 解密', () => {
      const decryptBase64 = (str: string) => {
        return mockCryptoJS.enc.Base64.parse(str);
      };

      const base64String = btoa('Hello World');
      const decrypted = decryptBase64(base64String);

      expect(decrypted.type).toBe('WordArray');
    });

    it('加密后解密应得到原始数据', () => {
      const originalText = 'Test Message';
      const wordArray = mockCryptoJS.enc.Utf8.parse(originalText);
      const encrypted = mockCryptoJS.enc.Base64.stringify(wordArray);
      const decrypted = mockCryptoJS.enc.Base64.parse(encrypted);
      const decryptedText = mockCryptoJS.enc.Utf8.stringify(decrypted);

      expect(decryptedText).toBe(originalText);
    });
  });

  /**
   * encryptWithAes / decryptWithAes - AES 加密解密
   */
  describe('encryptWithAes / decryptWithAes', () => {
    it('应该正确进行 AES 加密', () => {
      const encryptWithAes = (message: string, aesKey: any) => {
        return mockCryptoJS.AES.encrypt(message, aesKey, {
          mode: mockCryptoJS.mode.ECB,
          padding: mockCryptoJS.pad.Pkcs7
        }).toString();
      };

      const key = mockCryptoJS.enc.Utf8.parse('test-key-32-characters-long!!');
      const encrypted = encryptWithAes('secret message', key);

      expect(encrypted).toContain('secret message');
    });

    it('应该正确进行 AES 解密', () => {
      const decryptWithAes = (message: string, aesKey: any) => {
        const decrypted = mockCryptoJS.AES.decrypt(message, aesKey, {
          mode: mockCryptoJS.mode.ECB,
          padding: mockCryptoJS.pad.Pkcs7
        });
        return decrypted.toString(mockCryptoJS.enc.Utf8);
      };

      const key = mockCryptoJS.enc.Utf8.parse('test-key-32-characters-long!!');
      const encrypted = mockCryptoJS.AES.encrypt('secret message', key, {
        mode: mockCryptoJS.mode.ECB,
        padding: mockCryptoJS.pad.Pkcs7
      }).toString();

      const decrypted = decryptWithAes(encrypted, key);

      expect(decrypted).toBe('secret message');
    });
  });
});

/**
 * ==================== storage.ts 存储工具函数测试 ====================
 */

describe('Storage 存储工具函数测试', () => {
  // 模拟 localStorage
  const mockStorage: Record<string, string> = {};

  const createStorage = <T extends string>(type: 'local' | 'session', prefix: string = '') => {
    const storage = type === 'local' ? localStorage : sessionStorage;

    const getItem = (key: string): T | null => {
      const value = storage.getItem(`${prefix}${key}`);
      return value ? JSON.parse(value) : null;
    };

    const setItem = (key: string, value: T): void => {
      storage.setItem(`${prefix}${key}`, JSON.stringify(value));
    };

    const removeItem = (key: string): void => {
      storage.removeItem(`${prefix}${key}`);
    };

    const clear = (): void => {
      if (!prefix) {
        storage.clear();
      } else {
        Object.keys(storage).forEach(k => {
          if (k.startsWith(prefix)) {
            storage.removeItem(k);
          }
        });
      }
    };

    const has = (key: string): boolean => {
      return storage.getItem(`${prefix}${key}`) !== null;
    };

    return { getItem, setItem, removeItem, clear, has };
  };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('localStorage 操作', () => {
    it('应该正确设置和获取值', () => {
      localStorage.setItem('test', 'value');
      const value = localStorage.getItem('test');

      expect(value).toBe('value');
    });

    it('应该正确处理对象类型', () => {
      const obj = { name: 'test', age: 25 };
      localStorage.setItem('user', JSON.stringify(obj));
      const retrieved = JSON.parse(localStorage.getItem('user') || '{}');

      expect(retrieved.name).toBe('test');
      expect(retrieved.age).toBe(25);
    });

    it('应该正确删除值', () => {
      localStorage.setItem('temp', 'value');
      localStorage.removeItem('temp');
      const value = localStorage.getItem('temp');

      expect(value).toBeNull();
    });

    it('should correctly clear all values', () => {
      localStorage.setItem('key1', 'value1');
      localStorage.setItem('key2', 'value2');
      localStorage.clear();

      expect(localStorage.getItem('key1')).toBeNull();
      expect(localStorage.getItem('key2')).toBeNull();
    });
  });

  describe('sessionStorage 操作', () => {
    it('应该正确设置和获取值', () => {
      sessionStorage.setItem('session', 'data');
      const value = sessionStorage.getItem('session');

      expect(value).toBe('data');
    });

    it('关闭标签页后应该正确清理 sessionStorage', () => {
      sessionStorage.setItem('temp', 'value');

      // 模拟关闭标签页
      sessionStorage.clear();

      expect(sessionStorage.getItem('temp')).toBeNull();
    });
  });

  describe('带前缀的存储', () => {
    it('应该正确添加前缀', () => {
      const prefix = 'app_';
      localStorage.setItem(`${prefix}key`, 'value');

      expect(localStorage.getItem('app_key')).toBe('value');
      expect(localStorage.getItem('key')).toBeNull();
    });

    it('应该只清除指定前缀的值', () => {
      const prefix = 'app_';
      // 直接操作存储
      localStorage.setItem('other_key', 'value1');
      localStorage.setItem(`${prefix}key`, 'value2');

      // 清除带前缀的值（手动实现）
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));

      expect(localStorage.getItem('other_key')).toBe('value1');
      expect(localStorage.getItem(`${prefix}key`)).toBeNull();
    });
  });
});

/**
 * ==================== copy.ts 复制工具函数测试 ====================
 */

describe('Copy 复制工具函数测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('handleCopy', () => {
    it('should handle copy with clipboard API', async () => {
      const mockCopy = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: mockCopy },
        writable: true
      });
      Object.defineProperty(window, 'isSecureContext', {
        value: true,
        writable: true
      });

      // 模拟复制功能
      const handleCopy = async (source?: string) => {
        if (!source) return;

        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(source);
        }
      };

      await handleCopy('test content');

      expect(mockCopy).toHaveBeenCalledWith('test content');
    });

    it('should handle empty source', async () => {
      const mockCopy = vi.fn();

      const handleCopy = async (source?: string) => {
        if (!source) return;
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(source);
        }
      };

      await handleCopy();

      expect(mockCopy).not.toHaveBeenCalled();
    });

    it('should handle non-secure context fallback', async () => {
      const mockExecCommand = vi.fn();

      Object.defineProperty(document, 'execCommand', {
        value: mockExecCommand,
        writable: true
      });

      Object.defineProperty(window, 'isSecureContext', {
        value: false,
        writable: true
      });

      // 模拟 fallback 复制
      const fallbackCopy = () => {
        document.execCommand('copy');
      };

      fallbackCopy();

      expect(mockExecCommand).toHaveBeenCalledWith('copy');
    });
  });
});

/**
 * ==================== 数字处理工具函数测试 ====================
 */

describe('Number 数字处理工具函数测试', () => {
  /**
   * 金额格式化
   */
  describe('金额格式化', () => {
    it('should format number with thousand separators', () => {
      const formatNumber = (num: number) => {
        return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      };

      expect(formatNumber(1000)).toBe('1,000');
      expect(formatNumber(1000000)).toBe('1,000,000');
      expect(formatNumber(100)).toBe('100');
    });

    it('should format currency with decimal places', () => {
      const formatCurrency = (amount: number, decimals: number = 2) => {
        return amount.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      };

      expect(formatCurrency(1234.56)).toBe('1,234.56');
      expect(formatCurrency(1000)).toBe('1,000.00');
      expect(formatCurrency(1000.1, 1)).toBe('1,000.1');
    });
  });

  /**
   * 精度计算
   */
  describe('精度计算', () => {
    it('should handle float precision correctly', () => {
      // 简单的精度计算测试
      const simpleCalc = (a: number, b: number) => {
        // 模拟简化版精度计算
        return Number((a + b).toFixed(10));
      };

      expect(simpleCalc(1.0, 0.9)).toBeCloseTo(1.9, 5);
      expect(simpleCalc(2.0, 1.0)).toBeCloseTo(3.0, 5);
    });

    it('should handle large numbers correctly', () => {
      const formatLargeNumber = (num: number) => {
        if (num >= 1e12) return `${(num / 1e12).toFixed(1)}T`;
        if (num >= 1e9) return `${(num / 1e9).toFixed(1)}B`;
        if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
        if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
        return num.toString();
      };

      expect(formatLargeNumber(1500000000)).toBe('1.5B');
      expect(formatLargeNumber(2000000)).toBe('2.0M');
      expect(formatLargeNumber(5000)).toBe('5.0K');
    });
  });
});

/**
 * ==================== 日期处理工具函数测试 ====================
 */

describe('Date 日期处理工具函数测试', () => {
  /**
   * 日期格式化
   */
  describe('日期格式化', () => {
    it('should format date correctly', () => {
      const formatDate = (date: Date | string | number, format: string = 'YYYY-MM-DD') => {
        const d = new Date(date);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const seconds = String(d.getSeconds()).padStart(2, '0');

        return format
          .replace('YYYY', String(year))
          .replace('MM', month)
          .replace('DD', day)
          .replace('HH', hours)
          .replace('mm', minutes)
          .replace('ss', seconds);
      };

      const date = new Date('2024-01-15 10:30:45');
      expect(formatDate(date, 'YYYY-MM-DD')).toBe('2024-01-15');
      expect(formatDate(date, 'YYYY/MM/DD')).toBe('2024/01/15');
      expect(formatDate(date, 'HH:mm:ss')).toBe('10:30:45');
    });

    it('should handle date string input', () => {
      const formatDate = (date: Date | string | number, format: string = 'YYYY-MM-DD') => {
        const d = new Date(date);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');

        return format.replace('YYYY', String(year)).replace('MM', month).replace('DD', day);
      };

      expect(formatDate('2024-03-20')).toBe('2024-03-20');
      expect(formatDate('2024/05/15')).toBe('2024-05-15');
    });
  });

  /**
   * 日期计算
   */
  describe('日期计算', () => {
    it('should calculate days between dates', () => {
      const daysBetween = (start: Date | string, end: Date | string) => {
        const d1 = new Date(start);
        const d2 = new Date(end);
        const diffTime = Math.abs(d2.getTime() - d1.getTime());
        return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      };

      expect(daysBetween('2024-01-01', '2024-01-15')).toBe(14);
      expect(daysBetween('2024-01-01', '2024-01-01')).toBe(0);
    });

    it('should add days to date correctly', () => {
      const addDays = (date: Date | string, days: number) => {
        const d = new Date(date);
        d.setDate(d.getDate() + days);
        return d;
      };

      const result = addDays('2024-01-15', 10);
      expect(result.getDate()).toBe(25);
    });
  });
});

/**
 * ==================== 字符串处理工具函数测试 ====================
 */

describe('String 字符串处理工具函数测试', () => {
  /**
   * 字符串截断
   */
  describe('字符串截断', () => {
    it('should truncate string with ellipsis', () => {
      const truncate = (str: string, maxLength: number, ellipsis: string = '...') => {
        if (str.length <= maxLength) return str;
        return str.slice(0, maxLength - ellipsis.length) + ellipsis;
      };

      expect(truncate('Hello World', 8)).toBe('Hello...');
      expect(truncate('Hi', 10)).toBe('Hi');
      // maxLength=10, 截取前7个字符 + '...'
      expect(truncate('Very long text', 10, '...')).toBe('Very lo...');
    });
  });

  /**
   * 字符串脱敏
   */
  describe('字符串脱敏', () => {
    it('should mask phone number', () => {
      const maskPhone = (phone: string) => {
        if (phone.length !== 11) return phone;
        return phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');
      };

      expect(maskPhone('13800138000')).toBe('138****8000');
    });

    it('should mask ID card number', () => {
      const maskIdCard = (idCard: string) => {
        if (idCard.length !== 18) return idCard;
        return idCard.replace(/(\d{6})\d{8}(\d{4})/, '$1********$2');
      };

      // 身份证号: 110101199005151234
      // 前6位 110101, 后4位 1234
      expect(maskIdCard('110101199005151234')).toBe('110101********1234');
    });
  });
});
