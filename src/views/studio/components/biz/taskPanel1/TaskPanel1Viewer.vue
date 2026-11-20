<!--
  20261006-chenweihua
  TaskPanel1Viewer — 任务列表
  搜索 + 项目/优先级筛选 + 显示已完成 + 勾选完成 + 新建/编辑弹窗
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
  dueDate: string;
  status: 'todo' | 'doing' | 'done';
  completed: boolean;
  description: string;
}
interface TaskForm {
  title: string;
  project: string;
  assignee: string;
  priority: Task['priority'];
  dueDate: string;
  description: string;
}
interface TaskPanel1Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: TaskPanel1Config;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const searchKeyword = ref('');
const projectFilter = ref('');
const priorityFilter = ref('');
const showDone = ref(true);
const showDialog = ref(false);
const editingId = ref<number | null>(null);
const taskForm = ref<TaskForm>({
  title: '',
  project: 'CRM系统升级',
  assignee: '张三',
  priority: 'medium',
  dueDate: '',
  description: ''
});

const allTasks = ref<Task[]>([
  {
    id: 1,
    title: '实现用户登录注册功能',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    dueDate: '2026-04-30',
    status: 'doing',
    completed: false,
    description: '包含手机号登录、验证码登录等功能'
  },
  {
    id: 2,
    title: '数据库表结构设计',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'high',
    dueDate: '2026-04-25',
    status: 'done',
    completed: true,
    description: '设计用户表、角色表、权限表等'
  },
  {
    id: 3,
    title: 'iOS端首页UI开发',
    project: '移动端APP',
    assignee: '王五',
    priority: 'medium',
    dueDate: '2026-05-02',
    status: 'todo',
    completed: false,
    description: '完成iOS端首页界面开发'
  },
  {
    id: 4,
    title: '服务器迁移脚本编写',
    project: '数据中心迁移',
    assignee: '赵六',
    priority: 'high',
    dueDate: '2026-04-28',
    status: 'doing',
    completed: false,
    description: '编写数据迁移和回滚脚本'
  },
  {
    id: 5,
    title: 'API接口文档编写',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'low',
    dueDate: '2026-05-10',
    status: 'todo',
    completed: false,
    description: '使用Swagger编写接口文档'
  },
  {
    id: 6,
    title: 'Android端用户中心开发',
    project: '移动端APP',
    assignee: '李四',
    priority: 'medium',
    dueDate: '2026-05-05',
    status: 'done',
    completed: true,
    description: '完成用户中心各页面开发'
  },
  {
    id: 7,
    title: '备份方案设计',
    project: '数据中心迁移',
    assignee: '王五',
    priority: 'medium',
    dueDate: '2026-04-26',
    status: 'done',
    completed: true,
    description: '设计完整的数据备份和恢复方案'
  },
  {
    id: 8,
    title: '性能测试报告',
    project: 'CRM系统升级',
    assignee: '赵六',
    priority: 'low',
    dueDate: '2026-05-15',
    status: 'todo',
    completed: false,
    description: '编写系统性能测试报告'
  }
]);

const title = computed(() => props.config?.title || '任务列表');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

const filteredTasks = computed(() => {
  let result = [...allTasks.value];
  if (!showDone.value) result = result.filter(t => t.status !== 'done');
  if (searchKeyword.value)
    result = result.filter(t => t.title.includes(searchKeyword.value) || t.project.includes(searchKeyword.value));
  if (projectFilter.value) result = result.filter(t => t.project === projectFilter.value);
  if (priorityFilter.value) result = result.filter(t => t.priority === priorityFilter.value);
  return result;
});

function priorityLabel(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function toggleComplete(task: Task) {
  task.status = task.completed ? 'done' : 'todo';
}
function openCreate() {
  editingId.value = null;
  taskForm.value = {
    title: '',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'medium',
    dueDate: '',
    description: ''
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
    dueDate: task.dueDate,
    description: task.description
  };
  showDialog.value = true;
}
function removeTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id);
}
function saveTask() {
  if (!taskForm.value.title.trim()) return;
  if (editingId.value === null) {
    allTasks.value.push({ id: Date.now(), ...taskForm.value, status: 'todo', completed: false });
  } else {
    const target = allTasks.value.find(t => t.id === editingId.value);
    if (target) Object.assign(target, taskForm.value);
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
  <div class="tp1" :style="rootStyle">
    <div class="tp1__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="tp1__header-actions">
        <input v-model="searchKeyword" class="tp1__search" type="text" placeholder="搜索任务" />
        <button class="tp1__primary" type="button" @click="openCreate">新建任务</button>
      </div>
    </div>
    <div class="tp1__body">
      <div class="tp1__filter">
        <select v-model="projectFilter" class="tp1__select">
          <option value="">全部项目</option>
          <option value="CRM系统升级">CRM系统升级</option>
          <option value="移动端APP">移动端APP</option>
          <option value="数据中心迁移">数据中心迁移</option>
        </select>
        <select v-model="priorityFilter" class="tp1__select">
          <option value="">全部优先级</option>
          <option value="high">高</option>
          <option value="medium">中</option>
          <option value="low">低</option>
        </select>
        <label class="tp1__check">
          <input v-model="showDone" class="tp1__checkbox" type="checkbox" />
          显示已完成
        </label>
      </div>
      <div class="tp1__list">
        <div
          v-for="task in filteredTasks"
          :key="task.id"
          class="tp1__item"
          :class="{ 'tp1__item--done': task.status === 'done' }"
        >
          <input v-model="task.completed" class="tp1__checkbox" type="checkbox" @change="toggleComplete(task)" />
          <div class="tp1__content">
            <div class="tp1__item-header">
              <span class="tp1__name" :class="{ 'tp1__name--done': task.completed }">{{ task.title }}</span>
              <span class="tp1__tag" :class="`tp1__tag--${task.priority}`">{{ priorityLabel(task.priority) }}</span>
            </div>
            <div class="tp1__meta">
              <span>{{ task.project }}</span>
              <span>{{ task.assignee }}</span>
              <span class="tp1__date" :class="{ 'tp1__date--overdue': isOverdue(task.dueDate) && !task.completed }">
                {{ task.dueDate }}
              </span>
            </div>
          </div>
          <div class="tp1__actions">
            <button class="tp1__link" type="button" @click="editTask(task)">编辑</button>
            <button class="tp1__link tp1__link--danger" type="button" @click="removeTask(task.id)">删除</button>
          </div>
        </div>
        <div v-if="filteredTasks.length === 0" class="tp1__empty">暂无任务</div>
      </div>
    </div>

    <div v-if="showDialog" class="tp1__mask" @click.self="showDialog = false">
      <div class="tp1__dialog">
        <div class="tp1__dialog-header">
          <span>{{ editingId === null ? '新建任务' : '编辑任务' }}</span>
          <button class="tp1__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="tp1__form">
          <label class="tp1__field">
            <span class="tp1__field-label">任务名称</span>
            <input v-model="taskForm.title" class="tp1__input" type="text" placeholder="请输入任务名称" />
          </label>
          <label class="tp1__field">
            <span class="tp1__field-label">所属项目</span>
            <select v-model="taskForm.project" class="tp1__input">
              <option value="CRM系统升级">CRM系统升级</option>
              <option value="移动端APP">移动端APP</option>
              <option value="数据中心迁移">数据中心迁移</option>
            </select>
          </label>
          <label class="tp1__field">
            <span class="tp1__field-label">负责人</span>
            <select v-model="taskForm.assignee" class="tp1__input">
              <option value="张三">张三</option>
              <option value="李四">李四</option>
              <option value="王五">王五</option>
              <option value="赵六">赵六</option>
            </select>
          </label>
          <label class="tp1__field">
            <span class="tp1__field-label">优先级</span>
            <select v-model="taskForm.priority" class="tp1__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="tp1__field">
            <span class="tp1__field-label">截止日期</span>
            <input v-model="taskForm.dueDate" class="tp1__input" type="date" />
          </label>
          <label class="tp1__field">
            <span class="tp1__field-label">任务描述</span>
            <textarea v-model="taskForm.description" class="tp1__input tp1__textarea" rows="3" />
          </label>
        </div>
        <div class="tp1__dialog-footer">
          <button class="tp1__btn" type="button" @click="showDialog = false">取消</button>
          <button class="tp1__btn tp1__btn--primary" type="button" @click="saveTask">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tp1 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.tp1__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.tp1__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tp1__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.tp1__search {
  width: 160px;
  padding: 5px 10px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  outline: none;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.tp1__search:focus {
  border-color: #409eff;
}
.tp1__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.tp1__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.tp1__filter {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 6px;
  flex-wrap: wrap;
}
.tp1__select {
  padding: 5px 8px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.tp1__check {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp1__checkbox {
  width: 16px;
  height: 16px;
  accent-color: #409eff;
  cursor: pointer;
}
.tp1__list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tp1__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  transition: box-shadow 0.2s;
}
.tp1__item:hover {
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}
.tp1__item--done {
  background: var(--fill-2, rgb(247, 248, 250));
}
.tp1__item--done .tp1__name {
  text-decoration: line-through;
  color: #999;
}
.tp1__content {
  flex: 1;
  min-width: 0;
}
.tp1__item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.tp1__name {
  font-weight: 500;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.tp1__name--done {
  text-decoration: line-through;
  color: #999;
}
.tp1__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
}
.tp1__tag--high {
  background: #f56c6c;
}
.tp1__tag--medium {
  background: #e6a23c;
}
.tp1__tag--low {
  background: #909399;
}
.tp1__meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.tp1__date--overdue {
  color: #f56c6c;
}
.tp1__actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.tp1__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}
.tp1__link--danger {
  color: #f56c6c;
}
.tp1__empty {
  padding: 48px;
  text-align: center;
  color: #999;
}
.tp1__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.tp1__dialog {
  width: 460px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.tp1__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.tp1__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.tp1__form {
  padding: 16px;
  overflow-y: auto;
}
.tp1__field {
  display: block;
  margin-bottom: 14px;
}
.tp1__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.tp1__input {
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
.tp1__input:focus {
  border-color: #409eff;
}
.tp1__textarea {
  resize: none;
}
.tp1__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.tp1__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp1__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
