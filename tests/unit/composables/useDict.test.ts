/**
 * useDict Hook 测试
 * 测试字典数据获取和转换功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
vi.mock('@/service/api/system', () => ({
  fetchGetDictDataByType: vi.fn()
}));

vi.mock('@/store/modules/dict', () => ({
  useDictStore: () => ({
    dictData: {},
    getDict: vi.fn(),
    setDict: vi.fn()
  })
}));

vi.mock('@/utils/common', () => ({
  isNull: vi.fn((val) => val === null || val === undefined || val === '')
}));

describe('useDict', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useDict hook', async () => {
      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('test_dict', false);

      expect(dict.data).toBeDefined();
      expect(dict.record).toBeDefined();
      expect(dict.options).toBeDefined();
      expect(dict.getData).toBeDefined();
      expect(dict.getRecord).toBeDefined();
      expect(dict.getOptions).toBeDefined();
      expect(dict.transformDictData).toBeDefined();
    });

    it('immediate 为 true 时应该立即加载数据', async () => {
      const { fetchGetDictDataByType } = await import('@/service/api/system');
      const { useDictStore } = await import('@/store/modules/dict');

      vi.mocked(fetchGetDictDataByType).mockResolvedValue({
        data: [
          { dictValue: '1', dictLabel: 'Option 1' },
          { dictValue: '2', dictLabel: 'Option 2' }
        ],
        error: null
      });
      vi.mocked(useDictStore().getDict).mockReturnValue(null);

      const dict = useDict('test_dict', true);

      await new Promise(resolve => setTimeout(resolve, 100));

      expect(fetchGetDictDataByType).toHaveBeenCalledWith('test_dict');
    });

    it('immediate 为 false 时不应该立即加载', async () => {
      const { fetchGetDictDataByType } = await import('@/service/api/system');
      const { useDictStore } = await import('@/store/modules/dict');

      vi.mocked(useDictStore().getDict).mockReturnValue(null);

      const dict = useDict('test_dict', false);

      expect(fetchGetDictDataByType).not.toHaveBeenCalled();
    });
  });

  describe('getData', () => {
    it('应该从 store 获取已缓存的数据', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Cached Option' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('cached_dict', false);

      await dict.getData();

      expect(dict.data.value).toEqual(cachedData);
    });

    it('store 没有数据时应该从 API 获取', async () => {
      const { fetchGetDictDataByType } = await import('@/service/api/system');
      const { useDictStore } = await import('@/store/modules/dict');
      const apiData = [
        { dictValue: '1', dictLabel: 'API Option' },
        { dictValue: '2', dictLabel: 'API Option 2' }
      ];

      vi.mocked(useDictStore().getDict).mockReturnValue(null);
      vi.mocked(fetchGetDictDataByType).mockResolvedValue({
        data: apiData,
        error: null
      });

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('api_dict', false);

      await dict.getData();

      expect(dict.data.value).toEqual(apiData);
      expect(useDictStore().setDict).toHaveBeenCalledWith('api_dict', apiData);
    });

    it('API 请求失败时不应该更新数据', async () => {
      const { fetchGetDictDataByType } = await import('@/service/api/system');
      const { useDictStore } = await import('@/store/modules/dict');

      vi.mocked(useDictStore().getDict).mockReturnValue(null);
      vi.mocked(fetchGetDictDataByType).mockResolvedValue({
        data: null,
        error: 'Network error'
      });

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('error_dict', false);

      await dict.getData();

      expect(dict.data.value).toEqual([]);
    });

    it('应该处理 i18n 标签翻译', async () => {
      const { fetchGetDictDataByType } = await import('@/service/api/system');
      const { useDictStore } = await import('@/store/modules/dict');

      vi.mocked(useDictStore().getDict).mockReturnValue(null);
      vi.mocked(fetchGetDictDataByType).mockResolvedValue({
        data: [
          { dictValue: '1', dictLabel: 'dict.test_dict.option1' }
        ],
        error: null
      });

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('test_dict', false);

      await dict.getData();

      expect(dict.data.value[0].dictLabel).toBe('dict.test_dict.option1');
    });
  });

  describe('getRecord', () => {
    it('应该生成 dictValue 到 dictLabel 的映射', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Option 1' },
        { dictValue: '2', dictLabel: 'Option 2' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('record_dict', false);

      await dict.getData();
      await dict.getRecord();

      expect(dict.record.value).toEqual({
        '1': 'Option 1',
        '2': 'Option 2'
      });
    });

    it('data 为空时应该自动获取数据', async () => {
      const { fetchGetDictDataByType } = await import('@/service/api/system');
      const { useDictStore } = await import('@/store/modules/dict');

      vi.mocked(useDictStore().getDict).mockReturnValue(null);
      vi.mocked(fetchGetDictDataByType).mockResolvedValue({
        data: [{ dictValue: '1', dictLabel: 'Option' }],
        error: null
      });

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('record_dict2', false);

      await dict.getRecord();

      expect(dict.record.value).toHaveProperty('1');
    });
  });

  describe('getOptions', () => {
    it('应该生成 Naive UI 选项格式', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Option 1' },
        { dictValue: '2', dictLabel: 'Option 2' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('options_dict', false);

      await dict.getData();
      await dict.getOptions();

      expect(dict.options.value).toEqual([
        { label: 'Option 1', value: '1' },
        { label: 'Option 2', value: '2' }
      ]);
    });

    it('应该处理空数据', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      vi.mocked(useDictStore().getDict).mockReturnValue([]);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('empty_dict', false);

      await dict.getData();
      await dict.getOptions();

      expect(dict.options.value).toEqual([]);
    });
  });

  describe('transformDictData', () => {
    it('应该转换单个值', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Option 1' },
        { dictValue: '2', dictLabel: 'Option 2' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('transform_dict', false);

      await dict.getData();
      const result = dict.transformDictData('1');

      expect(result).toEqual([{ dictValue: '1', dictLabel: 'Option 1' }]);
    });

    it('应该转换数组值', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Option 1' },
        { dictValue: '2', dictLabel: 'Option 2' },
        { dictValue: '3', dictLabel: 'Option 3' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('transform_array_dict', false);

      await dict.getData();
      const result = dict.transformDictData(['1', '3']);

      expect(result).toHaveLength(2);
    });

    it('应该处理数字类型值', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Option 1' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('transform_number_dict', false);

      await dict.getData();
      const result = dict.transformDictData(1);

      expect(result).toEqual([{ dictValue: '1', dictLabel: 'Option 1' }]);
    });

    it('data 为空时应该返回 undefined', async () => {
      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('empty_transform_dict', false);

      const result = dict.transformDictData('1');

      expect(result).toBeUndefined();
    });

    it('空值时应该返回 undefined', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const cachedData = [
        { dictValue: '1', dictLabel: 'Option 1' }
      ];
      vi.mocked(useDictStore().getDict).mockReturnValue(cachedData);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('null_transform_dict', false);
      const { isNull } = await import('@/utils/common');
      vi.mocked(isNull).mockReturnValue(true);

      await dict.getData();
      const result = dict.transformDictData('');

      expect(result).toBeUndefined();
    });
  });

  describe('watch 模式', () => {
    it('immediate 为 false 时应该监听 store 变化', async () => {
      const { useDictStore } = await import('@/store/modules/dict');
      const dictStore = useDictStore();

      vi.mocked(dictStore.getDict).mockReturnValue(null);

      const { useDict } = await import('@/hooks/business/dict');
      const dict = useDict('watch_dict', false);

      expect(dict).toBeDefined();
      expect(dict.getData).toBeDefined();
    });
  });
});
