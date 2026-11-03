<script setup lang="ts">
/**
 * 客户关怀（客户生日查询档）筛选区
 *
 * 20261028-chenweihua：筛选位按原型《客户关怀》照抄 ——
 * 7天内过生日客户 / 客户状态 / 客户类型 / 客户星级 / 状态 / 查询 / 重置。
 *
 * <p>取值抄 Axure 注释原文（客户状态是「了解产品 / 正在跟进 / 正在试用…」，
 * 客户类型是「企业客户 / 个人客户」，客户星级是五颗星），
 * 不套用后端另一套枚举文案 —— 两套词混在一页上，用户会以为是同一个东西的两种叫法。
 *
 * <p>「客户状态 / 客户类型 / 客户星级」后端关怀查询没有这三个入参
 * （字段挂在客户档案上），筛选位保留但禁用并说明；
 * 「7天内过生日客户」后端也没有生日区间入参，当前只对已加载的这一页过滤。
 */
import { CRM_CARE_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import {
  CRM_CUSTOMER_LEVEL_OPTIONS,
  CRM_CUSTOMER_STATUS_OPTIONS,
  CRM_CUSTOMER_TYPE_OPTIONS
} from '@/views/crms/marketing/components/customerAttributeOptions';
import type { CustomerCareFilterValue } from '../customerCareFilters';

interface Props {
  /** 筛选态 */
  filters: CustomerCareFilterValue;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: CustomerCareFilterValue];
  search: [];
  reset: [];
}>();

const statusOptions = buildCrmOptions(CRM_CARE_STATUS_LABEL);

/** 「7天内过生日客户」的候选天数 */
const BIRTHDAY_OPTIONS = [
  { label: '7天内过生日客户', value: 7 },
  { label: '15天内过生日客户', value: 15 },
  { label: '30天内过生日客户', value: 30 }
];

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<CustomerCareFilterValue>): void {
  emit('update:filters', { ...props.filters, ...partial });
}
</script>

<template>
  <div class="customer-care-filter crm-filter-row">
    <div class="customer-care-filter__row">
      <NSelect
        :value="props.filters.birthdayWithinDays"
        :options="BIRTHDAY_OPTIONS"
        clearable
        placeholder="7天内过生日客户"
        class="customer-care-filter__item"
        @update:value="v => patch({ birthdayWithinDays: v })"
      />
      <NTooltip>
        <template #trigger>
          <NSelect
            :value="props.filters.customerStatus"
            :options="CRM_CUSTOMER_STATUS_OPTIONS"
            clearable
            disabled
            placeholder="客户状态"
            class="customer-care-filter__item"
            @update:value="v => patch({ customerStatus: v })"
          />
        </template>
        客户状态挂在客户档案上，关怀记录查询接口没有这个入参
      </NTooltip>
      <NTooltip>
        <template #trigger>
          <NSelect
            :value="props.filters.customerType"
            :options="CRM_CUSTOMER_TYPE_OPTIONS"
            clearable
            disabled
            placeholder="客户类型"
            class="customer-care-filter__item"
            @update:value="v => patch({ customerType: v })"
          />
        </template>
        客户类型挂在客户档案上，关怀记录查询接口没有这个入参
      </NTooltip>
      <NTooltip>
        <template #trigger>
          <NSelect
            :value="props.filters.customerLevel"
            :options="CRM_CUSTOMER_LEVEL_OPTIONS"
            clearable
            disabled
            placeholder="客户星级"
            class="customer-care-filter__item"
            @update:value="v => patch({ customerLevel: v })"
          />
        </template>
        客户星级挂在客户档案上，关怀记录查询接口没有这个入参
      </NTooltip>
      <NSelect
        :value="props.filters.status"
        :options="statusOptions"
        clearable
        placeholder="状态"
        class="customer-care-filter__item"
        @update:value="v => patch({ status: v })"
      />
      <NButton type="primary" @click="emit('search')">查询</NButton>
      <NButton @click="emit('reset')">重置</NButton>
    </div>
  </div>
</template>

<style scoped>
.customer-care-filter__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.customer-care-filter__item {
  width: 170px;
}
</style>
