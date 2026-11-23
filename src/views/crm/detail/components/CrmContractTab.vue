<script setup lang="ts">
/**
 * CRM客户详情页 - 关联合同Tab组件
 *
 * 功能说明：
 * 1. 展示客户关联的所有合同列表
 * 2. 合同统计：合同总金额、履约情况、已回款、待回款
 * 3. 快速创建：从客户页直接新建合同
 * 4. 合同到期提醒
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NProgress,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';

// 20260825-修复：CrmContractStatusLabels/Colors 及相关类型实际定义在 crm/contract/types，
// fetchContractStatistics 实际定义在 @/service/api/contract（与 fetchContractList 同为 /system/contract 前缀）
import { AddOutline, AlertCircleOutline, CashOutline, DocumentTextOutline, RefreshOutline } from '@vicons/ionicons5';
import { fetchContractStatistics } from '@/service/api/contract';
import { getLocale } from '@/utils/format';
import type { CrmContract, CrmContractQuery, CrmContractStatistics, CrmContractStatus } from '../../contract/types';
import { CrmContractStatusColors, CrmContractStatusLabels } from '../../contract/types';
import { fetchContractListWithPage } from '../../../_business/contract/contract/api';
import {
  fetchContractList as fetchCrmDemoContractList,
  fetchContractStatistics as fetchCrmDemoContractStatistics
} from '../../contract/api';
import { demoMode } from '../../demo/mode';
</script>

<script lang="ts">
// 补充CashOutline图标导入（如果NaiveUI内置图标没有）
defineOptions({
  components: { CashOutline }
});

interface Props {
  /** 客户ID */
  customerId: string;
  /** 客户名称 */
  customerName?: string;
}

const props = defineProps<Props>();

const router = useRouter();
const message = useMessage();

/** 合同列表数据 */
const contractList = ref<CrmContract[]>([]);

/** 合同统计数据 */
const statistics = ref<CrmContractStatistics | null>(null);

/** 加载状态 */
const loading = ref(false);

/** 分页参数 */
const pagination = ref({
  pageNo: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50]
});

/** 总数 */
const total = ref(0);

/** 计算属性：即将到期的合同数量 */
const expiringContractsCount = computed(() => {
  if (!contractList.value.length) return 0;
  const now = new Date();
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return contractList.value.filter(c => {
    if (!c.expireDate) return false;
    const expireDate = new Date(c.expireDate);
    return expireDate > now && expireDate <= thirtyDaysLater;
  }).length;
});

/** 计算属性：已过期的合同数量 */
const expiredContractsCount = computed(() => {
  if (!contractList.value.length) return 0;
  const now = new Date();
  return contractList.value.filter(c => {
    if (!c.expireDate) return false;
    return new Date(c.expireDate) < now;
  }).length;
});

/** 计算属性：履约中合同数量 */
const activeContractsCount = computed(() => {
  return contractList.value.filter(c => c.contractStatus === 'effective').length;
});

/** 格式化金额 */
function formatMoney(amount: number): string {
  if (!amount) return '0';
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(2)}亿`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(2)}万`;
  return amount.toLocaleString(getLocale());
}

/** 获取合同状态标签 */
function getStatusLabel(status: CrmContractStatus): string {
  return CrmContractStatusLabels[status] || '未知';
}

/** 获取合同状态颜色 */
function getStatusColor(status: CrmContractStatus): string {
  return CrmContractStatusColors[status] || '#999';
}

/** 加载合同列表 */
async function loadContractList() {
  loading.value = true;
  try {
    // 20261123-chenweihua：演示态读 CRM 合同演示数据，避免无后端时弹「加载合同列表失败」
    if (demoMode.value) {
      const demo = await fetchCrmDemoContractList({
        pageNo: pagination.value.pageNo,
        pageSize: pagination.value.pageSize,
        customerId: props.customerId
      } as never);
      contractList.value = demo.data.rows as unknown as CrmContract[];
      total.value = demo.data.total;
      return;
    }
    const queryParams: CrmContractQuery = {
      pageNo: pagination.value.pageNo,
      pageSize: pagination.value.pageSize,
      customerId: props.customerId
    };
    const res = await fetchContractListWithPage(queryParams);
    if (res?.code === '0' && res.data) {
      // 20261104-chenweihua 合同列表接口的负载已在 api.ts 归一为 {list,total,...}，
      // 这里原来读的 rows/total 是 CRM 假数据接口的形状，换成真实接口后恒为 undefined。
      // 注意：后端 SysContractQuery 没有「客户」维度（库里也无 customer_id 关联列），
      // 所以 customerId 目前只是被忽略，展示的是全部合同；要按客户过滤需先补关联字段。
      contractList.value = res.data.list as unknown as CrmContract[];
      total.value = res.data.total;
    }
  } catch (error) {
    console.error('加载合同列表失败:', error);
    message.error('加载合同列表失败');
  } finally {
    loading.value = false;
  }
}

/** 加载合同统计 */
async function loadStatistics() {
  try {
    // 20261123-chenweihua：演示态读 CRM 合同演示统计，避免无后端时静默失败
    if (demoMode.value) {
      const demo = await fetchCrmDemoContractStatistics();
      statistics.value = demo.data;
      return;
    }
    const res = await fetchContractStatistics();
    if (res?.data) {
      statistics.value = res.data;
    }
  } catch (error) {
    console.error('加载合同统计失败:', error);
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await Promise.all([loadContractList(), loadStatistics()]);
  message.success('刷新成功');
}

/** 分页变化 */
async function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  await loadContractList();
}

/** 每页条数变化 */
async function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.pageNo = 1;
  await loadContractList();
}

/** 新建合同（20261105-chenweihua：'addcontract' 从未在路由表里存在过，点击必失败并抛 No match for，统一走已注册的 oa_contract_add） */
function handleCreateContract() {
  router.push({
    name: 'oa_contract_add',
    query: { type: 'add', customerId: props.customerId, customerName: props.customerName }
  });
}

/** 查看合同详情 */
function handleViewContract(contract: CrmContract) {
  router.push({
    name: 'contract_contract_detail',
    query: { id: contract.id }
  });
}

/** 编辑合同（20261105-chenweihua：同上，编辑态由 query.type 区分） */
function handleEditContract(contract: CrmContract) {
  router.push({
    name: 'oa_contract_add',
    query: { id: contract.id, type: 'edit' }
  });
}

/** 判断是否即将到期（30天内） */
function isExpiringSoon(expireDate: string): boolean {
  if (!expireDate) return false;
  const now = new Date();
  const expire = new Date(expireDate);
  const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return expire > now && expire <= thirtyDaysLater;
}

/** 判断是否已过期 */
function isExpired(expireDate: string): boolean {
  if (!expireDate) return false;
  return new Date(expireDate) < new Date();
}

/** 计算回款进度百分比 */
function calculateReceivedPercent(contract: CrmContract): number {
  if (!contract.contractAmount) return 0;
  return Math.round((contract.receivedAmount / contract.contractAmount) * 100);
}

/** 表格列配置 */
const columns: DataTableColumns<CrmContract> = [
  {
    title: '合同编号',
    key: 'contractNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同名称',
    key: 'contractName',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => row.contractName || row.contractName || '-'
  },
  {
    title: '合同金额',
    key: 'contractAmount',
    width: 130,
    align: 'right',
    render: row => `¥${formatMoney(row.contractAmount)}`
  },
  {
    title: '已回款',
    key: 'receivedAmount',
    width: 130,
    align: 'right',
    render: row => {
      const percent = calculateReceivedPercent(row);
      return h('div', { class: 'amount-cell' }, [
        h('span', { class: 'amount-value' }, `¥${formatMoney(row.receivedAmount)}`),
        h(NProgress, {
          type: 'line',
          percentage: percent,
          showIndicator: false,
          height: 4,
          color: '#22c55e',
          railColor: '#e5e7eb',
          style: { marginTop: '4px' }
        })
      ]);
    }
  },
  {
    title: '签订日期',
    key: 'signedDate',
    width: 110,
    render: row => row.signedDate?.substring(0, 10) || '-'
  },
  {
    title: '到期日期',
    key: 'expireDate',
    width: 120,
    render: row => {
      const expireDate = row.expireDate;
      if (!expireDate) return '-';
      const isExpiring = isExpiringSoon(expireDate);
      const isOverdue = isExpired(expireDate);
      const tagType = isOverdue ? 'error' : isExpiring ? 'warning' : 'default';
      return h(NTag, { type: tagType as any, size: 'small' }, () => expireDate.substring(0, 10));
    }
  },
  {
    title: '状态',
    key: 'contractStatus',
    width: 100,
    align: 'center',
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          style: {
            backgroundColor: `${getStatusColor(row.contractStatus)}20`,
            color: getStatusColor(row.contractStatus),
            border: 'none'
          }
        },
        () => getStatusLabel(row.contractStatus)
      )
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            onClick: () => handleViewContract(row)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: 'primary',
            onClick: () => handleEditContract(row)
          },
          { default: () => '编辑' }
        )
      ])
  }
];

// 加载数据
onMounted(async () => {
  await Promise.all([loadContractList(), loadStatistics()]);
});

// 暴露方法给父组件
defineExpose({
  reload: handleRefresh
});
</script>

<template>
  <div class="crm-contract-tab">
    <!-- 统计卡片区 -->
    <NGrid :cols="4" :x-gap="12" :y-gap="12" class="statistics-grid">
      <NGi>
        <NCard size="small" class="stat-card stat-total">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="DocumentTextOutline" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ contractList.length }}</div>
              <div class="stat-label">合同总数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card stat-amount">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="CashOutline" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ formatMoney(statistics?.totalAmount || 0) }}</div>
              <div class="stat-label">合同总金额</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card stat-received">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="CashOutline" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ formatMoney(statistics?.receivedAmount || 0) }}</div>
              <div class="stat-label">已回款金额</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card stat-pending">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="CashOutline" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ formatMoney(statistics?.pendingAmount || 0) }}</div>
              <div class="stat-label">待回款金额</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 合同到期提醒 -->
    <NAlert
      v-if="expiringContractsCount > 0 || expiredContractsCount > 0"
      type="warning"
      class="reminder-alert"
      title="合同到期提醒"
    >
      <template #icon>
        <NIcon :component="AlertCircleOutline" aria-hidden="true" />
      </template>
      <div class="reminder-content">
        <span v-if="expiredContractsCount > 0" class="reminder-item">已过期 {{ expiredContractsCount }} 个合同</span>
        <span v-if="expiringContractsCount > 0" class="reminder-item">
          即将到期的合同 {{ expiringContractsCount }} 个
        </span>
      </div>
    </NAlert>

    <!-- 操作栏 -->
    <div class="toolbar">
      <div class="toolbar-left">
        <span v-if="customerName" class="customer-info">
          当前客户：
          <strong>{{ customerName }}</strong>
        </span>
      </div>
      <div class="toolbar-right">
        <NButton size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton type="primary" size="small" @click="handleCreateContract">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新建合同
        </NButton>
      </div>
    </div>

    <!-- 合同列表 -->
    <NCard size="small" :bordered="false" class="contract-list-card">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="contractList"
          :pagination="{
            page: pagination.pageNo,
            pageSize: pagination.pageSize,
            pageSizes: pagination.pageSizes,
            showSizePicker: true,
            showQuickJumper: true,
            onUpdatePage: handlePageChange,
            onUpdatePageSize: handlePageSizeChange
          }"
          :row-key="(row: CrmContract) => row.id"
          :loading="loading"
          size="small"
          :scroll-x="1200"
        />

        <NEmpty v-if="!loading && contractList.length === 0" description="暂无合同" class="empty-wrapper">
          <template #extra>
            <NButton type="primary" size="small" @click="handleCreateContract">立即创建合同</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.crm-contract-tab {
  padding: 0;
}

/* 统计卡片样式 */
.statistics-grid {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
}

.stat-card :deep(.n-card__content) {
  padding: 12px 16px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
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

.stat-total .stat-icon {
  background: rgb(var(--primary-color) / 0.06);
  color: #3b82f6;
}

.stat-amount .stat-icon {
  background: #f0fdf4;
  color: #22c55e;
}

.stat-received .stat-icon {
  background: #fef3c7;
  color: #f59e0b;
}

.stat-pending .stat-icon {
  background: #fce7f3;
  color: #ec4899;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}

/* 提醒样式 */
.reminder-alert {
  margin-bottom: 16px;
  border-radius: 8px;
}

.reminder-content {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.reminder-item {
  color: #92400e;
}

/* 操作栏 */
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.customer-info {
  font-size: 13px;
  color: var(--text-2);
}

.customer-info strong {
  color: var(--text-1);
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 列表卡片 */
.contract-list-card {
  border-radius: 8px;
}

/* 空状态 */
.empty-wrapper {
  padding: 40px 0;
}

/* 金额单元格 */
.amount-cell {
  text-align: right;
}

.amount-value {
  font-size: 13px;
  color: var(--text-1);
}

/* 响应式 */
@media (max-width: 768px) {
  .statistics-grid {
    grid-template-columns: repeat(2, 1fr) !important;
  }

  .toolbar {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  .toolbar-right {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
