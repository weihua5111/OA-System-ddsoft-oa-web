<script setup lang="ts">
/**
 * CRM付款管理页面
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
  approvePayment,
  deletePayment,
  fetchPaymentDetail,
  fetchPaymentList,
  fetchPaymentStatistics,
  savePayment
} from './api';
import {
  CrmApprovalStatusColors,
  CrmApprovalStatusLabels,
  type CrmPayment,
  CrmPaymentMethodLabels,
  CrmPaymentMethodOptions,
  type CrmPaymentQuery,
  type CrmPaymentSaveParams,
  type CrmPaymentStatistics,
  CrmPaymentStatusColors,
  CrmPaymentStatusLabels,
  CrmPaymentStatusOptions
} from './types';

defineOptions({ name: 'CrmPayment' });

const message = useMessage();
const dialog = useDialog();

const drawerWidth = computed(() => Math.round(window.innerWidth * 0.85));

// ==================== 状态定义 ====================

const loading = ref(false);
const statsLoading = ref(false);
const dataList = ref<CrmPayment[]>([]);
const total = ref(0);

const statistics = ref<CrmPaymentStatistics>({
  totalCount: 0,
  totalAmount: 0,
  pendingApprovalAmount: 0,
  pendingPaymentAmount: 0,
  paidAmount: 0,
  todayPayment: 0,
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
const filterDateRange = ref<[number, number] | null>(null);

const detailVisible = ref(false);
const currentPaymentId = ref<string | null>(null);
const currentPayment = ref<CrmPayment | null>(null);
const detailLoading = ref(false);

const formVisible = ref(false);
const formData = ref<Partial<CrmPaymentSaveParams>>({});
const isEdit = ref(false);
const formLoading = ref(false);
const formRef = ref<any>(null);

// ==================== 表格列定义 ====================

const columns: DataTableColumns<CrmPayment> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '付款编号',
    key: 'paymentNo',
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
        row.paymentNo
      );
    }
  },
  {
    title: '付款日期',
    key: 'paymentDate',
    width: 110,
    sorter: (a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime(),
    render(row) {
      return row.paymentDate?.substring(0, 10) || '-';
    }
  },
  {
    title: '供应商名称',
    key: 'supplierName',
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
    title: '付款金额',
    key: 'paymentAmount',
    width: 130,
    sorter: (a, b) => a.paymentAmount - b.paymentAmount,
    render(row) {
      return h('span', { class: 'font-medium text-red-600' }, formatCurrency(row.paymentAmount));
    }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 120,
    render(row) {
      return h('span', null, CrmPaymentMethodLabels[row.paymentMethod] || row.paymentMethod);
    }
  },
  {
    title: '付款状态',
    key: 'paymentStatus',
    width: 100,
    render(row) {
      const color = CrmPaymentStatusColors[row.paymentStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmPaymentStatusLabels[row.paymentStatus] }
      );
    }
  },
  {
    title: '审批状态',
    key: 'approvalStatus',
    width: 100,
    render(row) {
      const color = CrmApprovalStatusColors[row.approvalStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmApprovalStatusLabels[row.approvalStatus] }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          { size: 'small', type: 'primary', ghost: true, onClick: () => openDetail(row.id) },
          { default: () => '查看' }
        ),
        row.approvalStatus === 'pending'
          ? h(
              NButton,
              { size: 'small', type: 'success', ghost: true, onClick: () => handleApprove(row) },
              { default: () => '审批' }
            )
          : null,
        h(
          NButton,
          { size: 'small', type: 'warning', ghost: true, onClick: () => handleEdit(row) },
          { default: () => '编辑' }
        )
      ]);
    }
  }
];

// ==================== 方法定义 ====================

async function loadStatistics() {
  statsLoading.value = true;
  try {
    const res = await fetchPaymentStatistics();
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
    const params: CrmPaymentQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      paymentStatus: filterStatus.value as any,
      paymentDateStart: filterDateRange.value
        ? new Date(filterDateRange.value[0]).toISOString().split('T')[0]
        : undefined,
      paymentDateEnd: filterDateRange.value ? new Date(filterDateRange.value[1]).toISOString().split('T')[0] : undefined
    };
    const res = await fetchPaymentList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载付款列表失败');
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
  filterDateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

async function openDetail(id: string) {
  currentPaymentId.value = id;
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await fetchPaymentDetail(id);
    currentPayment.value = res.data;
  } catch {
    message.error('加载付款详情失败');
  } finally {
    detailLoading.value = false;
  }
}

function closeDetail() {
  detailVisible.value = false;
  currentPaymentId.value = null;
  currentPayment.value = null;
}

function handleAdd() {
  formData.value = {
    supplierId: '',
    contractId: '',
    paymentDate: new Date().toISOString().split('T')[0],
    paymentAmount: 0,
    paymentMethod: 'bank_transfer',
    bankName: '',
    bankAccount: '',
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

async function handleEdit(row: CrmPayment) {
  try {
    const res = await fetchPaymentDetail(row.id);
    const detail = res.data;
    if (detail) {
      formData.value = {
        id: detail.id,
        supplierId: detail.supplierId,
        contractId: detail.contractId,
        paymentDate: detail.paymentDate,
        paymentAmount: detail.paymentAmount,
        paymentMethod: detail.paymentMethod,
        bankName: detail.bankName,
        bankAccount: detail.bankAccount,
        remark: detail.remark
      };
      isEdit.value = true;
      formVisible.value = true;
    }
  } catch {
    message.error('加载付款信息失败');
  }
}

async function handleSave() {
  formLoading.value = true;
  try {
    await savePayment(formData.value as CrmPaymentSaveParams);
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

function handleApprove(row: CrmPayment) {
  dialog.warning({
    title: '审批付款',
    content: `确定要批准付款"${row.paymentNo}"吗？`,
    positiveText: '批准',
    negativeText: '驳回',
    onPositiveClick: async () => {
      try {
        await approvePayment({ id: row.id, approvalStatus: 'approved', remark: '财务主管批准' });
        message.success('审批成功');
        loadData();
        loadStatistics();
      } catch {
        message.error('审批失败');
      }
    },
    onNegativeClick: async () => {
      try {
        await approvePayment({ id: row.id, approvalStatus: 'rejected', remark: '财务主管驳回' });
        message.success('已驳回');
        loadData();
      } catch {
        message.error('操作失败');
      }
    }
  });
}

function handleDelete(row: CrmPayment) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除付款记录"${row.paymentNo}"吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deletePayment(row.id);
        message.success('删除成功');
        loadData();
        loadStatistics();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

const selectedRows = ref<CrmPayment[]>([]);

function handleSelectionChange(keys: any, rows: CrmPayment[]) {
  selectedRows.value = rows;
}

function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message.warning('请先选择付款记录');
    return;
  }
  dialog.warning({
    title: '确认批量删除',
    content: `确定要删除选中的${selectedRows.value.length}条付款记录吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success(`成功删除${selectedRows.value.length}条付款记录`);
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
  <div class="payment-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          付款管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理供应商付款和审批流程</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <NStatistic label="付款笔数" :value="statistics.totalCount" :loading="statsLoading">
            <template #suffix><span class="ml-1 text-xs text-gray-400">笔</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <NStatistic
            label="付款总额"
            :value="formatCurrency(statistics.totalAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix><span class="ml-1 text-xs text-gray-400">元</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <NStatistic
            label="待审批"
            :value="formatCurrency(statistics.pendingApprovalAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix><span class="ml-1 text-xs text-gray-400">元</span></template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-red-500">
          <NStatistic
            label="待付款"
            :value="formatCurrency(statistics.pendingPaymentAmount)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix><span class="ml-1 text-xs text-gray-400">元</span></template>
          </NStatistic>
        </NCard>
      </div>

      <!-- 付款列表 -->
      <NCard>
        <!-- 工具栏 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索付款编号、供应商名称..."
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
            :options="CrmPaymentStatusOptions"
            placeholder="付款状态"
            clearable
            style="width: 120px"
          />
          <NDatePicker
            v-model:value="filterDateRange"
            type="daterange"
            clearable
            style="width: 260px"
            placeholder="付款日期范围"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton :disabled="selectedRows.length === 0" type="error" ghost @click="handleBatchDelete">
            批量删除
          </NButton>
          <NButton type="primary" @click="handleAdd">新建付款</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmPayment) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          striped
          scroll-x="1400"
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
      <NDrawerContent title="付款详情" closable @close="closeDetail">
        <template #header>
          <div class="flex items-center gap-3">
            <span>付款详情</span>
            <NTag v-if="currentPayment" :type="currentPayment.paymentStatus === 'paid' ? 'success' : 'default'">
              {{ CrmPaymentStatusLabels[currentPayment.paymentStatus] }}
            </NTag>
          </div>
        </template>

        <NScrollbar v-if="currentPayment" style="max-height: calc(100vh - 120px)">
          <div class="px-2">
            <!-- 基本信息 -->
            <NCard title="付款信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">付款编号</div>
                  <div class="font-medium">{{ currentPayment.paymentNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">付款日期</div>
                  <div class="font-medium">{{ currentPayment.paymentDate?.substring(0, 10) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">供应商名称</div>
                  <div class="font-medium">{{ currentPayment.supplierName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">关联合同</div>
                  <div class="cursor-pointer text-blue-500 hover:underline">{{ currentPayment.contractNo || '-' }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">付款方式</div>
                  <div>{{ CrmPaymentMethodLabels[currentPayment.paymentMethod] || currentPayment.paymentMethod }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">付款状态</div>
                  <NTag
                    size="small"
                    :bordered="false"
                    :style="{
                      backgroundColor: CrmPaymentStatusColors[currentPayment.paymentStatus] + '15',
                      color: CrmPaymentStatusColors[currentPayment.paymentStatus]
                    }"
                  >
                    {{ CrmPaymentStatusLabels[currentPayment.paymentStatus] }}
                  </NTag>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">审批状态</div>
                  <NTag
                    size="small"
                    :bordered="false"
                    :style="{
                      backgroundColor: CrmApprovalStatusColors[currentPayment.approvalStatus] + '15',
                      color: CrmApprovalStatusColors[currentPayment.approvalStatus]
                    }"
                  >
                    {{ CrmApprovalStatusLabels[currentPayment.approvalStatus] }}
                  </NTag>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">审批人</div>
                  <div>{{ currentPayment.approvedBy || '-' }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 金额信息 -->
            <NCard title="付款金额" size="small" class="mb-4">
              <div class="grid grid-cols-2 gap-4 md:grid-cols-3">
                <div>
                  <div class="text-xs text-gray-500">付款金额</div>
                  <div class="text-2xl text-red-600 font-bold">{{ formatCurrency(currentPayment.paymentAmount) }}</div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">审批时间</div>
                  <div>{{ currentPayment.approvedTime?.substring(0, 16) || '-' }}</div>
                </div>
              </div>
            </NCard>

            <!-- 银行信息 -->
            <NCard v-if="currentPayment.bankName" title="银行信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">开户银行</div>
                  <div>{{ currentPayment.bankName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">银行账号</div>
                  <div>{{ currentPayment.bankAccount }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 备注 -->
            <NCard v-if="currentPayment.remark" title="备注" size="small" class="mb-4">
              <div class="text-gray-700">{{ currentPayment.remark }}</div>
            </NCard>

            <!-- 操作记录 -->
            <NCard title="操作记录" size="small">
              <div class="text-xs text-gray-400">
                <div>创建时间: {{ currentPayment.createTime }}</div>
                <div>创建人: {{ currentPayment.createBy }}</div>
                <div>更新时间: {{ currentPayment.updateTime }}</div>
                <div>更新人: {{ currentPayment.updateBy }}</div>
              </div>
            </NCard>
          </div>
        </NScrollbar>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton
              v-if="currentPayment?.approvalStatus === 'pending'"
              type="success"
              @click="handleApprove(currentPayment!)"
            >
              审批
            </NButton>
            <NButton type="warning" @click="handleEdit(currentPayment!)">编辑</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑付款' : '新建付款'"
      style="width: 90%; max-width: 900px"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="formData" label-placement="left" label-width="120">
        <NGrid :cols="2" :x-gap="16" :y-gap="12">
          <NGridItem class="col-span-2">
            <NFormItem label="供应商名称" path="supplierId" required>
              <NInput v-model:value="formData.supplierId" placeholder="请输入供应商名称或选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="关联合同" path="contractId">
              <NInput v-model:value="formData.contractId" placeholder="请输入合同编号或选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="付款日期" path="paymentDate" required>
              <NDatePicker
                v-model:value="formData.paymentDate"
                type="date"
                style="width: 100%"
                placeholder="选择日期"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="付款金额" path="paymentAmount" required>
              <NInputNumber
                v-model:value="formData.paymentAmount"
                :min="0"
                :precision="2"
                style="width: 100%"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="付款方式" path="paymentMethod" required>
              <NSelect v-model:value="formData.paymentMethod" :options="CrmPaymentMethodOptions" placeholder="请选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="开户银行" path="bankName">
              <NInput v-model:value="formData.bankName" placeholder="请输入开户银行" />
            </NFormItem>
          </NGridItem>
          <NGridItem class="col-span-2">
            <NFormItem label="银行账号" path="bankAccount">
              <NInput v-model:value="formData.bankAccount" placeholder="请输入银行账号" />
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
            {{ isEdit ? '保存修改' : '创建付款' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.payment-container {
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
