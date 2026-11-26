import type { Router } from 'vue-router';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';

/**
 * 20260421-性能优化：IM 运行时懒加载守卫
 * 仅在首次访问 IM 相关路由时触发注册，登录页、首页完全不受影响。
 *
 * 20261125：老设计器（yft-design，src/views/design）已整体下线，
 * 原先在此预热的 /design、/form-design、bpmn-editor 分支一并移除。
 *
 * 20261126-chenweihua：/form-create 分支必须保留（上次下线时误删）——
 * 新表单设计器 dataForm.vue 模板里的 <FcDesigner> 是 deferredBootstrap 后台
 * 延迟注册的全局组件，页面自身不等就绪。没有本守卫先 await 注册完成，
 * 进入 /form-create/designer 时组件尚未挂到 app 上，Vue 报
 * 「Failed to resolve component: FcDesigner」且后续注册不会触发重渲染，
 * 设计器永远空白。这里进路由前等 Element Plus + FormCreate 全链装好再放行。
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
    // 20261126-chenweihua：表单设计器依赖全局 FcDesigner，渲染前必须等注册完成
    if (to.path.startsWith('/form-create')) {
      await ensureElementPlusReady();
      return;
    }
    if (!to.path.startsWith('/im')) {
      return;
    }
    await ensureImLoaded();
  });
}
