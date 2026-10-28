import type { App } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { setupVuexCompat } from '../plugins/vuex';
import { resetSetupStore } from './plugins';

/** 唯一的 Pinia 实例（模块级单例） */
const pinia = createPinia();

/** Setup Vue store plugin pinia */
export function setupStore(app: App) {
  pinia.use(resetSetupStore);
  app.use(pinia);
  // 初始化 Vuex 兼容层（$store）
  setupVuexCompat(pinia);
}

/** 导出 pinia 实例，供其他模块使用 */
export { pinia };

/**
 * 20260429-陈伟华-【兼容性导出】useUserStore
 * 说明：部分业务模块（如 projectManagement）期望 userStore.userInfo.id 格式
 * 而 useAuthStore 使用 userInfo.user.id 格式，通过此兼容层统一访问
 */
export { useUserStore } from './plugins/userStoreCompat';

/** useAuthStore 单独导出（需要直接访问认证状态时使用） */
export { useAuthStore } from './modules/auth';

/** 路由与标签页 store 导出（main.ts 需要在 i18n 就绪后按语言刷新菜单/标签页） */
export { useRouteStore } from './modules/route';
export { useTabStore } from './modules/tab';

/** 20261010-chenweihua：OKR 目标管理store（13 个页面共享的周期/团队筛选态） */
export { useOkrStore } from './modules/okr';

/** 20261026-chenweihua：CRM 客户关系管理 store（约 50 个页面共享的数据范围/关键词/当前客户筛选态） */
export { useCrmStore } from './modules/cmrs';

/**
 * 20260421-性能优化：懒加载设计器 store 模块（仅在设计器路由首次访问时调用）
 * 内部动态导入避免入口文件同步依赖重磅 design store
 */
export async function setupDesignStore() {
  const {
    useFabricStore,
    useMainStore,
    useTemplatesStore,
    useSnapshotStore,
    useKeyboardStore,
    useUserStore,
    usePageVersionStore
  } = await import('@/views/design/store');

  useFabricStore();
  useMainStore();
  useTemplatesStore();
  useSnapshotStore();
  useKeyboardStore();
  useUserStore();
  usePageVersionStore();
}

/**
 * 20260421-性能优化：懒加载 IM 运行时（会话列表 + 实时通道）
 * 统一引擎为 systemDesign，不再初始化废弃的 Pinia im store。
 */
export async function setupImStore() {
  const { bootstrapImRuntime } = await import('@/views/_business/im/im/composables/useImBootstrap');
  await bootstrapImRuntime();
}
