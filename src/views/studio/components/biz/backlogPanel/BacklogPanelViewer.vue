<!--
  20261006-chenweihua
  BacklogPanelViewer — 工作台
  六宫格业务入口 + 最近待办（勾选完成/编辑）+ 本周统计
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore）；补齐最近待办编辑对话框与空状态
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 工作台：六宫格 + 最近待办 + 本周统计
 */
import { computed, reactive, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';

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
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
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

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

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
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));

/* 最近待办编辑对话框（原生弹层，不引第三方 UI 库） */
const editorOpen = ref(false);
const editingId = ref<number | null>(null);
const editForm = reactive({ title: '', project: '', priority: 'medium' as TodoItem['priority'], dueDate: '' });

function openEditor(item: TodoItem) {
  editingId.value = item.id;
  editForm.title = item.title;
  editForm.project = item.project;
  editForm.priority = item.priority;
  editForm.dueDate = item.dueDate;
  editorOpen.value = true;
}
function closeEditor() {
  editorOpen.value = false;
  editingId.value = null;
}
function saveEditor() {
  if (editingId.value === null) return;
  const target =
    todoItems.value.find(i => i.id === editingId.value) ||
    doingItems.value.find(i => i.id === editingId.value) ||
    pendingItems.value.find(i => i.id === editingId.value) ||
    approveItems.value.find(i => i.id === editingId.value);
  if (target) {
    target.title = editForm.title || target.title;
    target.project = editForm.project || target.project;
    target.priority = editForm.priority;
    target.dueDate = editForm.dueDate || target.dueDate;
  }
  closeEditor();
}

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
function navigateTo(_path: string) {
  /* 预留：跳转最近待办路径 */
}
function handleComplete(item: TodoItem) {
  if (!item.completed) return;
  doneItems.value.push({ ...item, status: 'done' });
  todoItems.value = todoItems.value.filter(i => i.id !== item.id);
  doingItems.value = doingItems.value.filter(i => i.id !== item.id);
  weekStats[0].value += 1;
  weekStats[3].value -= 1;
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="blp" :style="rootStyle">
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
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
          <span class="blp__icon" :style="{ background: entry.color }">{{ entry.icon }}</span>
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
        <template v-if="recentTodo.length">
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
              <button class="blp__edit" type="button" @click="openEditor(item)">编辑</button>
            </div>
          </div>
        </template>
        <div v-else class="blp__empty">暂无待办事项</div>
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

    <!-- 编辑待办弹层（原生 fixed 遮罩） -->
    <div v-if="editorOpen" class="blp__mask" @click.self="closeEditor">
      <div class="blp__dialog" role="dialog" aria-modal="true" aria-label="编辑待办">
        <div class="blp__dialog-title">编辑待办</div>
        <label class="blp__field">
          <span>标题</span>
          <input v-model="editForm.title" type="text" maxlength="50" />
        </label>
        <label class="blp__field">
          <span>项目</span>
          <input v-model="editForm.project" type="text" maxlength="50" />
        </label>
        <label class="blp__field">
          <span>优先级</span>
          <select v-model="editForm.priority">
            <option value="high">高</option>
            <option value="medium">中</option>
            <option value="low">低</option>
          </select>
        </label>
        <label class="blp__field">
          <span>截止日期</span>
          <input v-model="editForm.dueDate" type="date" />
        </label>
        <div class="blp__dialog-actions">
          <button type="button" class="blp__btn-cancel" @click="closeEditor">取消</button>
          <button type="button" class="blp__btn-save" @click="saveEditor">保存</button>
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
  background: var(--fill-2, rgb(247, 248, 250));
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
  color: #fff;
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
  color: var(--text-1, rgb(26, 26, 26));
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
  color: var(--text-3, rgb(136, 136, 136));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.blp__arrow {
  color: var(--text-4, rgb(187, 187, 187));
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
  color: var(--text-1, rgb(26, 26, 26));
}
.blp__link {
  border: none;
  background: none;
  color: #409eff;
  font-size: 12px;
  cursor: pointer;
}
.blp__recent {
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 8px;
  overflow: hidden;
}
.blp__recent-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  transition: background 0.2s;
}
.blp__recent-item:last-child {
  border-bottom: none;
}
.blp__recent-item:hover {
  background: var(--fill-2, rgb(247, 248, 250));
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
  color: var(--text-1, rgb(26, 26, 26));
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
  color: var(--text-3, rgb(136, 136, 136));
}
.blp__recent-date {
  color: var(--text-3, rgb(136, 136, 136));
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
.blp__empty {
  padding: 24px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
  background: var(--fill-2, rgb(247, 248, 250));
  border-radius: 8px;
}
.blp__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.blp__stat {
  background: var(--fill-2, rgb(247, 248, 250));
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
  color: var(--text-3, rgb(136, 136, 136));
}
/* 编辑待办弹层 */
.blp__mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.4);
}
.blp__dialog {
  width: 340px;
  max-width: calc(100vw - 32px);
  padding: 20px;
  border-radius: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.18);
}
.blp__dialog-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 16px;
}
.blp__field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
  font-size: 13px;
  color: #374151;
}
.blp__field input,
.blp__field select {
  padding: 7px 10px;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  font-size: 13px;
  outline: none;
  box-sizing: border-box;
}
.blp__field input:focus,
.blp__field select:focus {
  border-color: #409eff;
}
.blp__dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 16px;
}
.blp__btn-cancel,
.blp__btn-save {
  padding: 7px 18px;
  border: none;
  border-radius: 6px;
  font-size: 13px;
  cursor: pointer;
}
.blp__btn-cancel {
  background: #f3f4f6;
  color: #374151;
}
.blp__btn-save {
  background: #409eff;
  color: #fff;
}
.blp__btn-save:hover {
  opacity: 0.9;
}
</style>
