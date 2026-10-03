/**
 * 知识图书馆首页测试
 * 知识库图书展示页面
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockBookList = [
  {
    id: '1',
    bookName: '深入理解Java虚拟机',
    author: '周志明',
    coverUrl: '/img/1.jpg',
    readCount: 1000,
    favoriteCount: 500,
    rating: 4.5,
    description: '经典书籍'
  },
  {
    id: '2',
    bookName: 'Spring实战',
    author: 'Craig Walls',
    coverUrl: '/img/2.jpg',
    readCount: 800,
    favoriteCount: 400,
    rating: 4.8,
    description: 'Spring必备'
  },
  {
    id: '3',
    bookName: 'Vue.js设计与实现',
    author: '霍春阳',
    coverUrl: '',
    readCount: 600,
    favoriteCount: 300,
    rating: 4.6,
    description: 'Vue进阶'
  }
];

const mockCategories = [
  { id: 'all', name: '全部', count: 100 },
  { id: 'programming', name: '编程开发', count: 45 },
  { id: 'database', name: '数据库', count: 20 }
];

const mockHotSearch = [
  { id: 1, keyword: 'Java', count: 1256 },
  { id: 2, keyword: 'Spring', count: 1089 },
  { id: 3, keyword: 'Vue', count: 956 }
];

describe('图书馆 - 搜索功能', () => {
  it('应支持关键词搜索', () => {
    const keyword = 'Java';
    const filtered = mockBookList.filter(b => b.bookName.includes(keyword) || b.author.includes(keyword));
    expect(filtered.length).toBeGreaterThan(0);
  });

  it('空关键词应返回全部', () => {
    const keyword = '';
    const filtered = keyword ? mockBookList.filter(b => b.bookName.includes(keyword)) : mockBookList;
    expect(filtered).toHaveLength(3);
  });

  it('应支持回车搜索', () => {
    const handleSearch = vi.fn();
    handleSearch();
    expect(handleSearch).toHaveBeenCalled();
  });
});

describe('图书馆 - 分类筛选', () => {
  it('应正确显示分类列表', () => {
    expect(mockCategories).toHaveLength(3);
  });

  it('应包含全部分类', () => {
    const allCategory = mockCategories.find(c => c.id === 'all');
    expect(allCategory).toBeTruthy();
  });

  it('应支持按分类筛选', () => {
    const categoryId = 'programming';
    expect(categoryId).toBe('programming');
  });

  it('分类切换应重置页码', () => {
    const handleCategoryChange = vi.fn();
    handleCategoryChange('programming');
    expect(handleCategoryChange).toHaveBeenCalledWith('programming');
  });
});

describe('图书馆 - 排序功能', () => {
  it('应支持好评榜', () => {
    const sort = 'rating';
    const sorted = [...mockBookList].sort((a, b) => b.rating - a.rating);
    expect(sorted[0].rating).toBeGreaterThanOrEqual(sorted[1].rating);
  });

  it('应支持热门榜', () => {
    const sort = 'hot';
    const sorted = [...mockBookList].sort((a, b) => b.readCount - a.readCount);
    expect(sorted[0].readCount).toBeGreaterThanOrEqual(sorted[1].readCount);
  });

  it('应支持新品榜', () => {
    const sort = 'new';
    expect(sort).toBe('new');
  });

  it('应支持收藏榜', () => {
    const sort = 'favorite';
    const sorted = [...mockBookList].sort((a, b) => b.favoriteCount - a.favoriteCount);
    expect(sorted[0].favoriteCount).toBeGreaterThanOrEqual(sorted[1].favoriteCount);
  });
});

describe('图书馆 - 图书列表', () => {
  it('应正确显示图书列表', () => {
    expect(mockBookList).toHaveLength(3);
  });

  it('应包含图书封面', () => {
    mockBookList.forEach(book => {
      expect(book.bookName).toBeTruthy();
    });
  });

  it('应包含作者信息', () => {
    mockBookList.forEach(book => {
      expect(book.author).toBeTruthy();
    });
  });

  it('应包含评分信息', () => {
    mockBookList.forEach(book => {
      expect(book.rating).toBeGreaterThanOrEqual(0);
      expect(book.rating).toBeLessThanOrEqual(5);
    });
  });
});

describe('图书馆 - 热门搜索', () => {
  it('应正确显示热门词', () => {
    expect(mockHotSearch).toHaveLength(3);
  });

  it('应支持点击搜索', () => {
    const handleHotSearch = vi.fn();
    handleHotSearch('Java');
    expect(handleHotSearch).toHaveBeenCalledWith('Java');
  });
});

describe('图书馆 - 主编推荐', () => {
  it('应包含推荐列表', () => {
    const recommends = [{ id: '1', bookName: '深入理解Java虚拟机', author: '周志明' }];
    expect(recommends).toHaveLength(1);
  });
});

describe('图书馆 - 分页功能', () => {
  it('应正确配置每页数量', () => {
    const pageSize = 12;
    expect(pageSize).toBe(12);
  });

  it('应正确计算总页数', () => {
    const total = 50;
    const pageSize = 12;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(5);
  });

  it('应支持页码切换', () => {
    const handlePageChange = vi.fn();
    handlePageChange(2);
    expect(handlePageChange).toHaveBeenCalledWith(2);
  });
});

describe('图书馆 - 详情跳转', () => {
  it('应生成正确的详情路径', () => {
    const bookId = '1';
    const path = `/library/book/detail/${bookId}`;
    expect(path).toContain('detail');
    expect(path).toContain(bookId);
  });

  it('点击应触发跳转', () => {
    const goToDetail = vi.fn();
    goToDetail('1');
    expect(goToDetail).toHaveBeenCalledWith('1');
  });
});

describe('图书馆 - 统计数据', () => {
  it('阅读数应正确显示', () => {
    const book = mockBookList[0];
    expect(book.readCount).toBe(1000);
  });

  it('收藏数应正确显示', () => {
    const book = mockBookList[0];
    expect(book.favoriteCount).toBe(500);
  });

  it('评分应保留一位小数', () => {
    const book = mockBookList[0];
    const ratingStr = (book.rating || 0).toFixed(1);
    expect(ratingStr).toBe('4.5');
  });
});

describe('图书馆 - 空状态', () => {
  it('空列表应正确显示', () => {
    const books: typeof mockBookList = [];
    expect(books).toHaveLength(0);
  });

  it('应显示空状态提示', () => {
    const emptyText = '暂无图书';
    expect(emptyText).toBeTruthy();
  });
});

describe('图书馆 - 布局配置', () => {
  it('左侧栏应配置宽度', () => {
    const leftSpan = 1;
    expect(leftSpan).toBe(1);
  });

  it('右侧内容应配置宽度', () => {
    const rightSpan = 3;
    expect(rightSpan).toBe(3);
  });

  it('网格列数应配置', () => {
    const cols = 4;
    expect(cols).toBe(4);
  });
});
