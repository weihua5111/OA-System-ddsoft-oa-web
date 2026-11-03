<script setup lang="ts">
/**
 * 目标达成统计的汇总行 + 导出按钮 + 明细表
 *
 * 20261028-chenweihua：汇总与明细用同一份按月聚合数据 ——
 * 汇总里的目标 / 完成 / 完成率是明细的合计，两边口径一散，
 * 就会出现「汇总写着 100%，明细逐行加起来只有 60%」这种没人查得清的矛盾。
 *
 * <p>20261029-chenweihua：明细表**不分页** —— 原型一张表就是 12 行月度明细、底下没有分页条，
 * 而本页的数据量恒为「一年 12 个月」，加分页只会把最后两个月藏到第二页去。
 *
 * <p>20261028-chenweihua：导出走前端 CSV（共享的 exportCrmCsv），不走后端导出任务 ——
 * 后端导出任务按业务资源取数，业绩目标模块导的是原始目标记录（编号 / 名称 / 指标 / 周期），
 * 与本页看到的月度聚合表不是同一份数据；这一张表又是全量（一年 12 行），
 * 不存在「只导出了当前页」的问题。
 */
import { computed } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/crms/utils/export';
import type { CrmExportColumn } from '@/views/crms/utils/export';
import { formatCompletionRate, formatTargetValue, hasAnyData, sumTargets } from '../targetAggregation';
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
  /** 空态文案（页签缺后端口径时说明缺的是哪个口径） */
  emptyText?: string;
}

const props = withDefaults(defineProps<Props>(), { loading: false, emptyText: '暂无目标数据' });

/**
 * 表格列。
 *
 * 20261029-chenweihua：「时间」列保持纯文本 —— 原型《新增客户》把它做成蓝色链接、
 * 《新增商机》又是黑字，两张原型自相矛盾，而且原型里没有可跳转的明细页，
 * 做个假的链接比纯文本更让人点得空。
 */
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

/**
 * 汇总文案。
 *
 * 20261029-chenweihua：按原型原文写死分隔符（第一个逗号后、完成率冒号后各有一个空格），
 * 原型文案逐字对齐，不做「顺手」排版。
 */
const summaryText = computed(() => {
  const total = sumTargets(props.rows);
  const hasData = hasAnyData(props.rows);
  const target = formatTargetValue(total.target, props.valueType, hasData);
  const achieved = formatTargetValue(total.achieved, props.valueType, hasData);
  const rate = hasData ? formatCompletionRate(total.achieved, total.target) : '—';
  return `${props.targetTitle}：${target}， ${props.achievedTitle}：${achieved}，完成率： ${rate}`;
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
      :data="props.rows"
      :loading="props.loading"
      :pagination="false"
      :row-key="(row: TargetAchievementRow) => row.period"
    >
      <template #empty>
        <NEmpty :description="props.emptyText" size="small" />
      </template>
    </NDataTable>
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
