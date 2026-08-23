/**
 * Library 知识图书馆模块 API
 * 从 trunk 的 libraryApp 迁移到 soybean-master
 */
import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 图书列表参数 */
export interface BookListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: string;
  author?: string;
  sortBy?: 'rating' | 'hot' | 'new' | 'favorite';
}

/** 图书数据模型 */
export interface BookItem {
  id: string | number;
  bookName: string;
  author: string;
  authorAvatar?: string;
  authorTitle?: string;
  authorBio?: string;
  publisher?: string;
  publishDate?: string;
  description?: string;
  coverUrl?: string;
  rating?: number;
  readCount?: number;
  favoriteCount?: number;
  downloadCount?: number;
  tags?: string[];
  isNew?: boolean;
  categoryId?: string;
  categoryName?: string;
  chapters?: Chapter[];
  createTime?: string;
  updateTime?: string;
}

/** 章节数据模型 */
export interface Chapter {
  id: string | number;
  title: string;
  pageCount?: number;
  duration?: string;
  contentUrl?: string;
  sort?: number;
}

/** 图书分类 */
export interface BookCategory {
  id: string | number;
  name: string;
  icon?: string;
  count?: number;
  parentId?: string | number;
  children?: BookCategory[];
}

/** 编辑推荐 */
export interface EditorRecommend {
  id: string | number;
  bookName: string;
  author: string;
  coverUrl?: string;
  rating?: number;
  reason?: string;
}

/** 热搜词 */
export interface HotSearchWord {
  id: string | number;
  keyword: string;
  count?: number;
  trend?: 'up' | 'down' | 'stable';
}

/** 图书排行项 */
export interface BookRankingItem {
  id: string | number;
  bookName: string;
  author: string;
  coverUrl?: string;
  rating?: number;
  readCount?: number;
  downloadCount?: number;
  favoriteCount?: number;
  rank?: number;
}

/** 创建/编辑图书参数 */
export interface BookSaveParams {
  id?: string | number;
  bookName: string;
  author: string;
  publisher?: string;
  publishDate?: string;
  description?: string;
  coverUrl?: string;
  categoryId?: string;
  tags?: string[];
  chapters?: Omit<Chapter, 'id'>[];
}

/** 文档文件（文库） */
export interface DocFile {
  id: string | number;
  fileName: string;
  title?: string;
  subtitle?: string;
  cover?: string;
  thumbnailPath?: string;
  briefing?: string;
  fileShowNames?: string; // w=word p=ppt x=excel
  fileType?: string;
  path?: string;
  parentPath?: string;
  score?: number;
  download?: number;
  readCount?: number;
  rating?: number;
  createTime?: string;
  label?: string;
}

/** 文档预览参数 */
export interface DocPreviewParams {
  fileId: string | number;
  filePath?: string;
  fileType?: string;
}

// ============================================================
// Mock 数据生成
// ============================================================

const generateMockBookList = (params: BookListParams): { list: BookItem[]; total: number } => {
  const list: BookItem[] = [];
  const total = 156;
  const pageNo = params.pageNo || 1;
  const pageSize = params.pageSize || 12;

  const books = [
    { name: '深入理解Java虚拟机', author: '周志明', desc: '全面深入讲解JVM原理' },
    { name: 'Spring实战第5版', author: 'Craig Walls', desc: 'Spring Boot权威指南' },
    { name: 'Vue.js设计与实现', author: '霍春阳', desc: 'Vue3核心原理剖析' },
    { name: 'Python编程：从入门到实践', author: 'Eric Matthes', desc: 'Python入门经典' },
    { name: '算法导论', author: 'Thomas H. Cormen', desc: '算法领域经典教材' },
    { name: '重构改善既有代码', author: 'Martin Fowler', desc: '代码重构最佳实践' },
    { name: 'Effective Java', author: 'Joshua Bloch', desc: 'Java最佳实践指南' },
    { name: '深入浅出Node.js', author: '朴灵', desc: 'Node.js核心原理' },
    { name: 'MySQL必知必会', author: 'Ben Forta', desc: 'MySQL入门经典' },
    { name: 'Redis设计与实现', author: '黄健宏', desc: 'Redis源码分析' },
    { name: 'Docker容器与容器云', author: '刘待', desc: 'Docker实战指南' },
    { name: 'Kubernetes权威指南', author: '龚正', desc: 'K8s实战精讲' }
  ];

  const categories = [
    { id: 'programming', name: '编程开发', icon: '💻' },
    { id: 'database', name: '数据库', icon: '🗄️' },
    { id: 'algorithm', name: '算法架构', icon: '📊' },
    { id: 'devops', name: '运维部署', icon: '🚀' },
    { id: 'product', name: '产品设计', icon: '🎨' }
  ];

  for (let i = 0; i < pageSize; i++) {
    const index = (pageNo - 1) * pageSize + i;
    if (index >= total) break;

    const book = books[index % books.length];
    const category = categories[index % categories.length];

    list.push({
      id: `book_${index + 1}`,
      bookName: book.name,
      author: book.author,
      authorAvatar: '',
      authorTitle: '资深技术作者',
      authorBio: `《${book.name}》作者，对${category.name}领域有深入研究。`,
      publisher: '机械工业出版社',
      publishDate: '2024-01',
      description: book.desc,
      coverUrl: `https://picsum.photos/300/400?random=${index}`,
      rating: 4 + Math.random() * 0.8,
      readCount: Math.floor(Math.random() * 10000) + 100,
      favoriteCount: Math.floor(Math.random() * 1000) + 50,
      downloadCount: Math.floor(Math.random() * 500) + 20,
      tags: ['热门', '推荐', '精选'].slice(0, (index % 3) + 1),
      isNew: Math.random() > 0.8,
      categoryId: category.id,
      categoryName: category.name,
      createTime: new Date(Date.now() - index * 86400000).toISOString()
    });
  }

  return { list, total };
};

const generateMockBookDetail = (id: string | number): BookItem => ({
  id,
  bookName: '深入理解Java虚拟机',
  author: '周志明',
  authorAvatar: '',
  authorTitle: '资深Java技术专家',
  authorBio: '周志明，资深Java技术专家，对Java虚拟机有深入研究，著有多本技术畅销书。',
  publisher: '机械工业出版社',
  publishDate: '2024-01',
  description: `本书第3版在第2版的基础上做了重大修订，内容更贴近实际。

全书共分为五大部分，围绕内存管理、执行子系统、程序编译与优化、高效并发等核心模块对JVM进行了全面而深入的分析，深刻揭示了JVM的工作原理。`,
  coverUrl: `https://picsum.photos/300/400?random=${id}`,
  rating: 4.8,
  readCount: 15860,
  favoriteCount: 2368,
  downloadCount: 896,
  tags: ['Java', 'JVM', '虚拟机', '后端开发'],
  isNew: false,
  categoryId: 'programming',
  categoryName: '编程开发',
  chapters: generateMockChapters(),
  createTime: '2026-01-01 00:00:00'
});

const generateMockChapters = (): Chapter[] => {
  const chapterNames = [
    '第一章：走近Java',
    '第二章：Java内存区域与内存溢出异常',
    '第三章：垃圾收集器与内存分配策略',
    '第四章：虚拟机性能监控与故障处理工具',
    '第五章：调优案例分析与实战',
    '第六章：类文件结构',
    '第七章：虚拟机类加载机制',
    '第八章：虚拟机字节码执行引擎',
    '第九章：类加载及执行子系统的案例与实战',
    '第十章：前端编译与优化',
    '第十一章：后端编译与优化',
    '第十二章：Java内存模型',
    '第十三章：线程安全与锁优化'
  ];

  return chapterNames.map((title, index) => ({
    id: `chapter_${index + 1}`,
    title,
    pageCount: 15 + Math.floor(Math.random() * 20),
    duration: `${5 + Math.floor(Math.random() * 10)}分钟`,
    contentUrl: `/reader/chapter/${index + 1}`,
    sort: index + 1
  }));
};

const generateMockCategories = (): BookCategory[] => [
  { id: 'all', name: '全部', count: 100 },
  { id: 'programming', name: '编程开发', icon: '💻', count: 45 },
  { id: 'database', name: '数据库', icon: '🗄️', count: 20 },
  { id: 'algorithm', name: '算法架构', icon: '📊', count: 15 },
  { id: 'devops', name: '运维部署', icon: '🚀', count: 10 },
  { id: 'product', name: '产品设计', icon: '🎨', count: 10 }
];

const generateMockEditorRecommend = (): EditorRecommend[] => [
  { id: '1', bookName: '深入理解Java虚拟机', author: '周志明', coverUrl: '', rating: 4.8, reason: 'JVM必读经典' },
  { id: '2', bookName: 'Spring实战', author: 'Craig Walls', coverUrl: '', rating: 4.7, reason: 'Spring入门首选' },
  { id: '3', bookName: 'Vue.js设计与实现', author: '霍春阳', coverUrl: '', rating: 4.9, reason: 'Vue3进阶必读' }
];

const generateMockHotSearch = (): HotSearchWord[] => [
  { id: 1, keyword: 'Java', count: 1256, trend: 'up' },
  { id: 2, keyword: 'Spring', count: 1089, trend: 'stable' },
  { id: 3, keyword: 'Vue', count: 956, trend: 'up' },
  { id: 4, keyword: '分布式', count: 823, trend: 'down' },
  { id: 5, keyword: '微服务', count: 756, trend: 'stable' },
  { id: 6, keyword: 'Python', count: 698, trend: 'up' }
];

// ============================================================
// API 函数（Mock 实现）
// ============================================================

/**
 * 获取图书列表
 */
export const fetchBookList = (params: BookListParams = {}) => {
  return new Promise<{ list: BookItem[]; total: number }>((resolve) => {
    setTimeout(() => {
      resolve(generateMockBookList(params));
    }, 300);
  });
};

/**
 * 获取图书详情
 */
export const fetchBookDetail = (id: string | number) => {
  return new Promise<BookItem>((resolve) => {
    setTimeout(() => {
      resolve(generateMockBookDetail(id));
    }, 300);
  });
};

/**
 * 获取图书分类
 */
export const fetchBookCategories = () => {
  return new Promise<BookCategory[]>((resolve) => {
    setTimeout(() => {
      resolve(generateMockCategories());
    }, 200);
  });
};

/**
 * 获取主编推荐
 */
export const fetchEditorRecommend = (limit: number = 5) => {
  return new Promise<EditorRecommend[]>((resolve) => {
    setTimeout(() => {
      resolve(generateMockEditorRecommend().slice(0, limit));
    }, 200);
  });
};

/**
 * 获取热搜词
 */
export const fetchHotSearchWords = (limit: number = 10) => {
  return new Promise<HotSearchWord[]>((resolve) => {
    setTimeout(() => {
      resolve(generateMockHotSearch().slice(0, limit));
    }, 200);
  });
};

/**
 * 获取图书排行榜
 */
export const fetchBookRanking = (type: 'rating' | 'hot' | 'new' | 'favorite' = 'hot', limit: number = 10) => {
  return new Promise<BookRankingItem[]>((resolve) => {
    setTimeout(() => {
      const list: BookRankingItem[] = [];
      const books = generateMockBookList({ pageSize: limit, sortBy: type });

      books.list.forEach((book, index) => {
        list.push({
          id: book.id,
          bookName: book.bookName,
          author: book.author,
          coverUrl: book.coverUrl,
          rating: book.rating,
          readCount: book.readCount,
          downloadCount: book.downloadCount,
          favoriteCount: book.favoriteCount,
          rank: index + 1
        });
      });

      resolve(list);
    }, 300);
  });
};

/**
 * 收藏图书
 */
export const favoriteBook = (id: string | number) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ code: 0, msg: '收藏成功' });
    }, 200);
  });
};

/**
 * 取消收藏图书
 */
export const unfavoriteBook = (id: string | number) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({ code: 0, msg: '取消收藏成功' });
    }, 200);
  });
};

/**
 * 获取图书章节列表
 */
export const fetchBookChapters = (id: string | number) => {
  return new Promise<Chapter[]>((resolve) => {
    setTimeout(() => {
      resolve(generateMockChapters());
    }, 200);
  });
};

/**
 * 搜索图书建议
 */
export const fetchBookSuggestions = (keyword: string) => {
  return new Promise<string[]>((resolve) => {
    setTimeout(() => {
      const suggestions = ['Java', 'Spring', 'Vue', 'Python', '分布式', '微服务'];
      resolve(suggestions.filter(s => s.includes(keyword)));
    }, 150);
  });
};

// ============================================================
// 真实后端 API（对接后端时使用）
// ============================================================

/**
 * 获取图书列表 - 真实API
 */
export const fetchBookListApi = (params: BookListParams) => {
  return request<{ list: BookItem[]; total: number }>({
    url: '/admin/library/book/list',
    method: 'get',
    params
  });
};

/**
 * 获取图书详情 - 真实API
 */
export const fetchBookDetailApi = (id: string | number) => {
  return request<BookItem>({
    url: `/admin/library/book/${id}`,
    method: 'get'
  });
};

/**
 * 创建图书 - 真实API
 */
export const createBookApi = (data: BookSaveParams) => {
  return request<{ id: string | number }>({
    url: '/admin/library/book',
    method: 'post',
    data
  });
};

/**
 * 更新图书 - 真实API
 */
export const updateBookApi = (id: string | number, data: BookSaveParams) => {
  return request({
    url: `/admin/library/book/${id}`,
    method: 'put',
    data
  });
};

/**
 * 删除图书 - 真实API
 */
export const deleteBookApi = (id: string | number) => {
  return request({
    url: `/admin/library/book/${id}`,
    method: 'delete'
  });
};

/**
 * 收藏图书 - 真实API
 */
export const favoriteBookApi = (id: string | number) => {
  return request({
    url: `/admin/library/book/${id}/favorite`,
    method: 'post'
  });
};

/**
 * 收藏图书 - 真实API
 */
export const unfavoriteBookApi = (id: string | number) => {
  return request({
    url: `/admin/library/book/${id}/favorite`,
    method: 'delete'
  });
};

/**
 * 获取章节内容 - 真实API
 */
export const fetchChapterContentApi = (id: string | number, chapterId: string | number) => {
  return request({
    url: `/admin/library/book/${id}/chapter/${chapterId}`,
    method: 'get'
  });
};

// ============================================================
// 文库文档 API（复用 market.ts 中的 library 相关 API）
// ============================================================

export interface DocFileListParams {
  pageNo?: number;
  pageSize?: number;
  moduleId?: number;
  id?: string;
  lanmu?: string;
  mold?: string;
  title?: string;
  keyword?: string;
  managerAuth?: number;
  volumeSort?: boolean;
  orderBy?: string;
}

/**
 * 获取文档列表
 */
export const fetchDocFileList = (params: DocFileListParams = {}) => {
  return request<{ fileDatas: DocFile[] }>({
    url: '/admin/library/doc/list',
    method: 'get',
    params
  });
};

/**
 * 获取文档详情
 */
export const fetchDocFileDetail = (id: string | number) => {
  return request<DocFile>({
    url: `/admin/library/doc/${id}`,
    method: 'get'
  });
};

/**
 * 获取文档预览URL
 */
export const fetchDocPreviewUrl = (params: DocPreviewParams) => {
  return request<{ previewUrl: string }>({
    url: '/admin/library/doc/preview',
    method: 'get',
    params
  });
};

/**
 * 递增阅读量
 */
export const incrementDocReadCount = (id: string | number) => {
  return request({
    url: `/admin/library/doc/${id}/read`,
    method: 'post'
  });
};

/**
 * 递增下载量
 */
export const incrementDocDownloadCount = (id: string | number) => {
  return request({
    url: `/admin/library/doc/${id}/download`,
    method: 'post'
  });
};
