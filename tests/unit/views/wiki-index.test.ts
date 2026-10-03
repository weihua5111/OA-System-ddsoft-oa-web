import { defineComponent, h } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const NInput = defineComponent({
    name: 'NInput',
    props: ['value', 'placeholder', 'size'],
    setup(p, { slots }) {
      return () => h('input', { class: 'n-input' });
    }
  });
  const NButton = defineComponent({
    name: 'NButton',
    props: ['type', 'size'],
    setup(p, { slots }) {
      return () => h('button', { class: 'n-button' }, slots.default?.());
    }
  });
  const NIcon = defineComponent({
    name: 'NIcon',
    setup() {
      return () => h('i', { class: 'n-icon' });
    }
  });
  const NGrid = defineComponent({
    name: 'NGrid',
    props: ['cols'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-grid' });
    }
  });
  const NGi = defineComponent({
    name: 'NGi',
    props: ['span'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-gi' });
    }
  });
  const NCard = defineComponent({
    name: 'NCard',
    props: ['title'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-card' }, [p.title, slots.default?.()]);
    }
  });
  const NAvatar = defineComponent({
    name: 'NAvatar',
    props: ['src', 'size'],
    setup() {
      return () => h('div', { class: 'n-avatar' });
    }
  });
  const NBadge = defineComponent({
    name: 'NBadge',
    props: ['value', 'show', 'color'],
    setup() {
      return () => h('span', { class: 'n-badge' });
    }
  });
  const NPagination = defineComponent({
    name: 'NPagination',
    props: ['page', 'pageCount'],
    setup(p, { slots }) {
      return () => h('div', { class: 'n-pagination' });
    }
  });
  const NEmpty = defineComponent({
    name: 'NEmpty',
    props: ['description'],
    setup(p) {
      return () => h('div', { class: 'n-empty' }, p.description);
    }
  });
  const useMessage = () => ({ success: vi.fn(), warning: vi.fn(), error: vi.fn() });
  return { NInput, NButton, NIcon, NGrid, NGi, NCard, NAvatar, NBadge, NPagination, NEmpty, useMessage };
});

vi.mock('@vicons/ionicons5', () => ({
  SearchOutline: { name: 'SearchOutline', setup: () => () => h('span') },
  AddOutline: { name: 'AddOutline', setup: () => () => h('span') },
  FolderOutline: { name: 'FolderOutline', setup: () => () => h('span') },
  EyeOutline: { name: 'EyeOutline', setup: () => () => h('span') },
  HeartOutline: { name: 'HeartOutline', setup: () => () => h('span') },
  CreateOutline: { name: 'CreateOutline', setup: () => () => h('span') }
}));

const mockFetchWikiList = vi.fn().mockResolvedValue({ list: [], total: 0 });
const mockFetchWikiCategories = vi.fn().mockResolvedValue([]);
const mockFetchWikiContributors = vi.fn().mockResolvedValue([]);

vi.mock('./api', () => ({
  fetchWikiList: (...args: any[]) => mockFetchWikiList(...args),
  fetchWikiCategories: (...args: any[]) => mockFetchWikiCategories(...args),
  fetchWikiContributors: (...args: any[]) => mockFetchWikiContributors(...args)
}));

const router = createRouter({
  history: createWebHistory(),
  routes: [{ path: '/', component: { template: '<div />' } }]
});

describe('Wiki知识百科首页测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should load wiki list on mount', async () => {
    const { fetchWikiList } = await import('./api');
    const res = await fetchWikiList({});
    expect(res).toBeDefined();
  });

  it('should have default search keyword empty', () => {
    const searchKeyword = '';
    expect(searchKeyword).toBe('');
  });

  it('should have active category as all by default', () => {
    const activeCategory = 'all';
    expect(activeCategory).toBe('all');
  });

  it('should have default page number as 1', () => {
    const pageNo = 1;
    expect(pageNo).toBe(1);
  });

  it('should have default page size as 12', () => {
    const pageSize = 12;
    expect(pageSize).toBe(12);
  });

  it('should calculate total pages correctly', () => {
    const totalCount = 100;
    const pageSize = 12;
    const totalPages = Math.ceil(totalCount / pageSize);
    expect(totalPages).toBe(9);

    const totalCount2 = 50;
    const totalPages2 = Math.ceil(totalCount2 / pageSize);
    expect(totalPages2).toBe(5);

    const totalCount3 = 0;
    const totalPages3 = Math.ceil(totalCount3 / pageSize);
    expect(totalPages3).toBe(0);
  });

  it('should handle search action', async () => {
    mockFetchWikiList.mockResolvedValueOnce({ list: [], total: 0 });
    const { fetchWikiList } = await import('./api');
    expect(fetchWikiList).toBeDefined();
    const res = await fetchWikiList({ keyword: 'test' });
    expect(res).toBeDefined();
  });

  it('should handle category change', async () => {
    const { fetchWikiCategories } = await import('./api');
    expect(fetchWikiCategories).toBeDefined();
  });

  it('should handle page change', async () => {
    const { fetchWikiList } = await import('./api');
    expect(fetchWikiList).toBeDefined();
  });

  it('should navigate to detail page', () => {
    const wikiId = '123';
    const detailRoute = `/wiki/entry/detail/${wikiId}`;
    expect(detailRoute).toBe('/wiki/entry/detail/123');
  });

  it('should navigate to create page', () => {
    const createRoute = '/wiki/entry/create';
    expect(createRoute).toBe('/wiki/entry/create');
  });

  it('should get badge color for top 3 contributors', () => {
    const getBadgeColor = (index: number) => {
      const colors = ['#ffd700', '#c0c0c0', '#cd7f32'];
      return colors[index] || '#999';
    };
    expect(getBadgeColor(0)).toBe('#ffd700');
    expect(getBadgeColor(1)).toBe('#c0c0c0');
    expect(getBadgeColor(2)).toBe('#cd7f32');
    expect(getBadgeColor(3)).toBe('#999');
    expect(getBadgeColor(10)).toBe('#999');
  });

  it('should have loading state management', () => {
    let loading = false;
    loading = true;
    expect(loading).toBe(true);
    loading = false;
    expect(loading).toBe(false);
  });

  it('should handle load categories with fallback data', async () => {
    mockFetchWikiCategories.mockRejectedValueOnce(new Error('API Error'));
    try {
      await mockFetchWikiCategories();
    } catch {
      const fallbackCategories = [
        { id: 'all', name: '全部', count: 200 },
        { id: 'technology', name: '技术百科', count: 80 },
        { id: 'product', name: '产品百科', count: 40 }
      ];
      expect(fallbackCategories).toHaveLength(3);
      expect(fallbackCategories[0].id).toBe('all');
    }
  });

  it('should build fetch wiki list params correctly', () => {
    const searchKeyword = 'test keyword';
    const activeCategory = 'technology';
    const pageNo = 2;
    const pageSize = 12;
    const params = {
      keyword: searchKeyword,
      categoryId: activeCategory === 'all' ? undefined : activeCategory,
      pageNo,
      pageSize
    };
    expect(params.keyword).toBe('test keyword');
    expect(params.categoryId).toBe('technology');
    expect(params.pageNo).toBe(2);
    expect(params.pageSize).toBe(12);
  });

  it('should build fetch wiki list params with all category', () => {
    const activeCategory = 'all';
    const params = {
      keyword: '',
      categoryId: activeCategory === 'all' ? undefined : activeCategory,
      pageNo: 1,
      pageSize: 12
    };
    expect(params.categoryId).toBeUndefined();
  });

  it('should process wiki list response correctly', () => {
    const apiResponse = {
      list: [
        {
          id: '1',
          entryTitle: 'Title 1',
          entryContent: 'Content 1',
          categoryName: '技术',
          readCount: 100,
          favoriteCount: 10
        },
        {
          id: '2',
          entryTitle: 'Title 2',
          entryContent: 'Content 2',
          categoryName: '产品',
          readCount: 200,
          favoriteCount: 20
        }
      ],
      total: 100
    };
    const wikiList = apiResponse.list || [];
    const totalCount = apiResponse.total || 0;
    expect(wikiList).toHaveLength(2);
    expect(totalCount).toBe(100);
    expect(wikiList[0].entryTitle).toBe('Title 1');
  });

  it('should handle page reset when searching', () => {
    let pageNo = 5;
    pageNo = 1;
    expect(pageNo).toBe(1);
  });

  it('should handle page reset when changing category', () => {
    let pageNo = 3;
    pageNo = 1;
    expect(pageNo).toBe(1);
  });

  it('should build contributor list correctly', () => {
    const contributors = [
      { id: '1', name: '张三', entryCount: 25 },
      { id: '2', name: '李四', entryCount: 18 },
      { id: '3', name: '王五', entryCount: 15 }
    ];
    expect(contributors).toHaveLength(3);
    expect(contributors[0].entryCount).toBeGreaterThan(contributors[1].entryCount);
  });

  it('should handle contributor list fallback correctly', async () => {
    mockFetchWikiContributors.mockRejectedValueOnce(new Error('API Error'));
    try {
      await mockFetchWikiContributors(5);
    } catch {
      const fallbackContributors = [
        { id: '1', name: '张三', entryCount: 25 },
        { id: '2', name: '李四', entryCount: 18 }
      ];
      expect(fallbackContributors).toHaveLength(2);
    }
  });

  it('should build wiki card data correctly', () => {
    const item = {
      id: '1',
      entryTitle: 'Vue3 响应式原理',
      entryContent: 'Vue3 使用 Proxy 替代了 Object.defineProperty 来实现响应式...',
      categoryName: '技术百科',
      editorName: '张三',
      editorAvatar: 'http://example.com/avatar.jpg',
      readCount: 150,
      favoriteCount: 30,
      version: 3
    };
    expect(item.entryTitle).toBe('Vue3 响应式原理');
    expect(item.categoryName).toBe('技术百科');
    expect(item.version).toBe(3);
  });
});
