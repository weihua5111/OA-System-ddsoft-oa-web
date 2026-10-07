/**
 * 20261007-chenweihua
 * 门户配置与文案 hooks：前台页面取文案/主题的唯一入口。
 *
 * 依赖：store/modules/reservation
 * 被依赖：src/views/_business/reservation/**
 * 约束：页面里禁止出现业务中文文案，一律经 usePortalText()。
 */
import { computed } from 'vue';
import { usePortalStore } from '@/store/modules/reservation';

/** 读门户配置（品牌、形态、首页布局、快捷入口） */
export function usePortalConfig() {
  const store = usePortalStore();
  return {
    config: computed(() => store.config),
    bizForm: computed(() => store.bizForm),
    siteName: computed(() => store.siteName),
    loaded: computed(() => store.loaded),
    loadPortalConfig: store.loadPortalConfig,
    applyPortalTheme: store.applyPortalTheme
  };
}

/**
 * 文案取值：t('action', 'submit') → 配置文案 → bizForm 默认档。
 * status 简写 tStatus('submitted') 直接给订单状态。
 */
export function usePortalText() {
  const store = usePortalStore();
  return {
    t: store.text,
    tStatus: (status: string) => store.text('status', status),
    statusColor: store.statusColor
  };
}
