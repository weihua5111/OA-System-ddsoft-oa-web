<script setup lang="ts">
/**
 * 目标达成统计的汇总行 + 导出按钮 + 明细表
 *
 * 20261028-chenweihua：汇总与明细用同一份按月聚合数据 ——
 * 汇总里的目标 / 完成 / 完成率是明细的合计，两边口径一散，
 * 就会出现「汇总写着 100%，明细逐行加起来只有 60%」这种没人查得清的矛盾。
 *
 * <p>20261028-chenweihua：导出走前端 CSV（共享的 exportCrmCsv），不走后端导出任务 ——
 * 后端导出任务的 module 只有各业务资源名，没有统计模块；
 * 而这张表一年最多 12 行，本身就是全量，不存在「只导出了当前页」的问题。
 */
import { computed, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/cmrs/utils/export';
import type { CrmExportColumn } from '@/views/cmrs/utils/export';
import CrmStatPagination from '@/views/cmrs/stat/components/CrmStatPagination.vue';
import { formatCompletionRate, formatTargetValue, sumTargets } from '../targetAggregation';
import type { TargetAchievementRow, TargetValueType } from '../targetAggregation';

interface Props {
  /** 按月聚合后的达成数据 */
  rows: TargetAchievementRow[];
  /** 金额口径还是数量口径 */
  valueType: TargetValueType;
  /** 目标列名 */
  targetTitle: string;
  /** 完成列名 */
  achievedTitle: string;
  /** 导出文件名（不含时间戳） */
  fileNameBase: string;
  /** 加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

/** 当前页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);

/** 当前页的行（统计接口返回全量，分页在前端做） */
const pageRows = computed(() => props.rows.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

/** 表格列 */
const columns = computed<DataTableColumns<TargetAchievementRow>>(() => [
  { title: '时间', key: 'period', width: 140 },
  {
    title: props.targetTitle,
    key: 'target',
    width: 160,
    align: 'right',
    render: row => formatTargetValue(row.target, props.valueType, row.hasData)
  },
  {
    title: props.achievedTitle,
    key: 'achieved',
    width: 160,
    align: 'right',
    render: row => formatTargetValue(row.achieved, props.valueType, row.hasData)
  },
  {
    title: '完成率',
    key: 'rate',
    width: 120,
    align: 'right',
    render: row => (row.hasData ? formatCompletionRate(row.achieved, row.target) : '—')
  }
]);

/** 汇总文案：目标数量：10,000，完成数量：10,000，完成率：100% */
const summaryText = computed(() => {
  const total = sumTargets(props.rows);
  const target = formatTargetValue(total.target, props.valueType, true);
  const achieved = formatTargetValue(total.achieved, props.valueType, true);
  const rate = formatCompletionRate(total.achieved, total.target);
  return `${props.targetTitle}：${target}，${props.achievedTitle}：${achieved}，完成率：${rate}`;
});

/** 导出列（与表格可见列一致） */
const exportColumns = computed<CrmExportColumn<TargetAchievementRow>[]>(() => [
  { title: '时间', key: 'period' },
  {
    title: props.targetTitle,
    key: 'target',
    get: row => formatTargetValue(row.target, props.valueType, row.hasData)
  },
  {
    title: props.achievedTitle,
    key: 'achieved',
    get: row => formatTargetValue(row.achieved, props.valueType, row.hasData)
  },
  {
    title: '完成率',
    key: 'rate',
    get: row => (row.hasData ? formatCompletionRate(row.achieved, row.target) : '—')
  }
]);

/** 导出全年明细 */
function handleExport(): void {
  exportCrmCsv(props.rows, exportColumns.value, buildCrmExportFileName(props.fileNameBase));
}
</script>

<template>
  <div class="crm-target-detail">
    <div class="crm-target-detail__summary">
      <NText class="crm-target-detail__summary-text">{{ summaryText }}</NText>
      <NButton @click="handleExport">
        <template #icon>
          <span>⇩</span>
        </template>
        导出
      </NButton>
    </div>

    <NDataTable
      size="small"
      :bordered="false"
      :columns="columns"
      :data="pageRows"
      :loading="props.loading"
      :pagination="false"
      :row-key="(row: TargetAchievementRow) => row.period"
    >
      <template #empty>
        <NEmpty description="暂无目标数据" size="small" />
      </template>
    </NDataTable>

    <CrmStatPagination
      :page="page"
      :page-size="pageSize"
      :item-count="props.rows.length"
      @update:page="(v: number) => (page = v)"
      @update:page-size="(v: number) => (pageSize = v)"
    />
  </div>
</template>

<style scoped>
.crm-target-detail__summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.crm-target-detail__summary-text {
  font-size: 14px;
}
</style>
