<script setup lang="ts">
/**
 * 任务面板组件 - Task Panel
 *
 * 功能：
 * 1. 首页任务面板
 * 2. 按"全部"、"进行中"、"已超时"分类显示任务
 * 3. 任务统计
 * 4. 任务列表
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NTag,
  NButton,
  NDataTable,
  NSpace,
  NAvatar,
  NTabs,
  NTabPane,
  NEmpty,
  NSpin,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  TimeOutline
} from '@vicons/ionicons5';;
import type { DataTableColumns } from 'naive-ui';
import { getTaskList, getTaskStatistics } from '@/service/api/home';
import type { TaskItem, TaskStatistics } from '@/service/model/home';

defineOptions({ name: 'TaskPanel' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const activeTab = ref('all');
const taskStatistics = ref<TaskStatistics>({
  total: 0,
  ongoing: 0,
  overtime: 0,
  completed: 0
});

const allTasks = ref<TaskItem[]>([]);
const ongoingTasks = ref<TaskItem[]>([]);
const overtimeTasks = ref<TaskItem[]>([]);

// ==================== 列定义 ====================
const columns: DataTableColumns<TaskItem> = [
  {
    title: '任务名称',
    key: 'taskName',
    ellipsis: { tooltip: true },
    render: (row) => {
      const iconName = row.priority === 'high'
        ? 'ion:alert-circle-outline'
        : row.priority === 'medium'
          ? 'ion:time-outline'
          : 'ion:checkmark-circle-outline';
      return h('div', { class: 'task-name-cell' }, [
        h(Icon, { icon: iconName, style: { color: row.priority === 'high' ? '#f5222d' : row.priority === 'medium' ? '#faad14' : '#52c41a' } }),
        h('span', {}, row.taskName)
      ]);
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: (row) => {
      const typeMap: Record<string, 'error' | 'warning' | 'success'> = {
        high: 'error',
        medium: 'warning',
        low: 'success'
      };
      const labelMap: Record<string, string> = {
        high: '高',
        medium: '中',
        low: '低'
      };
      return h(NTag, { type: typeMap[row.priority] || 'success', size: 'small' }, {
        default: () => labelMap[row.priority] || '低'
      });
    }
  },
  {
    title: '负责人',
    key: 'assigneeName',
    width: 100,
    ellipsis: { tooltip: true },
    render: (row) => {
      return h(NSpace, { size: 'small' }, {
        default: () => [
          h(NAvatar, { size: 'small', src: row.assigneeAvatar, round: true }),
          h('span', {}, row.assigneeName || '-')
        ]
      });
    }
  },
  {
    title: '截止时间',
    key: 'dueTime',
    width: 120,
    render: (row) => {
      if (!row.dueTime) return '-';
      const date = new Date(row.dueTime);
      const isOverdue = date < new Date();
      return h('span', {
        style: { color: isOverdue ? '#f5222d' : '#666' }
      }, date.toLocaleDateString());
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row) => {
      return h(NButton, {
        size: 'small',
        type: 'primary',
        text: true,
        onClick: () => handleViewTask(row)
      }, {
        default: () => '查看'
      });
    }
  }
];

// 当前显示的任务列表
const currentTasks = computed(() => {
  switch (activeTab.value) {
    case 'ongoing':
      return ongoingTasks.value;
    case 'overtime':
      return overtimeTasks.value;
    default:
      return allTasks.value;
  }
});

// ==================== 方法 ====================

/** 加载任务数据 */
async function loadTaskData() {
  loading.value = true;
  try {
    const [statisticsRes, tasksRes] = await Promise.allSettled([
      getTaskStatistics(),
      getTaskList()
    ]);

    if (statisticsRes.status === 'fulfilled' && statisticsRes.value) {
      taskStatistics.value = statisticsRes.value as TaskStatistics;
    } else {
      useMockStatistics();
    }

    if (tasksRes.status === 'fulfilled' && tasksRes.value) {
      const tasks = Array.isArray(tasksRes.value) ? tasksRes.value : [];
      allTasks.value = tasks;
      ongoingTasks.value = tasks.filter((t: TaskItem) => t.status === 'ongoing');
      overtimeTasks.value = tasks.filter((t: TaskItem) => {
        if (!t.dueTime) return false;
        return new Date(t.dueTime) < new Date();
      });
    } else {
      useMockTasks();
    }
  } catch (error) {
    console.error('加载任务数据失败:', error);
    useMockStatistics();
    useMockTasks();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟统计数据 */
function useMockStatistics() {
  taskStatistics.value = {
    total: 25,
    ongoing: 15,
    overtime: 3,
    completed: 7
  };
}

/** 使用模拟任务数据 */
function useMockTasks() {
  allTasks.value = [
    {
      id: '1',
      taskName: '完成合同审批流程',
      priority: 'high',
      status: 'ongoing',
      assigneeName: '张三',
      assigneeAvatar: '',
      dueTime: new Date(Date.now() + 86400000 * 2).toISOString()
    },
    {
      id: '2',
      taskName: '更新用户权限配置',
      priority: 'medium',
      status: 'ongoing',
      assigneeName: '李四',
      assigneeAvatar: '',
      dueTime: new Date(Date.now() + 86400000 * 5).toISOString()
    },
    {
      id: '3',
      taskName: '修复系统Bug',
      priority: 'high',
      status: 'ongoing',
      assigneeName: '王五',
      assigneeAvatar: '',
      dueTime: new Date(Date.now() - 86400000).toISOString()
    }
  ];
  ongoingTasks.value = allTasks.value;
  overtimeTasks.value = allTasks.value.filter(t => {
    if (!t.dueTime) return false;
    return new Date(t.dueTime) < new Date();
  });
}

/** 查看任务详情 */
function handleViewTask(task: TaskItem) {
  message.info(`查看任务: ${task.taskName}`);
}

onMounted(() => {
  loadTaskData();
});
</script>

<template>
  <NCard title="我的任务" size="small">
    <template #header-extra>
      <NButton size="tiny" type="primary" text @click="loadTaskData">
        刷新
      </NButton>
    </template>

    <NSpin :show="loading">
      <NGrid :cols="4" :x-gap="12" :y-gap="12" class="mb-4">
        <NGi>
          <NStatistic label="任务总数" :value="taskStatistics.total">
            <template #prefix>
              <NIcon><CheckmarkCircleOutline /></NIcon>
            </template>
          </NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="进行中" :value="taskStatistics.ongoing">
            <template #prefix>
              <NIcon><TimeOutline /></NIcon>
            </template>
          </NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="已超时" :value="taskStatistics.overtime">
            <template #prefix>
              <NIcon><AlertCircleOutline /></NIcon>
            </template>
          </NStatistic>
        </NGi>
        <NGi>
          <NStatistic label="已完成" :value="taskStatistics.completed">
            <template #prefix>
              <NIcon><CheckmarkCircleOutline /></NIcon>
            </template>
          </NStatistic>
        </NGi>
      </NGrid>

      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane name="all" tab="全部">
          <NDataTable
            v-if="allTasks.length > 0"
            :columns="columns"
            :data="allTasks"
            size="small"
            :bordered="false"
            :single-line="false"
          />
          <NEmpty v-else description="暂无任务" />
        </NTabPane>
        <NTabPane name="ongoing" tab="进行中">
          <NDataTable
            v-if="ongoingTasks.length > 0"
            :columns="columns"
            :data="ongoingTasks"
            size="small"
            :bordered="false"
            :single-line="false"
          />
          <NEmpty v-else description="暂无进行中的任务" />
        </NTabPane>
        <NTabPane name="overtime" tab="已超时">
          <NDataTable
            v-if="overtimeTasks.length > 0"
            :columns="columns"
            :data="overtimeTasks"
            size="small"
            :bordered="false"
            :single-line="false"
          />
          <NEmpty v-else description="暂无超时任务" />
        </NTabPane>
      </NTabs>
    </NSpin>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.task-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
