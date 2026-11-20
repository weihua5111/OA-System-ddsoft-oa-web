<!--
  20261006-chenweihua
  TaskPanelViewer — 任务管理
  四 Tab（全部/待处理/进行中/已完成）+ 表格 + 分页 + 新建/编辑弹窗
-->
<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Ref } from 'vue';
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
  description: string;
  assigneeColor: string;
}
interface TaskDetail {
  title: string;
  project: string;
  assignee: string;
  priority: Task['priority'];
  dueDate: string;
  description: string;
}
interface TaskPanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: TaskPanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 680, height: 520 }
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

const allTasks: Ref<Task[]> = ref([
  {
    id: 1,
    title: '完成用户模块API开发',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-30',
    description: '实现用户注册、登录、权限管理等接口',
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
    description: '为用户模块编写完整的单元测试',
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
    description: '设计客户、联系人、机会等表结构',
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
    description: '实现iOS端的用户登录界面',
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
    description: '准备服务器迁移所需的环境和配置',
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
    description: '使用Swagger编写API接口文档',
    assigneeColor: '#67C23A'
  },
  {
    id: 7,
    title: '性能测试调优',
    project: '数据中心迁移',
    assignee: '钱七',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-08',
    description: '进行性能测试并优化系统性能',
    assigneeColor: '#F56C6C'
  },
  {
    id: 8,
    title: 'Android端首页开发',
    project: '移动端APP',
    assignee: '王五',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-20',
    description: '完成Android客户端首页开发',
    assigneeColor: '#E6A23C'
  },
  {
    id: 9,
    title: '数据备份方案设计',
    project: '数据中心迁移',
    assignee: '孙八',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-22',
    description: '设计完整的数据备份和恢复方案',
    assigneeColor: '#9c27b0'
  },
  {
    id: 10,
    title: 'UI设计评审',
    project: '移动端APP',
    assignee: '赵六',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-03',
    description: '对UI设计方案进行评审',
    assigneeColor: '#909399'
  }
]);

const tabs = [
  { key: 'all', label: '全部', type: '' },
  { key: 'todo', label: '待处理', type: 'warning' },
  { key: 'doing', label: '进行中', type: 'primary' },
  { key: 'done', label: '已完成', type: 'success' }
] as const;

const activeTab = ref<(typeof tabs)[number]['key']>('all');
const currentPage = ref(1);
const pageSize = 5;
const showDialog = ref(false);
const editingId = ref<number | null>(null);
const taskForm = ref<TaskDetail>({
  title: '',
  project: '',
  assignee: '',
  priority: 'medium',
  dueDate: '',
  description: ''
});

const title = computed(() => props.config?.title || '任务管理');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function countOf(key: string) {
  if (key === 'all') return allTasks.value.length;
  return allTasks.value.filter(t => t.status === key).length;
}
function switchTab(key: (typeof tabs)[number]['key']) {
  activeTab.value = key;
  currentPage.value = 1;
}

const filteredTasks = computed(() => {
  if (activeTab.value === 'all') return allTasks.value;
  return allTasks.value.filter(t => t.status === activeTab.value);
});
const pageCount = computed(() => Math.max(1, Math.ceil(filteredTasks.value.length / pageSize)));
const displayTasks = computed(() => {
  const start = (currentPage.value - 1) * pageSize;
  return filteredTasks.value.slice(start, start + pageSize);
});

function priorityText(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function moveTask(_task: Task) {
  /* 预留：移动任务状态 */
}
function openCreate() {
  editingId.value = null;
  taskForm.value = { title: '', project: '', assignee: '', priority: 'medium', dueDate: '', description: '' };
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
function deleteTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id);
}
function saveTask() {
  if (!taskForm.value.title.trim()) return;
  if (editingId.value === null) {
    allTasks.value.push({
      id: Date.now(),
      ...taskForm.value,
      status: 'todo',
      assigneeColor: colorOf(taskForm.value.assignee)
    });
  } else {
    const target = allTasks.value.find(t => t.id === editingId.value);
    if (target) {
      Object.assign(target, taskForm.value);
      target.assigneeColor = colorOf(taskForm.value.assignee);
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
  <div class="tp" :style="rootStyle">
    <div class="tp__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="tp__header-actions">
        <button class="tp__primary" type="button" @click="openCreate">新建任务</button>
      </div>
    </div>
    <div class="tp__body">
      <div class="tp__tabs">
        <button
          v-for="t in tabs"
          :key="t.key"
          class="tp__tab"
          :class="{ 'tp__tab--active': activeTab === t.key }"
          type="button"
          @click="switchTab(t.key)"
        >
          {{ t.label }}
          <span class="tp__tab-count" :class="`tp__tab-count--${t.type}`">{{ countOf(t.key) }}</span>
        </button>
      </div>
      <div class="tp__table">
        <div class="tp__tr tp__tr--head">
          <span class="tp__th tp__th--title">任务名称</span>
          <span class="tp__th">所属项目</span>
          <span class="tp__th">负责人</span>
          <span class="tp__th">优先级</span>
          <span class="tp__th">状态</span>
          <span class="tp__th">截止日期</span>
          <span class="tp__th">操作</span>
        </div>
        <div v-for="task in displayTasks" :key="task.id" class="tp__tr" @click="editTask(task)">
          <span class="tp__td tp__td--title">
            <span :class="{ tp__done: task.status === 'done' }">{{ task.title }}</span>
            <span v-if="task.priority === 'high'" class="tp__tag tp__tag--danger">高优</span>
          </span>
          <span class="tp__td">
            <span class="tp__project">{{ task.project }}</span>
          </span>
          <span class="tp__td">
            <span class="tp__avatar" :style="{ background: task.assigneeColor }">{{ task.assignee[0] }}</span>
            {{ task.assignee }}
          </span>
          <span class="tp__td">
            <span class="tp__tag" :class="`tp__tag--${task.priority}`">{{ priorityText(task.priority) }}</span>
          </span>
          <span class="tp__td">
            <select v-model="task.status" class="tp__select" @click.stop @change="moveTask(task)">
              <option value="todo">待处理</option>
              <option value="doing">进行中</option>
              <option value="done">已完成</option>
            </select>
          </span>
          <span class="tp__td" :class="{ tp__overdue: isOverdue(task.dueDate) && task.status !== 'done' }">
            {{ task.dueDate }}
          </span>
          <span class="tp__td" @click.stop>
            <button class="tp__link" type="button" @click="editTask(task)">编辑</button>
            <button class="tp__link tp__link--danger" type="button" @click="deleteTask(task.id)">删除</button>
          </span>
        </div>
        <div v-if="displayTasks.length === 0" class="tp__empty">暂无任务</div>
      </div>
      <div class="tp__pager">
        <button
          v-for="p in pageCount"
          :key="p"
          class="tp__page"
          :class="{ 'tp__page--active': currentPage === p }"
          type="button"
          @click="currentPage = p"
        >
          {{ p }}
        </button>
      </div>
    </div>

    <div v-if="showDialog" class="tp__mask" @click.self="showDialog = false">
      <div class="tp__dialog">
        <div class="tp__dialog-header">
          <span>{{ editingId === null ? '新建任务' : '编辑任务' }}</span>
          <button class="tp__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="tp__form">
          <label class="tp__field">
            <span class="tp__field-label">任务名称</span>
            <input v-model="taskForm.title" class="tp__input" type="text" placeholder="请输入任务名称" />
          </label>
          <label class="tp__field">
            <span class="tp__field-label">所属项目</span>
            <select v-model="taskForm.project" class="tp__input">
              <option value="">请选择项目</option>
              <option value="CRM系统升级">CRM系统升级</option>
              <option value="移动端APP">移动端APP</option>
              <option value="数据中心迁移">数据中心迁移</option>
            </select>
          </label>
          <label class="tp__field">
            <span class="tp__field-label">负责人</span>
            <select v-model="taskForm.assignee" class="tp__input">
              <option value="">请选择负责人</option>
              <option value="张三">张三</option>
              <option value="李四">李四</option>
              <option value="王五">王五</option>
              <option value="赵六">赵六</option>
              <option value="钱七">钱七</option>
            </select>
          </label>
          <label class="tp__field">
            <span class="tp__field-label">优先级</span>
            <select v-model="taskForm.priority" class="tp__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="tp__field">
            <span class="tp__field-label">截止日期</span>
            <input v-model="taskForm.dueDate" class="tp__input" type="date" />
          </label>
          <label class="tp__field">
            <span class="tp__field-label">任务描述</span>
            <textarea
              v-model="taskForm.description"
              class="tp__input tp__textarea"
              rows="3"
              placeholder="请输入任务描述"
            />
          </label>
        </div>
        <div class="tp__dialog-footer">
          <button class="tp__btn" type="button" @click="showDialog = false">取消</button>
          <button class="tp__btn tp__btn--primary" type="button" @click="saveTask">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tp {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.tp__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.tp__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tp__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.tp__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.tp__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.tp__tabs {
  display: flex;
  gap: 4px;
  border-bottom: 2px solid var(--line-color, rgba(0, 0, 0, 0.08));
  margin-bottom: 10px;
}
.tp__tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp__tab--active {
  color: #409eff;
  border-bottom-color: #409eff;
  font-weight: 600;
}
.tp__tab-count {
  padding: 0 6px;
  border-radius: 8px;
  background: var(--fill-3, rgb(240, 241, 245));
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 11px;
  line-height: 16px;
}
.tp__tab-count--warning {
  background: #fdf6ec;
  color: #e6a23c;
}
.tp__tab-count--primary {
  background: #ecf5ff;
  color: #409eff;
}
.tp__tab-count--success {
  background: #f0f9eb;
  color: #67c23a;
}
.tp__table {
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.tp__tr {
  display: grid;
  grid-template-columns: 2.2fr 1.3fr 1.2fr 0.8fr 1fr 1fr 1.1fr;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.tp__tr--head {
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  position: sticky;
  top: 0;
}
.tp__tr:not(.tp__tr--head) {
  cursor: pointer;
}
.tp__tr:not(.tp__tr--head):hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.tp__th {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-3, rgb(136, 136, 136));
}
.tp__th--title {
  text-align: left;
}
.tp__td {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tp__td--title {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tp__done {
  text-decoration: line-through;
  color: #999;
}
.tp__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
  flex-shrink: 0;
}
.tp__tag--high {
  background: #f56c6c;
}
.tp__tag--medium {
  background: #e6a23c;
}
.tp__tag--low {
  background: #909399;
}
.tp__tag--danger {
  background: #f56c6c;
}
.tp__project {
  padding: 1px 6px;
  border-radius: 3px;
  background: var(--fill-3, rgb(240, 241, 245));
  color: var(--text-2, rgb(102, 102, 102));
  font-size: 12px;
}
.tp__avatar {
  display: inline-flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  font-size: 11px;
  margin-right: 4px;
  vertical-align: middle;
}
.tp__select {
  padding: 2px 4px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-1, rgb(26, 26, 26));
  background: rgb(var(--container-bg-color, 255 255 255));
  outline: none;
}
.tp__overdue {
  color: #f56c6c;
}
.tp__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
  margin-right: 6px;
}
.tp__link--danger {
  color: #f56c6c;
}
.tp__empty {
  padding: 40px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.tp__pager {
  display: flex;
  gap: 4px;
  justify-content: flex-end;
  padding-top: 10px;
}
.tp__page {
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp__page--active {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
.tp__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.tp__dialog {
  width: 480px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.tp__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.tp__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.tp__form {
  padding: 16px;
  overflow-y: auto;
}
.tp__field {
  display: block;
  margin-bottom: 14px;
}
.tp__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.tp__input {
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
.tp__input:focus {
  border-color: #409eff;
}
.tp__textarea {
  resize: none;
}
.tp__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.tp__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
