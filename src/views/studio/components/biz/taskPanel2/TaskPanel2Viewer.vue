<!--
  20261006-chenweihua
  TaskPanel2Viewer — 任务看板
  三列看板（待处理/进行中/已完成）+ 任务卡 + 新建任务弹窗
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
  dueDate: string;
}
interface TaskPanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: TaskPanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 720, height: 520 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const assigneeColors: Record<string, string> = {
  张三: '#409EFF',
  李四: '#67C23A',
  王五: '#E6A23C',
  赵六: '#909399',
  钱七: '#F56C6C'
};
const colorOf = (name: string) => assigneeColors[name] || '#409EFF';

const columns = [
  { key: 'todo', label: '待处理', color: '#e6a23c', bg: '#fdf6ec' },
  { key: 'doing', label: '进行中', color: '#409eff', bg: '#ecf5ff' },
  { key: 'done', label: '已完成', color: '#67c23a', bg: '#f0f9eb' }
] as const;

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
    assignee: '钱七',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-08',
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
    assigneeColor: '#E6A23C'
  }
]);

const showDialog = ref(false);
const showMove = ref(false);
const moveTarget = ref<(typeof columns)[number]['key']>('todo');
const movingTask = ref<Task | null>(null);
const taskForm = ref<TaskForm>({
  title: '',
  project: 'CRM系统升级',
  assignee: '张三',
  priority: 'medium',
  dueDate: ''
});

const title = computed(() => props.config?.title || '任务看板');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

function countOf(key: string) {
  return allTasks.value.filter(t => t.status === key).length;
}
function tasksOf(key: string) {
  return allTasks.value.filter(t => t.status === key);
}
function priorityText(p: string) {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[p] || p;
}
function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}
function openCreate() {
  taskForm.value = { title: '', project: 'CRM系统升级', assignee: '张三', priority: 'medium', dueDate: '' };
  showDialog.value = true;
}
function createTask() {
  if (!taskForm.value.title.trim()) return;
  allTasks.value.push({
    id: Date.now(),
    ...taskForm.value,
    status: 'todo',
    assigneeColor: colorOf(taskForm.value.assignee)
  });
  showDialog.value = false;
}
function openMove(task: Task) {
  movingTask.value = task;
  moveTarget.value = task.status;
  showMove.value = true;
}
function confirmMove() {
  if (movingTask.value && movingTask.value.status !== moveTarget.value) {
    movingTask.value.status = moveTarget.value;
  }
  showMove.value = false;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="tp2" :style="rootStyle">
    <div class="tp2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="tp2__header-actions">
        <button class="tp2__primary" type="button" @click="openCreate">新建任务</button>
      </div>
    </div>
    <div class="tp2__board">
      <div v-for="col in columns" :key="col.key" class="tp2__col">
        <div class="tp2__col-head" :style="{ background: col.bg }">
          <span class="tp2__col-title" :style="{ color: col.color }">{{ col.label }}</span>
          <span class="tp2__col-count">{{ countOf(col.key) }}</span>
        </div>
        <div class="tp2__col-body">
          <div v-for="task in tasksOf(col.key)" :key="task.id" class="tp2__card">
            <div class="tp2__card-head">
              <span class="tp2__tag" :class="`tp2__tag--${task.priority}`">{{ priorityText(task.priority) }}</span>
              <span v-if="isOverdue(task.dueDate) && task.status !== 'done'" class="tp2__overdue">已逾期</span>
            </div>
            <div class="tp2__card-title">{{ task.title }}</div>
            <div class="tp2__card-meta">
              <span class="tp2__project">{{ task.project }}</span>
              <span class="tp2__due">{{ task.dueDate }}</span>
            </div>
            <div class="tp2__card-foot">
              <span class="tp2__avatar" :style="{ background: task.assigneeColor }">{{ task.assignee[0] }}</span>
              <span class="tp2__assignee">{{ task.assignee }}</span>
              <button class="tp2__link" type="button" @click="openMove(task)">移动</button>
            </div>
          </div>
          <div v-if="tasksOf(col.key).length === 0" class="tp2__empty">暂无任务</div>
        </div>
      </div>
    </div>

    <div v-if="showDialog" class="tp2__mask" @click.self="showDialog = false">
      <div class="tp2__dialog">
        <div class="tp2__dialog-header">
          <span>新建任务</span>
          <button class="tp2__close" type="button" @click="showDialog = false">×</button>
        </div>
        <div class="tp2__form">
          <label class="tp2__field">
            <span class="tp2__field-label">任务名称</span>
            <input v-model="taskForm.title" class="tp2__input" type="text" placeholder="请输入任务名称" />
          </label>
          <label class="tp2__field">
            <span class="tp2__field-label">所属项目</span>
            <select v-model="taskForm.project" class="tp2__input">
              <option value="CRM系统升级">CRM系统升级</option>
              <option value="移动端APP">移动端APP</option>
              <option value="数据中心迁移">数据中心迁移</option>
            </select>
          </label>
          <label class="tp2__field">
            <span class="tp2__field-label">负责人</span>
            <select v-model="taskForm.assignee" class="tp2__input">
              <option value="张三">张三</option>
              <option value="李四">李四</option>
              <option value="王五">王五</option>
              <option value="赵六">赵六</option>
            </select>
          </label>
          <label class="tp2__field">
            <span class="tp2__field-label">优先级</span>
            <select v-model="taskForm.priority" class="tp2__input">
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </select>
          </label>
          <label class="tp2__field">
            <span class="tp2__field-label">截止日期</span>
            <input v-model="taskForm.dueDate" class="tp2__input" type="date" />
          </label>
        </div>
        <div class="tp2__dialog-footer">
          <button class="tp2__btn" type="button" @click="showDialog = false">取消</button>
          <button class="tp2__btn tp2__btn--primary" type="button" @click="createTask">创建</button>
        </div>
      </div>
    </div>

    <div v-if="showMove" class="tp2__mask" @click.self="showMove = false">
      <div class="tp2__dialog">
        <div class="tp2__dialog-header">
          <span>移动任务</span>
          <button class="tp2__close" type="button" @click="showMove = false">×</button>
        </div>
        <div class="tp2__form">
          <label class="tp2__field">
            <span class="tp2__field-label">移动至</span>
            <select v-model="moveTarget" class="tp2__input">
              <option v-for="col in columns" :key="col.key" :value="col.key">{{ col.label }}</option>
            </select>
          </label>
        </div>
        <div class="tp2__dialog-footer">
          <button class="tp2__btn" type="button" @click="showMove = false">取消</button>
          <button class="tp2__btn tp2__btn--primary" type="button" @click="confirmMove">确定</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tp2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.tp2__header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  gap: 8px;
}
.tp2__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.tp2__header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.tp2__primary {
  padding: 5px 12px;
  border: none;
  border-radius: 4px;
  background: #409eff;
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}
.tp2__board {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 12px 16px;
  min-height: 0;
}
.tp2__col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 8px;
}
.tp2__col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 8px 8px 0 0;
}
.tp2__col-title {
  font-size: 13px;
  font-weight: 600;
}
.tp2__col-count {
  padding: 0 8px;
  border-radius: 8px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.tp2__col-body {
  flex: 1;
  padding: 8px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tp2__card {
  padding: 10px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 6px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.tp2__card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.tp2__tag {
  padding: 0 6px;
  border-radius: 3px;
  font-size: 11px;
  color: #fff;
}
.tp2__tag--high {
  background: #f56c6c;
}
.tp2__tag--medium {
  background: #e6a23c;
}
.tp2__tag--low {
  background: #909399;
}
.tp2__overdue {
  font-size: 11px;
  color: #f56c6c;
}
.tp2__card-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
  line-height: 1.4;
}
.tp2__card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}
.tp2__project {
  font-size: 11px;
  color: var(--text-2, rgb(102, 102, 102));
  padding: 1px 6px;
  background: var(--fill-3, rgb(240, 241, 245));
  border-radius: 3px;
}
.tp2__due {
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
}
.tp2__card-foot {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tp2__avatar {
  display: inline-flex;
  width: 20px;
  height: 20px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  font-size: 10px;
}
.tp2__assignee {
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  flex: 1;
}
.tp2__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.tp2__empty {
  padding: 24px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
  font-size: 12px;
}
.tp2__mask {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.tp2__dialog {
  width: 420px;
  max-width: calc(100vw - 32px);
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.tp2__dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.tp2__close {
  border: none;
  background: none;
  font-size: 20px;
  color: var(--text-3, rgb(136, 136, 136));
  cursor: pointer;
}
.tp2__form {
  padding: 16px;
}
.tp2__field {
  display: block;
  margin-bottom: 14px;
}
.tp2__field-label {
  display: block;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 6px;
}
.tp2__input {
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
.tp2__input:focus {
  border-color: #409eff;
}
.tp2__dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 16px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.tp2__btn {
  padding: 7px 14px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.tp2__btn--primary {
  background: #409eff;
  border-color: #409eff;
  color: #fff;
}
</style>
