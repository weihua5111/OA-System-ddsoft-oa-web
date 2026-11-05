<script setup lang="ts">
/**
 * 合同发票管理Tab组件
 *
 * 支持发票列表、开具发票、收到发票、发票认证、红冲管理、发票统计、关联核销
 */
import { computed, h, ref, watch } from 'vue';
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
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AddOutline, AlertCircleOutline, CreateOutline, ReceiptOutline, TimeOutline } from '@vicons/ionicons5';
import { useI18n } from 'vue-i18n';
import { getLocale } from '@/utils/format';
// 20261104-chenweihua 改为真实接口：本组件此前在本文件内自写了 fetchInvoiceList / saveInvoice /
// deleteInvoice 三个同名 mock 函数（setTimeout 假延迟 + 写死四行数据 + inv_/temp_ 自造主键），
// 后端 /system/contract/invoice 一族已实现，路径与 api.ts 完全一致，这里直接复用 api.ts，
// 判据沿用合同各页面统一的 res.code === '0'（api.ts 的 request 已把响应封回 { code, message, data }）。
import { deleteInvoice, fetchInvoiceList, saveInvoice } from '../../api';
import type { InvoiceCertifyStatus, InvoiceItem, InvoiceType } from '../../types';

// ============ 类型定义 ============

/** 发票方向：与后端 sys_contract_invoice.type 的取值一致（issue-开票 receive-收票） */
type InvoiceCategory = 'issue' | 'receive';

// 20261104-chenweihua 行数据与发票种类一律用 types.ts 的真实契约类型（InvoiceItem / InvoiceType /
// InvoiceCertifyStatus）。本文件原先自写了一份同名 InvoiceItem，缺 contractId / createBy / createTime
// 三列，提交时补 contractId 就成了多余属性，故不再重复声明。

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

/**
 * 提交给后端的发票行
 *
 * 20261104-chenweihua 为什么不直接用 InvoiceItem：
 * 1) id —— 新增时前端没有主键（后端雪花ID由 @TableId(ASSIGN_ID) 生成），必须让该键缺席，
 *    绝不能自造 `temp_xxx` 之类的假 id（后端拿它 parse Long 会直接 400）。
 * 2) 三个日期 —— 后端 SysContractInvoice 是 LocalDate，JacksonConfig 注册了严格格式
 *    yyyy-MM-dd；空值必须传 null（字段整体覆盖式更新，set(null) 就是清空），
 *    传 '' 会因解析失败报 400，故这里比 InvoiceItem 放宽为 string | null。
 */
type InvoicePayload = Omit<InvoiceItem, 'id' | 'invoiceDate' | 'certifyDate' | 'redFlushDate'> & {
  id?: string;
  invoiceDate: string | null;
  certifyDate: string | null;
  redFlushDate: string | null;
};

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

/**
 * 正在编辑的那一行原始数据（新增为 null）
 *
 * 20261104-chenweihua 为什么必须留底：后端 POST /system/contract/invoice 带 id 时是
 * 「整行覆盖」——updateInvoice 对每个列都显式 .set(...)，表单里没有的列（认证状态/认证日期/
 * 是否红冲/红冲日期/状态）一旦不传就会被写成 null，已认证的发票编辑一次就退回未认证。
 * 表单不回显这些字段，所以提交时从原始行原样带回。
 */
const editingInvoice = ref<InvoiceItem | null>(null);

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

// ============ 日期格式转换 ============

/**
 * NDatePicker 的毫秒时间戳 -> 后端 LocalDate 要求的 'yyyy-MM-dd'
 *
 * 20261104-chenweihua 不能用 toISOString()：它给的是 UTC 的 'yyyy-MM-ddTHH:mm:ss.sssZ'，
 * 后端 LocalDate 反序列化按严格 yyyy-MM-dd 解析（JacksonConfig.DATE_FORMAT），
 * 提交直接 400；东八区零点用 toISOString 还会退成前一天。这里取本地日历字段。
 */
function tsToDateStr(ts: number | null): string | null {
  if (ts === null || ts === undefined) return null;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * 服务端的 'yyyy-MM-dd' -> NDatePicker 需要的毫秒时间戳
 *
 * 20261104-chenweihua 先把 '-' 换成 '/'：'2026-04-15' 这种纯日期串在各引擎的时区口径不一致
 * （有的按 UTC、有的按本地），'2026/04/15' 一律按本地解析，回填后不会差一天；解析失败给 null，
 * 宁可让日期为空，也不把 NaN 塞进日期选择器。
 */
function dateStrToTs(s: string | null | undefined): number | null {
  if (!s) return null;
  const ts = new Date(s.replace(/-/g, '/')).getTime();
  return Number.isNaN(ts) ? null : ts;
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
      const statusMap: Record<
        InvoiceCertifyStatus,
        { label: string; type: 'default' | 'success' | 'warning' | 'error' }
      > = {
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

/**
 * 加载发票列表（真实接口 GET /system/contract/invoice/{contractId}）
 *
 * 20261104-chenweihua 三条硬约定：
 * 1. contractId 为空（路由还没拿到 id / 无权限的合同）直接空列表返回，不发请求——
 *    后端路径正则是 /invoice/{contractId:\d+}，空串匹配不上，只会拿到 404 再弹一句看不懂的话。
 * 2. 成功判据是 res.code === '0'；api.ts 的 request 不抛异常，失败也返回信封，
 *    所以这里不需要 catch 编造英文文案，直接弹后端 message（如「合同不存在或已删除」）。
 * 3. 税率/金额/税额已由 api.ts 的 toInvoice 还原成 number（后端全局数字转字符串），
 *    统计卡 reduce 求和与 toLocaleString 才能正常工作。
 */
async function loadInvoiceList() {
  if (!props.contractId) {
    invoiceList.value = [];
    pagination.value.itemCount = 0;
    return;
  }
  loading.value = true;
  try {
    const res = await fetchInvoiceList(props.contractId);
    if (res.code === '0') {
      const data = res.data ?? [];
      invoiceList.value = data;
      pagination.value.itemCount = data.length;
      pagination.value.page = 1;
    } else {
      invoiceList.value = [];
      pagination.value.itemCount = 0;
      message.error(res.message);
    }
  } finally {
    loading.value = false;
  }
}

/** 打开新增抽屉 */
function handleAdd() {
  isEdit.value = false;
  // 20261104-chenweihua 新增没有主键，也不存在「上一行原始数据」，留底必须清空，
  // 否则会把上一次编辑行的认证状态/红冲标记写进新发票。
  editingInvoice.value = null;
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

/**
 * 暴露给父层（详情页顶部「快捷操作」下拉，需求4）
 * <script setup> 默认全封闭，父层拿不到任何内部方法，必须显式 defineExpose。
 */
defineExpose({ handleAdd });

/** 打开编辑抽屉 */
function handleEdit(row: InvoiceItem) {
  isEdit.value = true;
  editingInvoice.value = row;
  drawerTitle.value = 'Edit Invoice';
  formData.value = {
    // 20261104-chenweihua id 是后端雪花ID，全程按字符串传递，不做 Number()（会丢精度）
    id: row.id,
    type: row.type,
    invoiceType: row.invoiceType,
    title: row.title,
    taxRate: row.taxRate,
    amount: row.amount,
    invoiceNo: row.invoiceNo,
    invoiceDate: dateStrToTs(row.invoiceDate),
    remark: row.remark || ''
  };
  drawerVisible.value = true;
}

/** 删除发票（真实接口 DELETE /system/contract/invoice/{id}） */
async function handleDelete(row: InvoiceItem) {
  const res = await deleteInvoice(row.id);
  if (res.code !== '0') {
    message.error(res.message);
    return;
  }
  message.success('Invoice deleted successfully');
  // 20261104-chenweihua 删完重新拉列表，不在本地 splice：后端是逻辑删除（@TableLogic del_flag），
  // 本地删一条会让「已删除」与表格行数短暂不一致，统计卡也会跟着算歪。
  await loadInvoiceList();
  emit('refresh');
}

/** 提交表单（真实接口 POST /system/contract/invoice：无 id 新增，有 id 整行覆盖） */
async function handleSubmit() {
  // 20261104-chenweihua contractId 必填：后端 requireContract 先判空再查合同是否存在，
  // 缺失直接抛「缺少合同ID」，这里提前拦下，省一次无意义的往返。
  if (!props.contractId) {
    message.error('缺少合同ID');
    return;
  }

  const origin = editingInvoice.value;
  const payload: InvoicePayload = {
    // 新增不传 id（后端雪花生成）；编辑必须带上原 id，否则后端按新增插一条重复行
    id: formData.value.id,
    contractId: props.contractId,
    type: formData.value.type,
    invoiceType: formData.value.invoiceType,
    title: formData.value.title,
    taxRate: formData.value.taxRate,
    amount: formData.value.amount,
    // 20261104-chenweihua 税额后端不计算，由前端按「价税合计拆税」公式落库，与表单展示同源
    taxAmount: calculatedTaxAmount.value,
    invoiceNo: formData.value.invoiceNo,
    invoiceDate: tsToDateStr(formData.value.invoiceDate),
    remark: formData.value.remark,
    // 表单里没有以下四列，编辑时原样带回（整行覆盖），新增时给后端认可的默认值
    certifyStatus: origin?.certifyStatus ?? 'pending',
    certifyDate: origin?.certifyDate || null,
    redFlushed: origin?.redFlushed ?? false,
    redFlushDate: origin?.redFlushDate || null,
    status: origin?.status ?? 'pending'
  };

  // types.ts 把三个日期声明为 string（后端实际可空），提交用 null 更贴合契约，故在此收敛
  const res = await saveInvoice(payload as InvoiceItem);
  if (res.code !== '0') {
    message.error(res.message);
    return;
  }
  message.success(isEdit.value ? 'Invoice updated successfully' : 'Invoice added successfully');
  drawerVisible.value = false;
  // 20261104-chenweihua 新增的主键只有后端知道，成功必须重新拉列表，不能本地 push 自造对象
  await loadInvoiceList();
  emit('refresh');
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

// 20261104-chenweihua immediate 覆盖「组件挂载即按 contractId 拉一次」，
// 同时合同详情路由参数变化（在同一组件里切合同）会自动重新拉取；
// contractId 为空时 loadInvoiceList 内部已直接返回空列表，不会发请求。
watch(() => props.contractId, loadInvoiceList, { immediate: true });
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
          <!--
 20261105-chenweihua 触发元素必须放进 #trigger 具名插槽：原先和浮层内容一起平铺在默认插槽里，
               NPopover 取不到 trigger，每次渲染抛 [naive/getFirstSlotVNode]: slot[trigger] is empty，
               并连带抛 [vueuc/follower]: slot[default] should have exactly one child（联调实测各 12 条）。 
-->
          <template #trigger>
            <NButton size="small">Filter</NButton>
          </template>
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
