<script setup lang="ts">
/**
 * 投标管理标签页
 * 功能：投标保证金管理页面
 */
import { ref, h } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NDataTable,
  NTag,
  NButton,
  NIcon,
  NInput,
  NSpace,
  NDropdown,
  NSteps,
  NStep,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  SearchOutline,
  ChevronDownOutline,
  FilterOutline,
  CashOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// Mock数据
import { biddingList, biddingStats } from '../mock';

const message = useMessage();

/** 搜索关键词 */
const searchKeyword = ref('');

/** 状态筛选 */
const statusFilter = ref('全部');

/** 状态筛选选项 */
const statusOptions = [
  { label: '全部', key: '全部' },
  { label: '已退还', key: '已退还' },
  { label: '未退还', key: '未退还' },
  { label: '逾期未退', key: '逾期未退' },
  { label: '已转履约', key: '已转履约' }
];

/**
 * 扩展投标保证金列表数据（补充表格所需字段）
 */
const expandedBiddingList = ref([
  {
    id: 1,
    index: 1,
    processFlow: '投标保证金',
    processStep: '退还申请',
    no: '投标保证金-20240607-0001',
    customer: '成都云链技术有限公司',
    project: '云链智慧园区项目',
    amount: 100000,
    submitDate: '2024-04-25',
    dueDate: '2024-06-25',
    applicant: '超级用户',
    refundedAmount: 100000,
    transferredAmount: 0,
    unrefundedAmount: 0,
    status: '已退还'
  },
  {
    id: 2,
    index: 2,
    processFlow: '投标保证金',
    processStep: '待退还',
    no: '投标保证金-20240607-0002',
    customer: '成都云链技术有限公司',
    project: '云链智能制造项目',
    amount: 50000,
    submitDate: '2024-05-10',
    dueDate: '2024-07-10',
    applicant: '超级用户',
    refundedAmount: 0,
    transferredAmount: 0,
    unrefundedAmount: 50000,
    status: '未退还'
  },
  {
    id: 3,
    index: 3,
    processFlow: '投标保证金',
    processStep: '已退还',
    no: '投标保证金-20240607-0003',
    customer: '成都云链技术有限公司',
    project: '智能工厂MES系统集成项目',
    amount: 100000,
    submitDate: '2024-05-21',
    dueDate: '2024-06-22',
    applicant: '系统管理员',
    refundedAmount: 100000,
    transferredAmount: 0,
    unrefundedAmount: 0,
    status: '已退还'
  },
  {
    id: 4,
    index: 4,
    processFlow: '投标保证金',
    processStep: '逾期未退',
    no: '投标保证金-20240301-0004',
    customer: '四川华宇科技有限公司',
    project: '华宇ERP系统升级项目',
    amount: 30000,
    submitDate: '2024-03-15',
    dueDate: '2024-05-15',
    applicant: '赵天瑜',
    refundedAmount: 0,
    transferredAmount: 0,
    unrefundedAmount: 30000,
    status: '逾期未退'
  },
  {
    id: 5,
    index: 5,
    processFlow: '履约保证金',
    processStep: '已转履约',
    no: '投标保证金-20240220-0005',
    customer: '重庆新锐电子有限公司',
    project: '新锐MES系统项目',
    amount: 80000,
    submitDate: '2024-02-28',
    dueDate: '2024-04-28',
    applicant: '市场部负责人',
    refundedAmount: 0,
    transferredAmount: 80000,
    unrefundedAmount: 0,
    status: '已转履约'
  }
]);

/**
 * 格式化金额
 */
function formatAmount(amount: number): string {
  return amount.toLocaleString(getLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/**
 * 获取状态标签类型
 */
function getStatusType(status: string): 'success' | 'info' | 'warning' | 'error' | 'default' {
  const typeMap: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
    '已退还': 'success',
    '未退还': 'warning',
    '逾期未退': 'error',
    '已转履约': 'info'
  };
  return typeMap[status] || 'default';
}

/** 表格列定义 */
const columns: DataTableColumns<any> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center',
    fixed: 'left'
  },
  {
    title: '处理流程',
    key: 'processFlow',
    width: 110,
    align: 'center'
  },
  {
    title: '流程步骤',
    key: 'processStep',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        { type: 'info', size: 'small', round: true },
        { default: () => row.processStep }
      );
    }
  },
  {
    title: '流程编号',
    key: 'no',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '客户名称',
    key: 'customer',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '项目名称',
    key: 'project',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '保证金金额',
    key: 'amount',
    width: 130,
    align: 'right',
    render(row) {
      return h(
        'span',
        { style: 'font-weight: 500; color: #1f2937;' },
        `¥${formatAmount(row.amount)}`
      );
    }
  },
  {
    title: '投标时间',
    key: 'submitDate',
    width: 110,
    align: 'center'
  },
  {
    title: '预计退还时间',
    key: 'dueDate',
    width: 120,
    align: 'center'
  },
  {
    title: '申请人',
    key: 'applicant',
    width: 100,
    align: 'center'
  },
  {
    title: '已退金额',
    key: 'refundedAmount',
    width: 120,
    align: 'right',
    render(row) {
      return h(
        'span',
        { style: 'color: #52c41a;' },
        `¥${formatAmount(row.refundedAmount)}`
      );
    }
  },
  {
    title: '已转履约保证金',
    key: 'transferredAmount',
    width: 140,
    align: 'right',
    render(row) {
      return h(
        'span',
        { style: 'color: #722ed1;' },
        `¥${formatAmount(row.transferredAmount)}`
      );
    }
  },
  {
    title: '未退金额',
    key: 'unrefundedAmount',
    width: 120,
    align: 'right',
    fixed: 'right',
    render(row) {
      const color = row.unrefundedAmount > 0 ? '#f5222d' : '#52c41a';
      return h(
        'span',
        { style: `font-weight: 500; color: ${color};` },
        `¥${formatAmount(row.unrefundedAmount)}`
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    fixed: 'right',
    render(row) {
      return h(
        NTag,
        { type: getStatusType(row.status), size: 'small', round: true },
        { default: () => row.status }
      );
    }
  }
];

/**
 * 投标流程步骤
 */
const biddingSteps = [
  { title: '投标决策', status: 'finish', icon: 'decision' },
  { title: '保证金', status: 'finish', icon: 'deposit' },
  { title: '购买标书', status: 'process', icon: 'document' },
  { title: 'AI标书审查', status: 'wait', icon: 'review' },
  { title: '投标结果', status: 'wait', icon: 'result' },
  { title: '中标率统计', status: 'wait', icon: 'stats' }
];

/**
 * 管理菜单选项
 */
const manageOptions = [
  { label: '新增投标', key: 'add' },
  { label: '批量导出', key: 'export' },
  { label: '保证金退还申请', key: 'refund' },
  { label: '转履约保证金', key: 'transfer' },
  { label: '投标设置', key: 'settings' }
];

/**
 * 处理管理菜单选择
 */
function handleManageSelect(key: string) {
  switch (key) {
    case 'add':
      message.info('新增投标');
      break;
    case 'export':
      message.info('批量导出');
      break;
    case 'refund':
      message.info('保证金退还申请');
      break;
    case 'transfer':
      message.info('转履约保证金');
      break;
    case 'settings':
      message.info('投标设置');
      break;
  }
}

/**
 * 处理状态筛选选择
 */
function handleStatusSelect(key: string) {
  statusFilter.value = key;
}
</script>

<template>
  <div class="bidding-tab">
    <!-- 顶部统计卡片 -->
    <NGrid :cols="4" :x-gap="12" :y-gap="12" class="stats-section">
      <NGi>
        <NCard :bordered="false" size="small" class="stat-card stat-card-primary">
          <div class="stat-content">
            <div class="stat-icon-wrapper">
              <NIcon :component="CashOutline" class="stat-icon" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <span class="stat-number">{{ biddingStats.total }}</span>
                <span class="stat-unit">笔</span>
              </div>
              <div class="stat-label">未退笔数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small" class="stat-card stat-card-danger">
          <div class="stat-content">
            <div class="stat-icon-wrapper icon-danger">
              <NIcon :component="AlertCircleOutline" class="stat-icon" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <span class="stat-number">{{ biddingStats.expired }}</span>
                <span class="stat-unit">笔</span>
              </div>
              <div class="stat-label">逾期未退</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small" class="stat-card stat-card-warning">
          <div class="stat-content">
            <div class="stat-icon-wrapper icon-warning">
              <NIcon :component="TimeOutline" class="stat-icon" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <span class="stat-number">7,000.00</span>
                <span class="stat-unit">元</span>
              </div>
              <div class="stat-label">未退金额</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" size="small" class="stat-card stat-card-success">
          <div class="stat-content">
            <div class="stat-icon-wrapper icon-success">
              <NIcon :component="CheckmarkCircleOutline" class="stat-icon" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <span class="stat-number">200,000.00</span>
                <span class="stat-unit">元</span>
              </div>
              <div class="stat-label">已退还金额</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 投标流程进度条 -->
    <NCard :bordered="false" size="small" class="process-card">
      <div class="process-header">
        <span class="process-title">投标流程</span>
        <span class="process-tip">当前进度：购买标书阶段</span>
      </div>
      <div class="process-steps-wrapper">
        <NSteps :current="2" size="small" class="bidding-steps">
          <NStep
            v-for="(step, index) in biddingSteps"
            :key="index"
            :title="step.title"
            :status="step.status"
          />
        </NSteps>
      </div>
    </NCard>

    <!-- 列表区域 -->
    <NCard :bordered="false" size="small" class="list-card">
      <!-- 操作栏 -->
      <div class="action-bar">
        <div class="action-left">
          <NSpace size="small">
            <NDropdown :options="manageOptions" @select="handleManageSelect">
              <NButton size="small" type="primary">
                管理
                <template #icon>
                  <NIcon :component="ChevronDownOutline" aria-hidden="true" />
                </template>
              </NButton>
            </NDropdown>
            <NDropdown :options="statusOptions" @select="handleStatusSelect">
              <NButton size="small" quaternary>
                <template #icon>
                  <NIcon :component="FilterOutline" aria-hidden="true" />
                </template>
                {{ statusFilter }}
              </NButton>
            </NDropdown>
          </NSpace>
        </div>
        <div class="action-right">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索编号、客户、项目..."
            size="small"
            clearable
            style="width: 260px;"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>
        </div>
      </div>

      <!-- 表格 -->
      <div class="table-wrapper">
        <NDataTable
          :columns="columns"
          :data="expandedBiddingList"
          :bordered="false"
          :single-line="false"
          size="small"
          striped
          :scroll-x="1600"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.bidding-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 统计卡片区域 */
.stats-section {
  margin-bottom: 0;
}

.stat-card {
  border-radius: 8px;
  overflow: hidden;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon-wrapper {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #e6f4ff 0%, #bae0ff 100%);
  flex-shrink: 0;
}

.stat-icon {
  font-size: 20px;
  color: #1890ff;
}

.icon-danger {
  background: linear-gradient(135deg, #fff1f0 0%, #ffa39e 100%);
}

.icon-danger .stat-icon {
  color: #f5222d;
}

.icon-warning {
  background: linear-gradient(135deg, #fffbe6 0%, #ffe58f 100%);
}

.icon-warning .stat-icon {
  color: #faad14;
}

.icon-success {
  background: linear-gradient(135deg, #f6ffed 0%, #b7eb8f 100%);
}

.icon-success .stat-icon {
  color: #52c41a;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 20px;
  font-weight: 600;
  color: #1f2937;
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
  color: #6b7280;
}

.stat-label {
  font-size: 12px;
  color: #6b7280;
  margin-top: 4px;
}

/* 流程进度卡片 */
.process-card {
  border-radius: 8px;
}

.process-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.process-title {
  font-size: 14px;
  font-weight: 500;
  color: #1f2937;
}

.process-tip {
  font-size: 12px;
  color: #1890ff;
}

.process-steps-wrapper {
  padding: 8px 0;
}

.bidding-steps {
  width: 100%;
}

/* 列表卡片 */
.list-card {
  border-radius: 8px;
}

/* 操作栏 */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.action-left {
  display: flex;
  align-items: center;
}

.action-right {
  display: flex;
  align-items: center;
}

/* 表格 */
.table-wrapper {
  margin-top: 8px;
}

:deep(.n-card__content) {
  padding-top: 16px;
}

:deep(.n-data-table) {
  font-size: 12px;
}

:deep(.n-data-table .n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 500;
  color: #374151;
}

:deep(.n-steps) {
  padding: 0 8px;
}
</style>
