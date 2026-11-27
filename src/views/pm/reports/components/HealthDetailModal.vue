<script setup lang="ts">
// 20261127-chenweihua：RAG 健康度可解释明细——四维取最差，逐维展示触发指标（FR-13.1 验收：可回放触发指标）
import { ref, watch } from 'vue';
import { pmReportApi } from '@/service/api/pm';
import type { PmHealthDetail } from '@/types/api/pm';
import { DIM_LABEL } from './types';

const props = defineProps<{ show: boolean; projectId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();

const loading = ref(false);
const loadError = ref(false);
const detail = ref<PmHealthDetail | null>(null);

const LEVEL_META: Record<string, { label: string; type: 'success' | 'warning' | 'error' }> = {
  green: { label: '绿', type: 'success' },
  yellow: { label: '黄', type: 'warning' },
  red: { label: '红', type: 'error' }
};

const METRIC_LABEL: Record<string, string> = {
  progress: '进度%',
  spi: 'SPI',
  cpi: 'CPI',
  elapsedRatio: '时间消耗比',
  progressTimeRatio: '进度/时间比',
  milestoneSlipDays: '里程碑最大滑期(天)',
  bac: '预算 BAC',
  ac: '实际成本 AC',
  eac: '完工估算 EAC',
  openRisks: '开放风险数',
  highRisks: '高风险数',
  maxRiskScore: '最高风险分',
  openIssues: '开放问题数',
  overdueIssues: '逾期问题数',
  escalatedIssues: '升级问题数'
};

async function load() {
  if (!props.projectId) return;
  loading.value = true;
  loadError.value = false;
  try {
    const data = await pmReportApi.healthDetail(props.projectId);
    detail.value = data;
    if (!data) loadError.value = true;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => [props.show, props.projectId] as const,
  ([show]) => {
    if (show) load();
  }
);

function metricText(metrics?: Record<string, unknown>): string {
  if (!metrics) return '—';
  const parts = Object.entries(metrics).map(
    ([k, v]) => `${METRIC_LABEL[k] || k}: ${v === null || v === undefined ? '—' : String(v)}`
  );
  return parts.length ? parts.join(' · ') : '—';
}
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="健康度评估明细"
    class="health-modal"
    :bordered="false"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <NResult v-if="loadError" status="error" title="明细加载失败" description="无权限或后端服务异常">
        <template #footer>
          <NButton size="small" @click="load">重试</NButton>
        </template>
      </NResult>
      <template v-else-if="detail">
        <div class="health-sum">
          综合评级：
          <NTag size="small" :type="LEVEL_META[detail.health]?.type || 'success'">
            {{ LEVEL_META[detail.health]?.label || detail.health }}
          </NTag>
          <span class="health-note">四维（进度/成本/风险/问题）取最差</span>
        </div>
        <table class="dim-table">
          <thead>
            <tr>
              <th>维度</th>
              <th>评级</th>
              <th>触发原因</th>
              <th>指标</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in detail.dimensions || []" :key="d.dim">
              <td>{{ DIM_LABEL[d.dim] || d.dim }}</td>
              <td>
                <NTag size="small" :type="LEVEL_META[d.level]?.type || 'default'">
                  {{ LEVEL_META[d.level]?.label || d.level }}
                </NTag>
              </td>
              <td class="dim-reason">{{ d.reason || '—' }}</td>
              <td class="dim-metrics">{{ metricText(d.metrics) }}</td>
            </tr>
          </tbody>
        </table>
        <NEmpty v-if="!detail.dimensions?.length" description="暂无维度数据" />
      </template>
      <NEmpty v-else-if="!loading" description="暂无数据" />
    </NSpin>
  </NModal>
</template>

<style scoped>
.health-modal {
  width: 720px;
  max-width: calc(100vw - 32px);
}
.health-sum {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--text-1);
}
.health-note {
  font-size: 12px;
  color: var(--text-3);
}
.dim-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.dim-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-3);
  border-bottom: 1px solid var(--line-color);
}
.dim-table td {
  padding: 10px;
  min-height: 44px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
  vertical-align: top;
}
.dim-reason {
  max-width: 240px;
}
.dim-metrics {
  color: var(--text-2);
  max-width: 220px;
}
</style>
