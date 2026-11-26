import type { Router } from 'vue-router';

/**
 * 20260421-性能优化：IM 运行时懒加载守卫
 * 仅在首次访问 IM 相关路由时触发注册，登录页、首页完全不受影响。
 *
 * 20261125：老设计器（yft-design，src/views/design）已整体下线，
 * 原先在此预热的 /design、/form-design、/form-create、bpmn-editor 分支一并移除，
 * 只保留 IM 懒加载。
 */
let _imLoaded = false;
let _imLoading: Promise<void> | null = null;

async function ensureImLoaded(): Promise<void> {
  if (_imLoaded) {
    return;
  }
  if (!_imLoading) {
    _imLoading = import('@/store')
      .then(({ setupImStore }) => setupImStore())
      .then(() => {
        _imLoaded = true;
      })
      .finally(() => {
        _imLoading = null;
      });
  }
  await _imLoading;
}

export function createDesignGuard(router: Router) {
  router.beforeEach(async to => {
    if (!to.path.startsWith('/im')) {
      return;
    }
    await ensureImLoaded();
  });
}
