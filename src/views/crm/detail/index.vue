<script setup lang="ts">
/**
 * 客户详情页
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NPopover,
  NProgress,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AddOutline,
  BusinessOutline,
  CalendarOutline,
  CardOutline,
  CashOutline,
  DocumentTextOutline,
  PeopleOutline,
  PersonOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { fetchCustomerDetail } from '../api';
import {
  CrmContactStatusOptions,
  CrmContractStatusColors,
  CrmContractStatusLabels,
  type CrmCustomerFull,
  CrmCustomerLevelColors,
  CrmCustomerLevelLabels,
  CrmCustomerStatusColors,
  CrmCustomerStatusLabels,
  CrmDecisionInfluenceOptions,
  CrmFollowStatusLabels,
  CrmPublicPoolStatusColors,
  CrmPublicPoolStatusLabels,
  CrmScaleLabels
} from '../types';
import CrmContractTab from './components/CrmContractTab.vue';

defineOptions({ name: 'CrmCustomerDetailPage' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 客户ID */
const customerId = computed(() => route.query.customerId as string);

/** 客户详情数据 */
const customerDetail = ref<CrmCustomerFull | null>(null);

/** 加载状态 */
const loading = ref(false);

/** 当前Tab */
const currentTab = ref('contacts');

/** 统计数据 */
const stats = computed(() => {
  if (!customerDetail.value) {
    return {
      contactCount: 0,
      contractCount: 0,
      followupCount: 0,
      dealAmount: 0,
      receivedAmount: 0,
      pendingAmount: 0
    };
  }
  return {
    contactCount: customerDetail.value.contactList?.length || 0,
    contractCount: customerDetail.value.contractList?.length || 0,
    followupCount: customerDetail.value.followupList?.length || 0,
    dealAmount: customerDetail.value.totalDealAmount || 0,
    receivedAmount: customerDetail.value.receivedAmount || 0,
    pendingAmount: (customerDetail.value.totalDealAmount || 0) - (customerDetail.value.receivedAmount || 0)
  };
});

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    potential: 'default',
    developing: 'info',
    active: 'success',
    inactive: 'warning',
    churned: 'error'
  };
  return map[status || 'potential'] || 'default';
}

/** 获取状态文本 */
function getStatusText(status?: string): string {
  return CrmCustomerStatusLabels[status as keyof typeof CrmCustomerStatusLabels] || '未知';
}

/** 获取跟进状态文本 */
function getFollowStatusText(status?: string): string {
  return CrmFollowStatusLabels[status as keyof typeof CrmFollowStatusLabels] || '未知';
}

/** 获取跟进状态类型 */
function getFollowStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    pending: 'warning',
    in_progress: 'info',
    completed: 'success',
    cancelled: 'default'
  };
  return map[status || 'pending'] || 'default';
}

/** 格式化金额 */
function formatMoney(amount: number): string {
  if (!amount) return '0';
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}亿`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(1)}万`;
  return amount.toLocaleString(getLocale());
}

/** 获取联系人决策影响文本 */
function getDecisionInfluenceText(value?: string): string {
  if (!value) return '-';
  const option = CrmDecisionInfluenceOptions.find(opt => opt.value === value);
  return option?.label || value;
}

/** 获取联系人状态文本 */
function getContactStatusText(value?: string): string {
  if (!value) return '-';
  const option = CrmContactStatusOptions.find(opt => opt.value === value);
  return option?.label || value;
}

/** 加载客户详情 */
async function loadCustomerDetail() {
  if (!customerId.value) {
    message.warning('缺少客户ID');
    return;
  }

  loading.value = true;

  try {
    const res = await fetchCustomerDetail(customerId.value);
    if (res?.data) {
      customerDetail.value = res.data;
    }
  } catch (error) {
    console.error('加载客户详情失败:', error);
    message.error('加载客户详情失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadCustomerDetail();
  message.success('刷新成功');
}

// 联系人表格列配置
const contactColumns: DataTableColumns<any> = [
  { title: '姓名', key: 'name', width: 100 },
  { title: '部门', key: 'department', width: 120 },
  { title: '职位', key: 'position', width: 120 },
  { title: '手机', key: 'mobile', width: 130 },
  { title: '邮箱', key: 'companyEmail', width: 180 },
  {
    title: '决策影响',
    key: 'decisionInfluence',
    width: 100,
    render: row => getDecisionInfluenceText(row.decisionInfluence)
  },
  {
    title: '状态',
    key: 'contactStatus',
    width: 80,
    render: row => getContactStatusText(row.contactStatus)
  },
  {
    title: '默认',
    key: 'isDefault',
    width: 70,
    render: row => (row.isDefault ? h(NTag, { type: 'success', size: 'small' }, () => '是') : null)
  }
];

// 合同表格列配置
const contractColumns: DataTableColumns<any> = [
  { title: '合同编号', key: 'contractNo', width: 160 },
  { title: '合同名称', key: 'contractName', width: 180 },
  {
    title: '合同金额',
    key: 'contractAmount',
    width: 120,
    render: r => `¥${r.contractAmount.toLocaleString(getLocale())}`
  },
  { title: '签订日期', key: 'signedDate', width: 120 },
  { title: '到期日期', key: 'expireDate', width: 120 },
  {
    title: '状态',
    key: 'contractStatus',
    width: 100,
    render: row =>
      h(
        NTag,
        {
          type: CrmContractStatusColors[row.contractStatus as keyof typeof CrmContractStatusColors] as any,
          size: 'small'
        },
        () => CrmContractStatusLabels[row.contractStatus as keyof typeof CrmContractStatusLabels]
      )
  },
  {
    title: '已回款',
    key: 'receivedAmount',
    width: 120,
    render: r => `¥${r.receivedAmount.toLocaleString(getLocale())}`
  }
];

// 跟进记录表格列配置
const followupColumns: DataTableColumns<any> = [
  { title: '跟进时间', key: 'followTime', width: 160 },
  {
    title: '跟进方式',
    key: 'followMethod',
    width: 100,
    render: row => {
      const methodMap: Record<string, string> = {
        phone: '电话',
        visit: '拜访',
        email: '邮件',
        wechat: '微信',
        meeting: '会议',
        exhibition: '展会',
        other: '其他'
      };
      return methodMap[row.followMethod] || row.followMethod;
    }
  },
  { title: '跟进内容', key: 'followContent', ellipsis: { tooltip: true } },
  { title: '跟进人', key: 'followByName', width: 100 },
  {
    title: '状态',
    key: 'followStatus',
    width: 100,
    render: row =>
      h(
        NTag,
        {
          type: getFollowStatusType(row.followStatus) as any,
          size: 'small'
        },
        () => getFollowStatusText(row.followStatus)
      )
  }
];

// 商机表格列配置
const opportunityColumns: DataTableColumns<any> = [
  { title: '商机名称', key: 'opportunityName', ellipsis: { tooltip: true } },
  { title: '客户名称', key: 'customerName', width: 150 },
  {
    title: '预计金额',
    key: 'estimatedAmount',
    width: 120,
    render: r => `¥${r.estimatedAmount.toLocaleString(getLocale())}`
  },
  { title: '赢单概率', key: 'probability', width: 100, render: r => `${r.probability}%` },
  { title: '预计成交日期', key: 'expectedCloseDate', width: 130 },
  { title: '负责人', key: 'ownerName', width: 100 }
];

// 加载数据
loadCustomerDetail();
</script>

<template>
  <div class="customer-details-page">
    <NSpin :show="loading">
      <div v-if="!customerId" class="no-customer">
        <NEmpty description="缺少客户ID，请从客户列表进入">
          <template #extra>
            <NButton type="primary" @click="router.push('/crm/list')">返回客户列表</NButton>
          </template>
        </NEmpty>
      </div>

      <div v-else-if="!customerDetail && !loading" class="no-customer">
        <NEmpty description="未找到客户信息">
          <template #extra>
            <NButton type="primary" @click="handleRefresh">刷新</NButton>
          </template>
        </NEmpty>
      </div>

      <div v-else class="customer-content">
        <!-- 顶部操作栏 -->
        <NCard :bordered="false" class="toolbar-card">
          <div class="toolbar">
            <div class="toolbar-left">
              <span class="customer-id">客户编号：{{ customerDetail?.id || '-' }}</span>
              <NTag :type="getStatusType(customerDetail?.customerStatus)" round>
                {{ getStatusText(customerDetail?.customerStatus) }}
              </NTag>
              <NTag
                :type="
                  CrmCustomerLevelColors[customerDetail?.customerLevel as keyof typeof CrmCustomerLevelColors] as any
                "
                size="small"
                round
              >
                {{ CrmCustomerLevelLabels[customerDetail?.customerLevel as keyof typeof CrmCustomerLevelLabels] }}
              </NTag>
            </div>

            <div class="toolbar-right">
              <NSpace>
                <NButton size="small" @click="handleRefresh">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  刷新
                </NButton>
                <NButton size="small" type="primary">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  编辑客户
                </NButton>
                <NButton size="small">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新建跟进
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 主要内容区 -->
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 左侧：客户信息 -->
          <NGi :span="2">
            <NCard title="客户信息" :bordered="false">
              <div
                class="customer-header"
                :style="{
                  borderLeftColor:
                    CrmCustomerLevelColors[customerDetail?.customerLevel as keyof typeof CrmCustomerLevelColors] ||
                    '#0088fe'
                }"
              >
                <h2 class="customer-title">
                  {{ customerDetail?.customerName || '-' }}
                </h2>
              </div>

              <div class="customer-meta">
                <div v-if="customerDetail?.industry" class="meta-item">
                  <NIcon :component="BusinessOutline" aria-hidden="true" />
                  <span>行业：{{ customerDetail.industry }}</span>
                </div>
                <div v-if="customerDetail?.region" class="meta-item">
                  <NIcon :component="PersonOutline" aria-hidden="true" />
                  <span>地区：{{ customerDetail.region }}</span>
                </div>
                <div v-if="customerDetail?.city" class="meta-item">
                  <NIcon :component="PersonOutline" aria-hidden="true" />
                  <span>城市：{{ customerDetail.city }}</span>
                </div>
              </div>

              <!-- 基本信息 -->
              <NDivider>基本信息</NDivider>

              <div class="info-grid">
                <div class="info-item">
                  <span class="info-label">客户类型</span>
                  <span class="info-value">{{ customerDetail?.customerType || '-' }}</span>
                </div>
                <div v-if="customerDetail?.publicPoolStatus" class="info-item">
                  <span class="info-label">公海状态</span>
                  <NTag
                    :type="
                      CrmPublicPoolStatusColors[
                        customerDetail.publicPoolStatus as keyof typeof CrmPublicPoolStatusColors
                      ] as any
                    "
                    size="small"
                  >
                    {{
                      CrmPublicPoolStatusLabels[
                        customerDetail.publicPoolStatus as keyof typeof CrmPublicPoolStatusLabels
                      ]
                    }}
                  </NTag>
                </div>
                <div v-if="customerDetail?.scale" class="info-item">
                  <span class="info-label">企业规模</span>
                  <span class="info-value">
                    {{ CrmScaleLabels[customerDetail.scale as keyof typeof CrmScaleLabels] }}
                  </span>
                </div>
                <div v-if="customerDetail?.employeeScale" class="info-item">
                  <span class="info-label">员工规模</span>
                  <span class="info-value">{{ customerDetail.employeeScale }}</span>
                </div>
                <div v-if="customerDetail?.annualRevenue" class="info-item">
                  <span class="info-label">年营收</span>
                  <span class="info-value">¥{{ formatMoney(customerDetail.annualRevenue) }}</span>
                </div>
                <div v-if="customerDetail?.website" class="info-item">
                  <span class="info-label">官网</span>
                  <span class="info-value">{{ customerDetail.website }}</span>
                </div>
                <div v-if="customerDetail?.tags?.length" class="info-item">
                  <span class="info-label">客户标签</span>
                  <NSpace>
                    <NTag v-for="tag in customerDetail.tags" :key="tag" size="small" type="info">{{ tag }}</NTag>
                  </NSpace>
                </div>
                <div v-if="customerDetail?.address" class="info-item info-item-full">
                  <span class="info-label">地址</span>
                  <span class="info-value">{{ customerDetail.address }}</span>
                </div>
              </div>

              <!-- 跟进信息 -->
              <NDivider>跟进信息</NDivider>

              <div class="info-grid">
                <div v-if="customerDetail?.ownerName" class="info-item">
                  <span class="info-label">负责人</span>
                  <span class="info-value">{{ customerDetail.ownerName }}</span>
                </div>
                <div v-if="customerDetail?.teamName" class="info-item">
                  <span class="info-label">所属团队</span>
                  <span class="info-value">{{ customerDetail.teamName }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">跟进状态</span>
                  <NTag :type="getFollowStatusType(customerDetail?.customerStatus) as any" size="small">
                    {{ getStatusText(customerDetail?.customerStatus) }}
                  </NTag>
                </div>
                <div class="info-item">
                  <span class="info-label">跟进次数</span>
                  <span class="info-value">{{ customerDetail?.followCount || 0 }} 次</span>
                </div>
                <div v-if="customerDetail?.lastFollowTime" class="info-item">
                  <span class="info-label">最近跟进</span>
                  <span class="info-value">{{ customerDetail.lastFollowTime }}</span>
                </div>
                <div v-if="customerDetail?.nextFollowTime" class="info-item">
                  <span class="info-label">下次跟进</span>
                  <span class="info-value">{{ customerDetail.nextFollowTime }}</span>
                </div>
              </div>

              <!-- 商机信息 -->
              <NDivider v-if="customerDetail?.dealCount">商机信息</NDivider>

              <div v-if="customerDetail?.dealCount" class="info-grid">
                <div class="info-item">
                  <span class="info-label">成交次数</span>
                  <span class="info-value">{{ customerDetail?.dealCount || 0 }} 次</span>
                </div>
                <div class="info-item">
                  <span class="info-label">成交金额</span>
                  <span class="info-value text-primary">¥{{ formatMoney(customerDetail?.totalDealAmount || 0) }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">回款金额</span>
                  <span class="info-value text-success">¥{{ formatMoney(customerDetail?.receivedAmount || 0) }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">待回款</span>
                  <span class="info-value text-warning">¥{{ formatMoney(stats.pendingAmount) }}</span>
                </div>
              </div>
            </NCard>

            <!-- Tab切换区域 -->
            <NCard title="相关信息" :bordered="false" style="margin-top: 16px">
              <NTabs v-model:value="currentTab" type="line">
                <NTabPane name="contacts" tab="联系人">
                  <NDataTable
                    :columns="contactColumns"
                    :data="customerDetail?.contactList || []"
                    size="small"
                    :pagination="false"
                    :row-key="(row: any) => row.id"
                  />
                  <NEmpty
                    v-if="!customerDetail?.contactList?.length"
                    description="暂无联系人"
                    style="margin-top: 16px"
                  />
                </NTabPane>

                <NTabPane name="contracts" tab="关联合同">
                  <CrmContractTab
                    v-if="currentTab === 'contracts'"
                    :customer-id="customerId || ''"
                    :customer-name="customerDetail?.customerName"
                  />
                </NTabPane>

                <NTabPane name="followups" tab="跟进记录">
                  <NDataTable
                    :columns="followupColumns"
                    :data="customerDetail?.followupList || []"
                    size="small"
                    :pagination="{ pageSize: 10 }"
                    :row-key="(row: any) => row.id"
                  />
                  <NEmpty
                    v-if="!customerDetail?.followupList?.length"
                    description="暂无跟进记录"
                    style="margin-top: 16px"
                  />
                </NTabPane>

                <NTabPane name="opportunities" tab="商机">
                  <NEmpty description="暂无商机" />
                </NTabPane>

                <NTabPane name="tasks" tab="任务">
                  <NEmpty description="暂无任务" />
                </NTabPane>
              </NTabs>
            </NCard>
          </NGi>

          <!-- 右侧：统计和快捷操作 -->
          <NGi>
            <!-- 统计概览 -->
            <NCard title="数据概览" :bordered="false">
              <div class="stats-grid">
                <div class="stat-item stat-blue">
                  <div class="stat-icon">
                    <NIcon :component="PeopleOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-content">
                    <div class="stat-value">{{ stats.contactCount }}</div>
                    <div class="stat-label">联系人</div>
                  </div>
                </div>

                <div class="stat-item stat-green">
                  <div class="stat-icon">
                    <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-content">
                    <div class="stat-value">{{ stats.contractCount }}</div>
                    <div class="stat-label">合同</div>
                  </div>
                </div>

                <div class="stat-item stat-orange">
                  <div class="stat-icon">
                    <NIcon :component="CalendarOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-content">
                    <div class="stat-value">{{ stats.followupCount }}</div>
                    <div class="stat-label">跟进次数</div>
                  </div>
                </div>

                <div class="stat-item stat-purple">
                  <div class="stat-icon">
                    <NIcon :component="CashOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-content">
                    <div class="stat-value">{{ formatMoney(stats.dealAmount) }}</div>
                    <div class="stat-label">成交金额</div>
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 快捷操作 -->
            <NCard title="快捷操作" :bordered="false" style="margin-top: 16px">
              <div class="quick-actions">
                <div class="quick-action-item">
                  <NIcon :component="AddOutline" size="20" aria-hidden="true" />
                  <span>新建联系人</span>
                </div>
                <div class="quick-action-item">
                  <NIcon :component="DocumentTextOutline" size="20" aria-hidden="true" />
                  <span>新建合同</span>
                </div>
                <div class="quick-action-item">
                  <NIcon :component="CalendarOutline" size="20" aria-hidden="true" />
                  <span>新建跟进</span>
                </div>
                <div class="quick-action-item">
                  <NIcon :component="CardOutline" size="20" aria-hidden="true" />
                  <span>新建商机</span>
                </div>
              </div>
            </NCard>

            <!-- 最近跟进 -->
            <NCard title="最近跟进" :bordered="false" style="margin-top: 16px">
              <template #extra>
                <NButton text type="primary" size="tiny">查看全部</NButton>
              </template>
              <div class="recent-followups">
                <div v-if="!customerDetail?.followupList?.length" class="empty-followup">暂无跟进记录</div>
                <div
                  v-for="(item, index) in (customerDetail?.followupList || []).slice(0, 3)"
                  :key="index"
                  class="followup-item"
                >
                  <div class="followup-time">{{ item.followTime }}</div>
                  <div class="followup-content">{{ item.followContent }}</div>
                  <div class="followup-by">{{ item.followByName }}</div>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.customer-details-page {
  padding: 16px;
  background: var(--surface-bg-color);
  min-height: 100%;
}

.no-customer {
  padding: 100px;
  text-align: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.customer-id {
  font-size: 13px;
  color: var(--text-2);
}

.toolbar-right {
  display: flex;
  align-items: center;
}

.customer-content {
  /* 内容区 */
}

:deep(.n-card) {
  border-radius: 8px;
}

.customer-header {
  padding-left: 12px;
  border-left: 4px solid;
  margin-bottom: 16px;
}

.customer-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.customer-meta {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.info-item {
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.info-item-full {
  grid-column: span 2;
}

.info-label {
  display: block;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.info-value {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.text-primary {
  color: #3b82f6;
}

.text-success {
  color: #22c55e;
}

.text-warning {
  color: #f59e0b;
}

/* 统计卡片 */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 8px;
  background: var(--fill-2);
}

.stat-blue {
  background: rgb(var(--primary-color) / 0.06);
}

.stat-green {
  background: #f0fdf4;
}

.stat-orange {
  background: #fff7ed;
}

.stat-purple {
  background: #faf5ff;
}

.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.stat-blue .stat-icon {
  background: #3b82f6;
  color: #fff;
}

.stat-green .stat-icon {
  background: #22c55e;
  color: #fff;
}

.stat-orange .stat-icon {
  background: #f59e0b;
  color: #fff;
}

.stat-purple .stat-icon {
  background: #8b5cf6;
  color: #fff;
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
}

/* 快捷操作 */
.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.quick-action-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  background: var(--fill-2);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  color: var(--text-2);
}

.quick-action-item:hover {
  background: #e8f4ff;
  color: #3b82f6;
}

/* 最近跟进 */
.recent-followups {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-followup {
  text-align: center;
  color: var(--text-3);
  padding: 20px 0;
  font-size: 13px;
}

.followup-item {
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.followup-time {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.followup-content {
  font-size: 13px;
  color: var(--text-1);
  line-height: 1.5;
  margin-bottom: 4px;
}

.followup-by {
  font-size: 12px;
  color: var(--text-2);
}
</style>
