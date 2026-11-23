/**
 * 市场模块 API（集市应用 / 百科 / 问答）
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

// ============================================================
// 问答社区 API
// ============================================================

/** 问答问题项 */
export interface AnswerQuestion {
  id: string | number;
  questionTitle: string;
  questionContent?: string;
  categoryName?: string;
  categoryId?: string;
  tags?: string[];
  rewardPoints?: number;
  userId?: string | number;
  userName?: string;
  userPhoto?: string;
  readCount?: number;
  answerCount?: number;
  followCount?: number;
  accepted?: boolean;
  isFollowing?: boolean;
  isFavorited?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** 问答回答项 */
export interface AnswerItem {
  id: string | number;
  questionId: string | number;
  answerContent: string;
  userId: string | number;
  userName?: string;
  userPhoto?: string;
  likeCount?: number;
  dislikeCount?: number;
  accepted?: boolean;
  isFavorited?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** 问答用户信息 */
export interface AnswerUser {
  id: string | number;
  userName: string;
  userPhoto?: string;
  domain?: string;
  answerCount?: number;
  acceptedCount?: number;
  acceptedRate?: number;
  totalLikes?: number;
  rank?: number;
}

/** 问答标签 */
export interface AnswerTag {
  id: string | number;
  name: string;
  count?: number;
  color?: string;
}

/** 问答排行项 */
export interface AnswerRankingItem {
  id: string | number;
  type?: 'user' | 'question';
  userId?: string | number;
  userName?: string;
  userPhoto?: string;
  questionId?: string | number;
  questionTitle?: string;
  title?: string;
  answerCount?: number;
  acceptedCount?: number;
  acceptedRate?: number;
  readCount?: number;
  accepted?: boolean;
  score?: number;
}

/** 问答问题列表查询参数 */
export interface AnswerQuestionListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string;
  sortBy?: 'new' | 'hot' | 'unanswered';
  tags?: string[];
  userId?: string | number;
  isMyQuestion?: boolean;
}

/** 问答回答列表查询参数 */
export interface AnswerListParams {
  pageNo?: number;
  pageSize?: number;
  questionId: string | number;
  sortBy?: 'default' | 'likes' | 'time';
  userId?: string | number;
  isMyAnswer?: boolean;
}

/** 创建问题参数 */
export interface CreateQuestionParams {
  categoryId: string;
  title: string;
  content: string;
  tags?: string[];
  rewardPoints?: number;
  isPublic?: boolean;
}

/** 创建回答参数 */
export interface CreateAnswerParams {
  questionId: string | number;
  content: string;
  attachments?: string[];
  isAnonymous?: boolean;
}

/** 问答统计 */
export interface AnswerStats {
  questionCount: number;
  answerCount: number;
  userCount: number;
  acceptedCount: number;
  todayNewQuestions: number;
}

/** Mock问题列表数据 */
const generateMockQuestionList = (params: AnswerQuestionListParams): { list: AnswerQuestion[]; total: number } => {
  const list: AnswerQuestion[] = [];
  const total = 156;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const titles = [
    'Flowable流程引擎如何实现动态表单处理',
    'PostgreSQL 数据库索引优化与实践',
    'Vue3 组件库开发实战经验分享',
    'Spring Boot 微服务架构设计问题',
    'Docker 容器网络配置详解',
    'Kubernetes Pod 调度策略分析',
    'React Hooks 使用最佳实践',
    'TypeScript 类型体操技巧分享',
    '企业数字化转型解决方案',
    'Redis 缓存穿透与雪崩处理'
  ];

  const categories = [
    { id: 'it', name: 'IT技术' },
    { id: 'process', name: '流程引擎' },
    { id: 'product', name: '产品设计' },
    { id: 'operation', name: '运维管理' },
    { id: 'data', name: '数据管理' }
  ];

  const allTags = [
    'JavaScript',
    'Vue',
    'React',
    'TypeScript',
    'Node.js',
    'Java',
    'Spring Boot',
    'Python',
    'Docker',
    'K8s',
    '数字化转型',
    '最佳实践',
    'Redis',
    'MySQL'
  ];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const category = categories[index % categories.length];
    const questionTags = allTags.slice(index % 5, (index % 5) + 3);

    list.push({
      id: `q_${index + 1}`,
      questionTitle: titles[index % titles.length],
      questionContent: `<p>请教一下关于${titles[index % titles.length]}的相关问题...</p>`,
      categoryName: category.name,
      categoryId: category.id,
      tags: questionTags,
      rewardPoints: index % 3 === 0 ? ((index % 5) + 1) * 10 : 0,
      userName: ['张三', '李四', '王五', '赵六'][index % 4],
      userPhoto: '',
      readCount: Math.floor(Math.random() * 5000) + 100,
      answerCount: Math.floor(Math.random() * 20),
      followCount: Math.floor(Math.random() * 100),
      accepted: Math.random() > 0.7,
      createTime: new Date(Date.now() - index * 86400000).toISOString()
    });
  }

  return { list, total };
};

/** Mock回答列表数据 */
const generateMockAnswerList = (params: AnswerListParams): { list: AnswerItem[]; total: number } => {
  const list: AnswerItem[] = [];
  const total = 12;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 10;

  const contents = [
    '根据我的经验，Flowable 提供了 ExecutionListener 和 TaskListener 接口，可以通过实现这些接口来处理动态表单。具体实现方式如下...',
    '关于索引优化，建议先分析慢查询日志，使用 EXPLAIN 命令查看执行计划，然后针对高频查询创建合适的索引。',
    '这个问题需要从多个角度考虑：首先分析业务场景，然后选择合适的技术方案，最后进行性能测试和优化。',
    '动态表单处理的关键是数据模型的灵活设计。建议使用JSON字段存储表单数据，通过反射机制动态解析。'
  ];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    list.push({
      id: `a_${index + 1}`,
      questionId: params.questionId,
      userId: `u_${(index % 4) + 1}`,
      answerContent: contents[index % contents.length],
      userName: ['用户A', '技术专家B', '资深开发C', '架构师D'][index % 4],
      userPhoto: '',
      likeCount: Math.floor(Math.random() * 50),
      dislikeCount: Math.floor(Math.random() * 5),
      accepted: index === 0,
      createTime: new Date(Date.now() - index * 86400000).toISOString()
    });
  }

  return { list, total };
};

/** Mock用户排行数据 */
const generateMockUserRanking = (): AnswerRankingItem[] => {
  const users: AnswerRankingItem[] = [
    {
      id: 'u1',
      type: 'user',
      userName: '用户A',
      userPhoto: '',
      answerCount: 256,
      acceptedCount: 198,
      acceptedRate: 77
    },
    {
      id: 'u2',
      type: 'user',
      userName: '资深开发C',
      userPhoto: '',
      answerCount: 189,
      acceptedCount: 145,
      acceptedRate: 77
    },
    {
      id: 'u3',
      type: 'user',
      userName: '架构师D',
      userPhoto: '',
      answerCount: 145,
      acceptedCount: 102,
      acceptedRate: 70
    },
    {
      id: 'u4',
      type: 'user',
      userName: '技术专家B',
      userPhoto: '',
      answerCount: 120,
      acceptedCount: 85,
      acceptedRate: 71
    },
    {
      id: 'u5',
      type: 'user',
      userName: '运维工程师',
      userPhoto: '',
      answerCount: 98,
      acceptedCount: 78,
      acceptedRate: 80
    },
    {
      id: 'u6',
      type: 'user',
      userName: '前端开发者',
      userPhoto: '',
      answerCount: 89,
      acceptedCount: 65,
      acceptedRate: 73
    },
    {
      id: 'u7',
      type: 'user',
      userName: '后端工程师',
      userPhoto: '',
      answerCount: 76,
      acceptedCount: 52,
      acceptedRate: 68
    },
    {
      id: 'u8',
      type: 'user',
      userName: '数据库管理员',
      userPhoto: '',
      answerCount: 65,
      acceptedCount: 45,
      acceptedRate: 69
    },
    {
      id: 'u9',
      type: 'user',
      userName: 'DevOps工程师',
      userPhoto: '',
      answerCount: 54,
      acceptedCount: 38,
      acceptedRate: 70
    },
    {
      id: 'u10',
      type: 'user',
      userName: '产品经理',
      userPhoto: '',
      answerCount: 45,
      acceptedCount: 32,
      acceptedRate: 71
    }
  ];
  return users;
};

/** Mock问题排行数据 */
const generateMockQuestionRanking = (): AnswerRankingItem[] => {
  const questions: AnswerRankingItem[] = [
    {
      id: 'q1',
      type: 'question',
      questionTitle: 'Flowable流程引擎如何实现动态表单处理',
      answerCount: 15,
      readCount: 2560,
      accepted: true
    },
    {
      id: 'q2',
      type: 'question',
      questionTitle: 'PostgreSQL 数据库索引优化与实践',
      answerCount: 12,
      readCount: 1890,
      accepted: true
    },
    {
      id: 'q3',
      type: 'question',
      questionTitle: 'Vue3 组件库开发实战经验分享',
      answerCount: 10,
      readCount: 1560,
      accepted: false
    },
    {
      id: 'q4',
      type: 'question',
      questionTitle: 'Spring Boot 微服务架构设计问题',
      answerCount: 8,
      readCount: 1230,
      accepted: true
    },
    {
      id: 'q5',
      type: 'question',
      questionTitle: 'Docker 容器网络配置详解',
      answerCount: 7,
      readCount: 980,
      accepted: false
    },
    {
      id: 'q6',
      type: 'question',
      questionTitle: 'Kubernetes Pod 调度策略分析',
      answerCount: 6,
      readCount: 860,
      accepted: true
    },
    {
      id: 'q7',
      type: 'question',
      questionTitle: 'React Hooks 使用最佳实践',
      answerCount: 5,
      readCount: 720,
      accepted: false
    },
    {
      id: 'q8',
      type: 'question',
      questionTitle: 'TypeScript 类型体操技巧分享',
      answerCount: 4,
      readCount: 650,
      accepted: true
    },
    {
      id: 'q9',
      type: 'question',
      questionTitle: '企业数字化转型解决方案',
      answerCount: 4,
      readCount: 580,
      accepted: false
    },
    {
      id: 'q10',
      type: 'question',
      questionTitle: 'Redis 缓存穿透与雪崩处理',
      answerCount: 3,
      readCount: 490,
      accepted: true
    }
  ];
  return questions;
};

/** API函数 */

/** 获取问答统计 */
export const fetchAnswerStats = () => {
  return new Promise<AnswerStats>(resolve => {
    setTimeout(() => {
      resolve({
        questionCount: 1568,
        answerCount: 4235,
        userCount: 856,
        acceptedCount: 1234,
        todayNewQuestions: 28
      });
    }, 200);
  });
};

/** 获取问答问题列表 */
export const fetchAnswerQuestionList = (params: AnswerQuestionListParams = {}) => {
  return new Promise<PageResult<AnswerQuestion>>(resolve => {
    setTimeout(() => {
      const result = generateMockQuestionList(params);
      const pageNo = params.pageNo || 1;
      const pageSize = params.pageSize || 10;
      resolve({
        list: result.list,
        records: result.list,
        total: result.total,
        pageNo,
        pageSize,
        totalPages: Math.ceil(result.total / pageSize)
      });
    }, 300);
  });
};

/** 获取问答问题详情 */
export const fetchAnswerQuestionDetail = (id: string | number) => {
  return new Promise<AnswerQuestion>(resolve => {
    setTimeout(() => {
      resolve({
        id,
        questionTitle: 'Flowable流程引擎如何实现动态表单处理',
        questionContent:
          '<p>请教一下关于Flowable流程引擎中动态表单处理的实现方式。具体需求是：根据不同的流程节点，动态渲染不同的表单字段。</p>',
        categoryName: 'IT技术',
        categoryId: 'it',
        tags: ['Flowable', 'BPMN', 'Java'],
        rewardPoints: 50,
        userName: '张三',
        userPhoto: '',
        readCount: 1256,
        answerCount: 3,
        followCount: 45,
        accepted: false,
        createTime: new Date().toISOString()
      });
    }, 300);
  });
};

/** 创建问答问题 */
export const createAnswerQuestion = (data: CreateQuestionParams) => {
  return new Promise<{ id: string | number }>(resolve => {
    setTimeout(() => {
      resolve({ id: `q_${Date.now()}` });
    }, 500);
  });
};

/** 更新问答问题 */
export const updateAnswerQuestion = (id: string | number, data: Partial<CreateQuestionParams>) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '更新成功' });
    }, 300);
  });
};

/** 删除问答问题 */
export const deleteAnswerQuestion = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '删除成功' });
    }, 300);
  });
};

/** 获取问答回答列表 */
export const fetchAnswerList = (params: AnswerListParams) => {
  return new Promise<{ list: AnswerItem[]; total: number }>(resolve => {
    setTimeout(() => {
      resolve(generateMockAnswerList(params));
    }, 300);
  });
};

/** 创建问答回答 */
export const createAnswer = (data: CreateAnswerParams) => {
  return new Promise<{ id: string | number }>(resolve => {
    setTimeout(() => {
      resolve({ id: `a_${Date.now()}` });
    }, 500);
  });
};

/** 更新问答回答 */
export const updateAnswer = (id: string | number, data: { content: string }) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '更新成功' });
    }, 300);
  });
};

/** 删除问答回答 */
export const deleteAnswer = (id: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '删除成功' });
    }, 300);
  });
};

/** 采纳问答回答 */
export const acceptAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已采纳回答' });
    }, 300);
  });
};

/** 点赞问答回答 */
export const likeAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '点赞成功' });
    }, 200);
  });
};

/** 点踩问答回答 */
export const dislikeAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已点踩' });
    }, 200);
  });
};

/** 收藏问答回答 */
export const favoriteAnswer = (answerId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已收藏' });
    }, 200);
  });
};

/** 收藏问答问题 */
export const favoriteQuestion = (questionId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已收藏' });
    }, 200);
  });
};

/** 关注问答问题 */
export const followQuestion = (questionId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已关注' });
    }, 200);
  });
};

/** 关注问答用户 */
export const followUser = (userId: string | number) => {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, msg: '已关注' });
    }, 200);
  });
};

/** 获取问题排行榜 */
export const fetchQuestionRanking = (type: 'hot' | 'new' = 'hot', limit: number = 10) => {
  return new Promise<AnswerRankingItem[]>(resolve => {
    setTimeout(() => {
      const list = generateMockQuestionRanking();
      resolve(list.slice(0, limit));
    }, 300);
  });
};

/** 获取用户排行榜 */
export const fetchUserRanking = (type: 'accepted' | 'answers' | 'likes' = 'accepted', limit: number = 10) => {
  return new Promise<AnswerRankingItem[]>(resolve => {
    setTimeout(() => {
      const list = generateMockUserRanking();
      if (type === 'answers') {
        list.sort((a, b) => (b.answerCount || 0) - (a.answerCount || 0));
      } else if (type === 'likes') {
        list.sort((a, b) => (b.acceptedCount || 0) - (a.acceptedCount || 0));
      }
      resolve(list.slice(0, limit));
    }, 300);
  });
};

/** 获取热门标签 */
export const fetchAnswerHotTags = (limit: number = 20) => {
  return new Promise<AnswerTag[]>(resolve => {
    setTimeout(() => {
      const tags: AnswerTag[] = [
        { id: 1, name: 'JavaScript', count: 256 },
        { id: 2, name: 'Vue', count: 198 },
        { id: 3, name: 'React', count: 175 },
        { id: 4, name: 'TypeScript', count: 156 },
        { id: 5, name: 'Node.js', count: 134 },
        { id: 6, name: 'Java', count: 123 },
        { id: 7, name: 'Spring Boot', count: 112 },
        { id: 8, name: 'Python', count: 98 },
        { id: 9, name: 'Docker', count: 87 },
        { id: 10, name: 'Kubernetes', count: 76 },
        { id: 11, name: '数字化转型', count: 65 },
        { id: 12, name: '最佳实践', count: 58 },
        { id: 13, name: 'Redis', count: 52 },
        { id: 14, name: 'MySQL', count: 48 },
        { id: 15, name: 'MongoDB', count: 42 }
      ];
      resolve(tags.slice(0, limit));
    }, 200);
  });
};

/** 获取问答达人 */
export const fetchAnswerExperts = (limit: number = 10) => {
  return new Promise<AnswerUser[]>(resolve => {
    setTimeout(() => {
      const users = generateMockUserRanking();
      resolve(
        users.slice(0, limit).map(u => ({
          id: u.id,
          userName: u.userName || '匿名用户',
          userPhoto: u.userPhoto,
          answerCount: u.answerCount,
          acceptedCount: u.acceptedCount,
          acceptedRate: u.acceptedRate
        }))
      );
    }, 200);
  });
};

/** 获取问答分类列表 */
export const fetchAnswerCategoryList = () => {
  return new Promise<AnswerTag[]>(resolve => {
    setTimeout(() => {
      resolve([
        { id: 1, name: '前端开发', count: 120 },
        { id: 2, name: '后端开发', count: 98 },
        { id: 3, name: '数据库', count: 76 },
        { id: 4, name: '运维部署', count: 54 },
        { id: 5, name: '架构设计', count: 43 }
      ]);
    }, 200);
  });
};

/** 兼容旧命名：获取问题列表 */
export const fetchQuestionList = (params: AnswerQuestionListParams = {}) => fetchAnswerQuestionList(params);

/** 兼容旧命名：发布回答 */
export const fetchAnswerReplyPublish = (questionId: string | number, content: string) => {
  return createAnswer({ questionId, content });
};

/** 兼容旧命名：采纳回答 */
export const fetchAnswerAcceptReply = (questionId: string | number, answerId: string | number) => {
  return acceptAnswer(answerId);
};

/** 兼容旧命名：点赞问题 */
export const fetchAnswerQuestionLike = (questionId: string | number) => {
  return favoriteQuestion(questionId);
};

/** 获取我的问答问题列表 */
export const fetchMyAnswerQuestions = (params: AnswerQuestionListParams) => {
  return new Promise<{ list: AnswerQuestion[]; total: number }>(resolve => {
    setTimeout(() => {
      const result = generateMockQuestionList(params);
      resolve(result);
    }, 300);
  });
};

/** 获取我的问答回答列表 */
export const fetchMyAnswers = (params: AnswerListParams) => {
  return new Promise<{ list: AnswerItem[]; total: number }>(resolve => {
    setTimeout(() => {
      const result = generateMockAnswerList(params);
      resolve(result);
    }, 300);
  });
};
