<script setup lang="ts">
/**
 * 待办任务面板组件
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NIcon, NProgress, NTag } from 'naive-ui';
import { ArrowForwardOutline, CheckmarkCircleOutline, EllipseOutline, TimeOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// 状态
const loading = ref(false);
const showCompleted = computed(() => props.config?.showCompleted !== false);

// 待办数据
const todos = ref([
  { id: 1, title: '完成项目方案设计', priority: 'high', status: 'pending', deadline: '今天', project: 'FlowEngine' },
  { id: 2, title: '审核代码提交', priority: 'medium', status: 'pending', deadline: '明天', project: 'OA系统' },
  { id: 3, title: '编写接口文档', priority: 'low', status: 'pending', deadline: '本周', project: '通用' },
  { id: 4, title: '修复Bug #1234', priority: 'high', status: 'completed', deadline: '已完成', project: 'FlowEngine' }
]);

// 计算属性
const pendingTodos = computed(() => todos.value.filter(t => t.status === 'pending'));
const completedTodos = computed(() => todos.value.filter(t => t.status === 'completed'));

const completionRate = computed(() => {
  if (todos.value.length === 0) return 0;
  return Math.round((completedTodos.value.length / todos.value.length) * 100);
});

// 方法
function getPriorityColor(priority: string) {
  const colors: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return colors[priority] || '#909399';
}

function getPriorityText(priority: string) {
  const texts: Record<string, string> = {
    high: '高',
    medium: '中',
    low: '低'
  };
  return texts[priority] || priority;
}

function toggleTodo(id: number) {
  const todo = todos.value.find(t => t.id === id);
  if (todo) {
    todo.status = todo.status === 'pending' ? 'completed' : 'pending';
  }
}

function goToTaskCenter() {
  window.location.href = '/oa/task';
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

onMounted(() => {
  // 加载待办数据
});
</script>

<template>
  <PanelContainer title="待办任务" icon="i-carbon-task" :loading="loading" @refresh="handleRefresh">
    <div class="todo-panel">
      <!-- 统计信息 -->
      <div class="todo-stats">
        <div class="stat-item">
          <span class="stat-value">{{ pendingTodos.length }}</span>
          <span class="stat-label">待处理</span>
        </div>
        <div class="stat-item">
          <span class="stat-value">{{ completedTodos.length }}</span>
          <span class="stat-label">已完成</span>
        </div>
        <div class="stat-item">
          <NProgress type="circle" :percentage="completionRate" :size="50" :stroke-width="6">
            <span class="progress-text">{{ completionRate }}%</span>
          </NProgress>
        </div>
      </div>

      <!-- 待办列表 -->
      <div class="todo-list">
        <NEmpty v-if="pendingTodos.length === 0" size="small" description="暂无待办任务" />

        <div v-else class="todo-items">
          <div
            v-for="todo in pendingTodos"
            :key="todo.id"
            class="todo-item"
            role="button"
            tabindex="0"
            @click="toggleTodo(todo.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="todo-checkbox">
              <NIcon :size="20" :depth="3" aria-hidden="true">
                <component :is="EllipseOutline" />
              </NIcon>
            </div>
            <div class="todo-content">
              <div class="todo-title">{{ todo.title }}</div>
              <div class="todo-meta">
                <NTag
                  size="tiny"
                  :color="{ color: getPriorityColor(todo.priority) + '20', textColor: getPriorityColor(todo.priority) }"
                >
                  {{ getPriorityText(todo.priority) }}优先
                </NTag>
                <span class="todo-deadline">
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                  {{ todo.deadline }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 已完成列表 -->
      <div v-if="showCompleted && completedTodos.length > 0" class="completed-list">
        <div class="completed-header">已完成</div>
        <div
          v-for="todo in completedTodos"
          :key="todo.id"
          class="todo-item completed"
          role="button"
          tabindex="0"
          @click="toggleTodo(todo.id)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="todo-checkbox">
            <NIcon :size="20" color="#18a058" aria-hidden="true">
              <component :is="CheckmarkCircleOutline" />
            </NIcon>
          </div>
          <div class="todo-content">
            <div class="todo-title completed-title">{{ todo.title }}</div>
          </div>
        </div>
      </div>

      <!-- 查看更多 -->
      <div class="todo-more">
        <NButton text type="primary" size="small" @click="goToTaskCenter">
          查看全部
          <template #icon>
            <NIcon :component="ArrowForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.todo-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.todo-stats {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 12px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
}

.progress-text {
  font-size: 12px;
  font-weight: 600;
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.todo-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.todo-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.todo-item:hover {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 2px 8px rgba(0, 136, 254, 0.1);
}

.todo-item.completed {
  opacity: 0.6;
}

.todo-checkbox {
  flex-shrink: 0;
  padding-top: 2px;
}

.todo-content {
  flex: 1;
  min-width: 0;
}

.todo-title {
  font-size: 14px;
  color: var(--text-1);
  margin-bottom: 6px;
  line-height: 1.4;
}

.completed-title {
  text-decoration: line-through;
  color: var(--text-3);
}

.todo-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.todo-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.completed-list {
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}

.completed-header {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.todo-more {
  text-align: center;
  padding-top: 8px;
}
</style>
