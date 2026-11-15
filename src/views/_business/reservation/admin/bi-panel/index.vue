<script setup lang="ts">
/**
 * 20261007-chenweihua
 * BI 面板页 /reservation/admin/bi-panel：按 panelId 预览大屏数据源（KPI/趋势/排行/预警）。
 * 本页是管理端的轻预览；对外展示用 /reservation/bi-screen 全屏深色版。
 *
 * 依赖：fetchBiPanel。
 */
import { onMounted, ref } from 'vue';
import { NButton, NInput } from 'naive-ui';
import { fetchBiPanel } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const panelId = ref('');
const panel = ref<Api.Reservation.BiPanel | null>(null);
const loading = ref(false);

async function load() {
  if (!panelId.value) return;
  loading.value = true;
  try {
    const res = await fetchBiPanel(panelId.value);
    panel.value = res.data ?? null;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[bi-panel] load failed:', e);
    panel.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="bp">
    <div class="bp__bar">
      <NInput
        class="bp__input"
        :value="panelId"
        size="small"
        placeholder="panelId"
        @keyup.enter="load"
        @update:value="(v: string) => (panelId = v)"
      />
      <NButton type="primary" size="small" :loading="loading" @click="load">{{ t('action', 'refresh') }}</NButton>
    </div>

    <template v-if="panel">
      <div class="bp__kpis">
        <div v-for="k in panel.kpis" :key="k.key" class="bp__kpi">
          <span class="bp__kpi-val">
            {{ k.value }}
            <small v-if="k.unit">{{ k.unit }}</small>
          </span>
          <span class="bp__kpi-label">{{ k.label }}</span>
          <span v-if="k.trend != null" class="bp__kpi-trend" :class="k.trend >= 0 ? 'is-up' : 'is-down'">
            {{ k.trend >= 0 ? '↑' : '↓' }}{{ Math.abs(k.trend) }}%
          </span>
        </div>
      </div>

      <div class="bp__cols">
        <section class="bp__card">
          <h3>{{ t('nav', 'bi_trend') }}</h3>
          <div class="bp__trend">
            <div
              v-for="p in panel.trend"
              :key="p.date"
              class="bp__bar-item"
              :style="{ height: `${Math.max(4, (p.value / Math.max(...panel.trend.map(t => t.value))) * 100)}%` }"
              :title="`${p.date}: ${p.value}`"
            />
          </div>
        </section>

        <section class="bp__card">
          <h3>{{ t('nav', 'bi_rank') }}</h3>
          <div v-for="(r, i) in panel.rank" :key="r.name" class="bp__rank">
            <span class="bp__rank-idx">{{ i + 1 }}</span>
            <span class="bp__rank-name">{{ r.name }}</span>
            <span class="bp__rank-val">{{ r.value }}</span>
          </div>
        </section>

        <section class="bp__card">
          <h3>{{ t('nav', 'bi_alert') }}</h3>
          <div v-for="(a, i) in panel.alerts" :key="i" class="bp__alert" :class="`is-${a.level}`">
            <span>{{ a.text }}</span>
            <time>{{ a.time }}</time>
          </div>
        </section>
      </div>
    </template>
    <div v-else class="bp__empty">--</div>
  </div>
</template>

<style scoped>
.bp__bar {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
}
.bp__bar input {
  width: 240px;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 6px;
  padding: 6px 10px;
}
.bp__bar button {
  border: none;
  background: var(--rsv-primary, #0ea5e9);
  color: #fff;
  border-radius: 6px;
  padding: 6px 18px;
  cursor: pointer;
}
.bp__kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
  margin-bottom: 14px;
}
.bp__kpi {
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.bp__kpi-val {
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.bp__kpi-val small {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 2px;
}
.bp__kpi-label {
  font-size: 12px;
  color: var(--text-3);
}
.bp__kpi-trend {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.bp__kpi-trend.is-up {
  color: #16a34a;
}
.bp__kpi-trend.is-down {
  color: #dc2626;
}
.bp__cols {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 12px;
}
.bp__card {
  background: var(--surface-bg-color);
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: 8px;
  padding: 14px 16px;
  min-height: 200px;
}
.bp__card h3 {
  margin: 0 0 12px;
  font-size: 13px;
  color: var(--text-3);
}
.bp__trend {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 140px;
}
.bp__bar-item {
  flex: 1;
  background: var(--rsv-primary, #0ea5e9);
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
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.bp__rank-name {
  flex: 1;
}
.bp__rank-val {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.bp__alert {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 6px;
  font-size: 12px;
  margin-bottom: 6px;
}
.bp__alert.is-warn {
  background: #fef3c7;
  color: #b45309;
}
.bp__alert.is-error {
  background: #fee2e2;
  color: #dc2626;
}
.bp__alert time {
  color: inherit;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.bp__empty {
  text-align: center;
  color: var(--text-3);
  padding: 60px 0;
}
</style>
