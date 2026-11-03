<script setup lang="ts">
/**
 * 群发审核档筛选区
 *
 * 20261027-chenweihua：筛选位按原型《群发审核》照抄 ——
 * 搜索关键词 / 审核状态 / 提交时间 / 审批时间 / 提交人员 / 查询 / 重置。
 *
 * <p>「审批时间」后端群发查询没有对应入参（只有一组落在 create_time 上的日期区间），
 * 这一项当前只对已加载的这一页生效，页面上写明。
 */
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { MassSendAuditFilterValue, MassSendAuditStatus } from './massSendAudit';
import { MASS_SEND_AUDIT_STATUS_OPTIONS } from './massSendAudit';

interface Props {
  /** 筛选态 */
  filters: MassSendAuditFilterValue;
  /** 人员选项（提交人员） */
  userOptions: CrmPickerOption[];
  /** 查询中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{
  'update:filters': [value: MassSendAuditFilterValue];
  search: [];
  reset: [];
}>();

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<MassSendAuditFilterValue>): void {
  emit('update:filters', { ...props.filters, ...partial });
}

/** 关键词：可清空的输入框回传 null，这里统一收敛成空串 */
function onKeywordChange(value: string | null): void {
  patch({ keyword: value ?? '' });
}

/** 毫秒时间戳 → yyyy-MM-dd（后端日期区间接收的格式） */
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
  <div class="mass-send-audit-filter crm-filter-row">
    <NInput
      :value="props.filters.keyword"
      placeholder="搜索关键词"
      clearable
      class="mass-send-audit-filter__item"
      @update:value="onKeywordChange"
    />
    <NSelect
      :value="props.filters.auditStatus"
      :options="MASS_SEND_AUDIT_STATUS_OPTIONS"
      class="mass-send-audit-filter__item"
      @update:value="(v: MassSendAuditStatus) => patch({ auditStatus: v })"
    />
    <NDatePicker
      type="daterange"
      clearable
      :value="toRange(props.filters.submitDateRange)"
      placeholder="提交时间"
      class="mass-send-audit-filter__range"
      @update:value="(v: [number, number] | null) => patch({ submitDateRange: v ? toText(v) : null })"
    />
    <NDatePicker
      type="daterange"
      clearable
      :value="toRange(props.filters.auditDateRange)"
      placeholder="审批时间"
      class="mass-send-audit-filter__range"
      @update:value="(v: [number, number] | null) => patch({ auditDateRange: v ? toText(v) : null })"
    />
    <NSelect
      :value="props.filters.submitterId"
      :options="props.userOptions"
      filterable
      clearable
      placeholder="提交人员"
      class="mass-send-audit-filter__item"
      @update:value="(v: string | null) => patch({ submitterId: v })"
    />
    <NButton type="primary" :loading="props.loading" @click="emit('search')">查询</NButton>
    <NButton @click="emit('reset')">重置</NButton>
  </div>
</template>

<style scoped>
.mass-send-audit-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mass-send-audit-filter__item {
  width: 170px;
}

.mass-send-audit-filter__range {
  width: 240px;
}
</style>
