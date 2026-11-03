<script setup lang="ts">
/**
 * 订单详情
 *
 * 20261029-chenweihua：
 * - 原型把同一张订单详情页导出了 7 个状态变体（未提交 / 待审批 / 审批中 / 已通过 /
 *   已撤销 / 被否决 / 被驳回），本页用**状态驱动的分支**渲染它们，
 *   版式配置集中在 detailVariants.ts，页面不写 7 套页面；
 * - 七个变体的差异只有三处：页头动作、阶段条、段落有无 ——
 *   基本信息 / 系统信息 / 订单动态 三段七张都有，审批信息只有待审批、审批中、被否决有，
 *   回款信息只有已通过有，阶段条只有未提交、待审批、审批中有；
 * - 20261029-chenweihua：本文件原来 1100 多行（数据装载 + 七个分支 + 十来个弹窗全在一处），
 *   拆成：版式配置（detailVariants / detailSections / detailActions）、
 *   字段定义（detailModalSpecs）、弹窗骨架（OrderFieldModal）、
 *   区块面板（components/*）、动作编排（useOrderDetailActions），
 *   页面本身只留「取数 → 判状态 → 摆版式 → 派动作」。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmOrderApi, crmTaskApi, submitCrmOrder } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import OrderFormModal from '@/views/crms/order/list/components/OrderFormModal.vue';
import type { OrderFormSubmit } from '@/views/crms/order/list/components/orderForm';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { buildOrderActions } from './detailActions';
import { ORDER_VARIANT_META, resolveOrderVariant } from './detailVariants';
import type { OrderDetailVariant } from './detailTypes';
import { useOrderDetail } from './useOrderDetail';
import type { OrderDetailTab } from './useOrderDetail';
import { useOrderDetailActions } from './useOrderDetailActions';
import OrderApprovedTabs from './components/OrderApprovedTabs.vue';
import OrderCommentModal from './components/OrderCommentModal.vue';
import OrderDetailHeader from './components/OrderDetailHeader.vue';
import OrderFieldModal from './components/OrderFieldModal.vue';
import OrderFollowupDetailModal from './components/OrderFollowupDetailModal.vue';
import OrderOverviewPanel from './components/OrderOverviewPanel.vue';
import OrderPaymentPlanModal from './components/OrderPaymentPlanModal.vue';
import OrderStageSteps from './components/OrderStageSteps.vue';
import OrderWorkOrderModal from './components/OrderWorkOrderModal.vue';

defineOptions({ name: 'CrmOrderDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

/** 订单 id（列表页点进来时带的 query） */
const id = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

/* ---------------- 数据 ---------------- */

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
  actions: docActions,
  approval,
  flow,
  loading,
  tabLoading,
  loadDetail,
  loadTab
} = useOrderDetail(id);

/* ---------------- 状态变体 ---------------- */

/**
 * 正在流转的审批单。
 *
 * 20261104-chenweihua（BP-04）：审批单随详情端点一起回来了，不再单独查一次。
 */
const approvingRecord = computed(() => (approval.value?.status === 'approving' ? approval.value : null));

/**
 * 当前用户是不是这张审批单的当前审批人。
 *
 * 20261104-chenweihua（BP-04）：不再自己比对 currentApproverId ——
 * 服务端算出来的动作集合里带「审批通过」就说明当前用户就是指派的审批人，
 * 同一件事只有服务端一处口径。
 */
const isCurrentApprover = computed(() => docActions.value.includes('approve'));

/** 状态变体 */
const variant = computed<OrderDetailVariant>(() =>
  resolveOrderVariant(order.value?.orderStatus, {
    hasApproval: Boolean(approvingRecord.value),
    isCurrentApprover: isCurrentApprover.value
  })
);

/** 变体的版式配置 */
const meta = computed(() => ORDER_VARIANT_META[variant.value]);

/** 已通过分支（原型是带 11 个页签的完整版式） */
const isApproved = computed(() => variant.value === 'approved');

/* ---------------- 动作 ---------------- */

const actionApi = useOrderDetailActions({
  id,
  order,
  plans,
  payments,
  invoices,
  refunds,
  expenses,
  workOrders,
  attachments,
  followups,
  approval,
  loadDetail,
  loadTab
});

const {
  modalShow,
  modalSpec,
  workOrderSpec,
  submitting,
  workOrderShow,
  planShow,
  planMode,
  commentShow,
  followupShow,
  followupTarget,
  userOptions,
  customerOptions,
  opportunityOptions
} = actionApi;

/**
 * 面板要用的动作集合。
 *
 * 20261029-chenweihua：actions 是 actionApi 里的 ComputedRef，
 * 模板只会解包**顶层** ref，嵌套在对象里的 ref 不会自动解包 ——
 * 所以这里提到顶层，模板里直接用 orderActions.xxx。
 */
const orderActions = actionApi.actions;

/** 页头动作 */
const actions = computed(() =>
  buildOrderActions({
    meta: meta.value,
    actions: docActions.value,
    hasAuth
  })
);

/** 页头副行（原型只有已通过分支有：关联客户 / 关联商机 / 下次跟进） */
const subtitle = computed(() => {
  if (!isApproved.value) return '';
  const target = order.value;
  if (!target) return '';
  const next = followups.value
    .map(item => item.nextFollowupTime)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  return [
    `关联客户：${formatCrmText(target.customerName)}`,
    `关联商机：${formatCrmText(target.opportunityName)}`,
    `下次跟进：${next ? formatCrmDateTime(next) : '—'}`
  ].join(' ｜ ');
});

/** 派发页头动作 */
function handleAction(key: string): void {
  if (key === 'approve') {
    actionApi.openModal('approve');
    return;
  }
  if (key === 'veto') {
    actionApi.openModal('veto');
    return;
  }
  if (key === 'rejectApproval') {
    actionApi.openModal('rejectApproval');
    return;
  }
  if (key === 'revoke') {
    actionApi.openModal('revoke');
    return;
  }
  if (key === 'transferApproval') {
    actionApi.openModal('transferApproval');
    return;
  }
  if (key === 'transfer') {
    actionApi.openModal('transfer');
    return;
  }
  if (key === 'team') {
    actionApi.openModal('team');
    return;
  }
  if (key === 'edit') {
    openEdit();
    return;
  }
  if (key === 'submit') {
    handleSubmit();
    return;
  }
  if (key === 'remove') {
    handleRemove();
  }
}

/** 派发下拉动作 */
function handleDropdownSelect(key: string, optionKey: string): void {
  if (key === 'add') {
    actionApi.actions.value.add(optionKey);
    return;
  }
  if (key === 'newTask') {
    actionApi.openModal('task');
  }
}

/** 返回列表 */
function goBack(): void {
  router.push({ path: '/crms/order/list' });
}

/** 提交审批 */
async function handleSubmit(): Promise<void> {
  try {
    await submitCrmOrder(id.value);
    message.success('订单已提交审批');
    await loadDetail();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  }
}

/** 删除订单 */
function handleRemove(): void {
  const target = order.value;
  if (!target) return;
  if (!meta.value.canDelete) {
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
        router.push('/crms/order/list');
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 编辑订单 ---------------- */

const formShow = ref(false);
const formSubmitting = ref(false);

/** 打开编辑订单 */
async function openEdit(): Promise<void> {
  if (!customerOptions.value.length || !userOptions.value.length) {
    await actionApi.loadOptions();
  }
  formShow.value = true;
}

/** 提交编辑订单 */
async function submitForm(payload: OrderFormSubmit): Promise<void> {
  formSubmitting.value = true;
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
    formSubmitting.value = false;
  }
}

/* ---------------- 页签 ---------------- */

const activeTab = ref<OrderDetailTab>('overview');

/** 切页签 */
function handleTabChange(value: string): void {
  const tab = value as OrderDetailTab;
  activeTab.value = tab;
  loadTab(tab).catch(() => undefined);
}

/** 同步当前页签 */
function handleActiveTab(value: string): void {
  activeTab.value = value as OrderDetailTab;
}

watch(id, () => {
  loadDetail().catch(() => undefined);
});

onMounted(() => {
  loadDetail().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="order?.orderName ?? '订单详情'" :description="meta.pageTitle">
    <template #extra>
      <CrmStatusTag :code="meta.statusCode" :label="meta.statusLabel" />
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <OrderDetailHeader
      :subtitle="subtitle"
      :actions="actions"
      @action="handleAction"
      @dropdown-select="handleDropdownSelect"
    />

    <NSpin :show="loading">
      <!-- 已通过：原型的完整版式 —— 副行 + 动作行 + 11 个页签 -->
      <OrderApprovedTabs
        v-if="isApproved"
        :order="order"
        :plans="plans"
        :followups="followups"
        :approval="approval"
        :flow="flow"
        :tasks="tasks"
        :work-orders="workOrders"
        :payments="payments"
        :invoices="invoices"
        :refunds="refunds"
        :expenses="expenses"
        :attachments="attachments"
        :active-tab="activeTab"
        :tab-loading="tabLoading"
        :actions="orderActions"
        @update:active-tab="handleActiveTab"
        @tabChange="handleTabChange"
      />

      <!-- 其余六个分支：原型是一页到底（阶段条 + 基本信息 + 审批信息 + 系统信息 + 订单动态） -->
      <template v-else>
        <OrderStageSteps v-if="meta.showStageSteps" :variant="variant" />
        <OrderOverviewPanel
          :order="order"
          :plans="plans"
          :followups="followups"
          :approval="approval"
          :flow="flow"
          :show-approval-info="meta.showApprovalInfo"
          :on-write-followup="orderActions.writeFollowup"
          :on-open-detail="orderActions.openFollowup"
          :on-open-comment="orderActions.openComment"
          :on-link-click="orderActions.linkClick"
        />
      </template>
    </NSpin>

    <OrderFieldModal
      :show="modalShow"
      :spec="modalSpec"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (modalShow = v)"
      @submit="values => actionApi.submitModal(values)"
    />
    <OrderWorkOrderModal
      :show="workOrderShow"
      :spec="workOrderSpec"
      :submitting="submitting"
      @update:show="v => (workOrderShow = v)"
      @submit="values => actionApi.submitWorkOrder(values)"
    />
    <OrderPaymentPlanModal
      :show="planShow"
      :mode="planMode"
      :plans="plans"
      :order-amount="order?.amount ?? 0"
      :submitting="submitting"
      @update:show="v => (planShow = v)"
    />
    <OrderCommentModal :show="commentShow" :count="0" @update:show="v => (commentShow = v)" />
    <OrderFollowupDetailModal :show="followupShow" :followup="followupTarget" @update:show="v => (followupShow = v)" />
    <OrderFormModal
      :show="formShow"
      :order="order"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :opportunity-options="opportunityOptions"
      :submitting="formSubmitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
  </CrmPageShell>
</template>
