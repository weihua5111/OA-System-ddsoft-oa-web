<script setup lang="ts">
/**
 * 发票详情
 *
 * 20261027-chenweihua：原型的《发票管理》行内有「详情」动作，
 * 但 Axure 没有单独导出发票详情页 —— 这一页按《发票管理》的列 + 发票台账字段补齐，
 * 结构与回款单详情一致（基本信息 + 状态），不再编造原型里没有的页签。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { crmInvoiceApi, crmOrderApi } from '@/service/api/cmrs';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_INVOICE_STATUS_LABEL, CRM_INVOICE_TYPE_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmInvoice } from '@/types/api/cmrs';

defineOptions({ name: 'CrmFinanceInvoiceDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const invoice = ref<CrmInvoice | null>(null);
const orderTitle = ref('');

const invoiceId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    invoice.value = await crmInvoiceApi.detail(invoiceId.value);
    if (invoice.value?.orderId) {
      try {
        const orders = await crmOrderApi.list({});
        orderTitle.value = orders.find(item => item.id === invoice.value?.orderId)?.orderName ?? '';
      } catch {
        // 20261026-chenweihua：订单标题取不到就退回订单号。
        orderTitle.value = '';
      }
    }
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空值。
  } finally {
    loading.value = false;
  }
}

function goBack(): void {
  router.push('/cmrs/finance/invoice');
}

watch(
  () => invoiceId.value,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="发票详情" :description="invoice ? `发票号码 ${invoice.invoiceCode ?? invoice.invoiceNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
    </template>

    <NSpin :show="loading">
      <NCard title="基本信息" size="small" class="crm-finance-invoice-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem label="发票号码">{{ formatCrmText(invoice?.invoiceCode) }}</NDescriptionsItem>
          <NDescriptionsItem label="发票编码">{{ formatCrmText(invoice?.invoiceNo) }}</NDescriptionsItem>
          <NDescriptionsItem label="关联订单">
            {{ orderTitle || formatCrmText(invoice?.orderNo) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="关联客户">{{ formatCrmText(invoice?.customerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="开票日期">{{ formatCrmDate(invoice?.invoiceDate) }}</NDescriptionsItem>
          <NDescriptionsItem label="票据类型">
            {{ invoice?.invoiceType ? crmLabel(CRM_INVOICE_TYPE_LABEL, invoice.invoiceType) : '—' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="开票金额">{{ formatCrmMoney(invoice?.amount) }}</NDescriptionsItem>
          <NDescriptionsItem label="税额">{{ formatCrmMoney(invoice?.taxAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="发票状态">
            <CrmStatusTag
              :code="invoice?.status ?? ''"
              :label="invoice?.status ? crmLabel(CRM_INVOICE_STATUS_LABEL, invoice.status) : '—'"
            />
          </NDescriptionsItem>
          <NDescriptionsItem label="经手人员">{{ formatCrmText(invoice?.ownerName) }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间">{{ formatCrmDateTime(invoice?.createTime) }}</NDescriptionsItem>
          <NDescriptionsItem label="备注信息" :span="3">{{ formatCrmText(invoice?.remark) }}</NDescriptionsItem>
        </NDescriptions>
      </NCard>
    </NSpin>
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-invoice-detail__card {
  margin-bottom: 12px;
}
</style>
