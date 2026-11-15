<script setup lang="ts">
// 20261115-mavis：采购风险线索面板（围标串标线索、回避命中、打分偏离、被拦截动作、公示异议）。
// 依赖：demo/procurement-metrics.ts（riskMetrics）。被依赖：procurement/cockpit/index.vue。
// 约束：指标值取自指标层；等级判定阈值在本文件集中声明，页面不散落魔法数；
//       等级只分高 / 中 / 低三档，用 NTag 标注，不加装饰性面板标签。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { riskMetrics } from '../../demo/procurement-metrics';

type RiskLevel = '高' | '中' | '低';
type TagType = 'error' | 'warning' | 'default';

interface RiskRow {
  key: string;
  label: string;
  valueText: string;
  desc: string;
  level: RiskLevel;
  tagType: TagType;
}

/** 离散度越低越可能存在陪标（见指标字典 quote_dispersion 口径） */
const DISPERSION_LOW = 0.05;
const DISPERSION_MID = 0.1;
/** 回避命中率分级阈值 */
const CONFLICT_MID = 0.05;
const CONFLICT_HIGH = 0.15;

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function levelOf(value: number, mid: number, high: number): { level: RiskLevel; tagType: TagType } {
  if (value >= high) return { level: '高', tagType: 'error' };
  if (value >= mid) return { level: '中', tagType: 'warning' };
  return { level: '低', tagType: 'default' };
}

const rows = computed<RiskRow[]>(() => {
  const risk = riskMetrics();
  const conflict = levelOf(risk.conflictRate, CONFLICT_MID, CONFLICT_HIGH);
  const dispersion = levelOf(risk.quoteDispersion, DISPERSION_LOW, DISPERSION_MID);
  const blocked = levelOf(risk.blockedActions, 1, 5);
  const objection = levelOf(risk.objectionCount, 1, 3);
  const deviation = levelOf(risk.warnCount, 1, 5);
  return [
    {
      key: 'conflict',
      label: '专家回避命中',
      valueText: `${risk.conflictHits} 人 / ${percent(risk.conflictRate)}`,
      desc: '与投标人存在关联而被回避的专家占比',
      level: conflict.level,
      tagType: conflict.tagType
    },
    {
      key: 'deviation',
      label: '打分偏离预警',
      valueText: `${risk.warnCount} 条 / 共 ${risk.deviationCount} 条`,
      desc: '评委打分相对均值偏离超过阈值的条数',
      level: deviation.level,
      tagType: deviation.tagType
    },
    {
      key: 'dispersion',
      label: '投标报价离散度',
      valueText: percent(risk.quoteDispersion),
      desc: '离散度偏低需关注陪标嫌疑',
      level: dispersion.level,
      tagType: dispersion.tagType
    },
    {
      key: 'blocked',
      label: '被拦截的操作',
      valueText: `${risk.blockedActions} 次`,
      desc: '前置校验未通过而被拦截的流程动作',
      level: blocked.level,
      tagType: blocked.tagType
    },
    {
      key: 'objection',
      label: '公示异议记录',
      valueText: `${risk.objectionCount} 条`,
      desc: '中标候选人公示期内的异议登记',
      level: objection.level,
      tagType: objection.tagType
    }
  ];
});
</script>

<template>
  <section class="risk-panel">
    <h3 class="panel-title">风险线索</h3>
    <div class="list">
      <div v-for="row in rows" :key="row.key" class="list-row">
        <div class="row-main">
          <span class="row-label">{{ row.label }}</span>
          <span class="row-desc">{{ row.desc }}</span>
        </div>
        <div class="row-right">
          <span class="row-value">{{ row.valueText }}</span>
          <NTag size="small" :bordered="false" :type="row.tagType">{{ row.level }}</NTag>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.risk-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.list {
  display: flex;
  flex-direction: column;
}
.list-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  transition: background-color 0.15s ease;
}
.list-row:hover {
  background: var(--pv-fill);
}
.row-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.row-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.row-desc {
  font-size: 12px;
  color: var(--pv-faint);
}
.row-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.row-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
</style>
