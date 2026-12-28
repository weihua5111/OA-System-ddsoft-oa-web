<script setup lang="ts">
/**
 * 20261228-chenweihua
 * BI 大屏-数据面板区：趋势柱状、形态占比、热门服务排行与实时预警四格。
 * 依赖：NEmpty、usePortalText；数据与 maxTrend 归一化基准由 bi-screen/index.vue 传入。
 */
import { NEmpty } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';

interface FormStat {
  key: string;
  name: string;
  short: string;
  count: number;
  percent: number;
}

defineProps<{
  panel: Api.Reservation.BiPanel;
  formStats: FormStat[];
  maxTrend: number;
}>();
const { t } = usePortalText();
</script>

<template>
  <div class="bi__grid">
    <!-- 趋势：纯 CSS 柱状，无图表库依赖 -->
    <section class="bi__cell bi__cell--trend">
      <div class="bi__cell-head">
        <h2>{{ t('nav', 'bi_trend') }}</h2>
        <span>近 {{ panel.trend?.length ?? 0 }} 日</span>
      </div>
      <div class="bi__trend">
        <div v-for="p in panel.trend" :key="p.date" class="bi__trend-col">
          <span class="bi__trend-val">{{ p.value }}</span>
          <div
            class="bi__trend-bar"
            :style="{ height: `${(p.value / maxTrend) * 100}%` }"
            :title="`${p.date}: ${p.value}`"
          />
          <span class="bi__trend-date">{{ p.date.slice(5) }}</span>
        </div>
      </div>
      <p v-if="!panel.trend?.length" class="bi__blank-text">暂无趋势数据</p>
    </section>

    <!-- 形态占比：真实订单按 bizForm 聚合 -->
    <section class="bi__cell bi__cell--forms">
      <div class="bi__cell-head">
        <h2>形态占比</h2>
        <span>按订单数</span>
      </div>
      <div v-if="formStats.length" class="bi__forms">
        <div v-for="f in formStats" :key="f.key" class="bi__form-row">
          <span class="bi__form-name" :title="f.name">{{ f.short }}</span>
          <span class="bi__form-bar"><i :style="{ width: `${f.percent}%` }" /></span>
          <span class="bi__form-val">{{ f.count }} · {{ f.percent }}%</span>
        </div>
      </div>
      <p v-else class="bi__blank-text">暂无形态数据</p>
    </section>

    <!-- 热门服务排行 -->
    <section class="bi__cell bi__cell--rank">
      <div class="bi__cell-head">
        <h2>{{ t('nav', 'bi_rank') }}</h2>
        <span>热门服务</span>
      </div>
      <div v-for="(r, i) in panel.rank" :key="r.name" class="bi__rank">
        <span class="bi__rank-idx">{{ i + 1 }}</span>
        <span class="bi__rank-name">{{ r.name }}</span>
        <span class="bi__rank-bar">
          <i :style="{ width: `${(r.value / Math.max(1, panel.rank[0]?.value ?? 1)) * 100}%` }" />
        </span>
        <span class="bi__rank-val">{{ r.value }}</span>
      </div>
      <p v-if="!panel.rank?.length" class="bi__blank-text">暂无排行数据</p>
    </section>

    <!-- 实时预警 -->
    <section class="bi__cell bi__cell--alert">
      <div class="bi__cell-head">
        <h2>{{ t('nav', 'bi_alert') }}</h2>
        <span>实时</span>
      </div>
      <div v-for="(a, i) in panel.alerts" :key="i" class="bi__alert" :class="`is-${a.level}`">
        <span class="bi__alert-dot" />
        <span class="bi__alert-text">{{ a.text }}</span>
        <time>{{ a.time }}</time>
      </div>
      <NEmpty v-if="!panel.alerts.length" description="--" class="bi__blank" />
    </section>
  </div>
</template>

<style scoped>
.bi__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 16px;
  align-content: start;
}
.bi__cell {
  background: var(--bi-panel);
  border: 1px solid var(--bi-border);
  border-radius: 12px;
  padding: 16px 18px;
  overflow: hidden;
  min-height: 200px;
}
.bi__cell--trend {
  grid-column: span 7;
}
.bi__cell--forms {
  grid-column: span 5;
}
.bi__cell--rank {
  grid-column: span 7;
}
.bi__cell--alert {
  grid-column: span 5;
}
.bi__cell-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 14px;
}
.bi__cell-head h2 {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.24em;
  color: var(--bi-muted);
  font-weight: 600;
}
.bi__cell-head span {
  font-size: 11px;
  color: var(--bi-muted);
}
.bi__trend {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 210px;
}
.bi__trend-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  height: 100%;
  gap: 5px;
}
.bi__trend-val {
  font-size: 11px;
  color: var(--bi-muted);
  font-variant-numeric: tabular-nums;
}
.bi__trend-bar {
  width: 100%;
  max-width: 38px;
  background: linear-gradient(180deg, var(--pv-info), var(--pv-primary));
  border-radius: 4px 4px 0 0;
  min-height: 4px;
  transition: height 0.3s ease;
}
.bi__trend-date {
  font-size: 11px;
  color: var(--bi-muted);
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.bi__forms {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bi__form-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.bi__form-name {
  width: 42px;
  flex: none;
  color: var(--bi-text);
}
.bi__form-bar {
  flex: 1;
  height: 9px;
  border-radius: 999px;
  background: rgb(148 163 184 / 0.16);
  overflow: hidden;
}
.bi__form-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--pv-info), var(--pv-primary));
}
.bi__form-val {
  width: 78px;
  flex: none;
  text-align: right;
  color: var(--bi-muted);
  font-variant-numeric: tabular-nums;
}
.bi__rank {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid rgb(148 163 184 / 0.08);
}
.bi__rank-idx {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 7px;
  font-size: 12px;
  color: var(--bi-muted);
  background: rgb(148 163 184 / 0.12);
  font-variant-numeric: tabular-nums;
}
.bi__rank-name {
  width: 110px;
  font-size: 13.5px;
  color: var(--bi-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bi__rank-bar {
  flex: 1;
  height: 8px;
  background: rgb(148 163 184 / 0.16);
  border-radius: 4px;
  overflow: hidden;
}
.bi__rank-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--pv-info), var(--pv-primary));
  border-radius: 4px;
}
.bi__rank-val {
  width: 56px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--bi-text);
}
.bi__alert {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 8px;
  margin-bottom: 8px;
  font-size: 13px;
}
.bi__alert.is-warn {
  background: rgb(var(--warning-color) / 0.14);
  color: var(--pv-warning);
}
.bi__alert.is-error {
  background: rgb(var(--error-color) / 0.14);
  color: var(--pv-error);
}
.bi__alert-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex: none;
}
.bi__alert-text {
  flex: 1;
  min-width: 0;
  color: var(--bi-text);
  line-height: 1.5;
}
.bi__alert time {
  font-size: 11.5px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.bi__blank {
  color: rgb(100 116 139 / 0.8);
  padding: 20px 0;
}
.bi__blank-text {
  margin: 12px 0 0;
  font-size: 12.5px;
  color: var(--bi-muted);
}
@media (max-width: 1080px) {
  .bi__cell--trend,
  .bi__cell--forms,
  .bi__cell--rank,
  .bi__cell--alert {
    grid-column: span 12;
  }
}
</style>
