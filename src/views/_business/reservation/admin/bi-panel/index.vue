<script setup lang="ts">
/**
 * 20261228-chenweihua
 * BI 面板配置页 /reservation/admin/bi-panel：按 panelId 拉取并预览大屏数据（KPI/趋势/排行/预警）。
 * 当前后端只提供 fetchBiPanel 只读接口，无面板增删改端点；因此新增/编辑/删除未伪造，
 * 页面提供面板编码查询、本地自动刷新频率与实际大屏跳转。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSelect, NSwitch } from 'naive-ui';
import { fetchBiPanel } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';
import RsvStat from '../../components/RsvStat.vue';

const router = useRouter();
const { t } = usePortalText();

// 支持 URL ?panelId= 预填（侧栏入口带 panelId=booking_screen），未带参数时为空串
const initialPanelId =
  typeof window !== 'undefined' ? (new URLSearchParams(window.location.search).get('panelId') ?? '') : '';
const panelId = ref(initialPanelId);
const panel = ref<Api.Reservation.BiPanel | null>(null);
const loading = ref(false);
const loadFailed = ref(false);
const autoRefresh = ref(false);
const intervalSec = ref('30');
const INTERVAL_OPTIONS = [
  { label: '每 15 秒刷新', value: '15' },
  { label: '每 30 秒刷新', value: '30' },
  { label: '每 60 秒刷新', value: '60' }
];
let timer: ReturnType<typeof setInterval> | null = null;

const stats = computed(() => ({
  kpis: panel.value?.kpis?.length ?? 0,
  trend: panel.value?.trend?.length ?? 0,
  rank: panel.value?.rank?.length ?? 0,
  alerts: panel.value?.alerts?.length ?? 0
}));

/** 趋势柱最大值基准：全 0 序列用 1 兜底，避免 0/0 算出 NaN 高度导致柱体不可见 */
const trendMax = computed(() => Math.max(1, ...(panel.value?.trend ?? []).map(item => item.value)));
function barHeight(value: number) {
  return `${Math.max(4, (value / trendMax.value) * 100)}%`;
}

async function load() {
  const id = panelId.value.trim();
  if (!id) return;
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchBiPanel(id);
    if (res?.error) {
      panel.value = null;
      loadFailed.value = true;
      return;
    }
    panel.value = res.data ?? null;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[bi-panel] load failed:', e);
    panel.value = null;
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function stopTimer() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
}

function startTimer() {
  stopTimer();
  if (!autoRefresh.value) return;
  const ms = Math.max(5, Number(intervalSec.value) || 30) * 1000;
  timer = setInterval(() => {
    if (!loading.value) load();
  }, ms);
}

function onToggleAuto(v: boolean) {
  autoRefresh.value = v;
  if (v) startTimer();
  else stopTimer();
}

function onInterval(v: string) {
  intervalSec.value = v;
  if (autoRefresh.value) startTimer();
}

function openScreen() {
  const id = panelId.value.trim();
  if (!id) return;
  router.push({ path: '/reservation/bi-screen', query: { panelId: id } });
}

onMounted(load);
onBeforeUnmount(stopTimer);
</script>

<template>
  <div class="rsv-page bp">
    <RsvPageHead
      class="bp__head"
      title="BI 面板配置"
      icon="flag"
      subtitle="按面板编码查看大屏数据源（KPI / 趋势 / 排行 / 预警），可配置本地自动刷新频率并跳转大屏"
    >
      <!-- 20261228-chenweihua：面板查询条并入页头 actions 行，与标题同行 -->
      <template #actions>
        <div class="bp__bar">
          <NInput
            class="bp__input"
            :value="panelId"
            size="small"
            placeholder="面板编码（如 booking_screen）"
            @keyup.enter="load"
            @update:value="(v: string) => (panelId = v)"
          />
          <NButton type="primary" size="small" :loading="loading" @click="load">
            <template #icon>
              <RsvIcon name="refresh" :size="15" />
            </template>
            {{ t('action', 'refresh') }}
          </NButton>
          <span class="rsv-faint bp__bar-hint">输入面板编码后按回车或点击「刷新」加载</span>
        </div>
      </template>
    </RsvPageHead>

    <div class="rsv-grid--stats bp__stats">
      <RsvStat label="KPI 指标" :value="stats.kpis" hint="指标卡数量" icon="chart" />
      <RsvStat label="趋势数据点" :value="stats.trend" hint="日期序列天数" icon="calplus" tone="info" />
      <RsvStat label="排行条目" :value="stats.rank" hint="服务排行数量" icon="layers" tone="success" />
      <RsvStat label="预警条数" :value="stats.alerts" hint="SLA/抢单/排队预警" icon="warn" tone="warning" />
    </div>

    <section v-if="panel" class="rsv-panel bp__config">
      <div class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="settings" :size="16" />
          面板数据源配置
        </span>
        <div class="bp__config-ops">
          <span class="rsv-chip rsv-chip--success">数据源在线</span>
          <span class="rsv-chip" :class="autoRefresh ? 'rsv-chip--primary' : ''">
            {{ autoRefresh ? '自动刷新中' : '自动刷新已暂停' }}
          </span>
          <NButton size="tiny" secondary type="primary" @click="openScreen">
            <template #icon>
              <RsvIcon name="tv" :size="14" />
            </template>
            打开大屏
          </NButton>
        </div>
      </div>
      <div class="rsv-panel__body bp__config-body">
        <div class="bp__meta">
          <div class="bp__meta-item">
            <span class="bp__meta-label">面板编码</span>
            <strong class="bp__meta-val">{{ panel.panelId }}</strong>
          </div>
          <div class="bp__meta-item">
            <span class="bp__meta-label">面板名称</span>
            <strong class="bp__meta-val">{{ panel.title || '--' }}</strong>
          </div>
          <div class="bp__meta-item">
            <span class="bp__meta-label">指标清单</span>
            <span class="bp__meta-tags">
              <span v-for="k in panel.kpis" :key="k.key" class="rsv-chip">{{ k.label }}</span>
              <span v-if="!panel.kpis.length" class="rsv-faint">暂无指标</span>
            </span>
          </div>
        </div>
        <div class="bp__refresh">
          <span class="bp__meta-label">刷新频率（本地预览设置，不写入服务端）</span>
          <div class="bp__refresh-ctl">
            <NSwitch :value="autoRefresh" @update:value="onToggleAuto" />
            <NSelect
              class="bp__interval"
              :value="intervalSec"
              :options="INTERVAL_OPTIONS"
              size="small"
              :disabled="!autoRefresh"
              @update:value="onInterval"
            />
          </div>
        </div>
      </div>
    </section>

    <template v-if="panel">
      <div class="bp__kpis">
        <div v-for="k in panel.kpis" :key="k.key" class="bp__kpi">
          <span class="bp__kpi-val">
            {{ k.value }}
            <small v-if="k.unit">{{ k.unit }}</small>
          </span>
          <span class="bp__kpi-label">{{ k.label }}</span>
          <span
            v-if="k.trend !== null && k.trend !== undefined"
            class="bp__kpi-trend"
            :class="k.trend >= 0 ? 'is-up' : 'is-down'"
          >
            {{ k.trend >= 0 ? '↑' : '↓' }}{{ Math.abs(k.trend) }}%
          </span>
        </div>
      </div>

      <div class="bp__cols">
        <section class="bp__card">
          <h3>{{ t('nav', 'bi_trend') }}</h3>
          <div v-if="panel.trend.length" class="bp__trend">
            <div
              v-for="p in panel.trend"
              :key="p.date"
              class="bp__bar-item"
              :style="{ height: barHeight(p.value) }"
              :title="`${p.date}: ${p.value}`"
            />
          </div>
          <p v-else class="rsv-faint bp__no-data">暂无趋势数据</p>
        </section>

        <section class="bp__card">
          <h3>{{ t('nav', 'bi_rank') }}</h3>
          <div v-for="(r, i) in panel.rank" :key="r.name" class="bp__rank">
            <span class="bp__rank-idx">{{ i + 1 }}</span>
            <span class="bp__rank-name">{{ r.name }}</span>
            <span class="bp__rank-val">{{ r.value }}</span>
          </div>
          <p v-if="!panel.rank.length" class="rsv-faint bp__no-data">暂无排行数据</p>
        </section>

        <section class="bp__card">
          <h3>{{ t('nav', 'bi_alert') }}</h3>
          <div v-for="(a, i) in panel.alerts" :key="i" class="bp__alert" :class="`is-${a.level}`">
            <span>{{ a.text }}</span>
            <time>{{ a.time }}</time>
          </div>
          <p v-if="!panel.alerts.length" class="rsv-faint bp__no-data">暂无预警信息</p>
        </section>
      </div>
    </template>

    <div v-else class="rsv-panel bp__empty">
      <RsvEmpty
        v-if="loadFailed"
        icon="warn"
        title="面板数据加载失败"
        description="请确认面板编码是否正确，或检查网络与权限后重试。"
      >
        <NButton type="primary" size="small" :loading="loading" @click="load">重新加载</NButton>
      </RsvEmpty>
      <RsvEmpty
        v-else-if="loading"
        icon="refresh"
        title="正在加载面板数据…"
        description="正在按面板编码读取 KPI、趋势、排行与预警数据。"
      />
      <RsvEmpty
        v-else
        icon="flag"
        title="请输入面板编码后点击「刷新」"
        description="例如 booking_screen。加载后会展示指标卡、趋势柱、服务排行与实时预警。"
      />
    </div>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：标题区不参与平分，右侧查询条单行展示、窄屏可横向滚动 */
.bp__head :deep(.rsv-head__main) {
  flex: 0 0 auto;
}
.bp__head :deep(.rsv-head__actions) {
  flex: 1 1 520px;
  min-width: 0;
}
.bp__bar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.bp__bar::-webkit-scrollbar {
  display: none;
}
.bp__input {
  flex: 0 0 260px;
  width: 260px;
}
.bp__bar-hint {
  font-size: 12px;
  white-space: nowrap;
}
.bp__config-ops {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.bp__config-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.bp__meta {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}
.bp__meta-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.bp__meta-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.bp__meta-val {
  font-size: 13px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  word-break: break-all;
}
.bp__meta-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.bp__refresh {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.bp__refresh-ctl {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.bp__interval {
  width: 156px;
}
.bp__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}
.bp__kpi {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.bp__kpi-val {
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.bp__kpi-val small {
  font-size: 12px;
  color: var(--pv-muted);
  margin-left: 2px;
}
.bp__kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.bp__kpi-trend {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.bp__kpi-trend.is-up {
  color: var(--pv-success);
}
.bp__kpi-trend.is-down {
  color: var(--pv-error);
}
.bp__cols {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 12px;
}
.bp__card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
  padding: 14px 16px;
  min-height: 200px;
}
.bp__card h3 {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--pv-muted);
}
.bp__trend {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 140px;
}
.bp__bar-item {
  flex: 1;
  background: var(--pv-primary);
  border-radius: 3px 3px 0 0;
  opacity: 0.85;
}
.bp__rank {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  font-size: 13px;
}
.bp__rank-idx {
  width: 20px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.bp__rank-name {
  flex: 1;
  min-width: 0;
  color: var(--pv-text-2);
}
.bp__rank-val {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
}
.bp__alert {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: var(--pv-radius);
  font-size: 12px;
  margin-bottom: 6px;
}
.bp__alert.is-warn {
  background: var(--pv-warning-soft);
  color: var(--pv-warning);
}
.bp__alert.is-error {
  background: var(--pv-error-soft);
  color: var(--pv-error);
}
.bp__alert time {
  color: inherit;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.bp__no-data {
  margin: 0;
  font-size: 12px;
}
.bp__empty {
  padding: 4px 16px;
}
@media (max-width: 960px) {
  .bp__cols {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
  .bp__cols .bp__card:first-child {
    grid-column: 1 / -1;
  }
}
@media (max-width: 640px) {
  .bp__cols {
    grid-template-columns: minmax(0, 1fr);
  }
  .bp__bar {
    flex-wrap: wrap;
    overflow-x: visible;
  }
  .bp__input {
    flex: 1 1 160px;
    width: auto;
  }
  .bp__bar-hint {
    flex-basis: 100%;
    white-space: normal;
  }
}
</style>
