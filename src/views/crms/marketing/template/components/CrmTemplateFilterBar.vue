<script setup lang="ts">
/**
 * 模板档筛选区
 *
 * 20261029-chenweihua：筛选位按原型《短信模板》《邮件模板》照抄 ——
 * 搜索关键词 / 模板分类 / 创建时间 / 创建人员 / 查询 / 重置。
 *
 * <p>创建时间是「日期范围」组件（Axure 注释写明格式 YYYY-MM-DD - YYYY-MM-DD）。
 */
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { TemplateFilterValue } from '../template';

interface Props {
  /** 筛选态 */
  filters: TemplateFilterValue;
  /**
   * 模板分类选项。
   *
   * 20261102-chenweihua：列的是**真实存在的分类**（从 /crm/template-category/list 取），
   * 不再是写死的「祝福短信 / 促销广告 / 日常短信 / 其它」——
   * 写死那套在下拉里点得到、库里却查不到，筛出来永远是 0 行。
   */
  categoryOptions: { label: string; value: string }[];
  /** 人员选项（创建人员） */
  userOptions: CrmPickerOption[];
  /** 查询中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{
  'update:filters': [value: TemplateFilterValue];
  search: [];
  reset: [];
}>();

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<TemplateFilterValue>): void {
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
  <div class="crm-template-filter crm-filter-row">
    <NInput
      :value="props.filters.keyword"
      placeholder="搜索关键词"
      clearable
      class="crm-template-filter__item"
      @update:value="onKeywordChange"
    />
    <NSelect
      :value="props.filters.category"
      :options="props.categoryOptions"
      class="crm-template-filter__item"
      @update:value="(v: string) => patch({ category: v })"
    />
    <NDatePicker
      type="daterange"
      clearable
      :value="toRange(props.filters.createDateRange)"
      placeholder="创建时间"
      class="crm-template-filter__range"
      @update:value="(v: [number, number] | null) => patch({ createDateRange: v ? toText(v) : null })"
    />
    <NSelect
      :value="props.filters.creatorId"
      :options="props.userOptions"
      filterable
      clearable
      placeholder="创建人员"
      class="crm-template-filter__item"
      @update:value="(v: string | null) => patch({ creatorId: v })"
    />
    <NButton type="primary" :loading="props.loading" @click="emit('search')">查询</NButton>
    <NButton @click="emit('reset')">重置</NButton>
  </div>
</template>

<style scoped>
.crm-template-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.crm-template-filter__item {
  width: 170px;
}

.crm-template-filter__range {
  width: 240px;
}
</style>
