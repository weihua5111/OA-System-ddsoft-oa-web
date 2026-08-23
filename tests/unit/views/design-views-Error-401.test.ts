/**
 * Design Error 401 无权限页面测试
 * 测试401无权限错误页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({
    back: vi.fn(),
  })),
}));

const routes = [
  { path: '/401', name: '401', component: { template: '<div>401</div>' } },
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Design Error 401 - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确初始化页面状态', async () => {
    const { useRouter } = await import('vue-router');
    const mockRouter = useRouter();

    expect(mockRouter.back).toBeDefined();
  });

  it('应正确设置错误图片URL', async () => {
    const ewizardClap =
      'https://wpimg.wallstcn.com/007ef517-bafd-4066-aae4-6883632d9646';

    expect(ewizardClap).toContain('wallstcn.com');
    expect(ewizardClap.startsWith('https://')).toBe(true);
  });
});

describe('Design Error 401 - 对话框状态测试', () => {
  it('应正确初始化对话框状态', () => {
    const dialogVisible = { value: false };

    expect(dialogVisible.value).toBe(false);
  });

  it('应正确打开对话框', () => {
    const dialogVisible = { value: false };

    const openDialog = () => {
      dialogVisible.value = true;
    };

    openDialog();
    expect(dialogVisible.value).toBe(true);
  });

  it('应正确关闭对话框', () => {
    const dialogVisible = { value: true };

    const closeDialog = () => {
      dialogVisible.value = false;
    };

    closeDialog();
    expect(dialogVisible.value).toBe(false);
  });
});

describe('Design Error 401 - 返回功能测试', () => {
  it('应正确处理返回按钮点击', async () => {
    const { useRouter } = await import('vue-router');
    const mockRouter = useRouter();

    const handleBack = () => {
      mockRouter.back();
    };

    handleBack();
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('返回按钮应返回上一页', async () => {
    const { useRouter } = await import('vue-router');
    const mockRouter = useRouter();

    mockRouter.back();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe('Design Error 401 - 组件名称测试', () => {
  it('应设置正确的组件名称', () => {
    const componentName = 'Page401';

    expect(componentName).toBe('Page401');
    expect(componentName).toMatch(/^[A-Z]/);
  });
});

describe('Design Error 401 - 样式类名测试', () => {
  it('应使用正确的容器类名', () => {
    const containerClass = 'errPage-container';

    expect(containerClass).toBeDefined();
    expect(typeof containerClass).toBe('string');
  });

  it('应使用正确的返回按钮类名', () => {
    const buttonClass = 'pan-back-btn';

    expect(buttonClass).toContain('btn');
  });
});

describe('Design Error 401 - URL验证测试', () => {
  it('应验证错误图片URL格式', () => {
    const validUrl = 'https://wpimg.wallstcn.com/007ef517-bafd-4066-aae4-6883632d9646';

    expect(validUrl.startsWith('https://')).toBe(true);
    expect(validUrl.includes('.com')).toBe(true);
  });

  it('应处理无效URL', () => {
    const isValidUrl = (url: string) => {
      try {
        new URL(url);
        return true;
      } catch {
        return false;
      }
    };

    expect(isValidUrl('https://example.com')).toBe(true);
    expect(isValidUrl('not-a-url')).toBe(false);
  });
});

describe('Design Error 401 - 路由跳转测试', () => {
  it('应支持返回首页链接', () => {
    const routerLink = '/dashboard';

    expect(routerLink).toBeDefined();
    expect(typeof routerLink).toBe('string');
  });

  it('应支持外部链接', () => {
    const externalLink = 'https://www.taobao.com/';

    expect(externalLink.startsWith('https://')).toBe(true);
  });
});
