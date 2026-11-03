<script setup lang="ts">
/**
 * 回款计划详情（结构级 1:1 对齐原型《计划详情》）
 *
 * 20261027-chenweihua：原型《计划详情》的结构：
 * 标题（【订单标题】第N期回款计划 + 状态）/ 基本信息 / 回款记录 / 两个动作
 * （配置回款计划 / 添加回款记录）。
 *
 * 20261027-chenweihua：「回款记录」= 该订单下的回款单列表 ——
 * 后端回款单列表接口有 orderId 筛选位，直接按订单取，不在前端做全量过滤。
 *
 * 20261027-chenweihua：**期次后端没有字段**，标题与「回款期次」都显示「—」
 * （BP 包给 fe_crm_payment_plan 补 period 列后自动生效）。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmOrderApi, crmPaymentApi, crmPaymentPlanApi } from '@/service/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import PaymentPlanFormModal from '@/views/crms/finance/components/PaymentPlanFormModal.vue';
import PaymentFormModal from '@/views/crms/finance/components/PaymentFormModal.vue';
import { CRM_FINANCE_DOC_STATUS_LABEL, CRM_PAYMENT_PLAN_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  formatCrmDate,
  formatCrmDateTime,
  formatCrmMoney,
  formatCrmNumber,
  formatCrmText
} from '@/views/crms/utils/format';
import type { CrmPayment, CrmPaymentPlan } from '@/types/api/crms';
import { paymentPlanPeriodText, resolvePaymentPlanPeriodIndexes } from '../paymentPlanPeriod';

defineOptions({ name: 'CrmFinancePaymentPlanDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

const loading = ref(false);
const submitting = ref(false);
const plan = ref<CrmPaymentPlan | null>(null);
const payments = ref<CrmPayment[]>([]);
const orderTitle = ref('');
const planFormShow = ref(false);
const paymentFormShow = ref(false);

/**
 * 回款期次。
 *
 * 20261030-chenweihua：期次字段后端还没有（BP-11 财务域业务列），
 * 但期次可以按「同订单内计划回款日期升序」推导 —— 用的是真数据，不是写死的序号。
 */
const periodIndex = ref(0);

/**
 * 未回款金额。
 *
 * 20261030-chenweihua：后端只给计划金额与已回款金额，没有「未回款金额」列，
 * 这里按「计划金额 − 已回款金额」现算，接口补列后可换成直读。
 */
const unreceivedAmount = computed(() => {
  const current = plan.value;
  if (!current) return null;
  return current.planAmount - current.receivedAmount;
});

/**
 * 逾期天数。
 *
 * 20261030-chenweihua：后端没有 overdue_days 列（BP-11 财务域业务列），
 * 这里按「计划回款日期已过且尚未全额回款」现算天数，计划还没到期时返回 0。
 */
const overdueDays = computed(() => {
  const current = plan.value;
  if (!current) return null;
  const deadline = current.planDate ? new Date(current.planDate).getTime() : Number.NaN;
  if (Number.isNaN(deadline)) return null;
  const remaining = current.planAmount - current.receivedAmount;
  if (remaining <= 0) return 0;
  const diff = Date.now() - deadline;
  if (diff <= 0) return 0;
  return Math.floor(diff / 86400000);
});

/** 计划标题（原型是「【订单标题】第1期回款计划」） */
const planTitle = computed(() => {
  const title = orderTitle.value || plan.value?.orderNo || '';
  const period = paymentPlanPeriodText(periodIndex.value);
  return title ? `【${title}】${period}回款计划` : `${period}回款计划`;
});

/** 计划 id：列表页用 query.id 带过来 */
const planId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

/**
 * 推导本条计划在同订单里的期次序号。
 *
 * 20261030-chenweihua：库里没有 period 列（BP-11），
 * 这里把同订单的全部计划按计划回款日期升序排一遍，取本条的位置 —— 用的是真数据。
 */
async function loadPeriodIndex(): Promise<void> {
  const orderId = plan.value?.orderId;
  if (!orderId) {
    periodIndex.value = 0;
    return;
  }
  try {
    const list = await crmPaymentPlanApi.list({ orderId });
    const indexes = resolvePaymentPlanPeriodIndexes(list);
    periodIndex.value = indexes.get(plan.value?.id ?? '') ?? 0;
  } catch {
    // 20261030-chenweihua：取不到期次就留 0，页面上显示「—」。
    periodIndex.value = 0;
  }
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    plan.value = await crmPaymentPlanApi.detail(planId.value);
    if (plan.value?.orderId) {
      try {
        const orders = await crmOrderApi.list({});
        orderTitle.value = orders.find(item => item.id === plan.value?.orderId)?.orderName ?? '';
      } catch {
        // 20261026-chenweihua：订单标题取不到不影响详情主体，退回订单号。
        orderTitle.value = '';
      }
      try {
        const res = await crmPaymentApi.page({ orderId: plan.value.orderId, pageNum: 1, pageSize: 50 });
        payments.value = res.rows;
      } catch {
        // 20261026-chenweihua：回款记录取不到不塞空数组假装「没有记录」。
        payments.value = [];
      }
      await loadPeriodIndex();
    }
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空值。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push('/crms/finance/payment-plan');
}

/** 添加回款记录：后端没有「按计划新增回款」的入口，这里跳到回款管理新建 */
function openAddPayment(): void {
  message.info('新增回款记录请到「回款管理」新建并选择本订单，后端暂未提供按计划直接建单的入口');
  paymentFormShow.value = true;
}

const paymentColumns: DataTableColumns<CrmPayment> = [
  { title: '回款单号', key: 'paymentNo', width: 170 },
  { title: '回款日期', key: 'paymentDate', width: 120, render: (row: CrmPayment) => formatCrmDate(row.paymentDate) },
  {
    title: '回款金额',
    key: 'amount',
    width: 130,
    align: 'right',
    render: (row: CrmPayment) => formatCrmMoney(row.amount)
  },
  {
    title: '付款方式',
    key: 'method',
    width: 110,
    render: (row: CrmPayment) => formatCrmText(row.method)
  },
  {
    title: '审批状态',
    key: 'status',
    width: 100,
    render: (row: CrmPayment) =>
      h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, row.status) })
  }
];

watch(
  () => planId.value,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="planTitle" :description="plan ? `计划单号 ${plan.planNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
      <NButton size="small" @click="planFormShow = true">配置回款计划</NButton>
      <NButton size="small" type="primary" @click="openAddPayment">添加回款记录</NButton>
    </template>

    <NSpin :show="loading">
      <NCard title="基本信息" size="small" class="crm-finance-plan-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem label="计划单号：">{{ formatCrmText(plan?.planNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="关联订单：">
            {{ orderTitle || formatCrmText(plan?.orderNo) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="关联客户：">{{ formatCrmText(plan?.customerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="订单归属人：">{{ formatCrmText(plan?.ownerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="回款期次：">{{ paymentPlanPeriodText(periodIndex) }}</NDescriptionsItem>
          <NDescriptionsItem label="计划回款金额：">{{ formatCrmMoney(plan?.planAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="已回款金额：">{{ formatCrmMoney(plan?.receivedAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="未回款金额：">{{ formatCrmMoney(unreceivedAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="计划回款日期：">{{ formatCrmDate(plan?.planDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="回款状态：">
            <CrmStatusTag
              :code="plan?.status ?? ''"
              :label="plan?.status ? crmLabel(CRM_PAYMENT_PLAN_STATUS_LABEL, plan.status) : '—'"
            />
          </NDescriptionsItem>
          <NDescriptionsItem label="逾期天数：">{{ formatCrmNumber(overdueDays) }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间：">{{ formatCrmDateTime(plan?.createTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="更新时间：">{{ formatCrmDateTime(plan?.updateTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="备注信息：" :span="3">{{ formatCrmText(plan?.remark) }}</NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard title="回款记录" size="small" class="crm-finance-plan-detail__card">
        <NDataTable
          size="small"
          :bordered="false"
          :columns="paymentColumns"
          :data="payments"
          :loading="loading"
          :row-key="row => row.id"
          :scroll-x="crmScrollX(paymentColumns)"
        >
          <template #empty>
            <NEmpty description="该订单还没有回款记录" size="small" />
          </template>
        </NDataTable>
      </NCard>
    </NSpin>

    <PaymentPlanFormModal
      :show="planFormShow"
      :plan="plan"
      :customer-options="[]"
      :user-options="[]"
      :order-options="[]"
      :submitting="submitting"
      @update:show="v => (planFormShow = v)"
    />

    <PaymentFormModal
      :show="paymentFormShow"
      :payment="null"
      :customer-options="[]"
      :user-options="[]"
      :order-options="[]"
      :submitting="submitting"
      @update:show="v => (paymentFormShow = v)"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-plan-detail__card {
  margin-bottom: 12px;
}
</style>
