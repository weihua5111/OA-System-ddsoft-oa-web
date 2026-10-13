/**
 * OKR 目标管理系统 - Pinia 状态
 *
 * 20261010-chenweihua:
 * - 13 个页面共享「当前周期 / 当前团队 / 关键词」筛选态，用 store 而非 provide/inject
 *   （跨路由切换后 inject 会失效）；
 * - version 计数器实现「一写多刷」：任何页面改筛选后 bump()，其余页面 watch 后重取数，
 *   与 collab-task 已验证的模式一致；
 * - 只存筛选态与视图偏好，**不缓存业务数据**，避免切周期时拿到脏数据。
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

/** 默认周期：2026 Q3（Mock 数据主周期） */
const DEFAULT_CYCLE_ID = 'c1';

export const useOkrStore = defineStore('okr', () => {
  /** 当前周期 ID */
  const cycleId = ref<string>(DEFAULT_CYCLE_ID);

  /** 当前团队 ID；'' 表示全团队 */
  const teamId = ref<string>('');

  /** 关键词（列表类页面共享） */
  const keyword = ref<string>('');

  /** 数据版本号：bump 后所有页面 watch 刷新 */
  const version = ref<number>(0);

  /** 是否已初始化（避免每个页面重复设默认周期） */
  const initialized = ref<boolean>(false);

  /** 🔴 任务完成≠KR 达成的红线条目 ID（仅前端标记，用于统计页提示，不落库） */
  const pendingMetricUpdateKrIds = ref<string[]>([]);

  /**
   * 最近一次写操作的成功文案
   *
   * 20261010-chenweihua:放在 store 而非让页面各自弹 message，是为了让「bump 必达」
   * 这件事没有漏网可能 —— 页面只需 watch 这个字段弹提示，不存在「忘了弹」的写法。
   * store 只存文案不调 UI，渲染仍由页面负责（store 不引 naive-ui）。
   */
  const lastWriteMessage = ref<string>('');

  /** 当前查询条件对象（直接透传给 service 层） */
  const query = computed(() => ({
    cycleId: cycleId.value,
    teamId: teamId.value || undefined,
    keyword: keyword.value || undefined
  }));

  function ensureInitialized(): void {
    if (initialized.value) return;
    initialized.value = true;
  }

  function setCycleId(id: string): void {
    if (cycleId.value === id) return;
    cycleId.value = id;
    bump();
  }

  function setTeamId(id: string): void {
    if (teamId.value === id) return;
    teamId.value = id;
    bump();
  }

  function setKeyword(value: string): void {
    if (keyword.value === value) return;
    keyword.value = value;
    bump();
  }

  /** 重置为默认筛选（周期回 c1、清团队与关键词） */
  function resetQuery(): void {
    cycleId.value = DEFAULT_CYCLE_ID;
    teamId.value = '';
    keyword.value = '';
    bump();
  }

  /** 通知各页面数据已变更 */
  function bump(): void {
    version.value += 1;
  }

  /**
   * 写操作成功后的统一收尾：记录提示文案 + bump。
   *
   * 20261010-chenweihua:🔴 bump 是「一写多刷」的必需环节，不是可选的收尾 ——
   * 13 个页面都靠 watch(() => store.version, load) 重取数，
   * 漏掉 bump 的话新建的数据不会出现在列表里，而用户看到的是「提交成功了但列表没变」，
   * 这是最难自查的一类假成功。收敛成一个函数，是为了让每个调用点都不可能漏。
   */
  function notifyWritten(message: string): void {
    lastWriteMessage.value = message;
    bump();
  }

  /** 标记「任务全完成但 KR 未更新」的 KR（只增标记，不改KR 数值） */
  function markPendingMetricUpdate(krId: string): void {
    if (pendingMetricUpdateKrIds.value.includes(krId)) return;
    pendingMetricUpdateKrIds.value = [...pendingMetricUpdateKrIds.value, krId];
  }

  return {
    cycleId,
    teamId,
    keyword,
    version,
    initialized,
    pendingMetricUpdateKrIds,
    lastWriteMessage,
    query,
    ensureInitialized,
    setCycleId,
    setTeamId,
    setKeyword,
    resetQuery,
    bump,
    notifyWritten,
    markPendingMetricUpdate
  };
});
