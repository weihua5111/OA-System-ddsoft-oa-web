<script setup lang="ts">
// 20261225-chenweihua：W11 监控运维。健康检查卡片（数据库/缓存/存储/AI 网关/工作流，状态灯 + 耗时），
// 指标表（QPS、P95、错误率），备份记录列表，发布记录时间线，刷新操作。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { cfgPlatformApi } from '../api/cfg-platform-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { BackupRecord, HealthService, MetricRow, ReleaseRecord } from '../demo/ext/cfg-platform';

defineOptions({ name: 'AuditConfigMonitor' });

const loading = ref(false);
const err = ref('');
const health = ref<HealthService[]>([]);
const metrics = ref<MetricRow[]>([]);
const backups = ref<BackupRecord[]>([]);
const releases = ref<ReleaseRecord[]>([]);

const HEALTH_MAP: Record<string, { label: string; dot: string; type: 'success' | 'warning' | 'error' }> = {
  UP: { label: '正常', dot: 'var(--pv-success)', type: 'success' },
  DEGRADED: { label: '降级', dot: 'var(--pv-warning)', type: 'warning' },
  DOWN: { label: '故障', dot: 'var(--pv-error)', type: 'error' }
};

const trendMax = computed(() => Math.max(1, ...metrics.value.flatMap(m => m.trend)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [hRes, m, b, r] = await Promise.all([
      cfgPlatformApi.monitor.health(),
      cfgPlatformApi.monitor.metrics(),
      cfgPlatformApi.monitor.backups(),
      cfgPlatformApi.monitor.releases()
    ]);
    health.value = hRes;
    metrics.value = m;
    backups.value = b;
    releases.value = r;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function refresh(): Promise<void> {
  await load();
  if (err.value) {
    toastError('监控数据刷新失败，请稍后重试');
    return;
  }
  toastOk('监控数据已刷新');
}

const metricColumns = [
  { title: '指标', key: 'label', minWidth: 140 },
  {
    title: '当前值',
    key: 'value',
    width: 120,
    render: (m: MetricRow) => h('span', { class: 'tabular' }, [m.value, h('span', { class: 'unit' }, m.unit)])
  },
  {
    title: '近 7 个采集点',
    key: 'trend',
    minWidth: 200,
    render: (m: MetricRow) =>
      h(
        'div',
        { class: 'trend' },
        m.trend.map((v, i) =>
          h('div', {
            key: i,
            class: 'trend-bar',
            style: { height: `${Math.max(12, (v / trendMax.value) * 40)}%` }
          })
        )
      )
  }
];
</script>

<template>
  <AuditPage title="监控运维" desc="核心服务健康状态、性能指标、备份记录与版本发布时间线；故障与降级服务需及时排查">
    <template #actions>
      <NButton size="small" :loading="loading" @click="refresh">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <PanelCard title="服务健康检查" :extra="`共 ${health.length} 项服务`">
        <div class="health-grid">
          <div v-for="h in health" :key="h.id" class="health-card">
            <div class="health-head">
              <span class="health-name">{{ h.name }}</span>
              <span class="status-dot" :style="{ background: HEALTH_MAP[h.status].dot }" />
            </div>
            <div class="health-kind">{{ h.kind }}</div>
            <div class="health-meta">
              <span>耗时 {{ h.status === 'DOWN' ? '-' : `${h.latency} ms` }}</span>
              <span>可用率 {{ h.uptime }}</span>
            </div>
            <NTag size="tiny" :bordered="false" :type="HEALTH_MAP[h.status].type">
              {{ HEALTH_MAP[h.status].label }}
            </NTag>
          </div>
          <div v-if="!health.length"><NEmpty description="暂无健康检查数据" size="small" /></div>
        </div>
      </PanelCard>

      <div class="layout">
        <PanelCard title="性能指标">
          <NDataTable
            class="dt"
            :columns="metricColumns"
            :data="metrics"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: MetricRow) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无指标" size="small" />
            </template>
          </NDataTable>
        </PanelCard>

        <PanelCard title="备份记录" :extra="`共 ${backups.length} 条`">
          <div class="backup-list">
            <div v-for="b in backups" :key="b.id" class="backup-row">
              <div class="backup-main">
                <div class="backup-name">{{ b.name }}</div>
                <div class="backup-meta">{{ b.type }} · {{ b.size }} · {{ b.createdAt }}</div>
              </div>
              <NTag size="tiny" :bordered="false" :type="b.status === '成功' ? 'success' : 'error'">
                {{ b.status }}
              </NTag>
            </div>
            <div v-if="!backups.length"><NEmpty description="暂无备份记录" size="small" /></div>
          </div>
        </PanelCard>
      </div>

      <PanelCard title="发布记录时间线">
        <div class="timeline">
          <div v-for="r in releases" :key="r.id" class="tl-item">
            <div class="tl-dot" />
            <div class="tl-body">
              <div class="tl-head">
                <span class="tl-version mono">{{ r.version }}</span>
                <span class="tl-title">{{ r.title }}</span>
                <span class="tl-meta">{{ r.releasedAt }} · {{ r.by }}</span>
              </div>
              <p class="tl-note">{{ r.note }}</p>
            </div>
          </div>
          <div v-if="!releases.length"><NEmpty description="暂无发布记录" size="small" /></div>
        </div>
      </PanelCard>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.health-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.health-card {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.health-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.health-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.status-dot {
  width: 9px;
  height: 9px;
  border-radius: var(--pv-radius-sm);
}
.health-kind {
  font-size: 12px;
  color: var(--pv-muted);
}
.health-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261226-chenweihua：卡片同高，stretch 让 PanelCard 撑满行高 */
  align-items: stretch;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.tabular) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
  white-space: nowrap;
}
.dt :deep(.unit) {
  margin-left: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.trend) {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  height: 40px;
}
.dt :deep(.trend-bar) {
  flex: 1;
  min-width: 6px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
  opacity: 0.8;
}
.backup-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.backup-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.backup-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.backup-main {
  min-width: 0;
}
.backup-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.backup-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.timeline {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tl-item {
  display: flex;
  gap: 12px;
}
.tl-dot {
  flex: 0 0 auto;
  width: 9px;
  height: 9px;
  margin-top: 4px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.tl-body {
  min-width: 0;
}
.tl-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.tl-version {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-primary);
}
.tl-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.tl-meta {
  font-size: 11px;
  color: var(--pv-muted);
}
.tl-note {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
</style>
