/**
 * HHY 聚合云市场 API（兼容导出层）
 *
 * 历史背景：《bazaar（应用集市）》页面此前从 `@/service/api/market/hhy` 导入
 * `fetchAppList / fetchAppDetail / fetchAppCategoryList / fetchAppRanking /
 * fetchMarketAppDetail` 等函数；后因 API 统一收敛至 `market/index.ts`
 * （端点 `/hhy/app/*`），旧模块 `market/hhy` 被移除但页面引用未同步更新，
 * 形成本项目预存的导入断链（vite build 因此失败）。
 *
 * 本文件仅做“别名重导出”，不改动任何既有页面：
 * - 保持旧导入路径 `@/service/api/market/hhy` 可用；
 * - 函数语义与端点 1:1 对应 `market/index.ts` 中的实现；
 * - 无任何业务逻辑，后续页面迁移完成后可整体删除本目录。
 */
export {
  /** 应用市场列表：旧名 fetchAppList → 现名 fetchHhyMarketAppList */
  fetchHhyMarketAppList as fetchAppList,
  /** 应用详情：旧名 fetchAppDetail / fetchMarketAppDetail → 现名 fetchHhyMarketAppDetail */
  fetchHhyMarketAppDetail as fetchAppDetail,
  fetchHhyMarketAppDetail as fetchMarketAppDetail,
  /** 应用分类列表（新旧同名） */
  fetchAppCategoryList,
  /** 应用排行榜（新旧同名） */
  fetchAppRanking
} from '@/service/api/market/index';
