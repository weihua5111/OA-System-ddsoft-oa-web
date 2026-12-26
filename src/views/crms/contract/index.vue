<script setup lang="ts">
/**
 * CRM合同管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,

  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NProgress,
  NScrollbar,
  NSelect,
  NSpace,
  NStatistic,
  NTag,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DataTableRowData, PaginationProps } from 'naive-ui';
import { getLocale } from '@/utils/format';
// 20261130：任务与模块的关系——合同详情里显示所有关联到本合同的任务
import RelatedTaskPanel from '@/views/collab-task/components/RelatedTaskPanel.vue';
import { deleteContract, fetchContractDetail, fetchContractList, fetchContractStatistics, saveContract } from '@/views/crm/contract/api';
import {
  type CrmContract,
  type CrmContractQuery,
  type CrmContractSaveParams,
  type CrmContractStatistics,
  CrmContractStatusColors,
  CrmContractStatusLabels,
  CrmContractStatusOptions,
  CrmPaymentCycleLabels,
  CrmPaymentCycleOptions,
  type CrmPaymentPlan,
  CrmPaymentPlanStatusColors,
  CrmPaymentPlanStatusLabels
} from '@/views/crm/contract/types';

defineOptions({ name: 'CrmContract' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// 状态定义

const loading = ref(false);
const statsLoading = ref(false);
const dataList = ref<CrmContract[]>([]);
const total = ref(0);

// 统计数据
const statistics = ref<CrmContractStatistics>({
  totalCount: 0,
  totalAmount: 0,
  receivedAmount: 0,
  unreceivedAmount: 0,
  overdueAmount: 0,
  effectiveCount: 0,
  expiredCount: 0,
  pendingCount: 0
});

// 分页
const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 搜索筛选
const searchKeyword = ref('');
const filterStatus = ref<string | null>(null);
const filterDateRange = ref<[number, number] | null>(null);

// 详情抽屉
const detailVisible = ref(false);
const currentContractId = ref<string | null>(null);
const currentContract = ref<CrmContract | null>(null);
const detailLoading = ref(false);

// 表单弹窗
const formVisible = ref(false);
const formData = ref<Partial<CrmContractSaveParams>>({});
const isEdit = ref(false);
const formLoading = ref(false);
const formRef = ref<any>(null);

// 表格列定义

const columns: DataTableColumns<CrmContract> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '合同编号',
    key: 'contractNo',
    width: 160,
    fixed: 'left',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          class: 'text-blue-500 cursor-pointer hover:underline',
          onClick: () => openDetail(row.id)
        },
        row.contractNo
      );
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同名称',
    key: 'contractName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同金额',
    key: 'contractAmount',
    width: 130,
    sorter: (a, b) => a.contractAmount - b.contractAmount,
    render(row) {
      return h('span', { class: 'font-medium' }, formatCurrency(row.contractAmount));
    }
  },
  {
    title: '签订日期',
    key: 'signedDate',
    width: 110,
    sorter: (a, b) => new Date(a.signedDate).getTime() - new Date(b.signedDate).getTime(),
    render(row) {
      return row.signedDate?.substring(0, 10) || '-';
    }
  },
  {
    title: '到期日期',
    key: 'expireDate',
    width: 110,
    sorter: (a, b) => new Date(a.expireDate).getTime() - new Date(b.expireDate).getTime(),
    render(row) {
      const isExpired = new Date(row.expireDate) < new Date();
      return h(
        'span',
        {
          class: isExpired ? 'text-red-500' : ''
        },
        row.expireDate?.substring(0, 10) || '-'
      );
    }
  },
  {
    title: '状态',
    key: 'contractStatus',
    width: 100,
    render(row) {
      const color = CrmContractStatusColors[row.contractStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmContractStatusLabels[row.contractStatus] }
      );
    }
  },
  {
    title: '已回款',
    key: 'receivedAmount',
    width: 120,
    sorter: (a, b) => a.receivedAmount - b.receivedAmount,
    render(row) {
      return h('span', { class: 'text-green-600 font-medium' }, formatCurrency(row.receivedAmount));
    }
  },
  {
    title: '待回款',
    key: 'unreceivedAmount',
    width: 120,
    sorter: (a, b) => a.unreceivedAmount - b.unreceivedAmount,
    render(row) {
      return h(
        'span',
        { class: row.unreceivedAmount > 0 ? 'text-orange-500' : 'text-gray-400' },
        formatCurrency(row.unreceivedAmount)
      );
    }
  },
  {
    title: '回款进度',
    key: 'paymentRate',
    width: 140,
    render(row) {
      const rate = row.contractAmount > 0 ? Math.round((row.receivedAmount / row.contractAmount) * 100) : 0;
      const color = rate >= 100 ? '#22c55e' : rate >= 50 ? '#3b82f6' : rate >= 25 ? '#f59e0b' : '#ef4444';
      return h('div', { class: 'w-full pr-2' }, [
        h('div', { class: 'flex justify-between text-xs mb-1' }, [
          h('span', null, `${rate}%`),
          h('span', { class: 'text-gray-400' }, formatCurrency(row.contractAmount))
        ]),
        h(NProgress, {
          type: 'line',
          percentage: rate,
          color,
          railColor: '#e5e7eb',
          showIndicator: false,
          height: 6,
          borderRadius: '3px'
        })
      ]);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row.id) },
          { default: () => '查看' }
        ),
        h(
          NButton,
          { size: 'small', type: 'warning', ghost: true, onClick: () => handleEdit(row) },
          { default: () => '编辑' }
        )
      ]);
    }
  }
];

// 方法定义

/** 加载统计数据 */
async function loadStatistics() {
  statsLoading.value = true;
  try {
    const res = await fetchContractStatistics();
    statistics.value = res.data;
  } catch {
    message.error('加载统计数据失败');
  } finally {
    statsLoading.value = false;
  }
}

/** 加载合同列表 */
async function loadData() {
  loading.value = true;
  try {
    const params: CrmContractQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      contractStatus: filterStatus.value as any,
      signedDateStart: filterDateRange.value
        ? new Date(filterDateRange.value[0]).toISOString().split('T')[0]
        : undefined,
      signedDateEnd: filterDateRange.value ? new Date(filterDateRange.value[1]).toISOString().split('T')[0] : undefined
    };
    const res = await fetchContractList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载合同列表失败');
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

/** 重置筛选 */
function handleReset() {
  searchKeyword.value = '';
  filterStatus.value = null;
  filterDateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

/** 打开详情 */
async function openDetail(id: string) {
  currentContractId.value = id;
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await fetchContractDetail(id);
    currentContract.value = res.data;
  } catch {
    message.error('加载合同详情失败');
  } finally {
    detailLoading.value = false;
  }
}

/** 关闭详情 */
function closeDetail() {
  detailVisible.value = false;
  currentContractId.value = null;
  currentContract.value = null;
}

/** 新建合同 */
function handleAdd() {
  formData.value = {
    customerId: '',
    contractName: '',
    contractAmount: 0,
    signedDate: new Date().toISOString().split('T')[0],
    expireDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    paymentCycle: 'days_30',
    paymentMethods: ['银行转账'],
    paymentPlans: [],
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

/** 编辑合同 */
async function handleEdit(row: CrmContract) {
  try {
    const res = await fetchContractDetail(row.id);
    const detail = res.data;
    if (detail) {
      formData.value = {
        id: detail.id,
        customerId: detail.customerId,
        contractName: detail.contractName,
        contractAmount: detail.contractAmount,
        signedDate: detail.signedDate,
        expireDate: detail.expireDate,
        paymentCycle: detail.paymentCycle,
        paymentMethods: detail.paymentMethods,
        paymentPlans: detail.paymentPlans.map(p => ({
          planAmount: p.planAmount,
          planDate: p.planDate,
          actualAmount: p.actualAmount,
          actualDate: p.actualDate,
          status: p.status,
          remark: p.remark
        })),
        contractFile: detail.contractFile,
        remark: detail.remark
      };
      isEdit.value = true;
      formVisible.value = true;
    }
  } catch {
    message.error('加载合同信息失败');
  }
}

/** 保存合同 */
async function handleSave() {
  formLoading.value = true;
  try {
    await saveContract(formData.value as CrmContractSaveParams);
    message.success(isEdit.value ? '修改成功' : '新建成功');
    formVisible.value = false;
    loadData();
    loadStatistics();
  } catch {
    message.error('保存失败');
  } finally {
    formLoading.value = false;
  }
}

/** 删除合同 */
function handleDelete(row: CrmContract) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除合同"${row.contractNo}"吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteContract(row.id);
        message.success('删除成功');
        loadData();
        loadStatistics();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

/** 批量删除 */
const selectedRows = ref<CrmContract[]>([]);

function handleSelectionChange(_keys: Array<string | number>, rows: DataTableRowData[]) {
  selectedRows.value = rows as CrmContract[];
}

function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message.warning('请先选择合同');
    return;
  }
  dialog.warning({
    title: '确认批量删除',
    content: `确定要删除选中的${selectedRows.value.length}个合同吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success(`成功删除${selectedRows.value.length}个合同`);
      selectedRows.value = [];
      loadData();
      loadStatistics();
    }
  });
}

// 工具函数

function formatCurrency(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale(), { style: 'currency', currency: 'CNY', minimumFractionDigits: 0 });
}

function formatNumber(value: number): string {
  return value.toLocaleString(getLocale());
}

// 生命周期

onMounted(() => {
  loadStatistics();
  loadData();
});

const formatPaymentRate = (received: number, total: number) => {
  return total > 0 ? Math.round((received / total) * 100) : 0;
};
</script>

<template>
  <div class="contract-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          合同管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理销售合同，跟踪回款进度</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <NStatistic label="合同总数" :value="statistics.totalCount" :loading="statsLoading">
            <template #suffix>
              <span class="ml-1 text-xs text-gray-400">份</span>
            </template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <NStatistic
            label="合同总金额"
            :value="formatCurrency(statistics.totalAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix>
              <span class="ml-1 text-xs text-gray-400">元</span>
            </template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-green-500">
          <NStatistic
            label="已回款"
            :value="formatCurrency(statistics.receivedAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix>
              <span class="ml-1 text-xs text-gray-400">元</span>
            </template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <NStatistic
            label="待回款"
            :value="formatCurrency(statistics.unreceivedAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix>
              <span class="ml-1 text-xs text-gray-400">元</span>
            </template>
          </NStatistic>
        </NCard>
      </div>

      <!-- 合同列表 -->
      <NCard>
        <!-- 工具栏 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索合同编号、客户名称..."
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon aria-hidden="true">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
              </NIcon>
            </template>
          </NInput>
          <NSelect
            v-model:value="filterStatus"
            :options="CrmContractStatusOptions"
            placeholder="合同状态"
            clearable
            style="width: 120px"
          />
          <NDatePicker
            v-model:value="filterDateRange"
            type="daterange"
            clearable
            style="width: 260px"
            placeholder="签订日期范围"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton :disabled="selectedRows.length === 0" type="error" ghost @click="handleBatchDelete">
            批量删除
          </NButton>
          <NButton type="primary" @click="handleAdd">新建合同</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmContract) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          scroll-x="1500"
          @update:checked-row-keys="handleSelectionChange"
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
              loadData();
            }
          "
        />
      </NCard>
    </div>

    <!-- 详情抽屉 -->
    <NModal v-model:show="detailVisible" :width="drawerWidth" closable preset="card" :mask-closable="false">
        <template #header>
          <div class="flex items-center gap-3">
            <span>合同详情</span>
            <NTag v-if="currentContract" :type="currentContract.contractStatus === 'effective' ? 'success' : 'default'">
              {{ CrmContractStatusLabels[currentContract.contractStatus] }}
            </NTag>
          </div>
        </template>

        <NScrollbar v-if="currentContract" style="max-height: calc(100vh - 120px)">
          <div class="px-2">
            <!-- 基本信息 -->
            <NCard title="基本信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">合同编号</div>
                  <div class="font-medium">{{ currentContract.contractNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">客户名称</div>
                  <div class="font-medium">{{ currentContract.customerName }}</div>
                </NGridItem>
                <NGridItem class="col-span-2">
                  <div class="text-xs text-gray-500">合同名称</div>
                  <div class="font-medium">{{ currentContract.contractName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">签订日期</div>
                  <div>{{ currentContract.signedDate?.substring(0, 10) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">到期日期</div>
                  <div :class="new Date(currentContract.expireDate) < new Date() ? 'text-red-500' : ''">
                    {{ currentContract.expireDate?.substring(0, 10) }}
                  </div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">回款周期</div>
                  <div>{{ CrmPaymentCycleLabels[currentContract.paymentCycle] }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">付款方式</div>
                  <div>{{ currentContract.paymentMethods?.join('、') || '-' }}</div>
                </NGridItem>
                <NGridItem class="col-span-2">
                  <div class="text-xs text-gray-500">备注</div>
                  <div>{{ currentContract.remark || '-' }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 金额信息 -->
            <NCard title="金额信息" size="small" class="mb-4">
              <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
                <div>
                  <div class="text-xs text-gray-500">合同金额</div>
                  <div class="text-lg text-gray-800 font-bold">
                    {{ formatCurrency(currentContract.contractAmount) }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">已回款</div>
                  <div class="text-lg text-green-600 font-bold">
                    {{ formatCurrency(currentContract.receivedAmount) }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">待回款</div>
                  <div class="text-lg text-orange-500 font-bold">
                    {{ formatCurrency(currentContract.unreceivedAmount) }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">逾期金额</div>
                  <div class="text-lg text-red-500 font-bold">{{ formatCurrency(currentContract.overdueAmount) }}</div>
                </div>
              </div>
              <div class="mb-2">
                <div class="mb-1 flex justify-between text-sm">
                  <span>回款进度</span>
                  <span class="font-medium">
                    {{ formatPaymentRate(currentContract.receivedAmount, currentContract.contractAmount) }}%
                  </span>
                </div>
                <NProgress
                  type="line"
                  :percentage="
                    currentContract.contractAmount > 0
                      ? Math.round((currentContract.receivedAmount / currentContract.contractAmount) * 100)
                      : 0
                  "
                  :color="currentContract.receivedAmount >= currentContract.contractAmount ? '#22c55e' : '#3b82f6'"
                  rail-color="#e5e7eb"
                  :height="12"
                  :border-radius="6"
                />
              </div>
            </NCard>

            <!-- 回款计划 -->
            <NCard title="回款计划" size="small" class="mb-4">
              <NEmpty v-if="!currentContract.paymentPlans?.length" description="暂无回款计划" size="small" />
              <div v-else>
                <div
                  v-for="(plan, index) in currentContract.paymentPlans"
                  :key="plan.id"
                  class="flex items-center gap-4 border-b border-gray-100 py-2 last:border-0"
                >
                  <div
                    class="h-6 w-6 flex items-center justify-center rounded-full text-xs font-medium"
                    :class="
                      plan.status === 'completed'
                        ? 'bg-green-100 text-green-600'
                        : plan.status === 'overdue'
                          ? 'bg-red-100 text-red-600'
                          : 'bg-blue-100 text-blue-600'
                    "
                  >
                    {{ index + 1 }}
                  </div>
                  <div class="flex-1">
                    <div class="flex items-center justify-between">
                      <span class="font-medium">{{ formatCurrency(plan.planAmount) }}</span>
                      <NTooltip>
                        <template #trigger>
                          <NTag
                            size="small"
                            :bordered="false"
                            :style="{
                              backgroundColor: CrmPaymentPlanStatusColors[plan.status] + '15',
                              color: CrmPaymentPlanStatusColors[plan.status]
                            }"
                          >
                            {{ CrmPaymentPlanStatusLabels[plan.status] }}
                          </NTag>
                        </template>
                        计划日期: {{ plan.planDate }}
                        <br v-if="plan.actualDate" />
                        <span v-if="plan.actualDate">
                          实际回款: {{ plan.actualDate?.substring(0, 10) }} {{ formatCurrency(plan.actualAmount) }}
                        </span>
                      </NTooltip>
                    </div>
                    <div class="text-xs text-gray-400">
                      计划: {{ plan.planDate }}
                      <span v-if="plan.actualDate">| 实收: {{ plan.actualDate?.substring(0, 10) }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 发票记录 -->
            <NCard title="发票记录" size="small" class="mb-4">
              <NEmpty v-if="!currentContract.invoiceRecords?.length" description="暂无发票记录" size="small" />
              <NDataTable
                v-else
                :columns="[
                  { title: '发票号码', key: 'invoiceNo', width: 160 },
                  {
                    title: '发票金额',
                    key: 'invoiceAmount',
                    width: 120,
                    render: (row: any) => formatCurrency(row.invoiceAmount)
                  },
                  {
                    title: '开票日期',
                    key: 'invoiceDate',
                    width: 120,
                    render: (row: any) => row.invoiceDate?.substring(0, 10)
                  },
                  {
                    title: '发票类型',
                    key: 'invoiceType',
                    width: 120,
                    render: (row: any) => (row.invoiceType === 'special' ? '专用发票' : '普通发票')
                  },
                  {
                    title: '状态',
                    key: 'status',
                    width: 100,
                    render: (row: any) => (row.status === 'issued' ? '已开' : '待开')
                  }
                ]"
                :data="currentContract.invoiceRecords"
                :pagination="false"
                size="small"
                :bordered="false"
              />
            </NCard>

            <!-- 催收记录 -->
            <NCard title="催收记录" size="small" class="mb-4">
              <NEmpty v-if="!currentContract.collectionRecords?.length" description="暂无催收记录" size="small" />
              <NDataTable
                v-else
                :columns="[
                  {
                    title: '催收时间',
                    key: 'collectionTime',
                    width: 140,
                    render: (row: any) => row.collectionTime?.substring(0, 16)
                  },
                  {
                    title: '催收方式',
                    key: 'collectionMethod',
                    width: 100,
                    render: (row: any) =>
                      ({ phone: '电话', email: '邮件', visit: '上门', legal: '法律函件' } as Record<string, string>)[
                        row.collectionMethod
                      ] || row.collectionMethod
                  },
                  { title: '催收结果', key: 'collectionResult', ellipsis: { tooltip: true } },
                  { title: '催收人', key: 'collectorName', width: 80 },
                  {
                    title: '下次跟进',
                    key: 'nextFollowTime',
                    width: 120,
                    render: (row: any) => row.nextFollowTime?.substring(0, 10) || '-'
                  }
                ]"
                :data="currentContract.collectionRecords"
                :pagination="false"
                size="small"
                :bordered="false"
              />
            </NCard>

            <!-- 20261130：合同任务模块——所有关联本合同的任务（CRM / 项目 / 任务中心）在这里统一显示 -->
            <NCard title="任务" size="small" class="mb-4">
              <RelatedTaskPanel
                biz-type="contract"
                :biz-id="currentContract.id"
                :biz-name="currentContract.contractName"
                title="合同关联任务"
              />
            </NCard>

            <!-- 操作记录 -->
            <NCard title="操作记录" size="small">
              <div class="text-xs text-gray-400">
                <div>创建时间: {{ currentContract.createTime }}</div>
                <div>创建人: {{ currentContract.createBy }}</div>
                <div>更新时间: {{ currentContract.updateTime }}</div>
                <div>更新人: {{ currentContract.updateBy }}</div>
              </div>
            </NCard>
          </div>
        </NScrollbar>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton type="warning" @click="handleEdit(currentContract!)">编辑合同</NButton>
          </div>
        </template>
    </NModal>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑合同' : '新建合同'"
      style="width: 90%; max-width: 900px"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="formData" label-placement="left" label-width="120">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem class="col-span-2">
            <NFormItem label="客户名称" path="customerId" required>
              <NInput v-model:value="formData.customerId" placeholder="请输入客户名称或选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="合同名称" path="contractName" required>
              <NInput v-model:value="formData.contractName" placeholder="请输入合同名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="合同金额" path="contractAmount" required>
              <NInputNumber
                v-model:value="formData.contractAmount"
                :min="0"
                :precision="2"
                style="width: 100%"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="回款周期" path="paymentCycle" required>
              <NSelect v-model:value="formData.paymentCycle" :options="CrmPaymentCycleOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="签订日期" path="signedDate" required>
              <NDatePicker
                v-model:formatted-value="formData.signedDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
                placeholder="选择日期"
                :is-date-disabled="(ts: number) => ts > Date.now()"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="到期日期" path="expireDate" required>
              <NDatePicker
                v-model:formatted-value="formData.expireDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
                placeholder="选择日期"
                :is-date-disabled="(ts: number) => ts < new Date(formData.signedDate || Date.now()).getTime()"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="付款方式" path="paymentMethods">
              <NSelect
                v-model:value="formData.paymentMethods"
                multiple
                :options="[
                  { label: '银行转账', value: '银行转账' },
                  { label: '银行承兑汇票', value: '银行承兑汇票' },
                  { label: '现金', value: '现金' },
                  { label: '支票', value: '支票' }
                ]"
                placeholder="请选择付款方式"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="备注" path="remark">
              <NInput v-model:value="formData.remark" type="textarea" :rows="3" placeholder="请输入备注信息" />
            </NFormItem>
          </NGridItem>
        </NGrid>

        <!-- 回款计划 -->
        <NDivider>回款计划</NDivider>
        <div class="mb-4">
          <NAlert v-if="!formData.paymentPlans?.length" type="info" :show-icon="false">
            暂无回款计划，系统将在保存后自动生成
          </NAlert>
          <div v-else>
            <div v-for="(plan, index) in formData.paymentPlans" :key="index" class="mb-2 flex items-center gap-3">
              <NInputNumber
                v-model:value="plan.planAmount"
                :min="0"
                :precision="2"
                placeholder="计划金额"
                style="width: 150px"
              />
              <NDatePicker
                v-model:formatted-value="plan.planDate"
                value-format="yyyy-MM-dd"
                type="date"
                placeholder="计划日期"
                style="width: 160px"
              />
              <NInputNumber
                v-model:value="plan.actualAmount"
                :min="0"
                :precision="2"
                placeholder="实收金额"
                style="width: 150px"
              />
              <NButton text type="error" @click="formData.paymentPlans && formData.paymentPlans.splice(index, 1)">
                删除
              </NButton>
            </div>
          </div>
          <NButton
            type="primary"
            ghost
            size="small"
            class="mt-2"
            @click="
              () => {
                if (!formData.paymentPlans) formData.paymentPlans = [];
                formData.paymentPlans.push({
                  planAmount: 0,
                  planDate: '',
                  actualAmount: 0,
                  actualDate: '',
                  status: 'pending',
                  remark: ''
                });
              }
            "
          >
            添加回款计划
          </NButton>
        </div>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">
            {{ isEdit ? '保存修改' : '创建合同' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.contract-container {
  height: 100%;
  overflow: auto;
  background: #f5f6f7;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table) {
  border-radius: 8px;
}
</style>
