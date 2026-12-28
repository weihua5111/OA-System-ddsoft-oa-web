<script setup lang="ts">
// 20261227：投资后评价 L1 —— 效益测算（IRR/NPV/静态+动态回收期）+ 单价/成本/销量敏感性。
// 全部由 inv-finance.ts 确定性计算，无第三方图表/计算库。
import { computed } from 'vue';
import { NTag } from 'naive-ui';
import { type InvProject, projectMetrics } from '../inv-bench-data';
import { SENS_FACTOR_META, irrAfterShock, round1, round2 } from '../inv-finance';

const props = defineProps<{ project: InvProject }>();

const m = computed(() => projectMetrics(props.project));

const irrDelta = computed(() =>
  m.value.planIrr === null || m.value.actualIrr === null ? null : m.value.actualIrr - m.value.planIrr
);

interface CfRow {
  year: number;
  plan: number | null;
  actual: number | null;
  cumActual: number | null;
  discCumActual: number | null;
}

const cfRows = computed<CfRow[]>(() => {
  const p = props.project;
  const len = Math.max(p.cfsPlan.length, p.cfsActual.length);
  let cum = 0;
  let discCum = 0;
  const r = p.baseRate / 100;
  const rows: CfRow[] = [];
  for (let t = 0; t < len; t += 1) {
    const actual = p.cfsActual[t] ?? null;
    if (actual !== null) {
      cum += actual;
      discCum += actual / (1 + r) ** t;
    }
    rows.push({
      year: t,
      plan: p.cfsPlan[t] ?? null,
      actual,
      cumActual: actual === null ? null : cum,
      discCumActual: actual === null ? null : discCum
    });
  }
  return rows;
});

interface SensRow {
  key: string;
  name: string;
  down: number | null;
  up: number | null;
  downDelta: number | null;
  upDelta: number | null;
}

const sensRows = computed<SensRow[]>(() => {
  const p = props.project;
  if (!p.opActual.length || m.value.actualIrr === null) return [];
  return SENS_FACTOR_META.map(f => {
    const down = irrAfterShock({ baseCfs: p.cfsActual, opYears: p.opActual, factor: f.key, deltaPct: -10 });
    const up = irrAfterShock({ baseCfs: p.cfsActual, opYears: p.opActual, factor: f.key, deltaPct: 10 });
    return {
      key: f.key,
      name: f.name,
      down,
      up,
      downDelta: down === null ? null : down - (m.value.actualIrr as number),
      upDelta: up === null ? null : up - (m.value.actualIrr as number)
    };
  });
});

function fmt(v: number | null, digits = 0): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return v.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function deltaClass(v: number | null): string {
  if (v === null) return 'ib-muted';
  if (Math.abs(v) < 0.05) return 'ib-muted';
  return v > 0 ? 'ib-success-text' : 'ib-danger-text';
}
</script>

<template>
  <section id="ib-benefit" class="ib-card">
    <div class="ib-card-hd">
      <div>
        <h3 class="ib-card-title">② 效益测算与敏感性分析 · {{ project.code }}</h3>
        <div class="ib-card-sub">
          现金流口径（万元，t=0 为期初投资）：IRR 二分法求解，NPV 按基准收益率 {{ project.baseRate.toFixed(1) }}%
          折现，回收期含静态与动态（折现）口径；与可研现金流对比。
        </div>
      </div>
      <NTag
        size="small"
        :bordered="false"
        :type="m.actualIrr !== null && m.actualIrr >= project.baseRate ? 'success' : 'error'"
      >
        实际 IRR {{ round1(m.actualIrr) }}% / 基准 {{ project.baseRate.toFixed(1) }}%
      </NTag>
    </div>

    <div class="ib-metric-grid">
      <div class="ib-metric">
        <label>可研 IRR</label>
        <div class="ib-metric-v">{{ round1(m.planIrr) }}%</div>
        <div class="ib-metric-c">可研现金流测算</div>
      </div>
      <div class="ib-metric">
        <label>实际 IRR</label>
        <div
          class="ib-metric-v"
          :class="m.actualIrr !== null && m.actualIrr < project.baseRate ? 'ib-danger-text' : 'ib-success-text'"
        >
          {{ round1(m.actualIrr) }}%
        </div>
        <div class="ib-metric-c">
          偏差 {{ irrDelta === null ? '—' : `${irrDelta > 0 ? '+' : ''}${round2(irrDelta)} pct` }}
        </div>
      </div>
      <div class="ib-metric">
        <label>可研 NPV（万元）</label>
        <div class="ib-metric-v ib-success-text">{{ fmt(m.planNpv) }}</div>
        <div class="ib-metric-c">基准折现 {{ project.baseRate.toFixed(1) }}%</div>
      </div>
      <div class="ib-metric">
        <label>实际 NPV（万元）</label>
        <div class="ib-metric-v" :class="m.actualNpv < 0 ? 'ib-danger-text' : 'ib-success-text'">
          {{ fmt(m.actualNpv) }}
        </div>
        <div class="ib-metric-c">较可研 {{ fmt(m.actualNpv - m.planNpv) }} 万元</div>
      </div>
      <div class="ib-metric">
        <label>静态回收期（年）</label>
        <div class="ib-metric-v">{{ round2(m.actualPbStatic) }}</div>
        <div class="ib-metric-c">可研 {{ round2(m.planPbStatic) }} 年</div>
      </div>
      <div class="ib-metric">
        <label>动态回收期（年）</label>
        <div class="ib-metric-v">{{ round2(m.actualPbDynamic) }}</div>
        <div class="ib-metric-c">可研 {{ round2(m.planPbDynamic) }} 年；“—”为评价期内未收回</div>
      </div>
    </div>

    <div class="ib-table-scroll">
      <table class="ib-table">
        <thead>
          <tr>
            <th>年度 t</th>
            <th class="ib-num">可研净现金流</th>
            <th class="ib-num">实际净现金流</th>
            <th class="ib-num">实际累计现金流</th>
            <th class="ib-num">实际折现累计（{{ project.baseRate.toFixed(1) }}%）</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in cfRows" :key="r.year">
            <td class="ib-strong">第 {{ r.year }} 年{{ r.year === 0 ? '（期初）' : '' }}</td>
            <td class="ib-num">{{ fmt(r.plan) }}</td>
            <td class="ib-num" :class="r.actual !== null && r.actual < 0 ? 'ib-danger-text' : ''">
              {{ fmt(r.actual) }}
            </td>
            <td class="ib-num" :class="r.cumActual !== null && r.cumActual < 0 ? 'ib-danger-text' : 'ib-success-text'">
              {{ fmt(r.cumActual) }}
            </td>
            <td
              class="ib-num"
              :class="r.discCumActual !== null && r.discCumActual < 0 ? 'ib-danger-text' : 'ib-success-text'"
            >
              {{ fmt(r.discCumActual) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ib-card-hd ib-card-hd-mt">
      <div>
        <h4 class="ib-card-title ib-h4-fs13">敏感性分析：单价 / 成本 / 销量 ±10% 对实际 IRR 的影响</h4>
        <div class="ib-card-sub">
          简化税前经营模型：单价变动影响收入；成本变动影响成本；销量变动同时影响收入与变动成本（固定成本不变）。
        </div>
      </div>
    </div>
    <div v-if="sensRows.length" class="ib-table-scroll">
      <table class="ib-table">
        <thead>
          <tr>
            <th>敏感因素</th>
            <th class="ib-num">−10% IRR</th>
            <th class="ib-num">变动（pct）</th>
            <th class="ib-num">基准 IRR</th>
            <th class="ib-num">+10% IRR</th>
            <th class="ib-num">变动（pct）</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in sensRows" :key="s.key">
            <td class="ib-strong">{{ s.name }}</td>
            <td class="ib-num">{{ round1(s.down) }}%</td>
            <td class="ib-num" :class="deltaClass(s.downDelta)">
              {{ s.downDelta === null ? '—' : `${s.downDelta > 0 ? '+' : ''}${round2(s.downDelta)}` }}
            </td>
            <td class="ib-num ib-strong">{{ round1(m.actualIrr) }}%</td>
            <td class="ib-num">{{ round1(s.up) }}%</td>
            <td class="ib-num" :class="deltaClass(s.upDelta)">
              {{ s.upDelta === null ? '—' : `${s.upDelta > 0 ? '+' : ''}${round2(s.upDelta)}` }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="ib-empty">
      股权投资项目无单价 / 成本 / 销量经营口径，敏感性分析不适用；请查看「商誉与减值预警」与「投后履职评价」。
    </div>
  </section>
</template>
