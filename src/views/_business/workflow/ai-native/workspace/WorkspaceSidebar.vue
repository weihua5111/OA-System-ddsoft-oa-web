<script setup lang="ts">
/**
 * 工作台左侧任务/会话栏：最近任务列表、新建任务与传统流程页面入口。
 */
import { WORKFLOW_CLASSIC_ROUTES } from '../semantic/objects';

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
  (e: 'classic', route: string): void;
}>();

defineOptions({ name: 'WorkspaceSidebar' });

function onNewTask(): void {
  emit('newTask');
}

function onSelect(id: string): void {
  emit('select', id);
}

function onClassic(route: string): void {
  emit('classic', route);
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

    <div class="wfaw-side-foot">
      <strong>需要界面时</strong>
      <div class="wfaw-side-links">
        <button type="button" class="wfaw-link-btn" @click="onClassic(WORKFLOW_CLASSIC_ROUTES.task)">待办任务</button>
        <button type="button" class="wfaw-link-btn" @click="onClassic(WORKFLOW_CLASSIC_ROUTES.mine)">我发起的</button>
        <button type="button" class="wfaw-link-btn" @click="onClassic(WORKFLOW_CLASSIC_ROUTES.approval)">
          审批中心
        </button>
        <button type="button" class="wfaw-link-btn" @click="onClassic(WORKFLOW_CLASSIC_ROUTES.start)">发起流程</button>
        <button type="button" class="wfaw-link-btn" @click="onClassic(WORKFLOW_CLASSIC_ROUTES.definition)">
          流程定义
        </button>
        <button type="button" class="wfaw-link-btn" @click="onClassic(WORKFLOW_CLASSIC_ROUTES.aiWorkflow)">
          AI 流程编排
        </button>
      </div>
      <p class="wfaw-side-note">经典页面原样保留，工作台不可用时仍可完整办理。</p>
    </div>
  </aside>
</template>
