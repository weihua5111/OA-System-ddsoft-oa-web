<script setup lang="ts">
import { computed, ref } from 'vue';
import { Bell, CircleCheck, Document, Edit, Message } from '@element-plus/icons-vue';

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

const activeTab = ref('todo');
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

const doneItems = ref([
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

const pendingItems = ref([
  { id: 6, title: '周报审批通知', project: '待阅', sender: '管理员', date: '2026-04-27' },
  { id: 7, title: '系统升级公告', project: '待阅', sender: '技术部', date: '2026-04-26' }
]);

const todoCount = computed(() => todoItems.value.length);
const doneCount = computed(() => doneItems.value.length);
const pendingCount = computed(() => pendingItems.value.length);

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

function handleComplete(item: any) {
  if (item.completed) {
    const completedDate = new Date().toISOString().split('T')[0];
    doneItems.value.unshift({
      ...item,
      completedDate,
      completed: true
    });
    todoItems.value = todoItems.value.filter(i => i.id !== item.id);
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

function markAsRead(item: any) {
  pendingItems.value = pendingItems.value.filter(i => i.id !== item.id);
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
  <div class="backlog-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '待办面板' }}</span>
      <div class="header-tabs">
        <ElButton :type="activeTab === 'todo' ? 'primary' : 'default'" size="small" @click="activeTab = 'todo'">
          待办
          <ElBadge :value="todoCount" :hidden="todoCount === 0" />
        </ElButton>
        <ElButton :type="activeTab === 'done' ? 'primary' : 'default'" size="small" @click="activeTab = 'done'">
          已完成
          <ElBadge :value="doneCount" :hidden="doneCount === 0" />
        </ElButton>
        <ElButton :type="activeTab === 'pending' ? 'primary' : 'default'" size="small" @click="activeTab = 'pending'">
          待阅
          <ElBadge :value="pendingCount" :hidden="pendingCount === 0" />
        </ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <!-- 待办列表 -->
      <div v-if="activeTab === 'todo'" class="todo-list">
        <div v-for="item in todoItems" :key="item.id" class="todo-item">
          <div class="item-checkbox">
            <ElCheckbox v-model="item.completed" @change="handleComplete(item)" />
          </div>
          <div class="item-content">
            <div class="item-title" :class="{ completed: item.completed }">{{ item.title }}</div>
            <div class="item-meta">
              <ElTag size="small" :type="getPriorityType(item.priority)">{{ getPriorityLabel(item.priority) }}</ElTag>
              <span class="item-project">{{ item.project }}</span>
              <span class="item-date" :class="{ overdue: isOverdue(item.dueDate) }">
                {{ item.dueDate }}
              </span>
            </div>
          </div>
          <div class="item-actions">
            <ElButton size="small" text @click="editItem(item)">
              <ElIcon><Edit /></ElIcon>
            </ElButton>
          </div>
        </div>
        <div v-if="todoItems.length === 0" class="empty-state">
          <ElIcon><CircleCheck /></ElIcon>
          <span>暂无待办事项</span>
        </div>
      </div>

      <!-- 已完成列表 -->
      <div v-if="activeTab === 'done'" class="done-list">
        <div v-for="item in doneItems" :key="item.id" class="done-item">
          <div class="item-checkbox">
            <ElIcon class="completed-icon"><CircleCheck /></ElIcon>
          </div>
          <div class="item-content">
            <div class="item-title completed">{{ item.title }}</div>
            <div class="item-meta">
              <span class="item-project">{{ item.project }}</span>
              <span class="item-date">完成于 {{ item.completedDate }}</span>
            </div>
          </div>
        </div>
        <div v-if="doneItems.length === 0" class="empty-state">
          <ElIcon><Document /></ElIcon>
          <span>暂无已办事项</span>
        </div>
      </div>

      <!-- 待阅列表 -->
      <div v-if="activeTab === 'pending'" class="pending-list">
        <div v-for="item in pendingItems" :key="item.id" class="pending-item">
          <div class="item-icon">
            <ElIcon><Message /></ElIcon>
          </div>
          <div class="item-content">
            <div class="item-title">{{ item.title }}</div>
            <div class="item-meta">
              <span class="item-sender">{{ item.sender }}</span>
              <span class="item-date">{{ item.date }}</span>
            </div>
          </div>
          <div class="item-actions">
            <ElButton size="small" type="primary" plain @click="markAsRead(item)">标为已阅</ElButton>
          </div>
        </div>
        <div v-if="pendingItems.length === 0" class="empty-state">
          <ElIcon><Bell /></ElIcon>
          <span>暂无待阅消息</span>
        </div>
      </div>
    </div>

    <!-- 编辑对话框 -->
    <ElDialog v-model="showEdit" title="编辑项目" width="480px">
      <ElForm :model="editForm" label-width="85px">
        <ElFormItem label="标题" required>
          <ElInput v-model="editForm.title" />
        </ElFormItem>
        <ElFormItem label="项目">
          <ElSelect v-model="editForm.project" style="width: 100%">
            <ElOption label="CRM系统" value="CRM系统" />
            <ElOption label="移动APP" value="移动APP" />
            <ElOption label="后台管理" value="后台管理" />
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
.backlog-panel2-viewer {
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
  flex-wrap: wrap;
  gap: 8px;
}
.title {
  font-weight: 600;
  font-size: 16px;
  color: var(--text-1, rgb(26, 26, 26));
}
.header-tabs {
  display: flex;
  gap: 8px;
}
.panel-content {
  padding: 12px 16px;
}
.todo-item,
.done-item,
.pending-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  transition: background 0.2s;
}
.todo-item:hover,
.done-item:hover,
.pending-item:hover {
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  color: var(--text-3, rgb(136, 136, 136));
}
.item-date.overdue {
  color: #f56c6c;
}
.item-actions {
  flex-shrink: 0;
}
.completed-icon {
  font-size: 20px;
  color: #67c23a;
}
.item-icon {
  font-size: 24px;
  color: #409eff;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: var(--text-4, rgb(187, 187, 187));
}
.empty-state .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
</style>
