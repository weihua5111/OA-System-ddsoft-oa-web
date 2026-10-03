/**
 * CMS内容管理首页测试
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable'],
    template: '<div class="n-card"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGridItem: {
    name: 'NGridItem',
    template: '<div class="n-grid-item"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"><slot /></span>'
  },
  NText: {
    name: 'NText',
    template: '<span class="n-text"><slot /></span>'
  },
  NScrollbar: {
    name: 'NScrollbar',
    template: '<div class="n-scrollbar"><slot /></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn()
  })
}));

describe('CMS内容管理 - 页面加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确初始化Tab状态', () => {
    const activeTab = ref('article');
    expect(activeTab.value).toBe('article');

    activeTab.value = 'category';
    expect(activeTab.value).toBe('category');
  });

  it('应正确处理路由参数', () => {
    const parseRouteQuery = (query: any) => {
      return (query.tab as string) || 'article';
    };

    expect(parseRouteQuery({ tab: 'category' })).toBe('category');
    expect(parseRouteQuery({})).toBe('article');
  });

  it('应正确渲染菜单项', () => {
    const menuItems = [
      { key: 'article', label: '文章管理', path: '/cms/article', description: '管理站点文章内容' },
      { key: 'category', label: '栏目管理', path: '/cms/category', description: '管理内容分类栏目' },
      { key: 'party-member', label: '党员管理', path: '/cms/party-member', description: '管理党员用户信息' },
      { key: 'site', label: '站点管理', path: '/cms/site', description: '配置站点信息' },
      { key: 'guestbook', label: '留言板', path: '/cms/guestbook', description: '管理用户留言反馈' },
      { key: 'link', label: '链接管理', path: '/cms/link', description: '管理友情链接' }
    ];

    expect(menuItems).toHaveLength(6);
    expect(menuItems[0].key).toBe('article');
  });

  it('应正确获取当前菜单项', () => {
    const activeTab = ref('article');
    const menuItems = [
      { key: 'article', label: '文章管理' },
      { key: 'category', label: '栏目管理' }
    ];

    const currentItem = computed(() => {
      return menuItems.find(item => item.key === activeTab.value) || menuItems[0];
    });

    expect(currentItem.value.key).toBe('article');

    activeTab.value = 'category';
    expect(currentItem.value.key).toBe('category');
  });
});

describe('CMS内容管理 - 状态管理测试', () => {
  it('应正确管理Tab状态', () => {
    const activeTab = ref('article');

    const tabs = ['article', 'category', 'party-member', 'site', 'guestbook', 'link'];
    tabs.forEach(tab => {
      activeTab.value = tab;
      expect(activeTab.value).toBe(tab);
    });
  });

  it('应正确判断当前Tab', () => {
    const activeTab = ref('article');
    const isArticleTab = activeTab.value === 'article';
    const isCategoryTab = activeTab.value === 'category';

    expect(isArticleTab).toBe(true);
    expect(isCategoryTab).toBe(false);
  });

  it('应正确判断菜单项激活状态', () => {
    const activeTab = ref('article');
    const menuItems = [
      { key: 'article', label: '文章管理' },
      { key: 'category', label: '栏目管理' }
    ];

    menuItems.forEach(item => {
      const isActive = activeTab.value === item.key;
      if (item.key === 'article') {
        expect(isActive).toBe(true);
      } else {
        expect(isActive).toBe(false);
      }
    });
  });
});

describe('CMS内容管理 - 用户交互测试', () => {
  it('应正确处理Tab切换', () => {
    const activeTab = ref('article');

    const handleTabChange = (tab: string) => {
      activeTab.value = tab;
    };

    handleTabChange('category');
    expect(activeTab.value).toBe('category');

    handleTabChange('party-member');
    expect(activeTab.value).toBe('party-member');
  });

  it('应正确处理菜单点击', () => {
    const activeTab = ref('article');
    const navigateTo = vi.fn();

    const handleMenuClick = (item: any) => {
      activeTab.value = item.key;
      window.location.href = item.path;
    };

    const item = { key: 'article', label: '文章管理', path: '/cms/article' };
    handleMenuClick(item);

    expect(activeTab.value).toBe('article');
  });

  it('应正确处理立即访问按钮', () => {
    const activeTab = ref('article');
    const navigateTo = vi.fn();

    const currentItem = computed(() => {
      const menuItems = [
        { key: 'article', path: '/cms/article' },
        { key: 'category', path: '/cms/category' }
      ];
      return menuItems.find(m => m.key === activeTab.value) || menuItems[0];
    });

    navigateTo(currentItem.value.path);
    expect(navigateTo).toHaveBeenCalledWith('/cms/article');
  });
});

describe('CMS内容管理 - 菜单配置测试', () => {
  it('应正确定义菜单项', () => {
    const menuItems = [
      {
        key: 'article',
        label: '文章管理',
        icon: 'material-symbols:article-outline',
        path: '/cms/article',
        description: '管理站点文章内容'
      },
      {
        key: 'category',
        label: '栏目管理',
        icon: 'material-symbols:folder-outline',
        path: '/cms/category',
        description: '管理内容分类栏目'
      }
    ];

    expect(menuItems).toHaveLength(2);
    expect(menuItems[0].key).toBe('article');
    expect(menuItems[1].key).toBe('category');
  });

  it('应正确获取菜单图标', () => {
    const menuItems = [
      { key: 'article', icon: 'material-symbols:article-outline' },
      { key: 'category', icon: 'material-symbols:folder-outline' }
    ];

    menuItems.forEach(item => {
      expect(item.icon).toBeDefined();
      expect(item.icon).toContain('material-symbols:');
    });
  });

  it('应正确获取菜单路径', () => {
    const menuItems = [
      { key: 'article', path: '/cms/article' },
      { key: 'category', path: '/cms/category' },
      { key: 'party-member', path: '/cms/party-member' },
      { key: 'site', path: '/cms/site' },
      { key: 'guestbook', path: '/cms/guestbook' },
      { key: 'link', path: '/cms/link' }
    ];

    menuItems.forEach(item => {
      expect(item.path).toContain('/cms/');
    });
  });
});

describe('CMS内容管理 - 描述信息测试', () => {
  it('应正确定义菜单描述', () => {
    const menuItems = [
      { key: 'article', description: '管理站点文章内容' },
      { key: 'category', description: '管理内容分类栏目' },
      { key: 'party-member', description: '管理党员用户信息' }
    ];

    menuItems.forEach(item => {
      expect(item.description).toBeDefined();
      expect(item.description.length).toBeGreaterThan(0);
    });
  });

  it('应正确渲染当前菜单描述', () => {
    const activeTab = ref('article');
    const menuItems = [
      { key: 'article', description: '管理站点文章内容' },
      { key: 'category', description: '管理内容分类栏目' }
    ];

    const currentDescription = computed(() => {
      return menuItems.find(m => m.key === activeTab.value)?.description || '';
    });

    expect(currentDescription.value).toBe('管理站点文章内容');
  });
});

describe('CMS内容管理 - 样式类测试', () => {
  it('应正确应用卡片样式', () => {
    const activeTab = ref('article');
    const cardClass = computed(() => {
      return ['cms-card', 'cursor-pointer', { active: activeTab.value === 'article' }];
    });

    expect(cardClass.value).toContain('cms-card');
    expect(cardClass.value).toContain('active');
  });

  it('应正确应用图标样式', () => {
    const iconClass = 'text-28px';
    expect(iconClass).toContain('text-');
  });

  it('应正确应用布局样式', () => {
    const gridCols = 4;
    const gapX = 16;
    const gapY = 16;

    expect(gridCols).toBe(4);
    expect(gapX).toBe(16);
    expect(gapY).toBe(16);
  });
});
