/**
 * src/router/guard/title.ts 标题守卫逻辑测试
 * 覆盖: createDocumentTitleGuard
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock useTitle
const mockUseTitle = vi.fn();
vi.mock('@vueuse/core', () => ({
  useTitle: (..._args: any[]) => mockUseTitle(..._args)
}));

// Mock $t
vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => `translated:${key}`)
}));

describe('router/guard/title', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseTitle.mockReturnValue('Mock Title');
  });

  it('应注册 afterEach 守卫', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('有 i18nKey 时应使用 $t 翻译', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    const guard = spy.mock.calls[0][0];
    guard({ meta: { i18nKey: 'route.home', title: 'ignored' } });

    expect(mockUseTitle).toHaveBeenCalledWith('translated:route.home');
  });

  it('无 i18nKey 但有 title 时应使用 title', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    const guard = spy.mock.calls[0][0];
    guard({ meta: { title: 'Custom Title' } });

    expect(mockUseTitle).toHaveBeenCalledWith('Custom Title');
  });

  it('无 i18nKey 且无 title 时应传入 undefined', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    const guard = spy.mock.calls[0][0];
    guard({ meta: {} });

    expect(mockUseTitle).toHaveBeenCalledWith(undefined);
  });

  it('meta 为空对象时不应崩溃', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    const guard = spy.mock.calls[0][0];
    expect(() => guard({ meta: {} })).not.toThrow();
  });

  it('meta 严格 undefined 时 guard 会尝试解构导致报错（源码约束：meta 必定存在）', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    const guard = spy.mock.calls[0][0];
    // 源码中 { i18nKey, title } = to.meta，若 meta 不存在则报错
    // 这是源码的预期行为，不需要修改源码，只需验证其行为
    expect(() => guard({})).toThrow();
  });

  it('i18nKey 优先级高于 title', async () => {
    const spy = vi.fn();
    const router: any = { afterEach: spy };

    const { createDocumentTitleGuard } = await import('@/router/guard/title');
    createDocumentTitleGuard(router);

    const guard = spy.mock.calls[0][0];
    guard({ meta: { i18nKey: 'route.home', title: 'ignored' } });

    expect(mockUseTitle).toHaveBeenCalledWith('translated:route.home');
    expect(mockUseTitle).not.toHaveBeenCalledWith('ignored');
  });
});
