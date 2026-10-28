<script setup lang="ts">
/**
 * 客户详情 · 归属记录面板
 *
 * 20261027-chenweihua：原型的「归属记录」页签列是
 * 目前归属 / 原来归属 / 客户类型 / 客户状态 / 所属行业 / 保护起始 / 保护截止 / 操作方式 / 操作人 / 操作时间，
 * 顶部还有一个日期范围筛选。
 *
 * <p>库里没有归属变更历史表（fe_crm_customer 只有当前的 owner / 保护期），
 * 所以这一页先按原型的列与筛选把结构做出来，数据入口留空并写明来源 ——
 * 后端包 BP-10 交付「归属变更流水表」后，这里只需换掉取数那一处。
 */
import { computed, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmCustomer } from '@/types/api/cmrs';

interface Props {
  /** 当前客户 */
  customer: CrmCustomer | null;
}

const props = defineProps<Props>();

/** 日期范围（原型筛选行） */
const dateRange = ref<[number, number] | null>(null);

interface OwnershipRow {
  id: string;
  currentOwner: string;
  previousOwner: string;
  customerType: string;
  status: string;
  industry: string;
  protectStart: string;
  protectEnd: string;
  actionType: string;
  operator: string;
  operateTime: string;
}

/**
 * 当前归属 / 保护期来自客户本身。
 *
 * 20261027-chenweihua：这是**当前状态**而不是变更流水 ——
 * 原型这一页要的是历史，后端还没有历史表（后端包 BP-10），
 * 这里先给一行当前状态并标注，避免让人误以为这是完整的历史。
 */
const rows = computed<OwnershipRow[]>(() => {
  const customer = props.customer;
  if (!customer) return [];
  return [
    {
      id: customer.id,
      currentOwner: formatCrmText(customer.ownerName),
      previousOwner: '—',
      customerType: crmLabel(CRM_CUSTOMER_TYPE_LABEL, customer.customerType),
      status: crmLabel(CRM_CUSTOMER_STATUS_LABEL, customer.status),
      industry: formatCrmText(customer.industry),
      protectStart: '—',
      protectEnd: formatCrmDate(customer.protectExpireDate),
      actionType: customer.isPublic ? '移入公海' : '自己领取',
      operator: formatCrmText(customer.ownerName),
      operateTime: formatCrmDate(customer.createTime)
    }
  ];
});

const columns = computed<DataTableColumns<OwnershipRow>>(() => [
  { title: '目前归属', key: 'currentOwner', width: 110 },
  { title: '原来归属', key: 'previousOwner', width: 110 },
  { title: '客户类型', key: 'customerType', width: 110 },
  { title: '客户状态', key: 'status', width: 110 },
  { title: '所属行业', key: 'industry', width: 130 },
  { title: '保护起始', key: 'protectStart', width: 120 },
  { title: '保护截止', key: 'protectEnd', width: 120 },
  { title: '操作方式', key: 'actionType', width: 110 },
  { title: '操作人', key: 'operator', width: 110 },
  { title: '操作时间', key: 'operateTime', width: 160 }
]);

const rowKey = (row: OwnershipRow): string => row.id;
</script>

<template>
  <div class="crm-customer-ownership">
    <div class="crm-customer-ownership__filter">
      <NDatePicker
        :value="dateRange"
        type="daterange"
        clearable
        placeholder="选择日期范围"
        class="crm-customer-ownership__range"
        @update:value="v => (dateRange = v)"
      />
      <NText depth="3" class="crm-customer-ownership__note">
        归属变更流水表尚未建立（后端包 BP-10），当前只展示该客户的**当前归属状态**，不是历史记录
      </NText>
    </div>
    <NDataTable size="small" :bordered="false" :columns="columns" :data="rows" :row-key="rowKey" :scroll-x="1100" />
  </div>
</template>

<style scoped>
.crm-customer-ownership__filter {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-customer-ownership__range {
  width: 260px;
}

.crm-customer-ownership__note {
  font-size: 12px;
}
</style>
