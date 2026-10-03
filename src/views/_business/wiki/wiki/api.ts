/**
 * Wiki 知识百科模块 API
 * 从 trunk 的 wikipediaApp 迁移到 soybean-master
 */
import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 词条列表参数 */
export interface WikiListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string;
  sortBy?: 'new' | 'hot' | 'rating';
}

/** 词条数据模型 */
export interface WikiItem {
  id: string | number;
  entryTitle: string;
  entryContent: string;
  categoryId?: string;
  categoryName?: string;
  tags?: string[];
  editorId?: string | number;
  editorName?: string;
  editorAvatar?: string;
  coverImage?: string;
  version?: number;
  readCount?: number;
  favoriteCount?: number;
  likeCount?: number;
  rating?: number;
  referenceCount?: number;
  status?: number;
  createTime?: string;
  updateTime?: string;
}

/** 词条详情 */
export interface WikiDetail extends WikiItem {
  fullContent?: string;
  references?: WikiReference[];
  versionHistory?: WikiVersion[];
  relatedEntries?: WikiItem[];
}

/** 参考资料 */
export interface WikiReference {
  id: string | number;
  title: string;
  url?: string;
  description?: string;
  createTime?: string;
}

/** 版本历史 */
export interface WikiVersion {
  id: string | number;
  version: number;
  content: string;
  editorId?: string | number;
  editorName?: string;
  editorAvatar?: string;
  summary?: string;
  createTime?: string;
}

/** 百科分类 */
export interface WikiCategory {
  id: string | number;
  name: string;
  icon?: string;
  count?: number;
  parentId?: string | number;
  children?: WikiCategory[];
}

/** 贡献者 */
export interface WikiContributor {
  id: string | number;
  name: string;
  avatar?: string;
  entryCount: number;
  totalLikes: number;
  rank?: number;
}

/** 创建/编辑词条参数 */
export interface WikiSaveParams {
  id?: string | number;
  entryTitle: string;
  entryContent: string;
  categoryId?: string;
  tags?: string[];
  coverImage?: string;
  references?: Omit<WikiReference, 'id' | 'createTime'>[];
}

/** 搜索建议 */
export interface WikiSuggestion {
  id: string | number;
  keyword: string;
  count?: number;
}

// ============================================================
// Mock 数据生成
// ============================================================

const generateMockWikiList = (params: WikiListParams): { list: WikiItem[]; total: number } => {
  const list: WikiItem[] = [];
  const total = 156;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 12;

  const titles = [
    'Flowable工作流引擎详解',
    'Spring Boot 权威指南',
    'Vue3 企业级最佳实践',
    'PostgreSQL 高性能优化手册',
    'Kubernetes 实战精讲',
    '微服务架构设计模式',
    'Redis 设计与源码分析',
    '分布式系统原理实战',
    'DevOps 落地实践指南',
    '前端工程化进阶之路',
    'MyBatis-Plus 快速入门',
    'Docker Compose 编排实战'
  ];

  const categories = [
    { id: 'technology', name: '技术百科' },
    { id: 'product', name: '产品百科' },
    { id: 'operation', name: '运营百科' },
    { id: 'management', name: '管理百科' },
    { id: 'other', name: '其他' }
  ];

  const editors = ['张三', '李四', '王五', '赵六', '钱七'];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const category = categories[index % categories.length];

    list.push({
      id: `wiki_${index + 1}`,
      entryTitle: titles[index % titles.length],
      entryContent: `这是一篇关于${titles[index % titles.length]}的技术文章，涵盖了核心知识点和最佳实践，适合开发者学习参考。`,
      categoryId: category.id,
      categoryName: category.name,
      tags: ['技术', '实践', '精华'].slice(0, (index % 3) + 1),
      editorId: `user_${(index % 5) + 1}`,
      editorName: editors[index % editors.length],
      editorAvatar: '',
      version: Math.floor(Math.random() * 10) + 1,
      readCount: Math.floor(Math.random() * 10000) + 100,
      favoriteCount: Math.floor(Math.random() * 500) + 10,
      likeCount: Math.floor(Math.random() * 200) + 5,
      rating: 4 + Math.random(),
      createTime: new Date(Date.now() - index * 86400000).toISOString(),
      updateTime: new Date(Date.now() - index * 43200000).toISOString()
    });
  }

  return { list, total };
};

const generateMockWikiDetail = (id: string | number): WikiDetail => ({
  id,
  entryTitle: 'Flowable工作流引擎详解',
  entryContent: '这是一篇关于Flowable工作流引擎的技术文章...',
  fullContent: `<h2>一、Flowable 简介</h2>
<p>Flowable 是一个使用 Java 编写的轻量级业务流程引擎...</p>
<h2>二、核心概念</h2>
<p>Flowable 的核心概念包括：</p>
<ul>
<li>流程定义（Process Definition）</li>
<li>流程实例（Process Instance）</li>
<li>任务（Task）</li>
<li>执行（Execution）</li>
</ul>
<h2>三、部署方式</h2>
<p>Flowable 支持多种部署方式...</p>`,
  categoryId: 'technology',
  categoryName: '技术百科',
  tags: ['Flowable', 'BPMN', 'Java', '工作流'],
  editorId: 'user_1',
  editorName: '张三',
  editorAvatar: '',
  version: 5,
  readCount: 2568,
  favoriteCount: 345,
  likeCount: 128,
  rating: 4.8,
  referenceCount: 3,
  status: 1,
  createTime: '2026-01-15 10:00:00',
  updateTime: '2026-04-01 15:30:00',
  references: [
    { id: 'ref_1', title: 'Flowable 官方文档', url: 'https://flowable.com', description: '官方文档' },
    { id: 'ref_2', title: 'BPMN 2.0 规范', url: 'https://www.omg.org', description: 'OMG规范' }
  ],
  versionHistory: [
    {
      id: 'v_5',
      version: 5,
      content: '最新版本内容...',
      editorName: '张三',
      summary: '补充示例代码',
      createTime: '2026-04-01 15:30:00'
    },
    {
      id: 'v_4',
      version: 4,
      content: '第四版内容...',
      editorName: '李四',
      summary: '优化排版',
      createTime: '2026-03-15 10:00:00'
    }
  ],
  relatedEntries: [
    { id: 'wiki_2', entryTitle: 'Spring Boot 权威指南', categoryName: '技术百科' },
    { id: 'wiki_5', entryTitle: 'Kubernetes 实战精讲', categoryName: '技术百科' }
  ]
});

const generateMockCategories = (): WikiCategory[] => [
  { id: 'all', name: '全部', count: 200 },
  { id: 'technology', name: '技术百科', icon: '💻', count: 80 },
  { id: 'product', name: '产品百科', icon: '📦', count: 40 },
  { id: 'operation', name: '运营百科', icon: '📊', count: 30 },
  { id: 'management', name: '管理百科', icon: '📋', count: 25 },
  { id: 'other', name: '其他', icon: '📚', count: 25 }
];

const generateMockContributors = (): WikiContributor[] => [
  { id: 'u1', name: '张三', avatar: '', entryCount: 25, totalLikes: 580, rank: 1 },
  { id: 'u2', name: '李四', avatar: '', entryCount: 18, totalLikes: 420, rank: 2 },
  { id: 'u3', name: '王五', avatar: '', entryCount: 15, totalLikes: 350, rank: 3 },
  { id: 'u4', name: '赵六', avatar: '', entryCount: 12, totalLikes: 280, rank: 4 },
  { id: 'u5', name: '钱七', avatar: '', entryCount: 10, totalLikes: 220, rank: 5 }
];

// ============================================================
// API 函数
// ============================================================

/**
 * 获取词条列表
 */
export const fetchWikiList = (params: WikiListParams = {}) => {
  return new Promise<{ list: WikiItem[]; total: number }>(resolve => {
    setTimeout(() => {
      resolve(generateMockWikiList(params));
    }, 300);
  });
};

/**
 * 获取词条详情
 */
export const fetchWikiDetail = (id: string | number) => {
  return new Promise<WikiDetail>(resolve => {
    setTimeout(() => {
      resolve(generateMockWikiDetail(id));
    }, 300);
  });
};

/**
 * 获取百科分类
 */
export const fetchWikiCategories = () => {
  return new Promise<WikiCategory[]>(resolve => {
    setTimeout(() => {
      resolve(generateMockCategories());
    }, 200);
  });
};

/**
 * 获取贡献者排行榜
 */
export const fetchWikiContributors = (limit: number = 10) => {
  return new Promise<WikiContributor[]>(resolve => {
    setTimeout(() => {
      resolve(generateMockContributors().slice(0, limit));
    }, 200);
  });
};

/**
 * 创建词条
 */
export const createWiki = (data: WikiSaveParams) => {
  return new Promise<{ id: string | number }>(resolve => {
    setTimeout(() => {
      resolve({ id: `wiki_${Date.now()}` });
    }, 500);
  });
};

/**
 * 更新词条
 */
export const updateWiki = (id: string | number, data: WikiSaveParams) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '更新成功' });
    }, 300);
  });
};

/**
 * 删除词条
 */
export const deleteWiki = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '删除成功' });
    }, 300);
  });
};

/**
 * 收藏词条
 */
export const favoriteWiki = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '收藏成功' });
    }, 200);
  });
};

/**
 * 取消收藏词条
 */
export const unfavoriteWiki = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '取消收藏成功' });
    }, 200);
  });
};

/**
 * 点赞词条
 */
export const likeWiki = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '点赞成功' });
    }, 200);
  });
};

/**
 * 举报词条
 */
export const reportWiki = (id: string | number, reason: string) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '举报成功' });
    }, 300);
  });
};

/**
 * 获取版本历史
 */
export const fetchWikiVersionHistory = (id: string | number) => {
  return new Promise<WikiVersion[]>(resolve => {
    setTimeout(() => {
      resolve(generateMockWikiDetail(id).versionHistory || []);
    }, 300);
  });
};

/**
 * 回滚词条版本
 */
export const rollbackWikiVersion = (id: string | number, versionId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '回滚成功' });
    }, 500);
  });
};

/**
 * 搜索词条建议
 */
export const fetchWikiSuggestions = (keyword: string) => {
  return new Promise<WikiSuggestion[]>(resolve => {
    setTimeout(() => {
      const suggestions: WikiSuggestion[] = [
        { id: '1', keyword: 'Flowable', count: 25 },
        { id: '2', keyword: 'Spring Boot', count: 18 },
        { id: '3', keyword: 'Vue3', count: 15 }
      ];
      resolve(suggestions.filter(s => s.keyword.includes(keyword)));
    }, 200);
  });
};

/**
 * 获取相关词条
 */
export const fetchRelatedWikis = (id: string | number, limit: number = 5) => {
  return new Promise<WikiItem[]>(resolve => {
    setTimeout(() => {
      const detail = generateMockWikiDetail(id);
      resolve(detail.relatedEntries?.slice(0, limit) || []);
    }, 300);
  });
};

// ============================================================
// 真实后端 API（对接后端时使用）
// ============================================================

/**
 * 获取词条列表 - 真实API
 */
export const fetchWikiListApi = (params: WikiListParams) => {
  return request<{ list: WikiItem[]; total: number }>({
    url: '/admin/wiki/list',
    method: 'get',
    params
  });
};

/**
 * 获取词条详情 - 真实API
 */
export const fetchWikiDetailApi = (id: string | number) => {
  return request<WikiDetail>({
    url: `/admin/wiki/${id}`,
    method: 'get'
  });
};

/**
 * 创建词条 - 真实API
 */
export const createWikiApi = (data: WikiSaveParams) => {
  return request<{ id: string | number }>({
    url: '/admin/wiki',
    method: 'post',
    data
  });
};

/**
 * 更新词条 - 真实API
 */
export const updateWikiApi = (id: string | number, data: WikiSaveParams) => {
  return request({
    url: `/admin/wiki/${id}`,
    method: 'put',
    data
  });
};

/**
 * 删除词条 - 真实API
 */
export const deleteWikiApi = (id: string | number) => {
  return request({
    url: `/admin/wiki/${id}`,
    method: 'delete'
  });
};

/**
 * 收藏词条 - 真实API
 */
export const favoriteWikiApi = (id: string | number) => {
  return request({
    url: `/admin/wiki/${id}/favorite`,
    method: 'post'
  });
};

/**
 * 点赞词条 - 真实API
 */
export const likeWikiApi = (id: string | number) => {
  return request({
    url: `/admin/wiki/${id}/like`,
    method: 'post'
  });
};
