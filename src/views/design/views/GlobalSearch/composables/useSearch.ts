import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  type SearchParams,
  type SearchResult,
  getSearchHistory,
  getTrendingSearches,
  globalSearch,
  multiIndexSearch,
  saveSearchHistory
} from '@/views/design/api/globalSearch';

/**
 * 搜索组合函数
 * @author 陈伟华
 * @date 2026-01-27
 */
export const useSearch = () => {
  const loading = ref(false);
  const results = ref<any[]>([]);
  const total = ref(0);
  const aggregations = ref<any>({});

  /**
   * 执行搜索
   */
  const performSearch = async (params: SearchParams): Promise<SearchResult> => {
    loading.value = true;
    try {
      const result = await globalSearch(params);
      results.value = result.hits;
      total.value = result.total;
      aggregations.value = result.aggregations || {};
      return result;
    } catch (error) {
      console.error('搜索失败:', error);
      ElMessage.error('搜索失败，请稍后重试');
      throw error;
    } finally {
      loading.value = false;
    }
  };

  /**
   * 多索引搜索
   */
  const performMultiSearch = async (params: SearchParams): Promise<Record<string, SearchResult>> => {
    loading.value = true;
    try {
      const result = await multiIndexSearch(params);
      return result;
    } catch (error) {
      console.error('多索引搜索失败:', error);
      ElMessage.error('搜索失败，请稍后重试');
      throw error;
    } finally {
      loading.value = false;
    }
  };

  /**
   * 保存搜索历史
   */
  const saveHistory = async (data: { keyword: string; resultCount?: number }) => {
    try {
      await saveSearchHistory({
        keyword: data.keyword,
        resultCount: data.resultCount || 0,
        searchTime: new Date().toISOString()
      });
    } catch (error) {
      console.error('保存搜索历史失败:', error);
    }
  };

  /**
   * 获取搜索历史
   */
  const loadHistory = async (size = 20) => {
    try {
      return await getSearchHistory(size);
    } catch (error) {
      console.error('获取搜索历史失败:', error);
      return [];
    }
  };

  /**
   * 获取热门搜索
   */
  const loadTrending = async (size = 10) => {
    try {
      return await getTrendingSearches(size);
    } catch (error) {
      console.error('获取热门搜索失败:', error);
      return [];
    }
  };

  return {
    loading,
    results,
    total,
    aggregations,
    performSearch,
    performMultiSearch,
    saveHistory,
    loadHistory,
    loadTrending
  };
};
