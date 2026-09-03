<script setup lang="ts">
/**
 * 合同详情页面
 * 
 * 功能：
 * 1. 基本信息展示（编号、标题、状态、金额等）
 * 2. 甲乙丙丁方信息展示
 * 3. 合同成员和抄送人展示
 * 4. 主要内容、重要条款、说明备注展示
 * 5. 合同附件展示和下载
 * 6. 付款计划展示
 * 
 * @author chenweihua
 * @version 1.0.0
 */
import { ref, computed, onMounted, h } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import {
  NCard, NGrid, NGi, NButton, NTabs, NTabPane,
  NTag, NIcon, NSpace, NAvatar, NPopover, NImage, NImageGroup,
  NDescriptions, NDescriptionsItem, NEmpty, NSpin, useMessage,
  NDrawer, NDataTable, NBadge, NResult
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import dayjs from 'dayjs';

// 引入API和类型
import {
  fetchContractDetail,
  fetchContractPlanList,
  type Contract,
  type ContractPlan,
  type PaymentPlanItem,
  CONTRACT_STATUS_MAP,
  CONTRACT_TYPE_OPTIONS,
  PAYMENT_TYPE_OPTIONS
} from '@/service/api/oa';
import { getLocale } from '@/utils/format';

// Props定义
interface Props {
  contractId?: string;
  mode?: 'view' | 'drawer';
}

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  mode: 'view'
});

// Emits定义
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'edit', contract: Contract): void;
  (e: 'delete', id: string): void;
}>();

// 路由
const router = useRouter();
const route = useRoute();

// 消息实例
const message = useMessage();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 合同详情 */
const contractDetail = ref<Contract | null>(null);

/** 付款计划列表 */
const paymentPlanList = ref<PaymentPlanItem[]>([]);

/** 当前Tab */
const currentTab = ref('basic');

// ==================== 表格列定义 ====================

/** 付款计划列 */
const paymentPlanColumns: DataTableColumns<PaymentPlanItem> = [
  {
    title: '总批次',
    key: 'totalBatch',
    width: 80
  },
  {
    title: '第几批次',
    key: 'currentBatch',
    width: 100
  },
  {
    title: '付款比例',
    key: 'paymentRatio',
    width: 100,
    render: (row) => `${row.paymentRatio}%`
  },
  {
    title: '付款金额',
    key: 'paymentAmount',
    width: 120,
    render: (row) => `¥${row.paymentAmount.toLocaleString(getLocale())}`
  },
  {
    title: '付款条件',
    key: 'paymentCondition',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '验收标准',
    key: 'acceptanceStandard',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算方式',
    key: 'settlementMethod',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '账期',
    key: 'accountPeriod',
    width: 100
  },
  {
    title: '任务时间',
    key: 'taskTime',
    width: 120
  },
  {
    title: '付款状态',
    key: 'statusName',
    width: 100,
    render: (row) => {
      const statusColor = row.status === 'paid' ? 'success' : row.status === 'overdue' ? 'error' : 'warning';
      return h(NTag, { type: statusColor, size: 'small' }, { default: () => row.statusName || row.status });
    }
  }
];

// ==================== 计算属性 ====================

/** 合同ID */
const contractId = computed(() => {
  return props.contractId || (route.params.id as string) || (route.query.id as string) || '';
});

/** 合同状态配置 */
const statusConfig = computed(() => {
  if (!contractDetail.value) return null;
  return CONTRACT_STATUS_MAP[contractDetail.value.status] || { label: contractDetail.value.status, color: 'default' };
});

/** 合同类型名称 */
const typeName = computed(() => {
  if (!contractDetail.value) return '-';
  const typeMap: Record<number, string> = { 1: '正式合同', 2: '临时合同', 3: '编外合同' };
  return typeMap[contractDetail.value.type] || '-';
});

/** 付款类型名称 */
const paymentTypeName = computed(() => {
  if (!contractDetail.value) return '-';
  return contractDetail.value.paymentType === 1 ? '收款' : '付款';
});

/** 合同期限 */
const contractDuration = computed(() => {
  if (!contractDetail.value?.startTime || !contractDetail.value?.endTime) return '-';
  return `${contractDetail.value.startTime} - ${contractDetail.value.endTime}`;
});

/** 甲方信息 */
const partyInfo = computed(() => {
  const party = contractDetail.value;
  if (!party) return null;
  return {
    partyA: party.partyA,
    partyB: party.partyB,
    partyC: party.partyC,
    partyD: party.partyD
  };
});

/** 有丙方或丁方 */
const hasMoreParties = computed(() => {
  return !!(contractDetail.value?.partyC || contractDetail.value?.partyD);
});

// ==================== 方法定义 ====================

/**
 * 加载合同详情
 */
async function loadContractDetail() {
  if (!contractId.value) return;
  
  loading.value = true;
  try {
    const res = await fetchContractDetail(contractId.value);
    contractDetail.value = res;
    
    // 如果有付款计划，加载付款计划列表
    if (res.paymentPlanList && res.paymentPlanList.length > 0) {
      paymentPlanList.value = res.paymentPlanList;
    } else {
      await loadPaymentPlan();
    }
  } catch (error) {
    message.error('加载合同详情失败');
    console.error('Contract detail load error:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 加载付款计划
 */
async function loadPaymentPlan() {
  if (!contractId.value) return;
  
  try {
    const res = await fetchContractPlanList(contractId.value);
    paymentPlanList.value = res;
  } catch (error) {
    console.error('Payment plan load error:', error);
  }
}

/**
 * 返回列表
 */
function handleBack() {
  router.push({ name: 'oa_contract_list' });
}

/**
 * 编辑合同
 */
function handleEdit() {
  if (contractDetail.value) {
    emit('edit', contractDetail.value);
    router.push({ name: 'oa_contract_add', query: { id: contractDetail.value.id, type: 'edit' } });
  }
}

/**
 * 删除合同
 */
function handleDelete() {
  if (!contractDetail.value) return;
  
  // 触发确认删除事件
  emit('delete', contractDetail.value.id);
}

/**
 * 下载附件
 */
function handleDownload(file: { fileName: string; filePath: string }) {
  const link = document.createElement('a');
  link.href = file.filePath;
  link.download = file.fileName;
  link.target = '_blank';
  link.click();
}

/**
 * 格式化金额
 */
function formatMoney(amount: number | undefined): string {
  if (amount === undefined || amount === null) return '-';
  return `¥${amount.toLocaleString(getLocale())}`;
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadContractDetail();
});
</script>

<template>
  <div class="contract-detail-container">
    <!-- 加载状态 -->
    <n-spin :show="loading">
      <!-- 基本信息卡片 -->
      <n-card class="basic-info-card" v-if="contractDetail">
        <template #header>
          <div class="card-header">
            <div class="header-left">
              <n-button text @click="handleBack" v-if="mode === 'view'">
                <template #icon>
                  <n-icon :component="ArrowBackOutline" aria-hidden="true" />
                </template>
              </n-button>
              <span class="contract-title">{{ contractDetail.title || contractDetail.name }}</span>
              <n-tag :type="statusConfig?.color as any" size="small">
                {{ statusConfig?.label }}
              </n-tag>
            </div>
            <div class="header-right">
              <n-space>
                <n-button type="primary" @click="handleEdit">
                  <template #icon>
                    <n-icon :component="CreateOutline" aria-hidden="true" />
                  </template>
                  编辑
                </n-button>
                <n-popconfirm @positive-click="handleDelete">
                  <template #trigger>
                    <n-button type="error">
                      <template #icon>
                        <n-icon :component="TrashOutline" aria-hidden="true" />
                      </template>
                        删除
                      </n-button>
                    </template>
                    <template #default><span>确定删除该合同吗？此操作不可恢复！</span></template>
                </n-popconfirm>
              </n-space>
            </div>
          </div>
        </template>

        <!-- 基本信息展示 -->
        <n-descriptions :column="4" label-placement="left" bordered size="small">
          <n-descriptions-item label="合同编号">
            {{ contractDetail.contractNo || '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同状态">
            <n-tag :type="statusConfig?.color as any" size="small">
              {{ statusConfig?.label }}
            </n-tag>
          </n-descriptions-item>
          <n-descriptions-item label="合同类型">
            {{ typeName }}
          </n-descriptions-item>
          <n-descriptions-item label="付款类型">
            {{ paymentTypeName }}
          </n-descriptions-item>
          <n-descriptions-item label="起止时间" :span="2">
            {{ contractDuration }}
            <span v-if="contractDetail.autoTime" class="duration-tag">
              ({{ contractDetail.autoTime }})
            </span>
          </n-descriptions-item>
          <n-descriptions-item label="签署日期">
            {{ contractDetail.signTime ? dayjs(contractDetail.signTime).format('YYYY-MM-DD') : '-' }}
          </n-descriptions-item>
          <n-descriptions-item label="合同总金额">
            <span class="money-value">{{ formatMoney(contractDetail.contractMoney || contractDetail.amount) }}</span>
          </n-descriptions-item>
          <n-descriptions-item label="已收金额">
            <span class="money-value money-received">{{ formatMoney(contractDetail.gathering) }}</span>
          </n-descriptions-item>
          <n-descriptions-item label="已付金额">
            <span class="money-value money-paid">{{ formatMoney(contractDetail.payment) }}</span>
          </n-descriptions-item>
        </n-descriptions>
      </n-card>

      <!-- Tabs区域 -->
      <n-card class="detail-tabs-card" v-if="contractDetail">
        <n-tabs type="line" animated v-model:value="currentTab">
          <!-- 基本信息Tab -->
          <n-tab-pane name="basic" tab="基本信息">
            <n-grid :cols="2" :x-gap="24">
              <!-- 甲乙丙丁方信息 -->
              <n-gi>
                <n-card title="相对方信息" size="small" class="party-card">
                  <n-descriptions :column="1" label-placement="left" size="small">
                    <n-descriptions-item label="甲方">
                      {{ partyInfo?.partyA || '-' }}
                    </n-descriptions-item>
                    <n-descriptions-item label="乙方">
                      {{ partyInfo?.partyB || '-' }}
                    </n-descriptions-item>
                    <n-descriptions-item v-if="partyInfo?.partyC" label="丙方">
                      {{ partyInfo?.partyC }}
                    </n-descriptions-item>
                    <n-descriptions-item v-if="partyInfo?.partyD" label="丁方">
                      {{ partyInfo?.partyD }}
                    </n-descriptions-item>
                  </n-descriptions>
                </n-card>
              </n-gi>

              <!-- 人员信息 -->
              <n-gi>
                <n-card title="人员信息" size="small" class="person-card">
                  <!-- 负责人 -->
                  <div class="person-section" v-if="contractDetail.principalName">
                    <div class="person-label">
                      <n-icon :component="PersonOutline" aria-hidden="true" />
                      <span>负责人</span>
                    </div>
                    <n-popover trigger="hover" placement="right">
                      <template #trigger>
                        <div class="person-item">
                          <n-avatar
                            :src="contractDetail.principalImage"
                            :size="32"
                            round
                          />
                          <span>{{ contractDetail.principalName }}</span>
                        </div>
                      </template>
                      <template #default>
                        <div class="user-popover">
                          <div>姓名: {{ contractDetail.principalName }}</div>
                          <div>工号: {{ contractDetail.principal }}</div>
                        </div>
                      </template>
                    </n-popover>
                  </div>

                  <!-- 合同成员 -->
                  <div class="person-section" v-if="contractDetail.contractMember && contractDetail.contractMember.length > 0">
                    <div class="person-label">
                      <n-icon :component="PersonOutline" aria-hidden="true" />
                      <span>合同成员</span>
                    </div>
                    <div class="person-list">
                      <n-popover
                        v-for="member in contractDetail.contractMember"
                        :key="member.userId"
                        trigger="hover"
                        placement="right"
                      >
                        <template #trigger>
                          <div class="person-item">
                            <n-avatar
                              :src="member.userImage"
                              :size="32"
                              round
                            />
                            <span>{{ member.userName }}</span>
                          </div>
                        </template>
                        <template #default>
                          <div class="user-popover">
                            <div>姓名: {{ member.userName }}</div>
                            <div>工号: {{ member.userId }}</div>
                          </div>
                        </template>
                      </n-popover>
                    </div>
                  </div>

                  <!-- 抄送成员 -->
                  <div class="person-section" v-if="contractDetail.cCpersonnel && contractDetail.cCpersonnel.length > 0">
                    <div class="person-label">
                      <n-icon :component="PersonOutline" aria-hidden="true" />
                      <span>抄送成员</span>
                    </div>
                    <div class="person-list">
                      <n-popover
                        v-for="cc in contractDetail.cCpersonnel"
                        :key="cc.userId"
                        trigger="hover"
                        placement="right"
                      >
                        <template #trigger>
                          <div class="person-item">
                            <n-avatar
                              :src="cc.userImage"
                              :size="32"
                              round
                            />
                            <span>{{ cc.userName }}</span>
                          </div>
                        </template>
                        <template #default>
                          <div class="user-popover">
                            <div>姓名: {{ cc.userName }}</div>
                            <div>工号: {{ cc.userId }}</div>
                          </div>
                        </template>
                      </n-popover>
                    </div>
                  </div>
                </n-card>
              </n-gi>
            </n-grid>

            <!-- 主要内容 -->
            <n-card title="主要内容" size="small" class="content-card" v-if="contractDetail.content">
              <div class="content-text" v-html="contractDetail.content"></div>
            </n-card>

            <!-- 重要条款 -->
            <n-card title="重要条款" size="small" class="content-card" v-if="contractDetail.important">
              <div class="content-text" v-html="contractDetail.important"></div>
            </n-card>

            <!-- 说明备注 -->
            <n-card title="说明备注" size="small" class="content-card" v-if="contractDetail.remarks">
              <div class="content-text" v-html="contractDetail.remarks"></div>
            </n-card>

            <!-- 合同附件 -->
            <n-card title="合同附件" size="small" class="content-card" v-if="contractDetail.fileList && contractDetail.fileList.length > 0">
              <n-space vertical :size="8">
                <div
                  v-for="file in contractDetail.fileList"
                  :key="file.id"
                  class="file-item"
                >
                  <n-icon :component="AttachOutline" :size="16" aria-hidden="true" />
                  <a :href="file.filePath" target="_blank" class="file-name">
                    {{ file.fileName }}
                  </a>
                  <n-button
                    text
                    type="primary"
                    size="small"
                    @click="handleDownload(file)"
                  >
                    <template #icon>
                      <n-icon :component="CloudDownloadOutline" aria-hidden="true" />
                    </template>
                  </n-button>
                </div>
              </n-space>
            </n-card>
          </n-tab-pane>

          <!-- 付款计划Tab -->
          <n-tab-pane name="payment" tab="付款计划">
            <n-data-table
              :columns="paymentPlanColumns"
              :data="paymentPlanList"
              :pagination="false"
              :row-key="(row: PaymentPlanItem) => row.id || Math.random()"
              striped
              size="small"
            />
            <n-empty v-if="paymentPlanList.length === 0" description="暂无付款计划" />
          </n-tab-pane>
        </n-tabs>
      </n-card>

      <!-- 无数据状态 -->
      <n-result
        v-if="!loading && !contractDetail"
        status="info"
        title="暂无数据"
        description="未找到合同信息"
      >
        <template #footer>
          <n-button type="primary" @click="handleBack">返回列表</n-button>
        </template>
      </n-result>
    </n-spin>
  </div>
</template>

<style scoped>
.contract-detail-container {
  padding: 16px;
  min-height: 100%;
}

/* 基本信息卡片 */
.basic-info-card {
  margin-bottom: 12px;
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.contract-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.header-right {
  display: flex;
  gap: 8px;
}

/* 金额样式 */
.money-value {
  font-weight: 600;
  color: #333;
}

.money-received {
  color: #52c41a;
}

.money-paid {
  color: #ff4d4f;
}

.duration-tag {
  margin-left: 8px;
  color: #999;
  font-size: 12px;
}

/* 详情卡片 */
.detail-tabs-card {
  border-radius: 8px;
}

/* 甲乙丙丁方卡片 */
.party-card,
.person-card {
  margin-bottom: 12px;
  border-radius: 8px;
}

/* 人员信息 */
.person-section {
  margin-bottom: 16px;
}

.person-section:last-child {
  margin-bottom: 0;
}

.person-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}

.person-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.person-item {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background 0.2s;
}

.person-item:hover {
  background: var(--hover-bg-color);
}

.user-popover {
  padding: 4px;
  font-size: 12px;
  line-height: 1.6;
}

/* 内容卡片 */
.content-card {
  margin-top: 12px;
  border-radius: 8px;
}

.content-text {
  line-height: 1.8;
  color: #333;
  white-space: pre-wrap;
}

/* 附件样式 */
.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.file-name {
  flex: 1;
  color: #1890ff;
  text-decoration: none;
}

.file-name:hover {
  text-decoration: underline;
}

/* 响应式 */
@media (max-width: 768px) {
  .basic-info-card :deep(.n-descriptions) {
    font-size: 12px;
  }
  
  .card-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
}
</style>
