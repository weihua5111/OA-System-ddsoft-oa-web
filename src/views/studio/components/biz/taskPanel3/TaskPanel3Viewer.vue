<!--
  20261006-chenweihua
  TaskPanel3Viewer — 紧凑任务列表
  状态标签 + 优先级 + 逾期红字 + 编辑（无筛选）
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
  assigneeColor: string;
}
interface TaskForm {
  title: string;
  project: string;
  assignee: string;
  priority: Task['priority'];
  status: Task['status'];
  dueDate: string;
}
interface TaskPanel3Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: TaskPanel3Config;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const assigneeColors: Record<string, string> = {
  张三: '#409EFF',
  李四: '#67C23A',
  王五: '#E6A23C',
  赵六: '#909399',
  钱七: '#F56C6C',
  孙八: '#9c27b0'
};
const colorOf = (name: string) => assigneeColors[name] || '#409EFF';

const allTasks = ref<Task[]>([
  {
    id: 1,
    title: '完成用户模块API开发',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-30',
    assigneeColor: '#409EFF'
  },
  {
    id: 2,
    title: '编写单元测试用例',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-05',
    assigneeColor: '#67C23A'
  },
  {
    id: 3,
    title: '设计数据库表结构',
    project: 'CRM系统升级',
    assignee: '王五',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-25',
    assigneeColor: '#E6A23C'
  },
  {
    id: 4,
    title: '完成iOS端登录页面',
    project: '移动端APP',
    assignee: '张三',
    priority: 'medium',
    status: 'doing',
    dueDate: '2026-05-01',
    assigneeColor: '#409EFF'
  },
  {
    id: 5,
    title: '服务器迁移准备',
    project: '数据中心迁移',
    assignee: '赵六',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-28',
    assigneeColor: '#909399'
  },
  {
    id: 6,
    title: '编写接口文档',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'low',
    status: 'todo',
    dueDate: '2026-05-10',
    assigneeColor: '#67C23A'
  },
  {
    id: 7,
    title: '性能测试调优',
    project: '数据中心迁移',
    assignee: '孙八',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-08',
    assigneeColor: '#9c27b0'
  },
  {
    id: 8,
    title: 'Android端首页开发',
    project: '移动端APP',
    assignee: '王五',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-20',
    assigneeColor: '#E6A23C'
  }
]);

const showDialog = ref(false);
const editingId = ref<number | null>(null);
const taskForm = ref<TaskForm>({
  title: '',
  project: 'CRM系统升级',
  assignee: '张三',
  priority: 'medium',
  status: 'todo',
  dueDate: ''
});

const title = computed(() => props.config?.title || '任务列表');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function priorityText(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function statusText(s: string) {
  const map: Record<string, string> = { todo: '待办', doing: '进行中', done: '已完成' };
  return map[s] || s;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function openCreate() {
  editingId.value = null;
  taskForm.value = {
    title: '',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'medium',
    status: 'todo',
    dueDate: ''
  };
  showDialog.value = true;
}
function editTask(task: Task) {
  editingId.value = task.id;
  taskForm.value = {
    title: task.title,
    project: task.project,
    assignee: task.assignee,
    priority: task.priority,
    status: task.status,
    dueDate: task.dueDate
  };
  showDialog.value = true;
}
function removeTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id);
}
function saveTask() {
  if (!taskForm.value.title.trim()) return;
  if (editingId.value === null) {
    allTasks.value.push({ id: Date.now(), ...taskForm.value, assigneeColor: colorOf(taskForm.value.assignee) });
  } else {
    const target = allTasks.value.find(t => t.id === editingId.value);
    if (target) Object.assign(target, taskForm.value, { assigneeColor: colorOf(taskForm.value.assignee) });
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
  <div class="tp3" :style="rootStyle">
    <div class="tp3__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="tp3__header-actions">
        <button class="tp3__primary" type="button" @click="openCreate">新建任务</button>
      </div>
    </div>
    <div class="tp3__list">
      <div v-for="task in allTasks" :key="task.id" class="tp3__item">
        <div class="tp3__item-main">
          <span class="tp3__tag" :class="`tp3__tag--${task.priority}`">{{ priorityText(task.priority) }}</span>
          <span class="tp3__title-text" :class="{ 'tp3__title-text--done': task.status === 'done' }">
            {{ task.title }}
          </span>
          <span class="tp3__status" :class="`tp3__status--${task.status}`">{{ statusText(task.status) }}</span>
        </div>
        <div class="tp3__item-meta">
          <span class="tp3__project">{{ task.project }}</span>
          <span class="tp3__avatar" :style="{ background: task.assigneeColor }">{{ task.assignee[0] }}</span>
          <span class="tp3__due" :class="{ 'tp3__due--overdue': isOverdue(task.dueDate) && task.status !== 'done' }">
            {{ task.dueDate }}
          </span>
          <button class="tp3__link" type="button" @click="editTask(task)">编辑</button>
          <button class="tp3__link tp3__link--danger" type="button" @click="removeTask(task.id)">删除</button>
        </div>
      </div>
      <div v-if="allTasks.length === 0" class="tp3__empty">暂无任务</div>
    </div>

    <div v-if="showDialog" class="tp3__mask" @click.self="showDialog = false">
      <div class="tp3__dialog">
        <div class="tp3__dialog-header">
          <span>{{ editingId === null ? '新建任务' : '编辑任务' }}</span>
          <button class="tp3__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="tp3__form">
          <label class="tp3__field">
            <span class="tp3__field-label">任务名称</span>
            <input v-model="taskForm.title" class="tp3__input" type="text" placeholder="请输入任务名称" />
          </label>
          <label class="tp3__field">
            <span class="tp3__field-label">所属项目</span>
            <select v-model="taskForm.project" class="tp3__input">
              <option value="CRM系统升级">CRM系统升级</option>
              <option value="移动端APP">移动端APP</option>
              <option value="数据中心迁移">数据中心迁移</option>
            </select>
          </label>
          <label class="tp3__field">
            <span class="tp3__field-label">负责人</span>
            <select v-model="taskForm.assignee" class="tp3__input">
              <option value="张三">张三</option>
              <option value="李四">李四</option>
              <option value="王五">王五</option>
              <option value="赵六">赵六</option>
            </select>
          </label>
          <label class="tp3__field">
            <span class="tp3__field-label">优先级</span>
            <select v-model="taskForm.priority" class="tp3__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="tp3__field">
            <span class="tp3__field-label">状态</span>
            <select v-model="taskForm.status" class="tp3__input">
              <option value="todo">待办</option>
              <option value="doing">进行中</option>
              <option value="done">已完成</option>
            </select>
          </label>
          <label class="tp3__field">
            <span class="tp3__field-label">截止日期</span>
            <input v-model="taskForm.dueDate" class="tp3__input" type="date" />
          </label>
        </div>
        <div class="tp3__dialog-footer">
          <button class="tp3__btn" type="button" @click="showDialog = false">取消</button>
          <button class="tp3__btn tp3__btn--primary" type="button" @click="saveTask">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tp3 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.tp3__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.tp3__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tp3__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.tp3__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.tp3__list {
  flex: 1;
  padding: 8px 16px;
  overflow-y: auto;
}
.tp3__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-wrap: wrap;
}
.tp3__item-main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tp3__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
  flex-shrink: 0;
}
.tp3__tag--high {
  background: #f56c6c;
}
.tp3__tag--medium {
  background: #e6a23c;
}
.tp3__tag--low {
  background: #909399;
}
.tp3__title-text {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 260px;
}
.tp3__title-text--done {
  text-decoration: line-through;
  color: #999;
}
.tp3__status {
  font-size: 11px;
  padding: 1px 8px;
  border-radius: 8px;
  flex-shrink: 0;
}
.tp3__status--todo {
  background: #fdf6ec;
  color: #e6a23c;
}
.tp3__status--doing {
  background: #ecf5ff;
  color: #409eff;
}
.tp3__status--done {
  background: #f0f9eb;
  color: #67c23a;
}
.tp3__item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.tp3__project {
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  padding: 1px 6px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 3px;
}
.tp3__avatar {
  display: inline-flex;
  width: 20px;
  height: 20px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  font-size: 10px;
}
.tp3__due {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.tp3__due--overdue {
  color: #f56c6c;
}
.tp3__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.tp3__link--danger {
  color: #f56c6c;
}
.tp3__empty {
  padding: 40px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.tp3__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.tp3__dialog {
  width: 440px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.tp3__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.tp3__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.tp3__form {
  padding: 16px;
  overflow-y: auto;
}
.tp3__field {
  display: block;
  margin-bottom: 14px;
}
.tp3__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.tp3__input {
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
.tp3__input:focus {
  border-color: #409eff;
}
.tp3__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.tp3__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp3__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
