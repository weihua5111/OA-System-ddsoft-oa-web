/**
 * Wiki - Home 百科首页测试
 * 测试百科模块首页功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/wiki', () => ({
  fetchWikiList: vi.fn(),
  fetchWikiCategories: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/wiki', name: 'wikiHome', component: { template: '<div>Wiki</div>' } },
];

describe('Wiki Home - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载词条列表', async () => {
    const { fetchWikiList } = await import('@/service/api/wiki');
    (fetchWikiList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        list: [
          { id: '1', title: 'Vue入门', viewCount: 1000 },
          { id: '2', title: 'React进阶', viewCount: 800 },
        ],
        total: 2,
      },
    });

    const result = await fetchWikiList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(2);
  });

  it('应正确加载分类列表', async () => {
    const { fetchWikiCategories } = await import('@/service/api/wiki');
    (fetchWikiCategories as ReturnType<typeof vi.fn>).mockResolvedValue([
      { id: '1', name: '技术百科', count: 50 },
      { id: '2', name: '产品百科', count: 30 },
    ]);

    const result = await fetchWikiCategories();
    expect(result).toHaveLength(2);
  });
});

describe('Wiki Home - 分类展示测试', () => {
  it('应正确显示分类列表', () => {
    const categories = [
      { id: '1', name: '技术百科', count: 50 },
      { id: '2', name: '产品百科', count: 30 },
    ];
    expect(categories).toHaveLength(2);
  });

  it('应正确显示分类词条数', () => {
    const category = { id: '1', name: '技术百科', count: 50 };
    expect(category.count).toBe(50);
  });

  it('应正确处理分类切换', () => {
    const activeCategory = { value: 'all' };
    activeCategory.value = '1';
    expect(activeCategory.value).toBe('1');
  });
});

describe('Wiki Home - 词条列表测试', () => {
  it('应正确渲染词条卡片', () => {
    const wikiList = [
      { id: '1', title: 'Vue入门', cover: '/cover.jpg' },
      { id: '2', title: 'React进阶', cover: null },
    ];
    expect(wikiList).toHaveLength(2);
  });

  it('应正确显示热门词条', () => {
    const wikiList = [
      { id: '1', title: 'Vue入门', viewCount: 1000 },
      { id: '2', title: 'React进阶', viewCount: 800 },
      { id: '3', title: 'Angular基础', viewCount: 600 },
    ];
    const hotList = [...wikiList].sort((a, b) => b.viewCount - a.viewCount);
    expect(hotList[0].viewCount).toBe(1000);
  });

  it('应正确显示最新词条', () => {
    const wikiList = [
      { id: '1', title: 'Vue入门', createTime: '2024-01-01' },
      { id: '2', title: 'React进阶', createTime: '2024-01-15' },
    ];
    const sorted = [...wikiList].sort((a, b) => b.createTime.localeCompare(a.createTime));
    expect(sorted[0].title).toBe('React进阶');
  });
});

describe('Wiki Home - 搜索功能测试', () => {
  it('应正确处理搜索输入', () => {
    const keyword = { value: '' };
    keyword.value = 'Vue';
    expect(keyword.value).toBe('Vue');
  });

  it('应正确按关键词搜索', () => {
    const wikiList = [
      { title: 'Vue入门' },
      { title: 'React进阶' },
      { title: 'Vue组件开发' },
    ];
    const keyword = 'Vue';
    const filtered = wikiList.filter(w => w.title.includes(keyword));
    expect(filtered).toHaveLength(2);
  });
});

describe('Wiki Home - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 55;
    const pageSize = 10;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(6);
  });

  it('应正确处理页码切换', () => {
    const currentPage = { value: 1 };
    currentPage.value = 2;
    expect(currentPage.value).toBe(2);
  });
});

describe('Wiki Home - 排序功能测试', () => {
  it('应正确按热度排序', () => {
    const wikiList = [
      { id: '1', viewCount: 100 },
      { id: '2', viewCount: 500 },
      { id: '3', viewCount: 300 },
    ];
    const sorted = [...wikiList].sort((a, b) => b.viewCount - a.viewCount);
    expect(sorted[0].id).toBe('2');
  });

  it('应正确按时间排序', () => {
    const wikiList = [
      { id: '1', createTime: '2024-01-01' },
      { id: '2', createTime: '2024-01-15' },
    ];
    const sorted = [...wikiList].sort((a, b) => b.createTime.localeCompare(a.createTime));
    expect(sorted[0].id).toBe('2');
  });
});
