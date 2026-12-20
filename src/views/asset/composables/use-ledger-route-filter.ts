/**
 * 依赖：vue、vue-router 类型、../demo（db、assetStatusLabel）、../demo/types。
 * 被依赖：src/views/asset/ledger.vue。
 * 约束：只做「地址栏参数 → 行筛选」，不发请求、不改数据；后台枚举与演示层枚举的归一集中在这里，
 * 页面与其它入口不再各自判断，避免同一参数在不同页面筛出不同结果。
 */
import { computed } from 'vue';
import type { LocationQuery } from 'vue-router';
import { assetStatusLabel, db } from '../demo';
import type { Asset } from '../demo/types';

/** 后台原始状态 REPAIR 在演示层被映射成 MAINT（见 demo/source），两侧统一后再比 */
const STATUS_ALIAS: Record<string, string> = { REPAIR: 'MAINT' };
const normStatus = (value: string): string => STATUS_ALIAS[value] ?? value;

/** 工作台带的是后台使用状态码，台账行里存的是中文，这里换算后再比 */
const USE_STATUS_ALIAS: Record<string, string> = { INUSE: '在用', IDLE: '闲置', STOP: '停用', SEALED: '封存' };
const normUseStatus = (value: string): string => USE_STATUS_ALIAS[value] ?? value;

/**
 * 20261220-chenweihua：工作台图表下钻会带 status / categoryId 过来，必须真的筛，
 * 否则点图表等于什么都没发生。
 */
export function useLedgerRouteFilter(route: { query: LocationQuery }) {
  /** 顶栏全局搜索带进来的关键字（/asset/ledger?q=xxx） */
  const routeKeyword = computed(() => String(route.query.q ?? ''));

  const filteredRows = computed(() => {
    const no = String(route.query.assetNo ?? '');
    const useStatus = normUseStatus(String(route.query.useStatus ?? ''));
    const status = String(route.query.status ?? '');
    const categoryId = String(route.query.categoryId ?? '');
    return db.assets.filter(a => {
      if (no && a.assetNo !== no) return false;
      if (useStatus && a.useStatus !== useStatus) return false;
      if (status && normStatus(a.status) !== normStatus(status)) return false;
      if (categoryId && a.categoryId !== categoryId) return false;
      return true;
    });
  });

  /** 下钻筛选说明：筛选只在已加载的列表内做，不是服务端查询，条数要说清楚 */
  const drillNote = computed(() => {
    const parts: string[] = [];
    const status = String(route.query.status ?? '');
    const categoryId = String(route.query.categoryId ?? '');
    if (status) parts.push(`状态=${assetStatusLabel[normStatus(status) as Asset['status']] ?? status}`);
    if (categoryId) parts.push(`分类=${db.categories.find(c => c.id === categoryId)?.name ?? categoryId}`);
    return parts.length ? `工作台下钻：${parts.join('、')}（在已加载的 ${db.assets.length} 条内筛选）` : '';
  });

  return { routeKeyword, filteredRows, drillNote };
}
