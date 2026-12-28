<script setup lang="ts">
/**
 * 工作台左侧任务/会话栏：最近任务列表与新建任务。
 */

interface SidebarRunItem {
  id: string;
  title: string;
  status: string;
}

defineProps<{
  recentRuns: SidebarRunItem[];
  activeRunId: string;
  open: boolean;
}>();

const emit = defineEmits<{
  (e: 'select', id: string): void;
  (e: 'newTask'): void;
}>();

defineOptions({ name: 'WorkspaceSidebar' });

function onNewTask(): void {
  emit('newTask');
}

function onSelect(id: string): void {
  emit('select', id);
}
</script>

<template>
  <aside class="wfaw-sidebar" :class="{ 'is-open': open }" aria-label="任务与会话">
    <div class="wfaw-side-head">
      <strong>最近任务</strong>
      <button type="button" class="wfaw-new-task" aria-label="新建任务" @click="onNewTask">+ 新建任务</button>
    </div>
    <div v-if="recentRuns.length" class="wfaw-session-list">
      <button
        v-for="item in recentRuns"
        :key="item.id"
        type="button"
        class="wfaw-session"
        :class="{ active: item.id === activeRunId }"
        :data-run-id="item.id"
        @click="onSelect(item.id)"
      >
        <span class="wfaw-session-title">{{ item.title }}</span>
        <span class="wfaw-session-status">{{ item.status }}</span>
      </button>
    </div>
    <p v-else class="wfaw-side-empty">暂无任务，点击快捷任务或输入问题开始。</p>
  </aside>
</template>
