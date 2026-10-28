/**
 * 商机详情的数据装载
 *
 * 20261029-chenweihua：
 * - 详情页有 9 个页签对应 9 类关联数据，懒加载：点开哪个拉哪个，首屏只等商机本身；
 * - 「概况信息」页签里就有「联系人动态」（原型的跟进时间轴），
 *   跟进记录与关联订单跟着首屏一起拉，切到「跟进记录」「关联订单」「相关附件」页签直接复用；
 * - 「任务记录」后端查询对象没有 bizId / opportunityId 过滤位，
 *   只能取回一页后在前端过滤，页签里已注明；
 * - 「操作日志」本轮后端没有接口，按约定渲染说明卡而不是画一张空表。
 */
import { ref } from 'vue';
import type { ComputedRef } from 'vue';
import {
  crmContactApi,
  crmExpenseApi,
  crmFollowupApi,
  crmOpportunityApi,
  crmOrderApi,
  crmTaskApi
} from '@/service/api/cmrs';
import type {
  CrmAttachment,
  CrmContact,
  CrmExpense,
  CrmFollowup,
  CrmOpportunity,
  CrmOrder,
  CrmTask
} from '@/types/api/cmrs';

/** 详情页页签 */
export type OpportunityDetailTab =
  'overview' | 'contact' | 'followup' | 'task' | 'order' | 'product' | 'expense' | 'file' | 'log';

/** 单页最多取多少条关联记录 */
const RELATION_PAGE_SIZE = 50;

/** 商机详情的数据与加载动作 */
export function useOpportunityDetail(opportunityId: ComputedRef<string>) {
  const opportunity = ref<CrmOpportunity | null>(null);
  const contact = ref<CrmContact | null>(null);
  const followups = ref<CrmFollowup[]>([]);
  const tasks = ref<CrmTask[]>([]);
  const orders = ref<CrmOrder[]>([]);
  const expenses = ref<CrmExpense[]>([]);
  const attachments = ref<CrmAttachment[]>([]);
  const loading = ref(false);
  const tabLoading = ref(false);
  const loadedTabs = new Set<string>();

  async function loadDetail(): Promise<void> {
    const bizId = opportunityId.value;
    if (!bizId) return;
    loading.value = true;
    try {
      opportunity.value = await crmOpportunityApi.detail(bizId);
      // 20261029-chenweihua：跟进与订单是首屏就要用的（概况页签的联系人动态 / 关联订单），
      // 跟着主单一起取，页面打开即有内容；失败也不影响主单展示。
      await Promise.all([loadFollowups(bizId), loadOrders(bizId)]);
    } catch {
      // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不塞空对象假装有数据。
    } finally {
      loading.value = false;
    }
  }

  /** 跟进记录（概况页签的动态与跟进记录页签共用） */
  async function loadFollowups(bizId: string): Promise<void> {
    const res = await crmFollowupApi.page({
      bizType: 'opportunity',
      bizId,
      pageNum: 1,
      pageSize: RELATION_PAGE_SIZE
    });
    followups.value = res.rows;
    attachments.value = res.rows.flatMap(item => item.attachments ?? []);
  }

  /** 关联订单（概况页签的「关联订单」与关联订单页签共用） */
  async function loadOrders(bizId: string): Promise<void> {
    // 20261026-chenweihua：按商机在后端过滤，不在前端按当前页筛 ——
    // 前端筛只能看到一页，翻页漏掉的订单会被算成「这个商机还没转过单」。
    const res = await crmOrderApi.page({ opportunityId: bizId, pageNum: 1, pageSize: RELATION_PAGE_SIZE });
    orders.value = res.rows;
  }

  /** 按页签懒加载 */
  async function loadTab(tab: OpportunityDetailTab): Promise<void> {
    const bizId = opportunityId.value;
    if (!bizId) return;
    if (tab === 'followup' || tab === 'file' || tab === 'order') {
      // 20261029-chenweihua：这三页签的数据首屏已经拉过，这里只补齐标记。
      loadedTabs.add(tab);
      return;
    }
    if (loadedTabs.has(tab)) return;
    loadedTabs.add(tab);
    tabLoading.value = true;
    try {
      if (tab === 'contact') {
        const contactId = opportunity.value?.contactId;
        contact.value = contactId ? await crmContactApi.detail(contactId) : null;
        return;
      }
      if (tab === 'task') {
        const res = await crmTaskApi.page({ pageNum: 1, pageSize: RELATION_PAGE_SIZE });
        tasks.value = res.rows.filter(item => item.bizType === 'opportunity' && item.bizId === bizId);
        return;
      }
      if (tab === 'expense') {
        const res = await crmExpenseApi.page({ opportunityId: bizId, pageNum: 1, pageSize: RELATION_PAGE_SIZE });
        expenses.value = res.rows;
      }
    } catch {
      // 20261028-chenweihua：失败已冒泡，页签保持空态而不是塞假数据。
    } finally {
      tabLoading.value = false;
    }
  }

  return {
    opportunity,
    contact,
    followups,
    tasks,
    orders,
    expenses,
    attachments,
    loading,
    tabLoading,
    loadDetail,
    loadTab
  };
}
