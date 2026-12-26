<script setup lang="ts">
// 20261115-chenweihua：驾驶舱升级区块（§12.2 D 域）——同比环比 / 目标达成 / 多维下钻 / 异常预警清单。
// 依赖：demo/cockpit（趋势、目标、下钻、预警派生）。被依赖：cockpit.vue。
// 约束：判定口径全在数据层，页面不重算；比率由数据层返回 0–1，页面 ×100。
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import {
  type AlertItem,
  type DrillDimension,
  type GoalItem,
  alertItems,
  alertLevelLabel,
  alertLevelTagType,
  cockpitMetrics,
  drillBreakdown,
  drillDimensionLabel,
  goalItems,
  purchaseTrend
} from '../demo/cockpit';
import PvChart from './PvChart.vue';
// 20261226-chenweihua：下钻口径说明收成标题旁问号悬停提示
import PvHelpTip from './PvHelpTip.vue';
import PvStatCard from './PvStatCard.vue';

const router = useRouter();
const cp = computed(() => cockpitMetrics());
const goals = computed(() => goalItems());
const alerts = computed(() => alertItems());
const trend = computed(() => purchaseTrend());

/** 变化率文案：null 显示「—」（基数为 0 时同比不可算，不显示 0% 误导） */
function changeText(rate: number | null): string {
  if (rate === null) return '—';
  const pct = `${(Math.abs(rate) * 100).toFixed(1)}%`;
  return rate >= 0 ? `+${pct}` : `-${pct}`;
}

/** 采购趋势图数据 */
const trendChart = computed(() => trend.value.map(t => ({ label: t.period.slice(2), value: t.value })));

/** 多维下钻维度切换 */
const drill = ref<DrillDimension>('role');
const drillData = computed(() => drillBreakdown(drill.value));
const drillOptions = (Object.keys(drillDimensionLabel) as DrillDimension[]).map(k => ({
  label: drillDimensionLabel[k],
  value: k
}));

/** 异常预警清单：点条目直接跳到处理页 */
function goAlert(a: AlertItem): void {
  router.push(a.route);
}

/** 目标达成率样式 */
function goalClass(g: GoalItem): string {
  if (g.rate >= 1) return 'g-full';
  if (g.rate >= 0.9) return 'g-near';
  return 'g-low';
}

/**
 * 20261115-chenweihua：达成率文案。
 * 超过展示上限（GOAL_RATE_DISPLAY_CAP）时显示「>150%」，真实值仍可在目标/实际列看到，
 * 避免出现「实际 48950 / 目标 12000」却只写 150% 的自相矛盾。
 */
function rateText(g: GoalItem): string {
  const pct = `${(g.displayRate * 100).toFixed(0)}%`;
  return g.capped ? `>${pct}` : pct;
}
</script>

<template>
  <div class="cp-upgrade">
    <section class="board">
      <div class="board-head">
        <h2>经营趋势与目标达成</h2>
        <span class="tag">TREND</span>
      </div>
      <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
        <NGi>
          <PvStatCard
            label="本期采购额"
            :value="`${cp.purchaseAmount.toFixed(0)} 万元`"
            icon="mdi:currency-cny"
            tone="primary"
          />
        </NGi>
        <NGi>
          <PvStatCard
            label="环比"
            :value="changeText(cp.purchaseMom)"
            icon="mdi:trending-up"
            :tone="cp.purchaseMom !== null && cp.purchaseMom < 0 ? 'warning' : 'success'"
          />
        </NGi>
        <NGi>
          <PvStatCard
            label="同比"
            :value="changeText(cp.purchaseYoy)"
            icon="mdi:calendar-compare"
            :tone="cp.purchaseYoy !== null && cp.purchaseYoy < 0 ? 'warning' : 'success'"
          />
        </NGi>
        <NGi>
          <PvStatCard
            label="目标达成率"
            :value="`${(cp.goalAchievementRate * 100).toFixed(0)}%`"
            icon="mdi:target"
            tone="success"
          />
        </NGi>
      </NGrid>

      <div class="chart-row">
        <div class="panel">
          <div class="p-head">月度采购额趋势（万元）</div>
          <PvChart type="bars" :data="trendChart" :height="180" />
        </div>
        <div class="panel">
          <div class="p-head">目标达成</div>
          <ul class="goal-list">
            <li v-for="g in goals" :key="g.id">
              <div class="goal-head">
                <span class="goal-name">{{ g.name }}</span>
                <span class="goal-rate" :class="goalClass(g)">{{ rateText(g) }}</span>
              </div>
              <div class="goal-bar">
                <span :style="{ width: `${Math.min(100, g.rate * 100)}%` }" />
              </div>
              <p class="goal-meta">
                {{ g.domain }} · 目标 {{ g.target }}{{ g.unit }} / 实际 {{ g.actual }}{{ g.unit }}
              </p>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section class="board">
      <div class="board-head">
        <h2>贡献多维下钻与异常预警</h2>
        <span class="tag risk">ALERT</span>
      </div>
      <div class="chart-row">
        <div class="panel">
          <!-- 20261226-chenweihua：下钻口径说明由图表下方整块文字收成标题旁问号悬停提示，不再占版面 -->
          <div class="p-head drill-head">
            <span class="drill-title">
              贡献额分布（万元）
              <PvHelpTip>
                {{ drillDimensionLabel[drill] }}口径 · 共
                {{ drillData.reduce((s, d) => s + d.count, 0) }} 个伙伴计入（多角色伙伴在多个维度重复计入）
              </PvHelpTip>
            </span>
            <NSelect
              :value="drill"
              size="small"
              :options="drillOptions"
              class="drill-select"
              @update:value="(v: DrillDimension) => (drill = v)"
            />
          </div>
          <PvChart type="bars" :data="drillData.map(d => ({ label: d.label, value: d.value }))" :height="180" />
        </div>
        <div class="panel">
          <div class="p-head">异常预警清单（{{ alerts.length }}）</div>
          <ul class="alert-list">
            <li v-for="a in alerts" :key="a.id" class="alert-item" @click="goAlert(a)">
              <NTag size="tiny" :type="alertLevelTagType[a.level]" :bordered="false">
                {{ alertLevelLabel[a.level] }}
              </NTag>
              <div class="alert-body">
                <b>{{ a.title }}</b>
                <p>{{ a.detail }}</p>
              </div>
            </li>
            <li v-if="!alerts.length" class="alert-empty">暂无异常预警</li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.cp-upgrade {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.board {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.board-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.board-head h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
}
.tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
  padding: 1px 7px;
  border-radius: 4px;
}
.tag.risk {
  color: var(--pv-error);
  background: rgb(var(--error-color) / 0.12);
}
.chart-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 20px;
}
.panel {
  background: transparent;
  padding: 0;
  border: 0;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
  margin-bottom: 10px;
}
.goal-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.goal-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.goal-name {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 500;
}
.goal-rate {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.g-full {
  color: var(--pv-success);
}
.g-near {
  color: var(--pv-warning);
}
.g-low {
  color: var(--pv-error);
}
.goal-bar {
  height: 6px;
  margin: 4px 0 2px;
  background: var(--pv-fill);
  border-radius: 3px;
  overflow: hidden;
}
.goal-bar span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--pv-primary);
}
.goal-meta {
  margin: 0;
  font-size: 11px;
  color: var(--pv-faint);
}
.drill-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
/* 20261226-chenweihua：下钻标题与问号提示同一行，替代原整块口径说明 */
.drill-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.drill-select {
  width: 150px;
}
.alert-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 320px;
  overflow-y: auto;
}
.alert-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  cursor: pointer;
}
.alert-item:hover {
  background: var(--pv-primary-soft);
}
.alert-body {
  flex: 1;
  min-width: 0;
}
.alert-body b {
  font-size: 12px;
  color: var(--pv-text);
}
.alert-body p {
  margin: 2px 0 0;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.alert-empty {
  font-size: 12px;
  color: var(--pv-faint);
}
@media (max-width: 900px) {
  .chart-row {
    grid-template-columns: 1fr;
  }
}
</style>
