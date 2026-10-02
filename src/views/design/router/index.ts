import type { RouteRecordRaw } from 'vue-router';
import { createRouter, createWebHistory } from 'vue-router';
import { getCachedSystemTitle } from '@/views/design/composables/useDesignLoginBootstrap';

type RouteRecordRaw = typeof RouteRecordRaw;

// 20260110-修复：yft-design 专属路由列表（用于 nginx 路由分拨）
// 所有路由统一使用 /design 前缀，开发和生产环境保持一致
// 注意：避免与 trunk 项目路由冲突
// 20260127-修复：新增全局搜索路由
// 20260129-修复：新增我的收藏路由
// 20260322-修复：新增推荐模板详情页路由
// 20260528-修复：新增选择器示例页面路由
export const YFT_DESIGN_ROUTES = [
  '/design/editor',
  '/design/preview',
  '/design/preview/:id',
  '/design/template',
  '/design/template/:id',
  '/design/home',
  '/design/user-template',
  '/design/search',
  '/design/favorites',
  '/design/github',
  '/design/401',
  '/design/404',
  '/design/selector-demo'
];

// 静态路由
export const constantRoutes: RouteRecordRaw[] = [
  // 20260110-修复：yft-design 主页
  {
    path: '/design/home',
    component: () => import('@/views/design/views/Home/index.vue'),
    meta: {
      hidden: true,
      title: 'yft-home'
    }
  },
  {
    path: '/',
    redirect: '/design/editor'
  },
  // 20260110-修复：兼容旧路由，重定向到新路由
  {
    path: '/editor',
    redirect: '/design/editor'
  },
  {
    path: '/preview',
    redirect: '/design/preview'
  },
  {
    path: '/design/editor',
    name: 'editor',
    component: () => import('@/views/design/views/Editor/index.vue'),
    meta: {
      title: 'yft-design'
    }
  },
  {
    path: '/design/preview',
    name: 'preview',
    component: () => import('@/views/design/views/Preview/index.vue'),
    meta: {
      title: 'yft-preview',
      // 20260327-修复：独立预览页：App.vue 登录后不会 replace 离开锚点路由
      standalonePreview: true
    }
  },
  // 2026-09-15 chenweihua：稳定预览链 /design/preview/{页面id}
  {
    path: '/design/preview/:id',
    name: 'preview-id',
    component: () => import('@/views/design/views/Preview/index.vue'),
    meta: {
      title: 'yft-preview',
      standalonePreview: true
    }
  },
  {
    path: '/design/user-template/:id',
    name: 'userTemplateDetail',
    component: () => import('@/views/design/views/UserTemplateDetail/index.vue'),
    meta: {
      title: '模板详情'
    }
  },
  // 20260110-修复：模板页面路由
  {
    path: '/design/template',
    name: 'template',
    component: () => import('@/views/design/views/Home/index.vue'),
    meta: {
      title: 'yft-template'
    }
  },
  // 20260322-修复：推荐模板详情页路由
  {
    path: '/design/template/:id',
    name: 'templateDetail',
    component: () => import('@/views/design/views/TemplateDetail/index.vue'),
    meta: {
      title: '模板详情'
    }
  },
  // 20260127-修复：全局搜索路由
  {
    path: '/design/search',
    name: 'globalSearch',
    component: () => import('@/views/design/views/GlobalSearch/index.vue'),
    meta: {
      title: '统一信息查询门户',
      requiresAuth: true
    }
  },
  // 20260129-修复：我的收藏路由
  {
    path: '/design/favorites',
    name: 'myFavorites',
    component: () => import('@/views/design/views/GlobalSearch/MyFavorites.vue'),
    meta: {
      title: '我的收藏',
      requiresAuth: true
    }
  },
  {
    path: '/design/github',
    component: () => import('@/views/design/views/OAuth/github.vue'),
    meta: {
      title: 'yft-github'
    }
  },
  {
    path: '/design/401',
    component: () => import('@/views/design/views/Error/401.vue'),
    meta: { hidden: true }
  },
  {
    path: '/design/404',
    component: () => import('@/views/design/views/Error/404.vue'),
    meta: { hidden: true }
  },
  // 20260528-修复：选择器组件示例页面
  {
    path: '/design/selector-demo',
    name: 'selectorDemo',
    component: () => import('@/views/design/components/selectors/SelectorDemo.vue'),
    meta: {
      title: '选择器示例',
      hidden: true
    }
  },
  // 20260109-修复：跨项目路由：捕获所有未匹配的路由
  // 在同域名访问时（nginx 代理），未匹配的路由会被 nginx 转发到 trunk
  // 在直接访问（5174 端口）时，显示 404 页面
  {
    path: '/:pathMatch(.*)*',
    name: 'CrossProjectRoute',
    beforeEnter: (to: any, from: any, next: any) => {
      const port = window.location.port;

      // 20260109-修复：同域名访问时（9000/443/80 端口），nginx 会处理路由分拨
      // 如果到达这里，说明 nginx 已经把请求转发到 yft-design，但 yft-design 没有这个路由
      // 这种情况不应该发生，因为 nginx 只会有 yft-design 的路由转发过来
      if (port === '9000' || port === '443' || port === '80' || port === '') {
        console.log(`【跨项目路由】同域名访问，路由 ${to.path} 不存在，显示404`);
        next();
        return;
      }

      // 20260109-修复：直接访问 5174 端口时，显示 404 页面
      console.log(`【跨项目路由】直接访问，路由 ${to.path} 不存在，显示404`);
      next();
    },
    component: () => import('@/views/design/views/Error/404.vue'),
    meta: { hidden: true }
  }
];

/**
 * 创建路由
 */
const router = createRouter({
  history: createWebHistory(),
  routes: constantRoutes,
  // 刷新时，滚动位置重置
  scrollBehavior: () => ({ left: 0, top: 0 })
});

router.beforeResolve((to: any, from: any, next: any) => {
  // 20260111-优先使用后台配置的系统名，如果没有则使用路由 meta.title
  const savedTitle = getCachedSystemTitle();
  if (savedTitle) {
    window.document.title = savedTitle;
  } else if (to.meta.title) {
    window.document.title = to.meta.title;
  }
  next();
});

/**
 * 重置路由
 */
export const resetRouter = () => {
  router.replace({ path: '/' });
};

export default router;
