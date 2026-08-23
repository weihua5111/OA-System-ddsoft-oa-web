<template>
  <div class="task-panel1-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '任务列表' }}</span>
      <div class="header-actions">
        <el-input v-model="searchKeyword" placeholder="搜索任务" size="small" prefix-icon="Search" style="width: 160px" />
        <el-button size="small" type="primary" @click="openCreate">新建任务</el-button>
      </div>
    </div>
    <div class="panel-content">
      <div class="filter-bar">
        <el-select v-model="projectFilter" placeholder="全部项目" size="small" clearable style="width: 140px">
          <el-option label="CRM系统升级" value="CRM系统升级" />
          <el-option label="移动端APP" value="移动端APP" />
          <el-option label="数据中心迁移" value="数据中心迁移" />
        </el-select>
        <el-select v-model="priorityFilter" placeholder="全部优先级" size="small" clearable style="width: 120px">
          <el-option label="高" value="high" />
          <el-option label="中" value="medium" />
          <el-option label="低" value="low" />
        </el-select>
        <el-checkbox v-model="showDone">显示已完成</el-checkbox>
      </div>
      <div class="task-list">
        <div v-for="task in filteredTasks" :key="task.id" class="task-item" :class="{ completed: task.status === 'done' }">
          <div class="task-checkbox">
            <el-checkbox v-model="task.completed" @change="toggleComplete(task)" />
          </div>
          <div class="task-content">
            <div class="task-header">
              <span class="task-name">{{ task.title }}</span>
              <el-tag :type="getPriorityType(task.priority)" size="small">{{ getPriorityLabel(task.priority) }}</el-tag>
            </div>
            <div class="task-meta">
              <span class="meta-item">
                <el-icon><Folder /></el-icon>
                {{ task.project }}
              </span>
              <span class="meta-item">
                <el-icon><User /></el-icon>
                {{ task.assignee }}
              </span>
              <span class="meta-item" :class="{ overdue: isOverdue(task.dueDate) && !task.completed }">
                <el-icon><Clock /></el-icon>
                {{ task.dueDate }}
              </span>
            </div>
          </div>
          <div class="task-actions">
            <el-button size="small" text @click="editTask(task)">编辑</el-button>
            <el-button size="small" text type="danger" @click="removeTask(task.id)">删除</el-button>
          </div>
        </div>
        <div v-if="filteredTasks.length === 0" class="empty-state">
          <el-icon><List /></el-icon>
          <span>暂无任务</span>
        </div>
      </div>
    </div>
    <el-dialog v-model="showDialog" :title="editingTask ? '编辑任务' : '新建任务'" width="480px">
      <el-form :model="taskForm" label-width="85px">
        <el-form-item label="任务名称" required>
          <el-input v-model="taskForm.title" placeholder="请输入任务名称" />
        </el-form-item>
        <el-form-item label="所属项目">
          <el-select v-model="taskForm.project" style="width: 100%">
            <el-option label="CRM系统升级" value="CRM系统升级" />
            <el-option label="移动端APP" value="移动端APP" />
            <el-option label="数据中心迁移" value="数据中心迁移" />
          </el-select>
        </el-form-item>
        <el-form-item label="负责人">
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
        <el-form-item label="截止日期">
          <el-date-picker v-model="taskForm.dueDate" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item label="任务描述">
          <el-input v-model="taskForm.description" type="textarea" :rows="3" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showDialog = false">取消</el-button>
        <el-button type="primary" @click="saveTask">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { Folder, User, Clock, List } from '@element-plus/icons-vue'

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

const searchKeyword = ref('')
const projectFilter = ref('')
const priorityFilter = ref('')
const showDone = ref(true)
const showDialog = ref(false)
const editingTask = ref<any>(null)

const taskForm = ref({
  title: '',
  project: '',
  assignee: '',
  priority: 'medium',
  dueDate: '',
  description: ''
})

const allTasks = ref([
  { id: 1, title: '实现用户登录注册功能', project: 'CRM系统升级', assignee: '张三', priority: 'high', dueDate: '2026-04-30', status: 'doing', completed: false, description: '包含手机号登录、验证码登录等功能' },
  { id: 2, title: '数据库表结构设计', project: 'CRM系统升级', assignee: '李四', priority: 'high', dueDate: '2026-04-25', status: 'done', completed: true, description: '设计用户表、角色表、权限表等' },
  { id: 3, title: 'iOS端首页UI开发', project: '移动端APP', assignee: '王五', priority: 'medium', dueDate: '2026-05-02', status: 'todo', completed: false, description: '完成iOS端首页界面开发' },
  { id: 4, title: '服务器迁移脚本编写', project: '数据中心迁移', assignee: '赵六', priority: 'high', dueDate: '2026-04-28', status: 'doing', completed: false, description: '编写数据迁移和回滚脚本' },
  { id: 5, title: 'API接口文档编写', project: 'CRM系统升级', assignee: '张三', priority: 'low', dueDate: '2026-05-10', status: 'todo', completed: false, description: '使用Swagger编写接口文档' },
  { id: 6, title: 'Android端用户中心开发', project: '移动端APP', assignee: '李四', priority: 'medium', dueDate: '2026-05-05', status: 'done', completed: true, description: '完成用户中心各页面开发' },
  { id: 7, title: '备份方案设计', project: '数据中心迁移', assignee: '王五', priority: 'medium', dueDate: '2026-04-26', status: 'done', completed: true, description: '设计完整的数据备份和恢复方案' },
  { id: 8, title: '性能测试报告', project: 'CRM系统升级', assignee: '赵六', priority: 'low', dueDate: '2026-05-15', status: 'todo', completed: false, description: '编写系统性能测试报告' },
])

const filteredTasks = computed(() => {
  let result = [...allTasks.value]
  if (!showDone.value) {
    result = result.filter(t => t.status !== 'done')
  }
  if (searchKeyword.value) {
    result = result.filter(t => t.title.includes(searchKeyword.value) || t.project.includes(searchKeyword.value))
  }
  if (projectFilter.value) {
    result = result.filter(t => t.project === projectFilter.value)
  }
  if (priorityFilter.value) {
    result = result.filter(t => t.priority === priorityFilter.value)
  }
  return result
})

function getPriorityType(priority: string) {
  const types: Record<string, string> = { high: 'danger', medium: 'warning', low: 'info' }
  return types[priority] || 'info'
}

function getPriorityLabel(priority: string) {
  const labels: Record<string, string> = { high: '高', medium: '中', low: '低' }
  return labels[priority] || priority
}

function isOverdue(dateStr: string) {
  return new Date(dateStr) < new Date()
}

function toggleComplete(task: any) {
  task.status = task.completed ? 'done' : 'todo'
}

function openCreate() {
  editingTask.value = null
  taskForm.value = { title: '', project: '', assignee: '', priority: 'medium', dueDate: '', description: '' }
  showDialog.value = true
}

function editTask(task: any) {
  editingTask.value = task
  taskForm.value = { ...task }
  showDialog.value = true
}

function removeTask(id: number) {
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
      ...taskForm.value,
      dueDate: dueDate || '',
      status: 'todo',
      completed: false
    })
  }
  showDialog.value = false
}
</script>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.task-panel1-viewer {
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
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.panel-content {
  padding: 12px 16px;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: #f5f7fa;
  border-radius: 4px;
}
.task-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.task-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  transition: box-shadow 0.2s;
}
.task-item:hover {
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}
.task-item.completed {
  background: #fafafa;
}
.task-item.completed .task-name {
  text-decoration: line-through;
  color: #999;
}
.task-content {
  flex: 1;
  min-width: 0;
}
.task-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.task-name {
  font-weight: 500;
  font-size: 14px;
}
.task-meta {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #909399;
}
.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}
.overdue {
  color: #F56C6C;
}
.task-actions {
  display: flex;
  gap: 4px;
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
