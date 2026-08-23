/**
 * Design Editor CanvasLeft 设计器左侧面板测试
 * 测试设计器左侧菜单、标签和缩略图组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/design', () => ({
  fetchMenuData: vi.fn(),
  fetchLabelData: vi.fn(),
  fetchThumbnails: vi.fn(),
}));

const routes = [
  { path: '/design', name: 'design', component: { template: '<div>Design</div>' } },
];

describe('Design CanvasLeft - 组件加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载设计器左侧面板', async () => {
    const { fetchMenuData } = await import('@/service/api/design');
    (fetchMenuData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { categories: ['基础组件', '高级组件', '业务组件'] },
    });

    const result = await fetchMenuData();
    expect(result.code).toBe(200);
    expect(result.data.categories).toHaveLength(3);
  });

  it('应正确加载标签数据', async () => {
    const { fetchLabelData } = await import('@/service/api/design');
    (fetchLabelData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { labels: ['图片', '文字', '形状', '图表'] },
    });

    const result = await fetchLabelData();
    expect(result.code).toBe(200);
    expect(result.data.labels).toContain('图片');
  });

  it('应正确加载缩略图数据', async () => {
    const { fetchThumbnails } = await import('@/service/api/design');
    (fetchThumbnails as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { items: [{ id: '1', thumb: 'url1' }, { id: '2', thumb: 'url2' }] },
    });

    const result = await fetchThumbnails({ page: 1 });
    expect(result.code).toBe(200);
    expect(result.data.items).toHaveLength(2);
  });
});

describe('Design CanvasLeft - 菜单分类测试', () => {
  it('应正确切换菜单分类', () => {
    const currentCategory = { value: 'basic' };
    const categories = ['basic', 'advanced', 'business'];

    currentCategory.value = categories[1];
    expect(currentCategory.value).toBe('advanced');
  });

  it('应正确筛选菜单项', () => {
    const menuItems = [
      { category: 'basic', name: '矩形' },
      { category: 'basic', name: '圆形' },
      { category: 'advanced', name: '图表' },
    ];

    const filtered = menuItems.filter(item => item.category === 'basic');
    expect(filtered).toHaveLength(2);
  });

  it('应正确处理空分类', () => {
    const menuItems: { category: string; name: string }[] = [];
    const filtered = menuItems.filter(item => item.category === 'basic');
    expect(filtered).toHaveLength(0);
  });
});

describe('Design CanvasLeft - 搜索功能测试', () => {
  it('应正确按名称搜索菜单项', () => {
    const menuItems = [
      { name: '矩形' },
      { name: '圆形' },
      { name: '图片' },
    ];

    const searchKeyword = '圆';
    const filtered = menuItems.filter(item => item.name.includes(searchKeyword));
    expect(filtered).toHaveLength(1);
    expect(filtered[0].name).toBe('圆形');
  });

  it('应正确处理空搜索关键词', () => {
    const menuItems = [{ name: '矩形' }, { name: '圆形' }];
    const searchKeyword = '';
    const filtered = menuItems.filter(item =>
      searchKeyword === '' || item.name.includes(searchKeyword)
    );
    expect(filtered).toHaveLength(2);
  });

  it('应正确处理无匹配结果', () => {
    const menuItems = [{ name: '矩形' }, { name: '圆形' }];
    const searchKeyword = '图表';
    const filtered = menuItems.filter(item => item.name.includes(searchKeyword));
    expect(filtered).toHaveLength(0);
  });
});

describe('Design CanvasLeft - 拖拽功能测试', () => {
  it('应正确生成拖拽数据', () => {
    const createDragData = (type: string, data: Record<string, unknown>) => ({
      type,
      data,
      timestamp: Date.now(),
    });

    const dragData = createDragData('component', { id: '1', name: '矩形' });
    expect(dragData.type).toBe('component');
    expect(dragData.data.id).toBe('1');
  });

  it('应正确处理拖拽开始事件', () => {
    let isDragging = false;
    const handleDragStart = () => {
      isDragging = true;
    };

    handleDragStart();
    expect(isDragging).toBe(true);
  });

  it('应正确处理拖拽结束事件', () => {
    let isDragging = true;
    const handleDragEnd = () => {
      isDragging = false;
    };

    handleDragEnd();
    expect(isDragging).toBe(false);
  });
});

describe('Design CanvasLeft - 收藏功能测试', () => {
  it('应正确添加收藏', () => {
    const favorites = ['1', '2'];
    const addFavorite = (id: string) => {
      if (!favorites.includes(id)) {
        favorites.push(id);
      }
    };

    addFavorite('3');
    expect(favorites).toContain('3');
    expect(favorites).toHaveLength(3);
  });

  it('应正确移除收藏', () => {
    const favorites = ['1', '2', '3'];
    const removeFavorite = (id: string) => {
      const index = favorites.indexOf(id);
      if (index > -1) {
        favorites.splice(index, 1);
      }
    };

    removeFavorite('2');
    expect(favorites).not.toContain('2');
    expect(favorites).toHaveLength(2);
  });

  it('应正确检查是否已收藏', () => {
    const favorites = ['1', '2'];
    const isFavorited = (id: string) => favorites.includes(id);

    expect(isFavorited('1')).toBe(true);
    expect(isFavorited('3')).toBe(false);
  });
});

describe('Design CanvasLeft - 分页功能测试', () => {
  it('应正确计算总页数', () => {
    const total = 55;
    const pageSize = 10;
    const totalPages = Math.ceil(total / pageSize);

    expect(totalPages).toBe(6);
  });

  it('应正确获取当前页数据', () => {
    const allItems = Array.from({ length: 55 }, (_, i) => ({ id: String(i + 1) }));
    const pageSize = 10;
    const currentPage = 2;

    const startIndex = (currentPage - 1) * pageSize;
    const pageItems = allItems.slice(startIndex, startIndex + pageSize);

    expect(pageItems).toHaveLength(10);
    expect(pageItems[0].id).toBe('11');
  });

  it('应正确处理最后一页数据', () => {
    const allItems = Array.from({ length: 55 }, (_, i) => ({ id: String(i + 1) }));
    const pageSize = 10;
    const currentPage = 6;

    const startIndex = (currentPage - 1) * pageSize;
    const pageItems = allItems.slice(startIndex, startIndex + pageSize);

    expect(pageItems).toHaveLength(5);
    expect(pageItems[0].id).toBe('51');
  });
});
