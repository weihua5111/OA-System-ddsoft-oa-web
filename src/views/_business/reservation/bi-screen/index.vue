<script setup lang="ts">
/**
 * 20261228-chenweihua
 * BI 大屏 /reservation/bi-screen?panelId=xxx：深底全宽栅格 + KPI + 趋势 + 形态占比 + 排行 + 预警。
 * 依赖：fetchBiPanel（主数据）、fetchOrderPage（按真实订单聚合五形态占比）、localDateTimeStr。
 * 约束：断网保留旧数据并亮离线标记；KPI/趋势/排行/预警字段全部来自接口，不臆造；定时器卸载即清。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NTag } from 'naive-ui';
import { fetchBiPanel, fetchOrderPage } from '@/service/api/reservation';
import { localDateTimeStr, usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';
import { BIZ_FORM_LIST, bizMeta } from '../shared/meta';
import BiPanels from './BiPanels.vue';

const { t } = usePortalText();
const route = useRoute();
const panel = ref<Api.Reservation.BiPanel | null>(null);
const offline = ref(false);
const clock = ref('');
const formStats = ref<Array<{ key: string; name: string; short: string; count: number; percent: number }>>([]);
// 20261008-审计修复：DB 面板 code 为 booking_screen，缺省不能再落到不存在的 default
const panelId = computed(() => String(route.query.panelId ?? 'booking_screen'));
let timer: number | undefined;
let clockTimer: number | undefined;

const KPI_ICON: Record<string, string> = {
  today: 'calplus',
  active: 'bolt',
  completed: 'check',
  score: 'star',
  grab: 'zap',
  queue: 'clock'
};
const KPI_TONE: Record<string, string> = {
  today: 'is-primary',
  active: 'is-info',
  completed: 'is-success',
  score: 'is-warning',
  grab: 'is-warning',
  queue: 'is-info'
};

function kpiIcon(key: string) {
  return KPI_ICON[key] ?? 'chart';
}
function kpiTone(key: string) {
  return KPI_TONE[key] ?? 'is-primary';
}
function tickClock() {
  // 20261007-chenweihua（P4 审计修复）：用本地时区格式化，避免 toISOString 慢 8 小时
  clock.value = localDateTimeStr();
}

async function load() {
  // 20261008-审计修复：biz 500 会被 flatRequest re-throw，需 try/catch 保旧数据不清屏
  try {
    const res = await fetchBiPanel(panelId.value);
    if (!res || res.error) {
      offline.value = true;
      return;
    }
    offline.value = false;
    panel.value = res.data ?? panel.value;
  } catch {
    offline.value = true;
  }
}

/** 形态占比：BiPanel 无形态分布字段，按现有订单接口真实聚合，避免臆造指标 */
async function loadForms() {
  try {
    const res = await fetchOrderPage({ pageNum: 1, pageSize: 200 });
    const list = res?.data?.rows ?? [];
    if (!list.length) {
      formStats.value = [];
      return;
    }
    const counter = new Map<string, number>();
    list.forEach(o => counter.set(o.bizForm, (counter.get(o.bizForm) ?? 0) + 1));
    formStats.value = BIZ_FORM_LIST.map(key => {
      const meta = bizMeta(key);
      const count = counter.get(key) ?? 0;
      return { key, name: meta.label, short: meta.short, count, percent: Math.round((count / list.length) * 100) };
    });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[bi-screen] load forms failed:', e);
    formStats.value = [];
  }
}

const maxTrend = computed(() => Math.max(1, ...(panel.value?.trend ?? []).map(pt => pt.value)));

onMounted(() => {
  tickClock();
  load();
  loadForms();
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
      <div class="bi__brand">
        <span class="bi__logo"><RsvIcon name="chart" :size="24" /></span>
        <div>
          <span class="bi__eyebrow">RESERVATION BI</span>
          <span class="bi__title">{{ panel?.title ?? 'RESERVATION' }}</span>
        </div>
      </div>
      <div class="bi__head-right">
        <NTag v-if="offline" type="error" size="small" :bordered="false" class="bi__offline">
          {{ t('nav', 'offline') }}
        </NTag>
        <time class="bi__clock">{{ clock }}</time>
      </div>
    </header>

    <template v-if="panel">
      <!-- KPI 大数字区：字段全部来自 fetchBiPanel.kpis -->
      <div class="bi__kpis">
        <div v-for="k in panel.kpis" :key="k.key" class="bi__kpi" :class="kpiTone(k.key)">
          <div class="bi__kpi-top">
            <span class="bi__kpi-ico"><RsvIcon :name="kpiIcon(k.key)" :size="18" /></span>
            <span
              v-if="k.trend !== null && k.trend !== undefined"
              class="bi__kpi-trend"
              :class="k.trend >= 0 ? 'is-up' : 'is-down'"
            >
              {{ k.trend >= 0 ? '▲' : '▼' }}{{ Math.abs(k.trend) }}%
            </span>
          </div>
          <span class="bi__kpi-val">
            {{ k.value }}
            <small v-if="k.unit">{{ k.unit }}</small>
          </span>
          <span class="bi__kpi-label">{{ k.label }}</span>
        </div>
      </div>

      <BiPanels :panel="panel" :form-stats="formStats" :max-trend="maxTrend" />
    </template>
  </div>
</template>

<style scoped>
/* 大屏深色既定特例：用 rgb 深底 + --pv-* 语义变量，无硬编码 hex */
.bi {
  --bi-panel: rgb(17 26 44 / 0.9);
  --bi-border: rgb(148 163 184 / 0.18);
  --bi-text: rgb(226 232 240);
  --bi-muted: rgb(148 163 184 / 0.78);
  min-height: calc(100vh - 104px);
  background: radial-gradient(circle at 15% 0%, rgb(14 165 233 / 0.14), transparent 42%), rgb(9 16 30);
  background-image:
    linear-gradient(rgb(56 189 248 / 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgb(56 189 248 / 0.04) 1px, transparent 1px);
  background-size: 32px 32px;
  color: var(--bi-text);
  padding: 22px 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  border-radius: var(--pv-radius);
}
.bi__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--bi-border);
}
.bi__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.bi__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  color: var(--pv-primary);
  background: rgb(var(--primary-color) / 0.16);
}
.bi__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 0.24em;
  color: var(--bi-muted);
}
.bi__title {
  display: block;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--bi-text);
}
.bi__head-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.bi__offline {
  font-size: 12px;
}
.bi__clock {
  font-size: 18px;
  font-weight: 600;
  color: var(--bi-text);
  font-variant-numeric: tabular-nums;
}
.bi__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 14px;
}
.bi__kpi {
  background: var(--bi-panel);
  border: 1px solid var(--bi-border);
  border-radius: 12px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  position: relative;
  overflow: hidden;
}
.bi__kpi::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--pv-primary);
  opacity: 0.8;
}
.bi__kpi.is-info::before {
  background: var(--pv-info);
}
.bi__kpi.is-success::before {
  background: var(--pv-success);
}
.bi__kpi.is-warning::before {
  background: var(--pv-warning);
}
.bi__kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.bi__kpi-ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: var(--pv-primary);
  background: rgb(var(--primary-color) / 0.14);
}
.bi__kpi.is-info .bi__kpi-ico {
  color: var(--pv-info);
  background: rgb(var(--info-color) / 0.14);
}
.bi__kpi.is-success .bi__kpi-ico {
  color: var(--pv-success);
  background: rgb(var(--success-color) / 0.14);
}
.bi__kpi.is-warning .bi__kpi-ico {
  color: var(--pv-warning);
  background: rgb(var(--warning-color) / 0.14);
}
.bi__kpi-val {
  font-size: 40px;
  font-weight: 700;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  color: rgb(248 250 252);
}
.bi__kpi-val small {
  font-size: 15px;
  color: var(--bi-muted);
  margin-left: 4px;
  font-weight: 400;
}
.bi__kpi-label {
  font-size: 13px;
  color: var(--bi-muted);
  letter-spacing: 0.08em;
}
.bi__kpi-trend {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
.bi__kpi-trend.is-up {
  color: var(--pv-success);
}
.bi__kpi-trend.is-down {
  color: var(--pv-error);
}
@media (max-width: 640px) {
  .bi {
    padding: 14px;
  }
  .bi__title {
    font-size: 19px;
    letter-spacing: 0.1em;
  }
  .bi__kpi-val {
    font-size: 32px;
  }
}
</style>
