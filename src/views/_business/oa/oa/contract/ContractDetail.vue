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
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NPopover,
  NResult,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import dayjs from 'dayjs';
import {
  ArrowBackOutline,
  AttachOutline,
  CloudDownloadOutline,
  CreateOutline,
  PersonOutline,
  TrashOutline
} from '@vicons/ionicons5';

// 引入API和类型
import {
  CONTRACT_STATUS_MAP,
  CONTRACT_TYPE_OPTIONS,
  type Contract,
  type ContractPlan,
  PAYMENT_TYPE_OPTIONS,
  type PaymentPlanItem,
  fetchContractDetail,
  fetchContractPlanList
} from '@/service/api/oa';
import { getLocale } from '@/utils/format';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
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

// 状态定义

/** 加载状态 */
const loading = ref(false);

/** 合同详情 */
const contractDetail = ref<Contract | null>(null);

/** 付款计划列表 */
const paymentPlanList = ref<PaymentPlanItem[]>([]);

/** 当前Tab */
const currentTab = ref('basic');

// 表格列定义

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
    render: row => `${row.paymentRatio}%`
  },
  {
    title: '付款金额',
    key: 'paymentAmount',
    width: 120,
    render: row => `¥${row.paymentAmount.toLocaleString(getLocale())}`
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
    render: row => {
      const statusColor = row.status === 'paid' ? 'success' : row.status === 'overdue' ? 'error' : 'warning';
      return h(NTag, { type: statusColor, size: 'small' }, { default: () => row.statusName || row.status });
    }
  }
];

// 计算属性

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
  return Boolean(contractDetail.value?.partyC || contractDetail.value?.partyD);
});

// 方法定义

/**
 * 加载合同详情
 */
async function loadContractDetail() {
  if (!contractId.value) return;

  loading.value = true;
  try {
    const { data, error } = await fetchContractDetail(contractId.value);
    if (error || !data) {
      message.error('加载合同详情失败');
      return;
    }
    contractDetail.value = data;

    // 如果有付款计划，加载付款计划列表
    if (data.paymentPlanList && data.paymentPlanList.length > 0) {
      paymentPlanList.value = data.paymentPlanList;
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
    const { data, error } = await fetchContractPlanList(contractId.value);
    // 服务层将 /oa/contract/plan/list 标为 ContractPlan[]，但该端点实际返回付款计划批次结构，
    // 页面按 PaymentPlanItem 渲染；此处做边界精确断言，待主控协调修正 service 类型。
    if (!error && data) {
      paymentPlanList.value = data as unknown as PaymentPlanItem[];
    }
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

// 生命周期

onMounted(() => {
  loadContractDetail();
});
</script>

<template>
  <div class="contract-detail-container">
    <!-- 加载状态 -->
    <NSpin :show="loading">
      <!-- 基本信息卡片 -->
      <NCard v-if="contractDetail" class="basic-info-card">
        <template #header>
          <div class="card-header">
            <div class="header-left">
              <NButton v-if="mode === 'view'" text @click="handleBack">
                <template #icon>
                  <NIcon :component="ArrowBackOutline" aria-hidden="true" />
                </template>
              </NButton>
              <span class="contract-title">{{ contractDetail.title || contractDetail.name }}</span>
              <NTag :type="statusConfig?.color as any" size="small">
                {{ statusConfig?.label }}
              </NTag>
            </div>
            <div class="header-right">
              <NSpace>
                <NButton type="primary" @click="handleEdit">
                  <template #icon>
                    <NIcon :component="CreateOutline" aria-hidden="true" />
                  </template>
                  编辑
                </NButton>
                <NPopconfirm @positive-click="handleDelete">
                  <template #trigger>
                    <NButton type="error">
                      <template #icon>
                        <NIcon :component="TrashOutline" aria-hidden="true" />
                      </template>
                      删除
                    </NButton>
                  </template>
                  <template #default><span>确定删除该合同吗？此操作不可恢复！</span></template>
                </NPopconfirm>
              </NSpace>
            </div>
          </div>
        </template>

        <!-- 基本信息展示 -->
        <NDescriptions :column="4" label-placement="left" bordered size="small">
          <NDescriptionsItem label="合同编号">
            {{ contractDetail.contractNo || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同状态">
            <NTag :type="statusConfig?.color as any" size="small">
              {{ statusConfig?.label }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="合同类型">
            {{ typeName }}
          </NDescriptionsItem>
          <NDescriptionsItem label="付款类型">
            {{ paymentTypeName }}
          </NDescriptionsItem>
          <NDescriptionsItem label="起止时间" :span="2">
            {{ contractDuration }}
            <span v-if="contractDetail.autoTime" class="duration-tag">({{ contractDetail.autoTime }})</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="签署日期">
            {{ contractDetail.signTime ? dayjs(contractDetail.signTime).format('YYYY-MM-DD') : '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="合同总金额">
            <span class="money-value">{{ formatMoney(contractDetail.contractMoney || contractDetail.amount) }}</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="已收金额">
            <span class="money-value money-received">{{ formatMoney(contractDetail.gathering) }}</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="已付金额">
            <span class="money-value money-paid">{{ formatMoney(contractDetail.payment) }}</span>
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <!-- Tabs区域 -->
      <NCard v-if="contractDetail" class="detail-tabs-card">
        <NTabs v-model:value="currentTab" type="line" animated>
          <!-- 基本信息Tab -->
          <NTabPane name="basic" tab="基本信息">
            <NGrid :cols="2" :x-gap="24">
              <!-- 甲乙丙丁方信息 -->
              <NGi>
                <NCard title="相对方信息" size="small" class="party-card">
                  <NDescriptions :column="1" label-placement="left" size="small">
                    <NDescriptionsItem label="甲方">
                      {{ partyInfo?.partyA || '-' }}
                    </NDescriptionsItem>
                    <NDescriptionsItem label="乙方">
                      {{ partyInfo?.partyB || '-' }}
                    </NDescriptionsItem>
                    <NDescriptionsItem v-if="partyInfo?.partyC" label="丙方">
                      {{ partyInfo?.partyC }}
                    </NDescriptionsItem>
                    <NDescriptionsItem v-if="partyInfo?.partyD" label="丁方">
                      {{ partyInfo?.partyD }}
                    </NDescriptionsItem>
                  </NDescriptions>
                </NCard>
              </NGi>

              <!-- 人员信息 -->
              <NGi>
                <NCard title="人员信息" size="small" class="person-card">
                  <!-- 负责人 -->
                  <div v-if="contractDetail.principalName" class="person-section">
                    <div class="person-label">
                      <NIcon :component="PersonOutline" aria-hidden="true" />
                      <span>负责人</span>
                    </div>
                    <NPopover trigger="hover" placement="right">
                      <template #trigger>
                        <div class="person-item">
                          <NAvatar :src="contractDetail.principalImage" :size="32" round />
                          <span>{{ contractDetail.principalName }}</span>
                        </div>
                      </template>
                      <template #default>
                        <div class="user-popover">
                          <div>姓名: {{ contractDetail.principalName }}</div>
                          <div>工号: {{ contractDetail.principal }}</div>
                        </div>
                      </template>
                    </NPopover>
                  </div>

                  <!-- 合同成员 -->
                  <div
                    v-if="contractDetail.contractMember && contractDetail.contractMember.length > 0"
                    class="person-section"
                  >
                    <div class="person-label">
                      <NIcon :component="PersonOutline" aria-hidden="true" />
                      <span>合同成员</span>
                    </div>
                    <div class="person-list">
                      <NPopover
                        v-for="member in contractDetail.contractMember"
                        :key="member.userId"
                        trigger="hover"
                        placement="right"
                      >
                        <template #trigger>
                          <div class="person-item">
                            <NAvatar :src="member.userImage" :size="32" round />
                            <span>{{ member.userName }}</span>
                          </div>
                        </template>
                        <template #default>
                          <div class="user-popover">
                            <div>姓名: {{ member.userName }}</div>
                            <div>工号: {{ member.userId }}</div>
                          </div>
                        </template>
                      </NPopover>
                    </div>
                  </div>

                  <!-- 抄送成员 -->
                  <div
                    v-if="contractDetail.cCpersonnel && contractDetail.cCpersonnel.length > 0"
                    class="person-section"
                  >
                    <div class="person-label">
                      <NIcon :component="PersonOutline" aria-hidden="true" />
                      <span>抄送成员</span>
                    </div>
                    <div class="person-list">
                      <NPopover
                        v-for="cc in contractDetail.cCpersonnel"
                        :key="cc.userId"
                        trigger="hover"
                        placement="right"
                      >
                        <template #trigger>
                          <div class="person-item">
                            <NAvatar :src="cc.userImage" :size="32" round />
                            <span>{{ cc.userName }}</span>
                          </div>
                        </template>
                        <template #default>
                          <div class="user-popover">
                            <div>姓名: {{ cc.userName }}</div>
                            <div>工号: {{ cc.userId }}</div>
                          </div>
                        </template>
                      </NPopover>
                    </div>
                  </div>
                </NCard>
              </NGi>
            </NGrid>

            <!-- 主要内容 -->
            <NCard v-if="contractDetail.content" title="主要内容" size="small" class="content-card">
              <div class="content-text" v-html="sanitizeRichTextHtml(contractDetail.content)"></div>
            </NCard>

            <!-- 重要条款 -->
            <NCard v-if="contractDetail.important" title="重要条款" size="small" class="content-card">
              <div class="content-text" v-html="sanitizeRichTextHtml(contractDetail.important)"></div>
            </NCard>

            <!-- 说明备注 -->
            <NCard v-if="contractDetail.remarks" title="说明备注" size="small" class="content-card">
              <div class="content-text" v-html="sanitizeRichTextHtml(contractDetail.remarks)"></div>
            </NCard>

            <!-- 合同附件 -->
            <NCard
              v-if="contractDetail.fileList && contractDetail.fileList.length > 0"
              title="合同附件"
              size="small"
              class="content-card"
            >
              <NSpace vertical :size="8">
                <div v-for="file in contractDetail.fileList" :key="file.id" class="file-item">
                  <NIcon :component="AttachOutline" :size="16" aria-hidden="true" />
                  <a :href="file.filePath" target="_blank" class="file-name">
                    {{ file.fileName }}
                  </a>
                  <NButton text type="primary" size="small" @click="handleDownload(file)">
                    <template #icon>
                      <NIcon :component="CloudDownloadOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </div>
              </NSpace>
            </NCard>
          </NTabPane>

          <!-- 付款计划Tab -->
          <NTabPane name="payment" tab="付款计划">
            <NDataTable
              :columns="paymentPlanColumns"
              :data="paymentPlanList"
              :pagination="false"
              :row-key="(row: PaymentPlanItem) => row.id || Math.random()"
              striped
              size="small"
            />
            <NEmpty v-if="paymentPlanList.length === 0" description="暂无付款计划" />
          </NTabPane>
        </NTabs>
      </NCard>

      <!-- 无数据状态 -->
      <NResult v-if="!loading && !contractDetail" status="info" title="暂无数据" description="未找到合同信息">
        <template #footer>
          <NButton type="primary" @click="handleBack">返回列表</NButton>
        </template>
      </NResult>
    </NSpin>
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
  color: var(--text-1);
}

.header-right {
  display: flex;
  gap: 8px;
}

/* 金额样式 */
.money-value {
  font-weight: 600;
  color: var(--text-1);
}

.money-received {
  color: #52c41a;
}

.money-paid {
  color: #ff4d4f;
}

.duration-tag {
  margin-left: 8px;
  color: var(--text-3);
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
  color: var(--text-2);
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
  color: var(--text-1);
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
  color: rgb(var(--primary-color));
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
