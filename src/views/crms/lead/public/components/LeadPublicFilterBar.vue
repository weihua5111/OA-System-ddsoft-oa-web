<script setup lang="ts">
/**
 * 公共线索主筛选行（结构级 1:1 对齐原型《公共线索》）
 *
 * 20261028-chenweihua：筛选位按原型截图照抄 ——
 * 搜索关键词 / 线索来源 / 线索状态 / 前归属人 / 最后跟进 / 查询 / 重置，右侧是「高级搜索」入口。
 *
 * <p>「前归属人」后端没有入参（库里没有归属变更流水表），
 * 控件保留但禁用并说明原因。
 */
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_LEAD_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmCustomerSource, CrmLeadStatus } from '@/types/api/crms';
import type { LeadPublicFilterValue } from '../leadPublicFilters';

interface Props {
  /** 筛选态 */
  filters: LeadPublicFilterValue;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: LeadPublicFilterValue];
  'update:advancedShow': [value: boolean];
  search: [];
  reset: [];
}>();

const sourceOptions = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);
const statusOptions = buildCrmOptions(CRM_LEAD_STATUS_LABEL);

function patch(partial: Partial<LeadPublicFilterValue>): void {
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
  <div class="crm-lead-public__filter crm-filter-row">
    <NInput
      :value="props.filters.keyword"
      placeholder="搜索关键词"
      clearable
      class="crm-lead-public__item"
      @update:value="(v: string | null) => patch({ keyword: v ?? '' })"
    />
    <NSelect
      :value="props.filters.source"
      :options="sourceOptions"
      clearable
      placeholder="线索来源"
      class="crm-lead-public__item"
      @update:value="(v: CrmCustomerSource | null) => patch({ source: v })"
    />
    <NSelect
      :value="props.filters.status"
      :options="statusOptions"
      clearable
      placeholder="线索状态"
      class="crm-lead-public__item"
      @update:value="(v: CrmLeadStatus | null) => patch({ status: v })"
    />
    <NTooltip>
      <template #trigger>
        <NSelect
          :value="props.filters.previousOwnerId"
          clearable
          disabled
          placeholder="前归属人"
          class="crm-lead-public__item"
          @update:value="(v: string | null) => patch({ previousOwnerId: v })"
        />
      </template>
      线索表没有归属变更流水，「前归属人」暂时拿不到（进度总表 BP-10）
    </NTooltip>
    <NDatePicker
      type="daterange"
      clearable
      :value="toRange(props.filters.lastFollowupRange)"
      placeholder="最后跟进"
      class="crm-lead-public__range"
      @update:value="(v: [number, number] | null) => patch({ lastFollowupRange: v ? toText(v) : null })"
    />
    <NButton type="primary" @click="emit('search')">查询</NButton>
    <NButton @click="emit('reset')">重置</NButton>
    <NButton text type="primary" @click="emit('update:advancedShow', true)">
      <template #icon>
        <span>⚲</span>
      </template>
      高级搜索
    </NButton>
  </div>
</template>

<style scoped>
.crm-lead-public__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crm-lead-public__item {
  width: 170px;
}

.crm-lead-public__range {
  width: 240px;
}
</style>
