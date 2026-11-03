<script setup lang="ts">
/**
 * 费用详情
 *
 * 20261027-chenweihua：原型的《费用管理》行内有「详情」动作，
 * 但 Axure 没有单独导出发用详情页 —— 这一页按《费用管理》的列 + 费用台账字段补齐，
 * 结构与回款单详情一致（基本信息 + 状态），不再编造原型里没有的页签。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { crmExpenseApi } from '@/service/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_EXPENSE_STATUS_LABEL, CRM_EXPENSE_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import type { CrmExpense } from '@/types/api/crms';

defineOptions({ name: 'CrmFinanceExpenseDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const expense = ref<CrmExpense | null>(null);

const expenseId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    expense.value = await crmExpenseApi.detail(expenseId.value);
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空值。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push('/crms/finance/expense');
}

watch(
  () => expenseId.value,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="费用详情" :description="expense ? `费用编号 ${expense.expenseNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <NSpin :show="loading">
      <NCard title="基本信息" size="small" class="crm-finance-expense-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem label="费用编号">{{ formatCrmText(expense?.expenseNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="费用名称">—</NDescriptionsItem>
          <NDescriptionsItem label="关联客户">{{ formatCrmText(expense?.customerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="关联商机">{{ formatCrmText(expense?.opportunityName) }}</NDescriptionsItem>
          <NDescriptionsItem label="费用金额">{{ formatCrmMoney(expense?.amount) }}</NDescriptionsItem>
          <NDescriptionsItem label="费用类型">
            {{ expense?.expenseType ? crmLabel(CRM_EXPENSE_TYPE_LABEL, expense.expenseType) : '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="发生时间">{{ formatCrmDate(expense?.expenseDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="报销状态">
            <CrmStatusTag
              :code="expense?.status ?? ''"
              :label="expense?.status ? crmLabel(CRM_EXPENSE_STATUS_LABEL, expense.status) : '—'"
            />
          </NDescriptionsItem>
          <NDescriptionsItem label="负责人员">{{ formatCrmText(expense?.ownerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(expense?.createTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="备注信息" :span="3">{{ formatCrmText(expense?.remark) }}</NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NAlert type="info" :bordered="false" size="small" class="crm-finance-expense-detail__tip">
        「费用名称」后端暂无字段，显示「—」（随 BP 包补齐）。
      </NAlert>
    </NSpin>
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-expense-detail__card {
  margin-bottom: 12px;
}

.crm-finance-expense-detail__tip {
  margin-bottom: 12px;
}
</style>
