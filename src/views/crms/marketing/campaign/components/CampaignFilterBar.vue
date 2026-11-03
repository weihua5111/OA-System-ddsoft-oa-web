<script setup lang="ts">
/**
 * 营销活动筛选区
 *
 * 20261027-chenweihua：筛选位按原型《营销活动》照抄 —— 搜索关键词 / 活动类型 / 活动状态 /
 * 发布时间 / 负责人员 / 查询 / 重置，右端是「高级搜索」。
 *
 * <p>20261027-chenweihua：这里用**显式 props + emits**而不是 defineModel ——
 * 本仓 ESLint 禁止 `v-model:xxx`（vue/no-v-model-argument）。
 */
import { CRM_CAMPAIGN_STATUS_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CampaignFilterValue } from '../campaignFilters';

interface Props {
  /** 筛选态 */
  filters: CampaignFilterValue;
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 活动类型下拉选项 */
  campaignTypeOptions: { label: string; value: string }[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:filters': [value: CampaignFilterValue];
  search: [];
  reset: [];
}>();

const statusOptions = buildCrmOptions(CRM_CAMPAIGN_STATUS_LABEL);

/** 改一个筛选字段就整份回传 —— 筛选态是一个对象，局部改容易漏同步 */
function patch(partial: Partial<CampaignFilterValue>): void {
  emit('update:filters', { ...props.filters, ...partial });
}
</script>

<template>
  <div class="campaign-filter crm-filter-row">
    <div class="campaign-filter__row">
      <NSpace :size="8" align="center" :wrap="true">
        <NInput
          :value="props.filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="campaign-filter__item"
          @update:value="v => patch({ keyword: v })"
          @keyup:enter="emit('search')"
        />
        <NSelect
          :value="props.filters.campaignType"
          :options="props.campaignTypeOptions"
          clearable
          placeholder="活动类型"
          class="campaign-filter__item"
          @update:value="v => patch({ campaignType: v })"
        />
        <NSelect
          :value="props.filters.status"
          :options="statusOptions"
          clearable
          placeholder="活动状态"
          class="campaign-filter__item"
          @update:value="v => patch({ status: v })"
        />
        <NDatePicker
          :formatted-value="props.filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="campaign-filter__date"
          @update:formatted-value="v => patch({ dateRange: v })"
        />
        <NSelect
          :value="props.filters.ownerId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="负责人员"
          class="campaign-filter__item"
          @update:value="v => patch({ ownerId: v })"
        />
        <NButton type="primary" @click="emit('search')">查询</NButton>
        <NButton @click="emit('reset')">重置</NButton>
      </NSpace>

      <NPopover trigger="click" placement="bottom-end">
        <template #trigger>
          <NButton text type="primary" class="campaign-filter__advanced">高级搜索</NButton>
        </template>
        <div class="campaign-filter__advanced-panel">
          <NSpace :size="8" align="center" :wrap="true">
            <NDatePicker
              :formatted-value="props.filters.startDateRange"
              type="daterange"
              value-format="yyyy-MM-dd"
              clearable
              class="campaign-filter__date"
              @update:formatted-value="v => patch({ startDateRange: v })"
            />
            <NDatePicker
              :formatted-value="props.filters.endDateRange"
              type="daterange"
              value-format="yyyy-MM-dd"
              clearable
              class="campaign-filter__date"
              @update:formatted-value="v => patch({ endDateRange: v })"
            />
            <NButton type="primary" size="small" @click="emit('search')">搜索</NButton>
            <NButton size="small" @click="emit('reset')">重置</NButton>
          </NSpace>
        </div>
      </NPopover>
    </div>
  </div>
</template>

<style scoped>
.campaign-filter__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.campaign-filter__item {
  width: 160px;
}

.campaign-filter__date {
  width: 250px;
}

.campaign-filter__advanced-panel {
  padding: 4px 2px;
}
</style>
