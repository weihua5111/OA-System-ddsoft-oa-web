<template>
  <div class="task-panel3-viewer">
    <!-- 20260428-显示内置标题：根据配置控制标题栏显示，showBuiltinTitle不为false时才显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '任务面板' }}</span>
      <div class="header-actions">
        <el-button size="small" type="primary" @click="showCreate = true">新建任务</el-button>
        <el-button
          v-if="builtinMore?.enabled !== false"
          type="primary"
          link
          size="small"
          @click="handleBuiltinMore"
        >{{ builtinMore?.text || '更多' }}<i class="el-icon-arrow-right"></i></el-button>
      </div>
    </div>
    <div class="panel-content">
      <div class="task-list">
        <div v-for="task in allTasks" :key="task.id" class="task-item">
          <div class="task-priority" :class="'priority-' + task.priority">
            <el-tag v-if="task.priority === 'high'" type="danger" size="small" effect="dark">高</el-tag>
            <el-tag v-else-if="task.priority === 'medium'" type="warning" size="small">中</el-tag>
            <el-tag v-else type="info" size="small">低</el-tag>
          </div>
          <div class="task-info">
            <div class="task-title">{{ task.title }}</div>
            <div class="task-meta">
              <span class="task-project">{{ task.project }}</span>
              <span class="task-date" :class="{ overdue: isOverdue(task.dueDate) }">
                <el-icon><Clock /></el-icon>
                {{ task.dueDate }}
              </span>
            </div>
          </div>
          <div class="task-assignee">
            <el-avatar :size="28" :style="{ background: getAssigneeColor(task.assignee) }">
              {{ task.assignee[0] }}
            </el-avatar>
          </div>
          <div class="task-status" :class="'status-' + task.status">
            <el-tag :type="getStatusType(task.status)" size="small">{{ getStatusLabel(task.status) }}</el-tag>
          </div>
          <div class="task-actions">
            <el-dropdown trigger="click">
              <el-button size="small" text>...</el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item @click="editTask(task)">编辑</el-dropdown-item>
                  <el-dropdown-item @click="deleteTask(task.id)">删除</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>
        <div v-if="allTasks.length === 0" class="empty-list">
          <el-icon><DocumentDelete /></el-icon>
          <span>暂无任务</span>
        </div>
      </div>
    </div>
    <el-dialog v-model="showCreate" :title="editingTask ? '编辑任务' : '新建任务'" width="480px">
      <el-form :model="taskForm" label-width="85px">
        <el-form-item label="任务标题" required>
          <el-input v-model="taskForm.title" placeholder="请输入任务标题" />
        </el-form-item>
        <el-form-item label="所属部门">
          <el-select v-model="taskForm.project" style="width: 100%">
            <el-option label="CRM客户" value="CRM客户" />
            <el-option label="活动APP" value="活动APP" />
            <el-option label="后勤行政" value="后勤行政" />
          </el-select>
        </el-form-item>
        <el-form-item label="执行人员">
          <el-select v-model="taskForm.assignee" style="width: 100%">
            <el-option label="张三" value="张三" />
            <el-option label="李四" value="李四" />
            <el-option label="王五" value="王五" />
            <el-option label="赵六" value="赵六" />
          </el-select>
        </el-form-item>
        <el-form-item label="优先级">
          <el-select v-model="taskForm.priority">
            <el-option label="高" value="high" />
            <el-option label="中" value="medium" />
            <el-option label="低" value="low" />
          </el-select>
        </el-form-item>
        <el-form-item label="任务状态">
          <el-select v-model="taskForm.status">
            <el-option label="待办" value="todo" />
            <el-option label="进行中" value="doing" />
            <el-option label="已完成" value="done" />
          </el-select>
        </el-form-item>
        <el-form-item label="截止日期">
          <el-date-picker v-model="taskForm.dueDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="任务描述">
          <el-input v-model="taskForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCreate = false">取消</el-button>
        <el-button type="primary" @click="saveTask">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Clock, DocumentDelete } from '@element-plus/icons-vue'

// 20260429-支持动态标题配置
withDefaults(defineProps<{
  showBuiltinTitle?: boolean
  builtinTitle?: string
  builtinMore?: {
    enabled?: boolean
    text?: string
    url?: string
    openMode?: 'modal' | 'newWindow'
    modalSize?: {
      sizeMode?: 'default' | 'custom'
      width?: number
      height?: number
    }
  }
}>(), {
  showBuiltinTitle: true,
  builtinMore: () => ({ enabled: true })
})

const showCreate = ref(false)
const editingTask = ref<any>(null)

const taskForm = ref({
  title: '',
  project: '',
  assignee: '',
  priority: 'medium',
  status: 'todo',
  dueDate: '',
  description: ''
})

const colors: Record<string, string> = {
  '张三': '#409EFF', '李四': '#67C23A', '王五': '#E6A23C', '赵六': '#909399'
}

const allTasks = ref([
  { id: 1, title: '开发部门API对接', project: 'CRM客户', assignee: '张三', priority: 'high', status: 'doing', dueDate: '2026-04-30', description: '实现相关接口' },
  { id: 2, title: '备份数据脚本', project: 'CRM客户', assignee: '李四', priority: 'high', status: 'done', dueDate: '2026-04-25', description: '备份脚本开发' },
  { id: 3, title: 'iOS端审核上线', project: '活动APP', assignee: '王五', priority: 'medium', status: 'todo', dueDate: '2026-05-02', description: '端审核上线' },
  { id: 4, title: '财务报销标准', project: '后勤行政', assignee: '赵六', priority: 'high', status: 'doing', dueDate: '2026-04-28', description: '报销标准准备' },
])

function getAssigneeColor(name: string) {
  return colors[name] || '#409EFF'
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date()
}

function getStatusType(status: string) {
  const types: Record<string, string> = { todo: 'warning', doing: 'primary', done: 'success' }
  return types[status] || 'info'
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = { todo: '待办', doing: '进行中', done: '已完成' }
  return labels[status] || status
}

function editTask(task: any) {
  editingTask.value = task
  taskForm.value = { ...task }
  showCreate.value = true
}

function deleteTask(id: number) {
  allTasks.value = allTasks.value.filter(t => t.id !== id)
}

function saveTask() {
  if (!taskForm.value.title) return
  const dueDate = taskForm.value.dueDate instanceof Date ? taskForm.value.dueDate.toISOString().split('T')[0] : taskForm.value.dueDate
  if (editingTask.value) {
    Object.assign(editingTask.value, taskForm.value, { dueDate })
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
    })
  }
  showCreate.value = false
  editingTask.value = null
}

// 20260429-更多按钮点击处理
const handleBuiltinMore = () => {
  if (builtinMore?.url) {
    if (builtinMore?.openMode === 'newWindow') {
      window.open(builtinMore.url, '_blank')
    } else {
      console.log('跳转至:', builtinMore.url)
    }
  } else {
    console.log('更多按钮点击')
  }
}
</script>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.task-panel3-viewer {
  width: 100%;
  min-height: 100%;
  background: #fff;
  overflow-y: auto;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;
}
.title {
  font-weight: 600;
  font-size: 16px;
  color: #333;
}
.panel-content {
  padding: 12px 16px;
}
.task-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.task-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #f9fafb;
  transition: all 0.2s;
}
.task-item:hover {
  background: #f0f2f5;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}
.task-priority {
  flex-shrink: 0;
}
.task-info {
  flex: 1;
  min-width: 0;
}
.task-title {
  font-weight: 500;
  font-size: 14px;
  color: #333;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.task-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #909399;
}
.task-date {
  display: flex;
  align-items: center;
  gap: 2px;
}
.task-date.overdue {
  color: #F56C6C;
}
.task-assignee {
  flex-shrink: 0;
}
.task-status {
  flex-shrink: 0;
}
.task-actions {
  flex-shrink: 0;
}
.empty-list {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px;
  color: #c0c4cc;
}
.empty-list .el-icon {
  font-size: 48px;
  margin-bottom: 12px;
}
</style>