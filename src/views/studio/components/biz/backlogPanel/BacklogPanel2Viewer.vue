<!--
  20261006-chenweihua
  BacklogPanel2Viewer — 待办面板
  待办/已完成/待阅 三 Tab + 勾选完成 + 标为已阅 + 编辑弹窗
-->
<script setup lang="ts">
import { computed, ref } from 'vue';

interface TodoItem {
  id: number;
  title: string;
  project: string;
  priority: 'high' | 'medium' | 'low';
  dueDate: string;
  completed: boolean;
}
interface DoneItem {
  id: number;
  title: string;
  project: string;
  dueDate: string;
  completedDate: string;
  completed: boolean;
}
interface PendingItem {
  id: number;
  title: string;
  sender: string;
  date: string;
}
interface BacklogPanel2Config {
  title?: string;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: BacklogPanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 560, height: 440 }
);

const tabs = [
  { key: 'todo', label: '待办' },
  { key: 'done', label: '已完成' },
  { key: 'pending', label: '待阅' }
];

const activeTab = ref('todo');
const showEdit = ref(false);
const editingId = ref<number | null>(null);
const editForm = ref<Omit<TodoItem, 'id'>>({
  title: '',
  project: '',
  priority: 'medium',
  dueDate: '',
  completed: false
});

const todoItems = ref<TodoItem[]>([
  {
    id: 1,
    title: '完成用户模块API开发',
    project: 'CRM系统',
    priority: 'high',
    dueDate: '2026-04-30',
    completed: false
  },
  {
    id: 2,
    title: '修复登录页面样式问题',
    project: 'CRM系统',
    priority: 'medium',
    dueDate: '2026-05-05',
    completed: false
  },
  { id: 3, title: 'iOS版本兼容性测试', project: '移动APP', priority: 'high', dueDate: '2026-05-02', completed: false }
]);
const doneItems = ref<DoneItem[]>([
  {
    id: 4,
    title: '数据库优化',
    project: 'CRM系统',
    dueDate: '2026-04-25',
    completedDate: '2026-04-25',
    completed: true
  },
  {
    id: 5,
    title: '权限模块设计',
    project: '后台管理',
    dueDate: '2026-04-20',
    completedDate: '2026-04-22',
    completed: true
  }
]);
const pendingItems = ref<PendingItem[]>([
  { id: 6, title: '周报审批通知', sender: '管理员', date: '2026-04-27' },
  { id: 7, title: '系统升级公告', sender: '技术部', date: '2026-04-26' }
]);

const title = computed(() => props.config?.title || '待办面板');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function countOf(key: string) {
  if (key === 'todo') return todoItems.value.length;
  if (key === 'done') return doneItems.value.length;
  if (key === 'pending') return pendingItems.value.length;
  return 0;
}
function priorityLabel(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function handleComplete(item: TodoItem) {
  if (!item.completed) return;
  const completedDate = new Date().toISOString().split('T')[0];
  doneItems.value.unshift({
    id: item.id,
    title: item.title,
    project: item.project,
    dueDate: item.dueDate,
    completedDate,
    completed: true
  });
  todoItems.value = todoItems.value.filter(i => i.id !== item.id);
}
function openEdit(item: TodoItem) {
  editingId.value = item.id;
  editForm.value = {
    title: item.title,
    project: item.project,
    priority: item.priority,
    dueDate: item.dueDate,
    completed: item.completed
  };
  showEdit.value = true;
}
function saveEdit() {
  if (!editForm.value.title.trim()) return;
  const target = todoItems.value.find(i => i.id === editingId.value);
  if (target) {
    target.title = editForm.value.title;
    target.project = editForm.value.project;
    target.priority = editForm.value.priority;
    target.dueDate = editForm.value.dueDate;
  }
  showEdit.value = false;
}
function markAsRead(item: PendingItem) {
  pendingItems.value = pendingItems.value.filter(i => i.id !== item.id);
}
</script>

<template>
  <div class="blp2" :style="rootStyle">
    <div class="blp2__header">
      <h4 class="blp2__title">{{ title }}</h4>
      <div class="blp2__tabs">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          class="blp2__tab"
          :class="{ 'blp2__tab--active': activeTab === tab.key }"
          type="button"
          @click="activeTab = tab.key"
        >
          {{ tab.label }}
          <span v-if="countOf(tab.key) > 0" class="blp2__tab-count">{{ countOf(tab.key) }}</span>
        </button>
      </div>
    </div>
    <div class="blp2__body">
      <!-- 待办 -->
      <div v-if="activeTab === 'todo'" class="blp2__list">
        <div v-for="item in todoItems" :key="item.id" class="blp2__row">
          <input v-model="item.completed" class="blp2__checkbox" type="checkbox" @change="handleComplete(item)" />
          <div class="blp2__row-info">
            <div class="blp2__row-title" :class="{ 'blp2__row-title--done': item.completed }">{{ item.title }}</div>
            <div class="blp2__row-meta">
              <span class="blp2__tag" :class="`blp2__tag--${item.priority}`">{{ priorityLabel(item.priority) }}</span>
              <span class="blp2__row-project">{{ item.project }}</span>
              <span class="blp2__row-date" :class="{ 'blp2__row-date--overdue': isOverdue(item.dueDate) }">
                {{ item.dueDate }}
              </span>
            </div>
          </div>
          <button class="blp2__edit" type="button" @click="openEdit(item)">编辑</button>
        </div>
        <div v-if="todoItems.length === 0" class="blp2__empty">暂无待办事项</div>
      </div>

      <!-- 已完成 -->
      <div v-if="activeTab === 'done'" class="blp2__list">
        <div v-for="item in doneItems" :key="item.id" class="blp2__row">
          <span class="blp2__done-icon">✓</span>
          <div class="blp2__row-info">
            <div class="blp2__row-title blp2__row-title--done">{{ item.title }}</div>
            <div class="blp2__row-meta">
              <span class="blp2__row-project">{{ item.project }}</span>
              <span class="blp2__row-date">完成于 {{ item.completedDate }}</span>
            </div>
          </div>
        </div>
        <div v-if="doneItems.length === 0" class="blp2__empty">暂无已办事项</div>
      </div>

      <!-- 待阅 -->
      <div v-if="activeTab === 'pending'" class="blp2__list">
        <div v-for="item in pendingItems" :key="item.id" class="blp2__row">
          <span class="blp2__msg-icon">阅</span>
          <div class="blp2__row-info">
            <div class="blp2__row-title">{{ item.title }}</div>
            <div class="blp2__row-meta">
              <span class="blp2__row-project">{{ item.sender }}</span>
              <span class="blp2__row-date">{{ item.date }}</span>
            </div>
          </div>
          <button class="blp2__read" type="button" @click="markAsRead(item)">标为已阅</button>
        </div>
        <div v-if="pendingItems.length === 0" class="blp2__empty">暂无待阅消息</div>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <div v-if="showEdit" class="blp2__mask" @click.self="showEdit = false">
      <div class="blp2__dialog">
        <div class="blp2__dialog-header">
          <span>编辑任务</span>
          <button class="blp2__close" type="button" @click="showEdit = false">×</button>
        </div>
        <div class="blp2__form">
          <label class="blp2__field">
            <span class="blp2__field-label">任务名称</span>
            <input v-model="editForm.title" class="blp2__input" type="text" />
          </label>
          <label class="blp2__field">
            <span class="blp2__field-label">所属项目</span>
            <select v-model="editForm.project" class="blp2__input">
              <option value="CRM系统">CRM系统</option>
              <option value="移动APP">移动APP</option>
              <option value="后台管理">后台管理</option>
            </select>
          </label>
          <label class="blp2__field">
            <span class="blp2__field-label">优先级</span>
            <select v-model="editForm.priority" class="blp2__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="blp2__field">
            <span class="blp2__field-label">截止日期</span>
            <input v-model="editForm.dueDate" class="blp2__input" type="date" />
          </label>
        </div>
        <div class="blp2__dialog-footer">
          <button class="blp2__btn" type="button" @click="showEdit = false">取消</button>
          <button class="blp2__btn blp2__btn--primary" type="button" @click="saveEdit">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.blp2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.blp2__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
  flex-wrap: wrap;
}
.blp2__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.blp2__tabs {
  display: flex;
  gap: 4px;
}
.blp2__tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.blp2__tab--active {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.blp2__tab-count {
  padding: 0 5px;
  border-radius: 8px;
  background: #f56c6c;
  color: #fff;
  font-size: 10px;
  line-height: 14px;
}
.blp2__tab--active .blp2__tab-count {
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #409eff;
}
.blp2__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  overflow-y: auto;
}
.blp2__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  transition: background 0.2s;
}
.blp2__row:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.blp2__checkbox {
  width: 16px;
  height: 16px;
  accent-color: #409eff;
  flex-shrink: 0;
  cursor: pointer;
}
.blp2__done-icon {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #67c23a;
  color: #fff;
  font-size: 12px;
  flex-shrink: 0;
}
.blp2__msg-icon {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: #ecf5ff;
  color: #409eff;
  font-size: 13px;
  flex-shrink: 0;
}
.blp2__row-info {
  flex: 1;
  min-width: 0;
}
.blp2__row-title {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.blp2__row-title--done {
  text-decoration: line-through;
  color: #999;
}
.blp2__row-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.blp2__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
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
.blp2__row-date--overdue {
  color: #f56c6c;
}
.blp2__edit {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}
.blp2__read {
  padding: 4px 10px;
  border: 1px solid #409eff;
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  flex-shrink: 0;
}
.blp2__read:hover {
  background: #ecf5ff;
}
.blp2__empty {
  padding: 48px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.blp2__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.blp2__dialog {
  width: 440px;
  max-width: calc(100vw - 32px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
}
.blp2__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.blp2__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.blp2__form {
  padding: 16px;
}
.blp2__field {
  display: block;
  margin-bottom: 14px;
}
.blp2__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.blp2__input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  box-sizing: border-box;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.blp2__input:focus {
  border-color: #409eff;
}
.blp2__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.blp2__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.blp2__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
