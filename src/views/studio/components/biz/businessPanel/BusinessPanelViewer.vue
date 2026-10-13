<!--
  20261006-chenweihua
  BusinessPanelViewer — 流程中心
  待办/已办/我申请 三 Tab + 任务列表 + 底部统计
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 流程中心：Tab 任务列表 + 统计
 */
import { computed, ref } from 'vue';
import { resolveBizList } from '../../../core/data/bizData';

interface TaskItem {
  id: number;
  title: string;
  type: string;
  applicant: string;
  createTime: string;
  priority: number;
}
interface BusinessPanelConfig {
  title?: string;
  todoList?: TaskItem[];
  doneList?: TaskItem[];
  myList?: TaskItem[];
  stats?: { label: string; value: number; color: string }[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: BusinessPanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 380 }
);

const defaultTodo: TaskItem[] = [
  {
    id: 1,
    title: '2024年Q2季度预算审批',
    type: '费用报销',
    applicant: '张三',
    createTime: '2024-04-15 09:30',
    priority: 1
  },
  {
    id: 2,
    title: '新员工入职转正申请',
    type: '人事调动',
    applicant: '李四',
    createTime: '2024-04-15 10:15',
    priority: 2
  },
  {
    id: 3,
    title: '办公室设备采购申请',
    type: '采购审批',
    applicant: '王五',
    createTime: '2024-04-15 11:00',
    priority: 3
  },
  { id: 4, title: '客户拜访行程安排', type: '出差申请', applicant: '赵六', createTime: '2024-04-15 14:20', priority: 1 }
];
const defaultDone: TaskItem[] = [
  { id: 5, title: '会议室预定申请', type: '行政事务', applicant: '孙七', createTime: '2024-04-14 16:00', priority: 2 },
  { id: 6, title: '年度培训计划审批', type: '培训管理', applicant: '周八', createTime: '2024-04-14 15:30', priority: 1 }
];
const defaultMy: TaskItem[] = [
  {
    id: 7,
    title: '请假申请（年假5天）',
    type: '请假申请',
    applicant: '当前用户',
    createTime: '2024-04-13 09:00',
    priority: 2
  },
  { id: 8, title: '差旅费用报销', type: '费用报销', applicant: '当前用户', createTime: '2024-04-12 14:30', priority: 1 }
];
const defaultStats = [
  { label: '待办', value: 12, color: '#f5222d' },
  { label: '在办', value: 5, color: '#faad14' },
  { label: '已办', value: 86, color: '#52c41a' },
  { label: '超期', value: 2, color: '#8c8c8c' }
];

const activeTab = ref('todo');
const todoList = computed(() => resolveBizList<TaskItem>(props.config, 'todoList', { mock: defaultTodo }));
const doneList = computed(() => resolveBizList<TaskItem>(props.config, 'doneList', { mock: defaultDone }));
const myList = computed(() => resolveBizList<TaskItem>(props.config, 'myList', { mock: defaultMy }));
const stats = computed(() => resolveBizList(props.config, 'stats', { mock: defaultStats }));

const title = computed(() => props.config?.title || '流程中心');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#ffffff'
}));

const tabs = computed(() => [
  { key: 'todo', label: '待办任务', badge: todoList.value.length },
  { key: 'done', label: '已办任务', badge: 0 },
  { key: 'my', label: '我申请的', badge: 0 }
]);
const currentList = computed<TaskItem[]>(() => {
  if (activeTab.value === 'done') return doneList.value;
  if (activeTab.value === 'my') return myList.value;
  return todoList.value;
});

const priorityText = (p: number) => ({ 1: '紧急', 2: '重要', 3: '普通' })[p] || '普通';
function handleTask(_task: TaskItem) {}
</script>

<template>
  <div class="bp" :style="rootStyle">
    <div class="bp__header">
      <h4 class="bp__title">{{ title }}</h4>
      <button class="bp__link" type="button">发起流程</button>
    </div>
    <div class="bp__tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="bp__tab"
        :class="{ 'bp__tab--active': activeTab === tab.key }"
        type="button"
        @click="activeTab = tab.key"
      >
        {{ tab.label }}
        <span v-if="tab.badge" class="bp__badge">{{ tab.badge }}</span>
      </button>
    </div>
    <div class="bp__list">
      <div v-for="task in currentList" :key="task.id" class="bp__item" @click="handleTask(task)">
        <div class="bp__item-left">
          <div class="bp__item-title">{{ task.title }}</div>
          <div class="bp__item-meta">
            <span>{{ task.type }}</span>
            <span>申请人：{{ task.applicant }}</span>
            <span>{{ task.createTime }}</span>
          </div>
        </div>
        <span class="bp__tag" :class="`bp__tag--${task.priority}`">{{ priorityText(task.priority) }}</span>
      </div>
      <div v-if="currentList.length === 0" class="bp__empty">暂无数据</div>
    </div>
    <div class="bp__footer">
      <div v-for="stat in stats" :key="stat.label" class="bp__stat">
        <div class="bp__stat-value" :style="{ color: stat.color }">{{ stat.value }}</div>
        <div class="bp__stat-label">{{ stat.label }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bp {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.bp__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}
.bp__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}
.bp__link {
  padding: 0;
  font-size: 13px;
  color: #2563eb;
  background: none;
  border: none;
  cursor: pointer;
}
.bp__tabs {
  display: flex;
  gap: 4px;
  padding: 0 16px;
  border-bottom: 1px solid #e5e7eb;
}
.bp__tab {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 10px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  background: none;
  font-size: 13px;
  color: #6b7280;
  cursor: pointer;
}
.bp__tab--active {
  color: #2563eb;
  border-bottom-color: #2563eb;
  font-weight: 600;
}
.bp__badge {
  min-width: 16px;
  padding: 0 5px;
  border-radius: 8px;
  background: #f5222d;
  color: #fff;
  font-size: 10px;
  line-height: 16px;
  text-align: center;
}
.bp__list {
  flex: 1;
  padding: 4px 16px;
  overflow-y: auto;
}
.bp__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 11px 4px;
  border-bottom: 1px solid #f3f4f6;
  cursor: pointer;
  transition: background 0.15s;
}
.bp__item:hover {
  background: #f9fafb;
}
.bp__item-left {
  flex: 1;
  min-width: 0;
}
.bp__item-title {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
  margin-bottom: 3px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bp__item-meta {
  display: flex;
  gap: 10px;
  font-size: 11px;
  color: #9ca3af;
}
.bp__tag {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11px;
  flex-shrink: 0;
}
.bp__tag--1 {
  background: #fde8e8;
  color: #f5222d;
}
.bp__tag--2 {
  background: #fff7e6;
  color: #fa8c16;
}
.bp__tag--3 {
  background: #f3f4f6;
  color: #6b7280;
}
.bp__empty {
  padding: 40px 0;
  text-align: center;
  color: #9ca3af;
  font-size: 13px;
}
.bp__footer {
  display: flex;
  justify-content: space-around;
  padding: 10px 16px;
  background: #f9fafb;
  border-top: 1px solid #e5e7eb;
}
.bp__stat {
  text-align: center;
}
.bp__stat-value {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
}
.bp__stat-label {
  font-size: 11px;
  color: #6b7280;
  margin-top: 2px;
}
</style>
