<script setup lang="ts">
// 20261115-mavis：指标字典抽屉（全部指标的名称、口径、公式、来源、频率、责任人与目标值）。
// 依赖：demo/procurement-metrics.ts（metricDictionary/METRIC_TARGETS）。被依赖：procurement/cockpit/index.vue。
// 约束：字典条目与目标值一律取自指标层，页面不新增/不修改口径；未在目标表内的指标标注「未设目标值」。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { METRIC_TARGETS, metricDictionary } from '../../demo/procurement-metrics';
import type { MetricDef } from '../../demo/procurement-metrics';
// 20261226-chenweihua：口径说明收成问号悬停提示
import PvHelpTip from '../../components/PvHelpTip.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

const props = defineProps<{ show: boolean }>();

const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

/** 指标 key → 目标值文案（只登记 METRIC_TARGETS 里有的口径） */
const TARGET_TEXT: Record<string, string> = {
  tender_coverage: `≥ ${METRIC_TARGETS.tenderCoverageHigh * 100}%`,
  saving_rate: `${METRIC_TARGETS.savingRateLow * 100}% ~ ${METRIC_TARGETS.savingRateHigh * 100}%`,
  single_source_rate: `≤ ${METRIC_TARGETS.maverickRateLow * 100}%`,
  publicity_days: `≥ ${METRIC_TARGETS.publicityMinDays} 日`
};

function targetOf(key: string): string {
  return TARGET_TEXT[key] ?? '未设目标值';
}

// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => metricDictionary.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const columns = computed<DataTableColumns<MetricDef>>(() => [
  {
    title: '指标',
    key: 'name',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: m =>
      h('div', { class: 'name-cell' }, [
        h('span', { class: 'name-text' }, m.name),
        h('span', { class: 'name-key' }, m.key)
      ])
  },
  { title: '口径', key: 'definition', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '计算式', key: 'formula', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '数据来源', key: 'source', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '刷新频率', key: 'frequency', width: 90 },
  { title: '责任部门', key: 'owner', width: 110 },
  {
    title: '目标值',
    key: 'target',
    width: 130,
    render: m => {
      const text = targetOf(m.key);
      return h(
        NTag,
        { size: 'small', bordered: false, type: text === '未设目标值' ? 'default' : 'primary' },
        () => text
      );
    }
  }
]);
</script>

<template>
  <NDrawer
    :show="props.show"
    :width="720"
    placement="right"
    title="指标字典"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <!-- 20261226-chenweihua：口径说明由整块文字收进标题后的问号悬停提示，不再占版面 -->
    <div class="dict-head">
      <span class="dict-title">指标字典</span>
      <PvHelpTip>
        共 {{ metricDictionary.length }} 条指标，口径、计算式与责任人一并列出；未在目标表内的指标标注「未设目标值」。
      </PvHelpTip>
    </div>
    <NDataTable
      :ref="setTable"
      :columns="columns"
      :data="metricDictionary"
      :row-key="(row: MetricDef) => row.key"
      :bordered="false"
      size="small"
      :max-height="560"
      :pagination="pagination"
      :scroll-x="1420"
    />
  </NDrawer>
</template>

<style scoped>
/* 20261226-chenweihua：抽屉标题 + 问号悬停提示同行对齐 */
.dict-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px;
}
.dict-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.name-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
:deep(.name-text) {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.name-key) {
  font-size: 11px;
  color: var(--pv-faint);
}
</style>
