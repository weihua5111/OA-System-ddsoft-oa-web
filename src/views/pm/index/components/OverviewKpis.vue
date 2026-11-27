<script setup lang="ts">
// 20261127-chenweihua：总览 KPI×4 —— 整卡可点跳对应列表；副指标全部为可核对真实值
import { computed } from 'vue';
import { AlarmOutline, FolderOpenOutline, NotificationsOutline, PlayCircleOutline } from '@vicons/ionicons5';

const props = defineProps<{
  projectCount: number;
  projectActive: number;
  doing: number;
  taskTotal: number;
  dueToday: number;
  overdue: number;
  unread: number;
  loading: boolean;
}>();

const emit = defineEmits<{ (e: 'go', path: string): void }>();

const items = computed(() => [
  {
    key: 'projects',
    label: '我的项目',
    value: props.projectCount,
    sub: `进行中 ${props.projectActive} 个`,
    tone: 'tone-primary',
    icon: FolderOpenOutline,
    path: '/pm/projects'
  },
  {
    key: 'doing',
    label: '进行中任务',
    value: props.doing,
    sub: `我的任务共 ${props.taskTotal} 项`,
    tone: 'tone-info',
    icon: PlayCircleOutline,
    path: '/pm/my?tab=tasks'
  },
  {
    key: 'due',
    label: '今日到期',
    value: props.dueToday,
    sub: `已逾期 ${props.overdue} 项`,
    tone: 'tone-warning',
    icon: AlarmOutline,
    path: '/pm/my?tab=tasks'
  },
  {
    key: 'unread',
    label: '未读通知',
    value: props.unread,
    sub: '点击进入通知中心',
    tone: 'tone-danger',
    icon: NotificationsOutline,
    path: '/pm/notifications'
  }
]);
</script>

<template>
  <div class="kpi-grid">
    <NSpin :show="loading" size="small">
      <div class="kpi-grid-inner">
        <button
          v-for="it in items"
          :key="it.key"
          type="button"
          class="kpi"
          :class="it.tone"
          @click="emit('go', it.path)"
        >
          <span class="kpi-icon">
            <NIcon :size="22"><component :is="it.icon" /></NIcon>
          </span>
          <span class="kpi-body">
            <span class="kpi-label">{{ it.label }}</span>
            <span class="kpi-value">{{ it.value }}</span>
            <span class="kpi-sub">{{ it.sub }}</span>
          </span>
        </button>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.kpi-grid-inner {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.kpi {
  --sc: var(--pv-text);

  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px;
  overflow: hidden;
  text-align: left;
  cursor: pointer;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  transition:
    border-color 0.15s,
    box-shadow 0.15s,
    transform 0.15s;
}
.kpi::after {
  position: absolute;
  top: -34px;
  right: -34px;
  width: 104px;
  height: 104px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--sc) 10%, transparent);
  content: '';
  pointer-events: none;
}
@media (max-width: 1180px) {
  .kpi-grid-inner {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .kpi-grid-inner {
    grid-template-columns: minmax(0, 1fr);
  }
}
.tone-primary {
  --sc: var(--pv-primary);
}
.tone-info {
  --sc: var(--pv-info);
}
.tone-warning {
  --sc: var(--pv-warning);
}
.tone-danger {
  --sc: var(--pv-error);
}
.kpi:hover {
  border-color: var(--sc);
  box-shadow: 0 6px 18px rgb(var(--base-text-color) / 0.1);
  transform: translateY(-1px);
}
.kpi-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  color: var(--sc);
  background: color-mix(in srgb, var(--sc) 12%, transparent);
}
.kpi-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  font-size: 30px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
