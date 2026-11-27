<script setup lang="ts">
// 20261127-chenweihua：总览左栏「我的项目」卡片列表（名称/编号/健康度/进度/负责人）
import { computed } from 'vue';
import type { PmProject } from '@/types/api/pm';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import { showsHealth } from '@/views/pm/projects/components/project-meta';
import { PROJECT_STATUS_LABEL } from './pmData';

const props = defineProps<{ projects: PmProject[]; loading: boolean; error: boolean }>();
const emit = defineEmits<{
  (e: 'retry'): void;
  (e: 'open', payload: { id: string; tab: string }): void;
  (e: 'all'): void;
}>();

/** 首屏只展示前 6 个，更多走「全部 →」进项目列表，避免工作台被长列表吃掉 */
const shown = computed(() => props.projects.slice(0, 6));

function statusLabel(p: PmProject): string {
  return p.status ? PROJECT_STATUS_LABEL[p.status] || p.status : '未知状态';
}
</script>

<template>
  <div class="pv-panel">
    <div class="pv-panel-head">
      <h3 class="pv-panel-title">我的项目</h3>
      <button v-if="projects.length > shown.length" type="button" class="pv-link" @click="emit('all')">全部 →</button>
      <span v-else class="pv-panel-extra">共 {{ projects.length }} 个</span>
    </div>

    <NAlert v-if="error" type="error" title="我的项目加载失败">
      <template #default>
        <button type="button" class="pv-link" @click="emit('retry')">重试</button>
      </template>
    </NAlert>
    <NSpin v-else :show="loading" size="small">
      <NEmpty v-if="!loading && !projects.length" description="还没有参与的项目">
        <template #extra>
          <NButton size="small" @click="emit('all')">去项目列表</NButton>
        </template>
      </NEmpty>
      <div v-else class="proj-list">
        <div v-for="p in shown" :key="p.id" class="proj-row">
          <button type="button" class="proj-main" @click="emit('open', { id: p.id, tab: 'overview' })">
            <span class="pv-row-main">
              <strong>{{ p.name }}</strong>
              <span>{{ p.projectCode || p.id }} · {{ statusLabel(p) }} · 负责人 {{ p.managerName || '—' }}</span>
            </span>
          </button>
          <span class="proj-progress">
            <NProgress
              type="line"
              :percentage="Number(p.progress ?? 0)"
              :height="6"
              :border-radius="3"
              :fill-border-radius="3"
              :show-indicator="false"
            />
            <span class="proj-pct">{{ Number(p.progress ?? 0) }}%</span>
          </span>
          <PmHealthBadge
            v-if="showsHealth(p.status)"
            :health="p.health"
            :manual="p.healthManual"
            @detail="emit('open', { id: p.id, tab: 'overview' })"
          />
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.proj-list {
  display: flex;
  flex-direction: column;
}
.proj-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 140px auto;
  align-items: center;
  gap: 12px;
  padding: 4px 6px;
  border-radius: var(--pv-radius);
  transition: background 0.15s;
}
.proj-row:hover {
  background: var(--pv-fill);
}
.proj-row + .proj-row {
  border-top: 1px solid var(--pv-border-soft);
}
.proj-main {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 6px 0;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}
.proj-progress {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.proj-progress :deep(.n-progress) {
  flex: 1 1 auto;
  min-width: 0;
}
.proj-pct {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 820px) {
  .proj-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .proj-progress {
    display: none;
  }
}
</style>
