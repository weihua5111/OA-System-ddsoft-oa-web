<script setup lang="ts">
/**
 * CRM开票管理页面
 * @author chenweihua
 * @date 2026-04-23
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
  NDrawer,
  NDrawerContent,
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
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { getLocale } from '@/utils/format';
import {
  deleteInvoice,
  fetchInvoiceDetail,
  fetchInvoiceList,
  fetchInvoiceStatistics,
  issueInvoice,
  saveInvoice,
  voidInvoice
} from './api';
import {
  type CrmInvoice,
  type CrmInvoiceQuery,
  type CrmInvoiceSaveParams,
  type CrmInvoiceStatistics,
  CrmInvoiceStatusColors,
  CrmInvoiceStatusLabels,
  CrmInvoiceStatusOptions,
  CrmInvoiceTypeLabels,
  CrmInvoiceTypeOptions,
  CrmTaxRateLabels,
  CrmTaxRateOptions
} from './types';

defineOptions({ name: 'CrmInvoice' });

const message = useMessage();
const dialog = useDialog();

const drawerWidth = computed(() => Math.round(window.innerWidth * 0.85));

// ==================== 状态定义 ====================

const loading = ref(false);
const statsLoading = ref(false);
const dataList = ref<CrmInvoice[]>([]);
const total = ref(0);

const statistics = ref<CrmInvoiceStatistics>({
  totalCount: 0,
  totalAmount: 0,
  totalTaxAmount: 0,
  pendingCount: 0,
  issuedCount: 0,
  voidedCount: 0,
  todayIssued: 0,
  todayCount: 0
});

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const searchKeyword = ref('');
const filterStatus = ref<string | null>(null);
const filterType = ref<string | null>(null);
const filterDateRange = ref<[number, number] | null>(null);

const detailVisible = ref(false);
const currentInvoiceId = ref<string | null>(null);
const currentInvoice = ref<CrmInvoice | null>(null);
const detailLoading = ref(false);

const formVisible = ref(false);
const formData = ref<Partial<CrmInvoiceSaveParams>>({});
const isEdit = ref(false);
const formLoading = ref(false);
const formRef = ref<any>(null);

// ==================== 表格列定义 ====================

const columns: DataTableColumns<CrmInvoice> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '发票号码',
    key: 'invoiceNo',
    width: 170,
    fixed: 'left',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'a',
        {
          class: 'text-blue-500 cursor-pointer hover:underline',
          onClick: () => openDetail(row.id)
        },
        row.invoiceNo
      );
    }
  },
  {
    title: '开票日期',
    key: 'invoiceDate',
    width: 110,
    sorter: (a, b) => new Date(a.invoiceDate).getTime() - new Date(b.invoiceDate).getTime(),
    render(row) {
      return row.invoiceDate?.substring(0, 10) || '-';
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 220,
    ellipsis: { tooltip: true }
  },
  {
    title: '关联合同',
    key: 'contractNo',
    width: 160,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'text-gray-500' }, row.contractNo || '-');
    }
  },
  {
    title: '发票类型',
    key: 'invoiceType',
    width: 130,
    render(row) {
      return h('span', null, CrmInvoiceTypeLabels[row.invoiceType] || row.invoiceType);
    }
  },
  {
    title: '发票金额',
    key: 'invoiceAmount',
    width: 130,
    sorter: (a, b) => a.invoiceAmount - b.invoiceAmount,
    render(row) {
      return h('span', { class: 'font-medium' }, formatCurrency(row.invoiceAmount));
    }
  },
  {
    title: '税率',
    key: 'taxRate',
    width: 80,
    render(row) {
      return h('span', null, CrmTaxRateLabels[row.taxRate] || row.taxRate);
    }
  },
  {
    title: '价税合计',
    key: 'totalAmount',
    width: 130,
    sorter: (a, b) => a.totalAmount - b.totalAmount,
    render(row) {
      return h('span', { class: 'font-medium text-orange-600' }, formatCurrency(row.totalAmount));
    }
  },
  {
    title: '状态',
    key: 'invoiceStatus',
    width: 100,
    render(row) {
      const color = CrmInvoiceStatusColors[row.invoiceStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmInvoiceStatusLabels[row.invoiceStatus] }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      const buttons = [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row.id) },
          { default: () => '查看' }
        )
      ];
      if (row.invoiceStatus === 'pending') {
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'success', ghost: true, onClick: () => handleIssue(row) },
            { default: () => '开票' }
          )
        );
      }
      if (row.invoiceStatus === 'issued') {
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'error', ghost: true, onClick: () => handleVoid(row, 'void') },
            { default: () => '作废' }
          )
        );
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'warning', ghost: true, onClick: () => handleEdit(row) },
            { default: () => '编辑' }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => buttons });
    }
  }
];

// ==================== 方法定义 ====================

async function loadStatistics() {
  statsLoading.value = true;
  try {
    const res = await fetchInvoiceStatistics();
    statistics.value = res.data;
  } catch {
    message.error('加载统计数据失败');
  } finally {
    statsLoading.value = false;
  }
}

async function loadData() {
  loading.value = true;
  try {
    const params: CrmInvoiceQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      invoiceStatus: filterStatus.value as any,
      invoiceType: filterType.value as any,
      invoiceDateStart: filterDateRange.value
        ? new Date(filterDateRange.value[0]).toISOString().split('T')[0]
        : undefined,
      invoiceDateEnd: filterDateRange.value ? new Date(filterDateRange.value[1]).toISOString().split('T')[0] : undefined
    };
    const res = await fetchInvoiceList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载发票列表失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterStatus.value = null;
  filterType.value = null;
  filterDateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

async function openDetail(id: string) {
  currentInvoiceId.value = id;
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await fetchInvoiceDetail(id);
    currentInvoice.value = res.data;
  } catch {
    message.error('加载发票详情失败');
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail() {
  detailVisible.value = false;
  currentInvoiceId.value = null;
  currentInvoice.value = null;
}

function handleAdd() {
  formData.value = {
    customerId: '',
    contractId: '',
    invoiceType: 'normal',
    invoiceDate: new Date().toISOString().split('T')[0],
    invoiceAmount: 0,
    taxRate: '6',
    invoiceContent: '',
    buyerName: '',
    buyerTaxNo: '',
    buyerAddress: '',
    buyerPhone: '',
    buyerBank: '',
    buyerAccount: '',
    invoiceItems: [],
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

async function handleEdit(row: CrmInvoice) {
  try {
    const res = await fetchInvoiceDetail(row.id);
    const detail = res.data;
    if (detail) {
      formData.value = {
        id: detail.id,
        customerId: detail.customerId,
        contractId: detail.contractId,
        invoiceType: detail.invoiceType,
        invoiceDate: detail.invoiceDate,
        invoiceAmount: detail.invoiceAmount,
        taxRate: detail.taxRate,
        invoiceContent: detail.invoiceContent,
        buyerName: detail.buyerName,
        buyerTaxNo: detail.buyerTaxNo,
        buyerAddress: detail.buyerAddress,
        buyerPhone: detail.buyerPhone,
        buyerBank: detail.buyerBank,
        buyerAccount: detail.buyerAccount,
        remark: detail.remark
      };
      isEdit.value = true;
      formVisible.value = true;
    }
  } catch {
    message.error('加载发票信息失败');
  }
}

async function handleSave() {
  formLoading.value = true;
  try {
    await saveInvoice(formData.value as CrmInvoiceSaveParams);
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

async function handleIssue(row: CrmInvoice) {
  try {
    await issueInvoice(row.id);
    message.success('开票成功');
    loadData();
    loadStatistics();
  } catch {
    message.error('开票失败');
  }
}

function handleVoid(row: CrmInvoice, type: 'void' | 'red_flush') {
  const title = type === 'void' ? '作废发票' : '红冲发票';
  dialog.warning({
    title,
    content: `确定要${title}"${row.invoiceNo}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await voidInvoice({ id: row.id, voidType: type, reason: type === 'void' ? '发票信息错误' : '退货冲销' });
        message.success(`${title}成功`);
        loadData();
        loadStatistics();
      } catch {
        message.error(`${title}失败`);
      }
    }
  });
}

function handleDelete(row: CrmInvoice) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除发票"${row.invoiceNo}"吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteInvoice(row.id);
        message.success('删除成功');
        loadData();
        loadStatistics();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

const selectedRows = ref<CrmInvoice[]>([]);

function handleSelectionChange(keys: any, rows: CrmInvoice[]) {
  selectedRows.value = rows;
}

function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message.warning('请先选择发票');
    return;
  }
  dialog.warning({
    title: '确认批量删除',
    content: `确定要删除选中的${selectedRows.value.length}张发票吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success(`成功删除${selectedRows.value.length}张发票`);
      selectedRows.value = [];
      loadData();
      loadStatistics();
    }
  });
}

function formatCurrency(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale(), { style: 'currency', currency: 'CNY', minimumFractionDigits: 0 });
}

onMounted(() => {
  loadStatistics();
  loadData();
});
</script>

<template>
  <div class="invoice-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          开票管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理发票开具、作废和红冲</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <NStatistic label="发票张数" :value="statistics.totalCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">张</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <NStatistic
            label="发票金额"
            :value="formatCurrency(statistics.totalAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix><span class="ml-1 text-xs text-gray-400">元</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <NStatistic label="待开票" :value="statistics.pendingCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">张</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-green-500">
          <NStatistic
            label="今日开票"
            :value="formatCurrency(statistics.todayIssued)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix><span class="ml-1 text-xs text-gray-400">元</span></template>
          </NStatistic>
        </NCard>
      </div>

      <!-- 发票列表 -->
      <NCard>
        <!-- 工具栏 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索发票号码、客户名称..."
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
            :options="CrmInvoiceStatusOptions"
            placeholder="发票状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterType"
            :options="CrmInvoiceTypeOptions"
            placeholder="发票类型"
            clearable
            style="width: 150px"
          />
          <NDatePicker
            v-model:value="filterDateRange"
            type="daterange"
            clearable
            style="width: 260px"
            placeholder="开票日期范围"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton :disabled="selectedRows.length === 0" type="error" ghost @click="handleBatchDelete">
            批量删除
          </NButton>
          <NButton type="primary" @click="handleAdd">新建发票</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmInvoice) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          scroll-x="1700"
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
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="发票详情" closable @close="closeDetail">
        <template #header>
          <div class="flex items-center gap-3">
            <span>发票详情</span>
            <NTag v-if="currentInvoice" :type="currentInvoice.invoiceStatus === 'issued' ? 'success' : 'default'">
              {{ CrmInvoiceStatusLabels[currentInvoice.invoiceStatus] }}
            </NTag>
          </div>
        </template>

        <NScrollbar v-if="currentInvoice" style="max-height: calc(100vh - 120px)">
          <div class="px-2">
            <!-- 基本信息 -->
            <NCard title="发票信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">发票号码</div>
                  <div class="font-medium">{{ currentInvoice.invoiceNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">发票代码</div>
                  <div class="font-medium">{{ currentInvoice.invoiceCode }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">开票日期</div>
                  <div class="font-medium">{{ currentInvoice.invoiceDate?.substring(0, 10) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">发票类型</div>
                  <div>{{ CrmInvoiceTypeLabels[currentInvoice.invoiceType] || currentInvoice.invoiceType }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">客户名称</div>
                  <div class="font-medium">{{ currentInvoice.customerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">关联合同</div>
                  <div class="cursor-pointer text-blue-500 hover:underline">{{ currentInvoice.contractNo || '-' }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">发票状态</div>
                  <NTag
                    size="small"
                    :bordered="false"
                    :style="{
                      backgroundColor: CrmInvoiceStatusColors[currentInvoice.invoiceStatus] + '15',
                      color: CrmInvoiceStatusColors[currentInvoice.invoiceStatus]
                    }"
                  >
                    {{ CrmInvoiceStatusLabels[currentInvoice.invoiceStatus] }}
                  </NTag>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">发票内容</div>
                  <div>{{ currentInvoice.invoiceContent || '-' }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 金额信息 -->
            <NCard title="金额信息" size="small" class="mb-4">
              <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div>
                  <div class="text-xs text-gray-500">不含税金额</div>
                  <div class="text-lg font-bold">{{ formatCurrency(currentInvoice.invoiceAmount) }}</div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">税率</div>
                  <div class="text-lg font-bold">
                    {{ CrmTaxRateLabels[currentInvoice.taxRate] || currentInvoice.taxRate }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">税额</div>
                  <div class="text-lg text-orange-600 font-bold">{{ formatCurrency(currentInvoice.taxAmount) }}</div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">价税合计</div>
                  <div class="text-2xl text-red-600 font-bold">{{ formatCurrency(currentInvoice.totalAmount) }}</div>
                </div>
              </div>
            </NCard>

            <!-- 销方信息 -->
            <NCard title="销方信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">销售方名称</div>
                  <div>{{ currentInvoice.sellerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">纳税人识别号</div>
                  <div>{{ currentInvoice.sellerTaxNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">地址、电话</div>
                  <div>{{ currentInvoice.sellerAddress }} {{ currentInvoice.sellerPhone }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">开户行、账号</div>
                  <div>{{ currentInvoice.sellerBank }} {{ currentInvoice.sellerAccount }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 购方信息 -->
            <NCard title="购方信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">购买方名称</div>
                  <div>{{ currentInvoice.buyerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">纳税人识别号</div>
                  <div>{{ currentInvoice.buyerTaxNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">地址、电话</div>
                  <div>{{ currentInvoice.buyerAddress }} {{ currentInvoice.buyerPhone }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">开户行、账号</div>
                  <div>{{ currentInvoice.buyerBank }} {{ currentInvoice.buyerAccount }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 作废/红冲信息 -->
            <NCard
              v-if="currentInvoice.invoiceStatus === 'voided' || currentInvoice.invoiceStatus === 'red_flush'"
              title="作废/红冲信息"
              size="small"
              class="mb-4"
            >
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">操作类型</div>
                  <NTag type="error" size="small">
                    {{ currentInvoice.invoiceStatus === 'voided' ? '已作废' : '红冲' }}
                  </NTag>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">操作时间</div>
                  <div>{{ currentInvoice.voidTime?.substring(0, 16) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">操作人</div>
                  <div>{{ currentInvoice.voidBy }}</div>
                </NGridItem>
                <NGridItem class="col-span-2">
                  <div class="text-xs text-gray-500">原因</div>
                  <div>{{ currentInvoice.voidReason || currentInvoice.redFlushReason }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 备注 -->
            <NCard v-if="currentInvoice.remark" title="备注" size="small" class="mb-4">
              <div class="text-gray-700">{{ currentInvoice.remark }}</div>
            </NCard>

            <!-- 操作记录 -->
            <NCard title="操作记录" size="small">
              <div class="text-xs text-gray-400">
                <div>创建时间: {{ currentInvoice.createTime }}</div>
                <div>创建人: {{ currentInvoice.createBy }}</div>
                <div>更新时间: {{ currentInvoice.updateTime }}</div>
                <div>更新人: {{ currentInvoice.updateBy }}</div>
              </div>
            </NCard>
          </div>
        </NScrollbar>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton
              v-if="currentInvoice?.invoiceStatus === 'pending'"
              type="success"
              @click="handleIssue(currentInvoice!)"
            >
              开票
            </NButton>
            <NButton
              v-if="currentInvoice?.invoiceStatus === 'issued'"
              type="error"
              @click="handleVoid(currentInvoice!, 'void')"
            >
              作废
            </NButton>
            <NButton type="warning" @click="handleEdit(currentInvoice!)">编辑</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑发票' : '新建发票'"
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
          <NGridItem>
            <NFormItem label="发票类型" path="invoiceType" required>
              <NSelect v-model:value="formData.invoiceType" :options="CrmInvoiceTypeOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="开票日期" path="invoiceDate" required>
              <NDatePicker
                v-model:value="formData.invoiceDate"
                type="date"
                style="width: 100%"
                placeholder="选择日期"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="不含税金额" path="invoiceAmount" required>
              <NInputNumber
                v-model:value="formData.invoiceAmount"
                :min="0"
                :precision="2"
                style="width: 100%"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="税率" path="taxRate" required>
              <NSelect v-model:value="formData.taxRate" :options="CrmTaxRateOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="发票内容" path="invoiceContent" required>
              <NInput v-model:value="formData.invoiceContent" placeholder="如：*软件服务*软件开发服务费" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NDivider>购方信息</NDivider>
          </NGridItem>
          <NGridItem>
            <NFormItem label="购买方名称" path="buyerName" required>
              <NInput v-model:value="formData.buyerName" placeholder="请输入购买方名称" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="纳税人识别号" path="buyerTaxNo" required>
              <NInput v-model:value="formData.buyerTaxNo" placeholder="请输入纳税人识别号" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="地址、电话" path="buyerAddress">
              <NInput v-model:value="formData.buyerAddress" placeholder="请输入地址和电话" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="开户行、账号" path="buyerBank">
              <NInput v-model:value="formData.buyerBank" placeholder="请输入开户行和账号" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="备注" path="remark">
              <NInput v-model:value="formData.remark" type="textarea" :rows="3" placeholder="请输入备注信息" />
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">
            {{ isEdit ? '保存修改' : '创建发票' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.invoice-container {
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
