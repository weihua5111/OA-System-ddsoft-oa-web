<!--
  20261006-chenweihua
  TodoDataViewer — 待办数据
  待办/已办/我的 三态切换
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * TodoDataViewer — 待办数据
 */
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { BusinessComponentConfig } from '../../../types/business';
import { resolveBizList } from '../../../core/data/bizData';

interface TodoItem {
  id: string;
  name: string;
  time?: string;
  priority?: 'high' | 'medium' | 'low';
  url?: string;
}

interface Props {
  config: BusinessComponentConfig & {
    stats?: Array<{ key: string; label: string; count: number }>;
    todos?: TodoItem[];
    done?: TodoItem[];
    mine?: TodoItem[];
  };
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 350,
  height: 400
});

/** 20261009-chenweihua：恢复 emit 定义，供模板 $emit 使用 */
const emit = defineEmits<{
  (e: 'more', action: unknown): void;
}>();

const activeTab = ref('todo');

const stats = computed(
  () =>
    props.config.stats || [
      { key: 'todo', label: '待办', count: 0 },
      { key: 'done', label: '已办', count: 0 },
      { key: 'mine', label: '我的', count: 0 }
    ]
);

const currentList = computed(() => {
  const map: Record<string, TodoItem[]> = {
    // 20261013-chenweihua：带类型守卫，避免配置写坏时把非数组塞进列表。
    todo: resolveBizList<TodoItem>(props.config, 'todos'),
    done: resolveBizList<TodoItem>(props.config, 'done'),
    mine: resolveBizList<TodoItem>(props.config, 'mine')
  };
  return map[activeTab.value] || [];
});

function handleClick(item: TodoItem) {
  if (item.url) window.open(item.url, '_blank');
}
</script>

<template>
  <div class="todo-data-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <PanelHeader
      :title="config.title || '待办事项'"
      :show-title="config.showBuiltinTitle"
      :more="config.builtinMore"
      @more="$emit('more', $event)"
    />

    <!-- 统计卡 -->
    <div class="todo-data-viewer__stats">
      <div
        v-for="s in stats"
        :key="s.key"
        class="todo-data-viewer__stat"
        :class="{ 'is-active': activeTab === s.key }"
        @click="activeTab = s.key"
      >
        <span class="todo-data-viewer__stat-num">{{ s.count }}</span>
        <span class="todo-data-viewer__stat-label">{{ s.label }}</span>
      </div>
    </div>

    <!-- 列表 -->
    <div class="todo-data-viewer__list">
      <div v-for="item in currentList" :key="item.id" class="todo-data-viewer__item" @click="handleClick(item)">
        <span class="todo-data-viewer__dot" :class="`todo-data-viewer__dot--${item.priority || 'normal'}`" />
        <span class="todo-data-viewer__name">{{ item.name }}</span>
        <span class="todo-data-viewer__time">{{ item.time }}</span>
      </div>
      <div v-if="!currentList.length" class="todo-data-viewer__empty">暂无数据</div>
    </div>
  </div>
</template>

<style scoped>
.todo-data-viewer {
  width: 100%;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.todo-data-viewer__stats {
  display: flex;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid #f3f4f6;
}
.todo-data-viewer__stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
}
.todo-data-viewer__stat:hover,
.todo-data-viewer__stat.is-active {
  background: #eff6ff;
}
.todo-data-viewer__stat-num {
  font-size: 22px;
  font-weight: 700;
  color: #2563eb;
}
.todo-data-viewer__stat-label {
  font-size: 12px;
  color: #6b7280;
}
.todo-data-viewer__list {
  flex: 1;
  overflow-y: auto;
  padding: 8px 16px;
}
.todo-data-viewer__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #f9fafb;
  cursor: pointer;
}
.todo-data-viewer__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.todo-data-viewer__dot--high {
  background: #ef4444;
}
.todo-data-viewer__dot--medium {
  background: #f59e0b;
}
.todo-data-viewer__dot--low {
  background: #3b82f6;
}
.todo-data-viewer__dot--normal {
  background: #9ca3af;
}
.todo-data-viewer__name {
  flex: 1;
  font-size: 14px;
  color: #374151;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.todo-data-viewer__time {
  font-size: 12px;
  color: #9ca3af;
  flex-shrink: 0;
}
.todo-data-viewer__empty {
  padding: 40px;
  text-align: center;
  font-size: 14px;
  color: #9ca3af;
}
</style>
