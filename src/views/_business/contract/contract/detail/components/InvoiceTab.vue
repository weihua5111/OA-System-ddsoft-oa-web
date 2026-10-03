<script setup lang="ts">
/**
 * 合同发票管理Tab组件
 *
 * 支持发票列表、开具发票、收到发票、发票认证、红冲管理、发票统计、关联核销
 */
import { computed, h, ref } from 'vue';
import {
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
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NP,
  NPopconfirm,
  NPopover,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NStatistic,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useI18n } from 'vue-i18n';
import { getLocale } from '@/utils/format';

// ============ 类型定义 ============

/** 发票类型 */
type InvoiceCategory = 'issue' | 'receive';
type InvoiceType = 'special' | 'normal';
type CertifyStatus = 'pending' | 'certified' | 'rejected';
type InvoiceStatus = 'pending' | 'completed';

/** 发票数据结构 */
interface InvoiceItem {
  id: string;
  type: InvoiceCategory;
  invoiceType: InvoiceType;
  title: string;
  taxRate: number;
  amount: number;
  taxAmount: number;
  invoiceNo: string;
  invoiceDate: string;
  certifyStatus: CertifyStatus;
  certifyDate: string;
  redFlushed: boolean;
  redFlushDate: string;
  status: InvoiceStatus;
  remark?: string;
}

/** 发票表单数据 */
interface InvoiceFormData {
  id?: string;
  type: InvoiceCategory;
  invoiceType: InvoiceType;
  title: string;
  taxRate: number;
  amount: number;
  invoiceNo: string;
  invoiceDate: number | null;
  remark: string;
}

/** 统计卡片数据 */
interface InvoiceStats {
  issuedTotal: number;
  issuedCount: number;
  receivedTotal: number;
  receivedCount: number;
  pendingCertifyCount: number;
  redFlushCount: number;
}

// ============ Props & Emits ============

interface Props {
  /** 合同ID */
  contractId: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

// ============ I18n ============

const { t } = useI18n();

// ============ 状态 ============

const message = useMessage();

/** 发票列表 */
const invoiceList = ref<InvoiceItem[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 分页状态 */
const pagination = ref({
  page: 1,
  pageSize: 10,
  itemCount: 0
});

/** 抽屉状态 */
const drawerVisible = ref(false);
const drawerTitle = ref('');
const isEdit = ref(false);

/** 表单数据 */
const formData = ref<InvoiceFormData>({
  type: 'issue',
  invoiceType: 'normal',
  title: '',
  taxRate: 13,
  amount: 0,
  invoiceNo: '',
  invoiceDate: null,
  remark: ''
});

/** 表单校验 */
const formRules = {
  title: { required: true, message: 'Please enter invoice title', trigger: 'blur' },
  amount: { required: true, type: 'number', message: 'Please enter amount', trigger: 'blur' },
  invoiceNo: { required: true, message: 'Please enter invoice number', trigger: 'blur' }
};

// ============ 选项配置 ============

/** 发票类型选项 */
const invoiceTypeOptions = [
  { label: 'Special Invoice', value: 'special' },
  { label: 'Regular Invoice', value: 'normal' }
];

/** 税率选项 */
const taxRateOptions = [
  { label: '0%', value: 0 },
  { label: '3%', value: 3 },
  { label: '5%', value: 5 },
  { label: '6%', value: 6 },
  { label: '9%', value: 9 },
  { label: '13%', value: 13 }
];

// ============ 计算属性 ============

/** 统计卡片数据 */
const invoiceStats = computed<InvoiceStats>(() => {
  const issued = invoiceList.value.filter(item => item.type === 'issue');
  const received = invoiceList.value.filter(item => item.type === 'receive');

  return {
    issuedTotal: issued.reduce((sum, item) => sum + item.amount, 0),
    issuedCount: issued.length,
    receivedTotal: received.reduce((sum, item) => sum + item.amount, 0),
    receivedCount: received.length,
    pendingCertifyCount: received.filter(item => item.certifyStatus === 'pending').length,
    redFlushCount: invoiceList.value.filter(item => item.redFlushed).length
  };
});

// ============ API 占位 ============

/**
 * 获取发票列表 (Mock)
 */
async function fetchInvoiceList(contractId: string): Promise<InvoiceItem[]> {
  // TODO: 后续对接后端API
  // return await api.contract.invoice.list(contractId);

  // Mock数据
  return new Promise(resolve => {
    setTimeout(() => {
      resolve([
        {
          id: '1',
          type: 'issue',
          invoiceType: 'special',
          title: 'Shenzhen Technology Co., Ltd.',
          taxRate: 13,
          amount: 113000,
          taxAmount: 13000,
          invoiceNo: 'FP2026040001',
          invoiceDate: '2026-04-15',
          certifyStatus: 'pending',
          certifyDate: '',
          redFlushed: false,
          redFlushDate: '',
          status: 'completed',
          remark: 'Product A sales invoice'
        },
        {
          id: '2',
          type: 'receive',
          invoiceType: 'normal',
          title: 'Beijing Trading Co., Ltd.',
          taxRate: 6,
          amount: 53000,
          taxAmount: 3000,
          invoiceNo: 'FP2026040002',
          invoiceDate: '2026-04-10',
          certifyStatus: 'certified',
          certifyDate: '2026-04-18',
          redFlushed: false,
          redFlushDate: '',
          status: 'completed',
          remark: 'Consulting service invoice'
        },
        {
          id: '3',
          type: 'receive',
          invoiceType: 'special',
          title: 'Shanghai Manufacturing Ltd.',
          taxRate: 13,
          amount: 226000,
          taxAmount: 26000,
          invoiceNo: 'FP2026040003',
          invoiceDate: '2026-04-20',
          certifyStatus: 'pending',
          certifyDate: '',
          redFlushed: false,
          redFlushDate: '',
          status: 'pending',
          remark: 'Raw materials procurement'
        },
        {
          id: '4',
          type: 'issue',
          invoiceType: 'normal',
          title: 'Guangzhou Services Corp.',
          taxRate: 6,
          amount: 31800,
          taxAmount: 1800,
          invoiceNo: 'FP2026040004',
          invoiceDate: '2026-03-28',
          certifyStatus: 'pending',
          certifyDate: '',
          redFlushed: true,
          redFlushDate: '2026-04-05',
          status: 'completed',
          remark: 'Service fee - voided'
        }
      ]);
    }, 300);
  });
}

/**
 * 保存发票 (Mock)
 */
async function saveInvoice(data: InvoiceItem): Promise<void> {
  // TODO: 后续对接后端API
  // return await api.contract.invoice.save(data);

  return new Promise(resolve => {
    setTimeout(() => {
      resolve();
    }, 500);
  });
}

/**
 * 删除发票 (Mock)
 */
async function deleteInvoice(id: string): Promise<void> {
  // TODO: 后续对接后端API
  // return await api.contract.invoice.delete(id);

  return new Promise(resolve => {
    setTimeout(() => {
      resolve();
    }, 300);
  });
}

// ============ 表格列定义 ============

const columns = computed<DataTableColumns<InvoiceItem>>(() => [
  {
    title: 'Type',
    key: 'type',
    width: 90,
    align: 'center',
    render(row) {
      const isIssue = row.type === 'issue';
      return h(
        NTag,
        {
          type: isIssue ? 'info' : 'success',
          size: 'small',
          round: true
        },
        { default: () => (isIssue ? 'Issue' : 'Receive') }
      );
    }
  },
  {
    title: 'Category',
    key: 'invoiceType',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        {
          type: row.invoiceType === 'special' ? 'warning' : 'default',
          size: 'small',
          bordered: false
        },
        { default: () => (row.invoiceType === 'special' ? 'Special' : 'Regular') }
      );
    }
  },
  {
    title: 'Invoice Title',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Tax Rate',
    key: 'taxRate',
    width: 90,
    align: 'right',
    render(row) {
      return `${row.taxRate}%`;
    }
  },
  {
    title: 'Amount',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return `¥${row.amount.toLocaleString(getLocale())}`;
    }
  },
  {
    title: 'Tax Amount',
    key: 'taxAmount',
    width: 100,
    align: 'right',
    render(row) {
      return `¥${row.taxAmount.toLocaleString(getLocale())}`;
    }
  },
  {
    title: 'Invoice No.',
    key: 'invoiceNo',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Invoice Date',
    key: 'invoiceDate',
    width: 110,
    render(row) {
      return row.invoiceDate || '-';
    }
  },
  {
    title: 'Certify Status',
    key: 'certifyStatus',
    width: 110,
    align: 'center',
    render(row) {
      const statusMap: Record<CertifyStatus, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> = {
        pending: { label: 'Pending', type: 'warning' },
        certified: { label: 'Certified', type: 'success' },
        rejected: { label: 'Rejected', type: 'error' }
      };
      const status = statusMap[row.certifyStatus] || statusMap.pending;
      return h(
        NTag,
        {
          type: status.type,
          size: 'small',
          round: true
        },
        { default: () => status.label }
      );
    }
  },
  {
    title: 'Red Flush',
    key: 'redFlushed',
    width: 90,
    align: 'center',
    render(row) {
      if (!row.redFlushed) return '-';
      return h(
        NTag,
        {
          type: 'error',
          size: 'small',
          round: true
        },
        { default: () => 'Yes' }
      );
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        {
          type: row.status === 'completed' ? 'success' : 'info',
          size: 'small',
          bordered: false
        },
        { default: () => (row.status === 'completed' ? 'Completed' : 'Pending') }
      );
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handleEdit(row)
              },
              { default: () => 'Edit' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => 'Delete' }),
                default: () => 'Confirm delete?'
              }
            )
          ]
        }
      );
    }
  }
]);

// ============ 方法 ============

/** 加载发票列表 */
async function loadInvoiceList() {
  loading.value = true;
  try {
    const data = await fetchInvoiceList(props.contractId);
    invoiceList.value = data;
    pagination.value.itemCount = data.length;
  } catch (error) {
    message.error('Failed to load invoice list');
  } finally {
    loading.value = false;
  }
}

/** 打开新增抽屉 */
function handleAdd() {
  isEdit.value = false;
  drawerTitle.value = 'Add Invoice';
  formData.value = {
    type: 'issue',
    invoiceType: 'normal',
    title: '',
    taxRate: 13,
    amount: 0,
    invoiceNo: '',
    invoiceDate: null,
    remark: ''
  };
  drawerVisible.value = true;
}

/** 打开编辑抽屉 */
function handleEdit(row: InvoiceItem) {
  isEdit.value = true;
  drawerTitle.value = 'Edit Invoice';
  formData.value = {
    id: row.id,
    type: row.type,
    invoiceType: row.invoiceType,
    title: row.title,
    taxRate: row.taxRate,
    amount: row.amount,
    invoiceNo: row.invoiceNo,
    invoiceDate: row.invoiceDate ? new Date(row.invoiceDate).getTime() : null,
    remark: row.remark || ''
  };
  drawerVisible.value = true;
}

/** 删除发票 */
async function handleDelete(row: InvoiceItem) {
  try {
    await deleteInvoice(row.id);
    message.success('Invoice deleted successfully');
    await loadInvoiceList();
    emit('refresh');
  } catch {
    message.error('Failed to delete invoice');
  }
}

/** 提交表单 */
async function handleSubmit() {
  try {
    const invoiceData: InvoiceItem = {
      id: formData.value.id || `temp_${Date.now()}`,
      type: formData.value.type,
      invoiceType: formData.value.invoiceType,
      title: formData.value.title,
      taxRate: formData.value.taxRate,
      amount: formData.value.amount,
      taxAmount:
        Math.round(((formData.value.amount * formData.value.taxRate) / (100 + formData.value.taxRate)) * 100) / 100,
      invoiceNo: formData.value.invoiceNo,
      invoiceDate: formData.value.invoiceDate ? new Date(formData.value.invoiceDate).toISOString().split('T')[0] : '',
      certifyStatus: 'pending',
      certifyDate: '',
      redFlushed: false,
      redFlushDate: '',
      status: 'pending',
      remark: formData.value.remark
    };

    await saveInvoice(invoiceData);
    message.success(isEdit.value ? 'Invoice updated successfully' : 'Invoice added successfully');
    drawerVisible.value = false;
    await loadInvoiceList();
    emit('refresh');
  } catch {
    message.error('Failed to save invoice');
  }
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.value.page = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
}

/** 计算税额 */
const calculatedTaxAmount = computed(() => {
  if (!formData.value.amount || !formData.value.taxRate) return 0;
  return Math.round(((formData.value.amount * formData.value.taxRate) / (100 + formData.value.taxRate)) * 100) / 100;
});

// ============ 初始化 ============

loadInvoiceList();
</script>

<template>
  <div class="invoice-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="Issued Total" :value="invoiceStats.issuedTotal">
            <template #suffix>
              <NText depth="3">/ {{ invoiceStats.issuedCount }} invoices</NText>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="Received Total" :value="invoiceStats.receivedTotal">
            <template #suffix>
              <NText depth="3">/ {{ invoiceStats.receivedCount }} invoices</NText>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="Pending Certify" :value="invoiceStats.pendingCertifyCount">
            <template #icon>
              <NIcon :component="TimeOutline" class="text-warning" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="Red Flushed" :value="invoiceStats.redFlushCount">
            <template #icon>
              <NIcon :component="AlertCircleOutline" class="text-error" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Action Bar -->
    <div class="mb-4 flex items-center justify-between">
      <NSpace>
        <NPopover trigger="hover">
          <NButton size="small">Filter</NButton>
          <NSpace vertical>
            <NButton
              size="small"
              type="info"
              @click="
                formData.type = 'issue';
                loadInvoiceList();
              "
            >
              Issued Only
            </NButton>
            <NButton
              size="small"
              type="success"
              @click="
                formData.type = 'receive';
                loadInvoiceList();
              "
            >
              Received Only
            </NButton>
            <NButton
              size="small"
              @click="
                formData.type = undefined!;
                loadInvoiceList();
              "
            >
              All
            </NButton>
          </NSpace>
        </NPopover>
      </NSpace>

      <NButton type="primary" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        Add Invoice
      </NButton>
    </div>

    <!-- Invoice Table -->
    <NCard :bordered="false" size="small">
      <NDataTable
        :columns="columns"
        :data="invoiceList"
        :loading="loading"
        :pagination="{
          page: pagination.page,
          pageSize: pagination.pageSize,
          pageSizes: [10, 20, 50],
          showSizePicker: true,
          showQuickJumper: true
        }"
        :row-key="(row: InvoiceItem) => row.id"
        striped
        size="small"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />

      <NEmpty v-if="!loading && invoiceList.length === 0" description="No invoices" class="mt-4" />
    </NCard>

    <!-- Add/Edit Drawer -->
    <NDrawer v-model:show="drawerVisible" :width="480" :mask-closable="false">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <NSpace vertical :size="0">
            <NText strong>{{ drawerTitle }}</NText>
            <NText depth="3" style="font-size: 12px">Contract ID: {{ contractId }}</NText>
          </NSpace>
        </template>

        <NForm
          ref="formRef"
          :model="formData"
          :rules="formRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <!-- Invoice Category -->
          <NFormItem label="Invoice Category">
            <NRadioGroup v-model:value="formData.type" name="invoiceCategory">
              <NRadioButton value="issue">
                <NSpace align="center" :size="4">
                  <NIcon :component="CreateOutline" aria-hidden="true" />
                  <span>Issue Invoice</span>
                </NSpace>
              </NRadioButton>
              <NRadioButton value="receive">
                <NSpace align="center" :size="4">
                  <NIcon :component="ReceiptOutline" aria-hidden="true" />
                  <span>Receive Invoice</span>
                </NSpace>
              </NRadioButton>
            </NRadioGroup>
          </NFormItem>

          <!-- Invoice Type -->
          <NFormItem label="Invoice Type">
            <NSelect
              v-model:value="formData.invoiceType"
              :options="invoiceTypeOptions"
              placeholder="Select invoice type"
            />
          </NFormItem>

          <!-- Invoice Title -->
          <NFormItem label="Invoice Title" path="title">
            <NInput v-model:value="formData.title" placeholder="Enter invoice title" maxlength="200" show-count />
          </NFormItem>

          <!-- Tax Rate & Amount -->
          <NGrid :cols="2" :x-gap="12">
            <NGi>
              <NFormItem label="Tax Rate" path="taxRate">
                <NSelect v-model:value="formData.taxRate" :options="taxRateOptions" placeholder="Select tax rate" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Amount (Tax Included)" path="amount">
                <NInputNumber
                  v-model:value="formData.amount"
                  :min="0"
                  :precision="2"
                  placeholder="Enter amount"
                  style="width: 100%"
                >
                  <template #suffix>¥</template>
                </NInputNumber>
              </NFormItem>
            </NGi>
          </NGrid>

          <!-- Calculated Tax Amount -->
          <NFormItem label="Calculated Tax Amount">
            <NInput :value="`¥${calculatedTaxAmount.toLocaleString(getLocale())}`" disabled>
              <template #suffix>¥</template>
            </NInput>
          </NFormItem>

          <NDivider />

          <!-- Invoice Number -->
          <NFormItem label="Invoice Number" path="invoiceNo">
            <NInput v-model:value="formData.invoiceNo" placeholder="Enter invoice number" maxlength="50" />
          </NFormItem>

          <!-- Invoice Date -->
          <NFormItem label="Invoice Date">
            <NDatePicker
              v-model:value="formData.invoiceDate"
              type="date"
              style="width: 100%"
              placeholder="Select date"
              clearable
            />
          </NFormItem>

          <!-- Remark -->
          <NFormItem label="Remark">
            <NInput
              v-model:value="formData.remark"
              type="textarea"
              placeholder="Enter remark"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmit">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Floating Add Button (Mobile) -->
    <div class="floating-add-btn">
      <NButton circle type="primary" size="large" @click="handleAdd">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.invoice-tab {
  padding: 0;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.flex {
  display: flex;
}

.justify-between {
  justify-content: space-between;
}

.items-center {
  align-items: center;
}

.text-warning {
  color: var(--n-warning-color);
}

.text-error {
  color: var(--n-error-color);
}

:deep(.n-card-header) {
  padding-bottom: 8px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 20px;
}

.floating-add-btn {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 100;
  display: none;
}

@media (max-width: 768px) {
  .floating-add-btn {
    display: block;
  }
}
</style>
