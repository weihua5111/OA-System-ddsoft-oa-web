<script setup lang="ts">
/**
 * 项目详情页面 V2
 * 全功能模块：概况、成员、商机、设计、投标、合同、计划、进度、预算、材料、采购、分包、任务、人力、工时、收款、付款、费用、结算、文档、售后、绩效、问题、风险、异常、统计
 */
import { computed, markRaw, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDropdown,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NScrollbar,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  ArrowBackOutline,
  ChevronDownOutline,
  EllipsisHorizontalOutline,
  SettingsOutline,
  ShareOutline,
  StarOutline
} from '@vicons/ionicons5';

// 标签页组件
import OverviewTab from './tabs/OverviewTab.vue';
import MembersTab from './tabs/MembersTab.vue';
import OpportunityTab from './tabs/OpportunityTab.vue';
import BiddingTab from './tabs/BiddingTab.vue';
import ContractTab from './tabs/ContractTab.vue';
import PlanTab from './tabs/PlanTab.vue';
import BudgetTab from './tabs/BudgetTab.vue';
import MaterialTab from './tabs/MaterialTab.vue';
import PurchaseTab from './tabs/PurchaseTab.vue';
import RiskTab from './tabs/RiskTab.vue';
import DocumentTab from './tabs/DocumentTab.vue';
import AftersaleTab from './tabs/AftersaleTab.vue';
import WorkhourTab from './tabs/WorkhourTab.vue';
import QualityTab from './tabs/QualityTab.vue';
import TaskTab from './tabs/TaskTab.vue';
import HrTab from './tabs/HrTab.vue';
import ReceivableTab from './tabs/ReceivableTab.vue';
import PayableTab from './tabs/PayableTab.vue';
import ExpenseTab from './tabs/ExpenseTab.vue';
import PerformanceTab from './tabs/PerformanceTab.vue';
import IssueTab from './tabs/IssueTab.vue';
import ExceptionTab from './tabs/ExceptionTab.vue';
import StatisticsTab from './tabs/StatisticsTab.vue';
import DesignTab from './tabs/DesignTab.vue';
import ProgressTab from './tabs/ProgressTab.vue';
import SubcontractTab from './tabs/SubcontractTab.vue';
import SettlementTab from './tabs/SettlementTab.vue';

// Mock数据
import { projectInfo, statCards, tabConfig } from './mock';

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 当前激活的标签页 */
const activeTab = ref('overview');

/** 项目信息 */
const project = ref(projectInfo);

/** 统计卡片 */
const stats = ref(statCards);

/** 标签配置 */
const tabs = ref(tabConfig);

/** 管理菜单 */
const manageOptions = [
  { label: '编辑项目', key: 'edit' },
  { label: '项目设置', key: 'settings' },
  { label: '成员管理', key: 'members' },
  { label: '归档项目', key: 'archive' },
  { label: '删除项目', key: 'delete', props: { style: 'color: #f5222d;' } }
];

/** 更多操作菜单 */
const moreOptions = [
  { label: '导出项目', key: 'export' },
  { label: '打印项目信息', key: 'print' },
  { label: '复制项目', key: 'copy' },
  { label: '项目模板', key: 'template' }
];

/** 处理管理菜单点击 */
function handleManageSelect(key: string) {
  switch (key) {
    case 'edit':
      message.info('编辑项目');
      break;
    case 'settings':
      message.info('项目设置');
      break;
    case 'members':
      activeTab.value = 'members';
      break;
    case 'archive':
      message.success('项目已归档');
      break;
    case 'delete':
      message.warning('删除项目需谨慎操作');
      break;
  }
}

/** 处理更多菜单点击 */
function handleMoreSelect(key: string) {
  switch (key) {
    case 'export':
      message.info('正在导出项目...');
      break;
    case 'print':
      message.info('正在打印...');
      break;
    case 'copy':
      message.info('复制项目');
      break;
    case 'template':
      message.info('保存为模板');
      break;
  }
}

/** 返回列表 */
function goBack() {
  router.back();
}

/** 状态配置 */
const statusConfig = computed(() => {
  const configs: Record<string, { type: 'success' | 'info' | 'warning' | 'error' | 'default'; text: string }> = {
    inProgress: { type: 'info', text: '进行中' },
    planning: { type: 'warning', text: '规划中' },
    completed: { type: 'success', text: '已完成' },
    suspended: { type: 'error', text: '已暂停' }
  };
  return configs[project.value.status] || configs.inProgress;
});

onMounted(() => {
  // 从路由参数读取初始标签
  const tab = route.query.tab as string;
  if (tab && tabs.value.some(t => t.key === tab)) {
    activeTab.value = tab;
  }
});
</script>

<template>
  <div class="project-detail-v2">
    <!-- 顶部项目信息栏 -->
    <div class="project-header">
      <div class="header-left">
        <NButton quaternary size="small" class="back-btn" @click="goBack">
          <template #icon>
            <NIcon :component="ArrowBackOutline" aria-hidden="true" />
          </template>
          返回
        </NButton>
        <div class="project-title-section">
          <div class="project-title-row">
            <h2 class="project-name">
              <span class="project-prefix">●</span>
              {{ project.name }}
            </h2>
            <NTag :type="statusConfig.type" size="small" class="project-status">
              {{ statusConfig.text }}
            </NTag>
          </div>
          <div class="project-meta">
            <span class="meta-item">项目编号：{{ project.code }}</span>
            <span class="meta-divider">|</span>
            <span class="meta-item">客户：{{ project.customer }}</span>
            <span class="meta-divider">|</span>
            <span class="meta-item">项目经理：{{ project.manager }}</span>
          </div>
        </div>
      </div>
      <div class="header-right">
        <NSpace size="small">
          <NDropdown :options="manageOptions" @select="handleManageSelect">
            <NButton size="small">
              管理
              <template #icon>
                <NIcon :component="ChevronDownOutline" aria-hidden="true" />
              </template>
            </NButton>
          </NDropdown>
          <NButton size="small" quaternary>
            <template #icon>
              <NIcon :component="StarOutline" aria-hidden="true" />
            </template>
            收藏
          </NButton>
          <NButton size="small" quaternary>
            <template #icon>
              <NIcon :component="ShareOutline" aria-hidden="true" />
            </template>
            分享
          </NButton>
          <NDropdown :options="moreOptions" @select="handleMoreSelect">
            <NButton size="small" quaternary>
              <template #icon>
                <NIcon :component="EllipsisHorizontalOutline" aria-hidden="true" />
              </template>
            </NButton>
          </NDropdown>
        </NSpace>
      </div>
    </div>

    <!-- 标签导航栏 -->
    <div class="tab-nav-wrapper">
      <NScrollbar x-scrollable>
        <div class="tab-nav">
          <div
            v-for="tab in tabs"
            :key="tab.key"
            class="tab-item"
            :class="[{ active: activeTab === tab.key }]"
            role="button"
            tabindex="0"
            @click="activeTab = tab.key"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ tab.label }}
          </div>
        </div>
      </NScrollbar>
    </div>

    <!-- 内容区域 -->
    <div class="tab-content-wrapper">
      <NScrollbar>
        <div class="tab-content">
          <!-- 概况 -->
          <OverviewTab v-if="activeTab === 'overview'" :project="project" :stats="stats" />
          <!-- 成员 -->
          <MembersTab v-else-if="activeTab === 'members'" />
          <!-- 商机 -->
          <OpportunityTab v-else-if="activeTab === 'opportunity'" />
          <!-- 设计 -->
          <DesignTab v-else-if="activeTab === 'design'" />
          <!-- 投标 -->
          <BiddingTab v-else-if="activeTab === 'bidding'" />
          <!-- 合同 -->
          <ContractTab v-else-if="activeTab === 'contract'" />
          <!-- 计划 -->
          <PlanTab v-else-if="activeTab === 'plan'" />
          <!-- 进度 -->
          <ProgressTab v-else-if="activeTab === 'progress'" />
          <!-- 预算 -->
          <BudgetTab v-else-if="activeTab === 'budget'" />
          <!-- 材料 -->
          <MaterialTab v-else-if="activeTab === 'material'" />
          <!-- 采购 -->
          <PurchaseTab v-else-if="activeTab === 'purchase'" />
          <!-- 分包 -->
          <SubcontractTab v-else-if="activeTab === 'subcontract'" />
          <!-- 任务 -->
          <TaskTab v-else-if="activeTab === 'task'" />
          <!-- 人力 -->
          <HrTab v-else-if="activeTab === 'hr'" />
          <!-- 工时 -->
          <WorkhourTab v-else-if="activeTab === 'workhour'" />
          <!-- 收款 -->
          <ReceivableTab v-else-if="activeTab === 'receivable'" />
          <!-- 付款 -->
          <PayableTab v-else-if="activeTab === 'payable'" />
          <!-- 费用 -->
          <ExpenseTab v-else-if="activeTab === 'expense'" />
          <!-- 结算 -->
          <SettlementTab v-else-if="activeTab === 'settlement'" />
          <!-- 文档 -->
          <DocumentTab v-else-if="activeTab === 'document'" />
          <!-- 质量 -->
          <QualityTab v-else-if="activeTab === 'quality'" />
          <!-- 售后 -->
          <AftersaleTab v-else-if="activeTab === 'aftersale'" />
          <!-- 绩效 -->
          <PerformanceTab v-else-if="activeTab === 'performance'" />
          <!-- 问题 -->
          <IssueTab v-else-if="activeTab === 'issue'" />
          <!-- 风险 -->
          <RiskTab v-else-if="activeTab === 'risk'" />
          <!-- 异常 -->
          <ExceptionTab v-else-if="activeTab === 'exception'" />
          <!-- 统计 -->
          <StatisticsTab v-else-if="activeTab === 'statistics'" />
        </div>
      </NScrollbar>
    </div>
  </div>
</template>

<style scoped>
.project-detail-v2 {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--surface-bg-color);
}

/* 顶部项目信息栏 */
.project-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.back-btn {
  flex-shrink: 0;
}

.project-title-section {
  min-width: 0;
}

.project-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.project-name {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 6px;
}

.project-prefix {
  color: rgb(var(--primary-color));
  font-size: 12px;
}

.project-status {
  flex-shrink: 0;
}

.project-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.meta-item {
  white-space: nowrap;
}

.meta-divider {
  color: #d1d5db;
}

.header-right {
  flex-shrink: 0;
}

/* 标签导航栏 */
.tab-nav-wrapper {
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
  flex-shrink: 0;
}

.tab-nav {
  display: flex;
  padding: 0 8px;
  min-width: max-content;
}

.tab-item {
  position: relative;
  padding: 10px 14px;
  font-size: 13px;
  color: var(--text-2);
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.tab-item:hover {
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.06);
}

.tab-item.active {
  color: rgb(var(--primary-color));
  font-weight: 500;
}

.tab-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 2px;
  background: rgb(var(--primary-color));
  border-radius: 2px;
}

/* 内容区域 */
.tab-content-wrapper {
  flex: 1;
  overflow: hidden;
  padding: 12px;
}

.tab-content {
  min-height: 100%;
}
</style>
