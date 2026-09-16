import type { Router } from 'vue-router';
import { preloadDesignerData } from '@/utils/preload';
import { ensureDesignLoaded, ensureImLoaded } from './design';

/**
 * 20260421-性能优化：设计器/IM 模块懒加载守卫
 * 仅在首次访问设计器或 IM 相关路由时触发注册，登录页、首页完全不受影响
 *
 * 20260913-chenweihua-/design/editor* 先放行出骨架，EP/插件注册改由 Editor 内 await，
 * 避免 beforeEach 硬等 Element Plus→FormCreate→Avue 整条链导致长时间白屏。
 */
export function createDesignGuard(router: Router) {
  router.beforeEach(async to => {
    const path = to.path;

    const isDesignRoute =
      path.startsWith('/design') ||
      path.startsWith('/form-design') ||
      path.startsWith('/form-create') ||
      path.startsWith('/workflow/workflow/bpmn-editor');

    const isEditorRoute = path === '/design/editor' || path.startsWith('/design/editor/');

    const isImRoute = path.startsWith('/im');

    if (isDesignRoute) {
      if (isEditorRoute) {
        // 启动注册但不阻塞导航；Editor 挂载前会 await 同一 Promise
        void ensureDesignLoaded();
        // 2026-09-16 chenweihua：一进路由就预取 meta，与骨架/插件注册重叠，缩短首开
        const projectId = typeof to.params.projectId === 'string' ? to.params.projectId : '';
        if (projectId) {
          void preloadDesignerData(projectId);
        }
      } else {
        await ensureDesignLoaded();
      }
    }

    if (isImRoute) {
      await ensureImLoaded();
    }
  });
}
