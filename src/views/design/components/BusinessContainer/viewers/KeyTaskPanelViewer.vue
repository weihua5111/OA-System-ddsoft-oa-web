<script setup lang="ts">
import { computed, ref } from 'vue';
import { Clock, Folder, List, User } from '@element-plus/icons-vue';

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

const filterType = ref('all');
const projectFilter = ref('');
const showCreate = ref(false);
const editingTask = ref<any>(null);

const taskForm = ref({
  title: '',
  project: '',
  assignee: '',
  priority: 'high',
  status: 'todo',
  dueDate: '',
  description: ''
});

const allTasks = ref([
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

const filteredTasks = computed(() => {
  let result = [...allTasks.value];

  if (projectFilter.value) {
    result = result.filter(t => t.project === projectFilter.value);
  }

  if (filterType.value === 'high') {
    result = result.filter(t => t.priority === 'high');
  } else if (filterType.value === 'overdue') {
    result = result.filter(t => isOverdue(t.dueDate) && t.status !== 'done');
  }

  return result.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const aHigh = priorityOrder[a.priority];
    const bHigh = priorityOrder[b.priority];
    if (aHigh !== bHigh) return aHigh - bHigh;
    if (a.status === 'done' && b.status !== 'done') return 1;
    if (a.status !== 'done' && b.status === 'done') return -1;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });
});

function getStatusType(status: string) {
  const types: Record<string, string> = { todo: 'info', doing: 'primary', done: 'success' };
  return types[status] || 'info';
}

function getStatusText(status: string) {
  const texts: Record<string, string> = { todo: '待处理', doing: '进行中', done: '已完成' };
  return texts[status] || status;
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}

function handleComplete(task: any) {
  task.status = task.completed ? 'done' : task.status === 'done' ? 'todo' : task.status;
}

function editTask(task: any) {
  editingTask.value = task;
  taskForm.value = { ...task };
  showCreate.value = true;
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
      description: taskForm.value.description,
      completed: taskForm.value.status === 'done'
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
  <div class="key-task-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '重要任务' }}</span>
      <div class="header-actions">
        <ElButton size="small" type="primary" @click="showCreate = true">新建任务</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="filter-bar">
        <ElRadioGroup v-model="filterType" size="small">
          <ElRadioButton value="all">全部</ElRadioButton>
          <ElRadioButton value="high">高优先级</ElRadioButton>
          <ElRadioButton value="overdue">已逾期</ElRadioButton>
        </ElRadioGroup>
        <ElSelect v-model="projectFilter" placeholder="全部项目" size="small" clearable style="width: 140px">
          <ElOption label="CRM系统升级" value="CRM系统升级" />
          <ElOption label="移动端APP" value="移动端APP" />
          <ElOption label="数据中心迁移" value="数据中心迁移" />
        </ElSelect>
      </div>
      <div class="task-list">
        <div
          v-for="task in filteredTasks"
          :key="task.id"
          class="task-item"
          :class="{ overdue: isOverdue(task.dueDate) && task.status !== 'done', completed: task.status === 'done' }"
        >
          <div class="task-priority-indicator" :class="task.priority"></div>
          <div class="task-checkbox">
            <ElCheckbox v-model="task.completed" @change="handleComplete(task)" />
          </div>
          <div class="task-main">
            <div class="task-header">
              <span class="task-title" :class="{ completed: task.completed }">{{ task.title }}</span>
              <div class="task-tags">
                <ElTag v-if="task.priority === 'high'" type="danger" size="small" effect="dark">高优</ElTag>
                <ElTag v-else-if="task.priority === 'medium'" type="warning" size="small">中优</ElTag>
                <ElTag v-else type="info" size="small">低优</ElTag>
                <ElTag v-if="isOverdue(task.dueDate) && task.status !== 'done'" type="danger" size="small">
                  已逾期
                </ElTag>
              </div>
            </div>
            <div class="task-meta">
              <span class="meta-item">
                <ElIcon><Folder /></ElIcon>
                {{ task.project }}
              </span>
              <span class="meta-item">
                <ElIcon><User /></ElIcon>
                {{ task.assignee }}
              </span>
              <span class="meta-item" :class="{ overdue: isOverdue(task.dueDate) && !task.completed }">
                <ElIcon><Clock /></ElIcon>
                {{ task.dueDate }}
              </span>
              <span class="meta-item status">
                <ElTag :type="getStatusType(task.status)" size="small">{{ getStatusText(task.status) }}</ElTag>
              </span>
            </div>
            <div v-if="task.description" class="task-desc">{{ task.description }}</div>
          </div>
          <div class="task-actions">
            <ElButton size="small" text @click="editTask(task)">编辑</ElButton>
            <ElButton size="small" text type="danger" @click="deleteTask(task.id)">删除</ElButton>
          </div>
        </div>
        <div v-if="filteredTasks.length === 0" class="empty-state">
          <ElIcon><List /></ElIcon>
          <span>暂无重要任务</span>
        </div>
      </div>
    </div>
    <ElDialog v-model="showCreate" :title="editingTask ? '编辑任务' : '新建任务'" width="500px">
      <ElForm :model="taskForm" label-width="90px">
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
        <ElFormItem label="优先级" required>
          <ElSelect v-model="taskForm.priority">
            <ElOption label="高" value="high" />
            <ElOption label="中" value="medium" />
            <ElOption label="低" value="low" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="状态">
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
          <ElInput v-model="taskForm.description" type="textarea" :rows="3" placeholder="请输入任务描述" />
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
.key-task-panel-viewer {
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
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.task-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.task-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  transition: all 0.2s;
  position: relative;
  overflow: hidden;
}
.task-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.task-item.overdue {
  border-color: #f56c6c;
  background: #fff5f5;
}
.task-item.completed {
  background: var(--fill-2, rgb(247, 248, 250));
}
.task-priority-indicator {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
}
.task-priority-indicator.high {
  background: #f56c6c;
}
.task-priority-indicator.medium {
  background: #e6a23c;
}
.task-priority-indicator.low {
  background: #909399;
}
.task-checkbox {
  padding-top: 2px;
  margin-left: 4px;
}
.task-main {
  flex: 1;
  min-width: 0;
}
.task-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}
.task-title {
  font-weight: 500;
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
}
.task-title.completed {
  text-decoration: line-through;
  color: #999;
}
.task-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 4px;
}
.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}
.meta-item.overdue {
  color: #f56c6c;
}
.task-desc {
  font-size: 12px;
  color: #666;
  line-height: 1.4;
  margin-top: 4px;
}
.task-actions {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: #999;
}
.empty-state .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
</style>
