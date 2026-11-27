<script setup lang="ts">
// 20261127-chenweihua：健康度可解释明细——四维指标+触发红/黄的原始值（pmReportApi.healthDetail）
import { ref, watch } from 'vue';
import { pmReportApi } from '@/service/api/pm';
import type { PmHealthDetail } from '@/types/api/pm';

const props = defineProps<{ show: boolean; projectId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();

const loading = ref(false);
const loadError = ref(false);
const detail = ref<PmHealthDetail | null>(null);

const DIM_LABEL: Record<string, string> = { schedule: '进度', cost: '成本', risk: '风险', issue: '问题' };
const LEVEL_META: Record<string, { label: string; type: 'success' | 'warning' | 'error' }> = {
  green: { label: '健康', type: 'success' },
  yellow: { label: '预警', type: 'warning' },
  red: { label: '风险', type: 'error' }
};

function levelMeta(level?: string) {
  return LEVEL_META[level || ''] || { label: level || '未知', type: 'success' as const };
}

function metricText(v: unknown): string {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const d = await pmReportApi.healthDetail(props.projectId);
    if (d) {
      detail.value = d;
    } else {
      loadError.value = true;
    }
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  v => {
    if (v) load();
  }
);
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    title="健康度明细"
    class="health-modal"
    @update:show="emit('update:show', $event)"
  >
    <NSpin v-if="loading" class="center-spin" />
    <NAlert v-else-if="loadError" type="error" title="健康明细加载失败">
      <NButton size="small" @click="load">重试</NButton>
    </NAlert>
    <template v-else-if="detail">
      <div class="health-overall">
        <span class="overall-label">综合评估</span>
        <NTag size="small" :type="levelMeta(detail.health).type" :bordered="false">
          {{ levelMeta(detail.health).label }}
        </NTag>
      </div>
      <div v-for="d in detail.dimensions || []" :key="d.dim" class="dim-row">
        <div class="dim-head">
          <span class="dim-name">{{ DIM_LABEL[d.dim] || d.dim }}</span>
          <NTag size="small" :type="levelMeta(d.level).type" :bordered="false">{{ levelMeta(d.level).label }}</NTag>
        </div>
        <p v-if="d.reason" class="dim-reason">{{ d.reason }}</p>
        <div v-if="d.metrics" class="dim-metrics">
          <span v-for="(v, k) in d.metrics" :key="k" class="metric-item">{{ k }}: {{ metricText(v) }}</span>
        </div>
      </div>
      <NEmpty v-if="!(detail.dimensions || []).length" description="暂无维度明细" />
    </template>
  </NModal>
</template>

<style scoped>
.health-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.center-spin {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}
.health-overall {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}
.overall-label {
  font-weight: 600;
  color: var(--text-1);
}
.dim-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}
.dim-row:last-child {
  border-bottom: none;
}
.dim-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dim-name {
  font-weight: 500;
  color: var(--text-1);
}
.dim-reason {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-2);
}
.dim-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 6px;
}
.metric-item {
  font-size: 12px;
  color: var(--text-3);
  background: var(--fill-2);
  border-radius: var(--app-radius);
  padding: 2px 8px;
}
</style>
