import request from '@/views/design/utils/request';

/**
 * 全局搜索 API
 * @author 陈伟华
 * @date 2026-01-27
 */

export interface SearchParams {
  keyword: string;
  index?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  filters?: Record<string, any>;
}

export interface SearchResult {
  total: number;
  hits: any[];
  aggregations?: any;
  took?: number;
}

export interface SearchHistory {
  id?: number;
  keyword: string;
  indexName?: string;
  resultCount?: number;
  searchTime?: string;
}

/**
 * 全局搜索
 */
export const globalSearch = (params: SearchParams): Promise<SearchResult> => {
  const { keyword, index = '_all', page = 1, size = 20, sortBy = 'relevance', filters = {} } = params;

  // 20260129-陈伟华-修改：默认搜索所有索引，支持应用等所有类型
  // 构建排序 - 只有在非相关排序时才添加 sort 参数
  let sort: any;
  if (sortBy === 'time_desc') {
    sort = [{ createTime: { order: 'desc' } }, '_score']; // 添加 _score 作为第二排序
  } else if (sortBy === 'time_asc') {
    sort = [{ createTime: { order: 'asc' } }, '_score']; // 添加 _score 作为第二排序
  }
  // sortBy === 'relevance' 时不设置 sort，使用默认的相关性排序

  // 构建查询
  const query: any = {
    multi_match: {
      query: keyword,
      fields: ['title^3', 'content^2', 'description', 'author', 'tags', 'name^3'],
      type: 'best_fields',
      fuzziness: 'AUTO'
    }
  };

  // 添加过滤条件
  const must: any[] = [query];
  if (filters.type) {
    must.push({ term: { type: filters.type } });
  }
  if (filters.author) {
    must.push({ term: { 'author.keyword': filters.author } });
  }
  if (filters.department) {
    must.push({ term: { 'department.keyword': filters.department } });
  }
  if (filters.dateRange) {
    must.push({
      range: {
        createTime: {
          gte: filters.dateRange[0],
          lte: filters.dateRange[1]
        }
      }
    });
  }

  return request
    .post('/admin/globalSearch/searchByCondition', {
      index,
      keyWord: keyword,
      data: {
        query: {
          bool: {
            must
          }
        },
        from: (page - 1) * size,
        size,
        ...(sort ? { sort } : {}), // 只有在有 sort 时才添加
        highlight: {
          fields: {
            title: {
              pre_tags: ['<mark>'],
              post_tags: ['</mark>'],
              number_of_fragments: 0
            },
            name: {
              pre_tags: ['<mark>'],
              post_tags: ['</mark>'],
              number_of_fragments: 0
            },
            content: {
              pre_tags: ['<mark>'],
              post_tags: ['</mark>'],
              fragment_size: 150,
              number_of_fragments: 3
            }
          }
        },
        aggs: {
          types: {
            terms: { field: 'type.keyword', size: 10 }
          },
          authors: {
            terms: { field: 'author.keyword', size: 20 }
          },
          departments: {
            terms: { field: 'department.keyword', size: 20 }
          }
        }
      }
    })
    .then((res: any) => {
      // 20260127-陈伟华-修复：正确解构后端返回的数据结构
      // 后端返回格式：{ hits: { total: number, hits: [] } }
      const hitsData = res.hits || {};
      const totalValue = typeof hitsData.total === 'number' ? hitsData.total : hitsData.total?.value || 0;

      return {
        total: totalValue,
        hits: hitsData.hits || [],
        aggregations: res.aggregations || {},
        took: res.took || 0
      };
    });
};

/**
 * 多索引搜索
 */
export const multiIndexSearch = (params: SearchParams): Promise<Record<string, SearchResult>> => {
  const indices = ['article_info', 'process_info', 'user_info', 'file_info'];

  return Promise.all(
    indices.map(index => globalSearch({ ...params, index }).catch(() => ({ total: 0, hits: [] })))
  ).then(results => {
    return indices.reduce(
      (acc, index, i) => {
        acc[index] = results[i];
        return acc;
      },
      {} as Record<string, SearchResult>
    );
  });
};

/**
 * 获取搜索建议
 */
export const getSearchSuggestions = (keyword: string, size = 10): Promise<string[]> => {
  return request
    .get('/admin/globalSearch/suggest', {
      params: { keyword, size }
    })
    .catch(() => []);
};

/**
 * 获取搜索历史
 */
export const getSearchHistory = (size = 20): Promise<SearchHistory[]> => {
  return request
    .get('/admin/globalSearch/history', {
      params: { size }
    })
    .catch(() => []);
};

/**
 * 保存搜索历史
 */
export const saveSearchHistory = (data: SearchHistory): Promise<void> => {
  return request.post('/admin/globalSearch/history', data);
};

/**
 * 删除搜索历史
 */
export const deleteSearchHistory = (id: number): Promise<void> => {
  return request.delete(`/admin/globalSearch/history/${id}`);
};

/**
 * 清空搜索历史
 */
export const clearSearchHistory = (): Promise<void> => {
  return request.delete('/admin/globalSearch/history/clear');
};

/**
 * 获取热门搜索
 */
export const getTrendingSearches = (size = 10): Promise<string[]> => {
  return request
    .get('/admin/globalSearch/trending', {
      params: { size }
    })
    .catch(() => []);
};

/**
 * 获取索引列表
 */
export const getIndices = (): Promise<any[]> => {
  return request.get('/admin/globalSearch/indices').catch(() => []);
};

/**
 * 获取Elasticsearch版本信息
 */
export const getVersion = (): Promise<any> => {
  return request.get('/admin/globalSearch/').catch(() => ({}));
};

/**
 * 获取集群健康状态
 */
export const getHealth = (): Promise<any> => {
  return request.get('/admin/globalSearch/health').catch(() => ({}));
};

/**
 * 添加收藏
 */
export const addFavorite = (data: any): Promise<void> => {
  return request.post('/admin/globalSearch/favorite', data);
};

/**
 * 删除收藏
 */
export const deleteFavorite = (id: number): Promise<void> => {
  return request.delete(`/admin/globalSearch/favorite/${id}`);
};

/**
 * 获取收藏列表
 */
export const getFavorites = (size = 50): Promise<any[]> => {
  return request
    .get('/admin/globalSearch/favorite', {
      params: { size }
    })
    .catch(() => []);
};
