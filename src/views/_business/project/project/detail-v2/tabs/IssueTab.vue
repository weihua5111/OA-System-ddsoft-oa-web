<script setup lang="ts">
/**
 * 问题管理标签页
 * 功能：项目问题管理页面，包含问题统计、问题列表、问题详情
 */
import { ref, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NTag,
  NDataTable,
  NSpace,
  NDrawer,
  NDrawerContent,
  NDrawerHeader,
  NDrawerBody,
  NDrawerFooter,
  NTabs,
  NTabPane,
  useMessage,
  useDialog
} from 'naive-ui';
import {
  BugOutline,
  AlertCircleOutline,
  EyeOutline,
  AddOutline,
  RefreshOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  PeopleOutline,
  ChatbubbleEllipsesOutline,
  AttachOutline,
  CloseCircleOutline
} from '@vicons/ionicons5';

// Mock数据
import { issueList } from '../mock';

const message = useMessage();
const dialog = useDialog();

/** 当前子Tab */
const activeTab = ref('all');

/** 问题详情抽屉状态 */
const showDetailDrawer = ref(false);

/** 当前查看的问题 */
const currentIssue = ref<any>(null);

/**
 * 优先级标签类型映射
 * 高-error红色、中-warning橙色、低-info蓝色
 */
const priorityTagType: Record<string, { type: 'error' | 'warning' | 'info' | 'default'; color: string }> = {
  '高': { type: 'error', color: '#f5222d' },
  '中': { type: 'warning', color: '#faad14' },
  '低': { type: 'info', color: '#1890ff' }
};

/**
 * 状态标签类型映射
 * 待处理-default、处理中-info、已解决-success、已关闭-default
 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'default'> = {
  '待处理': 'default',
  '处理中': 'info',
  '已解决': 'success',
  '已关闭': 'default'
};

/** 问题统计数据 */
const issueStats = computed(() => {
  const list = issueList;
  const pending = list.filter((i: any) => i.status === '待处理').length;
  const processing = list.filter((i: any) => i.status === '处理中').length;
  const resolved = list.filter((i: any) => i.status === '已解决').length;
  const closed = list.filter((i: any) => i.status === '已关闭').length;
  // 模拟平均处理时长
  const avgDuration = '3.2天';
  return {
    total: list.length,
    pending,
    processing,
    resolved,
    closed,
    avgDuration
  };
});

/** 统计卡片配置 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '问题总数',
    value: issueStats.value.total,
    unit: '个',
    color: '#1890ff',
    icon: BugOutline
  },
  {
    key: 'pending',
    label: '待处理',
    value: issueStats.value.pending,
    unit: '个',
    color: '#faad14',
    icon: TimeOutline
  },
  {
    key: 'processing',
    label: '处理中',
    value: issueStats.value.processing,
    unit: '个',
    color: '#1890ff',
    icon: ChatbubbleEllipsesOutline
  },
  {
    key: 'resolved',
    label: '已解决',
    value: issueStats.value.resolved,
    unit: '个',
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'closed',
    label: '已关闭',
    value: issueStats.value.closed,
    unit: '个',
    color: '#8c8c8c',
    icon: CloseCircleOutline
  },
  {
    key: 'avgDuration',
    label: '平均处理时长',
    value: issueStats.value.avgDuration,
    unit: '',
    color: '#722ed1',
    icon: TimeOutline
  }
]);

/** 过滤后的问题列表 */
const filteredIssueList = computed(() => {
  if (activeTab.value === 'all') {
    return issueList;
  } else if (activeTab.value === 'mine') {
    // 我的问题 - 我是处理人
    return issueList.filter((item: any) => item.handler === '维修组' || item.handler === '开发组');
  } else if (activeTab.value === 'reported') {
    // 我提出的
    return issueList.filter((item: any) => item.reporter === '质检员' || item.reporter === '测试员');
  }
  return issueList;
});

/** 问题列表列定义 */
const issueColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '问题标题',
    key: 'title',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '问题类型',
    key: 'type',
    width: 120
  },
  {
    title: '优先级',
    key: 'level',
    width: 80,
    align: 'center' as const,
    render: (row: any) => {
      const priorityInfo = priorityTagType[row.level] || { type: 'default', color: '#999' };
      return h(
        NTag,
        { type: priorityInfo.type as any, size: 'small', round: true },
        { default: () => row.level }
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) => h(
      NTag,
      { type: statusTagType[row.status] || 'default', size: 'small' },
      { default: () => row.status }
    )
  },
  {
    title: '提出人',
    key: 'reporter',
    width: 100
  },
  {
    title: '处理人',
    key: 'handler',
    width: 100
  },
  {
    title: '创建时间',
    key: 'createdAt',
    width: 120
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 120
  },
  {
    title: '操作',
    key: 'action',
    width: 80,
    align: 'center' as const,
    render: (row: any) => h(
      NButton,
      {
        size: 'tiny',
        quaternary: true,
        type: 'primary',
        onClick: () => handleViewDetail(row)
      },
      {
        icon: () => h(NIcon, { size: 14 }, { default: () => h(EyeOutline) }),
        default: () => '查看'
      }
    )
  }
];

/** 模拟处理过程数据 */
const mockProcessRecords = [
  { id: 1, time: '2024-09-15 10:30', operator: '质检员', action: '创建问题', content: '电机运行时出现异常异响，需要检查。' },
  { id: 2, time: '2024-09-15 14:20', operator: '维修组', action: '开始处理', content: '已安排技术人员现场检查。' },
  { id: 3, time: '2024-09-16 09:15', operator: '维修组', action: '问题诊断', content: '初步诊断为轴承磨损，需要更换轴承。' },
  { id: 4, time: '2024-09-17 16:00', operator: '维修组', action: '处理中', content: '已订购配件，预计明天到货后更换。' }
];

/** 模拟附件数据 */
const mockAttachments = [
  { id: 1, name: '电机异响检测报告.pdf', size: '2.3MB', type: 'pdf' },
  { id: 2, name: '现场照片.jpg', size: '1.5MB', type: 'image' }
];

/** 查看问题详情 */
function handleViewDetail(row: any) {
  currentIssue.value = row;
  showDetailDrawer.value = true;
}

/** 新增问题 */
function handleAddIssue() {
  message.info('新增问题');
}

/** 刷新数据 */
function handleRefresh() {
  message.info('刷新成功');
}

/** 关闭抽屉 */
function handleCloseDrawer() {
  showDetailDrawer.value = false;
}

/** 处理问题 */
function handleProcess() {
  message.success('已开始处理问题');
  showDetailDrawer.value = false;
}

/** 关闭问题 */
function handleClose() {
  dialog.warning({
    title: '确认关闭',
    content: '确定要关闭此问题吗？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      message.success('问题已关闭');
      showDetailDrawer.value = false;
    }
  });
}
</script>

<template>
  <div class="issue-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <div class="title-left">
          <NIcon :component="BugOutline" size="20" style="color: #1890ff;" aria-hidden="true" />
          <span>问题管理</span>
        </div>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" type="primary" @click="handleAddIssue">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新增问题
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-card"
      >
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value">
            <span class="stat-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span class="stat-unit" v-if="card.unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 问题列表卡片 -->
    <NCard class="issue-list-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="AlertCircleOutline" size="16" style="color: #1890ff;" aria-hidden="true" />
            <span class="card-title">问题列表</span>
          </div>
          <NTabs v-model:value="activeTab" type="line" size="small" class="issue-tabs">
            <NTabPane name="all" tab="全部问题" />
            <NTabPane name="mine" tab="我的问题" />
            <NTabPane name="reported" tab="我提出的" />
          </NTabs>
        </div>
      </template>
      <NDataTable
        :columns="issueColumns"
        :data="filteredIssueList"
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

    <!-- 问题详情抽屉 -->
    <NDrawer
      v-model:show="showDetailDrawer"
      :width="480"
      placement="right"
      @after-hide="handleCloseDrawer"
    >
      <NDrawerContent>
        <NDrawerHeader>
          <div class="drawer-header">
            <NIcon :component="BugOutline" size="18" style="color: #1890ff;" aria-hidden="true" />
            <span>问题详情</span>
          </div>
        </NDrawerHeader>
        <NDrawerBody>
          <div v-if="currentIssue" class="issue-detail">
            <!-- 问题基本信息 -->
            <div class="detail-section">
              <div class="section-title">基本信息</div>
              <div class="detail-form">
                <div class="detail-item">
                  <span class="detail-label">问题标题</span>
                  <span class="detail-value">{{ currentIssue.title }}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">问题类型</span>
                  <span class="detail-value">{{ currentIssue.type }}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">优先级</span>
                  <NTag :type="priorityTagType[currentIssue.level]?.type || 'default'" size="small" round>
                    {{ currentIssue.level }}
                  </NTag>
                </div>
                <div class="detail-item">
                  <span class="detail-label">状态</span>
                  <NTag :type="statusTagType[currentIssue.status] || 'default'" size="small">
                    {{ currentIssue.status }}
                  </NTag>
                </div>
                <div class="detail-item">
                  <span class="detail-label">提出人</span>
                  <span class="detail-value">{{ currentIssue.reporter }}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">处理人</span>
                  <span class="detail-value">{{ currentIssue.handler }}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">创建时间</span>
                  <span class="detail-value">{{ currentIssue.createdAt }}</span>
                </div>
                <div class="detail-item">
                  <span class="detail-label">截止时间</span>
                  <span class="detail-value">{{ currentIssue.deadline }}</span>
                </div>
              </div>
            </div>

            <!-- 问题描述 -->
            <div class="detail-section">
              <div class="section-title">
                <NIcon :component="ChatbubbleEllipsesOutline" size="14" aria-hidden="true" />
                <span>问题描述</span>
              </div>
              <div class="detail-desc">
                {{ currentIssue.title }}详细描述：经现场检查发现，设备在运行过程中存在异常情况，需要相关部门尽快处理，确保项目进度不受影响。
              </div>
            </div>

            <!-- 处理过程 -->
            <div class="detail-section">
              <div class="section-title">
                <NIcon :component="TimeOutline" size="14" aria-hidden="true" />
                <span>处理过程</span>
              </div>
              <div class="process-timeline">
                <div
                  v-for="(record, index) in mockProcessRecords"
                  :key="record.id"
                  class="timeline-item"
                  :class="{ 'is-last': index === mockProcessRecords.length - 1 }"
                >
                  <div class="timeline-dot"></div>
                  <div class="timeline-content">
                    <div class="timeline-header">
                      <span class="timeline-action">{{ record.action }}</span>
                      <span class="timeline-time">{{ record.time }}</span>
                    </div>
                    <div class="timeline-operator">
                      <NIcon :component="PeopleOutline" size="12" aria-hidden="true" />
                      {{ record.operator }}
                    </div>
                    <div class="timeline-text">{{ record.content }}</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 附件 -->
            <div class="detail-section">
              <div class="section-title">
                <NIcon :component="AttachOutline" size="14" aria-hidden="true" />
                <span>附件 ({{ mockAttachments.length }})</span>
              </div>
              <div class="attachment-list">
                <div
                  v-for="file in mockAttachments"
                  :key="file.id"
                  class="attachment-item"
                >
                  <div class="attachment-icon">
                    <NIcon :component="AttachOutline" size="16" aria-hidden="true" />
                  </div>
                  <div class="attachment-info">
                    <div class="attachment-name">{{ file.name }}</div>
                    <div class="attachment-size">{{ file.size }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </NDrawerBody>
        <NDrawerFooter>
          <NSpace justify="end">
            <NButton @click="handleClose">关闭问题</NButton>
            <NButton type="primary" @click="handleProcess">处理问题</NButton>
          </NSpace>
        </NDrawerFooter>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.issue-tab {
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
  border: 1px solid #e8ecf0;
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
  color: #1f2937;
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
  border: 1px solid #e8ecf0;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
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
  color: #6b7280;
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
  color: #9ca3af;
}

/* 问题列表卡片 */
.issue-list-card {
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
  color: #1f2937;
}

.issue-tabs {
  margin-bottom: 0;
}

.issue-tabs :deep(.n-tabs-nav) {
  padding: 0;
}

/* 抽屉样式 */
.drawer-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.issue-detail {
  padding: 4px 0;
}

.detail-section {
  margin-bottom: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.detail-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px 16px;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: 12px;
  color: #6b7280;
}

.detail-value {
  font-size: 13px;
  color: #1f2937;
  font-weight: 500;
}

.detail-desc {
  font-size: 13px;
  color: #374151;
  line-height: 1.6;
  padding: 12px;
  background: #f9fafb;
  border-radius: 6px;
}

/* 处理过程时间线 */
.process-timeline {
  position: relative;
  padding-left: 8px;
}

.timeline-item {
  position: relative;
  padding-left: 20px;
  padding-bottom: 16px;
}

.timeline-item.is-last {
  padding-bottom: 0;
}

.timeline-item::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 6px;
  bottom: -4px;
  width: 2px;
  background: #e8ecf0;
}

.timeline-item.is-last::before {
  display: none;
}

.timeline-dot {
  position: absolute;
  left: 0;
  top: 4px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #1890ff;
  border: 2px solid #fff;
  box-shadow: 0 0 0 2px #1890ff40;
}

.timeline-content {
  background: #f9fafb;
  border-radius: 6px;
  padding: 10px 12px;
}

.timeline-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.timeline-action {
  font-size: 13px;
  font-weight: 600;
  color: #1f2937;
}

.timeline-time {
  font-size: 11px;
  color: #9ca3af;
}

.timeline-operator {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 6px;
}

.timeline-text {
  font-size: 12px;
  color: #374151;
  line-height: 1.5;
}

/* 附件列表 */
.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: #f9fafb;
  border: 1px solid #e8ecf0;
  border-radius: 6px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.attachment-item:hover {
  border-color: #1890ff;
  background: #f5f9ff;
}

.attachment-icon {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #e6f4ff;
  color: #1890ff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.attachment-info {
  flex: 1;
  min-width: 0;
}

.attachment-name {
  font-size: 13px;
  color: #1f2937;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.attachment-size {
  font-size: 11px;
  color: #9ca3af;
  margin-top: 2px;
}
</style>
