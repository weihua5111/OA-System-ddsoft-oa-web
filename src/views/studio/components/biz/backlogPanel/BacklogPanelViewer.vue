<!--
  20261006-chenweihua
  BacklogPanelViewer — 工作台
  六宫格业务入口 + 最近待办（勾选完成/编辑）+ 本周统计
-->
<script setup lang="ts">
import { computed, reactive, ref } from 'vue';

interface TodoItem {
  id: number;
  title: string;
  project: string;
  priority: 'high' | 'medium' | 'low';
  dueDate: string;
  status: string;
  completed: boolean;
}
interface BacklogPanelConfig {
  title?: string;
  moreText?: string;
  showMore?: boolean;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: BacklogPanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 560, height: 520 }
);

const entries = [
  { key: 'todo', name: '待办事项', icon: '待', color: '#e6a23c', desc: '需要处理的任务', path: '/todo' },
  { key: 'doing', name: '进行中', icon: '进', color: '#409eff', desc: '正在处理的事项', path: '/processing' },
  { key: 'done', name: '已办事项', icon: '已', color: '#67c23a', desc: '已完成的任务', path: '/done' },
  { key: 'pending', name: '待阅', icon: '阅', color: '#909399', desc: '需要阅读的通知', path: '/pending' },
  { key: 'approve', name: '待审批', icon: '批', color: '#f56c6c', desc: '待您审批的申请', path: '/approve' },
  { key: 'delegate', name: '已委托', icon: '委', color: '#9c27b0', desc: '委托给他人的任务', path: '/delegate' }
];

const todoItems = ref<TodoItem[]>([
  {
    id: 1,
    title: '完成用户模块API开发',
    project: 'CRM系统升级',
    priority: 'high',
    dueDate: '2026-04-30',
    status: 'todo',
    completed: false
  },
  {
    id: 2,
    title: '编写单元测试用例',
    project: 'CRM系统升级',
    priority: 'medium',
    dueDate: '2026-05-05',
    status: 'todo',
    completed: false
  },
  {
    id: 3,
    title: 'iOS端登录页开发',
    project: '移动端APP',
    priority: 'high',
    dueDate: '2026-05-02',
    status: 'todo',
    completed: false
  },
  {
    id: 4,
    title: '服务器迁移准备',
    project: '数据中心迁移',
    priority: 'high',
    dueDate: '2026-04-28',
    status: 'todo',
    completed: false
  },
  {
    id: 5,
    title: '接口文档编写',
    project: 'CRM系统升级',
    priority: 'low',
    dueDate: '2026-05-10',
    status: 'todo',
    completed: false
  }
]);
const doingItems = ref<TodoItem[]>([
  {
    id: 6,
    title: '数据库优化',
    project: '数据中心迁移',
    priority: 'high',
    dueDate: '2026-04-29',
    status: 'doing',
    completed: false
  }
]);
const doneItems = ref<TodoItem[]>([
  {
    id: 7,
    title: '需求评审会议',
    project: 'CRM系统升级',
    priority: 'medium',
    dueDate: '2026-04-25',
    status: 'done',
    completed: true
  }
]);
const pendingItems = ref<TodoItem[]>([
  {
    id: 8,
    title: '系统升级通知',
    project: '运维通知',
    priority: 'low',
    dueDate: '2026-04-29',
    status: 'pending',
    completed: false
  },
  {
    id: 9,
    title: '安全漏洞修复公告',
    project: '安全通知',
    priority: 'high',
    dueDate: '2026-04-28',
    status: 'pending',
    completed: false
  }
]);
const approveItems = ref<TodoItem[]>([
  {
    id: 10,
    title: '年假申请',
    project: '请假申请',
    priority: 'medium',
    dueDate: '2026-04-30',
    status: 'approve',
    completed: false
  }
]);

const weekStats = reactive([
  { label: '已完成', value: 12 },
  { label: '已创建', value: 8 },
  { label: '已逾期', value: 2 },
  { label: '待处理', value: 5 }
]);

const recentTodo = computed(() => [...todoItems.value, ...doingItems.value].slice(0, 5));

const title = computed(() => props.config?.title || '工作台');
const moreText = computed(() => props.config?.moreText || '更多');
const showMore = computed(() => props.config?.showMore ?? true);
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function countOf(key: string) {
  if (key === 'todo') return todoItems.value.length;
  if (key === 'doing') return doingItems.value.length;
  if (key === 'done') return doneItems.value.length;
  if (key === 'pending') return pendingItems.value.length;
  if (key === 'approve') return approveItems.value.length;
  return 0;
}
function priorityLabel(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function navigateTo(path: string) {
  void path;
}
function handleMore() {
  /* 预留：跳转工作台列表页 */
}
function handleComplete(item: TodoItem) {
  if (!item.completed) return;
  doneItems.value.push({ ...item, status: 'done' });
  todoItems.value = todoItems.value.filter(i => i.id !== item.id);
  doingItems.value = doingItems.value.filter(i => i.id !== item.id);
  weekStats[0].value++;
  weekStats[3].value--;
}
function editItem(item: TodoItem) {
  void item;
}
</script>

<template>
  <div class="blp" :style="rootStyle">
    <div class="blp__header">
      <h4 class="blp__title">{{ title }}</h4>
      <button v-if="showMore" class="blp__more" type="button" @click="handleMore">{{ moreText }} ›</button>
    </div>
    <div class="blp__body">
      <div class="blp__grid">
        <div
          v-for="entry in entries"
          :key="entry.key"
          class="blp__card"
          role="button"
          tabindex="0"
          @click="navigateTo(entry.path)"
          @keydown.enter.prevent="navigateTo(entry.path)"
        >
          <span class="blp__icon" :style="{ background: entry.color, color: '#fff' }">{{ entry.icon }}</span>
          <div class="blp__card-info">
            <div class="blp__card-name">
              {{ entry.name }}
              <span v-if="countOf(entry.key) > 0" class="blp__badge" :style="{ background: entry.color }">
                {{ countOf(entry.key) }}
              </span>
            </div>
            <div class="blp__card-desc">{{ entry.desc }}</div>
          </div>
          <span class="blp__arrow">›</span>
        </div>
      </div>

      <div class="blp__section">
        <div class="blp__section-header">
          <span class="blp__section-title">最近待办</span>
          <button class="blp__link" type="button" @click="navigateTo('/todo')">查看更多</button>
        </div>
        <div class="blp__recent">
          <div v-for="item in recentTodo" :key="item.id" class="blp__recent-item">
            <input v-model="item.completed" class="blp__checkbox" type="checkbox" @change="handleComplete(item)" />
            <div class="blp__recent-info">
              <div class="blp__recent-title" :class="{ 'blp__recent-title--done': item.completed }">
                {{ item.title }}
              </div>
              <div class="blp__recent-meta">
                <span class="blp__tag" :class="`blp__tag--${item.priority}`">{{ priorityLabel(item.priority) }}</span>
                <span class="blp__recent-project">{{ item.project }}</span>
                <span
                  class="blp__recent-date"
                  :class="{ 'blp__recent-date--overdue': isOverdue(item.dueDate) && !item.completed }"
                >
                  {{ item.dueDate }}
                </span>
              </div>
            </div>
            <button class="blp__edit" type="button" @click="editItem(item)">编辑</button>
          </div>
        </div>
      </div>

      <div class="blp__section">
        <div class="blp__section-header">
          <span class="blp__section-title">本周统计</span>
        </div>
        <div class="blp__stats">
          <div v-for="stat in weekStats" :key="stat.label" class="blp__stat">
            <div class="blp__stat-value" :class="{ 'blp__stat-value--danger': stat.label === '已逾期' }">
              {{ stat.value }}
            </div>
            <div class="blp__stat-label">{{ stat.label }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.blp {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.blp__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
}
.blp__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}
.blp__more {
  border: none;
  background: none;
  color: #409eff;
  font-size: 13px;
  cursor: pointer;
}
.blp__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  overflow-y: auto;
}
.blp__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}
.blp__card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: #f5f7fa;
  border: 1px solid transparent;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s;
}
.blp__card:hover {
  background: #ecf5ff;
  border-color: #409eff;
}
.blp__icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  flex-shrink: 0;
}
.blp__card-info {
  flex: 1;
  min-width: 0;
}
.blp__card-name {
  font-weight: 600;
  font-size: 14px;
  color: #333;
  margin-bottom: 2px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.blp__badge {
  padding: 0 6px;
  border-radius: 8px;
  font-size: 10px;
  color: #fff;
  line-height: 16px;
}
.blp__card-desc {
  font-size: 12px;
  color: #909399;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.blp__arrow {
  color: #c0c4cc;
  font-size: 16px;
}
.blp__section {
  margin-bottom: 20px;
}
.blp__section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.blp__section-title {
  font-weight: 600;
  font-size: 14px;
  color: #333;
}
.blp__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.blp__recent {
  background: #fafafa;
  border-radius: 8px;
  overflow: hidden;
}
.blp__recent-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #eee;
  transition: background 0.2s;
}
.blp__recent-item:last-child {
  border-bottom: none;
}
.blp__recent-item:hover {
  background: #f5f7fa;
}
.blp__checkbox {
  width: 16px;
  height: 16px;
  accent-color: #409eff;
  flex-shrink: 0;
  cursor: pointer;
}
.blp__recent-info {
  flex: 1;
  min-width: 0;
}
.blp__recent-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.blp__recent-title--done {
  text-decoration: line-through;
  color: #999;
}
.blp__recent-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.blp__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
}
.blp__tag--high {
  background: #f56c6c;
}
.blp__tag--medium {
  background: #e6a23c;
}
.blp__tag--low {
  background: #909399;
}
.blp__recent-project {
  color: #909399;
}
.blp__recent-date {
  color: #909399;
}
.blp__recent-date--overdue {
  color: #f56c6c;
}
.blp__edit {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}
.blp__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.blp__stat {
  background: #f5f7fa;
  border-radius: 8px;
  padding: 16px;
  text-align: center;
}
.blp__stat-value {
  font-size: 26px;
  font-weight: 600;
  color: #409eff;
  margin-bottom: 4px;
}
.blp__stat-value--danger {
  color: #f56c6c;
}
.blp__stat-label {
  font-size: 12px;
  color: #909399;
}
</style>
