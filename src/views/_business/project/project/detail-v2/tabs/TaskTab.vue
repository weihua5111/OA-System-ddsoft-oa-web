<script setup lang="ts">
/**
 * 任务管理标签页
 * 功能：项目任务管理页面，包含任务统计、任务列表、搜索筛选、分页等
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NDataTable,
  NIcon,
  NInput,
  NProgress,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  EyeOutline,
  FilterOutline,
  ListOutline,
  PeopleOutline,
  PlayCircleOutline,
  RefreshOutline,
  SearchOutline,
  TimeOutline,
  TrashOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';

const message = useMessage();
const dialog = useDialog();

// ============== Mock 数据 ==============

/** 任务列表数据 (18条) */
const taskList = ref([
  {
    id: 1,
    name: '项目启动会',
    assignee: '超级用户',
    priority: '高',
    status: '已完成',
    planStart: '2024-06-15',
    planEnd: '2024-06-15',
    actualStart: '2024-06-15',
    actualEnd: '2024-06-15',
    progress: 100,
    stage: '项目启动',
    creator: '超级用户'
  },
  {
    id: 2,
    name: '需求调研与分析',
    assignee: '技术部负责人',
    priority: '高',
    status: '已完成',
    planStart: '2024-06-18',
    planEnd: '2024-07-10',
    actualStart: '2024-06-18',
    actualEnd: '2024-07-12',
    progress: 100,
    stage: '需求调研',
    creator: '超级用户'
  },
  {
    id: 3,
    name: '需求规格说明书编写',
    assignee: '吴佳怡',
    priority: '高',
    status: '已完成',
    planStart: '2024-07-01',
    planEnd: '2024-07-15',
    actualStart: '2024-07-01',
    actualEnd: '2024-07-18',
    progress: 100,
    stage: '需求调研',
    creator: '超级用户'
  },
  {
    id: 4,
    name: '系统架构设计',
    assignee: '技术部负责人',
    priority: '高',
    status: '已完成',
    planStart: '2024-07-15',
    planEnd: '2024-07-30',
    actualStart: '2024-07-16',
    actualEnd: '2024-07-28',
    progress: 100,
    stage: '设计阶段',
    creator: '超级用户'
  },
  {
    id: 5,
    name: '数据库设计',
    assignee: '马三术',
    priority: '中',
    status: '已完成',
    planStart: '2024-07-20',
    planEnd: '2024-08-05',
    actualStart: '2024-07-21',
    actualEnd: '2024-08-03',
    progress: 100,
    stage: '设计阶段',
    creator: '技术部负责人'
  },
  {
    id: 6,
    name: 'UI原型设计',
    assignee: '吴佳怡',
    priority: '中',
    status: '进行中',
    planStart: '2024-07-25',
    planEnd: '2024-08-15',
    actualStart: '2024-07-26',
    actualEnd: '-',
    progress: 75,
    stage: '设计阶段',
    creator: '技术部负责人'
  },
  {
    id: 7,
    name: '用户模块开发',
    assignee: '马三术',
    priority: '高',
    status: '进行中',
    planStart: '2024-08-01',
    planEnd: '2024-08-20',
    actualStart: '2024-08-02',
    actualEnd: '-',
    progress: 60,
    stage: '开发阶段',
    creator: '技术部负责人'
  },
  {
    id: 8,
    name: '权限管理模块开发',
    assignee: '卜祥辉',
    priority: '高',
    status: '进行中',
    planStart: '2024-08-05',
    planEnd: '2024-08-25',
    actualStart: '2024-08-06',
    actualEnd: '-',
    progress: 45,
    stage: '开发阶段',
    creator: '技术部负责人'
  },
  {
    id: 9,
    name: '数据报表模块开发',
    assignee: '卜祥辉',
    priority: '中',
    status: '待开始',
    planStart: '2024-08-20',
    planEnd: '2024-09-10',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '开发阶段',
    creator: '技术部负责人'
  },
  {
    id: 10,
    name: '系统集成模块开发',
    assignee: '马三术',
    priority: '高',
    status: '待开始',
    planStart: '2024-08-25',
    planEnd: '2024-09-20',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '开发阶段',
    creator: '技术部负责人'
  },
  {
    id: 11,
    name: '接口联调测试',
    assignee: '技术部负责人',
    priority: '高',
    status: '待开始',
    planStart: '2024-09-15',
    planEnd: '2024-09-30',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '测试阶段',
    creator: '超级用户'
  },
  {
    id: 12,
    name: '功能测试',
    assignee: '吴佳怡',
    priority: '中',
    status: '待开始',
    planStart: '2024-09-20',
    planEnd: '2024-10-15',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '测试阶段',
    creator: '技术部负责人'
  },
  {
    id: 13,
    name: '性能测试',
    assignee: '马三术',
    priority: '中',
    status: '待开始',
    planStart: '2024-10-01',
    planEnd: '2024-10-10',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '测试阶段',
    creator: '技术部负责人'
  },
  {
    id: 14,
    name: '用户培训',
    assignee: '卜祥辉',
    priority: '低',
    status: '待开始',
    planStart: '2024-10-15',
    planEnd: '2024-10-20',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '上线验收',
    creator: '超级用户'
  },
  {
    id: 15,
    name: '系统上线部署',
    assignee: '技术部负责人',
    priority: '高',
    status: '待开始',
    planStart: '2024-10-20',
    planEnd: '2024-10-25',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '上线验收',
    creator: '超级用户'
  },
  {
    id: 16,
    name: '项目验收',
    assignee: '超级用户',
    priority: '高',
    status: '待开始',
    planStart: '2024-10-28',
    planEnd: '2024-11-01',
    actualStart: '-',
    actualEnd: '-',
    progress: 0,
    stage: '上线验收',
    creator: '超级用户'
  },
  {
    id: 17,
    name: '前端页面开发',
    assignee: '吴佳怡',
    priority: '高',
    status: '已逾期',
    planStart: '2024-07-28',
    planEnd: '2024-08-18',
    actualStart: '2024-08-01',
    actualEnd: '-',
    progress: 50,
    stage: '开发阶段',
    creator: '技术部负责人'
  },
  {
    id: 18,
    name: '技术方案评审',
    assignee: '超级用户',
    priority: '中',
    status: '已完成',
    planStart: '2024-07-30',
    planEnd: '2024-08-02',
    actualStart: '2024-07-30',
    actualEnd: '2024-08-01',
    progress: 100,
    stage: '设计阶段',
    creator: '超级用户'
  }
]);

// ============== 状态 ==============

/** 当前子Tab */
const activeTab = ref('all');

/** 搜索关键词 */
const searchKeyword = ref('');

/** 阶段筛选 */
const stageFilter = ref<string | null>(null);

/** 阶段选项 */
const stageOptions = [
  { label: '全部阶段', value: null },
  { label: '项目启动', value: '项目启动' },
  { label: '需求调研', value: '需求调研' },
  { label: '设计阶段', value: '设计阶段' },
  { label: '开发阶段', value: '开发阶段' },
  { label: '测试阶段', value: '测试阶段' },
  { label: '上线验收', value: '上线验收' }
];

/** 选中的任务ID */
const checkedRowKeys = ref<string[]>([]);

// ============== 计算属性 ==============

/** 任务统计数据 */
const taskStats = computed(() => {
  const list = taskList.value;
  const total = list.length;
  const pending = list.filter(t => t.status === '待开始').length;
  const inProgress = list.filter(t => t.status === '进行中').length;
  const completed = list.filter(t => t.status === '已完成').length;
  const overdue = list.filter(t => t.status === '已逾期').length;
  const completionRate = total > 0 ? `${Math.round((completed / total) * 100)}%` : '0%';
  return { total, pending, inProgress, completed, overdue, completionRate };
});

/** 统计卡片配置 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '总任务',
    value: taskStats.value.total,
    unit: '个',
    color: '#1890ff',
    icon: ListOutline
  },
  {
    key: 'pending',
    label: '待开始',
    value: taskStats.value.pending,
    unit: '个',
    color: '#8c8c8c',
    icon: TimeOutline
  },
  {
    key: 'inProgress',
    label: '进行中',
    value: taskStats.value.inProgress,
    unit: '个',
    color: '#1890ff',
    icon: PlayCircleOutline
  },
  {
    key: 'completed',
    label: '已完成',
    value: taskStats.value.completed,
    unit: '个',
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'overdue',
    label: '已逾期',
    value: taskStats.value.overdue,
    unit: '个',
    color: '#f5222d',
    icon: AlertCircleOutline
  },
  {
    key: 'completionRate',
    label: '任务完成率',
    value: taskStats.value.completionRate,
    unit: '',
    color: '#722ed1',
    icon: TrendingUpOutline
  }
]);

/** 优先级标签类型映射 */
const priorityTagType: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  高: 'error',
  中: 'warning',
  低: 'info'
};

/** 状态标签类型映射 */
const statusTagType: Record<string, 'default' | 'info' | 'success' | 'error'> = {
  待开始: 'default',
  进行中: 'info',
  已完成: 'success',
  已逾期: 'error'
};

/** 过滤后的任务列表 */
const filteredTaskList = computed(() => {
  let list = taskList.value;

  // 子Tab过滤
  if (activeTab.value === 'mine') {
    list = list.filter(t => t.assignee === '超级用户' || t.assignee === '技术部负责人');
  } else if (activeTab.value === 'created') {
    list = list.filter(t => t.creator === '超级用户');
  } else if (activeTab.value === 'overdue') {
    list = list.filter(t => t.status === '已逾期');
  }

  // 搜索关键词过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(t => t.name.toLowerCase().includes(keyword) || t.assignee.toLowerCase().includes(keyword));
  }

  // 阶段筛选
  if (stageFilter.value) {
    list = list.filter(t => t.stage === stageFilter.value);
  }

  return list;
});

/** 任务列表列定义 */
const taskColumns = [
  {
    type: 'selection' as const,
    width: 50
  },
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '任务名称',
    key: 'name',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '负责人',
    key: 'assignee',
    width: 100
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { type: priorityTagType[row.priority] || 'default', size: 'small', round: true },
        { default: () => row.priority }
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { type: statusTagType[row.status] || 'default', size: 'small', round: true },
        { default: () => row.status }
      )
  },
  {
    title: '计划开始',
    key: 'planStart',
    width: 110
  },
  {
    title: '计划结束',
    key: 'planEnd',
    width: 110
  },
  {
    title: '实际开始',
    key: 'actualStart',
    width: 110
  },
  {
    title: '实际结束',
    key: 'actualEnd',
    width: 110
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render: (row: any) =>
      h(NProgress, {
        percentage: row.progress,
        'show-indicator': true,
        height: 6,
        color: row.progress === 100 ? '#52c41a' : '#1890ff',
        'rail-color': '#e6f4ff'
      })
  },
  {
    title: '所属阶段',
    key: 'stage',
    width: 100
  },
  {
    title: '操作',
    key: 'action',
    width: 120,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'primary',
                onClick: () => handleViewTask(row)
              },
              {
                icon: () => h(NIcon, { size: 14 }, { default: () => h(EyeOutline) }),
                default: () => '查看'
              }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'primary',
                onClick: () => handleEditTask(row)
              },
              {
                icon: () => h(NIcon, { size: 14 }, { default: () => h(CreateOutline) }),
                default: () => '编辑'
              }
            )
          ]
        }
      )
  }
];

// ============== 方法 ==============

function handleRefresh() {
  message.info('刷新成功');
}

function handleAddTask() {
  message.info('新建任务');
}

function handleViewTask(row: any) {
  message.info(`查看任务：${row.name}`);
}

function handleEditTask(row: any) {
  message.info(`编辑任务：${row.name}`);
}

function handleBatchDelete() {
  if (checkedRowKeys.value.length === 0) {
    message.warning('请先选择要删除的任务');
    return;
  }
  dialog.warning({
    title: '确认删除',
    content: `确定要删除选中的 ${checkedRowKeys.value.length} 个任务吗？`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      message.success('删除成功');
      checkedRowKeys.value = [];
    }
  });
}

function handleSearch() {
  message.info('搜索中...');
}

function handleReset() {
  searchKeyword.value = '';
  stageFilter.value = null;
  message.info('已重置筛选条件');
}
</script>

<template>
  <div class="task-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <div class="title-left">
          <NIcon :component="ListOutline" size="20" style="color: #1890ff" aria-hidden="true" />
          <span>任务管理</span>
        </div>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" type="primary" @click="handleAddTask">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新建任务
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div v-for="card in statCards" :key="card.key" class="stat-card">
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value">
            <span class="stat-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span v-if="card.unit" class="stat-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 任务列表卡片 -->
    <NCard class="task-list-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="ListOutline" size="16" style="color: #1890ff" aria-hidden="true" />
            <span class="card-title">任务列表</span>
          </div>
          <NTabs v-model:value="activeTab" type="line" size="small" class="task-tabs">
            <NTabPane name="all" tab="全部任务" />
            <NTabPane name="mine" tab="我的任务" />
            <NTabPane name="created" tab="我创建的" />
            <NTabPane name="overdue" tab="已逾期" />
          </NTabs>
        </div>
      </template>

      <!-- 操作栏 -->
      <div class="toolbar">
        <NSpace size="small" align="center">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索任务名称/负责人"
            clearable
            size="small"
            style="width: 220px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" size="16" aria-hidden="true" />
            </template>
          </NInput>

          <NSelect
            v-model:value="stageFilter"
            :options="stageOptions"
            placeholder="所属阶段"
            size="small"
            style="width: 140px"
            clearable
          />

          <NButton size="small" @click="handleSearch">
            <template #icon>
              <NIcon :component="FilterOutline" aria-hidden="true" />
            </template>
            筛选
          </NButton>

          <NButton size="small" quaternary @click="handleReset">重置</NButton>
        </NSpace>

        <NSpace size="small">
          <NButton
            size="small"
            type="error"
            quaternary
            :disabled="checkedRowKeys.length === 0"
            @click="handleBatchDelete"
          >
            <template #icon>
              <NIcon :component="TrashOutline" aria-hidden="true" />
            </template>
            批量删除
          </NButton>
        </NSpace>
      </div>

      <!-- 任务表格 -->
      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="taskColumns"
        :data="filteredTaskList"
        :bordered="false"
        :single-line="false"
        size="small"
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
      />
    </NCard>
  </div>
</template>

<style scoped>
.task-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 页面头部 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
}

.page-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.title-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 14px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.stat-card-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
  color: var(--text-3);
}

/* 任务列表卡片 */
.task-list-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.task-tabs {
  margin-bottom: 0;
}

.task-tabs :deep(.n-tabs-nav) {
  padding: 0;
}

/* 操作栏 */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  background: #fafbfc;
}
</style>
