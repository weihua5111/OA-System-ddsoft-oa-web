<script setup lang="ts">
import { ref } from 'vue';
import { Clock } from '@element-plus/icons-vue';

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

const showCreate = ref(false);
const editingTask = ref<any>(null);

const taskForm = ref({
  title: '',
  project: '',
  assignee: '',
  priority: 'medium',
  status: 'todo',
  dueDate: '',
  description: ''
});

const columns = [
  { key: 'todo', title: '待处理', type: 'warning' as const },
  { key: 'doing', title: '进行中', type: 'primary' as const },
  { key: 'done', title: '已完成', type: 'success' as const }
];

const colors: Record<string, string> = {
  张三: '#409EFF',
  李四: '#67C23A',
  王五: '#E6A23C',
  赵六: '#909399'
};

const allTasks = ref([
  {
    id: 1,
    title: '完成模块API开发',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-30',
    description: '实现相关接口'
  },
  {
    id: 2,
    title: '设计数据库表结构',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-25',
    description: '完成表设计'
  },
  {
    id: 3,
    title: 'iOS端登录页',
    project: '移动端APP',
    assignee: '王五',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-02',
    description: '登录界面开发'
  },
  {
    id: 4,
    title: '服务器迁移准备',
    project: '数据中心迁移',
    assignee: '赵六',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-28',
    description: '迁移准备工作'
  },
  {
    id: 5,
    title: '接口文档编写',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'low',
    status: 'todo',
    dueDate: '2026-05-10',
    description: 'Swagger文档'
  },
  {
    id: 6,
    title: 'Android首页',
    project: '移动端APP',
    assignee: '李四',
    priority: 'medium',
    status: 'done',
    dueDate: '2026-04-20',
    description: '首页开发完成'
  },
  {
    id: 7,
    title: '性能测试',
    project: '数据中心迁移',
    assignee: '王五',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-08',
    description: '性能测试报告'
  },
  {
    id: 8,
    title: '单元测试编写',
    project: 'CRM系统升级',
    assignee: '赵六',
    priority: 'medium',
    status: 'doing',
    dueDate: '2026-05-05',
    description: '完善测试用例'
  }
]);

function getColumnTasks(status: string) {
  return allTasks.value.filter(t => t.status === status);
}

function getAssigneeColor(name: string) {
  return colors[name] || '#409EFF';
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}

function editTask(task: any) {
  editingTask.value = task;
  taskForm.value = { ...task };
  showCreate.value = true;
}

function moveTask(task: any, status: string) {
  task.status = status;
}

function deleteTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id);
}

function saveTask() {
  if (!taskForm.value.title) return;
  const dueDate =
    taskForm.value.dueDate instanceof Date
      ? taskForm.value.dueDate.toISOString().split('T')[0]
      : taskForm.value.dueDate;
  if (editingTask.value) {
    Object.assign(editingTask.value, taskForm.value, { dueDate });
  } else {
    allTasks.value.push({
      id: Date.now(),
      title: taskForm.value.title,
      project: taskForm.value.project,
      assignee: taskForm.value.assignee,
      priority: taskForm.value.priority,
      status: taskForm.value.status,
      dueDate: dueDate || '',
      description: taskForm.value.description
    });
  }
  showCreate.value = false;
  editingTask.value = null;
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
  <div class="task-panel2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '任务看板' }}</span>
      <div class="header-actions">
        <ElButton size="small" type="primary" @click="showCreate = true">新建任务</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="kanban-board">
        <div v-for="column in columns" :key="column.key" class="kanban-column">
          <div class="column-header">
            <span class="column-title">{{ column.title }}</span>
            <ElBadge :value="getColumnTasks(column.key).length" :type="column.type" />
          </div>
          <div class="column-content">
            <div
              v-for="task in getColumnTasks(column.key)"
              :key="task.id"
              class="task-card"
              :class="{ 'priority-high': task.priority === 'high', 'priority-medium': task.priority === 'medium' }"
            >
              <div class="card-header">
                <ElTag v-if="task.priority === 'high'" type="danger" size="small" effect="dark">高优</ElTag>
                <ElTag v-else-if="task.priority === 'medium'" type="warning" size="small">中优</ElTag>
                <span v-else class="priority-low">低优</span>
                <ElDropdown trigger="click">
                  <ElButton size="small" text>...</ElButton>
                  <template #dropdown>
                    <ElDropdownMenu>
                      <ElDropdownItem @click="editTask(task)">编辑</ElDropdownItem>
                      <ElDropdownItem @click="moveTask(task, 'todo')">移至待处理</ElDropdownItem>
                      <ElDropdownItem @click="moveTask(task, 'doing')">移至进行中</ElDropdownItem>
                      <ElDropdownItem @click="moveTask(task, 'done')">移至已完成</ElDropdownItem>
                      <ElDropdownItem divided @click="deleteTask(task.id)">删除</ElDropdownItem>
                    </ElDropdownMenu>
                  </template>
                </ElDropdown>
              </div>
              <div class="card-title">{{ task.title }}</div>
              <div class="card-project">{{ task.project }}</div>
              <div class="card-footer">
                <div class="assignee">
                  <ElAvatar :size="22" :style="{ background: getAssigneeColor(task.assignee) }">
                    {{ task.assignee[0] }}
                  </ElAvatar>
                  <span>{{ task.assignee }}</span>
                </div>
                <div class="due-date" :class="{ overdue: isOverdue(task.dueDate) && task.status !== 'done' }">
                  <ElIcon><Clock /></ElIcon>
                  {{ task.dueDate }}
                </div>
              </div>
            </div>
            <div v-if="getColumnTasks(column.key).length === 0" class="empty-column">
              <span>暂无任务</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <ElDialog v-model="showCreate" :title="editingTask ? '编辑任务' : '新建任务'" width="480px">
      <ElForm :model="taskForm" label-width="85px">
        <ElFormItem label="任务名称" required>
          <ElInput v-model="taskForm.title" placeholder="请输入任务名称" />
        </ElFormItem>
        <ElFormItem label="所属项目">
          <ElSelect v-model="taskForm.project" style="width: 100%">
            <ElOption label="CRM系统升级" value="CRM系统升级" />
            <ElOption label="移动端APP" value="移动端APP" />
            <ElOption label="数据中心迁移" value="数据中心迁移" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect v-model="taskForm.assignee" style="width: 100%">
            <ElOption label="张三" value="张三" />
            <ElOption label="李四" value="李四" />
            <ElOption label="王五" value="王五" />
            <ElOption label="赵六" value="赵六" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="优先级">
          <ElSelect v-model="taskForm.priority">
            <ElOption label="高" value="high" />
            <ElOption label="中" value="medium" />
            <ElOption label="低" value="low" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="当前状态">
          <ElSelect v-model="taskForm.status">
            <ElOption label="待处理" value="todo" />
            <ElOption label="进行中" value="doing" />
            <ElOption label="已完成" value="done" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="截止日期">
          <ElDatePicker v-model="taskForm.dueDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="任务描述">
          <ElInput v-model="taskForm.description" type="textarea" :rows="3" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showCreate = false">取消</ElButton>
        <ElButton type="primary" @click="saveTask">保存</ElButton>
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
.task-panel2-viewer {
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
  overflow-x: auto;
}
.kanban-board {
  display: flex;
  gap: 16px;
  min-width: max-content;
}
.kanban-column {
  width: 280px;
  background: var(--fill-2, rgb(247, 248, 250));
  flex-shrink: 0;
}
.column-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.column-title {
  font-weight: 600;
  font-size: 14px;
}
.column-content {
  padding: 8px;
  min-height: 200px;
  max-height: calc(100vh - 280px);
  overflow-y: auto;
}
.task-card {
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 10px;
  margin-bottom: 8px;
  border-left: 3px solid #909399;
  transition: box-shadow 0.2s;
}
.task-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}
.task-card.priority-high {
  border-left-color: #f56c6c;
}
.task-card.priority-medium {
  border-left-color: #e6a23c;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.priority-low {
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
}
.card-title {
  font-weight: 500;
  font-size: 14px;
  margin-bottom: 4px;
  line-height: 1.4;
}
.card-project {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 8px;
}
.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.assignee {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}
.due-date {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  color: var(--text-3, rgb(136, 136, 136));
}
.due-date.overdue {
  color: #f56c6c;
}
.empty-column {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100px;
  color: var(--text-4, rgb(187, 187, 187));
  font-size: 13px;
}
</style>
