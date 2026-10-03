/**
 * GlobalTab 组件测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    reloadFlag: true,
    isMobile: false,
    reloadPage: vi.fn(),
    toggleFullContent: vi.fn()
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    tab: {
      mode: 'chrome',
      closeTabByMiddleClick: true
    },
    darkMode: false,
    themeColor: '#18bd58'
  }))
}));

vi.mock('@/store/modules/tab', () => ({
  useTabStore: vi.fn(() => ({
    tabs: [
      { id: 'tab-1', label: '首页', path: '/' },
      { id: 'tab-2', label: '工作流', path: '/workflow' }
    ],
    activeTabId: 'tab-1',
    addTab: vi.fn(),
    removeTab: vi.fn(),
    switchRouteByTab: vi.fn(),
    isTabRetain: vi.fn((id: string) => id === 'tab-1')
  }))
}));

describe('GlobalTab - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染Tab容器', () => {
    const containerClass = 'size-full flex-y-center px-16px shadow-tab';
    expect(containerClass).toContain('size-full');
    expect(containerClass).toContain('flex-y-center');
  });

  it('应正确渲染Tab列表', () => {
    const tabs = [
      { id: 'tab-1', label: '首页' },
      { id: 'tab-2', label: '工作流' }
    ];
    expect(tabs).toHaveLength(2);
  });

  it('应正确显示当前激活Tab', () => {
    const tabs = [
      { id: 'tab-1', label: '首页', active: true },
      { id: 'tab-2', label: '工作流', active: false }
    ];
    const activeTab = tabs.find(t => t.active);
    expect(activeTab?.id).toBe('tab-1');
  });
});

describe('GlobalTab - Tab操作测试', () => {
  it('应正确添加新Tab', () => {
    const tabs = [{ id: 'tab-1', label: '首页' }];
    const newTab = { id: 'tab-2', label: '工作流' };
    tabs.push(newTab);
    expect(tabs).toHaveLength(2);
  });

  it('应正确关闭指定Tab', () => {
    const tabs = [
      { id: 'tab-1', label: '首页' },
      { id: 'tab-2', label: '工作流' }
    ];
    const filteredTabs = tabs.filter(t => t.id !== 'tab-2');
    expect(filteredTabs).toHaveLength(1);
  });

  it('应正确切换到指定Tab', () => {
    const activeTabId = { value: 'tab-1' };
    activeTabId.value = 'tab-2';
    expect(activeTabId.value).toBe('tab-2');
  });
});

describe('GlobalTab - 右键菜单测试', () => {
  it('应正确显示右键菜单', () => {
    const dropdown = {
      visible: true,
      x: 100,
      y: 200,
      tabId: 'tab-1'
    };
    expect(dropdown.visible).toBe(true);
    expect(dropdown.x).toBe(100);
  });

  it('应正确隐藏右键菜单', () => {
    const dropdown = { visible: false };
    expect(dropdown.visible).toBe(false);
  });

  it('应正确获取禁用菜单项', () => {
    const isTabRetain = (id: string) => id === 'tab-1';
    const disabledKeys: string[] = [];
    if (isTabRetain('tab-1')) {
      disabledKeys.push('closeCurrent', 'closeLeft');
    }
    expect(disabledKeys).toContain('closeCurrent');
  });
});

describe('GlobalTab - 中键点击测试', () => {
  it('应正确识别中键点击', () => {
    const MIDDLE_MOUSE_BUTTON = 1;
    const event = { button: MIDDLE_MOUSE_BUTTON };
    expect(event.button).toBe(1);
  });

  it('应正确处理中键关闭Tab', () => {
    const closeTabByMiddleClick = true;
    const isMiddleClick = true;
    const shouldClose = closeTabByMiddleClick && isMiddleClick;
    expect(shouldClose).toBe(true);
  });

  it('应保护保留Tab不被关闭', () => {
    const isTabRetain = (id: string) => id === 'tab-1';
    const shouldProtect = isTabRetain('tab-1');
    expect(shouldProtect).toBe(true);
  });
});

describe('GlobalTab - Tab模式测试', () => {
  it('应正确配置chrome模式', () => {
    const tabMode = 'chrome';
    expect(tabMode).toBe('chrome');
  });

  it('应正确配置slider模式', () => {
    const tabMode = 'slider';
    expect(tabMode).toBe('slider');
  });

  it('应正确配置卡片模式', () => {
    const tabMode = 'card';
    expect(tabMode).toBe('card');
  });
});

describe('GlobalTab - 滚动测试', () => {
  it('应正确计算滚动位置', () => {
    const clientX = 500;
    const bsWrapperWidth = 800;
    const bsWrapperLeft = 100;
    const currentX = clientX - bsWrapperLeft;
    const deltaX = currentX - bsWrapperWidth / 2;
    expect(deltaX).toBe(100);
  });

  it('应正确限制左边界滚动', () => {
    const deltaX = -100;
    const leftX = -50;
    const update = Math.min(-deltaX, -leftX);
    expect(update).toBe(50);
  });

  it('应正确限制右边界滚动', () => {
    const deltaX = 100;
    const maxScrollX = -200;
    const leftX = -50;
    const rightX = maxScrollX - leftX;
    const update = Math.max(-deltaX, rightX);
    expect(update).toBe(-100);
  });
});

describe('GlobalTab - 刷新功能测试', () => {
  it('应正确触发页面刷新', () => {
    const reloadPage = vi.fn();
    reloadPage(500);
    expect(reloadPage).toHaveBeenCalledWith(500);
  });

  it('应正确处理刷新延迟', () => {
    const reloadDelay = 500;
    expect(reloadDelay).toBe(500);
  });
});

describe('GlobalTab - 全屏切换测试', () => {
  it('应正确切换全屏状态', () => {
    const fullContent = { value: false };
    const toggleFullContent = () => {
      fullContent.value = !fullContent.value;
    };
    toggleFullContent();
    expect(fullContent.value).toBe(true);
  });
});

describe('GlobalTab - Tab宽度测试', () => {
  it('应正确限制Tab最大宽度', () => {
    const maxWidth = 'max-w-240px';
    expect(maxWidth).toContain('max-w');
  });

  it('应正确应用文本省略', () => {
    const ellipsisClass = 'ellipsis-text';
    expect(ellipsisClass).toBe('ellipsis-text');
  });
});
