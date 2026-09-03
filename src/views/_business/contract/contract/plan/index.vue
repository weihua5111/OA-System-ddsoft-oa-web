<script setup lang="ts">
/**
 * 合同计划管理页面
 *
 * 提供合同的收付款计划、到期提醒和履约跟踪功能
 */
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}
import {
  NCard,
  NGrid,
  NGi,
  NTabs,
  NTabPane,
  NButton,
  NIcon,
  NSpin,
  NEmpty,
  useMessage,
  NTabsPaneBar
} from 'naive-ui';
import { getLocale } from '@/utils/format';
;
import { PlanList, ReminderSettings, FollowupRecord } from './components';
import type { ContractDetail, PaymentPlanItem, PaymentRecord } from '../types';
import {
  fetchContractList,
  fetchPaymentPlanList,
  fetchPaymentRecordList,
  fetchContractDashboard
} from '../api';

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 当前Tab */
const currentTab = ref('payment-plan');

/** 合同列表 */
const contractList = ref<ContractDetail[]>([]);

/** 选中的合同 */
const selectedContract = ref<ContractDetail | null>(null);

/** 付款计划列表 */
const paymentPlanList = ref<PaymentPlanItem[]>([]);

/** 付款记录列表 */
const paymentRecordList = ref<PaymentRecord[]>([]);

/** 统计数据 */
const statsData = ref({
  pendingPayment: 0,
  pendingReceipt: 0,
  expiringSoon: 0,
  atRisk: 0
});

/** 加载合同列表 */
async function loadContractList() {
  try {
    const res = await fetchContractList({ pageNo: 1, pageSize: 100 });
    if (res?.code === '0' || res?.code === 0) {
      contractList.value = res.data || [];

      // 默认选中第一个
      if (contractList.value.length > 0 && !selectedContract.value) {
        handleSelectContract(contractList.value[0]);
      }
    }
  } catch (error) {
    console.error('加载合同列表失败:', error);
  }
}

/** 加载统计数据 */
async function loadStats() {
  try {
    const res = await fetchContractDashboard();
    if (res?.code === '0' || res?.code === 0) {
      statsData.value = {
        pendingPayment: res.data?.daishou || 0,
        pendingReceipt: res.data?.yingfu || 0,
        expiringSoon: res.data?.expiringSoon || 0,
        atRisk: res.data?.atRisk || 0
      };
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/** 选择合同 */
async function handleSelectContract(contract: ContractDetail) {
  selectedContract.value = contract;

  if (contract.id) {
    await loadPaymentPlans(contract.id);
    await loadPaymentRecords(contract.id);
  }
}

/** 加载付款计划 */
async function loadPaymentPlans(contractId: string) {
  try {
    const res = await fetchPaymentPlanList(contractId);
    if (res?.code === '0' || res?.code === 0) {
      paymentPlanList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载付款计划失败:', error);
  }
}

/** 加载付款记录 */
async function loadPaymentRecords(contractId: string) {
  try {
    const res = await fetchPaymentRecordList(contractId);
    if (res?.code === '0' || res?.code === 0) {
      paymentRecordList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载付款记录失败:', error);
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await Promise.all([
    loadContractList(),
    loadStats()
  ]);
  if (selectedContract.value?.id) {
    await Promise.all([
      loadPaymentPlans(selectedContract.value.id),
      loadPaymentRecords(selectedContract.value.id)
    ]);
  }
  message.success('刷新成功');
}

/** 查看合同详情 */
function goToContractDetail(contract: ContractDetail) {
  router.push({ name: 'contractdetail', query: { id: contract.id } });
}

/** 刷新付款计划 */
async function handleRefreshPlans() {
  if (selectedContract.value?.id) {
    await loadPaymentPlans(selectedContract.value.id);
    message.success('付款计划已刷新');
  }
}

/** 刷新付款记录 */
async function handleRefreshRecords() {
  if (selectedContract.value?.id) {
    await loadPaymentRecords(selectedContract.value.id);
    message.success('付款记录已刷新');
  }
}

onMounted(async () => {
  loading.value = true;
  await Promise.all([
    loadContractList(),
    loadStats()
  ]);
  loading.value = false;
});
</script>

<template>
  <div class="contract-plan-page">
    <NSpin :show="loading">
      <!-- 顶部操作栏 -->
      <NCard :bordered="false" class="toolbar-card">
        <div class="toolbar">
          <div class="toolbar-left">
            <h2 class="page-title">
              <NIcon :component="CalendarOutline" :size="24" aria-hidden="true" />
              合同计划管理
            </h2>
          </div>
          <div class="toolbar-right">
            <NButton @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
              刷新
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 统计卡片 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
        <NGi>
          <NCard :bordered="false" class="stat-card pending-payment">
            <div class="stat-content">
              <div class="stat-icon">
                <NIcon :component="DocumentTextOutline" :size="28" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value">￥{{ formatNumber(statsData.pendingPayment) }}</div>
                <div class="stat-label">待收款金额</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard :bordered="false" class="stat-card pending-receipt">
            <div class="stat-content">
              <div class="stat-icon">
                <NIcon :component="DocumentTextOutline" :size="28" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value">￥{{ formatNumber(statsData.pendingReceipt) }}</div>
                <div class="stat-label">应付金额</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard :bordered="false" class="stat-card expiring-soon">
            <div class="stat-content">
              <div class="stat-icon">
                <NIcon :component="AlertOutline" :size="28" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ statsData.expiringSoon }}</div>
                <div class="stat-label">即将到期</div>
              </div>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard :bordered="false" class="stat-card at-risk">
            <div class="stat-content">
              <div class="stat-icon">
                <NIcon :component="AlertOutline" :size="28" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value">{{ statsData.atRisk }}</div>
                <div class="stat-label">风险合同</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 主要内容区 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="16" class="main-content">
        <!-- 左侧：合同列表 -->
        <NGi :span="1">
          <NCard :bordered="false" title="合同列表" class="contract-list-card">
            <template #header-extra>
              <NButton size="tiny" text type="primary" @click="router.push({ name: 'addcontract' })">
                新建
              </NButton>
            </template>

            <div class="contract-list">
              <div
                v-for="contract in contractList"
                :key="contract.id"
                class="contract-item"
                :class="{ active: selectedContract?.id === contract.id }"
                @click="handleSelectContract(contract)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <div class="contract-name">{{ contract.name || '未命名合同' }}</div>
                <div class="contract-meta">
                  <span class="contract-no">{{ contract.no || '-' }}</span>
                  <span class="contract-money">￥{{ formatNumber(contract.contractMoney) }}</span>
                </div>
              </div>

              <NEmpty v-if="contractList.length === 0" description="暂无合同" />
            </div>
          </NCard>
        </NGi>

        <!-- 右侧：计划详情 -->
        <NGi :span="2">
          <NCard :bordered="false" class="plan-detail-card">
            <template #header>
              <div class="detail-header">
                <span>计划详情</span>
                <NButton
                  v-if="selectedContract"
                  size="tiny"
                  text
                  type="primary"
                  @click="goToContractDetail(selectedContract)"
                >
                  查看合同详情
                </NButton>
              </div>
            </template>

            <NEmpty v-if="!selectedContract" description="请从左侧选择一个合同" />

            <template v-else>
              <div class="selected-contract-info">
                <div class="info-title">{{ selectedContract.name }}</div>
                <div class="info-meta">
                  <span>合同编号：{{ selectedContract.no || '-' }}</span>
                  <span>合同金额：￥{{ formatNumber(selectedContract.contractMoney) }}</span>
                </div>
              </div>

              <NTabs v-model:value="currentTab" type="line" animated>
                <NTabPane name="payment-plan" tab="付款计划">
                  <PlanList
                    :contract-id="selectedContract.id"
                    :list="paymentPlanList"
                    @refresh="handleRefreshPlans"
                  />
                </NTabPane>

                <NTabPane name="payment-record" tab="付款记录">
                  <FollowupRecord
                    :contract-id="selectedContract.id"
                    :list="paymentRecordList"
                    @refresh="handleRefreshRecords"
                  />
                </NTabPane>

                <NTabPane name="reminder" tab="提醒设置">
                  <ReminderSettings
                    :contract="selectedContract"
                  />
                </NTabPane>
              </NTabs>
            </template>
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.contract-plan-page {
  padding: 16px;
  min-height: 100%;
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

.page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-card.pending-payment .stat-icon {
  background: #fff7e6;
  color: #fa8c16;
}

.stat-card.pending-receipt .stat-icon {
  background: #e6f7ff;
  color: #0088fe;
}

.stat-card.expiring-soon .stat-icon {
  background: #fff1f0;
  color: #f5222d;
}

.stat-card.at-risk .stat-icon {
  background: #f9f0ff;
  color: #722ed1;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: #333;
}

.stat-label {
  font-size: 13px;
  color: #666;
  margin-top: 4px;
}

.main-content {
  min-height: 500px;
}

.contract-list-card {
  border-radius: 8px;
  max-height: 600px;
  overflow-y: auto;
}

.contract-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.contract-item {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  border: 2px solid transparent;
}

.contract-item:hover {
  background: #f0f0f0;
}

.contract-item.active {
  border-color: #0088fe;
  background: #f0f7ff;
}

.contract-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.contract-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #999;
}

.contract-money {
  color: #67c23a;
  font-weight: 500;
}

.plan-detail-card {
  border-radius: 8px;
  min-height: 600px;
}

.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.selected-contract-info {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
  margin-bottom: 16px;
}

.info-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.info-meta {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: #666;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
