/**
 * 订单详情的数据装载
 *
 * 20261029-chenweihua：
 * - 11 个页签按需加载：点开哪个拉哪个，首屏只等订单本身；
 * - 「概况信息」页签里就有「订单动态」（原型的跟进时间轴），跟进记录跟着首屏一起拉，
 *   切到「跟进记录」「相关附件」页签时直接复用，不再重复请求；
 * - 回款 / 发票 / 退款 / 费用四张表在后端查询对象里都有 orderId 过滤位，
 *   但前端 DTO 没同步这个字段，这里用本地扩展类型补上（不改契约层文件）；
 * - 工单表没有订单关联字段（只有客户），所以工单按客户取，并在页签里注明。
 */
import { ref } from 'vue';
import type { ComputedRef } from 'vue';
import {
  crmExpenseApi,
  crmFollowupApi,
  crmInvoiceApi,
  crmPaymentApi,
  crmPaymentPlanApi,
  crmRefundApi,
  crmTaskApi,
  crmWorkOrderApi,
  getCrmOrderDetail
} from '@/service/api/crms';
import type {
  CrmApproval,
  CrmApprovalFlow,
  CrmAttachment,
  CrmDocAction,
  CrmExpense,
  CrmExpenseQuery,
  CrmFollowup,
  CrmInvoice,
  CrmInvoiceQuery,
  CrmOrder,
  CrmPayment,
  CrmPaymentPlan,
  CrmPaymentQuery,
  CrmRefund,
  CrmRefundQuery,
  CrmTask,
  CrmWorkOrder
} from '@/types/api/crms';

/** 详情页页签 */
export type OrderDetailTab =
  | 'overview'
  | 'followup'
  | 'task'
  | 'product'
  | 'workOrder'
  | 'payment'
  | 'invoice'
  | 'refund'
  | 'expense'
  | 'file'
  | 'log';

/** 单页最多取多少条关联记录 */
const RELATION_PAGE_SIZE = 50;

/** 后端有、前端 DTO 缺的过滤位 */
interface PaymentListQuery extends CrmPaymentQuery {
  orderId?: string | null;
}

interface InvoiceListQuery extends CrmInvoiceQuery {
  orderId?: string | null;
}

interface RefundListQuery extends CrmRefundQuery {
  orderId?: string | null;
}

interface ExpenseListQuery extends CrmExpenseQuery {
  orderId?: string | null;
}

/** 订单详情的数据与加载动作 */
export function useOrderDetail(orderId: ComputedRef<string>) {
  const order = ref<CrmOrder | null>(null);
  const followups = ref<CrmFollowup[]>([]);
  const tasks = ref<CrmTask[]>([]);
  const workOrders = ref<CrmWorkOrder[]>([]);
  const payments = ref<CrmPayment[]>([]);
  const invoices = ref<CrmInvoice[]>([]);
  const refunds = ref<CrmRefund[]>([]);
  const expenses = ref<CrmExpense[]>([]);
  const plans = ref<CrmPaymentPlan[]>([]);
  const attachments = ref<CrmAttachment[]>([]);
  const loading = ref(false);
  const tabLoading = ref(false);
  const loadedTabs = new Set<string>();

  /**
   * 20261104-chenweihua（BP-04）：服务端算出来的可执行动作。
   *
   * 此前按钮的可用性是本页按状态硬编码的（canEdit / canDelete / canSubmit），
   * 服务端另有一套判定 —— 两边走偏就出现「按钮能点、点了报状态不允许」。
   */
  const actions = ref<CrmDocAction[]>([]);

  /** 20261104-chenweihua（BP-04）：关联审批单（此前要单独发一次审批单请求） */
  const approval = ref<CrmApproval | null>(null);

  /** 20261104-chenweihua（BP-04）：审批动作轨迹（订单动态区的数据源） */
  const flow = ref<CrmApprovalFlow[]>([]);

  async function loadDetail(): Promise<void> {
    const bizId = orderId.value;
    if (!bizId) return;
    loading.value = true;
    try {
      // 20261104-chenweihua（BP-04）：改走统一详情端点 ——
      // 一次给全「订单 + 可执行动作 + 审批单 + 审批轨迹」，
      // 不必再单独查一次审批单（此前是 crmApprovalApi.page 按 bizType+bizId 反查）。
      const detail = await getCrmOrderDetail(bizId);
      order.value = detail.doc as CrmOrder;
      actions.value = detail.actions ?? [];
      approval.value = detail.approval;
      flow.value = detail.flow ?? [];
      // 20261029-chenweihua：跟进与回款计划是首屏就要用的
      // （概况页签的订单动态 / 回款信息段），跟着主单一起取。
      await Promise.all([loadFollowups(bizId), loadPlans(bizId)]);
    } catch {
      // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不塞空对象假装有数据。
    } finally {
      loading.value = false;
    }
  }

  /** 跟进记录（概况页签的动态与跟进记录页签共用） */
  async function loadFollowups(bizId: string): Promise<void> {
    const res = await crmFollowupApi.page({
      bizType: 'order',
      bizId,
      pageNum: 1,
      pageSize: RELATION_PAGE_SIZE
    });
    followups.value = res.rows;
    attachments.value = res.rows.flatMap(item => item.attachments ?? []);
  }

  /**
   * 回款计划（概况页签的「回款信息」段用）。
   *
   * 20261029-chenweihua：回款计划表的查询对象没有 orderId 过滤位，
   * 只能按客户取回一页再按 orderId 过滤 —— 与任务表同一口径，页面上已注明。
   */
  async function loadPlans(bizId: string): Promise<void> {
    const customerId = order.value?.customerId;
    if (!customerId) return;
    const res = await crmPaymentPlanApi.page({ customerId, pageNum: 1, pageSize: RELATION_PAGE_SIZE });
    plans.value = res.rows.filter(item => item.orderId === bizId);
  }

  /**
   * 按页签懒加载。
   *
   * 20261029-chenweihua：force = true 时无视「已加载过」的标记强制重取 ——
   * 页签里批量删除后要重新拉一遍，否则表格上还留着刚删掉的行。
   */
  async function loadTab(tab: OrderDetailTab, force = false): Promise<void> {
    const bizId = orderId.value;
    if (!bizId) return;
    if (tab === 'followup' || tab === 'file') {
      // 20261029-chenweihua：这两页签的数据首屏已经拉过，这里只补齐标记。
      loadedTabs.add(tab);
      return;
    }
    if (!force && loadedTabs.has(tab)) return;
    loadedTabs.add(tab);
    tabLoading.value = true;
    try {
      if (tab === 'task') {
        const res = await crmTaskApi.page({ pageNum: 1, pageSize: RELATION_PAGE_SIZE });
        tasks.value = res.rows.filter(item => item.bizType === 'order' && item.bizId === bizId);
        return;
      }
      if (tab === 'workOrder') {
        const customerId = order.value?.customerId;
        const res = await crmWorkOrderApi.page({ customerId, pageNum: 1, pageSize: RELATION_PAGE_SIZE });
        workOrders.value = res.rows;
        return;
      }
      if (tab === 'payment') {
        const query: PaymentListQuery = { orderId: bizId, pageNum: 1, pageSize: RELATION_PAGE_SIZE };
        const res = await crmPaymentApi.page(query);
        payments.value = res.rows;
        return;
      }
      if (tab === 'invoice') {
        const query: InvoiceListQuery = { orderId: bizId, pageNum: 1, pageSize: RELATION_PAGE_SIZE };
        const res = await crmInvoiceApi.page(query);
        invoices.value = res.rows;
        return;
      }
      if (tab === 'refund') {
        const query: RefundListQuery = { orderId: bizId, pageNum: 1, pageSize: RELATION_PAGE_SIZE };
        const res = await crmRefundApi.page(query);
        refunds.value = res.rows;
        return;
      }
      if (tab === 'expense') {
        const query: ExpenseListQuery = { orderId: bizId, pageNum: 1, pageSize: RELATION_PAGE_SIZE };
        const res = await crmExpenseApi.page(query);
        expenses.value = res.rows;
      }
    } catch {
      // 20261028-chenweihua：失败已冒泡，页签保持空态而不是塞假数据。
    } finally {
      tabLoading.value = false;
    }
  }

  return {
    order,
    followups,
    tasks,
    workOrders,
    payments,
    invoices,
    refunds,
    expenses,
    plans,
    attachments,
    actions,
    approval,
    flow,
    loading,
    tabLoading,
    loadDetail,
    loadTab
  };
}
