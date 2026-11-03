<script setup lang="ts">
/**
 * 商机列表筛选区（结构级 1:1 对齐 Axure 原型《全部商机》）
 *
 * 20261027-chenweihua：主筛选行严格按原型：
 * 搜索关键词 / 商机来源 / 商机阶段 / 成交机率 / 预计签单日期 / 查询 / 重置 / 高级搜索。
 *
 * <p>高级搜索面板（原型）：商机来源 / 商机分类 / 商机类型 / 获取日期 / 下次跟进 / 所属部门。
 */
import { ref } from 'vue';
import type { CrmCustomerSource, CrmOpportunityStage } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import {
  OPPORTUNITY_CATEGORY_FIELD_OPTIONS,
  OPPORTUNITY_PROBABILITY_OPTIONS,
  OPPORTUNITY_SOURCE_OPTIONS,
  OPPORTUNITY_STAGE_OPTIONS,
  OPPORTUNITY_TYPE_OPTIONS
} from '../filters';
import type { OpportunityFilterValue } from '../filters';

interface Props {
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 客户选项加载中 */
  customerLoading: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  search: [];
  reset: [];
  customerSearch: [keyword: string];
}>();

/** 筛选态：双向绑定到页面 */
const form = defineModel<OpportunityFilterValue>('filters', { required: true });

/** 高级搜索面板是否展开 */
const advancedShow = ref(false);

function onSourceChange(value: string | null): void {
  form.value.source = value as CrmCustomerSource | null;
}

function onStageChange(value: string | null): void {
  form.value.stage = value as CrmOpportunityStage | null;
}
</script>

<template>
  <div class="opportunity-filter crm-filter-row">
    <div class="opportunity-filter__row">
      <NInput
        :value="form.keyword"
        placeholder="搜索关键词"
        clearable
        class="opportunity-filter__keyword"
        @update:value="v => (form.keyword = v ?? '')"
      />
      <NSelect
        :value="form.source"
        :options="OPPORTUNITY_SOURCE_OPTIONS"
        clearable
        placeholder="商机来源"
        class="opportunity-filter__item"
        @update:value="onSourceChange"
      />
      <NSelect
        :value="form.stage"
        :options="OPPORTUNITY_STAGE_OPTIONS"
        clearable
        placeholder="商机阶段"
        class="opportunity-filter__item"
        @update:value="onStageChange"
      />
      <NSelect
        :value="form.probability"
        :options="OPPORTUNITY_PROBABILITY_OPTIONS"
        clearable
        placeholder="成交机率"
        class="opportunity-filter__item"
        @update:value="v => (form.probability = v)"
      />
      <NDatePicker
        :formatted-value="form.expectedCloseRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="预计签单日期"
        class="opportunity-filter__date"
        @update:formatted-value="v => (form.expectedCloseRange = v)"
      />
      <NSpace :size="8" :wrap="false">
        <NButton type="primary" @click="emit('search')">查询</NButton>
        <NButton @click="emit('reset')">重置</NButton>
        <NButton text type="primary" @click="advancedShow = !advancedShow">高级搜索</NButton>
      </NSpace>
    </div>

    <!-- 原型的「高级搜索」展开面板 -->
    <div v-if="advancedShow" class="opportunity-filter__advanced">
      <NSelect
        :value="form.source"
        :options="OPPORTUNITY_SOURCE_OPTIONS"
        clearable
        placeholder="商机来源"
        class="opportunity-filter__item"
        @update:value="onSourceChange"
      />
      <NSelect
        :value="form.category"
        :options="OPPORTUNITY_CATEGORY_FIELD_OPTIONS"
        clearable
        placeholder="商机分类"
        class="opportunity-filter__item"
        @update:value="v => (form.category = v)"
      />
      <NSelect
        :value="form.oppType"
        :options="OPPORTUNITY_TYPE_OPTIONS"
        clearable
        placeholder="商机类型"
        class="opportunity-filter__item"
        @update:value="v => (form.oppType = v)"
      />
      <NDatePicker
        :formatted-value="form.getDateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        placeholder="获取日期"
        class="opportunity-filter__date"
        @update:formatted-value="v => (form.getDateRange = v)"
      />
      <NDatePicker
        :formatted-value="form.nextFollowupRange"
        type="datetimerange"
        value-format="yyyy-MM-dd HH:mm:ss"
        clearable
        placeholder="下次跟进"
        class="opportunity-filter__date"
        @update:formatted-value="v => (form.nextFollowupRange = v)"
      />
      <NInput
        :value="form.deptId"
        placeholder="所属部门"
        clearable
        class="opportunity-filter__item"
        @update:value="v => (form.deptId = v)"
      />
    </div>
  </div>
</template>

<style scoped>
.opportunity-filter__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.opportunity-filter__keyword {
  width: 200px;
}

.opportunity-filter__item {
  width: 150px;
}

.opportunity-filter__date {
  width: 240px;
}

.opportunity-filter__advanced {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  margin-top: 4px;
  border-radius: 6px;
  background: rgb(var(--n-color-hover));
}
</style>
