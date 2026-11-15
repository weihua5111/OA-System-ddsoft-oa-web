<script setup lang="ts">
/**
 * 设计管理标签页
 * 功能：项目设计管理页面，包含设计统计、设计阶段进度、设计任务、设计文档、设计评审、设计变更
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  ColorPaletteOutline,
  ConstructOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  HammerOutline,
  PeopleOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';

const message = useMessage();

// ============== Mock 数据 ==============

/** 设计阶段数据 */
const designStages = ref([
  { id: 1, name: '概要设计', progress: 100, status: '已完成', statusType: 'success' as const },
  { id: 2, name: '详细设计', progress: 85, status: '进行中', statusType: 'info' as const },
  { id: 3, name: 'UI设计', progress: 70, status: '进行中', statusType: 'info' as const },
  { id: 4, name: '数据库设计', progress: 90, status: '进行中', statusType: 'info' as const },
  { id: 5, name: '接口设计', progress: 60, status: '进行中', statusType: 'info' as const }
]);

/** 设计任务数据 */
const designTaskList = ref([
  {
    id: 1,
    name: '系统架构概要设计',
    type: '概要设计',
    assignee: '技术部负责人',
    planStart: '2024-07-01',
    planEnd: '2024-07-15',
    status: '已完成',
    progress: 100,
    priority: '高'
  },
  {
    id: 2,
    name: '功能模块详细设计',
    type: '详细设计',
    assignee: '技术部负责人',
    planStart: '2024-07-16',
    planEnd: '2024-08-10',
    status: '进行中',
    progress: 85,
    priority: '高'
  },
  {
    id: 3,
    name: '数据库表结构设计',
    type: '数据库设计',
    assignee: '马三术',
    planStart: '2024-07-20',
    planEnd: '2024-08-05',
    status: '进行中',
    progress: 90,
    priority: '中'
  },
  {
    id: 4,
    name: 'UI界面原型设计',
    type: 'UI设计',
    assignee: '吴佳怡',
    planStart: '2024-07-25',
    planEnd: '2024-08-15',
    status: '进行中',
    progress: 70,
    priority: '中'
  },
  {
    id: 5,
    name: 'API接口规范设计',
    type: '接口设计',
    assignee: '马三术',
    planStart: '2024-08-01',
    planEnd: '2024-08-20',
    status: '进行中',
    progress: 60,
    priority: '高'
  },
  {
    id: 6,
    name: '移动端UI设计',
    type: 'UI设计',
    assignee: '吴佳怡',
    planStart: '2024-08-10',
    planEnd: '2024-08-30',
    status: '待开始',
    progress: 0,
    priority: '低'
  },
  {
    id: 7,
    name: '报表模块设计',
    type: '详细设计',
    assignee: '卜祥辉',
    planStart: '2024-08-15',
    planEnd: '2024-09-05',
    status: '待开始',
    progress: 0,
    priority: '中'
  },
  {
    id: 8,
    name: '权限系统设计',
    type: '详细设计',
    assignee: '技术部负责人',
    planStart: '2024-07-20',
    planEnd: '2024-08-01',
    status: '已延期',
    progress: 75,
    priority: '高'
  }
]);

/** 设计文档数据 */
const designDocList = ref([
  {
    id: 1,
    name: '系统概要设计说明书',
    type: '概要设计',
    version: 'V2.0',
    designer: '技术部负责人',
    reviewStatus: '已通过',
    createdAt: '2024-07-10',
    updatedAt: '2024-07-20'
  },
  {
    id: 2,
    name: '数据库设计文档',
    type: '数据库设计',
    version: 'V1.5',
    designer: '马三术',
    reviewStatus: '评审中',
    createdAt: '2024-07-25',
    updatedAt: '2024-08-10'
  },
  {
    id: 3,
    name: '功能模块详细设计说明书',
    type: '详细设计',
    version: 'V1.2',
    designer: '技术部负责人',
    reviewStatus: '待评审',
    createdAt: '2024-08-01',
    updatedAt: '2024-08-12'
  },
  {
    id: 4,
    name: 'UI设计规范手册',
    type: 'UI设计',
    version: 'V1.0',
    designer: '吴佳怡',
    reviewStatus: '已通过',
    createdAt: '2024-07-28',
    updatedAt: '2024-08-05'
  },
  {
    id: 5,
    name: 'API接口设计文档',
    type: '接口设计',
    version: 'V0.9',
    designer: '马三术',
    reviewStatus: '待评审',
    createdAt: '2024-08-08',
    updatedAt: '2024-08-15'
  },
  {
    id: 6,
    name: '界面原型设计稿',
    type: 'UI设计',
    version: 'V1.1',
    designer: '吴佳怡',
    reviewStatus: '已驳回',
    createdAt: '2024-07-30',
    updatedAt: '2024-08-08'
  },
  {
    id: 7,
    name: '数据字典',
    type: '数据库设计',
    version: 'V1.0',
    designer: '马三术',
    reviewStatus: '已通过',
    createdAt: '2024-07-22',
    updatedAt: '2024-07-28'
  },
  {
    id: 8,
    name: '系统架构图',
    type: '概要设计',
    version: 'V1.0',
    designer: '技术部负责人',
    reviewStatus: '已通过',
    createdAt: '2024-07-05',
    updatedAt: '2024-07-10'
  }
]);

/** 设计评审数据 */
const designReviewList = ref([
  {
    id: 1,
    name: '概要设计评审',
    type: '概要设计',
    reviewer: '技术专家组',
    reviewDate: '2024-07-18',
    status: '已通过',
    score: 92,
    suggestion: '架构设计合理，建议补充容灾方案。'
  },
  {
    id: 2,
    name: '数据库设计评审',
    type: '数据库设计',
    reviewer: 'DBA团队',
    reviewDate: '2024-08-12',
    status: '评审中',
    score: 0,
    suggestion: ''
  },
  {
    id: 3,
    name: 'UI设计评审',
    type: 'UI设计',
    reviewer: '产品部',
    reviewDate: '2024-08-06',
    status: '已驳回',
    score: 75,
    suggestion: '部分页面交互逻辑需要优化，配色方案需调整。'
  },
  {
    id: 4,
    name: '接口设计评审',
    type: '接口设计',
    reviewer: '前后端团队',
    reviewDate: '2024-08-18',
    status: '待评审',
    score: 0,
    suggestion: ''
  },
  {
    id: 5,
    name: '详细设计评审',
    type: '详细设计',
    reviewer: '技术专家组',
    reviewDate: '2024-08-20',
    status: '待评审',
    score: 0,
    suggestion: ''
  }
]);

/** 设计变更数据 */
const designChangeList = ref([
  {
    id: 1,
    changeNo: 'DC-2024-001',
    name: '数据库表结构调整',
    type: '数据库设计',
    reason: '业务需求变更',
    applicant: '技术部负责人',
    changeDate: '2024-07-25',
    status: '已批准'
  },
  {
    id: 2,
    changeNo: 'DC-2024-002',
    name: '登录模块流程优化',
    type: '详细设计',
    reason: '用户体验提升',
    applicant: '吴佳怡',
    changeDate: '2024-08-02',
    status: '已批准'
  },
  {
    id: 3,
    changeNo: 'DC-2024-003',
    name: '首页布局调整',
    type: 'UI设计',
    reason: '客户反馈',
    applicant: '吴佳怡',
    changeDate: '2024-08-10',
    status: '审批中'
  },
  {
    id: 4,
    changeNo: 'DC-2024-004',
    name: '接口参数增加',
    type: '接口设计',
    reason: '新增功能需求',
    applicant: '马三术',
    changeDate: '2024-08-15',
    status: '审批中'
  },
  {
    id: 5,
    changeNo: 'DC-2024-005',
    name: '报表模块新增字段',
    type: '详细设计',
    reason: '客户要求',
    applicant: '卜祥辉',
    changeDate: '2024-08-18',
    status: '待提交'
  }
]);

// ============== 计算属性 ==============

/** 当前子Tab */
const activeTab = ref('task');

/** 设计统计数据 */
const designStats = computed(() => {
  const total = designTaskList.value.length;
  const inProgress = designTaskList.value.filter(t => t.status === '进行中').length;
  const completed = designTaskList.value.filter(t => t.status === '已完成').length;
  const delayed = designTaskList.value.filter(t => t.status === '已延期').length;
  const passedReviews = designReviewList.value.filter(r => r.status === '已通过').length;
  const totalReviews = designReviewList.value.filter(r => r.status !== '待评审').length;
  const reviewPassRate = totalReviews > 0 ? `${Math.round((passedReviews / totalReviews) * 100)}%` : '-';
  const changeCount = designChangeList.value.length;
  return { total, inProgress, completed, delayed, reviewPassRate, changeCount };
});

/** 统计卡片配置 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '设计任务总数',
    value: designStats.value.total,
    unit: '个',
    color: '#1890ff',
    icon: ColorPaletteOutline
  },
  {
    key: 'inProgress',
    label: '进行中',
    value: designStats.value.inProgress,
    unit: '个',
    color: '#1890ff',
    icon: HammerOutline
  },
  {
    key: 'completed',
    label: '已完成',
    value: designStats.value.completed,
    unit: '个',
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'delayed',
    label: '延期',
    value: designStats.value.delayed,
    unit: '个',
    color: '#f5222d',
    icon: AlertCircleOutline
  },
  {
    key: 'reviewPassRate',
    label: '设计评审通过率',
    value: designStats.value.reviewPassRate,
    unit: '',
    color: '#722ed1',
    icon: TrendingUpOutline
  },
  {
    key: 'changeCount',
    label: '设计变更次数',
    value: designStats.value.changeCount,
    unit: '次',
    color: '#fa8c16',
    icon: ConstructOutline
  }
]);

/** 优先级标签类型映射 */
const priorityTagType: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  高: 'error',
  中: 'warning',
  低: 'info'
};

/** 任务状态标签类型映射 */
const taskStatusTagType: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  已完成: 'success',
  进行中: 'info',
  待开始: 'default',
  已延期: 'error'
};

/** 评审状态标签类型映射 */
const reviewStatusTagType: Record<string, 'warning' | 'info' | 'success' | 'error'> = {
  待评审: 'warning',
  评审中: 'info',
  已通过: 'success',
  已驳回: 'error'
};

/** 变更状态标签类型映射 */
const changeStatusTagType: Record<string, 'success' | 'info' | 'warning' | 'default'> = {
  已批准: 'success',
  审批中: 'info',
  待提交: 'warning',
  已驳回: 'error'
};

/** 设计任务列表列定义 */
const taskColumns = [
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
    title: '设计类型',
    key: 'type',
    width: 100
  },
  {
    title: '负责人',
    key: 'assignee',
    width: 100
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
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { type: taskStatusTagType[row.status] || 'default', size: 'small', round: true },
        { default: () => row.status }
      )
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
  }
];

/** 设计文档列表列定义 */
const docColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '文档名称',
    key: 'name',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '文档类型',
    key: 'type',
    width: 100
  },
  {
    title: '版本',
    key: 'version',
    width: 80,
    align: 'center' as const
  },
  {
    title: '设计者',
    key: 'designer',
    width: 100
  },
  {
    title: '评审状态',
    key: 'reviewStatus',
    width: 100,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { type: reviewStatusTagType[row.reviewStatus] || 'default', size: 'small', round: true },
        { default: () => row.reviewStatus }
      )
  },
  {
    title: '创建时间',
    key: 'createdAt',
    width: 120
  },
  {
    title: '更新时间',
    key: 'updatedAt',
    width: 120
  },
  {
    title: '操作',
    key: 'action',
    width: 140,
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
                onClick: () => handleViewDoc(row)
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
                onClick: () => handleDownloadDoc(row)
              },
              {
                icon: () => h(NIcon, { size: 14 }, { default: () => h(DownloadOutline) }),
                default: () => '下载'
              }
            )
          ]
        }
      )
  }
];

/** 设计评审列表列定义 */
const reviewColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '评审名称',
    key: 'name',
    minWidth: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '设计类型',
    key: 'type',
    width: 100
  },
  {
    title: '评审人/组',
    key: 'reviewer',
    width: 120
  },
  {
    title: '评审日期',
    key: 'reviewDate',
    width: 120
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { type: reviewStatusTagType[row.status] || 'default', size: 'small', round: true },
        { default: () => row.status }
      )
  },
  {
    title: '评分',
    key: 'score',
    width: 80,
    align: 'center' as const,
    render: (row: any) => (row.score > 0 ? `${row.score}分` : '-')
  },
  {
    title: '评审意见',
    key: 'suggestion',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: (row: any) => row.suggestion || '-'
  }
];

/** 设计变更列表列定义 */
const changeColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '变更编号',
    key: 'changeNo',
    width: 110
  },
  {
    title: '变更名称',
    key: 'name',
    minWidth: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '设计类型',
    key: 'type',
    width: 100
  },
  {
    title: '变更原因',
    key: 'reason',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '申请人',
    key: 'applicant',
    width: 100
  },
  {
    title: '变更日期',
    key: 'changeDate',
    width: 120
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(
        NTag,
        { type: changeStatusTagType[row.status] || 'default', size: 'small', round: true },
        { default: () => row.status }
      )
  }
];

// ============== 方法 ==============

function handleRefresh() {
  message.info('刷新成功');
}

function handleViewDoc(row: any) {
  message.info(`查看文档：${row.name}`);
}

function handleDownloadDoc(row: any) {
  message.info(`下载文档：${row.name}`);
}
</script>

<template>
  <div class="design-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <div class="title-left">
          <NIcon :component="ColorPaletteOutline" size="20" style="color: #1890ff" aria-hidden="true" />
          <span>设计管理</span>
        </div>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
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

    <!-- 设计阶段进度 -->
    <NCard class="stage-card" size="small">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="ConstructOutline" size="16" style="color: #1890ff" aria-hidden="true" />
            <span class="card-title">设计阶段进度</span>
          </div>
        </div>
      </template>
      <div class="stage-list">
        <div v-for="stage in designStages" :key="stage.id" class="stage-item">
          <div class="stage-header">
            <span class="stage-name">{{ stage.name }}</span>
            <NTag :type="stage.statusType" size="small" round>
              {{ stage.status }}
            </NTag>
          </div>
          <div class="stage-progress">
            <NProgress
              :percentage="stage.progress"
              :show-indicator="false"
              height="8"
              :color="stage.progress === 100 ? '#52c41a' : '#1890ff'"
              rail-color="#e6f4ff"
            />
            <span class="stage-progress-text">{{ stage.progress }}%</span>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 设计内容区 -->
    <NCard class="content-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="DocumentTextOutline" size="16" style="color: #1890ff" aria-hidden="true" />
            <span class="card-title">设计详情</span>
          </div>
          <NTabs v-model:value="activeTab" type="line" size="small" class="design-tabs">
            <NTabPane name="task" tab="设计任务" />
            <NTabPane name="doc" tab="设计文档" />
            <NTabPane name="review" tab="设计评审" />
            <NTabPane name="change" tab="设计变更" />
          </NTabs>
        </div>
      </template>

      <!-- 设计任务 -->
      <div v-show="activeTab === 'task'">
        <NDataTable
          :columns="taskColumns"
          :data="designTaskList"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="{
            pageSize: 10,
            showSizePicker: true,
            pageSizes: [10, 20, 50]
          }"
        />
      </div>

      <!-- 设计文档 -->
      <div v-show="activeTab === 'doc'">
        <NDataTable
          :columns="docColumns"
          :data="designDocList"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="{
            pageSize: 10,
            showSizePicker: true,
            pageSizes: [10, 20, 50]
          }"
        />
      </div>

      <!-- 设计评审 -->
      <div v-show="activeTab === 'review'">
        <NDataTable
          :columns="reviewColumns"
          :data="designReviewList"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="{
            pageSize: 10,
            showSizePicker: true,
            pageSizes: [10, 20, 50]
          }"
        />
      </div>

      <!-- 设计变更 -->
      <div v-show="activeTab === 'change'">
        <NDataTable
          :columns="changeColumns"
          :data="designChangeList"
          :bordered="false"
          :single-line="false"
          size="small"
          :pagination="{
            pageSize: 10,
            showSizePicker: true,
            pageSizes: [10, 20, 50]
          }"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.design-tab {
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

/* 阶段进度卡片 */
.stage-card {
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

/* 设计阶段列表 */
.stage-list {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}

.stage-item {
  padding: 4px;
}

.stage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.stage-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
}

.stage-progress {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stage-progress-text {
  font-size: 12px;
  font-weight: 600;
  color: rgb(var(--primary-color));
  min-width: 36px;
  text-align: right;
}

/* 内容卡片 */
.content-card {
  border-radius: 8px;
}

.design-tabs {
  margin-bottom: 0;
}

.design-tabs :deep(.n-tabs-nav) {
  padding: 0;
}
</style>
