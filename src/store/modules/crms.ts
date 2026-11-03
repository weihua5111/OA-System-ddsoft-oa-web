/**
 * CRM 客户关系管理中台 - Pinia 状态
 *
 * 20261026-chenweihua：
 * - 约 50 个页面共享「数据范围 / 关键词 / 当前客户」筛选态，用 store 而非 provide/inject
 *   （跨路由切换后 inject 会失效）；
 * - version 计数器实现「一写多刷」：任何页面改筛选后 bump()，其余页面 watch 后重取数，
 *   与 okr / collab-task 已验证的模式一致；
 * - 只存筛选态与视图偏好，**不缓存业务数据**，避免切范围时拿到脏数据。
 */
import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import type { CrmDataScope } from '@/types/api/crms';

/**
 * 数据范围。
 *
 * 20261026-chenweihua：直接复用契约里的 {@link CrmDataScope}，不再单独定义一套 ——
 * store 里写 'sub'、契约里写 'subordinate' 时，切到「下属」后端匹配不上，
 * 页面会静默按「我的」返回，看起来像功能没生效。
 */
export type CrmScope = CrmDataScope;

export const useCrmStore = defineStore('crms', () => {
  /** 数据范围：我的 / 下属 / 我协作的 / 公海 / 全部 */
  const scope = ref<CrmScope>('mine');

  /** 关键词（列表类页面共享） */
  const keyword = ref<string>('');

  /** 当前聚焦的客户 ID：客户详情与商机/订单/跟进的新建表单联动 */
  const activeCustomerId = ref<string>('');

  /** 当前聚焦的客户名称（新建子单据时回填 customerName，避免再查一次） */
  const activeCustomerName = ref<string>('');

  /** 数据版本号：bump 后所有页面 watch 刷新 */
  const version = ref<number>(0);

  /** 最近一次写操作的成功文案（store 只存文案，弹提示由页面负责） */
  const lastWriteMessage = ref<string>('');

  /** 当前查询条件对象（直接透传给 service 层） */
  const query = computed(() => ({
    scope: scope.value,
    keyword: keyword.value || undefined
  }));

  /** 切换数据范围并通知所有列表页刷新 */
  function setScope(next: CrmScope): void {
    scope.value = next;
    bump();
  }

  /** 设置关键词并通知所有列表页刷新 */
  function setKeyword(next: string): void {
    keyword.value = next;
    bump();
  }

  /** 聚焦某个客户（详情页与子表联动） */
  function setActiveCustomer(id: string, name?: string): void {
    activeCustomerId.value = id;
    activeCustomerName.value = name ?? '';
    bump();
  }

  /** 清空聚焦客户 */
  function clearActiveCustomer(): void {
    activeCustomerId.value = '';
    activeCustomerName.value = '';
    bump();
  }

  /** 数据版本号 +1，触发各页面重取数 */
  function bump(): void {
    version.value += 1;
  }

  /** 记录一条写操作成功文案 */
  function setLastWriteMessage(message: string): void {
    lastWriteMessage.value = message;
  }

  return {
    scope,
    keyword,
    activeCustomerId,
    activeCustomerName,
    version,
    lastWriteMessage,
    query,
    setScope,
    setKeyword,
    setActiveCustomer,
    clearActiveCustomer,
    bump,
    setLastWriteMessage
  };
});
