<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowRight, Check, CircleCheck, Connection, List, Loading, Message, Stamp } from '@element-plus/icons-vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const showEdit = ref(false);
const editingItem = ref<any>(null);

const editForm = ref({
  title: '',
  project: '',
  priority: 'medium',
  dueDate: ''
});

const todoItems = ref([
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

const processingItems = ref([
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

const doneItems = ref([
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

const pendingItems = ref([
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

const approveItems = ref([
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

const todoCount = computed(() => todoItems.value.length);
const processingCount = computed(() => processingItems.value.length);
const doneCount = computed(() => doneItems.value.length);
const pendingCount = computed(() => pendingItems.value.length);
const approveCount = computed(() => approveItems.value.length);

const recentTodo = computed(() => [...todoItems.value, ...processingItems.value].slice(0, 5));

const weekStats = ref({
  completed: 12,
  created: 8,
  overdue: 2,
  pending: 5
});

function getPriorityType(priority: string) {
  const types: Record<string, string> = { high: 'danger', medium: 'warning', low: 'info' };
  return types[priority] || 'info';
}

function getPriorityLabel(priority: string) {
  const labels: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return labels[priority] || priority;
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}

function navigateTo(path: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function handleComplete(item: any) {
  if (item.completed) {
    item.status = 'done';
    doneItems.value.push(item);
    todoItems.value = todoItems.value.filter(i => i.id !== item.id);
    processingItems.value = processingItems.value.filter(i => i.id !== item.id);
    weekStats.value.completed++;
    weekStats.value.pending--;
  }
}

function editItem(item: any) {
  editingItem.value = item;
  editForm.value = { ...item };
  showEdit.value = true;
}

function saveEdit() {
  if (!editForm.value.title) return;
  if (editingItem.value) {
    Object.assign(editingItem.value, editForm.value);
  }
  showEdit.value = false;
}

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank');
    }
  }
};
</script>

<template>
  <div class="backlog-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '工作台' }}</span>
      <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
        {{ builtinMore?.text || '更多' }}
        <i class="el-icon-arrow-right"></i>
      </ElButton>
    </div>
    <div class="panel-content">
      <div class="entry-grid">
        <div
          class="entry-card todo"
          role="button"
          tabindex="0"
          @click="navigateTo('/todo')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="entry-icon">
            <ElBadge :value="todoCount" type="warning" :hidden="todoCount === 0">
              <ElIcon><List /></ElIcon>
            </ElBadge>
          </div>
          <div class="entry-info">
            <div class="entry-name">待办事项</div>
            <div class="entry-desc">需要处理的任务</div>
          </div>
          <div class="entry-arrow">
            <ElIcon><ArrowRight /></ElIcon>
          </div>
        </div>
        <div
          class="entry-card processing"
          role="button"
          tabindex="0"
          @click="navigateTo('/processing')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="entry-icon">
            <ElBadge :value="processingCount" type="primary" :hidden="processingCount === 0">
              <ElIcon><Loading /></ElIcon>
            </ElBadge>
          </div>
          <div class="entry-info">
            <div class="entry-name">进行中</div>
            <div class="entry-desc">正在处理的事项</div>
          </div>
          <div class="entry-arrow">
            <ElIcon><ArrowRight /></ElIcon>
          </div>
        </div>
        <div
          class="entry-card done"
          role="button"
          tabindex="0"
          @click="navigateTo('/done')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="entry-icon">
            <ElBadge :value="doneCount" type="success" :hidden="doneCount === 0">
              <ElIcon><CircleCheck /></ElIcon>
            </ElBadge>
          </div>
          <div class="entry-info">
            <div class="entry-name">已办事项</div>
            <div class="entry-desc">已完成的任务</div>
          </div>
          <div class="entry-arrow">
            <ElIcon><ArrowRight /></ElIcon>
          </div>
        </div>
        <div
          class="entry-card pending"
          role="button"
          tabindex="0"
          @click="navigateTo('/pending')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="entry-icon">
            <ElBadge :value="pendingCount" type="info" :hidden="pendingCount === 0">
              <ElIcon><Message /></ElIcon>
            </ElBadge>
          </div>
          <div class="entry-info">
            <div class="entry-name">待阅</div>
            <div class="entry-desc">需要阅读的通知</div>
          </div>
          <div class="entry-arrow">
            <ElIcon><ArrowRight /></ElIcon>
          </div>
        </div>
        <div
          class="entry-card approve"
          role="button"
          tabindex="0"
          @click="navigateTo('/approve')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="entry-icon">
            <ElBadge :value="approveCount" type="danger" :hidden="approveCount === 0">
              <ElIcon><Stamp /></ElIcon>
            </ElBadge>
          </div>
          <div class="entry-info">
            <div class="entry-name">待审批</div>
            <div class="entry-desc">待您审批的申请</div>
          </div>
          <div class="entry-arrow">
            <ElIcon><ArrowRight /></ElIcon>
          </div>
        </div>
        <div
          class="entry-card delegate"
          role="button"
          tabindex="0"
          @click="navigateTo('/delegate')"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="entry-icon">
            <ElIcon><Connection /></ElIcon>
          </div>
          <div class="entry-info">
            <div class="entry-name">已委托</div>
            <div class="entry-desc">委托给他人的任务</div>
          </div>
          <div class="entry-arrow">
            <ElIcon><ArrowRight /></ElIcon>
          </div>
        </div>
      </div>
      <div class="recent-section">
        <div class="section-header">
          <span class="section-title">最近待办</span>
          <ElButton size="small" text @click="navigateTo('/todo')">查看更多</ElButton>
        </div>
        <div class="recent-list">
          <div v-for="item in recentTodo" :key="item.id" class="recent-item">
            <div class="item-checkbox">
              <ElCheckbox v-model="item.completed" @change="handleComplete(item)" />
            </div>
            <div class="item-content">
              <div class="item-title" :class="{ completed: item.completed }">{{ item.title }}</div>
              <div class="item-meta">
                <ElTag size="small" :type="getPriorityType(item.priority)">{{ getPriorityLabel(item.priority) }}</ElTag>
                <span class="item-project">{{ item.project }}</span>
                <span class="item-date" :class="{ overdue: isOverdue(item.dueDate) && !item.completed }">
                  {{ item.dueDate }}
                </span>
              </div>
            </div>
            <div class="item-actions">
              <ElButton size="small" text @click="editItem(item)">编辑</ElButton>
            </div>
          </div>
          <div v-if="recentTodo.length === 0" class="empty-recent">
            <ElIcon><Check /></ElIcon>
            <span>暂无待办事项</span>
          </div>
        </div>
      </div>
      <div class="stats-section">
        <div class="section-header">
          <span class="section-title">本周统计</span>
        </div>
        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">{{ weekStats.completed }}</div>
            <div class="stat-label">已完成</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ weekStats.created }}</div>
            <div class="stat-label">已创建</div>
          </div>
          <div class="stat-card">
            <div class="stat-value overdue">{{ weekStats.overdue }}</div>
            <div class="stat-label">已逾期</div>
          </div>
          <div class="stat-card">
            <div class="stat-value">{{ weekStats.pending }}</div>
            <div class="stat-label">待处理</div>
          </div>
        </div>
      </div>
    </div>
    <ElDialog v-model="showEdit" title="编辑任务" width="480px">
      <ElForm :model="editForm" label-width="85px">
        <ElFormItem label="任务名称" required>
          <ElInput v-model="editForm.title" />
        </ElFormItem>
        <ElFormItem label="所属项目">
          <ElSelect v-model="editForm.project" style="width: 100%">
            <ElOption label="CRM系统升级" value="CRM系统升级" />
            <ElOption label="移动端APP" value="移动端APP" />
            <ElOption label="数据中心迁移" value="数据中心迁移" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="优先级">
          <ElSelect v-model="editForm.priority">
            <ElOption label="高" value="high" />
            <ElOption label="中" value="medium" />
            <ElOption label="低" value="low" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="截止日期">
          <ElDatePicker v-model="editForm.dueDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showEdit = false">取消</ElButton>
        <ElButton type="primary" @click="saveEdit">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.backlog-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow-y: auto;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  font-size: 16px;
  color: var(--text-1, rgb(26, 26, 26));
}
.panel-content {
  padding: 12px 16px;
}
.entry-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 20px;
}
.entry-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--fill-2, rgb(247, 248, 250));
  cursor: pointer;
  transition: all 0.2s;
  border: 1px solid transparent;
}
.entry-card:hover {
  background: #ecf5ff;
  border-color: #409eff;
}
.entry-icon {
  font-size: 28px;
}
.entry-card.todo .entry-icon {
  color: #e6a23c;
}
.entry-card.processing .entry-icon {
  color: #409eff;
}
.entry-card.done .entry-icon {
  color: #67c23a;
}
.entry-card.pending .entry-icon {
  color: var(--text-3, rgb(136, 136, 136));
}
.entry-card.approve .entry-icon {
  color: #f56c6c;
}
.entry-card.delegate .entry-icon {
  color: #9c27b0;
}
.entry-info {
  flex: 1;
}
.entry-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 2px;
}
.entry-desc {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.entry-arrow {
  color: var(--text-4, rgb(187, 187, 187));
}
.recent-section,
.stats-section {
  margin-bottom: 20px;
}
.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.section-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.recent-list {
  background: var(--fill-2, rgb(247, 248, 250));
  overflow: hidden;
}
.recent-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  transition: background 0.2s;
}
.recent-item:last-child {
  border-bottom: none;
}
.recent-item:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.item-content {
  flex: 1;
  min-width: 0;
}
.item-title {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.item-title.completed {
  text-decoration: line-through;
  color: #999;
}
.item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.item-project {
  color: var(--text-3, rgb(136, 136, 136));
}
.item-date {
  color: var(--text-3, rgb(136, 136, 136));
}
.item-date.overdue {
  color: #f56c6c;
}
.empty-recent {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px;
  color: var(--text-4, rgb(187, 187, 187));
}
.empty-recent .el-icon {
  font-size: 32px;
  margin-bottom: 8px;
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}
.stat-card {
  background: var(--fill-2, rgb(247, 248, 250));
  padding: 16px;
  text-align: center;
}
.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: #409eff;
  margin-bottom: 4px;
}
.stat-value.overdue {
  color: #f56c6c;
}
.stat-label {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
</style>
