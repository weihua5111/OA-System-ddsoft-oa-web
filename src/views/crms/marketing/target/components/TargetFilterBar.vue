<script setup lang="ts">
/**
 * 业绩目标筛选区
 *
 * 20261026-chenweihua：月份与季度是互斥口径 —— 周期是月就只给月份、是季就只给季度、
 * 是年就都不给。三个档位同时摆在筛选区，用户填出「月 + 季度」这种组合后
 * 查出来的永远是空列表，还以为库里没数据。
 */
import { CRM_TARGET_METRIC_LABEL, CRM_TARGET_PERIOD_LABEL, CRM_TARGET_SCOPE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { CRM_TARGET_MONTH_MAX, CRM_TARGET_QUARTER_MAX } from '@/views/crms/marketing/target/targetPeriod';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { TargetFilterValue } from '../targetFilters';

interface Props {
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
}

defineProps<Props>();

const emit = defineEmits<{
  search: [];
  reset: [];
}>();

/** 筛选态：双向绑定到页面 */
const form = defineModel<TargetFilterValue>('filters', { required: true });

const scopeOptions = buildCrmOptions(CRM_TARGET_SCOPE_LABEL);
const metricOptions = buildCrmOptions(CRM_TARGET_METRIC_LABEL);
const periodOptions = buildCrmOptions(CRM_TARGET_PERIOD_LABEL);

/** 月份只在「月」周期下出现 */
const showMonth = (): boolean => form.value.period === null || form.value.period === 'month';

/** 季度只在「季」周期下出现 */
const showQuarter = (): boolean => form.value.period === null || form.value.period === 'quarter';
</script>

<template>
  <div class="target-filter">
    <div class="target-filter__row">
      <NInput
        :value="form.keyword"
        placeholder="目标编号 / 目标名称"
        clearable
        class="target-filter__item"
        @update:value="v => (form.keyword = v)"
      />
      <NSelect
        :value="form.targetScope"
        :options="scopeOptions"
        clearable
        placeholder="目标范围"
        class="target-filter__item"
        @update:value="v => (form.targetScope = v)"
      />
      <NSelect
        :value="form.metric"
        :options="metricOptions"
        clearable
        placeholder="指标"
        class="target-filter__item"
        @update:value="v => (form.metric = v)"
      />
      <NSelect
        :value="form.period"
        :options="periodOptions"
        clearable
        placeholder="周期"
        class="target-filter__item"
        @update:value="v => (form.period = v)"
      />
      <NInputNumber
        :value="form.year"
        :min="1970"
        :max="9999"
        :show-button="false"
        placeholder="年份"
        clearable
        class="target-filter__year"
        @update:value="v => (form.year = v)"
      />
      <NInputNumber
        v-if="showMonth()"
        :value="form.month"
        :min="1"
        :max="CRM_TARGET_MONTH_MAX"
        :show-button="false"
        placeholder="月份"
        clearable
        class="target-filter__slot"
        @update:value="v => (form.month = v)"
      />
      <NInputNumber
        v-if="showQuarter()"
        :value="form.quarter"
        :min="1"
        :max="CRM_TARGET_QUARTER_MAX"
        :show-button="false"
        placeholder="季度"
        clearable
        class="target-filter__slot"
        @update:value="v => (form.quarter = v)"
      />
      <NSelect
        :value="form.ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="负责人"
        class="target-filter__item"
        @update:value="v => (form.ownerId = v)"
      />
      <NSpace :size="8">
        <NButton type="primary" @click="emit('search')">查询</NButton>
        <NButton @click="emit('reset')">重置</NButton>
      </NSpace>
    </div>
    <NText depth="3" class="target-filter__hint">
      月 / 季 / 年三种周期互斥：月目标只填月份、季目标只填季度、年目标两者都留空。
    </NText>
  </div>
</template>

<style scoped>
.target-filter__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.target-filter__item {
  width: 170px;
}

.target-filter__year {
  width: 110px;
}

.target-filter__slot {
  width: 100px;
}

.target-filter__hint {
  display: block;
  margin-top: 6px;
  font-size: 12px;
}
</style>
