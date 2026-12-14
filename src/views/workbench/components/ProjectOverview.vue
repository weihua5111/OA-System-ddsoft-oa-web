<script setup lang="ts">
// 项目概览：状态分布与我的项目复用同一份 /pm/project/my 数据，避免卡片与列表口径漂移。
import { computed } from 'vue';
import type { PmProject } from '@/types/api/pm';

const props = defineProps<{ projects: PmProject[]; loading: boolean }>();
const emit = defineEmits<{
  (e: 'open', id: string): void;
  (e: 'all'): void;
}>();

defineOptions({ name: 'WorkbenchProjectOverview' });

/** 只把工作台关心的状态归并，未知状态进「其他」而不是丢弃 */
const STATUS_GROUPS = [
  { key: 'active', label: '进行中', color: 'var(--iw-primary)' },
  { key: 'completed', label: '已完成', color: 'var(--iw-success)' },
  { key: 'paused', label: '已暂停', color: 'var(--iw-warning)' },
  { key: 'cancelled', label: '已取消', color: 'var(--iw-faint)' }
] as const;

const groups = computed(() =>
  STATUS_GROUPS.map(item => ({
    ...item,
    count: props.projects.filter(project => project.status === item.key).length
  }))
);

const otherCount = computed(() => props.projects.length - groups.value.reduce((sum, item) => sum + item.count, 0));

/** 环形进度只表达「完成占比」单一指标；总数放在圆心，避免一个数字两种视觉编码 */
const donePercent = computed(() => {
  if (!props.projects.length) return 0;
  const done = groups.value.find(item => item.key === 'completed')?.count ?? 0;
  return Math.round((done / props.projects.length) * 100);
});

const shown = computed(() => props.projects.slice(0, 5));

function progressOf(project: PmProject): number {
  return Math.min(100, Math.max(0, Math.round(Number(project.progress ?? 0))));
}
</script>

<template>
  <section class="iw-panel">
    <div class="iw-panel-head">
      <h3 class="iw-panel-title">项目概览</h3>
      <button type="button" class="iw-link" @click="emit('all')">项目列表 →</button>
    </div>

    <NSpin :show="loading" size="small">
      <template v-if="!projects.length">
        <p class="iw-empty">暂无项目，点击上方「新建项目」开始</p>
      </template>
      <template v-else>
        <div class="iw-ring-wrap">
          <div class="iw-ring">
            <NProgress type="circle" :percentage="donePercent" :stroke-width="7" :show-indicator="false" />
            <div class="iw-ring-center">
              <strong>{{ projects.length }}</strong>
              <span>总数</span>
            </div>
          </div>
          <div class="iw-legend">
            <div v-for="item in groups" :key="item.key" class="iw-legend-row">
              <span class="iw-legend-dot" :style="{ background: item.color }" />
              <span>{{ item.label }}</span>
              <span class="iw-legend-value">{{ item.count }}</span>
            </div>
            <div v-if="otherCount" class="iw-legend-row">
              <span class="iw-legend-dot is-other" />
              <span>其他状态</span>
              <span class="iw-legend-value">{{ otherCount }}</span>
            </div>
          </div>
        </div>

        <div class="iw-project-list">
          <button
            v-for="project in shown"
            :key="project.id"
            type="button"
            class="iw-row"
            @click="emit('open', project.id)"
          >
            <span class="iw-row-main">
              <strong>{{ project.name }}</strong>
              <span>{{ project.projectCode || project.id }} · 负责人 {{ project.managerName || '—' }}</span>
            </span>
            <span class="iw-row-side">{{ progressOf(project) }}%</span>
          </button>
        </div>
      </template>
    </NSpin>
  </section>
</template>

<style scoped>
.iw-legend-dot.is-other {
  background: var(--iw-info);
}
</style>
