<script setup lang="ts">
/**
 * 订单详情
 *
 * 20261026-chenweihua：
 * - 11 个页签懒加载，点开哪个拉哪个；
 * - 页头动作按订单状态机给（提交审批 / 撤销审批 / 审批通过 / 审批否决），
 *   与列表页同一套状态判断，避免两处口径不一致；
 * - 「操作日志」后端没有接口，渲染说明卡而不是画空表。
 *
 * 20261029-chenweihua：
 * - 页头副行按原型给「关联客户 / 关联商机 / 下次跟进」，标题旁补状态标签；
 * - 页头与页签之间补上原型的审批流程步骤条（只读展示，审批流转属审批域）；
 * - 卡面动作按原型《订单详情_未提交_》补上「编辑订单 / 删除订单」，
 *   并按功能清单的订单状态机给禁用态（审批中不可编辑，审批中/已通过不可删除）；
 * - 各页签的表格列、工具栏、底栏按原型《订单详情_已通过_》的页签逐项对齐（见 detailColumns.ts）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import {
  approveCrmOrder,
  crmApprovalApi,
  crmExpenseApi,
  crmOpportunityApi,
  crmOrderApi,
  crmTaskApi,
  revokeCrmApproval,
  submitCrmOrder
} from '@/service/api/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { ORDER_PERMS } from '@/views/cmrs/order/perms';
import OpportunityTeamModal from '@/views/cmrs/opportunity/list/components/OpportunityTeamModal.vue';
import OpportunityTransferModal from '@/views/cmrs/opportunity/list/components/OpportunityTransferModal.vue';
import OrderFormModal from '@/views/cmrs/order/list/components/OrderFormModal.vue';
import type { OrderFormSubmit } from '@/views/cmrs/order/list/components/orderForm';
import type { OrderOpportunityOption } from '@/views/cmrs/order/list/filters';
import { CRM_ORDER_STATUS_LABEL } from '@/types/api/cmrs';
import type { CrmApproval, CrmApprovalAction, CrmApprovalQuery, CrmTeamMember } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmText } from '@/views/cmrs/utils/format';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import {
  buildInvoiceColumns,
  buildOrderActionLogColumns,
  buildOrderAttachmentColumns,
  buildOrderExpenseColumns,
  buildPaymentColumns,
  buildProductColumns,
  buildRefundColumns,
  buildWorkOrderColumns
} from './detailColumns';
import type { CrmOrderActionLogRow } from './detailColumns';
import OrderApproveModal from './components/OrderApproveModal.vue';
import OrderOverviewPanel from './components/OrderOverviewPanel.vue';
import OrderStageSteps from './components/OrderStageSteps.vue';
import OrderTablePanel from './components/OrderTablePanel.vue';
import OrderTaskPanel from './components/OrderTaskPanel.vue';
import OrderTimelinePanel from './components/OrderTimelinePanel.vue';
import { useOrderDetail } from './useOrderDetail';
import type { OrderDetailTab } from './useOrderDetail';

defineOptions({ name: 'CrmOrderDetail' });

/**
 * 审批单查询参数：前端 DTO 没有 bizId，后端有
 */
interface ApprovalListQuery extends CrmApprovalQuery {
  bizId?: string | null;
}

/**
 * 订单转移接口是否已就绪。
 *
 * 20261029-chenweihua：后端目前只有客户 / 线索 / 商机的转移接口，订单的还没有 ——
 * 在后端包 BP-09 交付前，按钮点了直接提示「接口尚未接入」，
 * 好过发一个必然 404 的请求再弹一串看不懂的英文。（与订单列表页同一口径）
 */
const ORDER_TRANSFER_READY = false;

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

const {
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
  loading,
  tabLoading,
  loadDetail,
  loadTab
} = useOrderDetail(id);

const activeTab = ref<OrderDetailTab>('overview');

/* ---------------- 页头 ---------------- */

/** 页头副行（原型：关联客户 / 关联商机 / 下次跟进） */
const subtitle = computed(() => {
  const target = order.value;
  if (!target) return '';
  return [
    `关联客户：${formatCrmText(target.customerName)}`,
    `关联商机：${formatCrmText(target.opportunityName)}`,
    `下次跟进：—`
  ].join(' ｜ ');
});

/** 是否处于审批中（决定页头给哪些流转动作） */
const isApproving = computed(() => order.value?.orderStatus === 'approving');
/** 已通过：只有已通过才能添加跟进 / 协作 / 任务 / 开票 / 回款 / 费用 */
const isApproved = computed(() => order.value?.orderStatus === 'approved');
/** 可提交审批的状态：未提交 / 被驳回 / 被否决 */
const canSubmit = computed(() => ['unsubmitted', 'returned', 'rejected'].includes(order.value?.orderStatus ?? ''));
/** 审批中不可编辑 */
const canEdit = computed(() => !isApproving.value);
/** 审批中和已通过不可删除 */
const canDelete = computed(() => !isApproving.value && !isApproved.value);

/* ---------------- 审批信息 ---------------- */

/**
 * 20261028-chenweihua：原型《订单详情_*》在概况区里有一段「审批信息」
 * （提交人员 / 提交时间 / 1 级审批 / 2 级审批 / 审批状态 / 通知他人）。
 * 后端只有一张 fe_crm_approval（一单一条审批记录，没有多级流水），
 * 所以这里能给出的是这一条审批记录上的字段；1 级 / 2 级审批人与通知他人
 * 需要多级审批轨迹（进度总表 BP-04），字段位保留并显示「—」。
 */
const approval = ref<CrmApproval | null>(null);
const approvalLoading = ref(false);

async function loadApproval(): Promise<void> {
  if (!id.value) return;
  approvalLoading.value = true;
  try {
    const query: ApprovalListQuery = { bizType: 'order', bizId: id.value, pageNum: 1, pageSize: 1 };
    const res = await crmApprovalApi.page(query);
    approval.value = res.rows[0] ?? null;
  } catch {
    // 20261028-chenweihua：请求层已冒泡。
  } finally {
    approvalLoading.value = false;
  }
}

/* ---------------- 各页签的列 ---------------- */

const productColumns = buildProductColumns();

const workOrderColumns = buildWorkOrderColumns(row =>
  router.push({ path: '/cmrs/work-order/detail', query: { id: row.id } })
);

const paymentColumns = buildPaymentColumns(() => router.push('/cmrs/finance/payment'));

const invoiceColumns = buildInvoiceColumns(() => router.push('/cmrs/finance/invoice'));

const refundColumns = buildRefundColumns(() => router.push('/cmrs/finance/refund'));

const expenseColumns = buildOrderExpenseColumns({
  onOpen: () => router.push('/cmrs/finance/expense'),
  onRemove: row => handleRemoveExpense(row)
});

const attachmentColumns = buildOrderAttachmentColumns({
  onPreview: row => window.open(row.url, '_blank'),
  onDownload: row => downloadAttachment(row)
});

const actionLogColumns = buildOrderActionLogColumns();

/** 操作日志后端没有接口，列位留着，数据是空的 */
const actionLogRows = ref<CrmOrderActionLogRow[]>([]);

/* ---------------- 动作 ---------------- */

function handleTabChange(value: string | number | boolean): void {
  const tab = String(value) as OrderDetailTab;
  activeTab.value = tab;
  loadTab(tab).catch(() => undefined);
}

function goBack(): void {
  router.push({ path: '/cmrs/order/list' });
}

async function handleSubmit(): Promise<void> {
  try {
    await submitCrmOrder(id.value);
    message.success('订单已提交审批');
    await loadDetail();
    await loadApproval();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  }
}

async function handleRevoke(): Promise<void> {
  try {
    const query: ApprovalListQuery = {
      bizType: 'order',
      bizId: id.value,
      status: 'approving',
      pageNum: 1,
      pageSize: 1
    };
    const res = await crmApprovalApi.page(query);
    const target = res.rows[0];
    if (!target) {
      message.warning('未找到该订单进行中的审批单');
      return;
    }
    await revokeCrmApproval(target.id);
    message.success('已撤销审批');
    await loadDetail();
    await loadApproval();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  }
}

const approveShow = ref(false);
const approveResult = ref<CrmApprovalAction>('approved');
const approving = ref(false);

function openApprove(result: CrmApprovalAction): void {
  approveResult.value = result;
  approveShow.value = true;
}

async function submitApprove(remark: string): Promise<void> {
  approving.value = true;
  try {
    await approveCrmOrder(id.value, { result: approveResult.value, remark });
    message.success(approveResult.value === 'approved' ? '订单已通过审批' : '订单已被否决');
    approveShow.value = false;
    await loadDetail();
    await loadApproval();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    approving.value = false;
  }
}

/* ---------------- 编辑 / 删除 / 转移 / 协作 ---------------- */

const formShow = ref(false);
const transferShow = ref(false);
const teamShow = ref(false);
const submitting = ref(false);
const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const opportunityOptions = ref<OrderOpportunityOption[]>([]);
const optionsLoading = ref(false);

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

async function openEdit(): Promise<void> {
  if (!customerOptions.value.length || !userOptions.value.length) await loadOptions();
  formShow.value = true;
}

async function submitForm(payload: OrderFormSubmit): Promise<void> {
  submitting.value = true;
  try {
    await crmOrderApi.update(payload.order);
    message.success('订单已更新');
    if (payload.submitApproval) {
      await submitCrmOrder(payload.order.id ?? id.value);
      message.success('订单已提交审批');
    }
    if (payload.followup && order.value?.id) {
      await crmTaskApi.create({
        title: `跟进 ${payload.order.orderName ?? order.value.orderName}`,
        taskType: 'followup',
        bizType: 'order',
        bizId: order.value.id,
        bizName: order.value.orderName,
        deadline: payload.followup.deadline,
        content: payload.followup.content || undefined,
        ownerId: payload.followup.ownerId ?? undefined,
        ownerName: payload.followup.ownerName || undefined,
        remark: payload.followup.remark
      });
      message.success('跟进任务已创建');
    }
    formShow.value = false;
    await loadDetail();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/** 删除订单 */
function handleRemove(): void {
  const target = order.value;
  if (!target) return;
  if (!canDelete.value) {
    message.warning('审批中 / 已通过的订单不能删除');
    return;
  }
  dialog.warning({
    title: '删除订单',
    content: `确认删除订单「${target.orderName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmOrderApi.remove(target.id);
        message.success('订单已删除');
        router.push('/cmrs/order/list');
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 删除费用记录 */
function handleRemoveExpense(row: { id: string }): void {
  dialog.warning({
    title: '删除费用',
    content: '确认删除这条费用记录？',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmExpenseApi.remove(row.id);
        message.success('费用已删除');
        await loadDetail();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 下载附件 */
function downloadAttachment(row: { url: string; name: string }): void {
  const link = document.createElement('a');
  link.href = row.url;
  link.download = row.name;
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

async function openTransfer(): Promise<void> {
  if (!userOptions.value.length) await loadOptions();
  transferShow.value = true;
}

async function submitTransfer(payload: { ownerId: string; reason: string }): Promise<void> {
  const target = order.value;
  if (!target) return;
  if (!ORDER_TRANSFER_READY) {
    message.info('订单转移接口尚未接入后端（后端包 BP-09），转移弹窗已按原型实现');
    transferShow.value = false;
    return;
  }
  submitting.value = true;
  try {
    const option = userOptions.value.find(item => item.value === payload.ownerId);
    await crmOrderApi.update({
      id: target.id,
      ownerId: payload.ownerId,
      ownerName: option?.name ?? option?.label
    });
    message.success('订单已转移');
    transferShow.value = false;
    await loadDetail();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

async function openTeam(): Promise<void> {
  if (!userOptions.value.length) await loadOptions();
  teamShow.value = true;
}

async function submitTeam(team: CrmTeamMember[]): Promise<void> {
  submitting.value = true;
  try {
    const target = order.value;
    if (!target) return;
    await crmOrderApi.update({ id: target.id, team });
    message.success('协作人已更新');
    teamShow.value = false;
    await loadDetail();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 「添加」下拉（仅已通过可添加） ---------------- */

/** Axure 注释里的下拉项 */
const addOptions = [
  { label: '写新跟进', key: 'followup' },
  { label: '新建任务', key: 'task' },
  { label: '转移订单', key: 'transfer' },
  { label: '添加协作', key: 'team' },
  { label: '添加回款', key: 'payment' },
  { label: '添加发票', key: 'invoice' },
  { label: '添加费用', key: 'expense' },
  { label: '添加工单', key: 'workOrder' }
];

function handleAdd(key: string): void {
  if (key === 'followup') {
    router.push({ path: '/cmrs/followup/list', query: { bizType: 'order', bizId: id.value } });
    return;
  }
  if (key === 'task') {
    router.push({ path: '/cmrs/office/task', query: { bizType: 'order', bizId: id.value } });
    return;
  }
  if (key === 'transfer') {
    openTransfer();
    return;
  }
  if (key === 'team') {
    openTeam();
    return;
  }
  const routes: Record<string, string> = {
    payment: '/cmrs/finance/payment',
    invoice: '/cmrs/finance/invoice',
    expense: '/cmrs/finance/expense',
    workOrder: '/cmrs/work-order/list'
  };
  const path = routes[key];
  if (!path) return;
  router.push({ path, query: { orderId: id.value } });
}

/** 任务卡片的「详情」：跳任务中心 */
function goTaskDetail(task: { id: string }): void {
  router.push({ path: '/cmrs/office/task', query: { id: task.id } });
}

/** 新建任务 */
function goTaskType(taskType: 'followup' | 'normal'): void {
  router.push({
    path: '/cmrs/office/task',
    query: { bizType: 'order', bizId: id.value, taskType }
  });
}

/** 打开关联商机 */
function goOpportunity(target: { opportunityId?: string | null }): void {
  if (!target.opportunityId) return;
  router.push({ path: '/cmrs/opportunity/detail', query: { id: target.opportunityId } });
}

watch(id, () => {
  loadDetail().catch(() => undefined);
  loadApproval().catch(() => undefined);
});

onMounted(() => {
  loadDetail().catch(() => undefined);
  loadApproval().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="order?.orderName ?? '订单详情'" :description="subtitle">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
      <NButton v-if="canSubmit && hasAuth(ORDER_PERMS.submit.code)" size="small" @click="handleSubmit">
        提交审批
      </NButton>
      <NButton v-if="isApproving && hasAuth(ORDER_PERMS.approvalRevoke.code)" size="small" @click="handleRevoke">
        撤销审批
      </NButton>
      <NButton
        v-if="isApproving && hasAuth(ORDER_PERMS.approve.code)"
        size="small"
        type="primary"
        @click="openApprove('approved')"
      >
        审批通过
      </NButton>
      <NButton v-if="isApproving && hasAuth(ORDER_PERMS.approve.code)" size="small" @click="openApprove('rejected')">
        审批否决
      </NButton>
      <NButton
        v-if="hasAuth(ORDER_PERMS.edit.code)"
        size="small"
        :disabled="!canEdit"
        :loading="optionsLoading"
        @click="openEdit"
      >
        编辑订单
      </NButton>
      <NButton v-if="hasAuth(ORDER_PERMS.remove.code)" size="small" :disabled="!canDelete" @click="handleRemove">
        删除订单
      </NButton>
      <NDropdown v-if="isApproved" :options="addOptions" @select="handleAdd">
        <NButton size="small">添加 ▾</NButton>
      </NDropdown>
      <CrmStatusTag :code="order?.orderStatus" :label="crmLabel(CRM_ORDER_STATUS_LABEL, order?.orderStatus)" />
    </template>

    <OrderStageSteps :order-status="order?.orderStatus" />

    <NSpin :show="loading">
      <NTabs :value="activeTab" type="line" size="small" @update:value="handleTabChange">
        <NTabPane name="overview" tab="概况信息">
          <OrderOverviewPanel
            :order="order"
            :plans="plans"
            :followups="followups"
            :approval="approval"
            @write-followup="handleAdd('followup')"
            @open-opportunity="goOpportunity"
          />
        </NTabPane>

        <NTabPane name="followup" tab="跟进记录">
          <OrderTimelinePanel :followups="followups" :biz-name="order?.orderName" :loading="tabLoading" />
        </NTabPane>

        <NTabPane name="task" tab="任务记录">
          <OrderTaskPanel :tasks="tasks" :loading="tabLoading" @create="goTaskType" @open="goTaskDetail" />
        </NTabPane>

        <NTabPane name="product" tab="产品记录">
          <OrderTablePanel
            title="产品记录"
            :columns="productColumns"
            :data="order?.products ?? []"
            :show-select="false"
          />
        </NTabPane>

        <NTabPane name="workOrder" tab="工单记录">
          <NAlert type="info" :bordered="false" size="small" class="crm-order-detail__tip">
            工单表没有订单关联字段，工单记录按本单客户关联展示。
          </NAlert>
          <OrderTablePanel title="工单记录" :columns="workOrderColumns" :data="workOrders" :loading="tabLoading" />
        </NTabPane>

        <NTabPane name="payment" tab="回款记录">
          <OrderTablePanel
            title="回款记录"
            :columns="paymentColumns"
            :data="payments"
            :loading="tabLoading"
            :show-select="false"
          >
            <template #actions>
              <NButton size="small" type="primary" @click="handleAdd('payment')">添加回款记录</NButton>
            </template>
          </OrderTablePanel>
        </NTabPane>

        <NTabPane name="invoice" tab="发票记录">
          <OrderTablePanel title="发票记录" :columns="invoiceColumns" :data="invoices" :loading="tabLoading">
            <template #actions>
              <NButton size="small" type="primary" @click="handleAdd('invoice')">添加</NButton>
              <NButton size="small" type="primary" disabled>导出</NButton>
              <NButton size="small" type="primary" disabled>删除</NButton>
            </template>
          </OrderTablePanel>
        </NTabPane>

        <NTabPane name="refund" tab="退款记录">
          <OrderTablePanel title="退款记录" :columns="refundColumns" :data="refunds" :loading="tabLoading">
            <template #actions>
              <NButton size="small" type="primary" disabled>导出</NButton>
            </template>
          </OrderTablePanel>
        </NTabPane>

        <NTabPane name="expense" tab="费用记录">
          <OrderTablePanel title="费用记录" :columns="expenseColumns" :data="expenses" :loading="tabLoading">
            <template #actions>
              <NButton size="small" type="primary" @click="handleAdd('expense')">添加</NButton>
              <NButton size="small" type="primary" disabled>导出</NButton>
              <NButton size="small" type="primary" disabled>删除</NButton>
            </template>
          </OrderTablePanel>
        </NTabPane>

        <NTabPane name="file" tab="相关附件">
          <OrderTablePanel title="相关附件" :columns="attachmentColumns" :data="attachments">
            <template #actions>
              <NButton size="small" type="primary" disabled>添加</NButton>
              <NButton size="small" type="primary" disabled>删除</NButton>
              <NButton size="small" type="primary" disabled>下载</NButton>
            </template>
          </OrderTablePanel>
        </NTabPane>

        <NTabPane name="log" tab="操作日志">
          <NAlert type="info" :bordered="false" size="small" class="crm-order-detail__tip">
            后端本轮未提供操作日志接口，该页签保留位置与列位，接入后展示字段变更明细。
          </NAlert>
          <OrderTablePanel title="操作日志" :columns="actionLogColumns" :data="actionLogRows">
            <template #actions>
              <NButton size="small" type="primary" disabled>导出</NButton>
              <NButton size="small" type="primary" disabled>删除</NButton>
            </template>
          </OrderTablePanel>
        </NTabPane>
      </NTabs>
    </NSpin>

    <OrderApproveModal
      :show="approveShow"
      :result="approveResult"
      :submitting="approving"
      @update:show="v => (approveShow = v)"
      @submit="submitApprove"
    />
    <OrderFormModal
      :show="formShow"
      :order="order"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :opportunity-options="opportunityOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
    <OpportunityTransferModal
      :show="transferShow"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (transferShow = v)"
      @submit="submitTransfer"
    />
    <OpportunityTeamModal
      :show="teamShow"
      :user-options="userOptions"
      :team="order?.team ?? []"
      :submitting="submitting"
      @update:show="v => (teamShow = v)"
      @submit="submitTeam"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-order-detail__tip {
  margin-bottom: 12px;
}
</style>
