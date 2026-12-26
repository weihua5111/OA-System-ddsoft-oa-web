<script setup lang="ts">
// 20261114-chenweihua：伙伴健康度四象限（活跃度 × 治理健康）。
// 依赖：health.vue 传入的行数据（参与度总分 / 治理健康分 / 象限）、demo/governance（ACTIVE_SPLIT / HEALTH_SPLIT）。被依赖：health.vue。
// 约束：两条分界线阈值一律取自数据层常量（活跃线＝参与度 good 线，健康线＝治理健康分线），
//       象限归属由行数据给出，散点只负责定位。
import { computed } from 'vue';
import { ACTIVE_SPLIT, HEALTH_SPLIT } from '../demo/governance';
// 20261226-chenweihua：图例口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

interface MatrixRow {
  partnerId: string;
  partnerName: string;
  activeScore: number;
  healthScore: number;
  quadrant: 'excellent' | 'good' | 'watch' | 'risk';
}

const props = defineProps<{ rows: MatrixRow[] }>();
const emit = defineEmits<{ (e: 'pick', partnerId: string): void }>();

const quadrantLabel: Record<MatrixRow['quadrant'], string> = {
  excellent: '优秀',
  good: '良好',
  watch: '关注',
  risk: '风险'
};

const points = computed(() =>
  props.rows.map(r => ({
    id: r.partnerId,
    partnerId: r.partnerId,
    name: r.partnerName,
    activeScore: r.activeScore,
    healthScore: r.healthScore,
    left: r.activeScore,
    bottom: r.healthScore,
    quadrant: r.quadrant
  }))
);

const cells = computed(() => [
  {
    key: 'excellent',
    quadrant: 'excellent' as const,
    label: quadrantLabel.excellent,
    desc: '活跃 × 治理健康双达标',
    cls: 'cell-excellent',
    style: {
      left: `${ACTIVE_SPLIT}%`,
      bottom: `${HEALTH_SPLIT}%`,
      width: `${100 - ACTIVE_SPLIT}%`,
      height: `${100 - HEALTH_SPLIT}%`
    }
  },
  {
    key: 'good',
    quadrant: 'good' as const,
    label: quadrantLabel.good,
    desc: '治理健康，活跃不足',
    cls: 'cell-good',
    style: { left: '0%', bottom: `${HEALTH_SPLIT}%`, width: `${ACTIVE_SPLIT}%`, height: `${100 - HEALTH_SPLIT}%` }
  },
  {
    key: 'watch',
    quadrant: 'watch' as const,
    label: quadrantLabel.watch,
    desc: '活跃但绩效/合规/风险有缺口',
    cls: 'cell-watch',
    style: { left: `${ACTIVE_SPLIT}%`, bottom: '0%', width: `${100 - ACTIVE_SPLIT}%`, height: `${HEALTH_SPLIT}%` }
  },
  {
    key: 'risk',
    quadrant: 'risk' as const,
    label: quadrantLabel.risk,
    desc: '双低，流失风险最高',
    cls: 'cell-risk',
    style: { left: '0%', bottom: '0%', width: `${ACTIVE_SPLIT}%`, height: `${HEALTH_SPLIT}%` }
  }
]);

function countOf(q: MatrixRow['quadrant']): number {
  return props.rows.filter(r => r.quadrant === q).length;
}
</script>

<template>
  <div class="hm-matrix">
    <div class="hm-plot">
      <!-- 坐标系单独一层：与 ::before 边框同矩形，避免象限块越出边框、压住轴标签 -->
      <div class="hm-plot-inner">
        <div v-for="c in cells" :key="c.key" class="hm-cell" :class="c.cls" :style="c.style">
          <div class="hm-cell-head">
            <strong>{{ c.label }}</strong>
            <span class="hm-cell-desc">{{ c.desc }}</span>
          </div>
          <span class="hm-cell-count">{{ countOf(c.quadrant) }} 家</span>
        </div>

        <div class="hm-line hm-line-x" :style="{ left: `${ACTIVE_SPLIT}%` }" />
        <div class="hm-line hm-line-y" :style="{ bottom: `${HEALTH_SPLIT}%` }" />

        <button
          v-for="p in points"
          :key="p.id"
          type="button"
          class="hm-dot"
          :class="`dot-${p.quadrant}`"
          :style="{ left: `${p.left}%`, bottom: `${p.bottom}%` }"
          :title="`${p.name}｜参与度 ${p.activeScore}｜治理健康 ${p.healthScore}｜${quadrantLabel[p.quadrant]}`"
          @click="emit('pick', p.partnerId)"
        >
          {{ p.name }}
        </button>
      </div>

      <span class="hm-axis-x-label">参与度活跃分 →</span>
      <span class="hm-axis-y-label">治理健康分 →</span>
    </div>
    <div class="hm-legend">
      <span class="hm-legend-item">
        <i class="dot dot-excellent" />
        优秀
      </span>
      <span class="hm-legend-item">
        <i class="dot dot-good" />
        良好
      </span>
      <span class="hm-legend-item">
        <i class="dot dot-watch" />
        关注
      </span>
      <span class="hm-legend-item">
        <i class="dot dot-risk" />
        风险
      </span>
      <!-- 20261226-chenweihua：图例口径由整行说明文字收成问号悬停提示，不再占版面 -->
      <span class="hm-legend-tip">
        <PvHelpTip>治理健康分 = 绩效等级 + 合规异常 + 风险事件的加权；点散点定位到明细</PvHelpTip>
      </span>
    </div>
  </div>
</template>

<style scoped>
.hm-matrix {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hm-plot {
  position: relative;
  height: 320px;
  padding: 0 18px 22px 26px;
  box-sizing: border-box;
}
.hm-plot::before {
  position: absolute;
  top: 0;
  right: 18px;
  bottom: 22px;
  left: 26px;
  content: '';
  border: 1px solid var(--pv-border);
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
}
/* 坐标系：与 ::before 边框同矩形，百分比定位才落在框内 */
.hm-plot-inner {
  position: absolute;
  top: 0;
  right: 18px;
  bottom: 22px;
  left: 26px;
}
.hm-cell {
  position: absolute;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  box-sizing: border-box;
}
.hm-cell-head {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.hm-cell-head strong {
  font-size: 12px;
  color: var(--pv-text);
}
.hm-cell-desc {
  font-size: 11px;
  color: var(--pv-muted);
}
.hm-cell-count {
  position: absolute;
  top: 8px;
  right: 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.cell-excellent {
  background: color-mix(in srgb, var(--pv-success) 9%, transparent);
  border-color: color-mix(in srgb, var(--pv-success) 26%, transparent);
}
.cell-good {
  background: color-mix(in srgb, var(--pv-primary) 8%, transparent);
  border-color: color-mix(in srgb, var(--pv-primary) 24%, transparent);
}
.cell-watch {
  background: color-mix(in srgb, var(--pv-warning) 10%, transparent);
  border-color: color-mix(in srgb, var(--pv-warning) 26%, transparent);
}
.cell-risk {
  background: color-mix(in srgb, var(--pv-error) 8%, transparent);
  border-color: color-mix(in srgb, var(--pv-error) 26%, transparent);
}
.hm-line {
  position: absolute;
  background: var(--pv-border);
}
.hm-line-x {
  top: 0;
  bottom: 0;
  width: 1px;
}
.hm-line-y {
  right: 0;
  left: 0;
  height: 1px;
}
.hm-dot {
  position: absolute;
  max-width: 96px;
  padding: 1px 6px;
  overflow: hidden;
  font-size: 11px;
  color: var(--pv-text);
  cursor: pointer;
  white-space: nowrap;
  text-overflow: ellipsis;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: 10px;
  transform: translate(-50%, 50%);
}
.hm-dot:hover {
  z-index: 3;
  border-color: var(--pv-primary);
}
.dot-excellent {
  border-color: var(--pv-success);
  background: color-mix(in srgb, var(--pv-success) 14%, var(--pv-surface));
}
.dot-good {
  border-color: var(--pv-primary);
  background: color-mix(in srgb, var(--pv-primary) 14%, var(--pv-surface));
}
.dot-watch {
  border-color: var(--pv-warning);
  background: color-mix(in srgb, var(--pv-warning) 16%, var(--pv-surface));
}
.dot-risk {
  border-color: var(--pv-error);
  background: color-mix(in srgb, var(--pv-error) 14%, var(--pv-surface));
}
.hm-axis-x-label {
  position: absolute;
  right: 18px;
  bottom: 2px;
  font-size: 11px;
  color: var(--pv-faint);
}
.hm-axis-y-label {
  position: absolute;
  top: 0;
  left: 0;
  font-size: 11px;
  color: var(--pv-faint);
  writing-mode: vertical-rl;
}
.hm-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  font-size: 12px;
  color: var(--pv-text-2);
}
.hm-legend-item {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.hm-legend .dot {
  width: 9px;
  height: 9px;
  border: 1px solid var(--pv-border);
  border-radius: 50%;
}
.hm-legend .dot-excellent {
  border-color: var(--pv-success);
  background: var(--pv-primary-soft);
}
.hm-legend .dot-good {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.hm-legend .dot-watch {
  border-color: var(--pv-warning);
  background: var(--pv-primary-soft);
}
.hm-legend .dot-risk {
  border-color: var(--pv-error);
  background: var(--pv-primary-soft);
}
/* 20261226-chenweihua：图例末尾只留问号，靠右对齐 */
.hm-legend-tip {
  display: inline-flex;
  align-items: center;
  margin-left: auto;
}
</style>
