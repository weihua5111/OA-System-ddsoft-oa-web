<script setup lang="ts">
import { computed, ref } from 'vue';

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

const activeTab = ref('all');
const currentPage = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const showCreate = ref(false);
const editingTask = ref<any>(null);

const taskForm = ref({
  title: '',
  project: '',
  assignee: '',
  priority: 'medium',
  dueDate: '',
  description: ''
});

const assigneeColors: Record<string, string> = {
  张三: '#409EFF',
  李四: '#67C23A',
  王五: '#E6A23C',
  赵六: '#909399',
  钱七: '#F56C6C',
  孙八: '#9c27b0'
};

const allTasks = ref([
  {
    id: 1,
    title: '完成用户模块API开发',
    project: 'CRM系统升级',
    assignee: '张三',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-30',
    description: '实现用户注册、登录、权限管理等接口'
  },
  {
    id: 2,
    title: '编写单元测试用例',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-05',
    description: '为用户模块编写完整的单元测试'
  },
  {
    id: 3,
    title: '设计数据库表结构',
    project: 'CRM系统升级',
    assignee: '王五',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-25',
    description: '设计客户、联系人、机会等表结构'
  },
  {
    id: 4,
    title: '完成iOS端登录页面',
    project: '移动端APP',
    assignee: '张三',
    priority: 'medium',
    status: 'doing',
    dueDate: '2026-05-01',
    description: '实现iOS端的用户登录界面'
  },
  {
    id: 5,
    title: '服务器迁移准备',
    project: '数据中心迁移',
    assignee: '赵六',
    priority: 'high',
    status: 'doing',
    dueDate: '2026-04-28',
    description: '准备服务器迁移所需的环境和配置'
  },
  {
    id: 6,
    title: '编写接口文档',
    project: 'CRM系统升级',
    assignee: '李四',
    priority: 'low',
    status: 'todo',
    dueDate: '2026-05-10',
    description: '使用Swagger编写API接口文档'
  },
  {
    id: 7,
    title: '性能测试调优',
    project: '数据中心迁移',
    assignee: '钱七',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-08',
    description: '进行性能测试并优化系统性能'
  },
  {
    id: 8,
    title: 'Android端首页开发',
    project: '移动端APP',
    assignee: '王五',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-20',
    description: '完成Android客户端首页开发'
  },
  {
    id: 9,
    title: '数据备份方案设计',
    project: '数据中心迁移',
    assignee: '孙八',
    priority: 'high',
    status: 'done',
    dueDate: '2026-04-22',
    description: '设计完整的数据备份和恢复方案'
  },
  {
    id: 10,
    title: 'UI设计评审',
    project: '移动端APP',
    assignee: '赵六',
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-05-03',
    description: '对UI设计方案进行评审'
  }
]);

const todoTasks = computed(() => allTasks.value.filter(t => t.status === 'todo'));
const doingTasks = computed(() => allTasks.value.filter(t => t.status === 'doing'));
const doneTasks = computed(() => allTasks.value.filter(t => t.status === 'done'));

const displayTasks = computed(() => {
  let result: any[];
  switch (activeTab.value) {
    case 'todo':
      result = todoTasks.value;
      break;
    case 'doing':
      result = doingTasks.value;
      break;
    case 'done':
      result = doneTasks.value;
      break;
    default:
      result = allTasks.value;
  }
  totalCount.value = result.length;
  const start = (currentPage.value - 1) * pageSize.value;
  return result
    .slice(start, start + pageSize.value)
    .map(t => ({ ...t, assigneeColor: assigneeColors[t.assignee] || '#409EFF' }));
});

function getPriorityType(priority: string) {
  const types: Record<string, string> = { high: 'danger', medium: 'warning', low: 'info' };
  return types[priority] || 'info';
}

function getPriorityText(priority: string) {
  const texts: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return texts[priority] || priority;
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date();
}

function handleRowClick(row: any) {
  editTask(row);
}

function editTask(task: any) {
  editingTask.value = task;
  taskForm.value = { ...task };
  showCreate.value = true;
}

function deleteTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id);
}

function updateStatus(task: any) {}

function saveTask() {
  if (!taskForm.value.title) return;
  if (editingTask.value) {
    Object.assign(editingTask.value, taskForm.value);
  } else {
    const dueDate =
      taskForm.value.dueDate instanceof Date
        ? taskForm.value.dueDate.toISOString().split('T')[0]
        : taskForm.value.dueDate;
    allTasks.value.push({
      id: Date.now(),
      ...taskForm.value,
      status: 'todo',
      dueDate: dueDate || '',
      assigneeColor: assigneeColors[taskForm.value.assignee] || '#409EFF'
    });
  }
  showCreate.value = false;
  editingTask.value = null;
  taskForm.value = { title: '', project: '', assignee: '', priority: 'medium', dueDate: '', description: '' };
}

function handlePageChange(page: number) {
  currentPage.value = page;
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
  <div class="task-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '任务管理' }}</span>
      <div class="header-actions">
        <ElButton size="small" type="primary" @click="showCreate = true">新建任务</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab">
        <ElTabPane label="全部任务" name="all">
          <template #label>
            <span class="tab-label">
              全部
              <ElBadge :value="allTasks.length" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="待处理" name="todo">
          <template #label>
            <span class="tab-label">
              待处理
              <ElBadge :value="todoTasks.length" type="warning" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="进行中" name="doing">
          <template #label>
            <span class="tab-label">
              进行中
              <ElBadge :value="doingTasks.length" type="primary" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="已完成" name="done">
          <template #label>
            <span class="tab-label">
              已完成
              <ElBadge :value="doneTasks.length" type="success" />
            </span>
          </template>
        </ElTabPane>
      </ElTabs>
      <div class="task-table">
        <ElTable :data="displayTasks" stripe @row-click="handleRowClick">
          <ElTableColumn type="selection" width="40" />
          <ElTableColumn prop="title" label="任务名称" min-width="200">
            <template #default="{ row }">
              <div class="task-title-cell">
                <span :class="{ 'completed-text': row.status === 'done' }">{{ row.title }}</span>
                <ElTag v-if="row.priority === 'high'" type="danger" size="small">高优</ElTag>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="project" label="所属项目" width="140">
            <template #default="{ row }">
              <ElTag size="small" type="info">{{ row.project }}</ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="assignee" label="负责人" width="100">
            <template #default="{ row }">
              <div class="assignee-cell">
                <ElAvatar :size="24" :style="{ background: row.assigneeColor }">{{ row.assignee[0] }}</ElAvatar>
                <span>{{ row.assignee }}</span>
              </div>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="priority" label="优先级" width="80">
            <template #default="{ row }">
              <ElTag :type="getPriorityType(row.priority)" size="small">{{ getPriorityText(row.priority) }}</ElTag>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="status" label="状态" width="100">
            <template #default="{ row }">
              <ElSelect v-model="row.status" size="small" style="width: 90px" @change="updateStatus(row)">
                <ElOption label="待处理" value="todo" />
                <ElOption label="进行中" value="doing" />
                <ElOption label="已完成" value="done" />
              </ElSelect>
            </template>
          </ElTableColumn>
          <ElTableColumn prop="dueDate" label="截止日期" width="110">
            <template #default="{ row }">
              <span :class="{ overdue: isOverdue(row.dueDate) && row.status !== 'done' }">{{ row.dueDate }}</span>
            </template>
          </ElTableColumn>
          <ElTableColumn label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <ElButton size="small" text @click="editTask(row)">编辑</ElButton>
              <ElButton size="small" text type="danger" @click="deleteTask(row.id)">删除</ElButton>
            </template>
          </ElTableColumn>
        </ElTable>
      </div>
      <div class="pagination-wrapper">
        <ElPagination
          v-model:current-page="currentPage"
          :page-size="pageSize"
          :total="totalCount"
          layout="total, prev, pager, next"
          @current-change="handlePageChange"
        />
      </div>
    </div>
    <ElDialog v-model="showCreate" :title="editingTask ? '编辑任务' : '新建任务'" width="500px">
      <ElForm :model="taskForm" label-width="90px">
        <ElFormItem label="任务名称" required>
          <ElInput v-model="taskForm.title" placeholder="请输入任务名称" />
        </ElFormItem>
        <ElFormItem label="所属项目">
          <ElSelect v-model="taskForm.project" placeholder="请选择项目">
            <ElOption label="CRM系统升级" value="CRM系统升级" />
            <ElOption label="移动端APP" value="移动端APP" />
            <ElOption label="数据中心迁移" value="数据中心迁移" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="负责人">
          <ElSelect v-model="taskForm.assignee" placeholder="请选择负责人">
            <ElOption label="张三" value="张三" />
            <ElOption label="李四" value="李四" />
            <ElOption label="王五" value="王五" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="优先级">
          <ElSelect v-model="taskForm.priority">
            <ElOption label="高" value="high" />
            <ElOption label="中" value="medium" />
            <ElOption label="低" value="low" />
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
.task-panel-viewer {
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
.tab-label {
  display: flex;
  align-items: center;
  gap: 4px;
}
.panel-content {
  padding: 12px 16px;
}
.task-table {
  margin-top: 12px;
}
.task-title-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.completed-text {
  text-decoration: line-through;
  color: #999;
}
.assignee-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.overdue {
  color: #f56c6c;
}
.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
