<script setup lang="ts">
/**
 * 客户详情 · 资料详情页签
 *
 * 20261029-chenweihua：原型的「资料详情」分四块：
 * ① 基本信息（客户名称 / 助记名称 / 客户类型 / 所属行业 / 客户星级 / 客户来源 / 客户状态 / 客户归属）
 * ② 附加信息（所在地区 / 详细地址 / 企业规模 / 上级客户 / 下级客户 / 备注信息）
 * ③ 财务信息（已成交 / 已回款 / 已开票 / 未开票 / 潜在交易 / 费用总金额）
 * ④ 系统信息（系统编号 / 协作人员 / 所属部门 / 创建人员 / 前归属人 / 前所属部门 / 各时间戳）
 * 另加一段「竞争对手公司名称」（原型《资料详情_1》里的那一段）。
 *
 * <p>后端没有的字段保留字段位并显示「—」：
 * 助记名称 / 上级客户 / 下级客户（库里有父子关系）/ 前归属人 / 前所属部门（后端包 BP-10）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { crmExpenseApi, crmInvoiceApi, crmOpportunityApi, crmPaymentApi } from '@/service/api/crms';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/crms';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCustomer } from '@/types/api/crms';
import CustomerCompetitorPanel from './CustomerCompetitorPanel.vue';

interface Props {
  /** 当前客户 */
  customer: CrmCustomer | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 点「编辑」 */
  edit: [];
}>();

/** 财务信息（按该客户的单据汇总） */
const finance = ref({
  paidAmount: 0,
  invoicedAmount: 0,
  opportunityAmount: 0,
  expenseAmount: 0
});

/** 已成交金额 */
const dealAmount = computed(() => props.customer?.totalAmount ?? 0);

/** 未开票金额 = 已成交金额 - 已开票金额 */
const uninvoicedAmount = computed(() => dealAmount.value - finance.value.invoicedAmount);

async function loadFinance(): Promise<void> {
  const customerId = props.customer?.id;
  if (!customerId) return;
  try {
    const [payment, invoice, opportunity, expense] = await Promise.all([
      crmPaymentApi.page({ customerId, pageNum: 1, pageSize: 200 }),
      crmInvoiceApi.page({ customerId, pageNum: 1, pageSize: 200 }),
      crmOpportunityApi.page({ customerId, pageNum: 1, pageSize: 200 }),
      crmExpenseApi.page({ customerId, pageNum: 1, pageSize: 200 })
    ]);
    finance.value = {
      paidAmount: payment.rows.reduce((sum, row) => sum + (row.amount ?? 0), 0),
      invoicedAmount: invoice.rows.reduce((sum, row) => sum + (row.amount ?? 0), 0),
      opportunityAmount: opportunity.rows
        .filter(row => row.status === 'open')
        .reduce((sum, row) => sum + (row.amount ?? 0), 0),
      expenseAmount: expense.rows.reduce((sum, row) => sum + (row.amount ?? 0), 0)
    };
  } catch {
    // 20261029-chenweihua：请求层已冒泡，这里保留上一次汇总值不塞 0 假装「没有金额」。
  }
}

/** 星级文案 */
const levelText = computed(() => (props.customer ? `${props.customer.level} 星` : '—'));

/** 客户归属文案（原型是「赵小刚 (已锁定，到期时间10/30)」） */
const ownerText = computed(() => {
  const customer = props.customer;
  if (!customer) return '—';
  const owner = formatCrmText(customer.ownerName);
  if (!customer.protectFlag) return owner;
  return `${owner}（已锁定，到期时间${formatCrmDateTime(customer.protectExpireDate)}）`;
});

/** 协作人员 */
const teamText = computed(() => (props.customer?.team ?? []).map(member => member.name).join('、') || '—');

const exportQuery = computed<Record<string, unknown>>(() => ({ customerId: props.customer?.id ?? '' }));

const exportColumns = computed(() => [
  { key: 'customerNo', title: '系统编号' },
  { key: 'customerName', title: '客户名称' },
  { key: 'customerType', title: '客户类型' },
  { key: 'industry', title: '所属行业' },
  { key: 'status', title: '客户状态' },
  { key: 'ownerName', title: '客户归属' }
]);

watch(
  () => props.customer?.id,
  () => loadFinance().catch(() => undefined)
);

onMounted(() => loadFinance().catch(() => undefined));
</script>

<template>
  <div class="crm-customer-profile">
    <section>
      <div class="crm-customer-profile__bar">
        <h4 class="crm-customer-profile__title">基本信息</h4>
        <NSpace :size="8" align="center">
          <NButton size="small" @click="emit('edit')">编辑</NButton>
          <CrmExportDropdown module="customer" :query="exportQuery" :columns="exportColumns" file-name="客户资料" />
        </NSpace>
      </div>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="客户名称：">{{ formatCrmText(customer?.customerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="助记名称：">—</NDescriptionsItem>
        <NDescriptionsItem label="客户类型：">
          {{ customer ? crmLabel(CRM_CUSTOMER_TYPE_LABEL, customer.customerType) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="所属行业：">{{ formatCrmText(customer?.industry) }}</NDescriptionsItem>
        <NDescriptionsItem label="客户星级：">{{ levelText }}</NDescriptionsItem>
        <NDescriptionsItem label="客户来源：">
          {{ customer?.source ? crmLabel(CRM_CUSTOMER_SOURCE_LABEL, customer.source) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户状态：">
          {{ customer ? crmLabel(CRM_CUSTOMER_STATUS_LABEL, customer.status) : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="客户归属：">{{ ownerText }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-profile__title">附加信息</h4>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="所在地区：">{{ formatCrmText(customer?.region) }}</NDescriptionsItem>
        <NDescriptionsItem label="详细地址：">{{ formatCrmText(customer?.address) }}</NDescriptionsItem>
        <NDescriptionsItem label="企业规模：">{{ formatCrmText(customer?.scale) }}</NDescriptionsItem>
        <NDescriptionsItem label="上级客户：">—</NDescriptionsItem>
        <NDescriptionsItem label="下级客户：">—</NDescriptionsItem>
        <NDescriptionsItem label="备注信息：">{{ formatCrmText(customer?.remark) }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-profile__title">财务信息</h4>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="已成交金额：">{{ formatCrmMoney(dealAmount) }}</NDescriptionsItem>
        <NDescriptionsItem label="已回款金额：">{{ formatCrmMoney(finance.paidAmount) }}</NDescriptionsItem>
        <NDescriptionsItem label="已开票金额：">{{ formatCrmMoney(finance.invoicedAmount) }}</NDescriptionsItem>
        <NDescriptionsItem label="未开票金额：">{{ formatCrmMoney(uninvoicedAmount) }}</NDescriptionsItem>
        <NDescriptionsItem label="潜在交易金额：">{{ formatCrmMoney(finance.opportunityAmount) }}</NDescriptionsItem>
        <NDescriptionsItem label="费用总金额：">{{ formatCrmMoney(finance.expenseAmount) }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <section>
      <h4 class="crm-customer-profile__title">系统信息</h4>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="系统编号：">{{ formatCrmText(customer?.customerNo) }}</NDescriptionsItem>
        <NDescriptionsItem label="协作人员：">{{ teamText }}</NDescriptionsItem>
        <NDescriptionsItem label="所属部门：">{{ formatCrmText(customer?.deptName) }}</NDescriptionsItem>
        <NDescriptionsItem label="创建人员：">{{ formatCrmText(customer?.ownerName) }}</NDescriptionsItem>
        <NDescriptionsItem label="前归属人：">—</NDescriptionsItem>
        <NDescriptionsItem label="前所属部门：">—</NDescriptionsItem>
        <NDescriptionsItem label="创建时间：">{{ formatCrmDateTime(customer?.createTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="更新时间：">{{ formatCrmDateTime(customer?.updateTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="最后跟进：">{{ formatCrmDateTime(customer?.lastFollowupTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="下次跟进：">{{ formatCrmDateTime(customer?.nextFollowupTime) }}</NDescriptionsItem>
      </NDescriptions>
    </section>

    <CustomerCompetitorPanel :customer-id="customer?.id ?? ''" />
  </div>
</template>

<style scoped>
.crm-customer-profile__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.crm-customer-profile__title {
  padding: 4px 0;
  margin: 0 0 8px;
  font-size: 14px;
}
</style>
