/** * 项目详情页 - 关联合同Tab组件 * * 功能说明： * 1. 合同统计：项目合同总金额、收付款情况 * 2.
合同列表：项目关联的所有合同 * 3. 快速创建：从项目页直接新建合同 * 4. 合同到期提醒 */
<script setup lang="ts">
import { computed, h, onMounted, ref, watch } from 'vue';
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
  NPagination,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, RowKey } from 'naive-ui';
import {
  AddOutline,
  DocumentTextOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline,
  WalletOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { fetchContractListWithPage } from '@/views/_business/contract/contract/api';
import { CONTRACT_STATUS_MAP, CONTRACT_TYPE_MAP, type ContractDetail } from '@/views/_business/contract/contract/types';
import { mapBackendToContractDetail } from '@/views/_business/contract/contract/types';

interface Props {
  /** 项目ID */
  projectId: string | number;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 合同列表数据 */
const contractList = ref<ContractDetail[]>([]);

/** 总数 */
const total = ref(0);

/** 分页参数 */
const pagination = ref({
  pageNo: 1,
  pageSize: 10
});

/** 合同统计 */
const statistics = ref({
  totalAmount: 0,
  receivedAmount: 0,
  paidAmount: 0,
  pendingAmount: 0,
  contractCount: 0
});

/** 即将到期的合同（7天内） */
const expiringContracts = computed(() => {
  const now = new Date();
  const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return contractList.value.filter(contract => {
    if (!contract.endTime) return false;
    const endDate = new Date(contract.endTime);
    return endDate >= now && endDate <= sevenDaysLater;
  });
});

/** 已到期的合同 */
const expiredContracts = computed(() => {
  const now = new Date();
  return contractList.value.filter(contract => {
    if (!contract.endTime) return false;
    const endDate = new Date(contract.endTime);
    return endDate < now;
  });
});

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  if (!status) return 'default';
  const statusMap: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'info',
    '2': 'error',
    '3': 'warning',
    '4': 'success',
    '5': 'default'
  };
  return statusMap[status] || 'default';
}

/** 表格列定义 */
const columns: DataTableColumns<ContractDetail> = [
  {
    title: '合同名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => row.name || row.contractName || '-'
  },
  {
    title: '合同编号',
    key: 'no',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.no || row.contractNo || '-'
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: row => {
      const typeInfo = CONTRACT_TYPE_MAP[row.type || row.contractType || '1'];
      return typeInfo ? typeInfo.label : '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const statusInfo = CONTRACT_STATUS_MAP[row.status || '0'];
      return h(
        NTag,
        {
          type: getStatusType(row.status),
          size: 'small',
          round: true
        },
        () => statusInfo?.label || '-'
      );
    }
  },
  {
    title: '合同金额',
    key: 'amount',
    width: 130,
    align: 'right',
    render: row => {
      const amount = row.contractMoney || row.amount;
      return amount ? `¥${amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '已收/已付',
    key: 'payment',
    width: 130,
    align: 'right',
    render: row => {
      const received = row.gathering || row.receivedAmount || 0;
      const paid = row.payment || row.paidAmount || 0;
      const hasReceived = received > 0;
      const hasPaid = paid > 0;
      if (!hasReceived && !hasPaid) return '-';
      const parts: string[] = [];
      if (hasReceived) parts.push(`收:¥${received.toLocaleString(getLocale())}`);
      if (hasPaid) parts.push(`付:¥${paid.toLocaleString(getLocale())}`);
      return parts.join(' | ');
    }
  },
  {
    title: '到期日期',
    key: 'endTime',
    width: 120,
    render: row => {
      if (!row.endTime && !row.endDate) return '-';
      const dateStr = row.endTime || row.endDate || '';
      const date = new Date(dateStr);
      const now = new Date();
      const isExpiring = date >= now && date <= new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const isExpired = date < now;
      return h(
        'span',
        {
          style: {
            color: isExpired ? '#f56c6c' : isExpiring ? '#e6a23c' : 'inherit'
          }
        },
        dateStr.substring(0, 10)
      );
    }
  },
  {
    title: '负责人',
    key: 'principalName',
    width: 100,
    render: row => row.principalName || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            text: true,
            type: 'primary',
            onClick: () => goToContractDetail(row)
          },
          () => '查看'
        ),
        h(
          NButton,
          {
            size: 'tiny',
            text: true,
            type: 'info',
            onClick: () => goToEditContract(row)
          },
          () => '编辑'
        )
      ]);
    }
  }
];

/** 加载合同列表 */
async function loadContractList() {
  if (!props.projectId) return;

  loading.value = true;

  try {
    const res = await fetchContractListWithPage({
      belongProject: String(props.projectId),
      pageNum: pagination.value.pageNo,
      pageSize: pagination.value.pageSize
    });

    if (res?.code === '0' || res?.code === 0) {
      // 20261104-chenweihua 后端负载已在 api.ts 归一成 {list,total,page,pageSize}：
      // 此处不能再拿当前页条数当总数，否则超过一页的合同翻不出来。
      const rows = (res.data?.list ?? []) as unknown as Record<string, unknown>[];
      contractList.value = rows.map(row => mapBackendToContractDetail(row));
      total.value = Number(res.data?.total) || 0;

      // 计算统计数据
      calculateStatistics();
    }
  } catch (error) {
    console.error('加载合同列表失败:', error);
    message.error('加载合同列表失败');
  } finally {
    loading.value = false;
  }
}

/** 计算统计数据 */
function calculateStatistics() {
  let totalAmount = 0;
  let receivedAmount = 0;
  let paidAmount = 0;

  contractList.value.forEach(contract => {
    totalAmount += contract.contractMoney || contract.amount || 0;
    receivedAmount += contract.gathering || contract.receivedAmount || 0;
    paidAmount += contract.payment || contract.paidAmount || 0;
  });

  statistics.value = {
    totalAmount,
    receivedAmount,
    paidAmount,
    pendingAmount: totalAmount - receivedAmount - paidAmount,
    contractCount: contractList.value.length
  };
}

/** 刷新数据 */
async function handleRefresh() {
  await loadContractList();
  message.success('刷新成功');
  emit('refresh');
}

/** 新建合同（20261105-chenweihua：'addcontract' 从未在路由表里存在过，点击必失败并抛 No match for，统一走已注册的 oa_contract_add） */
function goToAddContract() {
  router.push({
    name: 'oa_contract_add',
    query: { type: 'add', projectId: props.projectId }
  });
}

/** 查看合同详情 */
function goToContractDetail(contract: ContractDetail) {
  router.push({
    name: 'contract_contract_detail',
    query: { id: contract.id }
  });
}

/** 编辑合同（20261105-chenweihua：同上，编辑态由 query.type 区分） */
function goToEditContract(contract: ContractDetail) {
  router.push({
    name: 'oa_contract_add',
    query: { id: contract.id, type: 'edit' }
  });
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

/** 监听项目ID变化 */
watch(
  () => props.projectId,
  () => {
    if (props.projectId) {
      loadContractList();
    }
  },
  { immediate: true }
);

/** 组件挂载时加载数据 */
onMounted(() => {
  if (props.projectId) {
    loadContractList();
  }
});

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="project-contract-tab">
    <NSpin :show="loading">
      <!-- 合同到期提醒 -->
      <NAlert
        v-if="expiringContracts.length > 0 || expiredContracts.length > 0"
        type="warning"
        :title="`合同到期提醒 (${expiringContracts.length + expiredContracts.length})`"
        style="margin-bottom: 16px"
      >
        <template #icon>
          <NIcon :component="TimeOutline" aria-hidden="true" />
        </template>
        <div v-if="expiringContracts.length > 0" class="alert-item">
          <span class="alert-label">即将到期：</span>
          <NTag
            v-for="contract in expiringContracts"
            :key="contract.id"
            type="warning"
            size="small"
            round
            style="margin-right: 8px; cursor: pointer"
            @click="goToContractDetail(contract)"
          >
            {{ (contract.name || contract.contractName || '未命名').substring(0, 15) }}
          </NTag>
        </div>
        <div v-if="expiredContracts.length > 0" class="alert-item" style="margin-top: 8px">
          <span class="alert-label">已到期：</span>
          <NTag
            v-for="contract in expiredContracts"
            :key="contract.id"
            type="error"
            size="small"
            round
            style="margin-right: 8px; cursor: pointer"
            @click="goToContractDetail(contract)"
          >
            {{ (contract.name || contract.contractName || '未命名').substring(0, 15) }}
          </NTag>
        </div>
      </NAlert>

      <!-- 合同统计卡片 -->
      <NCard title="合同统计" :bordered="false" style="margin-bottom: 16px">
        <NGrid :cols="4" :x-gap="16" :y-gap="12">
          <NGi>
            <NStatistic label="合同总数" :value="statistics.contractCount">
              <template #prefix>
                <NIcon :component="DocumentTextOutline" style="margin-right: 4px" aria-hidden="true" />
              </template>
            </NStatistic>
          </NGi>
          <NGi>
            <NStatistic label="合同总金额">
              <template #prefix>
                <NIcon :component="TrendingUpOutline" style="margin-right: 4px" aria-hidden="true" />
              </template>
              <template #default>¥{{ statistics.totalAmount.toLocaleString(getLocale()) }}</template>
            </NStatistic>
          </NGi>
          <NGi>
            <NStatistic label="已收款/已付款" class="stat-amount">
              <template #prefix>
                <NIcon :component="WalletOutline" style="margin-right: 4px" aria-hidden="true" />
              </template>
              <template #default>
                <span class="amount-received">收 ¥{{ statistics.receivedAmount.toLocaleString(getLocale()) }}</span>
                <span class="amount-separator">/</span>
                <span class="amount-paid">付 ¥{{ statistics.paidAmount.toLocaleString(getLocale()) }}</span>
              </template>
            </NStatistic>
          </NGi>
          <NGi>
            <NStatistic label="待收/待付金额">
              <template #prefix>
                <NIcon :component="TrendingUpOutline" style="margin-right: 4px" aria-hidden="true" />
              </template>
              <template #default>
                <span :class="statistics.pendingAmount > 0 ? 'pending-positive' : ''">
                  {{ formatAbs(statistics.pendingAmount).toLocaleString(getLocale()) }}
                </span>
              </template>
            </NStatistic>
          </NGi>
        </NGrid>
      </NCard>

      <!-- 操作栏 -->
      <NCard :bordered="false" style="margin-bottom: 16px">
        <div class="toolbar">
          <div class="toolbar-left">
            <span class="contract-count">共 {{ total }} 个合同</span>
          </div>
          <div class="toolbar-right">
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
              刷新
            </NButton>
            <NButton type="primary" size="small" @click="goToAddContract">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              新建合同
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 合同列表 -->
      <NCard :bordered="false">
        <NDataTable
          :columns="columns"
          :data="contractList"
          :loading="loading"
          :row-key="(row: ContractDetail) => row.id || ''"
          :pagination="false"
          :scroll-x="1200"
          striped
        />

        <NEmpty v-if="!loading && contractList.length === 0" description="暂无关联合同">
          <template #extra>
            <NButton type="primary" size="small" @click="goToAddContract">立即创建</NButton>
          </template>
        </NEmpty>

        <!-- 分页 -->
        <div v-if="total > pagination.pageSize" class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-sizes="[10, 20, 30, 50]"
            :total="total"
            show-size-picker
            show-quick-jumper
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.project-contract-tab {
  padding: 0;
}

.alert-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.alert-label {
  font-weight: 500;
  color: #e6a23c;
  margin-right: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.contract-count {
  font-size: 14px;
  color: var(--text-2);
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.stat-amount {
  font-size: 14px;
}

.amount-received {
  color: #67c23a;
  font-weight: 600;
}

.amount-paid {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.amount-separator {
  margin: 0 4px;
  color: var(--text-3);
}

.pending-positive {
  color: #e6a23c;
  font-weight: 600;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 18px;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table) {
  border-radius: 8px;
}
</style>
