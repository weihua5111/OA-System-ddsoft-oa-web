<script setup lang="ts">
/**
 * 竞争对手筛选区
 *
 * 20261027-chenweihua：筛选位按原型《竞争对手》照抄 —— 搜索关键词 / 竞争能力 / 创建时间 /
 * 负责人员 / 发布人员 / 查询 / 重置，右端「高级搜索」放行业与城市（后端支持，原型主行放不下）。
 *
 * <p>20261027-chenweihua：这里用**显式 props + emits**而不是 defineModel ——
 * 本仓 ESLint 禁止 `v-model:xxx`（vue/no-v-model-argument）。
 */
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CompetitorFilterValue } from '../competitorFilters';

interface Props {
  /** 筛选态 */
  filters: CompetitorFilterValue;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 竞争能力选项（后端暂无该字段，筛选位禁用） */
  abilityOptions: { label: string; value: string }[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: CompetitorFilterValue];
  search: [];
  reset: [];
}>();

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<CompetitorFilterValue>): void {
  emit('update:filters', { ...props.filters, ...partial });
}
</script>

<template>
  <div class="competitor-filter crm-filter-row">
    <div class="competitor-filter__row">
      <NSpace :size="8" align="center" :wrap="true">
        <NInput
          :value="props.filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="competitor-filter__item"
          @update:value="v => patch({ keyword: v })"
          @keyup:enter="emit('search')"
        />
        <NTooltip trigger="hover">
          <template #trigger>
            <NSelect
              :value="props.filters.ability"
              :options="props.abilityOptions"
              clearable
              disabled
              placeholder="竞争能力"
              class="competitor-filter__item"
              @update:value="v => patch({ ability: v })"
            />
          </template>
          后端竞争对手表还没有「竞争能力」字段，补齐后这个筛选位才能用
        </NTooltip>
        <NDatePicker
          :formatted-value="props.filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="competitor-filter__date"
          @update:formatted-value="v => patch({ dateRange: v })"
        />
        <NSelect
          :value="props.filters.ownerId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="负责人员"
          class="competitor-filter__item"
          @update:value="v => patch({ ownerId: v })"
        />
        <NSelect
          :value="props.filters.publisherId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="发布人员"
          class="competitor-filter__item"
          @update:value="v => patch({ publisherId: v })"
        />
        <NButton type="primary" @click="emit('search')">查询</NButton>
        <NButton @click="emit('reset')">重置</NButton>
      </NSpace>

      <NPopover trigger="click" placement="bottom-end">
        <template #trigger>
          <NButton text type="primary" class="competitor-filter__advanced">高级搜索</NButton>
        </template>
        <div class="competitor-filter__advanced-panel">
          <NSpace :size="8" align="center" :wrap="true">
            <NInput
              :value="props.filters.industry"
              placeholder="行业"
              clearable
              class="competitor-filter__item"
              @update:value="v => patch({ industry: v })"
            />
            <NInput
              :value="props.filters.city"
              placeholder="城市"
              clearable
              class="competitor-filter__item"
              @update:value="v => patch({ city: v })"
            />
            <NButton type="primary" size="small" @click="emit('search')">搜索</NButton>
          </NSpace>
        </div>
      </NPopover>
    </div>
  </div>
</template>

<style scoped>
.competitor-filter__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.competitor-filter__item {
  width: 160px;
}

.competitor-filter__date {
  width: 250px;
}

.competitor-filter__advanced-panel {
  padding: 4px 2px;
}
</style>
