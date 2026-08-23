/**
 * useDictStore 单元测试
 * 测试字典数据状态管理
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { useDictStore } from '@/store/modules/dict';

// Mock @/locales
vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key),
}));

describe('useDictStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  describe('State - Initial Values', () => {
    it('should have empty dictData initially', () => {
      const store = useDictStore();
      expect(store.dictData).toEqual({});
    });
  });

  describe('Actions - setDict', () => {
    it('should set dictionary data by key', () => {
      const store = useDictStore();
      const mockData = [
        { dictLabel: 'Label 1', dictValue: 'value1' },
        { dictLabel: 'Label 2', dictValue: 'value2' },
      ];

      store.setDict('testDict', mockData);

      expect(store.dictData['testDict']).toEqual(mockData);
    });

    it('should overwrite existing dictionary data', () => {
      const store = useDictStore();
      const initialData = [{ dictLabel: 'Initial', dictValue: 'initial' }];
      const newData = [{ dictLabel: 'New', dictValue: 'new' }];

      store.setDict('testDict', initialData);
      store.setDict('testDict', newData);

      expect(store.dictData['testDict']).toEqual(newData);
    });

    it('should handle multiple dictionary types', () => {
      const store = useDictStore();
      const data1 = [{ dictLabel: 'A', dictValue: 'a' }];
      const data2 = [{ dictLabel: 'B', dictValue: 'b' }];

      store.setDict('type1', data1);
      store.setDict('type2', data2);

      expect(store.dictData['type1']).toEqual(data1);
      expect(store.dictData['type2']).toEqual(data2);
    });
  });

  describe('Actions - getDict', () => {
    it('should return undefined for non-existent key', () => {
      const store = useDictStore();
      const result = store.getDict('nonExistent');
      expect(result).toBeUndefined();
    });

    it('should return dictionary data by key', () => {
      const store = useDictStore();
      const mockData = [
        { dictLabel: 'Label 1', dictValue: 'value1' },
        { dictLabel: 'Label 2', dictValue: 'value2' },
      ];

      store.setDict('testDict', mockData);
      const result = store.getDict('testDict');

      expect(result).toEqual(mockData);
    });

    it('should handle dictionary with i18n key prefix', () => {
      const store = useDictStore();
      const mockData = [
        { dictLabel: 'dict.test.key1', dictValue: 'value1', dictType: 'test' },
        { dictLabel: 'Normal Label', dictValue: 'value2', dictType: 'test' },
      ];

      store.setDict('i18nDict', mockData);
      const result = store.getDict('i18nDict');

      expect(result).toBeDefined();
      expect(result!.length).toBe(2);
    });

    it('should preserve original dictLabel when not i18n key', () => {
      const store = useDictStore();
      const mockData = [
        { dictLabel: 'Normal Label', dictValue: 'value1', dictType: 'test' },
      ];

      store.setDict('normalDict', mockData);
      const result = store.getDict('normalDict');

      expect(result![0].dictLabel).toBe('Normal Label');
    });
  });

  describe('Actions - removeDict', () => {
    it('should remove dictionary data by key', () => {
      const store = useDictStore();
      const mockData = [{ dictLabel: 'Test', dictValue: 'test' }];

      store.setDict('toRemove', mockData);
      expect(store.dictData['toRemove']).toEqual(mockData);

      store.removeDict('toRemove');
      expect(store.dictData['toRemove']).toBeUndefined();
    });

    it('should not throw for non-existent key', () => {
      const store = useDictStore();
      expect(() => store.removeDict('nonExistent')).not.toThrow();
    });

    it('should only remove specified key', () => {
      const store = useDictStore();
      const data1 = [{ dictLabel: 'A', dictValue: 'a' }];
      const data2 = [{ dictLabel: 'B', dictValue: 'b' }];

      store.setDict('keep', data1);
      store.setDict('remove', data2);
      store.removeDict('remove');

      expect(store.dictData['keep']).toEqual(data1);
      expect(store.dictData['remove']).toBeUndefined();
    });
  });

  describe('Actions - cleanDict', () => {
    it('should clear all dictionary data', () => {
      const store = useDictStore();
      store.setDict('dict1', [{ dictLabel: 'A', dictValue: 'a' }]);
      store.setDict('dict2', [{ dictLabel: 'B', dictValue: 'b' }]);
      store.setDict('dict3', [{ dictLabel: 'C', dictValue: 'c' }]);

      expect(Object.keys(store.dictData).length).toBe(3);

      store.cleanDict();

      expect(store.dictData).toEqual({});
    });

    it('should work on empty dictData', () => {
      const store = useDictStore();
      expect(() => store.cleanDict()).not.toThrow();
      expect(store.dictData).toEqual({});
    });
  });

  describe('Data Flow', () => {
    it('should support typical CRUD workflow', () => {
      const store = useDictStore();

      // Create
      const initialData = [{ dictLabel: 'New', dictValue: 'new' }];
      store.setDict('workflow', initialData);
      expect(store.dictData['workflow']).toEqual(initialData);

      // Read
      const readData = store.getDict('workflow');
      expect(readData).toEqual(initialData);

      // Update (via setDict)
      const updatedData = [...initialData, { dictLabel: 'Updated', dictValue: 'updated' }];
      store.setDict('workflow', updatedData);
      expect(store.getDict('workflow')).toEqual(updatedData);

      // Delete
      store.removeDict('workflow');
      expect(store.getDict('workflow')).toBeUndefined();
    });

    it('should handle complex data types in dict', () => {
      const store = useDictStore();
      const complexData = [
        { dictLabel: 'Complex', dictValue: 'complex', extra: { nested: true }, list: [1, 2, 3] },
      ];

      store.setDict('complex', complexData);
      const result = store.getDict('complex');

      expect(result).toEqual(complexData);
      expect(result![0].extra).toEqual({ nested: true });
      expect(result![0].list).toEqual([1, 2, 3]);
    });
  });
});
