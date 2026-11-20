<!--
  20261006-chenweihua
  BacklogPanel2Viewer — 待办事项(二)
  最近待办列表 + 统计概览（backlogPanel 的精简列表视图）
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface TodoItem {
  id: number;
  title: string;
  project: string;
  priority: 'high' | 'medium' | 'low';
  status: 'todo' | 'doing' | 'done';
  dueDate: string;
  completed: boolean;
}
interface BacklogPanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: BacklogPanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 480, height: 400 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const todoItems = ref<TodoItem[]>([
  {
    id: 1,
    title: '完成前端组件迁移',
    project: 'OA升级',
    priority: 'high',
    status: 'todo',
    dueDate: '2026-10-08',
    completed: false
  },
  {
    id: 2,
    title: '更新接口文档',
    project: 'API规范',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-10-07',
    completed: false
  },
  {
    id: 3,
    title: '代码审查',
    project: '质量保障',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-10-09',
    completed: false
  },
  {
    id: 4,
    title: '编写测试用例',
    project: 'QA',
    priority: 'medium',
    status: 'done',
    dueDate: '2026-10-05',
    completed: true
  },
  {
    id: 5,
    title: '部署生产环境',
    project: '运维',
    priority: 'high',
    status: 'todo',
    dueDate: '2026-10-10',
    completed: false
  },
  {
    id: 6,
    title: '用户反馈处理',
    project: '客服',
    priority: 'low',
    status: 'todo',
    dueDate: '2026-10-12',
    completed: false
  },
  {
    id: 7,
    title: '性能优化',
    project: '技术债',
    priority: 'medium',
    status: 'doing',
    dueDate: '2026-10-11',
    completed: false
  },
  {
    id: 8,
    title: '数据备份策略',
    project: '运维',
    priority: 'high',
    status: 'done',
    dueDate: '2026-10-04',
    completed: true
  }
]);

const title = computed(() => props.config?.title || '待办事项');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

const stats = computed(() => {
  const all = todoItems.value;
  return {
    total: all.length,
    todo: all.filter(i => i.status === 'todo').length,
    doing: all.filter(i => i.status === 'doing').length,
    done: all.filter(i => i.status === 'done').length,
    high: all.filter(i => i.priority === 'high' && i.status !== 'done').length
  };
});

const filteredItems = computed(() => todoItems.value.filter(i => i.status !== 'done').slice(0, 6));

function priorityLabel(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function priorityClass(p: string) {
  return `blp2__tag--${p}`;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function handleComplete(item: TodoItem) {
  if (item.completed) return;
  item.status = 'done';
  item.completed = true;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="blp2" :style="rootStyle">
    <div class="blp2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
    </div>
    <div class="blp2__stats">
      <div class="blp2__stat">
        <span class="blp2__stat-num">{{ stats.total }}</span>
        <span class="blp2__stat-label">全部</span>
      </div>
      <div class="blp2__stat">
        <span class="blp2__stat-num blp2__stat-num--high">{{ stats.high }}</span>
        <span class="blp2__stat-label">高优</span>
      </div>
      <div class="blp2__stat">
        <span class="blp2__stat-num">{{ stats.doing }}</span>
        <span class="blp2__stat-label">进行中</span>
      </div>
      <div class="blp2__stat">
        <span class="blp2__stat-num">{{ stats.done }}</span>
        <span class="blp2__stat-label">已完成</span>
      </div>
    </div>
    <div class="blp2__list">
      <div
        v-for="item in filteredItems"
        :key="item.id"
        class="blp2__item"
        :class="{ 'blp2__item--overdue': isOverdue(item.dueDate) }"
      >
        <div class="blp2__item-main">
          <span class="blp2__tag" :class="priorityClass(item.priority)">{{ priorityLabel(item.priority) }}</span>
          <span class="blp2__title">{{ item.title }}</span>
        </div>
        <div class="blp2__item-meta">
          <span class="blp2__project">{{ item.project }}</span>
          <span class="blp2__due">{{ item.dueDate }}</span>
          <button class="blp2__done" type="button" @click="handleComplete(item)">完成</button>
        </div>
      </div>
      <div v-if="filteredItems.length === 0" class="blp2__empty">暂无待办事项</div>
    </div>
  </div>
</template>

<style scoped>
.blp2 {
  display: flex;
  flex-direction: column;
  font-size: 14px;
  overflow: hidden;
}
.blp2__header {
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.blp2__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.blp2__stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.blp2__stat-num {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1, rgb(26, 26, 26));
}
.blp2__stat-num--high {
  color: #f56c6c;
}
.blp2__stat-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.blp2__list {
  flex: 1;
  padding: 8px 16px;
  overflow-y: auto;
  min-height: 0;
}
.blp2__item {
  padding: 10px 0;
  border-bottom: 1px solid #f5f5f5;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.blp2__item--overdue .blp2__due {
  color: #f56c6c;
}
.blp2__item-main {
  display: flex;
  align-items: center;
  gap: 8px;
}
.blp2__tag {
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  color: #fff;
  flex-shrink: 0;
}
.blp2__tag--high {
  background: #f56c6c;
}
.blp2__tag--medium {
  background: #e6a23c;
}
.blp2__tag--low {
  background: #909399;
}
.blp2__title {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.blp2__item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.blp2__project {
  background: var(--fill-2, rgb(247, 248, 250));
  padding: 2px 6px;
  border-radius: 4px;
}
.blp2__done {
  margin-left: auto;
  padding: 2px 8px;
  border: 1px solid #67c23a;
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #67c23a;
  font-size: 11px;
  cursor: pointer;
}
.blp2__empty {
  text-align: center;
  padding: 32px 0;
  color: var(--text-4, rgb(187, 187, 187));
  font-size: 14px;
}
</style>
