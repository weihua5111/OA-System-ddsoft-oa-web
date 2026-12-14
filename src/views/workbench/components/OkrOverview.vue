<script setup lang="ts">
// OKR 概览只呈现统计接口真实返回的字段；接口未提供的「KR 更新率」不编造，改用同口径的风险目标。
import { computed } from 'vue';
import type { OkrObjective, OkrSummary } from '@/types/api/okr';

const props = defineProps<{
  summary: OkrSummary | null;
  objectives: OkrObjective[];
  cycleName: string;
  loading: boolean;
}>();

const emit = defineEmits<{
  (e: 'open'): void;
  (e: 'create'): void;
}>();

defineOptions({ name: 'WorkbenchOkrOverview' });

function percent(value: number | null | undefined): string {
  if (value === null || value === undefined) return '--';
  return `${Math.round(value * 100)}%`;
}

function count(value: number | undefined): string {
  return value === undefined ? '--' : String(value);
}

/** 对齐率 = 有上级目标的目标数 / 当前周期目标数；无目标时返回 null，界面显示 -- */
const alignmentRate = computed<number | null>(() => {
  if (!props.objectives.length) return null;
  const aligned = props.objectives.filter(item => item.parentId && item.parentId !== '0').length;
  return aligned / props.objectives.length;
});

const scorePercent = computed(() => {
  const score = props.summary?.avgScore;
  return score === null || score === undefined ? 0 : Math.round(score * 100);
});

const riskCount = computed(() => {
  if (!props.summary) return null;
  return (props.summary.atRiskCount ?? 0) + (props.summary.offTrackCount ?? 0);
});
</script>

<template>
  <section class="iw-panel">
    <div class="iw-panel-head">
      <h3 class="iw-panel-title">OKR 概览</h3>
      <button type="button" class="iw-link" @click="emit('open')">OKR 看板 →</button>
    </div>

    <NSpin :show="loading" size="small">
      <div class="iw-stat-grid">
        <div class="iw-stat">
          <span class="iw-stat-label">目标完成度</span>
          <strong class="iw-stat-value">{{ percent(summary?.avgScore) }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">对齐率</span>
          <strong class="iw-stat-value">{{ percent(alignmentRate) }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">目标数</span>
          <strong class="iw-stat-value">{{ count(summary?.objectiveCount) }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">KR 数</span>
          <strong class="iw-stat-value">{{ count(summary?.krCount) }}</strong>
        </div>
        <div class="iw-stat">
          <span class="iw-stat-label">正常推进</span>
          <strong class="iw-stat-value">{{ count(summary?.onTrackCount) }}</strong>
        </div>
        <div class="iw-stat is-alert">
          <span class="iw-stat-label">风险 / 偏离</span>
          <strong class="iw-stat-value">{{ riskCount === null ? '--' : riskCount }}</strong>
        </div>
      </div>

      <div class="iw-panel-subhead">
        <span>部门 OKR 完成度</span>
        <span class="iw-cycle">{{ cycleName || '当前周期' }}</span>
      </div>
      <div class="iw-meter">
        <NProgress type="line" :percentage="scorePercent" :height="8" :show-indicator="false" />
        <span class="iw-meter-value">{{ percent(summary?.avgScore) }}</span>
      </div>

      <div class="iw-okr-actions">
        <button type="button" class="iw-link" @click="emit('create')">+ 新建 OKR</button>
      </div>
    </NSpin>
  </section>
</template>

<style scoped>
.iw-panel-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 14px 0 8px;
  font-size: 13px;
  font-weight: 600;
}
.iw-cycle {
  font-size: 12px;
  font-weight: 400;
  color: var(--iw-muted);
}
.iw-meter {
  display: flex;
  align-items: center;
  gap: 10px;
}
.iw-meter :deep(.n-progress) {
  flex: 1;
}
.iw-meter-value {
  min-width: 36px;
  font-size: 12px;
  color: var(--iw-muted);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.iw-okr-actions {
  margin-top: 12px;
}
</style>
