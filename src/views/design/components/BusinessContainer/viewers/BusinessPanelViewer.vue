<script setup lang="ts">
import { computed, ref } from 'vue';
import { Check, Clock, Document } from '@element-plus/icons-vue';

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

interface TaskItem {
  id: number;
  title: string;
  type: string;
  applicant: string;
  createTime: string;
  priority: number;
}

const activeTab = ref('todo');

const todoList = ref<TaskItem[]>([
  {
    id: 1,
    title: '2024年Q2季度预算审批',
    type: '费用报销',
    applicant: '张三',
    createTime: '2024-04-15 09:30',
    priority: 1
  },
  {
    id: 2,
    title: '新员工入职转正申请',
    type: '人事调动',
    applicant: '李四',
    createTime: '2024-04-15 10:15',
    priority: 2
  },
  {
    id: 3,
    title: '办公室设备采购申请',
    type: '采购审批',
    applicant: '王五',
    createTime: '2024-04-15 11:00',
    priority: 3
  },
  { id: 4, title: '客户拜访行程安排', type: '出差申请', applicant: '赵六', createTime: '2024-04-15 14:20', priority: 1 }
]);

const doneList = ref<TaskItem[]>([
  { id: 5, title: '会议室预定申请', type: '行政事务', applicant: '孙七', createTime: '2024-04-14 16:00', priority: 2 },
  { id: 6, title: '年度培训计划审批', type: '培训管理', applicant: '周八', createTime: '2024-04-14 15:30', priority: 1 }
]);

const myList = ref<TaskItem[]>([
  {
    id: 7,
    title: '请假申请（年假5天）',
    type: '请假申请',
    applicant: '当前用户',
    createTime: '2024-04-13 09:00',
    priority: 2
  },
  { id: 8, title: '差旅费用报销', type: '费用报销', applicant: '当前用户', createTime: '2024-04-12 14:30', priority: 1 }
]);

const currentList = computed(() => {
  switch (activeTab.value) {
    case 'todo':
      return todoList.value;
    case 'done':
      return doneList.value;
    case 'my':
      return myList.value;
    default:
      return [];
  }
});

const stats = ref([
  { label: '待办', value: 12, color: '#f5222d' },
  { label: '在办', value: 5, color: '#faad14' },
  { label: '已办', value: 86, color: '#52c41a' },
  { label: '超期', value: 2, color: '#8c8c8c' }
]);

const getPriorityType = (priority: number) => {
  const types = ['', 'danger', 'warning', 'info'];
  return types[priority] || 'info';
};

const getPriorityText = (priority: number) => {
  const texts = ['', '紧急', '重要', '普通'];
  return texts[priority] || '未知';
};

const handleTabChange = (tab: string) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const handleTaskClick = (task: TaskItem) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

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
  <div class="business-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '流程中心' }}</span>
      <div class="header-right">
        <ElButton type="primary" link size="small">发起流程</ElButton>
        <ElButton v-if="builtinMore?.enabled !== false" type="primary" link size="small" @click="handleBuiltinMore">
          {{ builtinMore?.text || '更多' }}
          <i class="el-icon-arrow-right"></i>
        </ElButton>
      </div>
    </div>
    <div class="panel-content">
      <ElTabs v-model="activeTab" @tab-change="handleTabChange">
        <ElTabPane label="待办任务" name="todo">
          <template #label>
            <span class="tab-label">
              待办任务
              <ElBadge :value="todoList.length" :max="99" />
            </span>
          </template>
        </ElTabPane>
        <ElTabPane label="已办任务" name="done">
          <template #label>
            <span class="tab-label">已办任务</span>
          </template>
        </ElTabPane>
        <ElTabPane label="我申请的" name="my">
          <template #label>
            <span class="tab-label">我申请的</span>
          </template>
        </ElTabPane>
      </ElTabs>
      <div class="task-list">
        <div
          v-for="task in currentList"
          :key="task.id"
          class="task-item"
          role="button"
          tabindex="0"
          @click="handleTaskClick(task)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="task-left">
            <div class="task-title">{{ task.title }}</div>
            <div class="task-info">
              <span class="task-type">{{ task.type }}</span>
              <span class="task-applicant">申请人：{{ task.applicant }}</span>
              <span class="task-time">{{ task.createTime }}</span>
            </div>
          </div>
          <div class="task-right">
            <ElTag :type="getPriorityType(task.priority)" size="small">{{ getPriorityText(task.priority) }}</ElTag>
          </div>
        </div>
        <ElEmpty v-if="currentList.length === 0" description="暂无数据" />
      </div>
    </div>
    <div class="panel-footer">
      <div v-for="stat in stats" :key="stat.label" class="stat-card">
        <div class="stat-value" :style="{ color: stat.color }">{{ stat.value }}</div>
        <div class="stat-label">{{ stat.label }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.business-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow: hidden;
  display: flex;
  flex-direction: column;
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
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 16px;
}
.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
}
.panel-content {
  flex: 1;
  padding: 12px 16px;
}
.task-list {
  max-height: 240px;
  overflow-y: auto;
}
.task-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}
.task-item:hover {
  background: #f9fafb;
}
.task-left {
  flex: 1;
  min-width: 0;
}
.task-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.task-info {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
.task-type {
  color: #1890ff;
}
.panel-footer {
  display: flex;
  justify-content: space-around;
  padding: 12px 16px;
  background: #f9fafb;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.stat-card {
  text-align: center;
}
.stat-value {
  font-size: 22px;
  font-weight: 700;
}
.stat-label {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
}
</style>
