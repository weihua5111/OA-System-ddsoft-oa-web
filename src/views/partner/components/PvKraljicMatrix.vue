<script setup lang="ts">
// 20261114-chenweihua：Kraljic 分层矩阵（采购额影响 × 供应风险 的四象限散点图）。
// 依赖：demo/governance（分层数据、SPEND_SPLIT / RISK_SPLIT 阈值、quadrantOf）、demo/store（伙伴主档）。被依赖：tier.vue。
// 约束：纯 HTML/CSS 绝对定位，不引图表库；分界线阈值一律取自数据层常量，页面不再硬编码；
//       人工改过象限的伙伴单独标记（虚线描边 + 角标 + 象限内计数注明），不让散点与象限呈现两套互斥事实。
import { computed } from 'vue';
import type { PartnerTier, Quadrant } from '../demo/governance';
import { RISK_SPLIT, SPEND_SPLIT, quadrantLabel, quadrantOf } from '../demo/governance';
import { db } from '../demo/store';
// 20261226-chenweihua：图例口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

const props = defineProps<{ tiers: PartnerTier[] }>();
const emit = defineEmits<{ (e: 'pick', partnerId: string): void }>();

/** 横轴上限取当前最大采购额，纵轴固定 0-100（风险分上限） */
const maxSpend = computed(() => Math.max(1, ...props.tiers.map(t => t.spendAmount)));

/** 坐标映射：留 5% 余量，散点与分界线必须共用同一套换算，否则点会落在错误的象限 */
const AXIS_MARGIN = 5;
const toX = (spend: number): number => AXIS_MARGIN + (spend / maxSpend.value) * (100 - AXIS_MARGIN * 2);
const toY = (risk: number): number => AXIS_MARGIN + (risk / 100) * (100 - AXIS_MARGIN * 2);

const splitX = computed(() => toX(SPEND_SPLIT));
const splitY = computed(() => toY(RISK_SPLIT));

const points = computed(() =>
  props.tiers.map(t => {
    // 人工改过象限的伙伴：散点坐标仍按真实采购额 / 风险分落位，象限归属以调整后的值为准并单独标记
    const autoQuadrant = quadrantOf(t.spendAmount, t.riskLevel);
    return {
      id: t.id,
      partnerId: t.partnerId,
      name: db.partners.find(p => p.id === t.partnerId)?.shortName ?? t.partnerId,
      spend: t.spendAmount,
      risk: t.riskLevel,
      quadrant: t.quadrant,
      adjusted: t.quadrant !== autoQuadrant,
      autoQuadrant,
      left: toX(t.spendAmount),
      bottom: toY(t.riskLevel)
    };
  })
);

const cells = computed<
  { quadrant: Quadrant; label: string; desc: string; cls: string; style: Record<string, string> }[]
>(() => [
  {
    quadrant: 'routine',
    label: quadrantLabel.routine,
    desc: '低采购额 · 低风险',
    cls: 'cell-routine',
    style: {
      left: '0%',
      bottom: '0%',
      width: `${splitX.value}%`,
      height: `${splitY.value}%`
    }
  },
  {
    quadrant: 'bottleneck',
    label: quadrantLabel.bottleneck,
    desc: '低采购额 · 高风险',
    cls: 'cell-bottleneck',
    style: {
      left: '0%',
      bottom: `${splitY.value}%`,
      width: `${splitX.value}%`,
      height: `${100 - splitY.value}%`
    }
  },
  {
    quadrant: 'leverage',
    label: quadrantLabel.leverage,
    desc: '高采购额 · 低风险',
    cls: 'cell-leverage',
    style: {
      left: `${splitX.value}%`,
      bottom: '0%',
      width: `${100 - splitX.value}%`,
      height: `${splitY.value}%`
    }
  },
  {
    quadrant: 'strategic',
    label: quadrantLabel.strategic,
    desc: '高采购额 · 高风险',
    cls: 'cell-strategic',
    style: {
      left: `${splitX.value}%`,
      bottom: `${splitY.value}%`,
      width: `${100 - splitX.value}%`,
      height: `${100 - splitY.value}%`
    }
  }
]);

function countOf(q: Quadrant): number {
  return props.tiers.filter(t => t.quadrant === q).length;
}

/** 该象限里人工改过象限的伙伴数：与坐标自动判定不一致，避免同屏出现两套互斥事实 */
function adjustedCountOf(q: Quadrant): number {
  return props.tiers.filter(t => t.quadrant === q && t.quadrant !== quadrantOf(t.spendAmount, t.riskLevel)).length;
}
</script>

<template>
  <div class="kr-matrix">
    <div class="kr-plot">
      <!--
        坐标系单独一层：.kr-plot 的 padding 只用来让出轴标签空间，
        若象限与散点直接挂在 .kr-plot 上，绝对定位会以 padding box 为基准，
        坐标区就会与 ::before 画出的边框错位（象限块压住纵轴标签）。
        这里把坐标区与边框对齐到同一矩形，百分比才落在框内。
      -->
      <div class="kr-plot-inner">
        <!-- 象限底色：先画格子再画散点，散点永远在最上层 -->
        <div v-for="c in cells" :key="c.quadrant" class="kr-cell" :class="c.cls" :style="c.style">
          <div class="kr-cell-head">
            <strong>{{ c.label }}</strong>
            <span class="kr-cell-desc">{{ c.desc }}</span>
          </div>
          <span class="kr-cell-count">
            {{ countOf(c.quadrant) }} 家
            <template v-if="adjustedCountOf(c.quadrant) > 0">（{{ adjustedCountOf(c.quadrant) }} 家人工调整）</template>
          </span>
        </div>

        <!-- 分界线 -->
        <div class="kr-axis-line kr-axis-x" :style="{ left: `${splitX}%` }" />
        <div class="kr-axis-line kr-axis-y" :style="{ bottom: `${splitY}%` }" />

        <button
          v-for="p in points"
          :key="p.id"
          type="button"
          class="kr-dot"
          :class="[`dot-${p.quadrant}`, { 'dot-adjusted': p.adjusted }]"
          :style="{ left: `${p.left}%`, bottom: `${p.bottom}%` }"
          :title="
            p.adjusted
              ? `${p.name}｜采购额 ${p.spend} 万｜风险分 ${p.risk}｜${quadrantLabel[p.quadrant]}（象限人工调整，自动判定为 ${quadrantLabel[p.autoQuadrant]}）`
              : `${p.name}｜采购额 ${p.spend} 万｜风险分 ${p.risk}｜${quadrantLabel[p.quadrant]}`
          "
          @click="emit('pick', p.partnerId)"
        >
          {{ p.name }}
        </button>
      </div>

      <span class="kr-axis-x-label">采购额影响（万元）→</span>
      <span class="kr-axis-y-label">供应风险分 →</span>
    </div>
    <div class="kr-legend">
      <span class="kr-legend-item">
        <i class="dot dot-strategic" />
        战略伙伴
      </span>
      <span class="kr-legend-item">
        <i class="dot dot-leverage" />
        优选杠杆
      </span>
      <span class="kr-legend-item">
        <i class="dot dot-bottleneck" />
        瓶颈保障
      </span>
      <span class="kr-legend-item">
        <i class="dot dot-routine" />
        常规事务
      </span>
      <span class="kr-legend-item">
        <i class="dot dot-adjusted" />
        人工调整
      </span>
      <!-- 20261226-chenweihua：图例口径由整行说明文字收成问号悬停提示，不再占版面 -->
      <span class="kr-legend-tip">
        <PvHelpTip>点散点可定位到该伙伴明细；虚线描边＝象限已人工调整（坐标仍按真实采购额与风险分落位）</PvHelpTip>
      </span>
    </div>
  </div>
</template>

<style scoped>
/*
矩阵用两层盒：外层固定高度并留出轴标签空间，内层是定位坐标系。
格子用百分比宽高挂在象限角上，散点用 left/bottom 百分比定位 —— 容器宽度变化时不需要重算像素。
*/
.kr-matrix {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.kr-plot {
  position: relative;
  height: 320px;
  padding: 0 18px 22px 26px;
  box-sizing: border-box;
}
.kr-plot::before {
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
.kr-plot-inner {
  position: absolute;
  top: 0;
  right: 18px;
  bottom: 22px;
  left: 26px;
}
.kr-cell {
  position: absolute;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  box-sizing: border-box;
}
.kr-cell-head {
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.kr-cell-head strong {
  font-size: 12px;
  color: var(--pv-text);
}
.kr-cell-desc {
  font-size: 11px;
  color: var(--pv-muted);
}
.kr-cell-count {
  position: absolute;
  top: 8px;
  right: 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.cell-strategic {
  background: color-mix(in srgb, var(--pv-primary) 8%, transparent);
  border-color: color-mix(in srgb, var(--pv-primary) 24%, transparent);
}
.cell-leverage {
  background: color-mix(in srgb, var(--pv-success) 8%, transparent);
  border-color: color-mix(in srgb, var(--pv-success) 24%, transparent);
}
.cell-bottleneck {
  background: color-mix(in srgb, var(--pv-warning) 10%, transparent);
  border-color: color-mix(in srgb, var(--pv-warning) 26%, transparent);
}
.cell-routine {
  background: color-mix(in srgb, var(--pv-text) 5%, transparent);
  border-color: var(--pv-border-soft);
}
.kr-axis-line {
  position: absolute;
  background: var(--pv-border);
}
.kr-axis-x {
  top: 0;
  bottom: 0;
  width: 1px;
}
.kr-axis-y {
  right: 0;
  left: 0;
  height: 1px;
}
.kr-dot {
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
.kr-dot:hover {
  z-index: 3;
  border-color: var(--pv-primary);
}
.dot-strategic {
  border-color: var(--pv-primary);
  background: color-mix(in srgb, var(--pv-primary) 14%, var(--pv-surface));
}
.dot-leverage {
  border-color: var(--pv-success);
  background: color-mix(in srgb, var(--pv-success) 14%, var(--pv-surface));
}
.dot-bottleneck {
  border-color: var(--pv-warning);
  background: color-mix(in srgb, var(--pv-warning) 16%, var(--pv-surface));
}
.dot-routine {
  border-color: var(--pv-border);
}
/* 人工调整过象限的散点：虚线描边 + 角标，避免与自动判定象限看起来一样 */
.kr-dot.dot-adjusted {
  border-style: dashed;
  border-width: 2px;
  border-color: var(--pv-warning);
}
.kr-dot.dot-adjusted::after {
  position: absolute;
  top: -7px;
  right: -3px;
  font-size: 10px;
  line-height: 1;
  color: var(--pv-warning);
  content: '✎';
}
.kr-axis-x-label {
  position: absolute;
  right: 18px;
  bottom: 2px;
  font-size: 11px;
  color: var(--pv-faint);
}
.kr-axis-y-label {
  position: absolute;
  top: 0;
  left: 0;
  font-size: 11px;
  color: var(--pv-faint);
  writing-mode: vertical-rl;
}
.kr-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  font-size: 12px;
  color: var(--pv-text-2);
}
.kr-legend-item {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.kr-legend .dot {
  width: 9px;
  height: 9px;
  border: 1px solid var(--pv-border);
  border-radius: 50%;
}
.kr-legend .dot-strategic {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.kr-legend .dot-leverage {
  border-color: var(--pv-success);
  background: var(--pv-primary-soft);
}
.kr-legend .dot-bottleneck {
  border-color: var(--pv-warning);
  background: var(--pv-primary-soft);
}
.kr-legend .dot-adjusted {
  border-style: dashed;
  border-width: 2px;
  border-color: var(--pv-warning);
  background: var(--pv-surface);
}
/* 20261226-chenweihua：图例末尾只留问号，靠右对齐 */
.kr-legend-tip {
  display: inline-flex;
  align-items: center;
  margin-left: auto;
}
</style>
