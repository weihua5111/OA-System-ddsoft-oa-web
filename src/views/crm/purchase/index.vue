<script setup lang="ts">
/**
 * CRM客户采购管理页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NIcon,
  NInput,
  NProgress,
  NSelect,
  NSpace,
  NStep,
  NSteps,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, SelectOption } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { demoMode } from '../demo/mode';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

function isPurchaseExecutionStatus(status: string): boolean {
  return ['approved', 'purchasing', 'received', 'completed'].includes(status);
}

// ==================== 类型定义 ====================

type PurchaseStatus = 'draft' | 'submitted' | 'approved' | 'purchasing' | 'received' | 'completed' | 'cancelled';
type PurchasePaymentStatus = 'unpaid' | 'partial' | 'paid';
type InvoiceStatus = 'none' | 'requested' | 'issued';

interface PurchaseItem {
  productName: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  subtotal: number;
}

interface PaymentRecord {
  id: string;
  paymentTime: string;
  paymentAmount: number;
  paymentMethod: string;
  paymentNo: string;
  remark: string;
}

interface ApprovalRecord {
  approverName: string;
  approveTime: string;
  status: 'pending' | 'approved' | 'rejected';
  comment: string;
}

interface Purchase {
  id: string;
  purchaseNo: string;
  customerName: string;
  customerId: string;
  supplierName: string;
  supplierId: string;
  purchaseDate: string;
  expectedDate: string;
  totalAmount: number;
  paymentStatus: PurchasePaymentStatus;
  status: PurchaseStatus;
  approverName: string;
  createByName: string;
  createTime: string;
  items: PurchaseItem[];
  paymentAmount: number;
  paidAmount: number;
  invoiceStatus: InvoiceStatus;
  paymentRecords: PaymentRecord[];
  approvalRecords: ApprovalRecord[];
}

// ==================== 常量映射 ====================

const PurchaseStatusLabels: Record<PurchaseStatus, string> = {
  draft: '草稿',
  submitted: '已提交',
  approved: '已审批',
  purchasing: '采购中',
  received: '已到货',
  completed: '已完成',
  cancelled: '已取消'
};

const PurchaseStatusColors: Record<PurchaseStatus, string> = {
  draft: '#94a3b8',
  submitted: '#3b82f6',
  approved: '#8b5cf6',
  purchasing: '#f59e0b',
  received: '#06b6d4',
  completed: '#22c55e',
  cancelled: '#ef4444'
};

const PaymentStatusLabels: Record<PurchasePaymentStatus, string> = {
  unpaid: '未付款',
  partial: '部分付款',
  paid: '已付清'
};

const PaymentStatusColors: Record<PurchasePaymentStatus, string> = {
  unpaid: '#ef4444',
  partial: '#f59e0b',
  paid: '#22c55e'
};

const InvoiceStatusLabels: Record<InvoiceStatus, string> = {
  none: '未开票',
  requested: '已申请',
  issued: '已开票'
};

const InvoiceStatusColors: Record<InvoiceStatus, string> = {
  none: '#94a3b8',
  requested: '#f59e0b',
  issued: '#22c55e'
};

const PaymentStatusOptions: SelectOption[] = [
  { label: '全部', value: '' },
  { label: '未付款', value: 'unpaid' },
  { label: '部分付款', value: 'partial' },
  { label: '已付清', value: 'paid' }
];

const PurchaseStatusOptions: SelectOption[] = [
  { label: '全部', value: '' },
  { label: '草稿', value: 'draft' },
  { label: '已提交', value: 'submitted' },
  { label: '已审批', value: 'approved' },
  { label: '采购中', value: 'purchasing' },
  { label: '已到货', value: 'received' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

// ==================== Mock数据 ====================

function generateMockData(): Purchase[] {
  const statuses: PurchaseStatus[] = [
    'draft',
    'submitted',
    'approved',
    'purchasing',
    'received',
    'completed',
    'cancelled'
  ];
  const paymentStatuses: PurchasePaymentStatus[] = ['unpaid', 'partial', 'paid'];
  const invoiceStatuses: InvoiceStatus[] = ['none', 'requested', 'issued'];

  const customers = [
    { name: '北京华盛科技有限公司', id: 'cust_001' },
    { name: '上海鼎新信息技术有限公司', id: 'cust_002' },
    { name: '深圳前海创新科技集团', id: 'cust_003' },
    { name: '广州云智数据服务有限公司', id: 'cust_004' },
    { name: '杭州数字未来网络科技', id: 'cust_005' },
    { name: '成都天府智能科技有限公司', id: 'cust_006' },
    { name: '武汉光谷创新软件股份', id: 'cust_007' },
    { name: '南京紫金山软件集团', id: 'cust_008' }
  ];

  const suppliers = [
    { name: '深圳市华强电子有限公司', id: 'sup_001' },
    { name: '广州市天河区电子批发市场', id: 'sup_002' },
    { name: '上海市浦东新区供应商', id: 'sup_003' },
    { name: '北京市中关村科技园', id: 'sup_004' },
    { name: '杭州市阿里巴巴批发平台', id: 'sup_005' }
  ];

  const products = [
    { name: '联想ThinkPad X1笔记本', unit: '台' },
    { name: '戴尔显示器27寸4K', unit: '台' },
    { name: '罗技无线键鼠套装', unit: '套' },
    { name: '华为路由器AX3 Pro', unit: '台' },
    { name: 'TP-Link千兆交换机', unit: '台' },
    { name: 'Intel Core i7处理器', unit: '个' },
    { name: '三星16GB DDR5内存条', unit: '条' },
    { name: '西数1TB NVMe固态硬盘', unit: '块' },
    { name: '公牛插线板3米', unit: '个' },
    { name: '得力办公桌椅套装', unit: '套' }
  ];

  const approvers = ['王经理', '李总监', '张总', '财务部-赵审批'];
  const creators = ['张三', '李四', '王五', '赵六'];

  function randomDate(start: Date, end: Date): string {
    const date = new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
    return date.toISOString().split('T')[0];
  }

  function randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function generateItems(): PurchaseItem[] {
    const count = randomInt(2, 5);
    const items: PurchaseItem[] = [];
    for (let i = 0; i < count; i++) {
      const product = products[randomInt(0, products.length - 1)];
      const quantity = randomInt(1, 20);
      const unitPrice = randomInt(100, 5000);
      items.push({
        productName: product.name,
        quantity,
        unit: product.unit,
        unitPrice,
        subtotal: quantity * unitPrice
      });
    }
    return items;
  }

  function generatePaymentRecords(totalAmount: number, paymentStatus: PurchasePaymentStatus): PaymentRecord[] {
    const records: PaymentRecord[] = [];
    if (paymentStatus === 'unpaid') return records;

    const paidAmount = paymentStatus === 'paid' ? totalAmount : Math.floor(totalAmount * (randomInt(30, 70) / 100));
    const count = paymentStatus === 'partial' ? randomInt(1, 2) : randomInt(2, 3);
    let remaining = paidAmount;

    for (let i = 0; i < count; i++) {
      const amount = i === count - 1 ? remaining : randomInt(1000, Math.min(remaining, 10000));
      remaining -= amount;
      records.push({
        id: `pay_${Date.now()}_${i}`,
        paymentTime: randomDate(new Date('2026-01-01'), new Date()),
        paymentAmount: amount,
        paymentMethod: randomInt(0, 1) === 0 ? '银行转账' : '支付宝',
        paymentNo: `PAY${Date.now()}${randomInt(1000, 9999)}`,
        remark: ''
      });
    }
    return records;
  }

  function generateApprovalRecords(status: PurchaseStatus): ApprovalRecord[] {
    const records: ApprovalRecord[] = [];

    if (status === 'draft') return records;

    if (status !== 'cancelled') {
      records.push({
        approverName: approvers[0],
        approveTime: randomDate(new Date('2026-01-01'), new Date()),
        status: 'approved',
        comment: '同意采购申请'
      });
    }

    if (['approved', 'purchasing', 'received', 'completed'].includes(status)) {
      records.push({
        approverName: approvers[1],
        approveTime: randomDate(new Date('2026-02-01'), new Date()),
        status: 'approved',
        comment: '审批通过'
      });
    }

    if (status === 'cancelled') {
      records.push({
        approverName: approvers[randomInt(0, approvers.length - 1)],
        approveTime: randomDate(new Date('2026-01-01'), new Date()),
        status: 'rejected',
        comment: '取消采购：供应商无法按时交货'
      });
    }

    return records;
  }

  const data: Purchase[] = [];
  for (let i = 0; i < 20; i++) {
    const customer = customers[i % customers.length];
    const supplier = suppliers[i % suppliers.length];
    const status = statuses[i % statuses.length];
    const paymentStatus = paymentStatuses[i % paymentStatuses.length];
    const invoiceStatus = invoiceStatuses[i % invoiceStatuses.length];
    const items = generateItems();
    const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
    const paidAmount =
      paymentStatus === 'paid' ? totalAmount : paymentStatus === 'partial' ? Math.floor(totalAmount * 0.5) : 0;

    data.push({
      id: `purchase_${i + 1}`,
      purchaseNo: `PO20260${String(i + 1).padStart(4, '0')}`,
      customerName: customer.name,
      customerId: customer.id,
      supplierName: supplier.name,
      supplierId: supplier.id,
      purchaseDate: randomDate(new Date('2026-01-01'), new Date()),
      expectedDate: randomDate(new Date(), new Date('2026-06-30')),
      totalAmount,
      paymentStatus,
      status,
      approverName: approvers[i % approvers.length],
      createByName: creators[i % creators.length],
      createTime:
        `${randomDate(new Date('2026-01-01'), new Date())} ` +
        `${String(randomInt(8, 18)).padStart(2, '0')}:${String(randomInt(0, 59)).padStart(2, '0')}`,
      items,
      paymentAmount: totalAmount,
      paidAmount,
      invoiceStatus,
      paymentRecords: generatePaymentRecords(totalAmount, paymentStatus),
      approvalRecords: generateApprovalRecords(status)
    });
  }

  return data;
}

// 20261123-chenweihua：关闭演示后本页不再展示生成式静态数据（采购接口尚未接入后台）
const allPurchaseData = ref<Purchase[]>(demoMode.value ? generateMockData() : []);

// ==================== 状态定义 ====================

defineOptions({ name: 'CrmPurchase' });

const message = useMessage();
const dialog = useDialog();

// 抽屉宽度
const drawerWidth = computed(() => {
  return Math.round(window.innerWidth * 0.85);
});

const searchKeyword = ref('');
const filterPaymentStatus = ref('');
const filterPurchaseStatus = ref('');
const dateRange = ref<[number, number] | null>(null);

const loading = ref(false);
const dataList = ref<Purchase[]>([]);
const total = ref(0);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

const detailVisible = ref(false);
const currentPurchase = ref<Purchase | null>(null);

const formVisible = ref(false);
const formData = ref<Partial<Purchase>>({});
const isEdit = ref(false);

// ==================== 统计数据 ====================

const statistics = computed(() => {
  const data = allPurchaseData.value;
  return {
    totalCount: data.length,
    pendingApproval: data.filter(d => d.status === 'submitted').length,
    purchasing: data.filter(d => d.status === 'purchasing' || d.status === 'approved').length,
    completed: data.filter(d => d.status === 'completed').length,
    totalAmount: data.reduce((sum, d) => sum + d.totalAmount, 0)
  };
});

// ==================== 表格列定义 ====================

const columns: DataTableColumns<Purchase> = [
  {
    title: '采购单号',
    key: 'purchaseNo',
    width: 140,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'text-blue-600 font-medium' }, row.purchaseNo);
    }
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '供应商',
    key: 'supplierName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '采购日期',
    key: 'purchaseDate',
    width: 110,
    ellipsis: { tooltip: true }
  },
  {
    title: '预计到货',
    key: 'expectedDate',
    width: 110,
    ellipsis: { tooltip: true }
  },
  {
    title: '采购金额',
    key: 'totalAmount',
    width: 120,
    align: 'right',
    render(row) {
      return h(
        'span',
        { style: { color: '#f59e0b', fontWeight: 600 } },
        `¥${row.totalAmount.toLocaleString(getLocale())}`
      );
    }
  },
  {
    title: '付款状态',
    key: 'paymentStatus',
    width: 100,
    render(row) {
      const color = PaymentStatusColors[row.paymentStatus];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => PaymentStatusLabels[row.paymentStatus] }
      );
    }
  },
  {
    title: '采购状态',
    key: 'status',
    width: 100,
    render(row) {
      const color = PurchaseStatusColors[row.status];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => PurchaseStatusLabels[row.status] }
      );
    }
  },
  {
    title: '创建人',
    key: 'createByName',
    width: 80,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      const btns = [];

      btns.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => handleViewDetail(row)
          },
          { default: () => '查看详情' }
        )
      );

      if (row.status === 'draft') {
        btns.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              ghost: true,
              onClick: () => handleSubmit(row)
            },
            { default: () => '提交审批' }
          )
        );
      }

      if (row.status === 'draft' || row.status === 'submitted') {
        btns.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'error',
              ghost: true,
              onClick: () => handleCancel(row)
            },
            { default: () => '取消' }
          )
        );
      }

      return h(NSpace, { size: 'small' }, () => btns);
    }
  }
];

// ==================== 详情表格列 ====================

const detailItemColumns: DataTableColumns<PurchaseItem> = [
  { title: '产品名称', key: 'productName', width: 200, ellipsis: { tooltip: true } },
  { title: '数量', key: 'quantity', width: 80, align: 'center' },
  { title: '单位', key: 'unit', width: 60, align: 'center' },
  {
    title: '单价',
    key: 'unitPrice',
    width: 100,
    align: 'right',
    render: row => `¥${row.unitPrice.toLocaleString(getLocale())}`
  },
  {
    title: '小计',
    key: 'subtotal',
    width: 120,
    align: 'right',
    render: row => `¥${row.subtotal.toLocaleString(getLocale())}`
  }
];

const paymentRecordColumns: DataTableColumns<PaymentRecord> = [
  { title: '付款时间', key: 'paymentTime', width: 160 },
  {
    title: '付款金额',
    key: 'paymentAmount',
    width: 120,
    align: 'right',
    render: row => `¥${row.paymentAmount.toLocaleString(getLocale())}`
  },
  { title: '付款方式', key: 'paymentMethod', width: 100 },
  { title: '付款单号', key: 'paymentNo', width: 160, ellipsis: { tooltip: true } },
  { title: '备注', key: 'remark', width: 120, ellipsis: { tooltip: true } }
];

// ==================== 数据加载 ====================

async function loadData() {
  loading.value = true;
  try {
    let filtered = [...allPurchaseData.value];

    if (searchKeyword.value) {
      const keyword = searchKeyword.value.toLowerCase();
      filtered = filtered.filter(
        d =>
          d.purchaseNo.toLowerCase().includes(keyword) ||
          d.supplierName.toLowerCase().includes(keyword) ||
          d.customerName.toLowerCase().includes(keyword)
      );
    }

    if (filterPaymentStatus.value) {
      filtered = filtered.filter(d => d.paymentStatus === filterPaymentStatus.value);
    }

    if (filterPurchaseStatus.value) {
      filtered = filtered.filter(d => d.status === filterPurchaseStatus.value);
    }

    if (dateRange.value && dateRange.value[0] && dateRange.value[1]) {
      const startDate = new Date(dateRange.value[0]).toISOString().split('T')[0];
      const endDate = new Date(dateRange.value[1]).toISOString().split('T')[0];
      filtered = filtered.filter(d => d.purchaseDate >= startDate && d.purchaseDate <= endDate);
    }

    total.value = filtered.length;
    const startIndex = (pagination.value.page - 1) * pagination.value.pageSize;
    dataList.value = filtered.slice(startIndex, startIndex + pagination.value.pageSize);
  } catch {
    message.error('加载采购列表失败');
  } finally {
    loading.value = false;
  }
}

// ==================== 搜索和重置 ====================

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterPaymentStatus.value = '';
  filterPurchaseStatus.value = '';
  dateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

// ==================== 操作处理 ====================

function handleViewDetail(row: Purchase) {
  currentPurchase.value = row;
  detailVisible.value = true;
}

function closeDetail() {
  detailVisible.value = false;
  currentPurchase.value = null;
}

function handleSubmit(row: Purchase) {
  dialog.warning({
    title: '确认提交审批',
    content: `确定要提交采购单"${row.purchaseNo}"进行审批吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = allPurchaseData.value.findIndex(d => d.id === row.id);
      if (idx !== -1) {
        allPurchaseData.value[idx].status = 'submitted';
        message.success('提交审批成功');
        loadData();
      }
    }
  });
}

function handleCancel(row: Purchase) {
  dialog.warning({
    title: '确认取消',
    content: `确定要取消采购单"${row.purchaseNo}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: () => {
      const idx = allPurchaseData.value.findIndex(d => d.id === row.id);
      if (idx !== -1) {
        allPurchaseData.value[idx].status = 'cancelled';
        message.success('已取消采购单');
        loadData();
      }
    }
  });
}

function handleAdd() {
  formData.value = {
    customerId: '',
    customerName: '',
    supplierId: '',
    supplierName: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    expectedDate: '',
    items: [],
    remark: ''
  };
  isEdit.value = false;
  formVisible.value = true;
  message.info('新建采购功能开发中...');
}

function formatMoney(amount: number): string {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(2)}亿`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(2)}万`;
  return amount.toLocaleString(getLocale());
}

function getApprovalStepIndex(status: PurchaseStatus): number {
  const steps: PurchaseStatus[] = ['submitted', 'approved', 'purchasing', 'received', 'completed'];
  const idx = steps.indexOf(status);
  return idx === -1 ? 0 : idx;
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});

const formatPaymentRate = (paid: number, total: number) => {
  if (total === 0) return 0;
  return Math.round((paid / total) * 100);
};
</script>

<template>
  <div class="purchase-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          客户采购
          <span class="ml-2 text-sm text-gray-500 font-normal">管理客户采购订单，跟踪采购进度和付款状态</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-2 mb-6 gap-4 lg:grid-cols-5 sm:grid-cols-3">
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <p class="text-xs text-blue-600 font-medium">采购单总数</p>
          <p class="mt-1 text-xl text-gray-800 font-bold">{{ statistics.totalCount }}</p>
          <p class="mt-1 text-xs text-gray-400">个</p>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <p class="text-xs text-orange-600 font-medium">待审批</p>
          <p class="mt-1 text-xl text-gray-800 font-bold">{{ statistics.pendingApproval }}</p>
          <p class="mt-1 text-xs text-gray-400">个</p>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <p class="text-xs text-purple-600 font-medium">采购中</p>
          <p class="mt-1 text-xl text-gray-800 font-bold">{{ statistics.purchasing }}</p>
          <p class="mt-1 text-xs text-gray-400">个</p>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <p class="text-xs text-green-600 font-medium">已完成</p>
          <p class="mt-1 text-xl text-gray-800 font-bold">{{ statistics.completed }}</p>
          <p class="mt-1 text-xs text-gray-400">个</p>
        </div>
        <div class="rounded-xl bg-white p-4 shadow-sm transition hover:shadow-md">
          <p class="text-xs text-red-600 font-medium">采购总金额</p>
          <p class="mt-1 text-xl text-gray-800 font-bold">{{ formatMoney(statistics.totalAmount) }}</p>
          <p class="mt-1 text-xs text-gray-400">元</p>
        </div>
      </div>

      <!-- 主内容卡片 -->
      <div class="rounded-xl bg-white p-6 shadow-sm">
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索采购单号、供应商..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterPaymentStatus"
            :options="PaymentStatusOptions"
            placeholder="付款状态"
            clearable
            style="width: 120px"
          />
          <NSelect
            v-model:value="filterPurchaseStatus"
            :options="PurchaseStatusOptions"
            placeholder="采购状态"
            clearable
            style="width: 120px"
          />
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            style="width: 260px"
            placeholder="采购日期范围"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" @click="handleAdd">新建采购</NButton>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Purchase) => row.id"
          striped
          scroll-x="1500"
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

        <!-- 空状态 -->
        <NEmpty v-if="!loading && dataList.length === 0" description="暂无采购数据" class="py-8" />
      </div>
    </div>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent title="采购单详情" closable @close="closeDetail">
        <template v-if="currentPurchase">
          <!-- 基本信息 -->
          <div class="mb-6">
            <h3 class="mb-3 text-base text-gray-800 font-semibold">基本信息</h3>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <span class="text-sm text-gray-500">采购单号：</span>
                <span class="text-gray-800 font-medium">{{ currentPurchase.purchaseNo }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">客户名称：</span>
                <span class="text-gray-800">{{ currentPurchase.customerName }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">供应商：</span>
                <span class="text-gray-800">{{ currentPurchase.supplierName }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">采购日期：</span>
                <span class="text-gray-800">{{ currentPurchase.purchaseDate }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">预计到货：</span>
                <span class="text-gray-800">{{ currentPurchase.expectedDate }}</span>
              </div>
              <div>
                <span class="text-sm text-gray-500">创建人：</span>
                <span class="text-gray-800">{{ currentPurchase.createByName }}</span>
              </div>
            </div>
          </div>

          <!-- 状态标签 -->
          <div class="mb-6 flex gap-3">
            <NTag
              :color="{
                color: PurchaseStatusColors[currentPurchase.status] + '20',
                textColor: PurchaseStatusColors[currentPurchase.status],
                borderColor: 'transparent'
              }"
            >
              {{ PurchaseStatusLabels[currentPurchase.status] }}
            </NTag>
            <NTag
              :color="{
                color: PaymentStatusColors[currentPurchase.paymentStatus] + '20',
                textColor: PaymentStatusColors[currentPurchase.paymentStatus],
                borderColor: 'transparent'
              }"
            >
              {{ PaymentStatusLabels[currentPurchase.paymentStatus] }}
            </NTag>
            <NTag
              :color="{
                color: InvoiceStatusColors[currentPurchase.invoiceStatus] + '20',
                textColor: InvoiceStatusColors[currentPurchase.invoiceStatus],
                borderColor: 'transparent'
              }"
            >
              {{ InvoiceStatusLabels[currentPurchase.invoiceStatus] }}
            </NTag>
          </div>

          <!-- 金额信息 -->
          <div class="mb-6 rounded-lg bg-gray-50 p-4">
            <div class="grid grid-cols-3 gap-4 text-center">
              <div>
                <p class="text-xs text-gray-500">采购总额</p>
                <p class="text-lg text-orange-600 font-bold">¥{{ formatNumber(currentPurchase.totalAmount) }}</p>
              </div>
              <div>
                <p class="text-xs text-gray-500">已付款</p>
                <p class="text-lg text-green-600 font-bold">¥{{ formatNumber(currentPurchase.paidAmount) }}</p>
              </div>
              <div>
                <p class="text-xs text-gray-500">未付款</p>
                <p class="text-lg text-red-600 font-bold">
                  ¥{{ formatNumber(currentPurchase.paymentAmount - currentPurchase.paidAmount) }}
                </p>
              </div>
            </div>
            <div class="mt-3">
              <NProgress
                type="line"
                :percentage="Math.round((currentPurchase.paidAmount / currentPurchase.paymentAmount) * 100)"
                :height="8"
                :show-indicator="false"
                rail-color="#e5e7eb"
                fill-color="#22c55e"
              />
              <p class="mt-1 text-center text-xs text-gray-400">
                付款进度：{{ formatPaymentRate(currentPurchase.paidAmount, currentPurchase.paymentAmount) }}%
              </p>
            </div>
          </div>

          <!-- 审批流程 -->
          <div v-if="currentPurchase.approvalRecords.length > 0" class="mb-6">
            <h3 class="mb-3 text-base text-gray-800 font-semibold">审批流程</h3>
            <NSteps :current="getApprovalStepIndex(currentPurchase.status)" size="small">
              <NStep title="提交申请" :description="currentPurchase.createTime.split(' ')[0]" />
              <NStep title="主管审批" :description="currentPurchase.approvalRecords[0]?.approveTime || ''" />
              <NStep title="经理审批" :description="currentPurchase.approvalRecords[1]?.approveTime || ''" />
              <NStep v-if="isPurchaseExecutionStatus(currentPurchase.status)" title="采购执行" />
              <NStep v-if="currentPurchase.status === 'completed'" title="已完成" />
            </NSteps>
          </div>

          <NDivider />

          <!-- 采购明细 -->
          <div class="mb-6">
            <h3 class="mb-3 text-base text-gray-800 font-semibold">采购明细</h3>
            <NDataTable
              :columns="detailItemColumns"
              :data="currentPurchase.items"
              :bordered="true"
              size="small"
              :pagination="false"
            />
          </div>

          <!-- 付款记录 -->
          <div v-if="currentPurchase.paymentRecords.length > 0" class="mb-6">
            <h3 class="mb-3 text-base text-gray-800 font-semibold">付款记录</h3>
            <NDataTable
              :columns="paymentRecordColumns"
              :data="currentPurchase.paymentRecords"
              :bordered="true"
              size="small"
              :pagination="false"
            />
          </div>
        </template>

        <template #footer>
          <div class="flex justify-end gap-3">
            <NButton @click="closeDetail">关闭</NButton>
            <NButton v-if="currentPurchase?.status === 'draft'" type="success" @click="handleSubmit(currentPurchase!)">
              提交审批
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.purchase-container {
  height: 100%;
  overflow: auto;
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}

:deep(.n-drawer-body) {
  padding: 0;
}
</style>
