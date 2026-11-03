<script setup lang="ts">
/**
 * 祝福发送记录档筛选区
 *
 * 20261028-chenweihua：筛选位按原型《祝福记录》照抄 ——
 * 发送时间 / 祝福类型 / 发送方式 / 发送状态 / 查询 / 重置。
 *
 * <p>「发送时间」后端关怀查询只有一组落在生日上的日期区间，没有发送时间入参，
 * 这一项当前只对已加载的这一页生效；
 * 20261102-chenweihua：「发送状态」后端已能精确下发（BP-07 补了 send_status 列），
 * 筛选位从禁用改为可用。
 */
import { CRM_CARE_TYPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmCareSendStatus, CrmCareType } from '@/types/api/crms';
import type { CustomerCareWishFilterValue } from '../customerCareWish';
import { CARE_WISH_CHANNEL_OPTIONS, CARE_WISH_SEND_STATUS_OPTIONS } from '../customerCareWish';

interface Props {
  /** 筛选态 */
  filters: CustomerCareWishFilterValue;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: CustomerCareWishFilterValue];
  search: [];
  reset: [];
}>();

const careTypeOptions = buildCrmOptions(CRM_CARE_TYPE_LABEL);

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<CustomerCareWishFilterValue>): void {
  emit('update:filters', { ...props.filters, ...partial });
}

/** 毫秒时间戳 → yyyy-MM-dd */
function toText(range: [number, number]): [string, string] {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const text = (timestamp: number): string => {
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  return [text(range[0]), text(range[1])];
}

/** yyyy-MM-dd → 毫秒时间戳（回显用） */
function toRange(value: [string, string] | null): [number, number] | null {
  if (!value) return null;
  const start = new Date(`${value[0]}T00:00:00`).getTime();
  const end = new Date(`${value[1]}T00:00:00`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return [start, end];
}
</script>

<template>
  <div class="customer-care-wish-filter crm-filter-row">
    <NDatePicker
      type="daterange"
      clearable
      :value="toRange(props.filters.sendDateRange)"
      placeholder="发送时间"
      class="customer-care-wish-filter__range"
      @update:value="(v: [number, number] | null) => patch({ sendDateRange: v ? toText(v) : null })"
    />
    <NSelect
      :value="props.filters.careType"
      :options="careTypeOptions"
      clearable
      placeholder="祝福类型"
      class="customer-care-wish-filter__item"
      @update:value="(v: CrmCareType | null) => patch({ careType: v })"
    />
    <NSelect
      :value="props.filters.sendChannel"
      :options="CARE_WISH_CHANNEL_OPTIONS"
      clearable
      placeholder="发送方式"
      class="customer-care-wish-filter__item"
      @update:value="(v: string | null) => patch({ sendChannel: v })"
    />
    <NSelect
      :value="props.filters.sendStatus"
      :options="CARE_WISH_SEND_STATUS_OPTIONS"
      clearable
      placeholder="发送状态"
      class="customer-care-wish-filter__item"
      @update:value="(v: CrmCareSendStatus | null) => patch({ sendStatus: v })"
    />
    <NButton type="primary" @click="emit('search')">查询</NButton>
    <NButton @click="emit('reset')">重置</NButton>
  </div>
</template>

<style scoped>
.customer-care-wish-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.customer-care-wish-filter__item {
  width: 170px;
}

.customer-care-wish-filter__range {
  width: 240px;
}
</style>
