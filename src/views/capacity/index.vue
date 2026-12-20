<script setup lang="ts">
/**
 * 容量预警（后台）。
 *
 * 数据来源：GET /admin/capacity/overview、GET /admin/capacity/tiers（CapacityController）。
 * 约束：页面只展示，预警级别、阈值、建议动作全部由后端给出，前端不做二次推导——
 *       避免「页面算一套、后端算一套」，两边口径不一致时运维会按错的数字去扩容。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpin,
  NStatistic,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { fetchCapacityOverview, fetchCapacityTiers } from '@/service/api/capacity';
import type { CapacityAlert, CapacityOverview, CapacityTierRow } from '@/types/api/capacity';

defineOptions({ name: 'CapacityAlertPage' });

const REFRESH_MS = 10000;

const loading = ref(false);
const loadError = ref<string | null>(null);
const lastUpdate = ref('');
const autoRefresh = ref(true);
const overview = ref<CapacityOverview | null>(null);
const tiers = ref<CapacityTierRow[]>([]);
let timer: ReturnType<typeof setInterval> | null = null;

const LEVEL_ORDER: Record<string, number> = { CRITICAL: 0, WARN: 1, INFO: 2 };
const LEVEL_LABEL: Record<string, string> = { CRITICAL: '严重', WARN: '预警', INFO: '提示' };

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'CRITICAL') return 'error';
  if (level === 'WARN') return 'warning';
  if (level === 'INFO') return 'info';
  return 'default';
}

/** 严重在前：运维只看第一屏就能看到最要紧的那条 */
const alerts = computed<CapacityAlert[]>(() => {
  const list = overview.value?.alerts ?? [];
  return [...list].sort((a, b) => (LEVEL_ORDER[a.level] ?? 9) - (LEVEL_ORDER[b.level] ?? 9));
});

const capacity = computed(() => overview.value?.capacity ?? null);
const runtime = computed(() => overview.value?.runtime ?? null);
const connections = computed(() => overview.value?.connections ?? null);
const currentTier = computed(() => overview.value?.tier ?? null);

/** 连接数占集群上限的比例（百分比） */
const connectionUsage = computed(() => {
  const conn = connections.value;
  const cap = capacity.value;
  if (!conn || !cap || cap.clusterMaxConnections <= 0) return 0;
  return Math.min(100, Math.round((conn.total / cap.clusterMaxConnections) * 100));
});

/** 在途并发占当前准入上限的比例（百分比） */
const inFlightUsage = computed(() => {
  const rt = runtime.value;
  if (!rt || rt.limit <= 0) return 0;
  return Math.min(100, Math.round((rt.inFlight / rt.limit) * 100));
});

/** 节点数是否已经不够：建议节点数 > 现配节点数 */
const needMoreNodes = computed(() => {
  const cap = capacity.value;
  return cap !== null && cap.suggestedNodes > cap.nodes;
});

interface TierRow extends CapacityTierRow {
  isCurrent: boolean;
}

const tierRows = computed<TierRow[]>(() => {
  const current = currentTier.value?.onlineThreshold;
  return tiers.value.map(row => ({ ...row, isCurrent: row.onlineThreshold === current }));
});

const tierColumns: DataTableColumns<TierRow> = [
  { title: '在线人数达到', key: 'onlineThreshold', width: 140, render: row => `${row.onlineThreshold} 人` },
  { title: '单节点准入并发上限', key: 'maxInFlight', width: 180 },
  { title: '每人同时在途上限', key: 'perUserConcurrency', width: 160 },
  { title: '每人每秒请求上限', key: 'perUserRatePerSecond', width: 160 },
  {
    title: '当前档',
    key: 'isCurrent',
    width: 100,
    render: row => (row.isCurrent ? '当前生效' : '')
  }
];

function formatPercent(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`;
}

async function loadData() {
  loading.value = true;
  loadError.value = null;
  try {
    const [overviewRes, tiersRes] = await Promise.all([fetchCapacityOverview(), fetchCapacityTiers()]);
    if (overviewRes?.data) {
      overview.value = overviewRes.data;
    } else {
      overview.value = null;
      loadError.value = String(overviewRes?.error?.message || '获取容量总览失败');
    }
    tiers.value = tiersRes?.data ?? [];
    lastUpdate.value = new Date().toLocaleTimeString();
  } catch (e: any) {
    loadError.value = String(e?.message || '获取容量数据失败');
  } finally {
    loading.value = false;
  }
}

function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    // 页面在后台时不刷新：监控页长期开着，不能因为切走就继续打接口
    if (document.hidden) return;
    loadData();
  }, REFRESH_MS);
}

function toggleAutoRefresh() {
  autoRefresh.value = !autoRefresh.value;
  if (autoRefresh.value) startTimer();
  else stopTimer();
}

onMounted(() => {
  loadData();
  startTimer();
});

onUnmounted(() => {
  stopTimer();
});
</script>

<template>
  <div class="capacity-page">
    <NSpin :show="loading">
      <NAlert v-if="loadError" type="warning" class="mb-4" :title="loadError" />

      <NCard size="small" class="mb-4">
        <div class="capacity-toolbar">
          <div>
            <span class="capacity-title">容量预警</span>
            <span class="capacity-sub">每 {{ REFRESH_MS / 1000 }} 秒自动刷新 · 最近更新 {{ lastUpdate || '-' }}</span>
          </div>
          <div class="capacity-actions">
            <NButton size="small" @click="toggleAutoRefresh">
              {{ autoRefresh ? '暂停自动刷新' : '恢复自动刷新' }}
            </NButton>
            <NButton size="small" type="primary" @click="loadData">
              <template #icon>
                <NIcon><RefreshOutline /></NIcon>
              </template>
              立即刷新
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 预警区：没有预警也要明确说「现在没事」，不能只留一片空白 -->
      <NCard title="当前预警" size="small" class="mb-4">
        <NEmpty v-if="!alerts.length" description="当前没有预警，容量在安全范围内" />
        <div v-else class="capacity-alerts">
          <NAlert
            v-for="alert in alerts"
            :key="alert.code"
            :type="levelTagType(alert.level)"
            :title="`${LEVEL_LABEL[alert.level] || alert.level}｜${alert.title}`"
            class="mb-2"
          >
            <div class="capacity-alert-line">现状：{{ alert.detail }}</div>
            <div class="capacity-alert-line">建议动作：{{ alert.suggestion }}</div>
          </NAlert>
        </div>
      </NCard>

      <NGrid :cols="3" :x-gap="12" :y-gap="12" class="mb-4">
        <NGi>
          <NCard title="长连接" size="small">
            <NStatistic label="集群连接数（WS + SSE）" :value="connections?.total ?? 0" />
            <NProgress type="line" :percentage="connectionUsage" indicator-placement="inside" class="mt-2" />
            <div class="capacity-hint">
              WS {{ connections?.ws ?? 0 }} 条 + SSE {{ connections?.sse ?? 0 }} 条，上限
              {{ capacity?.clusterMaxConnections ?? 0 }} 条（{{ capacity?.nodes ?? 0 }} 节点 ×
              {{ capacity?.nodeMaxConnections ?? 0 }}）
            </div>
            <div class="capacity-hint">
              按在线 {{ runtime?.online ?? 0 }} 人 × {{ capacity?.connectionsPerUser ?? 0 }} 条/人 推算应为
              {{ connections?.forecast ?? 0 }} 条
            </div>
            <NAlert
              v-if="connections?.degraded"
              type="warning"
              class="mt-2"
              title="连接数汇总失败（Redis 不可用），当前显示的是上次成功值或 0，会低估实际压力"
            />
          </NCard>
        </NGi>

        <NGi>
          <NCard title="在途并发" size="small">
            <NStatistic
              label="本节点在途 / 当前准入上限"
              :value="`${runtime?.inFlight ?? 0} / ${runtime?.limit ?? 0}`"
            />
            <NProgress type="line" :percentage="inFlightUsage" indicator-placement="inside" class="mt-2" />
            <div class="capacity-hint">
              容量档上限 {{ capacity?.nodeMaxInFlight ?? 0 }}（集群
              {{ capacity?.clusterMaxInFlight ?? 0 }}）；累计已限流 {{ runtime?.rejectedTotal ?? 0 }} 次
            </div>
            <div class="capacity-hint">
              最近 {{ runtime?.windowSamples ?? 0 }} 个采样：平均 {{ runtime?.avgLatencyMs ?? 0 }}ms，错误率
              {{ formatPercent(runtime?.errorRate ?? 0) }}
            </div>
          </NCard>
        </NGi>

        <NGi>
          <NCard title="在线人数与机器" size="small">
            <NStatistic label="在线人数（登录用户）" :value="runtime?.online ?? 0" />
            <div class="capacity-hint">活跃（60 秒内有请求）：{{ runtime?.active ?? 0 }} 人</div>
            <div class="capacity-hint">
              现配节点 {{ capacity?.nodes ?? 0 }} 台，承载当前在线人数需要 {{ capacity?.suggestedNodes ?? 0 }} 台
            </div>
            <NTag v-if="needMoreNodes" type="error" class="mt-2">节点数不足，需要扩容或降低每用户连接数</NTag>
            <NTag v-else type="success" class="mt-2">节点数够用</NTag>
          </NCard>
        </NGi>
      </NGrid>

      <NCard title="容量档（部署期配置，阶梯不会自动调）" size="small" class="mb-4">
        <NDescriptions :column="3" label-placement="left" size="small">
          <NDescriptionsItem label="应用节点数">{{ capacity?.nodes ?? 0 }}</NDescriptionsItem>
          <NDescriptionsItem label="单节点准入并发上限">{{ capacity?.nodeMaxInFlight ?? 0 }}</NDescriptionsItem>
          <NDescriptionsItem label="单节点连接上限">{{ capacity?.nodeMaxConnections ?? 0 }}</NDescriptionsItem>
          <NDescriptionsItem label="每用户预期连接数">{{ capacity?.connectionsPerUser ?? 0 }}</NDescriptionsItem>
          <NDescriptionsItem label="集群准入上限">{{ capacity?.clusterMaxInFlight ?? 0 }}</NDescriptionsItem>
          <NDescriptionsItem label="集群连接上限">{{ capacity?.clusterMaxConnections ?? 0 }}</NDescriptionsItem>
        </NDescriptions>
        <div class="capacity-hint mt-2">
          改这三项（节点数 / 单节点准入上限 /
          单节点连接上限）等于扩容，需要改配置并重启；阶梯只自动收紧「每人能用多少」。
        </div>
      </NCard>

      <NCard title="在线人数阶梯（自动生效）" size="small">
        <NDataTable
          :columns="tierColumns"
          :data="tierRows"
          :row-key="row => String(row.onlineThreshold)"
          size="small"
        />
        <div class="capacity-hint mt-2">
          在线人数上涨时自动切到更高的档位，只收紧单用户并发与速率，不下调单节点准入上限；已到最高档时
          {{ currentTier?.atTopTier ? '（当前已在最高档）' : '' }}再涨只能加机器或降每用户连接数。
        </div>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.capacity-page {
  padding: 12px;
}

.capacity-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.capacity-title {
  font-size: 16px;
  font-weight: 600;
}

.capacity-sub {
  margin-left: 12px;
  font-size: 12px;
  opacity: 0.7;
}

.capacity-actions {
  display: flex;
  gap: 8px;
}

.capacity-alert-line {
  font-size: 13px;
  line-height: 1.7;
}

.capacity-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.75;
}

.mb-2 {
  margin-bottom: 8px;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-2 {
  margin-top: 8px;
}
</style>
