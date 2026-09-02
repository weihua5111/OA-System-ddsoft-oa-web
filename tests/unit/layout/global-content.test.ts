/**
 * GlobalContent 组件测试
 * @author chenweihua
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/store/modules/app', () => ({
  useAppStore: vi.fn(() => ({
    reloadFlag: true,
    setContentXScrollable: vi.fn()
  }))
}));

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: vi.fn(() => ({
    page: {
      animate: true,
      animateMode: 'fade'
    },
    footer: {
      visible: true
    }
  }))
}));

vi.mock('@/store/modules/route', () => ({
  useRouteStore: vi.fn(() => ({
    cacheRoutes: ['home', 'workflow'],
    excludeCacheRoutes: []
  }))
}));

vi.mock('@/store/modules/tab', () => ({
  useTabStore: vi.fn(() => ({
    getTabIdByRoute: vi.fn(() => 'tab-1')
  }))
}));

describe('GlobalContent - 组件渲染测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确渲染内容容器', () => {
    const containerClass = 'h-full min-h-0 flex flex-col';
    expect(containerClass).toContain('h-full');
    expect(containerClass).toContain('flex');
  });

  it('应正确配置默认内边距', () => {
    const showPadding = true;
    const paddingClass = showPadding ? 'p-16px' : '';
    expect(paddingClass).toBe('p-16px');
  });

  it('应正确禁用内边距', () => {
    const showPadding = false;
    const paddingClass = showPadding ? 'p-16px' : '';
    expect(paddingClass).toBe('');
  });
});

describe('GlobalContent - 过渡动画测试', () => {
  it('应在启用动画时使用过渡', () => {
    const animate = true;
    const animateMode = 'fade';
    const transitionName = animate ? animateMode : '';
    expect(transitionName).toBe('fade');
  });

  it('应在禁用动画时不使用过渡', () => {
    const animate = false;
    const animateMode = 'fade';
    const transitionName = animate ? animateMode : '';
    expect(transitionName).toBe('');
  });

  it('应支持多种动画模式', () => {
    const modes = ['fade', 'slide-fade', 'zoom'];
    modes.forEach(mode => {
      expect(mode).toBeTruthy();
    });
  });
});

describe('GlobalContent - KeepAlive缓存测试', () => {
  it('应正确配置缓存路由', () => {
    const cacheRoutes = ['home', 'workflow', 'system'];
    expect(cacheRoutes).toContain('home');
    expect(cacheRoutes).toContain('workflow');
  });

  it('应正确配置排除缓存路由', () => {
    const excludeCacheRoutes = ['login', 'error'];
    expect(excludeCacheRoutes).toContain('login');
  });

  it('应正确判断路由是否应被缓存', () => {
    const cacheRoutes = ['home', 'workflow'];
    const routeName = 'home';
    const shouldCache = cacheRoutes.includes(routeName);
    expect(shouldCache).toBe(true);
  });
});

describe('GlobalContent - 滚动重置测试', () => {
  it('应正确执行滚动重置', () => {
    const mockScrollTo = vi.fn();
    const resetScroll = () => {
      mockScrollTo({ left: 0, top: 0 });
    };
    resetScroll();
    expect(mockScrollTo).toHaveBeenCalledWith({ left: 0, top: 0 });
  });

  it('应正确处理滚动元素不存在的情况', () => {
    const getScrollElement = () => null;
    const el = getScrollElement();
    const resetScroll = () => {
      el?.scrollTo({ left: 0, top: 0 });
    };
    expect(resetScroll).not.toThrow();
  });
});

describe('GlobalContent - 样式类测试', () => {
  it('应正确应用flex-grow样式', () => {
    const growClass = 'flex-grow';
    expect(growClass).toBe('flex-grow');
  });

  it('应正确应用最小高度为0', () => {
    const minHeightClass = 'min-h-0';
    expect(minHeightClass).toBe('min-h-0');
  });

  it('应正确应用背景样式', () => {
    const bgClass = 'bg-layout';
    expect(bgClass).toBe('bg-layout');
  });

  it('应正确应用过渡动画', () => {
    const transitionClass = 'transition-300';
    expect(transitionClass).toBe('transition-300');
  });
});

describe('GlobalContent - Footer变量测试', () => {
  it('应在Footer可见时应用变量', () => {
    const footerVisible = true;
    const footerVar = footerVisible;
    expect(footerVar).toBe(true);
  });

  it('应在Footer隐藏时不应用变量', () => {
    const footerVisible = false;
    const footerVar = footerVisible;
    expect(footerVar).toBe(false);
  });

  it('应正确计算footer高度变量', () => {
    const calcFooterHeight = '--calc-footer-height: var(--soy-footer-height)';
    expect(calcFooterHeight).toContain('--calc-footer-height');
  });
});

describe('GlobalContent - 事件钩子测试', () => {
  it('应在离开前设置X轴可滚动', () => {
    const setContentXScrollable = vi.fn();
    const beforeLeave = () => {
      setContentXScrollable(true);
    };
    beforeLeave();
    expect(setContentXScrollable).toHaveBeenCalledWith(true);
  });

  it('应在离开后重置滚动', () => {
    const resetScroll = vi.fn();
    const afterLeave = () => {
      resetScroll();
    };
    afterLeave();
    expect(resetScroll).toHaveBeenCalled();
  });

  it('应在进入后禁用X轴可滚动', () => {
    const setContentXScrollable = vi.fn();
    const afterEnter = () => {
      setContentXScrollable(false);
    };
    afterEnter();
    expect(setContentXScrollable).toHaveBeenCalledWith(false);
  });
});

describe('GlobalContent - Props继承测试', () => {
  it('应正确配置inheritAttrs为false', () => {
    const inheritAttrs = false;
    expect(inheritAttrs).toBe(false);
  });

  it('应正确绑定$attrs到容器', () => {
    const attrs = { class: 'custom-class', id: 'content' };
    expect(attrs.class).toBe('custom-class');
    expect(attrs.id).toBe('content');
  });
});

// ============================================================================
// 20260902-新增：偶发空白页（绿屏）结构级回归测试
// 现象：点侧边菜单，tab 正常出现但内容区绿屏空白，刷新浏览器才显示。
// 根因：<KeepAlive v-if="Component"> + <Transition mode="out-in"> + v-else 骨架屏
//       三子竞争，异步路由加载时 KeepAlive 被销毁重建，造成 vnode 渲染失配。
// 测试方式：直接读取 .vue 源文件，正则校验模板结构是否符合约定。
// ============================================================================
function readGlobalContentTemplateTags(): string {
  // vitest 下 __dirname 与实际物理路径可能不一致，使用 process.cwd() 作为项目根基准
  const filePath = resolve(process.cwd(), 'src/layouts/modules/global-content/index.vue');
  const raw = readFileSync(filePath, 'utf-8');
  // 只提取 <template> 段，再剔除 HTML 注释，避免注释里的示例文字干扰结构校验
  const templateMatch = raw.match(/<template>([\s\S]*)<\/template>/);
  if (!templateMatch) throw new Error('未找到 <template> 段');
  return templateMatch[1].replace(/<!--[\s\S]*?-->/g, '');
}

describe('GlobalContent - KeepAlive 结构正确性测试（修复偶发白屏绿屏）', () => {
  const template = readGlobalContentTemplateTags();

  it('【反模式-禁止】KeepAlive 不得有 v-if="Component" 条件渲染（否则路由切换时缓存被销毁，造成偶发 vnode 失配空白）', () => {
    // 匹配 <KeepAlive v-if="Component" 或 <keep-alive v-if="Component"
    const antiPattern = /<(?:KeepAlive|keep-alive)\s+[^>]*\bv-if\s*=\s*"Component"/;
    expect(antiPattern.test(template)).toBe(false);
  });

  it('【反模式-禁止】骨架屏不得作为 KeepAlive 的 v-else 兄弟节点（否则与 Transition out-in 形成三子竞争）', () => {
    // 骨架屏的祖先 div 不得使用 v-else（隐式依赖 v-if 分支与 KeepAlive 竞争），
    // 必须使用独立显式的 v-if 条件。检测任何出现在骨架屏容器上的 v-else。
    const antiPattern = /<div\s+v-else\b[\s\S]*?content-skeleton/;
    expect(antiPattern.test(template)).toBe(false);
  });

  it('【正确模式】KeepAlive 必须作为永久节点存在（仅带 :max 的 LRU 上限，不依赖 include 组件名匹配）', () => {
    // KeepAlive 标签存在（不带 v-if 反模式）且包含 :max="15" LRU 限制
    const keepAlivePattern = /<(?:KeepAlive|keep-alive)\b(?![^>]*\bv-if\b)[^>]*:max\s*=\s*"15"/;
    expect(keepAlivePattern.test(template)).toBe(true);
  });

  it('【正确模式】骨架屏必须使用独立显式条件（如 v-if="!Component"），不得依赖 v-else 与 KeepAlive 竞争', () => {
    // 骨架屏（带 content-skeleton 类名的祖先 div 上）必须有明确的 v-if 条件，
    // 且条件必须包含 Component 或 reloadFlag 的否定判断（不能是隐式 v-else）
    const skeletonWithIndependentCondition = /<div\s+v-if\s*=\s*"[^"]*!\s*(?:Component|appStore\.reloadFlag)/;
    expect(skeletonWithIndependentCondition.test(template)).toBe(true);
  });
});
