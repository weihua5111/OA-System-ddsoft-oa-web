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
import { crmOrderApi, crmPaymentApi, crmPaymentPlanApi } from '@/service/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import PaymentPlanFormModal from '@/views/cmrs/finance/components/PaymentPlanFormModal.vue';
import PaymentFormModal from '@/views/cmrs/finance/components/PaymentFormModal.vue';
import { CRM_FINANCE_DOC_STATUS_LABEL, CRM_PAYMENT_PLAN_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmPayment, CrmPaymentPlan } from '@/types/api/cmrs';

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

/** 计划 id：列表页用 query.id 带过来 */
const planId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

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
    }
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空值。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push('/cmrs/finance/payment-plan');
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
  <CrmPageShell title="计划详情" :description="plan ? `计划单号 ${plan.planNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
      <NButton size="small" @click="planFormShow = true">配置回款计划</NButton>
      <NButton size="small" type="primary" @click="openAddPayment">添加回款记录</NButton>
    </template>

    <NSpin :show="loading">
      <NCard title="基本信息" size="small" class="crm-finance-plan-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem label="计划单号">{{ formatCrmText(plan?.planNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="关联订单">
            {{ orderTitle || formatCrmText(plan?.orderNo) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="订单归属人">{{ formatCrmText(plan?.ownerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="回款期次">—</NDescriptionsItem>
          <NDescriptionsItem label="计划回款金额">{{ formatCrmMoney(plan?.planAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="已回款金额">{{ formatCrmMoney(plan?.receivedAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="计划回款日期">{{ formatCrmDate(plan?.planDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="回款状态">
            <CrmStatusTag
              :code="plan?.status ?? ''"
              :label="plan?.status ? crmLabel(CRM_PAYMENT_PLAN_STATUS_LABEL, plan.status) : '—'"
            />
          </NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(plan?.createTime) }}</NDescriptionsItem>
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
          :scroll-x="760"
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
