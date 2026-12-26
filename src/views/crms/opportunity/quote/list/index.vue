<script setup lang="ts">
/**
 * CRM报价管理页面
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
import {
  convertToContract,
  deleteQuote,
  fetchQuoteDetail,
  fetchQuoteList,
  fetchQuoteStatistics,
  respondQuote,
  saveQuote,
  sendQuote
} from '@/views/crm/quote/api';
import {
  type CrmQuote,
  CrmQuoteMethodLabels,
  CrmQuoteMethodOptions,
  type CrmQuoteQuery,
  type CrmQuoteSaveParams,
  type CrmQuoteStatistics,
  CrmQuoteStatusColors,
  CrmQuoteStatusLabels,
  CrmQuoteStatusOptions,
  CrmQuoteTypeLabels,
  CrmQuoteTypeOptions,
  CrmQuoteValidPeriodOptions
} from '@/views/crm/quote/types';

defineOptions({ name: 'CrmQuote' });

const message = useMessage();
const dialog = useDialog();

const drawerWidth = computed(() => Math.round(window.innerWidth * 0.85));

// 状态定义

const loading = ref(false);
const statsLoading = ref(false);
const dataList = ref<CrmQuote[]>([]);
const total = ref(0);

const statistics = ref<CrmQuoteStatistics>({
  totalCount: 0,
  totalAmount: 0,
  draftCount: 0,
  sentCount: 0,
  acceptedCount: 0,
  rejectedCount: 0,
  conversionRate: 0,
  thisMonthCount: 0,
  thisMonthAmount: 0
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
const currentQuoteId = ref<string | null>(null);
const currentQuote = ref<CrmQuote | null>(null);
const detailLoading = ref(false);

const formVisible = ref(false);
const formData = ref<Partial<CrmQuoteSaveParams>>({});
const isEdit = ref(false);
const formLoading = ref(false);
const formRef = ref<any>(null);

// 表格列定义

const columns: DataTableColumns<CrmQuote> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '报价编号',
    key: 'quoteNo',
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
        row.quoteNo
      );
    }
  },
  {
    title: '报价标题',
    key: 'quoteTitle',
    width: 220,
    ellipsis: { tooltip: true }
  },
  {
    title: '报价日期',
    key: 'quoteDate',
    width: 110,
    sorter: (a, b) => new Date(a.quoteDate).getTime() - new Date(b.quoteDate).getTime(),
    render(row) {
      return row.quoteDate?.substring(0, 10) || '-';
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '联系人',
    key: 'contactName',
    width: 100,
    render(row) {
      return row.contactName || '-';
    }
  },
  {
    title: '报价类型',
    key: 'quoteType',
    width: 100,
    render(row) {
      return h('span', null, CrmQuoteTypeLabels[row.quoteType] || row.quoteType);
    }
  },
  {
    title: '报价总额',
    key: 'totalAmount',
    width: 130,
    sorter: (a, b) => a.totalAmount - b.totalAmount,
    render(row) {
      return h('span', { class: 'font-medium text-orange-600' }, formatCurrency(row.totalAmount));
    }
  },
  {
    title: '报价方式',
    key: 'quoteMethod',
    width: 90,
    render(row) {
      return h('span', null, CrmQuoteMethodLabels[row.quoteMethod] || row.quoteMethod);
    }
  },
  {
    title: '状态',
    key: 'quoteStatus',
    width: 100,
    render(row) {
      const color = CrmQuoteStatusColors[row.quoteStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmQuoteStatusLabels[row.quoteStatus] }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right',
    render(row) {
      const buttons = [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row.id) },
          { default: () => '查看' }
        )
      ];
      if (row.quoteStatus === 'draft') {
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'info', ghost: true, onClick: () => handleSend(row) },
            { default: () => '发送' }
          )
        );
      }
      if (row.quoteStatus === 'sent') {
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'success', ghost: true, onClick: () => handleAccept(row) },
            { default: () => '接受' }
          )
        );
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'warning', ghost: true, onClick: () => handleReject(row) },
            { default: () => '拒绝' }
          )
        );
      }
      if (row.quoteStatus === 'accepted') {
        buttons.push(
          h(
            NButton,
            { size: 'small', type: 'success', ghost: true, onClick: () => handleConvert(row) },
            { default: () => '转合同' }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => buttons });
    }
  }
];

// 方法定义

async function loadStatistics() {
  statsLoading.value = true;
  try {
    const res = await fetchQuoteStatistics();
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
    const params: CrmQuoteQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      quoteStatus: filterStatus.value as any,
      quoteType: filterType.value as any,
      quoteDateStart: filterDateRange.value
        ? new Date(filterDateRange.value[0]).toISOString().split('T')[0]
        : undefined,
      quoteDateEnd: filterDateRange.value ? new Date(filterDateRange.value[1]).toISOString().split('T')[0] : undefined
    };
    const res = await fetchQuoteList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载报价列表失败');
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
  currentQuoteId.value = id;
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await fetchQuoteDetail(id);
    currentQuote.value = res.data;
  } catch {
    message.error('加载报价详情失败');
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail() {
  detailVisible.value = false;
  currentQuoteId.value = null;
  currentQuote.value = null;
}

function handleAdd() {
  formData.value = {
    quoteTitle: '',
    customerId: '',
    contactId: '',
    quoteType: 'product',
    quoteDate: new Date().toISOString().split('T')[0],
    validPeriod: 'days_30',
    quoteContent: '',
    quoteItems: [],
    discountRate: 0,
    taxRate: 0.06,
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

async function handleEdit(row: CrmQuote) {
  try {
    const res = await fetchQuoteDetail(row.id);
    const detail = res.data;
    if (detail) {
      formData.value = {
        id: detail.id,
        quoteTitle: detail.quoteTitle,
        customerId: detail.customerId,
        contactId: detail.contactId,
        quoteType: detail.quoteType,
        quoteDate: detail.quoteDate,
        validPeriod: detail.validPeriod,
        quoteContent: detail.quoteContent,
        quoteItems: detail.quoteItems.map(item => ({
          itemNo: item.itemNo,
          productId: item.productId,
          productName: item.productName,
          productSpec: item.productSpec,
          unit: item.unit,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          amount: item.amount,
          discountRate: item.discountRate,
          discountAmount: item.discountAmount,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          totalAmount: item.totalAmount,
          remark: item.remark
        })),
        discountRate: detail.discountRate,
        taxRate: detail.taxRate,
        remark: detail.remark
      };
      isEdit.value = true;
      formVisible.value = true;
    }
  } catch {
    message.error('加载报价信息失败');
  }
}

async function handleSave() {
  formLoading.value = true;
  try {
    await saveQuote(formData.value as CrmQuoteSaveParams);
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

async function handleSend(row: CrmQuote) {
  try {
    await sendQuote(row.id);
    message.success('报价已发送');
    loadData();
    loadStatistics();
  } catch {
    message.error('发送失败');
  }
}

async function handleAccept(row: CrmQuote) {
  dialog.info({
    title: '接受报价',
    content: `确定要接受报价"${row.quoteNo}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await respondQuote({
          id: row.id,
          result: 'accepted',
          responseDate: new Date().toISOString(),
          responseResult: '客户同意报价方案'
        });
        message.success('报价已接受');
        loadData();
        loadStatistics();
      } catch {
        message.error('操作失败');
      }
    }
  });
}

async function handleReject(row: CrmQuote) {
  dialog.warning({
    title: '拒绝报价',
    content: `确定要标记报价"${row.quoteNo}"为已拒绝吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await respondQuote({
          id: row.id,
          result: 'rejected',
          responseDate: new Date().toISOString(),
          responseResult: '客户预算不符'
        });
        message.success('已标记为拒绝');
        loadData();
      } catch {
        message.error('操作失败');
      }
    }
  });
}

async function handleConvert(row: CrmQuote) {
  dialog.info({
    title: '转合同',
    content: `确定要将报价"${row.quoteNo}"转为正式合同吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const res = await convertToContract(row.id);
        message.success(`已成功转为合同，合同号：${res.data.contractId}`);
        loadData();
        loadStatistics();
      } catch {
        message.error('转换失败');
      }
    }
  });
}

function handleDelete(row: CrmQuote) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除报价"${row.quoteNo}"吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteQuote(row.id);
        message.success('删除成功');
        loadData();
        loadStatistics();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

const selectedRows = ref<CrmQuote[]>([]);

function handleSelectionChange(_keys: Array<string | number>, rows: DataTableRowData[]) {
  selectedRows.value = rows as CrmQuote[];
}

function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message.warning('请先选择报价');
    return;
  }
  dialog.warning({
    title: '确认批量删除',
    content: `确定要删除选中的${selectedRows.value.length}条报价吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success(`成功删除${selectedRows.value.length}条报价`);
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

const formatPercent = (value?: number) => {
  return ((value || 0) * 100).toFixed(0);
};
</script>

<template>
  <div class="quote-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          报价管理
          <span class="ml-2 text-sm text-gray-500 font-normal">记录每一次客户报价，支持口头、书面、邮件等多种形式</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-5">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <NStatistic label="报价总数" :value="statistics.totalCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">份</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <NStatistic
            label="报价总额"
            :value="formatCurrency(statistics.totalAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix><span class="ml-1 text-xs text-gray-400">元</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-green-500">
          <NStatistic label="已接受" :value="statistics.acceptedCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">份</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <NStatistic label="已发送" :value="statistics.sentCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">份</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-indigo-500">
          <NStatistic label="本月新增" :value="statistics.thisMonthCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">份</span></template>
          </NStatistic>
        </NCard>
      </div>

      <!-- 报价列表 -->
      <NCard>
        <!-- 工具栏 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索报价编号、标题、客户名称..."
            clearable
            style="width: 240px"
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
            :options="CrmQuoteStatusOptions"
            placeholder="报价状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterType"
            :options="CrmQuoteTypeOptions"
            placeholder="报价类型"
            clearable
            style="width: 120px"
          />
          <NDatePicker
            v-model:value="filterDateRange"
            type="daterange"
            clearable
            style="width: 260px"
            placeholder="报价日期范围"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton :disabled="selectedRows.length === 0" type="error" ghost @click="handleBatchDelete">
            批量删除
          </NButton>
          <NButton type="primary" @click="handleAdd">新建报价</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmQuote) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          scroll-x="1600"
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
            <span>报价详情</span>
            <NTag
              v-if="currentQuote"
              :type="
                currentQuote.quoteStatus === 'accepted'
                  ? 'success'
                  : currentQuote.quoteStatus === 'rejected'
                    ? 'error'
                    : 'default'
              "
            >
              {{ CrmQuoteStatusLabels[currentQuote.quoteStatus] }}
            </NTag>
          </div>
        </template>

        <NScrollbar v-if="currentQuote" style="max-height: calc(100vh - 120px)">
          <div class="px-2">
            <!-- 基本信息 -->
            <NCard title="报价信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">报价编号</div>
                  <div class="font-medium">{{ currentQuote.quoteNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">报价日期</div>
                  <div class="font-medium">{{ currentQuote.quoteDate?.substring(0, 10) }}</div>
                </NGridItem>
                <NGridItem class="col-span-2">
                  <div class="text-xs text-gray-500">报价标题</div>
                  <div class="font-medium">{{ currentQuote.quoteTitle }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">客户名称</div>
                  <div class="font-medium">{{ currentQuote.customerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">联系人</div>
                  <div>
                    {{ currentQuote.contactName }}
                    <span class="text-gray-400">{{ currentQuote.contactPhone }}</span>
                  </div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">报价类型</div>
                  <div>{{ CrmQuoteTypeLabels[currentQuote.quoteType] }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">报价方式</div>
                  <div>{{ CrmQuoteMethodLabels[currentQuote.quoteMethod] }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">有效期至</div>
                  <div>{{ currentQuote.validUntil?.substring(0, 10) || '-' }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">报价状态</div>
                  <NTag
                    size="small"
                    :bordered="false"
                    :style="{
                      backgroundColor: CrmQuoteStatusColors[currentQuote.quoteStatus] + '15',
                      color: CrmQuoteStatusColors[currentQuote.quoteStatus]
                    }"
                  >
                    {{ CrmQuoteStatusLabels[currentQuote.quoteStatus] }}
                  </NTag>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 商机关联 -->
            <NCard v-if="currentQuote.opportunityName" title="关联商机" size="small" class="mb-4">
              <div class="cursor-pointer text-blue-500 hover:underline">{{ currentQuote.opportunityName }}</div>
            </NCard>

            <!-- 报价内容 -->
            <NCard v-if="currentQuote.quoteContent" title="报价说明" size="small" class="mb-4">
              <div class="text-gray-700">{{ currentQuote.quoteContent }}</div>
            </NCard>

            <!-- 报价明细 -->
            <NCard title="报价明细" size="small" class="mb-4">
              <NDataTable
                :columns="[
                  { title: '序号', key: 'itemNo', width: 60 },
                  { title: '产品/服务名称', key: 'productName', ellipsis: { tooltip: true } },
                  { title: '规格', key: 'productSpec', width: 120, ellipsis: { tooltip: true } },
                  { title: '单位', key: 'unit', width: 60 },
                  { title: '数量', key: 'quantity', width: 70, align: 'right' },
                  {
                    title: '单价',
                    key: 'unitPrice',
                    width: 100,
                    align: 'right',
                    render: (row: any) => formatCurrency(row.unitPrice)
                  },
                  {
                    title: '金额',
                    key: 'amount',
                    width: 100,
                    align: 'right',
                    render: (row: any) => formatCurrency(row.amount)
                  },
                  {
                    title: '税率',
                    key: 'taxRate',
                    width: 70,
                    align: 'right',
                    render: (row: any) => (row.taxRate * 100).toFixed(0) + '%'
                  },
                  {
                    title: '价税合计',
                    key: 'totalAmount',
                    width: 110,
                    align: 'right',
                    render: (row: any) => formatCurrency(row.totalAmount)
                  }
                ]"
                :data="currentQuote.quoteItems"
                :pagination="false"
                size="small"
                :bordered="true"
              />
            </NCard>

            <!-- 金额汇总 -->
            <NCard title="金额汇总" size="small" class="mb-4">
              <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
                <div>
                  <div class="text-xs text-gray-500">小计</div>
                  <div class="text-lg font-bold">{{ formatCurrency(currentQuote.subtotal) }}</div>
                </div>
                <div v-if="currentQuote.discountRate > 0">
                  <div class="text-xs text-gray-500">折扣率</div>
                  <div class="text-lg text-orange-500 font-bold">{{ formatPercent(currentQuote.discountRate) }}%</div>
                </div>
                <div v-if="currentQuote.discountRate > 0">
                  <div class="text-xs text-gray-500">折扣金额</div>
                  <div class="text-lg text-orange-500 font-bold">
                    -{{ formatCurrency(currentQuote.discountAmount) }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">税额</div>
                  <div class="text-lg font-bold">{{ formatCurrency(currentQuote.taxAmount) }}</div>
                </div>
              </div>
              <NDivider />
              <div class="flex items-center justify-between">
                <span class="text-gray-500">报价总额</span>
                <span class="text-2xl text-red-600 font-bold">{{ formatCurrency(currentQuote.totalAmount) }}</span>
              </div>
            </NCard>

            <!-- 响应信息 -->
            <NCard v-if="currentQuote.responseResult" title="客户响应" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">响应日期</div>
                  <div>{{ currentQuote.responseDate?.substring(0, 10) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">响应结果</div>
                  <NTag :type="currentQuote.quoteStatus === 'accepted' ? 'success' : 'error'" size="small">
                    {{ CrmQuoteStatusLabels[currentQuote.quoteStatus] }}
                  </NTag>
                </NGridItem>
                <NGridItem class="col-span-2">
                  <div class="text-xs text-gray-500">客户反馈</div>
                  <div>{{ currentQuote.responseResult }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 备注 -->
            <NCard v-if="currentQuote.remark" title="备注" size="small" class="mb-4">
              <div class="text-gray-700">{{ currentQuote.remark }}</div>
            </NCard>

            <!-- 操作记录 -->
            <NCard title="操作记录" size="small">
              <div class="text-xs text-gray-400">
                <div>创建时间: {{ currentQuote.createTime }}</div>
                <div>创建人: {{ currentQuote.createBy }}</div>
                <div>更新时间: {{ currentQuote.updateTime }}</div>
                <div>更新人: {{ currentQuote.updateBy }}</div>
              </div>
            </NCard>
          </div>
        </NScrollbar>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton v-if="currentQuote?.quoteStatus === 'draft'" type="info" @click="handleSend(currentQuote!)">
              发送报价
            </NButton>
            <NButton v-if="currentQuote?.quoteStatus === 'sent'" type="success" @click="handleAccept(currentQuote!)">
              接受报价
            </NButton>
            <NButton
              v-if="currentQuote?.quoteStatus === 'accepted'"
              type="success"
              @click="handleConvert(currentQuote!)"
            >
              转合同
            </NButton>
            <NButton type="warning" @click="handleEdit(currentQuote!)">编辑</NButton>
          </div>
        </template>
    </NModal>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑报价' : '新建报价'"
      style="width: 90%; max-width: 1000px"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="formData" label-placement="left" label-width="120">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem class="col-span-2">
            <NFormItem label="报价标题" path="quoteTitle" required>
              <NInput v-model:value="formData.quoteTitle" placeholder="请输入报价标题" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="客户名称" path="customerId" required>
              <NInput v-model:value="formData.customerId" placeholder="请输入客户名称或选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="联系人" path="contactId">
              <NInput v-model:value="formData.contactId" placeholder="请选择联系人" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="报价类型" path="quoteType" required>
              <NSelect v-model:value="formData.quoteType" :options="CrmQuoteTypeOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="报价日期" path="quoteDate" required>
              <NDatePicker
                v-model:formatted-value="formData.quoteDate"
                value-format="yyyy-MM-dd"
                type="date"
                style="width: 100%"
                placeholder="选择日期"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="有效期" path="validPeriod" required>
              <NSelect
                v-model:value="formData.validPeriod"
                :options="CrmQuoteValidPeriodOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="折扣率" path="discountRate">
              <NInputNumber
                v-model:value="formData.discountRate"
                :min="0"
                :max="1"
                :precision="2"
                style="width: 100%"
                placeholder="如：0.1 表示10%"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="报价说明" path="quoteContent">
              <NInput v-model:value="formData.quoteContent" type="textarea" :rows="3" placeholder="请输入报价说明..." />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="备注" path="remark">
              <NInput v-model:value="formData.remark" type="textarea" :rows="2" placeholder="请输入备注信息" />
            </NFormItem>
          </NGridItem>
        </NGrid>

        <NDivider>报价明细</NDivider>
        <NAlert v-if="!formData.quoteItems?.length" type="info" :show-icon="false">
          暂无报价明细，请添加产品或服务项目
        </NAlert>
        <div v-else class="mb-4">
          <NDataTable
            :columns="[
              { title: '序号', key: 'itemNo', width: 60 },
              { title: '产品/服务', key: 'productName', ellipsis: { tooltip: true } },
              { title: '数量', key: 'quantity', width: 80 },
              { title: '单价', key: 'unitPrice', width: 100 },
              { title: '金额', key: 'amount', width: 100 }
            ]"
            :data="formData.quoteItems"
            :pagination="false"
            size="small"
          />
        </div>
      </NForm>

      <template #footer>
        <div class="flex justify-end gap-3">
          <NButton @click="formVisible = false">取消</NButton>
          <NButton type="primary" :loading="formLoading" @click="handleSave">
            {{ isEdit ? '保存修改' : '创建报价' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.quote-container {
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
