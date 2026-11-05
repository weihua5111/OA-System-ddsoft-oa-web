<script setup lang="ts">
/**
 * 合同详情页面
 *
 * 功能说明：
 * 1. 合同概览信息展示
 * 2. 多Tab页签展示（26个Tab）
 * 3. 收付款统计概览
 * 4. 快捷操作
 */
import type { defineAsyncComponent } from 'vue';
import { computed, h, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NScrollbar,
  NSpace,
  NSpin,
  NStatistic,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  ArrowBackOutline,
  CardOutline,
  CashOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  DocumentTextOutline,
  PersonOutline,
  ReceiptOutline,
  RefreshOutline,
  TimeOutline
} from '@vicons/ionicons5';
import type {
  ContractDetail,
  ContractStatus,
  ContractType,
  PaymentPlanItem,
  PaymentRecord,
  PaymentType
} from '../types';
// 20260825-修复：fetchContractDetail 实际定义在同级 api.ts（types.ts 仅有类型与 mapBackendToContractDetail）
import { fetchContractDetail } from '../api';
import { mapBackendToContractDetail } from '../types';

// ==================== 组件导入 ====================

import { fetchPaymentPlanList, fetchPaymentRecordList } from '../api';
import {
  BasicInfo,
  ContractAiTab,
  ContractArchiveTab,
  ContractChangeTab,
  ContractCounterpartyTab,
  ContractDisputeTab,
  ContractExecutingTab,
  ContractLifecycleTab,
  ContractOwnerTab,
  ContractPerformanceTab,
  ContractPermissionTab,
  ContractPostFulfillTab,
  ContractPreSignTab,
  ContractPurchaseTab,
  ContractReportTab,
  ContractRiskTab,
  ContractSettlementTab,
  ContractSignEntryTab,
  ContractSignTab,
  ContractStampTab,
  ContractSupplyTab,
  ContractTaskTab,
  ContractTemplateTab,
  ContractWorkOrderTab,
  InvoiceTab,
  PaymentTab
} from './components';

// ==================== 类型定义 ====================

/** Tab配置 */
interface TabConfig {
  key: string;
  label: string;
  component?: ReturnType<typeof defineAsyncComponent>;
}

interface StatisticsData {
  totalAmount: number;
  receivedAmount: number;
  paidAmount: number;
  pendingAmount: number;
}

interface RecentActivity {
  id: string;
  action: string;
  time: string;
  operator: string;
}

// ==================== 常量定义 ====================

/** 26个Tab配置 */
const TAB_LIST = [
  { key: 'basic', label: '基本信息', component: BasicInfo },
  { key: 'payment', label: '收付款', component: PaymentTab },
  { key: 'invoice', label: '发票管理', component: InvoiceTab },
  { key: 'task', label: '合同任务', component: ContractTaskTab },
  { key: 'workorder', label: '合同工单', component: ContractWorkOrderTab },
  { key: 'change', label: '合同变更', component: ContractChangeTab },
  { key: 'settlement', label: '合同结算', component: ContractSettlementTab },
  { key: 'performance', label: '合同履约', component: ContractPerformanceTab },
  { key: 'risk', label: '合同风险', component: ContractRiskTab },
  { key: 'archive', label: '合同归档', component: ContractArchiveTab },
  { key: 'presign', label: '签订前管理', component: ContractPreSignTab },
  { key: 'executing', label: '执行中管理', component: ContractExecutingTab },
  { key: 'postfulfill', label: '履行后管理', component: ContractPostFulfillTab },
  { key: 'report', label: '合同报表', component: ContractReportTab },
  { key: 'supply', label: '合同供货', component: ContractSupplyTab },
  { key: 'purchase', label: '合同采购', component: ContractPurchaseTab },
  { key: 'owner', label: '合同负责人', component: ContractOwnerTab },
  { key: 'permission', label: '合同权限', component: ContractPermissionTab },
  { key: 'template', label: '合同范本库', component: ContractTemplateTab },
  { key: 'counterparty', label: '相对方管理', component: ContractCounterpartyTab },
  { key: 'lifecycle', label: '全生命周期', component: ContractLifecycleTab },
  { key: 'sign', label: '合同签署', component: ContractSignTab },
  { key: 'dispute', label: '纠纷案件', component: ContractDisputeTab },
  { key: 'stamp', label: '印章管理', component: ContractStampTab },
  { key: 'sign-entry', label: '签署入口', component: ContractSignEntryTab },
  { key: 'ai', label: 'AI机器人', component: ContractAiTab }
];

/** 状态映射 */
const STATUS_MAP: Record<
  ContractStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  '0': { label: '草稿', type: 'default' },
  '1': { label: '履行中', type: 'info' },
  '2': { label: '已违约', type: 'error' },
  '3': { label: '已到期', type: 'warning' },
  '4': { label: '已完成', type: 'success' },
  '5': { label: '已归档', type: 'default' }
};

/** 类型映射 */
const TYPE_MAP: Record<ContractType, { label: string; color: string }> = {
  '1': { label: '正式合同', color: '#0088fe' },
  '2': { label: '临时合同', color: '#e6a23c' },
  '3': { label: '编外合同', color: '#909399' }
};

/** 付款类型映射 */
const PAYMENT_TYPE_MAP: Record<PaymentType, { label: string; color: string }> = {
  '1': { label: '收款', color: '#67c23a' },
  '2': { label: '付款', color: '#0088fe' }
};

// ==================== 响应式数据 ====================

const route = useRoute();
const router = useRouter();
const message = useMessage();

/**
 * 合同ID
 *
 * 20261105-chenweihua 要兼容两种传参，缺一都进不了详情：
 *   - contract_contract_detail（elegant 自动生成，path 里没有 :id）→ id 走 query
 *   - oa_contract_detail（customRoutes 手工注册，path 是 'detail/:id'）→ id 走 params
 * 之前只读 query，从 /oa/contract/detail/xxx 进来时 contractId 恒为 undefined，
 * 页面直接落到「缺少合同ID，请从合同列表进入」的空态。
 */
const contractId = computed(() => (route.params.id ?? route.query.id) as string);

/** 合同详情数据 */
const contractDetail = ref<ContractDetail | null>(null);

/** 加载状态 */
const loading = ref(false);

/** 付款计划列表 */
const paymentPlanList = ref<PaymentPlanItem[]>([]);

/** 付款记录列表 */
const paymentRecordList = ref<PaymentRecord[]>([]);

/** 当前Tab */
const currentTab = ref('basic');

/** 合同基础信息折叠状态 */
const basicInfoCollapsed = ref(false);

/** 统计数据 */
const statistics = computed<StatisticsData>(() => {
  const amount = contractDetail.value?.contractMoney ?? contractDetail.value?.amount ?? 0;
  const received = contractDetail.value?.gathering ?? contractDetail.value?.receivedAmount ?? 0;
  const paid = contractDetail.value?.payment ?? contractDetail.value?.paidAmount ?? 0;
  return {
    totalAmount: amount,
    receivedAmount: received,
    paidAmount: paid,
    pendingAmount: amount - received - paid
  };
});

/** 最近动态（占位数据） */
const recentActivities = ref<RecentActivity[]>([
  { id: '1', action: '查看了合同详情', time: '2026-04-24 10:30', operator: '张三' },
  { id: '2', action: '更新了收付款计划', time: '2026-04-23 15:20', operator: '李四' },
  { id: '3', action: '上传了合同附件', time: '2026-04-22 09:15', operator: '王五' }
]);

// ==================== 方法定义 ====================

/** 获取状态标签类型 */
function getStatusType(status?: ContractStatus): 'default' | 'info' | 'success' | 'warning' | 'error' {
  return status ? (STATUS_MAP[status]?.type ?? 'default') : 'default';
}

/** 获取状态标签文本 */
function getStatusText(status?: ContractStatus): string {
  return status ? (STATUS_MAP[status]?.label ?? '未知') : '未知';
}

/** 获取类型标签文本 */
function getTypeText(type?: ContractType): string {
  return type ? (TYPE_MAP[type]?.label ?? '正式合同') : '正式合同';
}

/** 获取付款类型文本 */
function getPaymentTypeText(paymentType?: PaymentType): string {
  return paymentType ? (PAYMENT_TYPE_MAP[paymentType]?.label ?? '收款') : '收款';
}

/** 格式化金额 */
function formatMoney(amount: number): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2
  }).format(amount);
}

/** 加载合同详情 */
async function loadContractDetail(): Promise<void> {
  if (!contractId.value) {
    message.warning('缺少合同ID');
    return;
  }

  loading.value = true;

  try {
    const res = await fetchContractDetail(contractId.value);
    if (res?.code === '0' || res?.code === 0) {
      contractDetail.value = mapBackendToContractDetail(res.data as unknown as Record<string, unknown>);
    } else {
      message.error(res.message || '加载合同详情失败');
    }
  } catch (error) {
    console.error('加载合同详情失败:', error);
    message.error('加载合同详情失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh(): Promise<void> {
  await loadContractDetail();
  await loadPaymentData();
  message.success('刷新成功');
}

/** 加载收付款数据 */
async function loadPaymentData(): Promise<void> {
  if (!contractId.value) return;

  try {
    const [planRes, recordRes] = await Promise.all([
      fetchPaymentPlanList(contractId.value),
      fetchPaymentRecordList(contractId.value)
    ]);

    if (planRes?.code === '0' || planRes?.code === 0) {
      paymentPlanList.value = (planRes.data as PaymentPlanItem[]) ?? [];
    }

    if (recordRes?.code === '0' || recordRes?.code === 0) {
      paymentRecordList.value = (recordRes.data as PaymentRecord[]) ?? [];
    }
  } catch (error) {
    console.error('加载收付款数据失败:', error);
  }
}

/** 返回列表 */
function goBack(): void {
  router.push({ name: 'contract_contract_list' });
}

/** 编辑合同（20261105-chenweihua：'addcontract' 从未在路由表里存在过，点击必失败；统一走已注册的 oa_contract_add，编辑态由 query.type 区分） */
function goToEdit(): void {
  router.push({ name: 'oa_contract_add', query: { id: contractId.value, type: 'edit' } });
}

/** 完成合同 */
function handleComplete(): void {
  message.success('合同已完成');
}

/**
 * 监听路由参数变化
 * 20261105-chenweihua immediate 会让 setup 阶段就发一轮请求，原来紧跟其后的 onMounted 又原样调了
 * 一遍同样的三个接口，等于每次进详情页都白打两份。这里只保留 watch 这一个触发口。
 */
watch(
  contractId,
  () => {
    loadContractDetail();
    loadPaymentData();
  },
  { immediate: true }
);
</script>

<template>
  <div class="contract-details-page">
    <NSpin :show="loading">
      <!-- 无合同ID状态 -->
      <div v-if="!contractId" class="no-contract">
        <NEmpty description="缺少合同ID，请从合同列表进入">
          <template #extra>
            <NButton type="primary" @click="goBack">返回合同列表</NButton>
          </template>
        </NEmpty>
      </div>

      <!-- 未找到合同状态 -->
      <div v-else-if="!contractDetail && !loading" class="no-contract">
        <NEmpty description="未找到合同信息">
          <template #extra>
            <NButton type="primary" @click="handleRefresh">刷新</NButton>
          </template>
        </NEmpty>
      </div>

      <!--
 合同内容
           20261105-chenweihua 原来这里是 v-else，等于「合同详情还没数据、只是 loading=true」时也照样
           往下渲染，各 Tab 组件在数据为 null 的首帧集体抛 TypeError（基本信息/收付款等十余条）。
           改成 v-else-if="contractDetail"：数据到达前只留 NSpin 的转圈，不再拿 null 去渲染子组件。 
-->
      <div v-else-if="contractDetail" class="contract-content">
        <!-- 顶部操作栏 -->
        <NCard :bordered="false" class="toolbar-card">
          <div class="toolbar">
            <div class="toolbar-left">
              <NButton text @click="goBack">
                <template #icon>
                  <NIcon :component="ArrowBackOutline" aria-hidden="true" />
                </template>
                返回
              </NButton>
              <span class="contract-id">合同编号：{{ contractDetail?.no || contractDetail?.contractNo || '-' }}</span>
              <NTag v-if="contractDetail?.status" :type="getStatusType(contractDetail?.status)" round>
                {{ getStatusText(contractDetail?.status) }}
              </NTag>
              <NTag
                v-if="contractDetail?.type"
                size="small"
                :style="{
                  backgroundColor: TYPE_MAP[contractDetail.type]?.color + '20',
                  color: TYPE_MAP[contractDetail.type]?.color
                }"
              >
                {{ getTypeText(contractDetail?.type) }}
              </NTag>
              <NTag
                v-if="contractDetail?.paymentType"
                size="small"
                :style="{
                  backgroundColor: PAYMENT_TYPE_MAP[contractDetail.paymentType]?.color + '20',
                  color: PAYMENT_TYPE_MAP[contractDetail.paymentType]?.color
                }"
              >
                {{ getPaymentTypeText(contractDetail?.paymentType) }}
              </NTag>
            </div>

            <div class="toolbar-right">
              <NSpace>
                <NButton size="small" @click="handleRefresh">
                  <template #icon>
                    <NIcon :component="RefreshOutline" aria-hidden="true" />
                  </template>
                  刷新
                </NButton>
                <NButton v-if="contractDetail?.status !== '4'" size="small" type="success" @click="handleComplete">
                  <template #icon>
                    <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
                  </template>
                  完成
                </NButton>
                <NButton size="small" type="primary" @click="goToEdit">
                  <template #icon>
                    <NIcon :component="CreateOutline" aria-hidden="true" />
                  </template>
                  编辑
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 主要内容区 -->
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 左侧：合同信息和Tab页签 -->
          <NGi :span="2">
            <!-- 合同基本信息 -->
            <NCard :bordered="false">
              <template #header>
                <div class="card-header">
                  <span>合同基本信息</span>
                  <NButton text size="small" @click="basicInfoCollapsed = !basicInfoCollapsed">
                    {{ basicInfoCollapsed ? '展开' : '收起' }}
                  </NButton>
                </div>
              </template>

              <NCollapseTransition :show="!basicInfoCollapsed">
                <div class="contract-header" :style="{ borderLeftColor: '#0088fe' }">
                  <h2 class="contract-title">
                    {{ contractDetail?.name || contractDetail?.contractName || '-' }}
                  </h2>
                </div>

                <div class="contract-meta">
                  <div class="meta-item">
                    <NIcon :component="TimeOutline" aria-hidden="true" />
                    <span>
                      签署日期：{{
                        contractDetail?.signTime?.substring(0, 10) ||
                        contractDetail?.signingDate?.substring(0, 10) ||
                        '-'
                      }}
                    </span>
                    <span class="meta-separator">|</span>
                    <span>
                      开始：{{
                        contractDetail?.startTime?.substring(0, 10) ||
                        contractDetail?.startDate?.substring(0, 10) ||
                        '-'
                      }}
                    </span>
                    <span class="meta-separator">|</span>
                    <span>
                      结束：{{
                        contractDetail?.endTime?.substring(0, 10) || contractDetail?.endDate?.substring(0, 10) || '-'
                      }}
                    </span>
                  </div>
                  <div class="meta-item">
                    <NIcon :component="PersonOutline" aria-hidden="true" />
                    <span>负责人：{{ contractDetail?.principalName || '-' }}</span>
                    <span class="meta-separator">|</span>
                    <span>部门：{{ contractDetail?.deptName || '-' }}</span>
                  </div>
                  <div class="meta-item">
                    <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                    <span>甲方：{{ contractDetail?.partyA || '-' }}</span>
                    <span class="meta-separator">|</span>
                    <span>乙方：{{ contractDetail?.partyB || '-' }}</span>
                  </div>
                </div>

                <NDivider />

                <!-- 合同金额摘要 -->
                <div class="contract-amount-summary">
                  <div class="amount-item">
                    <span class="amount-label">合同金额</span>
                    <span class="amount-value primary">{{ formatMoney(statistics.totalAmount) }}</span>
                  </div>
                  <div class="amount-item">
                    <span class="amount-label">已收款</span>
                    <span class="amount-value success">{{ formatMoney(statistics.receivedAmount) }}</span>
                  </div>
                  <div class="amount-item">
                    <span class="amount-label">已付款</span>
                    <span class="amount-value info">{{ formatMoney(statistics.paidAmount) }}</span>
                  </div>
                  <div class="amount-item">
                    <span class="amount-label">待收/付</span>
                    <span class="amount-value warning">{{ formatMoney(statistics.pendingAmount) }}</span>
                  </div>
                </div>
              </NCollapseTransition>
            </NCard>

            <!-- Tab页签区 -->
            <NCard :bordered="false" style="margin-top: 16px">
              <NTabs v-model:value="currentTab" type="line" :tabs-padding="8" animated>
                <NTabPane v-for="tab in TAB_LIST" :key="tab.key" :name="tab.key" :tab="tab.label">
                  <!-- 收付款Tab使用实际组件 -->
                  <PaymentTab
                    v-if="tab.key === 'payment'"
                    :contract-data="contractDetail"
                    :payment-plan-list="paymentPlanList"
                    :payment-record-list="paymentRecordList"
                    @refresh="loadPaymentData"
                  />
                  <!--
                    20261105-chenweihua 基本信息 Tab 必须单独一条分支：BasicInfo 的 prop 名是 data，
                    而下面通用分支传的是 contract-data，名字对不上时它收到的是 undefined，
                    组件一渲染就抛「Cannot read properties of undefined (reading 'no')」（实测详情页
                    连报 no / partyA / content / belongProject / createBy 五条），基本信息整块空白。
                    {} 兜底只是为满足 ContractDetail 的非空类型，真正渲染时机由外层
                    v-else-if="contractDetail" 保证。
                  -->
                  <BasicInfo v-else-if="tab.key === 'basic'" :data="contractDetail || ({} as ContractDetail)" />
                  <!-- 其他Tab使用动态组件或占位 -->
                  <!--
 20261105-chenweihua 原来这里为「合同任务」单独写了一个显式分支，
                       把 taskList（父层内存副本）和 create/update/delete/addComment 四个事件传下去，
                       父层的处理函数只往数组里 push/splice，刷新即丢。现在任务 Tab 自己对接后端接口，
                       只需要 contract-id / contract-data，落进下面通用分支即可，特例删掉。 
-->
                  <component
                    :is="tab.component"
                    v-else-if="tab.component"
                    :contract-id="contractId"
                    :contract-data="contractDetail"
                  />
                  <NEmpty v-else :description="`${tab.label}功能开发中...`" />
                </NTabPane>
              </NTabs>
            </NCard>
          </NGi>

          <!-- 右侧：统计和操作 -->
          <NGi>
            <!-- 统计数据概览 -->
            <NCard title="收付款统计" :bordered="false">
              <div class="statistics-section">
                <div class="stat-item">
                  <div class="stat-label">合同总金额</div>
                  <div class="stat-value primary">{{ formatMoney(statistics.totalAmount) }}</div>
                </div>
                <NDivider />
                <div class="stat-item">
                  <div class="stat-label">已收款金额</div>
                  <div class="stat-value success">{{ formatMoney(statistics.receivedAmount) }}</div>
                </div>
                <NDivider />
                <div class="stat-item">
                  <div class="stat-label">已付款金额</div>
                  <div class="stat-value info">{{ formatMoney(statistics.paidAmount) }}</div>
                </div>
                <NDivider />
                <div class="stat-item">
                  <div class="stat-label">待收/付金额</div>
                  <div class="stat-value warning">{{ formatMoney(statistics.pendingAmount) }}</div>
                </div>
                <NDivider />
                <div class="stat-item">
                  <div class="stat-label">收款进度</div>
                  <div class="progress-wrapper">
                    <NProgress
                      type="line"
                      :percentage="
                        statistics.totalAmount > 0
                          ? Math.round((statistics.receivedAmount / statistics.totalAmount) * 100)
                          : 0
                      "
                      indicator-text-color="#67c23a"
                      fill-color="#67c23a"
                    />
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 快捷操作 -->
            <NCard title="快捷操作" :bordered="false" style="margin-top: 16px">
              <div class="quick-actions">
                <NButton block style="margin-bottom: 8px">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新建任务
                </NButton>
                <NButton block style="margin-bottom: 8px">
                  <template #icon>
                    <NIcon :component="CashOutline" aria-hidden="true" />
                  </template>
                  添加收款记录
                </NButton>
                <NButton block style="margin-bottom: 8px">
                  <template #icon>
                    <NIcon :component="CardOutline" aria-hidden="true" />
                  </template>
                  添加付款记录
                </NButton>
                <NButton block style="margin-bottom: 8px">
                  <template #icon>
                    <NIcon :component="ReceiptOutline" aria-hidden="true" />
                  </template>
                  添加发票
                </NButton>
                <NButton block>
                  <template #icon>
                    <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                  </template>
                  上传附件
                </NButton>
              </div>
            </NCard>

            <!-- 最近动态 -->
            <NCard title="最近动态" :bordered="false" style="margin-top: 16px">
              <template #extra>
                <NButton text type="primary" size="tiny">查看全部</NButton>
              </template>
              <div class="recent-activities">
                <div v-for="activity in recentActivities" :key="activity.id" class="activity-item">
                  <div class="activity-dot"></div>
                  <div class="activity-content">
                    <div class="activity-action">{{ activity.action }}</div>
                    <div class="activity-meta">
                      <span>{{ activity.operator }}</span>
                      <span class="separator">|</span>
                      <span>{{ activity.time }}</span>
                    </div>
                  </div>
                </div>
                <NEmpty v-if="recentActivities.length === 0" description="暂无动态" size="small" />
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.contract-details-page {
  padding: 16px;
  min-height: 100%;
}

.no-contract {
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

.toolbar-right {
  display: flex;
  align-items: center;
}

.contract-id {
  font-size: 13px;
  color: #666;
}

.contract-content {
  /* 内容区 */
}

:deep(.n-card) {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.contract-header {
  padding-left: 12px;
  border-left: 4px solid;
  margin-bottom: 16px;
}

.contract-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.contract-meta {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #666;
}

.meta-separator {
  color: #e8e8e8;
}

.contract-amount-summary {
  display: flex;
  justify-content: space-between;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.amount-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.amount-label {
  font-size: 12px;
  color: #999;
}

.amount-value {
  font-size: 16px;
  font-weight: 600;
}

.amount-value.primary {
  color: #333;
}

.amount-value.success {
  color: #67c23a;
}

.amount-value.info {
  color: #0088fe;
}

.amount-value.warning {
  color: #e6a23c;
}

.statistics-section {
  display: flex;
  flex-direction: column;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.stat-label {
  font-size: 13px;
  color: #666;
}

.stat-value {
  font-size: 16px;
  font-weight: 600;
}

.stat-value.primary {
  color: #333;
}

.stat-value.success {
  color: #67c23a;
}

.stat-value.info {
  color: #0088fe;
}

.stat-value.warning {
  color: #e6a23c;
}

.progress-wrapper {
  flex: 1;
  margin-left: 16px;
  max-width: 120px;
}

.quick-actions {
  display: flex;
  flex-direction: column;
}

.recent-activities {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.activity-item {
  display: flex;
  gap: 12px;
  position: relative;
}

.activity-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 16px;
  bottom: -16px;
  width: 1px;
  background: var(--hover-bg-color);
}

.activity-dot {
  width: 8px;
  height: 8px;
  background: #0088fe;
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 4px;
}

.activity-content {
  flex: 1;
  min-width: 0;
}

.activity-action {
  font-size: 13px;
  color: #333;
  margin-bottom: 4px;
}

.activity-meta {
  font-size: 12px;
  color: #999;
  display: flex;
  gap: 4px;
}

.separator {
  color: #e8e8e8;
}

.tab-placeholder {
  padding: 40px;
  text-align: center;
  color: #999;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.tab-placeholder p {
  margin: 8px 0;
}

.tab-loading {
  padding: 40px;
  text-align: center;
  color: #666;
}
</style>
