<script setup lang="ts">
/**
 * 20261007-chenweihua
 * BI 大屏 /reservation/bi-screen?panelId=xxx：深底 + 网格 + 大数字（P4-34，唯一深色例外）。
 * KPI 卡 / 趋势柱 / 排行 / 预警列表，每 dynamicRefreshSec 秒轮询（缺省 30s）。
 *
 * 依赖：fetchBiPanel。
 * 约束：不做花哨动画；数字一律 tabular-nums；断网保留旧数据并显示离线标记。
 * UI：NaiveUI（NTag/NEmpty；深底大屏为 P4 既定深色特例，柱状/排行保留纯 CSS 零依赖）
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { fetchBiPanel } from '@/service/api/reservation';
import { localDateTimeStr, usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const route = useRoute();
const panel = ref<Api.Reservation.BiPanel | null>(null);
const offline = ref(false);
// 20261008-审计修复：DB fe_rsv_bi_panel 实际面板 code 为 booking_screen，
// 原默认 'default' 不存在 → /reservation/bi/panel?panelId=default 必报
// 「BI 面板不存在或已停用」500，且 flatRequest 对 biz 500 直接 re-throw
// 导致 load() 抛 Uncaught (in promise)。缺省改走 booking_screen。
const panelId = computed(() => String(route.query.panelId ?? 'booking_screen'));
let timer: number | undefined;
let clockTimer: number | undefined;
const clock = ref('');

function tickClock() {
  // 20261007-chenweihua（P4 审计修复）：原用 toISOString() 取 UTC 时间当墙上时钟，
  // 大屏显示的时间比本地慢 8 小时；改用本地时区格式化。
  clock.value = localDateTimeStr();
}

async function load() {
  // 20261008-审计修复：biz 500 会被 flatRequest 直接 re-throw（不会走进 res.error 分支），
  // 原实现会抛 Uncaught (in promise)；补 try/catch 并保留旧数据不清屏。
  try {
    const res = await fetchBiPanel(panelId.value);
    if (res.error) {
      offline.value = true;
      return; // 保留旧数据不清屏
    }
    offline.value = false;
    panel.value = res.data ?? panel.value;
  } catch {
    offline.value = true;
  }
}

const maxTrend = computed(() => Math.max(1, ...(panel.value?.trend ?? []).map(pt => pt.value)));

onMounted(() => {
  tickClock();
  load();
  timer = window.setInterval(load, 30_000);
  clockTimer = window.setInterval(tickClock, 1000);
});
onUnmounted(() => {
  window.clearInterval(timer);
  window.clearInterval(clockTimer);
});
</script>

<template>
  <div class="bi">
    <header class="bi__head">
      <span class="bi__title">{{ panel?.title ?? 'RESERVATION' }}</span>
      <NTag v-if="offline" type="error" size="small" :bordered="false" class="bi__offline">
        {{ t('nav', 'offline') }}
      </NTag>
      <time class="bi__clock">{{ clock }}</time>
    </header>

    <template v-if="panel">
      <!-- KPI 大数字区 -->
      <div class="bi__kpis">
        <div v-for="k in panel.kpis" :key="k.key" class="bi__kpi">
          <span class="bi__kpi-val">
            {{ k.value }}
            <small v-if="k.unit">{{ k.unit }}</small>
          </span>
          <span class="bi__kpi-label">{{ k.label }}</span>
          <span v-if="k.trend != null" class="bi__kpi-trend" :class="k.trend >= 0 ? 'is-up' : 'is-down'">
            {{ k.trend >= 0 ? '▲' : '▼' }}{{ Math.abs(k.trend) }}%
          </span>
        </div>
      </div>

      <div class="bi__grid">
        <!-- 趋势：纯 CSS 柱状，无图表库依赖 -->
        <section class="bi__cell">
          <h2>{{ t('nav', 'bi_trend') }}</h2>
          <div class="bi__trend">
            <div v-for="p in panel.trend" :key="p.date" class="bi__trend-col">
              <div
                class="bi__trend-bar"
                :style="{ height: `${(p.value / maxTrend) * 100}%` }"
                :title="`${p.date}: ${p.value}`"
              />
              <span class="bi__trend-date">{{ p.date.slice(5) }}</span>
            </div>
          </div>
        </section>

        <!-- 排行 -->
        <section class="bi__cell">
          <h2>{{ t('nav', 'bi_rank') }}</h2>
          <div v-for="(r, i) in panel.rank" :key="r.name" class="bi__rank">
            <span class="bi__rank-idx">{{ i + 1 }}</span>
            <span class="bi__rank-name">{{ r.name }}</span>
            <span class="bi__rank-bar">
              <i :style="{ width: `${(r.value / Math.max(1, panel.rank[0]?.value ?? 1)) * 100}%` }" />
            </span>
            <span class="bi__rank-val">{{ r.value }}</span>
          </div>
        </section>

        <!-- 预警 -->
        <section class="bi__cell">
          <h2>{{ t('nav', 'bi_alert') }}</h2>
          <div v-for="(a, i) in panel.alerts" :key="i" class="bi__alert" :class="`is-${a.level}`">
            <span class="bi__alert-dot" />
            <span class="bi__alert-text">{{ a.text }}</span>
            <time>{{ a.time }}</time>
          </div>
          <NEmpty v-if="!panel.alerts.length" description="--" class="bi__blank" />
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
.bi {
  min-height: 100vh;
  background: #0b1220;
  /* 网格底纹：大屏质感但克制 */
  background-image:
    linear-gradient(rgba(56, 189, 248, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.04) 1px, transparent 1px);
  background-size: 32px 32px;
  color: #e2e8f0;
  padding: 24px 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.bi__head {
  display: flex;
  align-items: baseline;
  gap: 20px;
}
.bi__title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.25em;
  color: #38bdf8;
}
.bi__offline {
  font-size: 13px;
  color: #f87171;
  font-variant-numeric: tabular-nums;
}
.bi__clock {
  margin-left: auto;
  font-size: 15px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.bi__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.bi__kpi {
  background: rgba(17, 26, 44, 0.9);
  border: 1px solid #1e293b;
  border-radius: 10px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bi__kpi-val {
  font-size: 44px;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: #f8fafc;
}
.bi__kpi-val small {
  font-size: 16px;
  color: var(--text-3);
  margin-left: 4px;
}
.bi__kpi-label {
  font-size: 14px;
  color: var(--text-3);
  letter-spacing: 0.1em;
}
.bi__kpi-trend {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.bi__kpi-trend.is-up {
  color: #4ade80;
}
.bi__kpi-trend.is-down {
  color: #f87171;
}
.bi__grid {
  flex: 1;
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr;
  gap: 16px;
}
.bi__cell {
  background: rgba(17, 26, 44, 0.9);
  border: 1px solid #1e293b;
  border-radius: 10px;
  padding: 18px 22px;
  overflow: hidden;
}
.bi__cell h2 {
  margin: 0 0 16px;
  font-size: 13px;
  letter-spacing: 0.3em;
  color: #475569;
}
.bi__trend {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 220px;
}
.bi__trend-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 100%;
  gap: 6px;
}
.bi__trend-bar {
  background: linear-gradient(180deg, #38bdf8, #0ea5e9);
  border-radius: 3px 3px 0 0;
  min-height: 4px;
}
.bi__trend-date {
  font-size: 11px;
  color: #475569;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.bi__rank {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 0;
}
.bi__rank-idx {
  width: 22px;
  color: #475569;
  font-variant-numeric: tabular-nums;
}
.bi__rank-name {
  width: 96px;
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bi__rank-bar {
  flex: 1;
  height: 8px;
  background: #1e293b;
  border-radius: 4px;
  overflow: hidden;
}
.bi__rank-bar i {
  display: block;
  height: 100%;
  background: #38bdf8;
  border-radius: 4px;
}
.bi__rank-val {
  width: 56px;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.bi__alert {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  margin-bottom: 8px;
  font-size: 13px;
}
.bi__alert.is-warn {
  background: rgba(180, 83, 9, 0.18);
  color: #fbbf24;
}
.bi__alert.is-error {
  background: rgba(220, 38, 38, 0.18);
  color: #fca5a5;
}
.bi__alert-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.bi__alert-text {
  flex: 1;
}
.bi__alert time {
  font-size: 12px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.bi__blank {
  color: #334155;
  padding: 24px 0;
}
</style>
