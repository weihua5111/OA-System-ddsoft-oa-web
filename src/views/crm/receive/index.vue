<script setup lang="ts">
/**
 * CRM收款管理页面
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
  confirmReceive,
  deleteReceive,
  fetchReceiveDetail,
  fetchReceiveList,
  fetchReceiveStatistics,
  saveReceive
} from './api';
import {
  CrmConfirmStatusColors,
  CrmConfirmStatusLabels,
  type CrmReceive,
  CrmReceiveMethodLabels,
  CrmReceiveMethodOptions,
  type CrmReceiveQuery,
  type CrmReceiveSaveParams,
  type CrmReceiveStatistics,
  CrmReceiveStatusColors,
  CrmReceiveStatusLabels,
  CrmReceiveStatusOptions
} from './types';

defineOptions({ name: 'CrmReceive' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

// ==================== 状态定义 ====================

const loading = ref(false);
const statsLoading = ref(false);
const dataList = ref<CrmReceive[]>([]);
const total = ref(0);

// 统计数据
const statistics = ref<CrmReceiveStatistics>({
  totalCount: 0,
  totalAmount: 0,
  pendingAmount: 0,
  receivedAmount: 0,
  confirmedAmount: 0,
  todayReceived: 0,
  todayCount: 0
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
const currentReceiveId = ref<string | null>(null);
const currentReceive = ref<CrmReceive | null>(null);
const detailLoading = ref(false);

// 表单弹窗
const formVisible = ref(false);
const formData = ref<Partial<CrmReceiveSaveParams>>({});
const isEdit = ref(false);
const formLoading = ref(false);
const formRef = ref<any>(null);

// ==================== 表格列定义 ====================

const columns: DataTableColumns<CrmReceive> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '收款编号',
    key: 'receiveNo',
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
        row.receiveNo
      );
    }
  },
  {
    title: '收款日期',
    key: 'receiveDate',
    width: 110,
    sorter: (a, b) => new Date(a.receiveDate).getTime() - new Date(b.receiveDate).getTime(),
    render(row) {
      return row.receiveDate?.substring(0, 10) || '-';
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
    title: '收款金额',
    key: 'receiveAmount',
    width: 130,
    sorter: (a, b) => a.receiveAmount - b.receiveAmount,
    render(row) {
      return h('span', { class: 'font-medium text-green-600' }, formatCurrency(row.receiveAmount));
    }
  },
  {
    title: '收款方式',
    key: 'receiveMethod',
    width: 120,
    render(row) {
      return h('span', null, CrmReceiveMethodLabels[row.receiveMethod] || row.receiveMethod);
    }
  },
  {
    title: '收款状态',
    key: 'receiveStatus',
    width: 100,
    render(row) {
      const color = CrmReceiveStatusColors[row.receiveStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmReceiveStatusLabels[row.receiveStatus] }
      );
    }
  },
  {
    title: '确认状态',
    key: 'confirmStatus',
    width: 100,
    render(row) {
      const color = CrmConfirmStatusColors[row.confirmStatus];
      return h(
        NTag,
        {
          type: 'info',
          bordered: false,
          size: 'small',
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => CrmConfirmStatusLabels[row.confirmStatus] }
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
        row.confirmStatus === 'unconfirmed'
          ? h(
              NButton,
              { size: 'small', type: 'success', ghost: true, onClick: () => handleConfirm(row) },
              { default: () => '确认' }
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

/** 加载统计数据 */
async function loadStatistics() {
  statsLoading.value = true;
  try {
    const res = await fetchReceiveStatistics();
    statistics.value = res.data;
  } catch {
    message.error('加载统计数据失败');
  } finally {
    statsLoading.value = false;
  }
}

/** 加载收款列表 */
async function loadData() {
  loading.value = true;
  try {
    const params: CrmReceiveQuery = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      receiveStatus: filterStatus.value as any,
      receiveDateStart: filterDateRange.value
        ? new Date(filterDateRange.value[0]).toISOString().split('T')[0]
        : undefined,
      receiveDateEnd: filterDateRange.value ? new Date(filterDateRange.value[1]).toISOString().split('T')[0] : undefined
    };
    const res = await fetchReceiveList(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载收款列表失败');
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
  currentReceiveId.value = id;
  detailVisible.value = true;
  detailLoading.value = true;
  try {
    const res = await fetchReceiveDetail(id);
    currentReceive.value = res.data;
  } catch {
    message.error('加载收款详情失败');
  } finally {
    detailLoading.value = false;
  }
}

/** 关闭详情 */
function closeDetail() {
  detailVisible.value = false;
  currentReceiveId.value = null;
  currentReceive.value = null;
}

/** 新建收款 */
function handleAdd() {
  formData.value = {
    customerId: '',
    contractId: '',
    receiveDate: new Date().toISOString().split('T')[0],
    receiveAmount: 0,
    receiveMethod: 'bank_transfer',
    bankName: '',
    bankAccount: '',
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
}

/** 编辑收款 */
async function handleEdit(row: CrmReceive) {
  try {
    const res = await fetchReceiveDetail(row.id);
    const detail = res.data;
    if (detail) {
      formData.value = {
        id: detail.id,
        customerId: detail.customerId,
        contractId: detail.contractId,
        contactId: detail.contactId,
        receiveDate: detail.receiveDate,
        receiveAmount: detail.receiveAmount,
        receiveMethod: detail.receiveMethod,
        bankName: detail.bankName,
        bankAccount: detail.bankAccount,
        remark: detail.remark
      };
      isEdit.value = true;
      formVisible.value = true;
    }
  } catch {
    message.error('加载收款信息失败');
  }
}

/** 保存收款 */
async function handleSave() {
  formLoading.value = true;
  try {
    await saveReceive(formData.value as CrmReceiveSaveParams);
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

/** 确认收款 */
function handleConfirm(row: CrmReceive) {
  dialog.warning({
    title: '确认收款',
    content: `确定要确认收款"${row.receiveNo}"吗？确认后将锁定该笔收款记录。`,
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await confirmReceive({ id: row.id, confirmStatus: 'confirmed', remark: '财务确认' });
        message.success('确认成功');
        loadData();
        loadStatistics();
      } catch {
        message.error('确认失败');
      }
    }
  });
}

/** 删除收款 */
function handleDelete(row: CrmReceive) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除收款记录"${row.receiveNo}"吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteReceive(row.id);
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
const selectedRows = ref<CrmReceive[]>([]);

function handleSelectionChange(keys: any, rows: CrmReceive[]) {
  selectedRows.value = rows;
}

function handleBatchDelete() {
  if (selectedRows.value.length === 0) {
    message.warning('请先选择收款记录');
    return;
  }
  dialog.warning({
    title: '确认批量删除',
    content: `确定要删除选中的${selectedRows.value.length}条收款记录吗？此操作不可恢复。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success(`成功删除${selectedRows.value.length}条收款记录`);
      selectedRows.value = [];
      loadData();
      loadStatistics();
    }
  });
}

// ==================== 工具函数 ====================

function formatCurrency(value: number): string {
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale(), { style: 'currency', currency: 'CNY', minimumFractionDigits: 0 });
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadStatistics();
  loadData();
});
</script>

<template>
  <div class="receive-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          收款管理
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户回款和收款确认</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-4 gap-4 md:grid-cols-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <NStatistic label="收款笔数" :value="statistics.totalCount" :loading="statsLoading">
            <template #suffix>
              <span class="ml-1 text-xs text-gray-400">笔</span>
            </template>
          </NStatistic>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <NStatistic
            label="收款总额"
            :value="formatCurrency(statistics.totalAmount)"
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
            label="待确认"
            :value="formatCurrency(statistics.pendingAmount)"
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
            label="今日收款"
            :value="formatCurrency(statistics.todayReceived)"
            :loading="statsLoading"
            :precision="2"
          >
            <template #suffix>
              <span class="ml-1 text-xs text-gray-400">元</span>
            </template>
          </NStatistic>
        </NCard>
      </div>

      <!-- 收款列表 -->
      <NCard>
        <!-- 工具栏 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索收款编号、客户名称..."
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
            :options="CrmReceiveStatusOptions"
            placeholder="收款状态"
            clearable
            style="width: 120px"
          />
          <NDatePicker
            v-model:value="filterDateRange"
            type="daterange"
            clearable
            style="width: 260px"
            placeholder="收款日期范围"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton :disabled="selectedRows.length === 0" type="error" ghost @click="handleBatchDelete">
            批量删除
          </NButton>
          <NButton type="primary" @click="handleAdd">新建收款</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmReceive) => row.id"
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
      <NDrawerContent title="收款详情" closable @close="closeDetail">
        <template #header>
          <div class="flex items-center gap-3">
            <span>收款详情</span>
            <NTag v-if="currentReceive" :type="currentReceive.receiveStatus === 'received' ? 'success' : 'default'">
              {{ CrmReceiveStatusLabels[currentReceive.receiveStatus] }}
            </NTag>
          </div>
        </template>

        <NScrollbar v-if="currentReceive" style="max-height: calc(100vh - 120px)">
          <div class="px-2">
            <!-- 基本信息 -->
            <NCard title="收款信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">收款编号</div>
                  <div class="font-medium">{{ currentReceive.receiveNo }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">收款日期</div>
                  <div class="font-medium">{{ currentReceive.receiveDate?.substring(0, 10) }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">客户名称</div>
                  <div class="font-medium">{{ currentReceive.customerName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">关联合同</div>
                  <div class="cursor-pointer text-blue-500 hover:underline">{{ currentReceive.contractNo || '-' }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">收款方式</div>
                  <div>{{ CrmReceiveMethodLabels[currentReceive.receiveMethod] || currentReceive.receiveMethod }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">收款状态</div>
                  <NTag
                    size="small"
                    :bordered="false"
                    :style="{
                      backgroundColor: CrmReceiveStatusColors[currentReceive.receiveStatus] + '15',
                      color: CrmReceiveStatusColors[currentReceive.receiveStatus]
                    }"
                  >
                    {{ CrmReceiveStatusLabels[currentReceive.receiveStatus] }}
                  </NTag>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">确认状态</div>
                  <NTag
                    size="small"
                    :bordered="false"
                    :style="{
                      backgroundColor: CrmConfirmStatusColors[currentReceive.confirmStatus] + '15',
                      color: CrmConfirmStatusColors[currentReceive.confirmStatus]
                    }"
                  >
                    {{ CrmConfirmStatusLabels[currentReceive.confirmStatus] }}
                  </NTag>
                </NGridItem>
                <NGridItem v-if="currentReceive.contactName">
                  <div class="text-xs text-gray-500">联系人</div>
                  <div>{{ currentReceive.contactName }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 金额信息 -->
            <NCard title="收款金额" size="small" class="mb-4">
              <div class="grid grid-cols-2 gap-4 md:grid-cols-3">
                <div>
                  <div class="text-xs text-gray-500">收款金额</div>
                  <div class="text-2xl text-green-600 font-bold">
                    {{ formatCurrency(currentReceive.receiveAmount) }}
                  </div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">确认人</div>
                  <div>{{ currentReceive.confirmedBy || '-' }}</div>
                </div>
                <div>
                  <div class="text-xs text-gray-500">确认时间</div>
                  <div>{{ currentReceive.confirmedTime?.substring(0, 16) || '-' }}</div>
                </div>
              </div>
            </NCard>

            <!-- 银行信息 -->
            <NCard v-if="currentReceive.bankName" title="银行信息" size="small" class="mb-4">
              <NGrid :cols="2" :x-gap="16" :y-gap="12">
                <NGridItem>
                  <div class="text-xs text-gray-500">开户银行</div>
                  <div>{{ currentReceive.bankName }}</div>
                </NGridItem>
                <NGridItem>
                  <div class="text-xs text-gray-500">银行账号</div>
                  <div>{{ currentReceive.bankAccount }}</div>
                </NGridItem>
              </NGrid>
            </NCard>

            <!-- 备注 -->
            <NCard v-if="currentReceive.remark" title="备注" size="small" class="mb-4">
              <div class="text-gray-700">{{ currentReceive.remark }}</div>
            </NCard>

            <!-- 操作记录 -->
            <NCard title="操作记录" size="small">
              <div class="text-xs text-gray-400">
                <div>创建时间: {{ currentReceive.createTime }}</div>
                <div>创建人: {{ currentReceive.createBy }}</div>
                <div>更新时间: {{ currentReceive.updateTime }}</div>
                <div>更新人: {{ currentReceive.updateBy }}</div>
              </div>
            </NCard>
          </div>
        </NScrollbar>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton
              v-if="currentReceive?.confirmStatus === 'unconfirmed'"
              type="success"
              @click="handleConfirm(currentReceive!)"
            >
              确认收款
            </NButton>
            <NButton type="warning" @click="handleEdit(currentReceive!)">编辑</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="card"
      :title="isEdit ? '编辑收款' : '新建收款'"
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
            <NFormItem label="关联合同" path="contractId">
              <NInput v-model:value="formData.contractId" placeholder="请输入合同编号或选择" />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="收款日期" path="receiveDate" required>
              <NDatePicker
                v-model:value="formData.receiveDate"
                type="date"
                style="width: 100%"
                placeholder="选择日期"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="收款金额" path="receiveAmount" required>
              <NInputNumber
                v-model:value="formData.receiveAmount"
                :min="0"
                :precision="2"
                style="width: 100%"
                placeholder="单位：元"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="收款方式" path="receiveMethod" required>
              <NSelect v-model:value="formData.receiveMethod" :options="CrmReceiveMethodOptions" placeholder="请选择" />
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
            {{ isEdit ? '保存修改' : '创建收款' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.receive-container {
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
