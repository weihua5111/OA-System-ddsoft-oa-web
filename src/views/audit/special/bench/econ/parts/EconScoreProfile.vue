<script setup lang="ts">
// 20261227：经济责任审计标杆专版 —— 任期经营业绩综合评价画像。
// 六维加权评分卡 + 纯 SVG 雷达图 + 任初/任中/任末趋势；底部只读挂载 special-catalog 方法库指标。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import type { SpecialTypeDef } from '../../../../demo/ext/special-expansion-types';
import { type EconLeaderScore, fmtWan, scoreGrade, weightedScore } from '../econ-data';

const props = defineProps<{
  score: EconLeaderScore;
  catalog: SpecialTypeDef | undefined;
}>();

const total = computed(() => weightedScore(props.score.dims));
const grade = computed(() => scoreGrade(total.value));

const radarSize = 300;
const cx = 150;
const cy = 142;
const radius = 96;
const axisCount = computed(() => props.score.dims.length);

function polar(r: number, index: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (Math.PI * 2 * index) / axisCount.value;
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function polygonPoints(ratio: number): string {
  return props.score.dims
    .map((_, i) => {
      const p = polar(radius * ratio, i);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

const dataPolygon = computed(() =>
  props.score.dims
    .map((d, i) => {
      const p = polar((radius * d.score) / 100, i);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ')
);

const labelPoints = computed(() =>
  props.score.dims.map((d, i) => {
    const p = polar(radius + 16, i);
    return { ...p, name: d.name, score: d.score };
  })
);

// 趋势折线（值域 50-100）
const trendW = 320;
const trendH = 150;
const padL = 34;
const padR = 16;
const padT = 20;
const padB = 30;
const trendMin = 50;
const trendMax = 100;

function trendX(i: number): number {
  const n = props.score.trend.length;
  return padL + ((trendW - padL - padR) * i) / Math.max(1, n - 1);
}
function trendY(v: number): number {
  return padT + (trendH - padT - padB) * (1 - (v - trendMin) / (trendMax - trendMin));
}
const trendLine = computed(() =>
  props.score.trend.map((t, i) => `${trendX(i).toFixed(1)},${trendY(t.score).toFixed(1)}`).join(' ')
);
const trendDots = computed(() => props.score.trend.map((t, i) => ({ x: trendX(i), y: trendY(t.score), ...t })));
const yTicks = [50, 60, 70, 80, 90, 100];

const catalogIndicators = computed(() => props.catalog?.indicators || []);

function scoreTagType(s: number): 'success' | 'warning' | 'error' | 'default' {
  if (s >= 85) return 'success';
  if (s >= 75) return 'warning';
  return 'error';
}

function barColor(s: number): string {
  if (s < 70) return 'var(--pv-error)';
  if (s < 80) return 'var(--pv-warning)';
  return 'var(--pv-success)';
}
</script>

<template>
  <section class="eb-card">
    <div class="eb-card-head">
      <div>
        <h3 class="eb-card-title">任期经营业绩综合评价画像</h3>
        <p class="eb-card-sub">
          六维加权评分（权重合计 100%）+ 任期趋势对比；专版评分为穿透复核演示评分，与既有台账初评分值相互独立、不回写。
        </p>
      </div>
      <div class="eb-card-extra">
        <NTag size="small" :bordered="false" :type="scoreTagType(total)">
          综合 {{ total }} 分 · {{ grade.grade }}（{{ grade.label }}）
        </NTag>
      </div>
    </div>

    <div class="eb-grid-2">
      <div class="eb-radar-wrap">
        <svg :width="radarSize" :height="radarSize" viewBox="0 0 300 300" role="img" aria-label="六维评分雷达图">
          <polygon
            v-for="r in [0.25, 0.5, 0.75, 1]"
            :key="r"
            :points="polygonPoints(r)"
            fill="none"
            stroke="var(--pv-border-soft)"
            stroke-width="1"
          />
          <line
            v-for="(d, i) in score.dims"
            :key="`axis-${d.key}`"
            :x1="cx"
            :y1="cy"
            :x2="polar(radius, i).x"
            :y2="polar(radius, i).y"
            stroke="var(--pv-border-soft)"
            stroke-width="1"
          />
          <polygon
            :points="dataPolygon"
            fill="color-mix(in srgb, var(--pv-primary) 22%, transparent)"
            stroke="var(--pv-primary)"
            stroke-width="2"
          />
          <circle
            v-for="(d, i) in score.dims"
            :key="`dot-${d.key}`"
            :cx="polar((radius * d.score) / 100, i).x"
            :cy="polar((radius * d.score) / 100, i).y"
            r="3"
            fill="var(--pv-primary)"
          />
          <text
            v-for="lp in labelPoints"
            :key="`label-${lp.name}`"
            :x="lp.x"
            :y="lp.y"
            text-anchor="middle"
            dominant-baseline="middle"
            font-size="11"
            fill="var(--pv-text-2)"
          >
            {{ lp.name }} {{ lp.score }}
          </text>
        </svg>
        <div class="eb-radar-legend">
          <div v-for="d in score.dims" :key="d.key" class="eb-score-row">
            <span class="eb-score-name" :title="d.note">{{ d.name }}</span>
            <span class="eb-bar">
              <i
                :style="{
                  width: `${d.score}%`,
                  background: barColor(d.score)
                }"
              />
            </span>
            <span class="eb-score-val">{{ d.score }}</span>
          </div>
          <p class="eb-note eb-u-b1121646">
            {{ score.dims.map(d => d.note).join(' ') }}
          </p>
        </div>
      </div>

      <div>
        <div class="eb-card-title eb-u-d9b32f13">任期趋势对比（任初 — 任中 — 任末）</div>
        <svg class="eb-trend-svg" :viewBox="`0 0 ${trendW} ${trendH}`" role="img" aria-label="任期综合得分趋势">
          <g v-for="t in yTicks" :key="`y-${t}`">
            <line
              :x1="padL"
              :x2="trendW - padR"
              :y1="trendY(t)"
              :y2="trendY(t)"
              stroke="var(--pv-border-soft)"
              stroke-width="1"
              stroke-dasharray="3 3"
            />
            <text :x="padL - 6" :y="trendY(t) + 3" text-anchor="end" font-size="9" fill="var(--pv-muted)">
              {{ t }}
            </text>
          </g>
          <polyline :points="trendLine" fill="none" stroke="var(--pv-primary)" stroke-width="2" />
          <g v-for="p in trendDots" :key="`pt-${p.phase}`">
            <circle :cx="p.x" :cy="p.y" r="4" fill="var(--pv-surface)" stroke="var(--pv-primary)" stroke-width="2" />
            <text :x="p.x" :y="p.y - 9" text-anchor="middle" font-size="11" font-weight="600" fill="var(--pv-text)">
              {{ p.score }}
            </text>
            <text :x="p.x" :y="trendH - 10" text-anchor="middle" font-size="10" fill="var(--pv-muted)">
              {{ p.phase }}·{{ p.year }}
            </text>
          </g>
        </svg>
        <div class="eb-table-wrap eb-u-d4316970">
          <table class="eb-table eb-u-549caa1b">
            <thead>
              <tr>
                <th>阶段</th>
                <th>年度</th>
                <th>综合得分</th>
                <th>国有权益保值增值率</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="t in score.trend" :key="`tr-${t.phase}`">
                <td class="eb-strong">{{ t.phase }}</td>
                <td class="eb-mono">{{ t.year }}</td>
                <td class="eb-num">{{ t.score }} 分</td>
                <td class="eb-num">{{ fmtWan(t.assetGrowthPct) }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="eb-u-553a645f">
      <div class="eb-card-title eb-u-d9b32f13">
        全平台方法库指标基准（special-catalog ·
        {{ catalog?.code || 'ZX-ACC-01' }}，只读）
      </div>
      <div class="eb-table-wrap">
        <table class="eb-table">
          <thead>
            <tr>
              <th>编号</th>
              <th>指标名称</th>
              <th>计算公式</th>
              <th>目标值</th>
              <th>平台实际值</th>
              <th>权重</th>
              <th>评分</th>
              <th>等级</th>
              <th>趋势</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ind in catalogIndicators" :key="ind.code">
              <td class="eb-mono">{{ ind.code }}</td>
              <td class="eb-strong">{{ ind.name }}</td>
              <td class="eb-u-4694d62a">{{ ind.formula }}</td>
              <td class="eb-nowrap">{{ ind.target }}</td>
              <td class="eb-num">{{ ind.actual }} {{ ind.unit }}</td>
              <td class="eb-num">{{ ind.weight }}%</td>
              <td class="eb-num">{{ ind.score }}</td>
              <td>
                <span
                  class="eb-tag"
                  :class="ind.level === 'A' ? 'eb-tag-ok' : ind.level === 'B' ? 'eb-tag-primary' : 'eb-tag-m'"
                >
                  {{ ind.level }}
                </span>
              </td>
              <td class="eb-nowrap">
                {{ ind.trend === 'UP' ? '上升' : ind.trend === 'DOWN' ? '下降' : '持平' }}
              </td>
            </tr>
            <tr v-if="!catalogIndicators.length">
              <td colspan="9" class="eb-empty">未读取到 special-catalog 指标定义</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
