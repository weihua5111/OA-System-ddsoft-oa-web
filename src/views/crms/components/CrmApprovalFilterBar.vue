<script setup lang="ts">
/**
 * 审批族筛选条（申请单页 / 审批列表页共用）
 *
 * 20261029-chenweihua：
 * 原型这两页的筛选行结构完全一样：上面一排「搜索关键词 + 查询 + 重置」，
 * 下面一排是各列的列头筛选（提交时间 / 提交人员 / 审批状态 …）。
 * 抽成共用组件，两边只传「筛哪些项」，避免两页各写一遍后慢慢长歪。
 *
 * <p><b>人员筛选项由页面传入</b>：用户选择器要走 /admin/userselector/list，
 * 加载逻辑放在页面里，组件只负责渲染 —— 这样组件本身不发请求，
 * 也不会在两个页面里各留一份一模一样的加载代码。
 */
import { computed } from 'vue';
import { NButton, NDatePicker, NInput, NSelect, NSpace } from 'naive-ui';
import { getApprovalFilterRange, getApprovalFilterText, patchApprovalFilters } from './approval-filters';
import type { CrmApprovalFilterDef, CrmApprovalFilters } from './approval-filters';

interface Props {
  filters: CrmApprovalFilters;
  /** 列头筛选项 */
  fields: CrmApprovalFilterDef[];
  /** 人员筛选项的选项列表 */
  personOptions?: { label: string; value: string }[];
  loading?: boolean;
  /** 搜索框占位文案 */
  keywordPlaceholder?: string;
}

const props = withDefaults(defineProps<Props>(), {
  personOptions: () => [],
  loading: false,
  keywordPlaceholder: '搜索关键词'
});

const emit = defineEmits<{
  'update:filters': [value: CrmApprovalFilters];
  search: [];
  reset: [];
}>();

function updateKeyword(value: string | null): void {
  emit('update:filters', { ...props.filters, keyword: value ?? '' });
}

/** 下拉 / 人员选择：回传可能是 null（清空），这里统一成空串 */
function updateSelect(key: string, value: string | null): void {
  emit('update:filters', patchApprovalFilters(props.filters, { [key]: value ?? '' }));
}

/** 日期区间：Naive UI 回传毫秒时间戳对，清空时回传 null */
function updateRange(key: string, value: [number, number] | null): void {
  emit('update:filters', patchApprovalFilters(props.filters, { [key]: value ?? undefined }));
}

/** 文本筛选项 */
function updateText(key: string, value: string | null): void {
  emit('update:filters', patchApprovalFilters(props.filters, { [key]: value ?? '' }));
}

/**
 * 按控件类型把筛选项分组。
 *
 * 20261029-chenweihua：Vue 的 `<template v-for>` 不能带 key，
 * 所以这里先把项按控件类型分开，模板里每组各自 v-for，key 放在真元素上。
 */
const selectFields = computed(() => props.fields.filter(field => field.control === 'select'));
const personFields = computed(() => props.fields.filter(field => field.control === 'person'));
const rangeFields = computed(() => props.fields.filter(field => field.control === 'dateRange'));
const textFields = computed(() => props.fields.filter(field => field.control === 'text'));
</script>

<template>
  <div class="crm-approval-filter crm-filter-row">
    <NSpace :size="8" align="center" class="crm-approval-filter__row">
      <NInput
        :value="filters.keyword"
        :placeholder="keywordPlaceholder"
        clearable
        class="crm-approval-filter__search"
        @update:value="updateKeyword"
        @keyup:enter="emit('search')"
      />
      <NButton type="primary" :loading="loading" @click="emit('search')">查询</NButton>
      <NButton @click="emit('reset')">重置</NButton>
      <slot name="extra" />
    </NSpace>

    <NSpace :size="8" align="center" class="crm-approval-filter__row">
      <NSelect
        v-for="field in selectFields"
        :key="field.key"
        :value="getApprovalFilterText(filters, field.key) || null"
        :options="field.options || []"
        :placeholder="field.placeholder || field.label"
        clearable
        class="crm-approval-filter__item"
        @update:value="v => updateSelect(field.key, v)"
      />
      <NSelect
        v-for="field in personFields"
        :key="field.key"
        :value="getApprovalFilterText(filters, field.key) || null"
        :options="personOptions"
        :placeholder="field.placeholder || field.label"
        clearable
        filterable
        class="crm-approval-filter__item"
        @update:value="v => updateSelect(field.key, v)"
      />
      <NDatePicker
        v-for="field in rangeFields"
        :key="field.key"
        :value="getApprovalFilterRange(filters, field.key)"
        type="daterange"
        clearable
        class="crm-approval-filter__range"
        @update:value="v => updateRange(field.key, v)"
      />
      <NInput
        v-for="field in textFields"
        :key="field.key"
        :value="getApprovalFilterText(filters, field.key)"
        :placeholder="field.placeholder || field.label"
        clearable
        class="crm-approval-filter__item"
        @update:value="v => updateText(field.key, v)"
      />
      <span v-for="field in fields" :key="`${field.key}-label`" class="crm-approval-filter__label">
        {{ field.label }}
      </span>
    </NSpace>
  </div>
</template>

<style scoped>
.crm-approval-filter__row {
  margin-bottom: 8px;
}

.crm-approval-filter__search {
  width: 220px;
}

.crm-approval-filter__item {
  width: 140px;
}

.crm-approval-filter__range {
  width: 240px;
}

.crm-approval-filter__label {
  color: var(--n-text-color-3);
  font-size: 12px;
}
</style>
