import type { Router } from 'vue-router';
import { ensureDesignLoaded, ensureImLoaded } from './design';

/**
 * 20260421-性能优化：设计器/IM 模块懒加载守卫
 * 仅在首次访问设计器或 IM 相关路由时触发注册，登录页、首页完全不受影响
 */
export function createDesignGuard(router: Router) {
  router.beforeEach(async (to) => {
    const path = to.path;

    // 设计器相关路由：/design/*, /form-design/*, /form-create/*, /workflow/workflow/bpmn-editor
    const isDesignRoute =
      path.startsWith('/design') ||
      path.startsWith('/form-design') ||
      path.startsWith('/form-create') ||
      path.startsWith('/workflow/workflow/bpmn-editor');

    // IM 相关路由：/im/*
    const isImRoute = path.startsWith('/im');

    if (isDesignRoute) {
      await ensureDesignLoaded();
    }

    if (isImRoute) {
      await ensureImLoaded();
    }
  });
}
