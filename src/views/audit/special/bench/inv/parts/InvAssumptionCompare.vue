<script setup lang="ts">
// 20261227：投资后评价 L1 —— 投资逻辑假设（可研）vs 投后实绩对比，纯 CSS 分组条。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { INV_VERDICT_MAP, type InvAssumption, judgeAssumption } from '../inv-bench-data';

const props = defineProps<{ items: InvAssumption[] }>();

function formatNum(v: number): string {
  if (!Number.isFinite(v)) return '—';
  return Number.isInteger(v) ? v.toLocaleString('zh-CN') : v.toFixed(2);
}

function scaleOf(a: InvAssumption): number {
  return Math.max(Math.abs(a.plan), Math.abs(a.actual), 1);
}

/** 零轴居中的分组条定位：负值向左延伸，正值向右 */
function barStyle(v: number, scale: number): Record<string, string> {
  const width = (Math.abs(v) / scale) * 50;
  const left = v >= 0 ? 50 : 50 - width;
  return { left: `${left}%`, width: `${width}%` };
}

const rows = computed(() =>
  props.items.map(a => ({
    a,
    judge: judgeAssumption(a),
    scale: scaleOf(a)
  }))
);
</script>

<template>
  <section id="ib-assume" class="ib-card">
    <div class="ib-card-hd">
      <div>
        <h3 class="ib-card-title">① 投资逻辑假设（可研）vs 投后实绩</h3>
        <div class="ib-card-sub">
          逐项比对产能、销量、单价、成本、收入、回报率与回收期；偏差率按（实际−可研）/|可研| 计算，不利偏差超阈值标红。
        </div>
      </div>
      <div class="ib-card-actions">
        <span class="ib-tag ib-tag-info">可研口径</span>
        <span class="ib-tag ib-tag-success">实际达成</span>
        <span class="ib-tag ib-tag-error">未达成</span>
      </div>
    </div>

    <div v-if="rows.length" class="ib-assume-list">
      <div v-for="row in rows" :key="row.a.id" class="ib-assume-row">
        <div class="ib-assume-name">
          {{ row.a.name }}
          <span class="ib-muted">（{{ row.a.unit }}）</span>
          <div class="ib-assume-note">{{ row.a.note }}</div>
        </div>

        <div class="ib-bars">
          <div class="ib-bar-line">
            <span>可研</span>
            <div class="ib-bar-track">
              <div class="ib-bar-fill ib-bar-plan" :style="barStyle(row.a.plan, row.scale)" />
            </div>
            <span class="ib-bar-val">{{ formatNum(row.a.plan) }}</span>
          </div>
          <div class="ib-bar-line">
            <span>实际</span>
            <div class="ib-bar-track">
              <div
                class="ib-bar-fill ib-bar-actual"
                :class="`ib-v-${row.judge.verdict === 'ACHIEVED' ? 'success' : row.judge.verdict === 'PARTIAL' ? 'warning' : 'error'}`"
                :style="barStyle(row.a.actual, row.scale)"
              />
            </div>
            <span class="ib-bar-val ib-strong">{{ formatNum(row.a.actual) }}</span>
          </div>
        </div>

        <div class="ib-assume-verdict">
          <NTag size="small" :bordered="false" :type="INV_VERDICT_MAP[row.judge.verdict].type">
            {{ INV_VERDICT_MAP[row.judge.verdict].label }}
          </NTag>
          <span class="ib-dev">
            偏差
            {{ row.judge.devPct === null ? '—' : `${row.judge.devPct > 0 ? '+' : ''}${row.judge.devPct.toFixed(1)}%` }}
          </span>
        </div>
      </div>
    </div>
    <div v-else class="ib-empty">当前筛选范围内暂无假设对比数据</div>
  </section>
</template>
