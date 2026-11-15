/**
 * 指标在线动态监测 — 模块共享状态
 *
 * 依赖：data/service.ts、@/types/api/indicator
 * 被依赖：模块全部视图与组件
 * 约束：只存筛选态与数据源状态，**不缓存业务数据**（切视角时避免拿到脏数据）；
 *       version 计数器实现「一写多刷」，与 crms / okr 已验证的模式一致。
 *       放在模块内而非 src/store/modules：本 store 依赖模块自己的 DS 适配层，
 *       全局 store 反向依赖视图会破坏耦合方向。
 */
import { computed, onScopeDispose, ref } from 'vue';
import { defineStore } from 'pinia';
import type { Org } from '@/types/api/indicator';
import { DS } from './data/service';
import type { DsMode } from './data/service';
import { fmtNow } from './utils';

function flatten(list: Org[]): Org[] {
  return list.flatMap(o => [o, ...(o.children ? flatten(o.children) : [])]);
}

export const useIndicatorStore = defineStore('indicator', () => {
  /** 当前视角：HQ=集团总部，其余为二级/三级单位 */
  const unitId = ref('HQ');

  /** 全局搜索关键词（列表类页面共享） */
  const keyword = ref('');

  /** 数据版本号：bump 后所有页面 watch 刷新 */
  const version = ref(0);

  /** 最近一次取数完成时间，显示在工具条上 */
  const refreshAt = ref(fmtNow());

  /** 组织树：由 DS 提供，接口落地后无需改本 store */
  const orgs = ref<Org[]>([]);

  const dsMode = ref<DsMode>(DS.mode);
  const fallback = ref(DS.fallback);
  const favorites = ref<string[]>([...DS.favorites]);

  const flatOrgs = computed(() => flatten(orgs.value));

  const unitName = computed(() => flatOrgs.value.find(o => o.id === unitId.value)?.name ?? '集团总部');

  /** 集团视角看全部二级单位，单位视角只看自己 */
  const isGroup = computed(() => unitId.value === 'HQ');

  // 退订函数要保留：store 重建（HMR / 测试）时旧的监听器要释放，否则闭包一直持有旧 ref
  const offFallback = DS.onFallbackChange(on => {
    fallback.value = on;
  });
  onScopeDispose(() => {
    offFallback();
  });

  function bump() {
    version.value += 1;
    refreshAt.value = fmtNow();
  }

  /**
   * 只更新刷新时间，不动 version。
   * 20261115-chenweihua：视图 watch(version) 触发取数，取数结束若调 bump 会再次触发自己 → 死循环。
   */
  function touch() {
    refreshAt.value = fmtNow();
  }

  function setUnit(next: string) {
    unitId.value = next;
    bump();
  }

  function setKeyword(next: string) {
    keyword.value = next;
    bump();
  }

  function setDsMode(next: DsMode) {
    DS.setMode(next);
    dsMode.value = next;
    fallback.value = false;
    bump();
  }

  async function loadOrgs() {
    orgs.value = await DS.get('orgs');
  }

  async function toggleFavorite(id: string) {
    await DS.mutate('favoriteToggle', { id });
    favorites.value = [...DS.favorites];
  }

  function isFavorite(id: string) {
    return favorites.value.includes(id);
  }

  return {
    unitId,
    keyword,
    version,
    refreshAt,
    orgs,
    flatOrgs,
    unitName,
    isGroup,
    dsMode,
    fallback,
    favorites,
    bump,
    touch,
    setUnit,
    setKeyword,
    setDsMode,
    loadOrgs,
    toggleFavorite,
    isFavorite
  };
});
