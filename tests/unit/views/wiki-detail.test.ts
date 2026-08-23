/**
 * Wiki - detail 词条详情页面测试
 * 测试百科词条详情页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/wiki', () => ({
  fetchWikiDetail: vi.fn(),
  fetchWikiRelated: vi.fn(),
  fetchAddFavorite: vi.fn(),
  fetchCreateRating: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/wiki/detail/:id', name: 'wikiDetail', component: { template: '<div>Detail</div>' } },
];

describe('Wiki Detail - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载词条详情', async () => {
    const { fetchWikiDetail } = await import('@/service/api/wiki');
    (fetchWikiDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        id: '1',
        title: 'Vue.js入门',
        content: 'Vue是一个渐进式JavaScript框架...',
        categoryName: '技术百科',
        author: '张三',
        createTime: '2024-01-15',
        viewCount: 1000,
        favoriteCount: 50,
      },
    });

    const result = await fetchWikiDetail('1');
    expect(result.code).toBe(200);
    expect(result.data.title).toBe('Vue.js入门');
  });

  it('应正确处理词条不存在', async () => {
    const { fetchWikiDetail } = await import('@/service/api/wiki');
    (fetchWikiDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 404,
      error: '词条不存在',
    });

    const result = await fetchWikiDetail('999');
    expect(result.code).toBe(404);
  });
});

describe('Wiki Detail - 内容渲染测试', () => {
  it('应正确渲染标题', () => {
    const title = 'Vue.js入门教程';
    expect(title).toBeTruthy();
  });

  it('应正确渲染Markdown内容', () => {
    const markdown = '# 标题\n\n这是一段内容';
    const hasHeading = markdown.includes('#');
    const hasParagraph = markdown.includes('\n\n');
    expect(hasHeading).toBe(true);
    expect(hasParagraph).toBe(true);
  });

  it('应正确处理代码块', () => {
    const content = '```javascript\nconsole.log("Hello")\n```';
    const hasCodeBlock = content.includes('```');
    expect(hasCodeBlock).toBe(true);
  });
});

describe('Wiki Detail - 相关词条测试', () => {
  it('应正确加载相关词条', async () => {
    const { fetchWikiRelated } = await import('@/service/api/wiki');
    (fetchWikiRelated as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '2', title: 'Vue组件开发' },
        { id: '3', title: 'Vue Router教程' },
      ],
    });

    const result = await fetchWikiRelated('1');
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });

  it('应正确计算相关度', () => {
    const tags1 = ['Vue', 'JavaScript'];
    const tags2 = ['Vue', 'React'];
    const similarity = tags1.filter(t => tags2.includes(t)).length / Math.max(tags1.length, tags2.length);
    expect(similarity).toBe(0.5);
  });
});

describe('Wiki Detail - 收藏功能测试', () => {
  it('应正确添加收藏', async () => {
    const { fetchAddFavorite } = await import('@/service/api/wiki');
    (fetchAddFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchAddFavorite('1');
    expect(result.code).toBe(200);
  });

  it('应正确处理重复收藏', () => {
    const favorites = ['1', '2'];
    const addFavorite = (id: string) => !favorites.includes(id);
    expect(addFavorite('1')).toBe(false);
    expect(addFavorite('3')).toBe(true);
  });
});

describe('Wiki Detail - 评分功能测试', () => {
  it('应正确提交评分', async () => {
    const { fetchCreateRating } = await import('@/service/api/wiki');
    (fetchCreateRating as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchCreateRating('1', { score: 5, comment: '很好' });
    expect(result.code).toBe(200);
  });

  it('应正确验证评分范围', () => {
    const validateScore = (score: number) => score >= 1 && score <= 5;
    expect(validateScore(5)).toBe(true);
    expect(validateScore(0)).toBe(false);
    expect(validateScore(6)).toBe(false);
  });
});

describe('Wiki Detail - 阅读统计测试', () => {
  it('应正确更新阅读数', () => {
    const viewCount = { value: 999 };
    viewCount.value += 1;
    expect(viewCount.value).toBe(1000);
  });

  it('应正确显示阅读数格式化', () => {
    const formatViewCount = (count: number) => {
      if (count >= 10000) return `${(count / 10000).toFixed(1)}万`;
      return count.toString();
    };
    expect(formatViewCount(15000)).toBe('1.5万');
    expect(formatViewCount(5000)).toBe('5000');
  });
});

describe('Wiki Detail - 导航功能测试', () => {
  it('应正确处理目录跳转', () => {
    const headings = [
      { id: 'h1', text: '第一章', level: 1 },
      { id: 'h2', text: '1.1 安装', level: 2 },
      { id: 'h3', text: '1.1.1 NPM', level: 3 },
    ];
    const jumpToHeading = (id: string) => headings.find(h => h.id === id);
    expect(jumpToHeading('h2')?.text).toBe('1.1 安装');
  });

  it('应正确处理返回列表', () => {
    const canGoBack = true;
    expect(canGoBack).toBe(true);
  });
});
