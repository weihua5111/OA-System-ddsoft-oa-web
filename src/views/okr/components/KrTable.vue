<script setup lang="ts">
/**
 * OKR KR 列表（从页面抽离以控页面行数）
 * 20261010-chenweihua:KR 表格在 4 个页面复用，抽出来后页面只做编排；
 * 用 NDataTable + row-props 而不是自绘表格，排序/空态/骨架都是 NaiveUI 现成能力。
 */
import { computed, defineComponent, h } from 'vue';
import type { PropType } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NDataTable, NTag } from 'naive-ui';
import { KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import { calcProgress } from '@/views/okr/utils/score';
import { formatMetricValue } from '@/views/okr/utils/format';
import { confidenceColor, confidenceLabel } from '@/views/okr/utils/confidence';
import type { Confidence, KrType, MetricType, OkrKeyResult } from '@/types/api/okr';
import StatusBadge from './StatusBadge.vue';
import KrWeightBar from './KrWeightBar.vue';

const props = withDefaults(
  defineProps<{
    /** KR 列表 */
    rows: OkrKeyResult[];
    /** 是否显示加载骨架 */
    loading?: boolean;
    /** 点击行回调（跳 KR 详情） */
    onRowClick?: (kr: OkrKeyResult) => void;
    /** 是否显示信心度列 */
    showConfidence?: boolean;
    /** 信心度取值函数（KR 本身无信心度字段，需由打卡记录派生） */
    confidenceOf?: (kr: OkrKeyResult) => Confidence;
  }>(),
  { loading: false, onRowClick: undefined, showConfidence: false, confidenceOf: undefined }
);

function percent(kr: OkrKeyResult): number {
  return (
    calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    }) * 100
  );
}

/**
 * 表格内的信心度单元格
 * 20261010-chenweihua:表格列只需要「色点 + 文案」，挂NPopover 会撑爆列宽，
 * 故这里只渲染轻量标记，「不参与评分」的完整说明留给 ConfidenceTag。
 */
const ConfidenceCell = defineComponent({
  name: 'OkrKrConfidenceCell',
  props: { value: { type: String as PropType<Confidence | undefined>, default: undefined } },
  setup(cellProps) {
    return () => {
      if (!cellProps.value) return h('span', { class: 'okr-kr-table__muted' }, '未打卡');
      const color = confidenceColor(cellProps.value);
      return h('span', { class: 'okr-kr-table__confidence' }, [
        h('i', { style: { background: color } }),
        h('span', { style: { color } }, confidenceLabel(cellProps.value))
      ]);
    };
  }
});

const columns = computed<DataTableColumns<OkrKeyResult>>(() => {
  const list: DataTableColumns<OkrKeyResult> = [
    { title: 'KR 标题', key: 'title', minWidth: 240, ellipsis: { tooltip: true } },
    {
      title: '指标',
      key: 'metric',
      width: 190,
      render: row =>
        h('span', { class: 'okr-kr-table__metric' }, [
          h(
            NTag,
            { size: 'small', bordered: false },
            { default: () => METRIC_TYPE_LABEL[row.metricType as MetricType] }
          ),
          h('span', { class: 'okr-kr-table__numbers' }, [
            `${formatMetricValue(row.currentValue, row.metricType)} / ${formatMetricValue(row.targetValue, row.metricType)}`
          ])
        ])
    },
    { title: '类型', key: 'krType', width: 90, render: row => KR_TYPE_LABEL[row.krType as KrType] },
    {
      title: '权重 / 进度',
      key: 'progress',
      width: 190,
      render: row =>
        h(KrWeightBar, {
          weight: row.weight,
          achievement: percent(row),
          startValue: row.startValue,
          targetValue: row.targetValue,
          currentValue: row.currentValue,
          direction: row.direction,
          compact: true
        })
    },
    { title: '负责人', key: 'ownerName', width: 90 },
    { title: '状态', key: 'status', width: 100, render: row => h(StatusBadge, { status: row.status, size: 'tiny' }) }
  ];

  // 信心度列插在「负责人」之前；不展示时不占列宽
  if (props.showConfidence) {
    list.splice(5, 0, {
      title: '信心度',
      key: 'confidence',
      width: 110,
      render: row => h(ConfidenceCell, { value: props.confidenceOf?.(row) })
    });
  }
  return list;
});

/** 行点击：整行可点，故显式 cursor: pointer 由样式负责，这里只派发事件 */
function rowProps(row: OkrKeyResult) {
  return {
    style: 'cursor: pointer',
    onClick: () => props.onRowClick?.(row)
  };
}
</script>

<template>
  <div class="okr-kr-table">
    <NSkeleton v-if="loading" :repeat="6" />
    <NDataTable
      v-else
      class="okr-kr-table__table"
      size="small"
      :columns="columns"
      :data="rows"
      :row-props="rowProps"
      :bordered="false"
    />
  </div>
</template>

<style scoped>
.okr-kr-table__metric {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-kr-table__numbers {
  font-variant-numeric: tabular-nums;
  color: var(--okr-text-secondary);
  font-size: 13px;
}

.okr-kr-table__confidence {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
  font-size: 12px;
}

.okr-kr-table__confidence i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.okr-kr-table__muted {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
