/**
 * 依赖：@/service/request（统一请求层，不新建 axios 实例）、@/types/api/asset-dashboard。
 * 被依赖：src/views/asset/dashboard.vue。
 * 约束：单独成文件、不并入 asset.ts 桶导出——asset.ts 正被并行改动，避免同文件冲突。
 */
import { request as flatRequest } from '@/service/request';
import type { AssetDashboardSummary } from '@/types/api/asset-dashboard';

/** 工作台全量指标聚合，一次往返取回。失败必须抛出，页面不能把 undefined 当空数据渲染。 */
export async function getAssetDashboardSummary(): Promise<AssetDashboardSummary> {
  const res = await flatRequest({ url: '/asset/dashboard/summary', method: 'get' });
  if (res.error) throw res.error;
  return res.data as AssetDashboardSummary;
}
