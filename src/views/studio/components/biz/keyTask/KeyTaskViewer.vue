<!--
  20261006-chenweihua
  KeyTaskViewer — 重要任务
  筛选（全部/高优/逾期 + 项目）+ 任务列表（勾选/编辑/删除）+ 新建/编辑弹窗
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

interface Task {
  id: number;
  title: string;
  project: string;
  assignee: string;
  priority: 'high' | 'medium' | 'low';
  status: 'todo' | 'doing' | 'done';
  dueDate: string;
  completed: boolean;
  description: string;
}
interface KeyTaskConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: KeyTaskConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 620, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const filterOptions = [
  { label: '全部', value: 'all' },
  { label: '高优先级', value: 'high' },
  { label: '已逾期', value: 'overdue' }
];

const filterType = ref('all');
const projectFilter = ref('');
const showDialog = ref(false);
const editingId = ref<number | null>(null);
const taskForm = ref<Omit<Task, 'id' | 'completed'>>({
  title: '',
  project: 'CRM系统升级',
  assignee: '张三',
  priority: 'high',
  status: 'todo',
  dueDate: '',
  description: ''
});

const allTasks = ref<Task[]>([
  {
    id: 1,
    title: '完成用户模块API开发',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-30',
    completed: false,
    description: '实现用户注册、登录、权限管理等核心接口'
  },
  {
    id: 2,
    title: 'iOS端登录页开发',
    project: '移动端APP',
    assignee: '王五',
    priority: 'high',
    status: 'todo',
    dueDate: '2026-04-28',
    completed: false,
    description: '完成iOS端用户登录界面开发'
  },
  {
    id: 3,
    title: '服务器迁移准备',
    project: '数据中心迁移',
    assignee: '赵六',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-27',
    completed: false,
    description: '准备服务器迁移所需的各项配置'
  },
  {
    id: 4,
    title: '数据库表结构设计',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-25',
    completed: true,
    description: '设计客户、联系人、机会等核心表结构'
  },
  {
    id: 5,
    title: '性能测试调优',
    project: '数据中心迁移',
    assignee: '钱七',
    priority: 'high',
    status: 'todo',
    dueDate: '2026-04-29',
    completed: false,
    description: '进行系统性能测试并优化'
  },
  {
    id: 6,
    title: '编写单元测试',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-05',
    completed: false,
    description: '为各模块编写完整的单元测试用例'
  },
  {
    id: 7,
    title: 'Android首页开发',
    project: '移动端APP',
    assignee: '李四',
    priority: 'medium',
    status: 'done',
    dueDate: '2026-04-20',
    completed: true,
    description: '完成Android客户端首页开发'
  },
  {
    id: 8,
    title: '数据备份方案',
    project: '数据中心迁移',
    assignee: '王五',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-22',
    completed: true,
    description: '设计完整的数据备份和恢复方案'
  }
]);

const title = computed(() => props.config?.title || '重要任务');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

const filteredTasks = computed(() => {
  let result = [...allTasks.value];
  if (projectFilter.value) result = result.filter(t => t.project === projectFilter.value);
  if (filterType.value === 'high') result = result.filter(t => t.priority === 'high');
  else if (filterType.value === 'overdue') result = result.filter(t => isOverdue(t.dueDate) && t.status !== 'done');
  const order: Record<string, number> = { high: 0, medium: 1, low: 2 };
  return result.sort((a, b) => {
    const diff = order[a.priority] - order[b.priority];
    if (diff !== 0) return diff;
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (a.status !== 'done' && b.status === 'done') return -1;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });
});

function priorityLabel(p: string) {
  const map: Record<string, string> = { high: '高优', medium: '中优', low: '低优' };
  return map[p] || p;
}
function statusLabel(s: string) {
  const map: Record<string, string> = { todo: '待处理', doing: '进行中', done: '已完成' };
  return map[s] || s;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function handleComplete(task: Task) {
  if (task.completed) task.status = 'done';
  else if (task.status === 'done') task.status = 'todo';
}
function openCreate() {
  editingId.value = null;
  taskForm.value = {
    title: '',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    status: 'todo',
    dueDate: '',
    description: ''
  };
  showDialog.value = true;
}
function openEdit(task: Task) {
  editingId.value = task.id;
  taskForm.value = {
    title: task.title,
    project: task.project,
    assignee: task.assignee,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate,
    description: task.description
  };
  showDialog.value = true;
}
function deleteTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id);
}
function saveTask() {
  if (!taskForm.value.title.trim()) return;
  if (editingId.value === null) {
    allTasks.value.push({
      id: Date.now(),
      title: taskForm.value.title,
      project: taskForm.value.project,
      assignee: taskForm.value.assignee,
      priority: taskForm.value.priority,
      status: taskForm.value.status,
      dueDate: taskForm.value.dueDate,
      completed: taskForm.value.status === 'done',
      description: taskForm.value.description
    });
  } else {
    const target = allTasks.value.find(t => t.id === editingId.value);
    if (target) {
      Object.assign(target, taskForm.value);
      target.completed = target.status === 'done';
    }
  }
  showDialog.value = false;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="kt" :style="rootStyle">
    <div class="kt__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="kt__header-actions">
        <button class="kt__primary" type="button" @click="openCreate">新建任务</button>
      </div>
    </div>
    <div class="kt__body">
      <div class="kt__filter">
        <div class="kt__seg">
          <button
            v-for="f in filterOptions"
            :key="f.value"
            class="kt__seg-btn"
            :class="{ 'kt__seg-btn--active': filterType === f.value }"
            type="button"
            @click="filterType = f.value"
          >
            {{ f.label }}
          </button>
        </div>
        <select v-model="projectFilter" class="kt__select">
          <option value="">全部项目</option>
          <option value="CRM系统升级">CRM系统升级</option>
          <option value="移动端APP">移动端APP</option>
          <option value="数据中心迁移">数据中心迁移</option>
        </select>
      </div>
      <div class="kt__list">
        <div
          v-for="task in filteredTasks"
          :key="task.id"
          class="kt__item"
          :class="{
            'kt__item--overdue': isOverdue(task.dueDate) && task.status !== 'done',
            'kt__item--completed': task.status === 'done'
          }"
        >
          <span class="kt__indicator" :class="`kt__indicator--${task.priority}`" />
          <input v-model="task.completed" class="kt__checkbox" type="checkbox" @change="handleComplete(task)" />
          <div class="kt__main">
            <div class="kt__item-header">
              <span class="kt__item-title" :class="{ 'kt__item-title--done': task.completed }">{{ task.title }}</span>
              <div class="kt__tags">
                <span class="kt__tag" :class="`kt__tag--${task.priority}`">{{ priorityLabel(task.priority) }}</span>
                <span v-if="isOverdue(task.dueDate) && task.status !== 'done'" class="kt__tag kt__tag--overdue">
                  已逾期
                </span>
              </div>
            </div>
            <div class="kt__meta">
              <span class="kt__meta-item">{{ task.project }}</span>
              <span class="kt__meta-item">{{ task.assignee }}</span>
              <span
                class="kt__meta-item"
                :class="{ 'kt__meta-item--overdue': isOverdue(task.dueDate) && !task.completed }"
              >
                {{ task.dueDate }}
              </span>
              <span class="kt__status" :class="`kt__status--${task.status}`">{{ statusLabel(task.status) }}</span>
            </div>
            <div v-if="task.description" class="kt__desc">{{ task.description }}</div>
          </div>
          <div class="kt__actions">
            <button class="kt__link" type="button" @click="openEdit(task)">编辑</button>
            <button class="kt__link kt__link--danger" type="button" @click="deleteTask(task.id)">删除</button>
          </div>
        </div>
        <div v-if="filteredTasks.length === 0" class="kt__empty">暂无重要任务</div>
      </div>
    </div>

    <!-- 新建/编辑弹窗 -->
    <div v-if="showDialog" class="kt__mask" @click.self="showDialog = false">
      <div class="kt__dialog">
        <div class="kt__dialog-header">
          <span>{{ editingId === null ? '新建任务' : '编辑任务' }}</span>
          <button class="kt__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="kt__form">
          <label class="kt__field">
            <span class="kt__field-label">任务名称</span>
            <input v-model="taskForm.title" class="kt__input" type="text" placeholder="请输入任务名称" />
          </label>
          <label class="kt__field">
            <span class="kt__field-label">所属项目</span>
            <select v-model="taskForm.project" class="kt__input">
              <option value="CRM系统升级">CRM系统升级</option>
              <option value="移动端APP">移动端APP</option>
              <option value="数据中心迁移">数据中心迁移</option>
            </select>
          </label>
          <label class="kt__field">
            <span class="kt__field-label">负责人</span>
            <select v-model="taskForm.assignee" class="kt__input">
              <option value="张三">张三</option>
              <option value="李四">李四</option>
              <option value="王五">王五</option>
              <option value="赵六">赵六</option>
            </select>
          </label>
          <label class="kt__field">
            <span class="kt__field-label">优先级</span>
            <select v-model="taskForm.priority" class="kt__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="kt__field">
            <span class="kt__field-label">状态</span>
            <select v-model="taskForm.status" class="kt__input">
              <option value="todo">待处理</option>
              <option value="doing">进行中</option>
              <option value="done">已完成</option>
            </select>
          </label>
          <label class="kt__field">
            <span class="kt__field-label">截止日期</span>
            <input v-model="taskForm.dueDate" class="kt__input" type="date" />
          </label>
          <label class="kt__field">
            <span class="kt__field-label">任务描述</span>
            <textarea
              v-model="taskForm.description"
              class="kt__input kt__textarea"
              rows="3"
              placeholder="请输入任务描述"
            />
          </label>
        </div>
        <div class="kt__dialog-footer">
          <button class="kt__btn" type="button" @click="showDialog = false">取消</button>
          <button class="kt__btn kt__btn--primary" type="button" @click="saveTask">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.kt {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.kt__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.kt__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.kt__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.kt__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.kt__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.kt__filter {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.kt__seg {
  display: flex;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  overflow: hidden;
}
.kt__seg-btn {
  padding: 5px 12px;
  border: none;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.kt__seg-btn + .kt__seg-btn {
  border-left: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.kt__seg-btn--active {
  background: #409eff;
  color: #fff;
}
.kt__select {
  padding: 5px 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.kt__list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.kt__item {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  overflow: hidden;
  transition: box-shadow 0.2s;
  margin-left: 4px;
}
.kt__item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.kt__item--overdue {
  border-color: #f56c6c;
  background: #fff5f5;
}
.kt__item--completed {
  background: var(--fill-2, rgb(247, 248, 250));
}
.kt__indicator {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
}
.kt__indicator--high {
  background: #f56c6c;
}
.kt__indicator--medium {
  background: #e6a23c;
}
.kt__indicator--low {
  background: #909399;
}
.kt__checkbox {
  width: 16px;
  height: 16px;
  accent-color: #409eff;
  flex-shrink: 0;
  margin-top: 2px;
  cursor: pointer;
}
.kt__main {
  flex: 1;
  min-width: 0;
}
.kt__item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.kt__item-title {
  font-weight: 500;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.kt__item-title--done {
  text-decoration: line-through;
  color: #999;
}
.kt__tags {
  display: flex;
  gap: 4px;
}
.kt__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
}
.kt__tag--high {
  background: #f56c6c;
}
.kt__tag--medium {
  background: #e6a23c;
}
.kt__tag--low {
  background: #909399;
}
.kt__tag--overdue {
  background: #f5222d;
}
.kt__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.kt__meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}
.kt__meta-item--overdue {
  color: #f56c6c;
}
.kt__status {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  background: var(--fill-3, rgb(240, 241, 245));
  color: var(--text-3, rgb(136, 136, 136));
}
.kt__status--doing {
  background: #ecf5ff;
  color: #409eff;
}
.kt__status--done {
  background: #f0f9eb;
  color: #67c23a;
}
.kt__desc {
  font-size: 12px;
  color: #666;
  line-height: 1.4;
  margin-top: 4px;
}
.kt__actions {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
}
.kt__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}
.kt__link--danger {
  color: #f56c6c;
}
.kt__empty {
  padding: 48px;
  text-align: center;
  color: #999;
}
.kt__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.kt__dialog {
  width: 480px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.kt__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.kt__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.kt__form {
  padding: 16px;
  overflow-y: auto;
}
.kt__field {
  display: block;
  margin-bottom: 14px;
}
.kt__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.kt__input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  box-sizing: border-box;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-family: inherit;
}
.kt__input:focus {
  border-color: #409eff;
}
.kt__textarea {
  resize: none;
}
.kt__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.kt__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.kt__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
