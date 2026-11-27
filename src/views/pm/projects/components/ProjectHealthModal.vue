<script setup lang="ts">
// 20261127-chenweihua：健康度四维明细弹窗——展示触发红/黄的原始指标与原因（原型 §3）
import { ref, watch } from 'vue';
import { pmReportApi } from '@/service/api/pm';
import type { PmHealthDetail } from '@/types/api/pm';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import { pmData } from './pm-data';

const props = defineProps<{ show: boolean; projectId: string | null; projectName?: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();

const loading = ref(false);
const loadError = ref(false);
const detail = ref<PmHealthDetail | null>(null);

const DIM_LABEL: Record<string, string> = {
  schedule: '进度',
  cost: '成本',
  risk: '风险',
  issue: '问题'
};

async function load() {
  if (!props.projectId) return;
  loading.value = true;
  loadError.value = false;
  try {
    detail.value = await pmData<PmHealthDetail>(pmReportApi.healthDetail(props.projectId));
    loadError.value = !detail.value;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  v => {
    if (v) {
      detail.value = null;
      load();
    }
  }
);

function metricText(metrics?: Record<string, unknown>): string {
  if (!metrics) return '';
  return Object.entries(metrics)
    .map(([k, v]) => `${k}: ${v === null || v === undefined ? '—' : String(v)}`)
    .join('　');
}
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="`健康度明细${projectName ? ` · ${projectName}` : ''}`"
    class="health-modal"
    @update:show="emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <div class="health-body">
        <NResult v-if="loadError" status="error" title="健康度明细加载失败" size="small">
          <template #footer>
            <NButton size="small" @click="load">重试</NButton>
          </template>
        </NResult>
        <template v-else-if="detail">
          <div class="health-overall">
            <span class="overall-label">综合评估</span>
            <PmHealthBadge :health="detail.health" />
          </div>
          <div v-for="d in detail.dimensions || []" :key="d.dim" class="dim-row">
            <div class="dim-head">
              <span class="dim-name">{{ DIM_LABEL[d.dim] || d.dim }}</span>
              <PmHealthBadge :health="d.level" />
            </div>
            <p class="dim-reason">{{ d.reason || '—' }}</p>
            <p v-if="metricText(d.metrics)" class="dim-metrics">{{ metricText(d.metrics) }}</p>
          </div>
          <NEmpty v-if="!detail.dimensions?.length" description="暂无维度明细" />
        </template>
        <NEmpty v-else-if="!loading" description="暂无数据" />
      </div>
    </NSpin>
  </NModal>
</template>

<style scoped>
.health-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.health-body {
  min-height: 120px;
}
.health-overall {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}
.overall-label {
  font-size: 13px;
  color: var(--text-2);
}
.dim-row {
  padding: 12px 0;
  border-bottom: 1px solid var(--line-color);
}
.dim-row:last-child {
  border-bottom: 0;
}
.dim-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.dim-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.dim-reason {
  margin: 6px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
}
.dim-metrics {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-3);
  word-break: break-all;
}
</style>
