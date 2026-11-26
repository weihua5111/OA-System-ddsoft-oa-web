/**
 * 市场模块 API（集市应用 / 百科）
 * @author chenweihua
 */
import {
  fetchAppCategoryList,
  fetchAppRanking,
  fetchFormMarketDetail,
  fetchFormMarketList,
  fetchHhyMarketAppDetail,
  fetchHhyMarketAppList,
  fetchLineTableConfig,
  fetchLineTableList,
  fetchMobileDeployConfig,
  fetchPcImConfig,
  fetchProcessMarketDetail,
  fetchProcessMarketList
} from '@/service/api/market/index';

export {
  fetchAppCategoryList,
  fetchAppRanking,
  fetchFormMarketDetail,
  fetchFormMarketList,
  fetchHhyMarketAppDetail,
  fetchHhyMarketAppList,
  fetchLineTableConfig,
  fetchLineTableList,
  fetchMobileDeployConfig,
  fetchPcImConfig,
  fetchProcessMarketDetail,
  fetchProcessMarketList
};

export const fetchMarketAppList = fetchHhyMarketAppList;
export const fetchMarketAppDetail = fetchHhyMarketAppDetail;

export interface PageResult<T> {
  list: T[];
  records: T[];
  total: number;
  pageNo: number;
  pageSize: number;
  totalPages: number;
}

/** 百科分类项 */
export interface WikiCategoryItem {
  id: string | number;
  categoryName: string;
  entryCount?: number;
  icon?: string;
}

/** 百科词条项 */
export interface WikiEntryItem {
  id: string | number;
  entryTitle: string;
  categoryId?: string | number;
  categoryName?: string;
  entryContent?: string;
  summary?: string;
  tags?: string[];
  viewCount?: number;
  likeCount?: number;
  favoriteCount?: number;
  version?: number;
  contributorName?: string;
  updateTime?: string;
  createTime?: string;
  references?: { title?: string; description?: string; url: string }[];
}

/** 百科词条列表参数 */
export interface WikiEntryListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string | number;
}

/** 百科词条保存参数 */
export interface WikiEntrySaveParams {
  entryTitle: string;
  entryContent: string;
  categoryId?: string | number;
  changeContent?: string;
}

/** 百科版本项 */
export interface WikiVersionItem {
  id: string;
  version: number;
  changeContent?: string;
  updateTime: string;
  contributorName?: string;
}

const generateMockWikiCategories = (): WikiCategoryItem[] => [
  { id: 1, categoryName: 'IT技术', entryCount: 36, icon: 'chip' },
  { id: 2, categoryName: '企业管理', entryCount: 24, icon: 'business' },
  { id: 3, categoryName: '行业知识', entryCount: 18, icon: 'library' },
  { id: 4, categoryName: '生活百科', entryCount: 12, icon: 'food' },
  { id: 5, categoryName: '其他', entryCount: 9, icon: 'construct' }
];

const generateMockWikiEntries = (): WikiEntryItem[] => {
  const categories = generateMockWikiCategories();

  return Array.from({ length: 24 }, (_, index) => {
    const category = categories[index % categories.length];
    const id = index + 1;
    const title = [
      'Vue 3 组合式 API 指南',
      '微服务架构设计原则',
      '企业 OKR 制度详解',
      '网络安全基础知识',
      '知识库内容治理规范'
    ][index % 5];

    return {
      id,
      entryTitle: title,
      categoryId: category.id,
      categoryName: category.categoryName,
      entryContent: `<h1>${title}</h1><h2 id="heading-0">概述</h2><p>这是 ${title} 的示例正文内容，用于页面联调。</p><h2 id="heading-1">实践建议</h2><p>这里提供若干实践建议与说明。</p>`,
      summary: `${title} 相关的基础介绍、核心概念与实践建议。`,
      tags: ['知识库', '示例', category.categoryName],
      viewCount: 200 + index * 17,
      likeCount: 30 + index,
      favoriteCount: 12 + (index % 8),
      version: 1 + (index % 4),
      contributorName: ['张三', '李四', '王五'][index % 3],
      updateTime: `2026-04-${String((index % 28) + 1).padStart(2, '0')} 09:30:00`,
      createTime: `2026-03-${String((index % 28) + 1).padStart(2, '0')} 10:00:00`,
      references: [
        { title: '官方文档', description: '参考资料', url: 'https://example.com/doc' },
        { title: '实践案例', description: '案例链接', url: 'https://example.com/case' }
      ]
    };
  });
};

/** 获取百科分类列表 */
export const fetchWikiCategoryList = () => {
  return new Promise<WikiCategoryItem[]>(resolve => {
    setTimeout(() => resolve(generateMockWikiCategories()), 200);
  });
};

/** 获取百科词条列表 */
export const fetchWikiEntryList = (params: WikiEntryListParams = {}) => {
  return new Promise<PageResult<WikiEntryItem>>(resolve => {
    setTimeout(() => {
      let list = generateMockWikiEntries();

      if (params.keyword) {
        const keyword = String(params.keyword).trim().toLowerCase();
        list = list.filter(item => item.entryTitle.toLowerCase().includes(keyword));
      }

      if (
        params.categoryId !== undefined &&
        params.categoryId !== null &&
        params.categoryId !== '' &&
        params.categoryId !== 'all'
      ) {
        list = list.filter(item => String(item.categoryId) === String(params.categoryId));
      }

      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 10;
      const start = (pageNo - 1) * pageSize;
      const records = list.slice(start, start + pageSize);

      resolve({
        list: records,
        records,
        total: list.length,
        pageNo,
        pageSize,
        totalPages: Math.ceil(list.length / pageSize)
      });
    }, 250);
  });
};

/** 获取百科词条详情 */
export const fetchWikiEntryDetail = (id: string | number) => {
  return new Promise<WikiEntryItem | null>(resolve => {
    setTimeout(() => {
      const item = generateMockWikiEntries().find(entry => String(entry.id) === String(id)) || null;
      resolve(item);
    }, 200);
  });
};

/** 创建百科词条 */
export const fetchWikiEntryCreate = (data: WikiEntrySaveParams) => {
  return new Promise<{ code: number; msg: string; data: WikiEntryItem }>(resolve => {
    setTimeout(() => {
      resolve({
        code: 0,
        msg: '创建成功',
        data: {
          id: `wiki-${Date.now()}`,
          entryTitle: data.entryTitle,
          entryContent: data.entryContent,
          categoryId: data.categoryId,
          version: 1,
          updateTime: '2026-06-07 11:40:00'
        }
      });
    }, 300);
  });
};

/** 更新百科词条 */
export const fetchWikiEntryUpdate = (id: string | number, _data: WikiEntrySaveParams) => {
  return new Promise<{ code: number; msg: string; data: { id: string | number } }>(resolve => {
    setTimeout(() => {
      resolve({
        code: 0,
        msg: '更新成功',
        data: { id }
      });
    }, 300);
  });
};

/** 获取百科版本列表 */
export const fetchWikiVersionList = (id: string | number) => {
  return new Promise<WikiVersionItem[]>(resolve => {
    setTimeout(() => {
      resolve([
        {
          id: `${id}-v3`,
          version: 3,
          changeContent: '补充实践建议',
          updateTime: '2026-05-20 14:00:00',
          contributorName: '张三'
        },
        {
          id: `${id}-v2`,
          version: 2,
          changeContent: '修正术语说明',
          updateTime: '2026-05-10 11:20:00',
          contributorName: '李四'
        },
        {
          id: `${id}-v1`,
          version: 1,
          changeContent: '首次创建',
          updateTime: '2026-04-28 09:00:00',
          contributorName: '王五'
        }
      ]);
    }, 200);
  });
};

/** 百科点赞 */
export const fetchWikiEntryLike = (id: string | number) => {
  return new Promise<{ code: number; msg: string; data: { id: string | number } }>(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '点赞成功', data: { id } }), 120);
  });
};

/** 百科收藏 */
export const fetchWikiEntryFavorite = (id: string | number) => {
  return new Promise<{ code: number; msg: string; data: { id: string | number } }>(resolve => {
    setTimeout(() => resolve({ code: 0, msg: '收藏成功', data: { id } }), 120);
  });
};
