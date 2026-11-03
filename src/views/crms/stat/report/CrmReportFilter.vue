<script setup lang="ts">
/**
 * 报表页筛选控件
 *
 * 20261027-chenweihua：报表页的筛选行有多种形态（人员 / 部门 / 下拉 / 年份 / 月份或区间 /
 * 排序），在页面里用 v-if 链展开会让「v-for + 多个分支」这种写法既难读又过不了 lint，
 * 所以抽成组件 —— 页面只管按定义表把控件排出来，控件自己按类型渲染。
 *
 * 20261028-chenweihua：外层包一个 div 是为了「多根节点」规则 ——
 * v-if / v-else-if 在根层会被算成多个根元素。
 */
import { computed } from 'vue';
import { NButton, NDatePicker, NDropdown, NSelect } from 'naive-ui';
import type { CrmReportFilterDef } from '@/views/crms/stat/report/registry';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 筛选定义 */
  filter: CrmReportFilterDef;
  /** 当前值 */
  value: string | number | [number, number] | null;
  /** 人员选项 */
  userOptions: CrmPickerOption[];
  /** 部门选项 */
  deptOptions: CrmPickerOption[];
  /** 年份选项 */
  yearOptions: { label: string; value: number }[];
  /** 统计粒度选项（按月 / 按日 / 按年） */
  granularityOptions: { label: string; value: string }[];
  /** 统计期间选项（近 12 个月） */
  periodOptions: { label: string; value: string }[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  change: [value: string | number | [number, number] | null];
  sort: [key: string];
}>();

/**
 * 统计粒度的可选项。
 *
 * 20261028-chenweihua：定义表给了 options 就用它（原型《办公数据统计》只有月/周/日三项），
 * 没给才退回页面通用的粒度选项 —— 原型自己就不统一，这里按各页原文走。
 */
const granularityChoices = computed(() => props.filter.options ?? props.granularityOptions);

/**
 * 排序下拉的选项。
 *
 * 20261028-chenweihua：NDropdown 回传的是 key，NSelect 用的是 value，
 * 同一份选项数组两处用得不一样，所以这里转一次。
 */
const sortChoices = computed(() => (props.filter.options ?? []).map(item => ({ label: item.label, key: item.value })));
</script>

<template>
  <div class="crm-report-filter crm-filter-row">
    <NSelect
      v-if="props.filter.type === 'user'"
      class="crm-report-filter__field"
      :value="props.value as string | null"
      :options="props.userOptions"
      filterable
      clearable
      :placeholder="props.filter.label"
      @update:value="(v: string | null) => emit('change', v)"
    />
    <NSelect
      v-else-if="props.filter.type === 'dept'"
      class="crm-report-filter__field"
      :value="props.value as string | null"
      :options="props.deptOptions"
      filterable
      clearable
      :placeholder="props.filter.label"
      @update:value="(v: string | null) => emit('change', v)"
    />
    <NSelect
      v-else-if="props.filter.type === 'select'"
      class="crm-report-filter__field"
      :value="props.value as string | null"
      :options="props.filter.options ?? []"
      clearable
      :placeholder="props.filter.label"
      @update:value="(v: string | null) => emit('change', v)"
    />
    <NSelect
      v-else-if="props.filter.type === 'year'"
      class="crm-report-filter__field"
      :value="props.value as number | null"
      :options="props.yearOptions"
      clearable
      :placeholder="props.filter.label"
      @update:value="(v: number | null) => emit('change', v)"
    />
    <NSelect
      v-else-if="props.filter.type === 'month'"
      class="crm-report-filter__field"
      :value="props.value as string | null"
      :options="granularityChoices"
      :placeholder="props.filter.label"
      @update:value="(v: string | null) => emit('change', v)"
    />
    <NSelect
      v-else-if="props.filter.type === 'period'"
      class="crm-report-filter__field"
      :value="props.value as string | null"
      :options="props.periodOptions"
      clearable
      :placeholder="props.filter.label"
      @update:value="(v: string | null) => emit('change', v)"
    />
    <NDatePicker
      v-else-if="props.filter.type === 'dateRange'"
      class="crm-report-filter__field"
      type="daterange"
      clearable
      :value="props.value as [number, number] | null"
      @update:value="(v: [number, number] | null) => emit('change', v)"
    />
    <NDatePicker
      v-else-if="props.filter.type === 'monthRange'"
      class="crm-report-filter__field"
      type="monthrange"
      clearable
      :value="props.value as [number, number] | null"
      @update:value="(v: [number, number] | null) => emit('change', v)"
    />
    <NDropdown
      v-else-if="props.filter.type === 'sort' && sortChoices.length"
      :options="sortChoices"
      @select="(key: string) => emit('sort', key)"
    >
      <NButton size="small">⇅ {{ props.filter.label }}</NButton>
    </NDropdown>
    <NButton v-else-if="props.filter.type === 'sort'" size="small" @click="emit('change', null)">
      ⇅ {{ props.filter.label }}
    </NButton>
  </div>
</template>

<style scoped>
.crm-report-filter {
  display: inline-flex;
  align-items: center;
}

.crm-report-filter__field {
  width: 180px;
}
</style>
