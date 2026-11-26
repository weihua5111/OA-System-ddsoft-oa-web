<script setup lang="ts">
// 20261127-chenweihua：基线偏差对比表——偏差天数=当前计划完成−基线计划完成（后端算好），正偏差标红
import { computed, ref, watch } from 'vue';
import { CloseOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmBaselineApi } from '@/service/api/pm';
import type { PmBaseline } from '@/types/api/pm';
import { pmCall } from '../f7Request';

const props = defineProps<{ baseline: PmBaseline }>();
const emit = defineEmits<{ (e: 'close'): void }>();

interface CompareRow {
  objectType?: string;
  objectId?: string;
  name?: string;
  baselineStart?: string | null;
  baselineEnd?: string | null;
  currentStart?: string | null;
  currentEnd?: string | null;
  deviationDays?: number | null;
  deleted?: boolean;
}

const loading = ref(false);
const loadError = ref(false);
const rows = ref<CompareRow[]>([]);

const delayedCount = computed(() => rows.value.filter(r => Number(r.deviationDays || 0) > 0).length);

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    rows.value = (await pmCall<CompareRow[]>(pmBaselineApi.compare(props.baseline.id))) || [];
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(() => props.baseline.id, load, { immediate: true });

function deviationText(r: CompareRow): string {
  if (r.deviationDays === null || r.deviationDays === undefined) return '—';
  const d = Number(r.deviationDays);
  return d > 0 ? `+${d}` : String(d);
}

function typeLabel(r: CompareRow): string {
  return r.objectType === 'milestone' ? '里程碑' : '任务';
}
</script>

<template>
  <div class="compare-panel">
    <div class="panel-head">
      <h3 class="panel-title">偏差对比 · {{ baseline.name || `基线 V${baseline.versionNo}` }}</h3>
      <div class="head-right">
        <span class="panel-extra">共 {{ rows.length }} 项 · 延后 {{ delayedCount }} 项</span>
        <NButton size="tiny" quaternary :loading="loading" @click="load">
          <template #icon>
            <NIcon><RefreshOutline /></NIcon>
          </template>
        </NButton>
        <NButton size="tiny" quaternary @click="emit('close')">
          <template #icon>
            <NIcon><CloseOutline /></NIcon>
          </template>
        </NButton>
      </div>
    </div>
    <NSpin v-if="loading" class="compare-spin" />
    <NAlert v-else-if="loadError" type="error" title="偏差数据加载失败">
      <NButton size="tiny" @click="load">重试</NButton>
    </NAlert>
    <NEmpty v-else-if="!rows.length" description="该基线无快照明细" size="small" class="compare-empty" />
    <NTable v-else :single-line="false" size="small" class="compare-table">
      <thead>
        <tr>
          <th>对象</th>
          <th>类型</th>
          <th>基线开始</th>
          <th>基线完成</th>
          <th>当前开始</th>
          <th>当前完成</th>
          <th>偏差（天）</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="`${r.objectType}-${r.objectId}`">
          <td class="obj-cell">
            {{ r.name || '—' }}
            <NTag v-if="r.deleted" size="small" type="default" :bordered="false">已删除</NTag>
          </td>
          <td>{{ typeLabel(r) }}</td>
          <td>{{ r.baselineStart || '—' }}</td>
          <td>{{ r.baselineEnd || '—' }}</td>
          <td>{{ r.currentStart || '—' }}</td>
          <td>{{ r.currentEnd || '—' }}</td>
          <td>
            <span
              :class="{ 'dev-red': Number(r.deviationDays || 0) > 0, 'dev-ahead': Number(r.deviationDays || 0) < 0 }"
            >
              {{ deviationText(r) }}
            </span>
          </td>
        </tr>
      </tbody>
    </NTable>
  </div>
</template>

<style scoped>
.compare-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  padding: 14px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.head-right {
  display: flex;
  align-items: center;
  gap: 6px;
}
.panel-extra {
  font-size: 12px;
  color: var(--text-3);
}
.compare-spin {
  display: flex;
  justify-content: center;
  padding: 40px 0;
}
.compare-empty {
  padding: 32px 0;
}
.compare-table th {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
}
.compare-table td {
  font-size: 13px;
  color: var(--text-1);
  padding-top: 10px;
  padding-bottom: 10px;
}
.obj-cell {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}
.dev-red {
  color: rgb(var(--error-color));
  font-weight: 600;
}
.dev-ahead {
  color: rgb(var(--success-color));
}
</style>
