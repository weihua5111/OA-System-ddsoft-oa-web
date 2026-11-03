/**
 * 订单详情的动作与弹窗编排
 *
 * 20261029-chenweihua：
 * - index.vue 原来把「数据装载 + 七个状态分支 + 十来个弹窗 + 增删改查」全塞在一起，
 *   撑到 1100 多行；这里把**动作与弹窗**这一坨搬走，
 *   页面只留「取数 → 判状态 → 摆版式 → 派动作」；
 * - 「弹窗按什么字段提交」在 detailModalSubmit.ts，
 *   「记录怎么导出 / 删除」在 detailRecords.ts，这里只管弹窗状态与派发；
 * - 原型的弹窗一律走 detailModalSpecs.ts 的字段定义，页面按 kind 取定义、
 *   提交时按 kind 分发，新增一个弹窗只要加一条定义 + 一个分支。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmOpportunityApi, crmWorkOrderApi } from '@/service/api/crms';
import type {
  CrmApproval,
  CrmAttachment,
  CrmExpense,
  CrmFollowup,
  CrmInvoice,
  CrmOrder,
  CrmPayment,
  CrmPaymentPlan,
  CrmPriority,
  CrmRefund,
  CrmWorkOrder,
  CrmWorkOrderType
} from '@/types/api/crms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { OrderOpportunityOption } from '@/views/crms/order/list/filters';
import { exportOrderRecords, removeOrderRecord, tabOfRecordKind } from './detailRecords';
import { submitOrderModal } from './detailModalSubmit';
import { ORDER_MODAL_SPECS } from './detailModalSpecs';
import type { OrderDetailActions, OrderModalSpec, OrderModalValues } from './detailTypes';
import type { OrderDetailTab } from './useOrderDetail';

/** 动作编排要拿的东西 */
export interface OrderActionOptions {
  /** 订单 id */
  id: { value: string };
  /** 订单 */
  order: { value: CrmOrder | null };
  /** 回款计划 */
  plans: { value: CrmPaymentPlan[] };
  /** 回款单 */
  payments: { value: CrmPayment[] };
  /** 发票 */
  invoices: { value: CrmInvoice[] };
  /** 退款单 */
  refunds: { value: CrmRefund[] };
  /** 费用 */
  expenses: { value: CrmExpense[] };
  /** 工单 */
  workOrders: { value: CrmWorkOrder[] };
  /** 附件 */
  attachments: { value: CrmAttachment[] };
  /** 跟进记录 */
  followups: { value: CrmFollowup[] };
  /** 审批记录 */
  approval: { value: CrmApproval | null };
  /** 重新装载详情 */
  loadDetail: () => Promise<void>;
  /** 重新装载某个页签 */
  loadTab: (tab: OrderDetailTab, force?: boolean) => Promise<void>;
}

/** 订单详情的动作与弹窗 */
export function useOrderDetailActions(options: OrderActionOptions) {
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();

  /* ---------------- 弹窗状态 ---------------- */

  /** 当前打开的通用弹窗 */
  const modalKind = ref('');
  /** 当前通用弹窗的定义 */
  const modalSpec = ref<OrderModalSpec | null>(null);
  /** 发起工单弹窗的字段定义（与通用弹窗各用各的，互不干扰） */
  const workOrderSpec = computed(() => ORDER_MODAL_SPECS.workOrder ?? null);
  /** 通用弹窗是否显示 */
  const modalShow = ref(false);
  /** 提交中 */
  const submitting = ref(false);

  /** 发起工单弹窗 */
  const workOrderShow = ref(false);
  /** 回款计划弹窗 */
  const planShow = ref(false);
  /** 回款计划弹窗的模式 */
  const planMode = ref<'list' | 'generate'>('list');
  /** 评论弹窗 */
  const commentShow = ref(false);
  /** 跟进的详情弹窗 */
  const followupShow = ref(false);
  /** 当前跟进的详情 */
  const followupTarget = ref<CrmFollowup | null>(null);
  /** 费用详情弹窗 */
  const expenseDetailShow = ref(false);
  /** 当前费用记录 */
  const expenseDetailTarget = ref<CrmExpense | null>(null);

  /* ---------------- 下拉选项 ---------------- */

  /** 人员下拉 */
  const userOptions = ref<CrmPickerOption[]>([]);
  /** 客户下拉 */
  const customerOptions = ref<CrmPickerOption[]>([]);
  /** 商机下拉（编辑订单时要选挂在哪个商机下） */
  const opportunityOptions = ref<OrderOpportunityOption[]>([]);
  /** 选项加载中 */
  const optionsLoading = ref(false);

  /* ---------------- 通用弹窗 ---------------- */

  /** 打开一个通用弹窗 */
  function openModal(kind: string): void {
    const spec = ORDER_MODAL_SPECS[kind];
    if (!spec) return;
    modalKind.value = kind;
    modalSpec.value = spec;
    modalShow.value = true;
    if (spec.fields.some(field => field.control === 'person') && !userOptions.value.length) {
      loadOptions().catch(() => undefined);
    }
  }

  /** 从人员下拉里找姓名 */
  function userName(userId: string): string | undefined {
    const option = userOptions.value.find(item => item.value === userId);
    return option?.name ?? option?.label;
  }

  /** 提交通用弹窗 */
  async function submitModal(values: OrderModalValues): Promise<void> {
    submitting.value = true;
    try {
      const done = await submitOrderModal(modalKind.value, values, {
        id: options.id.value,
        order: options.order.value,
        userName,
        success: text => message.success(text),
        info: text => message.info(text),
        warn: text => message.warning(text)
      });
      if (done) {
        modalShow.value = false;
        await options.loadDetail();
      }
    } catch {
      // 20261029-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  /* ---------------- 面板动作 ---------------- */

  /** 「添加」下拉 */
  function add(kind: string): void {
    if (kind === 'workOrder') {
      workOrderShow.value = true;
      if (!userOptions.value.length) loadOptions().catch(() => undefined);
      return;
    }
    openModal(kind);
  }

  /** 导出某张表 */
  function exportRecords(kind: string): void {
    exportOrderRecords(kind, {
      workOrders: options.workOrders.value,
      invoices: options.invoices.value,
      refunds: options.refunds.value,
      expenses: options.expenses.value
    });
  }

  /** 打开某一行 */
  function openRow(kind: string, rowId: string): void {
    if (kind === 'workOrder') {
      router.push({ path: '/crms/work-order/detail', query: { id: rowId } });
      return;
    }
    if (kind === 'payment') {
      router.push('/crms/finance/payment');
      return;
    }
    if (kind === 'invoice') {
      router.push('/crms/finance/invoice');
      return;
    }
    if (kind === 'refund') {
      router.push('/crms/finance/refund');
      return;
    }
    if (kind === 'expense') {
      // 20261029-chenweihua：原型的费用记录行内「详情」开的是「费用详情」浮层，
      // 浮层里有「发起报销」入口 —— 后端有报销单，走报销域的页面。
      expenseDetailTarget.value = options.expenses.value.find(item => item.id === rowId) ?? null;
      expenseDetailShow.value = true;
      return;
    }
    if (kind === 'attachment') {
      const attachment = options.attachments.value.find(item => item.id === rowId);
      if (attachment?.url) window.open(attachment.url, '_blank');
      return;
    }
    if (kind === 'attachmentDownload') {
      const attachment = options.attachments.value.find(item => item.id === rowId);
      if (attachment?.url) downloadAttachment(attachment);
      return;
    }
    if (kind === 'paymentPlan') {
      planMode.value = 'list';
      planShow.value = true;
    }
  }

  /** 删除某一行 */
  function removeRow(kind: string, rowId: string): void {
    dialog.warning({
      title: '删除记录',
      content: '确认删除这条记录？删除后不可恢复。',
      positiveText: '确认删除',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          await removeOrderRecord(kind, rowId);
          message.success('记录已删除');
          await reloadTab(kind);
        } catch {
          // 20261029-chenweihua：请求层已冒泡。
        }
      }
    });
  }

  /** 重拉某张表 */
  async function reloadTab(kind: string): Promise<void> {
    const tab = tabOfRecordKind(kind);
    if (tab) await options.loadTab(tab, true);
  }

  /** 批量删除 */
  async function removeSelected(kind: string, rowIds: string[]): Promise<void> {
    if (!rowIds.length) {
      message.warning('请先勾选要删除的记录');
      return;
    }
    submitting.value = true;
    try {
      await Promise.all(rowIds.map(id => removeOrderRecord(kind, id)));
      message.success(`已删除 ${rowIds.length} 条记录`);
      await reloadTab(kind);
    } catch {
      // 20261029-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  /** 下载附件 */
  function downloadAttachment(row: CrmAttachment): void {
    const link = document.createElement('a');
    link.href = row.url;
    link.download = row.name;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  /** 找跟进记录 */
  function findFollowup(followupId: string): CrmFollowup | null {
    return options.followups.value.find(item => item.id === followupId) ?? null;
  }

  /** 看跟进的详情 */
  function openFollowup(followupId: string): void {
    followupTarget.value = findFollowup(followupId);
    followupShow.value = true;
  }

  /** 看评论 */
  function openComment(followupId: string): void {
    followupTarget.value = findFollowup(followupId);
    commentShow.value = true;
  }

  /** 点关联客户 / 关联商机 */
  function linkClick(kind: 'customer' | 'opportunity'): void {
    if (kind === 'customer') {
      const customerId = options.order.value?.customerId;
      if (customerId) router.push({ path: '/crms/customer/detail', query: { id: customerId } });
      return;
    }
    const opportunityId = options.order.value?.opportunityId;
    if (opportunityId) router.push({ path: '/crms/opportunity/detail', query: { id: opportunityId } });
  }

  /** 发起工单的提交 */
  async function submitWorkOrder(values: OrderModalValues): Promise<void> {
    submitting.value = true;
    try {
      await crmWorkOrderApi.create({
        orderNo: `WO-${Date.now()}`,
        title: String(values.title ?? ''),
        orderType: (String(values.orderType ?? '') || 'normal') as CrmWorkOrderType,
        customerId: options.order.value?.customerId ?? '',
        customerName: options.order.value?.customerName,
        status: 'pending',
        priority: (String(values.priority ?? '') || 'normal') as CrmPriority,
        content: String(values.content ?? ''),
        handlerId: String(values.handlerId ?? ''),
        handlerName: userName(String(values.handlerId ?? ''))
      });
      message.success('工单已创建');
      workOrderShow.value = false;
      await options.loadTab('workOrder', true);
    } catch {
      // 20261029-chenweihua：请求层已冒泡。
    } finally {
      submitting.value = false;
    }
  }

  /** 载入下拉选项 */
  async function loadOptions(): Promise<void> {
    optionsLoading.value = true;
    try {
      const [customers, users, opportunities] = await Promise.all([
        fetchCrmCustomerOptions(),
        fetchCrmUserOptions(),
        crmOpportunityApi.list({})
      ]);
      customerOptions.value = customers;
      userOptions.value = users;
      opportunityOptions.value = opportunities.map(item => ({
        label: item.oppName,
        value: item.id,
        name: item.oppName,
        customerId: item.customerId
      }));
    } catch {
      // 20261029-chenweihua：失败已冒泡，不塞空数组假装「没有可选客户 / 人员」。
    } finally {
      optionsLoading.value = false;
    }
  }

  /** 面板动作集合 */
  const actions = computed<OrderDetailActions>(() => ({
    writeFollowup: () => openModal('writeFollowup'),
    createTask: () => openModal('task'),
    openTask: (taskId: string) => router.push({ path: '/crms/office/task', query: { id: taskId } }),
    linkClick,
    add,
    exportRecords,
    openRow,
    removeRow,
    removeSelected,
    openFollowup,
    openComment
  }));

  return {
    modalKind,
    modalSpec,
    workOrderSpec,
    modalShow,
    submitting,
    workOrderShow,
    planShow,
    planMode,
    commentShow,
    followupShow,
    followupTarget,
    userOptions,
    customerOptions,
    opportunityOptions,
    optionsLoading,
    actions,
    openModal,
    submitModal,
    submitWorkOrder,
    loadOptions,
    openComment,
    openFollowup
  };
}
