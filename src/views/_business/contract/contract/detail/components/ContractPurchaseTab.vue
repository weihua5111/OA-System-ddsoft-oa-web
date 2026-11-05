<script setup lang="ts">
/**
 * Contract Purchase Tab Component
 *
 * Features:
 * 1. Purchase Application - content, supplier, amount, expected date
 * 2. Purchase Approval - approval workflow configuration
 * 3. Purchase Order - order generation, status tracking
 * 4. Delivery Acceptance - delivery quantity, quality inspection
 * 5. Purchase Storage - storage registration
 * 6. Purchase Statistics - amount, progress
 * 7. Supplier Management - related supplier info
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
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
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
  NStep,
  NSteps,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  BusinessOutline,
  CartOutline,
  CheckmarkCircleOutline,
  CubeOutline,
  DocumentTextOutline,
  SendOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  contractAmount: 0,
  canInitiate: false
});

const emit = defineEmits<{
  (e: 'apply', data: PurchaseFormData): void;
  (e: 'view', item: PurchaseApply): void;
  (e: 'submitApproval', item: PurchaseApply): void;
  (e: 'createOrder', item: PurchaseApply): void;
  (e: 'confirmDelivery', item: PurchaseOrder): void;
  (e: 'accept', item: DeliveryAcceptance): void;
  (e: 'storage', item: PurchaseStorage): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// ==================== Type Definitions ====================

/** Purchase status */
type PurchaseStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'ordered' | 'delivered' | 'warehoused';

/** Quality check status */
type QualityCheckStatus = 'pending' | 'passed' | 'rejected';

/** Purchase application item */
interface PurchaseApply {
  id: string;
  applyNo: string;
  content: string;
  supplier: string;
  supplierId?: string;
  quantity: number;
  unit: string;
  amount: number;
  expectDate: string;
  status: PurchaseStatus;
  applicant: string;
  applicantName?: string;
  applyTime?: string;
  approveTime?: string;
  remark?: string;
}

/** Purchase order item */
interface PurchaseOrder {
  id: string;
  orderNo: string;
  applyId: string;
  applyNo?: string;
  supplier: string;
  supplierId?: string;
  content: string;
  quantity: number;
  unit: string;
  amount: number;
  status: PurchaseStatus;
  orderDate: string;
  expectedDeliveryDate: string;
  actualDeliveryDate?: string;
  qualityCheck: QualityCheckStatus;
  remark?: string;
}

/** Delivery acceptance item */
interface DeliveryAcceptance {
  id: string;
  acceptanceNo: string;
  orderId: string;
  orderNo?: string;
  supplier: string;
  content: string;
  expectedQuantity: number;
  actualQuantity?: number;
  acceptedQuantity?: number;
  rejectedQuantity?: number;
  qualityCheck: QualityCheckStatus;
  acceptanceDate?: string;
  inspector?: string;
  remark?: string;
}

/** Purchase storage item */
interface PurchaseStorage {
  id: string;
  storageNo: string;
  orderId: string;
  orderNo?: string;
  acceptanceId?: string;
  acceptanceNo?: string;
  content: string;
  warehouse?: string;
  storageQuantity: number;
  unit: string;
  storageDate?: string;
  storageBy?: string;
  remark?: string;
}

/** Supplier item */
interface Supplier {
  id: string;
  name: string;
  code?: string;
  contact?: string;
  phone?: string;
  address?: string;
  status: 'active' | 'inactive';
}

/** Purchase form data */
interface PurchaseFormData {
  content: string;
  supplierId: string | null;
  supplierName: string;
  quantity: number;
  unit: string;
  amount: number;
  expectDate: number | null;
  remark: string;
}

/** Order form data */
interface OrderFormData {
  expectedDeliveryDate: number | null;
  remark: string;
}

/** Acceptance form data */
interface AcceptanceFormData {
  actualQuantity: number;
  acceptedQuantity: number;
  rejectedQuantity: number;
  qualityCheck: QualityCheckStatus;
  remark: string;
}

/** Storage form data */
interface StorageFormData {
  warehouse: string;
  storageQuantity: number;
  remark: string;
}

// ==================== Constant Definitions ====================

/** Purchase status mapping */
const PURCHASE_STATUS_MAP: Record<
  PurchaseStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  draft: { label: 'Draft', type: 'default' },
  pending: { label: 'Pending Approval', type: 'warning' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' },
  ordered: { label: 'Ordered', type: 'info' },
  delivered: { label: 'Delivered', type: 'info' },
  warehoused: { label: 'Warehoused', type: 'success' }
};

/** Quality check status mapping */
const QUALITY_STATUS_MAP: Record<
  QualityCheckStatus,
  { label: string; type: 'default' | 'warning' | 'success' | 'error' }
> = {
  pending: { label: 'Pending', type: 'warning' },
  passed: { label: 'Passed', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

/** Unit options */
const UNIT_OPTIONS: SelectOption[] = [
  { label: 'Pcs', value: 'pcs' },
  { label: 'Kg', value: 'kg' },
  { label: 'Box', value: 'box' },
  { label: 'Set', value: 'set' },
  { label: 'Ton', value: 'ton' }
];

// ==================== Props & Emits ====================

interface Props {
  /** Contract ID */
  contractId?: string;
  /** Contract amount for reference */
  contractAmount?: number;
  /** Whether can initiate purchase */
  canInitiate?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();

/** Tab value */
const activeTab = ref<string>('apply');

/** Statistics */
const statistics = reactive({
  draftCount: 0,
  pendingCount: 0,
  approvedCount: 0,
  orderedCount: 0,
  deliveredCount: 0,
  warehousedCount: 0,
  totalAmount: 0,
  pendingAmount: 0
});

/** Purchase application list */
const applyList = ref<PurchaseApply[]>([]);

/** Purchase order list */
const orderList = ref<PurchaseOrder[]>([]);

/** Delivery acceptance list */
const acceptanceList = ref<DeliveryAcceptance[]>([]);

/** Purchase storage list */
const storageList = ref<PurchaseStorage[]>([]);

/** Supplier list */
const supplierList = ref<Supplier[]>([]);

/** Drawer states */
const applyDrawerVisible = ref(false);
const orderDrawerVisible = ref(false);
const acceptanceDrawerVisible = ref(false);
const storageDrawerVisible = ref(false);
const supplierDrawerVisible = ref(false);

/** Drawer titles */
const drawerTitle = ref('New Purchase Application');

/** Current editing items */
const currentApply = ref<PurchaseApply | null>(null);
const currentOrder = ref<PurchaseOrder | null>(null);
const currentAcceptance = ref<DeliveryAcceptance | null>(null);
const currentStorage = ref<PurchaseStorage | null>(null);

/** Form references */
const applyFormRef = ref();
const orderFormRef = ref();
const acceptanceFormRef = ref();
const storageFormRef = ref();

/** Purchase application form */
const applyForm = reactive<PurchaseFormData>({
  content: '',
  supplierId: null,
  supplierName: '',
  quantity: 0,
  unit: 'pcs',
  amount: 0,
  expectDate: null,
  remark: ''
});

/** Order form */
const orderForm = reactive<OrderFormData>({
  expectedDeliveryDate: null,
  remark: ''
});

/** Acceptance form */
const acceptanceForm = reactive<AcceptanceFormData>({
  actualQuantity: 0,
  acceptedQuantity: 0,
  rejectedQuantity: 0,
  qualityCheck: 'pending',
  remark: ''
});

/** Storage form */
const storageForm = reactive<StorageFormData>({
  warehouse: '',
  storageQuantity: 0,
  remark: ''
});

/** Form validation rules */
const applyFormRules: Record<string, FormItemRule[]> = {
  content: [{ required: true, message: 'Please enter purchase content', trigger: 'blur' }],
  supplierId: [{ required: true, message: 'Please select supplier', trigger: 'change' }],
  quantity: [{ required: true, type: 'number', message: 'Please enter quantity', trigger: 'blur' }],
  expectDate: [{ required: true, type: 'number', message: 'Please select expected date', trigger: 'change' }]
};

/** Supplier options */
const supplierOptions = computed<SelectOption[]>(() => {
  return supplierList.value
    .filter(s => s.status === 'active')
    .map(s => ({
      label: s.name,
      value: s.id
    }));
});

// ==================== Computed ====================

/** Status filter options */
const statusFilterOptions = computed<SelectOption[]>(() => {
  return Object.entries(PURCHASE_STATUS_MAP).map(([value, info]) => ({
    label: info.label,
    value
  }));
});

// ==================== Table Column Definitions ====================

/** Application table columns */
const applyColumns = computed<DataTableColumns<PurchaseApply>>(() => [
  {
    title: 'Apply No.',
    key: 'applyNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Content',
    key: 'content',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Supplier',
    key: 'supplier',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Quantity',
    key: 'quantity',
    width: 100,
    align: 'right',
    render(row) {
      return `${row.quantity} ${row.unit}`;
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
    title: 'Expected Date',
    key: 'expectDate',
    width: 120,
    render(row) {
      return row.expectDate ? row.expectDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 120,
    align: 'center',
    render(row) {
      const statusInfo = PURCHASE_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Applicant',
    key: 'applicantName',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return row.applicantName || row.applicant || '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewApply(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (row.status === 'draft') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              text: true,
              onClick: () => handleSubmitApproval(row)
            },
            {
              default: () => 'Submit',
              icon: () => h(NIcon, { component: SendOutline, size: 14 })
            }
          )
        );
      }

      if (row.status === 'approved') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleCreateOrder(row)
            },
            {
              default: () => 'Order'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** Order table columns */
const orderColumns = computed<DataTableColumns<PurchaseOrder>>(() => [
  {
    title: 'Order No.',
    key: 'orderNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Apply No.',
    key: 'applyNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Supplier',
    key: 'supplier',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Content',
    key: 'content',
    width: 180,
    ellipsis: { tooltip: true }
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
    title: 'Expected Delivery',
    key: 'expectedDeliveryDate',
    width: 120,
    render(row) {
      return row.expectedDeliveryDate ? row.expectedDeliveryDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Quality Check',
    key: 'qualityCheck',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = QUALITY_STATUS_MAP[row.qualityCheck];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 120,
    align: 'center',
    render(row) {
      const statusInfo = PURCHASE_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewOrder(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (row.status === 'ordered') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleConfirmDelivery(row)
            },
            {
              default: () => 'Deliver'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** Acceptance table columns */
const acceptanceColumns = computed<DataTableColumns<DeliveryAcceptance>>(() => [
  {
    title: 'Acceptance No.',
    key: 'acceptanceNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Order No.',
    key: 'orderNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Supplier',
    key: 'supplier',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Content',
    key: 'content',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Expected Qty',
    key: 'expectedQuantity',
    width: 100,
    align: 'right'
  },
  {
    title: 'Actual Qty',
    key: 'actualQuantity',
    width: 100,
    align: 'right',
    render(row) {
      return row.actualQuantity ?? '-';
    }
  },
  {
    title: 'Accepted Qty',
    key: 'acceptedQuantity',
    width: 100,
    align: 'right',
    render(row) {
      return row.acceptedQuantity ?? '-';
    }
  },
  {
    title: 'Rejected Qty',
    key: 'rejectedQuantity',
    width: 100,
    align: 'right',
    render(row) {
      return row.rejectedQuantity ?? '-';
    }
  },
  {
    title: 'Quality',
    key: 'qualityCheck',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = QUALITY_STATUS_MAP[row.qualityCheck];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewAcceptance(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (row.qualityCheck === 'passed' && row.status !== 'warehoused') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleStorage(row)
            },
            {
              default: () => 'Storage'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** Storage table columns */
const storageColumns = computed<DataTableColumns<PurchaseStorage>>(() => [
  {
    title: 'Storage No.',
    key: 'storageNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Order No.',
    key: 'orderNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Acceptance No.',
    key: 'acceptanceNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Content',
    key: 'content',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Warehouse',
    key: 'warehouse',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Quantity',
    key: 'storageQuantity',
    width: 100,
    align: 'right',
    render(row) {
      return `${row.storageQuantity} ${row.unit}`;
    }
  },
  {
    title: 'Storage Date',
    key: 'storageDate',
    width: 120,
    render(row) {
      return row.storageDate ? row.storageDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Stored By',
    key: 'storageBy',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          text: true,
          onClick: () => handleViewStorage(row)
        },
        {
          default: () => 'View'
        }
      );
    }
  }
]);

/** Supplier table columns */
const supplierColumns = computed<DataTableColumns<Supplier>>(() => [
  {
    title: 'Supplier Code',
    key: 'code',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Supplier Name',
    key: 'name',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Contact',
    key: 'contact',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Phone',
    key: 'phone',
    width: 130,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Address',
    key: 'address',
    width: 200,
    ellipsis: { tooltip: true }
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
          type: row.status === 'active' ? 'success' : 'default',
          size: 'small',
          round: true
        },
        { default: () => (row.status === 'active' ? 'Active' : 'Inactive') }
      );
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 120,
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
                onClick: () => handleViewSupplier(row)
              },
              { default: () => 'View' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'info',
                text: true,
                onClick: () => handleSelectSupplier(row)
              },
              { default: () => 'Select' }
            )
          ]
        }
      );
    }
  }
]);

// ==================== Methods ====================

/** Open new purchase application drawer */
function openApplyDrawer() {
  resetApplyForm();
  drawerTitle.value = 'New Purchase Application';
  applyDrawerVisible.value = true;
}

/** Reset application form */
function resetApplyForm() {
  applyForm.content = '';
  applyForm.supplierId = null;
  applyForm.supplierName = '';
  applyForm.quantity = 0;
  applyForm.unit = 'pcs';
  applyForm.amount = 0;
  applyForm.expectDate = null;
  applyForm.remark = '';
}

/** Handle supplier selection change */
function handleSupplierChange(value: string) {
  const supplier = supplierList.value.find(s => s.id === value);
  if (supplier) {
    applyForm.supplierName = supplier.name;
  }
}

/** Submit purchase application */
function handleApplySubmit() {
  applyFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please fill in all required fields');
      return;
    }

    emit('apply', { ...applyForm });
    applyDrawerVisible.value = false;
    message.success('Purchase application submitted successfully');
    resetApplyForm();
  });
}

/** View application details */
function handleViewApply(item: PurchaseApply) {
  currentApply.value = item;
  emit('view', item);
}

/** Submit for approval */
function handleSubmitApproval(item: PurchaseApply) {
  emit('submitApproval', item);
}

/** Create purchase order */
function handleCreateOrder(item: PurchaseApply) {
  currentApply.value = item;
  orderForm.expectedDeliveryDate = null;
  orderForm.remark = '';
  orderDrawerVisible.value = true;
}

/** View order details */
function handleViewOrder(item: PurchaseOrder) {
  currentOrder.value = item;
  orderDrawerVisible.value = true;
}

/** Confirm delivery */
function handleConfirmDelivery(item: PurchaseOrder) {
  emit('confirmDelivery', item);
}

/** View acceptance details */
function handleViewAcceptance(item: DeliveryAcceptance) {
  currentAcceptance.value = item;
  acceptanceDrawerVisible.value = true;
}

/** Open storage drawer */
function handleStorage(item: DeliveryAcceptance) {
  currentAcceptance.value = item;
  storageForm.warehouse = '';
  storageForm.storageQuantity = item.acceptedQuantity || 0;
  storageForm.remark = '';
  storageDrawerVisible.value = true;
}

/** View storage details */
function handleViewStorage(item: PurchaseStorage) {
  currentStorage.value = item;
  storageDrawerVisible.value = true;
}

/** View supplier details */
function handleViewSupplier(item: Supplier) {
  supplierDrawerVisible.value = true;
}

/** Select supplier for application */
function handleSelectSupplier(item: Supplier) {
  applyForm.supplierId = item.id;
  applyForm.supplierName = item.name;
  supplierDrawerVisible.value = false;
  message.success(`Selected supplier: ${item.name}`);
}

/** Open supplier management */
function openSupplierDrawer() {
  supplierDrawerVisible.value = true;
}

/** Close drawer */
function handleCloseDrawer() {
  applyDrawerVisible.value = false;
  orderDrawerVisible.value = false;
  acceptanceDrawerVisible.value = false;
  storageDrawerVisible.value = false;
  resetApplyForm();
}

/** Close storage drawer */
function handleCloseStorageDrawer() {
  storageDrawerVisible.value = false;
  resetStorageForm();
}

/** Reset storage form */
function resetStorageForm() {
  storageForm.warehouse = '';
  storageForm.storageQuantity = 0;
  storageForm.remark = '';
}

/** Submit storage */
function handleStorageSubmit() {
  if (currentAcceptance.value) {
    const storageData: PurchaseStorage = {
      id: '',
      storageNo: '',
      orderId: currentAcceptance.value.orderId,
      orderNo: currentAcceptance.value.orderNo,
      acceptanceId: currentAcceptance.value.id,
      acceptanceNo: currentAcceptance.value.acceptanceNo,
      content: currentAcceptance.value.content,
      warehouse: storageForm.warehouse,
      storageQuantity: storageForm.storageQuantity,
      unit: currentAcceptance.value.content.split(' ')[1] || 'pcs'
    };
    emit('storage', storageData);
    storageDrawerVisible.value = false;
    message.success('Storage registration completed');
    resetStorageForm();
  }
}
</script>

<template>
  <div class="contract-purchase-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--draft">
          <NStatistic label="Draft" :value="statistics.draftCount">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--pending">
          <NStatistic label="Pending Approval" :value="statistics.pendingCount">
            <template #prefix>
              <NIcon :component="SendOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--ordered">
          <NStatistic label="Ordered" :value="statistics.orderedCount">
            <template #prefix>
              <NIcon :component="CartOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--warehoused">
          <NStatistic label="Warehoused" :value="statistics.warehousedCount">
            <template #prefix>
              <NIcon :component="CubeOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Action Bar -->
    <div class="action-bar">
      <div class="action-bar__left">
        <NAlert type="info" :show-icon="false" :bordered="false">
          Total {{ applyList.length }} applications | Orders: {{ orderList.length }} | Storage: {{ storageList.length }}
        </NAlert>
      </div>
      <div class="action-bar__right">
        <NSpace>
          <NButton size="small" @click="openSupplierDrawer">
            <template #icon>
              <NIcon :component="BusinessOutline" aria-hidden="true" />
            </template>
            Suppliers
          </NButton>
          <NButton v-if="canInitiate" type="primary" @click="openApplyDrawer">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            New Purchase
          </NButton>
        </NSpace>
      </div>
    </div>

    <!-- Tabs -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Purchase Application Tab -->
        <NTabPane name="apply" tab="Purchase Application">
          <NDataTable
            :columns="applyColumns"
            :data="applyList"
            :pagination="false"
            :row-key="(row: PurchaseApply) => row.id"
            size="small"
            striped
            :scroll-x="1200"
          />

          <NEmpty v-if="applyList.length === 0" description="No purchase applications" class="empty-state">
            <template #icon>
              <NIcon :component="CartOutline" :size="48" aria-hidden="true" />
            </template>
            <template #extra>
              <NButton v-if="canInitiate" type="primary" size="small" @click="openApplyDrawer">
                Create First Application
              </NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Purchase Order Tab -->
        <NTabPane name="order" tab="Purchase Order">
          <NDataTable
            :columns="orderColumns"
            :data="orderList"
            :pagination="false"
            :row-key="(row: PurchaseOrder) => row.id"
            size="small"
            striped
            :scroll-x="1400"
          />

          <NEmpty v-if="orderList.length === 0" description="No purchase orders" class="empty-state">
            <template #icon>
              <NIcon :component="DocumentTextOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Delivery Acceptance Tab -->
        <NTabPane name="acceptance" tab="Delivery Acceptance">
          <NDataTable
            :columns="acceptanceColumns"
            :data="acceptanceList"
            :pagination="false"
            :row-key="(row: DeliveryAcceptance) => row.id"
            size="small"
            striped
            :scroll-x="1500"
          />

          <NEmpty v-if="acceptanceList.length === 0" description="No acceptance records" class="empty-state">
            <template #icon>
              <NIcon :component="CheckmarkCircleOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Purchase Storage Tab -->
        <NTabPane name="storage" tab="Purchase Storage">
          <NDataTable
            :columns="storageColumns"
            :data="storageList"
            :pagination="false"
            :row-key="(row: PurchaseStorage) => row.id"
            size="small"
            striped
            :scroll-x="1300"
          />

          <NEmpty v-if="storageList.length === 0" description="No storage records" class="empty-state">
            <template #icon>
              <NIcon :component="CubeOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Purchase Application Drawer -->
    <NDrawer v-model:show="applyDrawerVisible" :width="560" @close="handleCloseDrawer">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <div class="drawer-header">
            <span>{{ drawerTitle }}</span>
          </div>
        </template>

        <NForm
          ref="applyFormRef"
          :model="applyForm"
          :rules="applyFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="Purchase Content" path="content">
            <NInput
              v-model:value="applyForm.content"
              type="textarea"
              placeholder="Please describe the purchase content"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="Supplier" path="supplierId">
            <NSelect
              v-model:value="applyForm.supplierId"
              :options="supplierOptions"
              placeholder="Please select supplier"
              filterable
              @update:value="handleSupplierChange"
            />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="Quantity" path="quantity">
                <NInputNumber
                  v-model:value="applyForm.quantity"
                  :min="1"
                  :precision="0"
                  placeholder="Enter quantity"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Unit" path="unit">
                <NSelect v-model:value="applyForm.unit" :options="UNIT_OPTIONS" placeholder="Select unit" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="Amount (CNY)" path="amount">
            <NInputNumber
              v-model:value="applyForm.amount"
              :min="0"
              :precision="2"
              placeholder="Enter amount"
              style="width: 100%"
            >
              <template #prefix>¥</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="Expected Delivery Date" path="expectDate">
            <NDatePicker
              v-model:value="applyForm.expectDate"
              type="date"
              placeholder="Select expected date"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Remarks">
            <NInput
              v-model:value="applyForm.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="3"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleApplySubmit">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Order Detail Drawer -->
    <NDrawer v-model:show="orderDrawerVisible" :width="600" placement="right">
      <NDrawerContent title="Order Details" closable>
        <template #header>
          <div class="drawer-header">
            <span>Order Details</span>
            <NTag v-if="currentOrder" type="info" size="small" style="margin-left: 12px">
              {{ currentOrder.orderNo }}
            </NTag>
          </div>
        </template>

        <div v-if="currentOrder" class="order-detail">
          <!-- Order Status Steps -->
          <NCard title="Order Progress" :bordered="false" size="small" class="detail-card">
            <NSteps
              :current="
                ['draft', 'pending', 'approved', 'ordered', 'delivered', 'warehoused'].indexOf(currentOrder.status)
              "
              vertical
            >
              <NStep title="Draft" description="Order created" />
              <NStep title="Pending" description="Waiting for approval" />
              <NStep title="Approved" description="Order approved" />
              <NStep title="Ordered" description="Order submitted to supplier" />
              <NStep title="Delivered" description="Goods delivered" />
              <NStep title="Warehoused" description="Goods stored in warehouse" />
            </NSteps>
          </NCard>

          <!-- Order Info -->
          <NCard title="Order Information" :bordered="false" size="small" class="detail-card">
            <NGrid :cols="2" :x-gap="16" :y-gap="12">
              <NGi>
                <div class="info-item">
                  <span class="info-label">Order No.</span>
                  <span class="info-value">{{ currentOrder.orderNo }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Apply No.</span>
                  <span class="info-value">{{ currentOrder.applyNo || '-' }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Supplier</span>
                  <span class="info-value">{{ currentOrder.supplier }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Amount</span>
                  <span class="info-value">¥{{ formatNumber(currentOrder.amount) }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Expected Delivery</span>
                  <span class="info-value">{{ currentOrder.expectedDeliveryDate?.substring(0, 10) || '-' }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Actual Delivery</span>
                  <span class="info-value">{{ currentOrder.actualDeliveryDate?.substring(0, 10) || '-' }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Quality Check</span>
                  <NTag :type="QUALITY_STATUS_MAP[currentOrder.qualityCheck]?.type || 'default'" size="small" round>
                    {{ QUALITY_STATUS_MAP[currentOrder.qualityCheck]?.label || currentOrder.qualityCheck }}
                  </NTag>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Status</span>
                  <NTag :type="PURCHASE_STATUS_MAP[currentOrder.status]?.type || 'default'" size="small" round>
                    {{ PURCHASE_STATUS_MAP[currentOrder.status]?.label || currentOrder.status }}
                  </NTag>
                </div>
              </NGi>
            </NGrid>
          </NCard>

          <!-- Content Info -->
          <NCard title="Content Details" :bordered="false" size="small" class="detail-card">
            <div class="info-item">
              <span class="info-label">Content</span>
              <span class="info-value">{{ currentOrder.content }}</span>
            </div>
            <div class="info-item" style="margin-top: 12px">
              <span class="info-label">Quantity</span>
              <span class="info-value">{{ currentOrder.quantity }} {{ currentOrder.unit }}</span>
            </div>
          </NCard>
        </div>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="orderDrawerVisible = false">Close</NButton>
              <NButton
                v-if="currentOrder?.status === 'ordered'"
                type="success"
                @click="handleConfirmDelivery(currentOrder!)"
              >
                Confirm Delivery
              </NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Acceptance Detail Drawer -->
    <NDrawer v-model:show="acceptanceDrawerVisible" :width="560" placement="right">
      <NDrawerContent title="Acceptance Details" closable>
        <template #header>
          <div class="drawer-header">
            <span>Acceptance Details</span>
            <NTag v-if="currentAcceptance" type="info" size="small" style="margin-left: 12px">
              {{ currentAcceptance.acceptanceNo }}
            </NTag>
          </div>
        </template>

        <div v-if="currentAcceptance" class="acceptance-detail">
          <NCard title="Acceptance Information" :bordered="false" size="small" class="detail-card">
            <NGrid :cols="2" :x-gap="16" :y-gap="12">
              <NGi>
                <div class="info-item">
                  <span class="info-label">Acceptance No.</span>
                  <span class="info-value">{{ currentAcceptance.acceptanceNo }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Order No.</span>
                  <span class="info-value">{{ currentAcceptance.orderNo || '-' }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Supplier</span>
                  <span class="info-value">{{ currentAcceptance.supplier }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="info-item">
                  <span class="info-label">Acceptance Date</span>
                  <span class="info-value">{{ currentAcceptance.acceptanceDate?.substring(0, 10) || '-' }}</span>
                </div>
              </NGi>
            </NGrid>
          </NCard>

          <NCard title="Quantity Details" :bordered="false" size="small" class="detail-card">
            <NGrid :cols="3" :x-gap="16" :y-gap="12">
              <NGi>
                <div class="quantity-item">
                  <span class="quantity-label">Expected</span>
                  <span class="quantity-value">{{ currentAcceptance.expectedQuantity }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="quantity-item">
                  <span class="quantity-label">Actual</span>
                  <span class="quantity-value">{{ currentAcceptance.actualQuantity ?? '-' }}</span>
                </div>
              </NGi>
              <NGi>
                <div class="quantity-item">
                  <span class="quantity-label">Accepted</span>
                  <span class="quantity-value success">{{ currentAcceptance.acceptedQuantity ?? '-' }}</span>
                </div>
              </NGi>
            </NGrid>
          </NCard>

          <NCard title="Quality Check" :bordered="false" size="small" class="detail-card">
            <div class="info-item">
              <span class="info-label">Status</span>
              <NTag :type="QUALITY_STATUS_MAP[currentAcceptance.qualityCheck]?.type || 'default'" size="small" round>
                {{ QUALITY_STATUS_MAP[currentAcceptance.qualityCheck]?.label || currentAcceptance.qualityCheck }}
              </NTag>
            </div>
            <div v-if="currentAcceptance.inspector" class="info-item" style="margin-top: 12px">
              <span class="info-label">Inspector</span>
              <span class="info-value">{{ currentAcceptance.inspector }}</span>
            </div>
          </NCard>
        </div>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="acceptanceDrawerVisible = false">Close</NButton>
              <NButton
                v-if="currentAcceptance?.qualityCheck === 'passed'"
                type="success"
                @click="handleStorage(currentAcceptance!)"
              >
                Register Storage
              </NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Storage Drawer -->
    <NDrawer v-model:show="storageDrawerVisible" :width="480" @close="handleCloseStorageDrawer">
      <NDrawerContent title="Storage Registration" closable>
        <template #header>
          <div class="drawer-header">
            <span>Storage Registration</span>
          </div>
        </template>

        <NForm ref="storageFormRef" :model="storageForm" label-placement="top" require-mark-placement="right-hanging">
          <NCard title="Acceptance Reference" :bordered="false" size="small" class="detail-card">
            <div v-if="currentAcceptance" class="info-item">
              <span class="info-label">Content</span>
              <span class="info-value">{{ currentAcceptance.content }}</span>
            </div>
            <div v-if="currentAcceptance" class="info-item" style="margin-top: 12px">
              <span class="info-label">Accepted Quantity</span>
              <span class="info-value">{{ currentAcceptance.acceptedQuantity ?? 0 }}</span>
            </div>
          </NCard>

          <NFormItem label="Warehouse" path="warehouse">
            <NInput v-model:value="storageForm.warehouse" placeholder="Please enter warehouse location" />
          </NFormItem>

          <NFormItem label="Storage Quantity" path="storageQuantity">
            <NInputNumber
              v-model:value="storageForm.storageQuantity"
              :min="1"
              :precision="0"
              placeholder="Enter storage quantity"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Remarks">
            <NInput
              v-model:value="storageForm.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="3"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseStorageDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleStorageSubmit">Confirm Storage</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Supplier Management Drawer -->
    <NDrawer v-model:show="supplierDrawerVisible" :width="900" placement="right">
      <NDrawerContent title="Supplier Management" closable>
        <template #header>
          <div class="drawer-header">
            <span>Supplier Management</span>
          </div>
        </template>

        <NAlert type="info" :bordered="false" style="margin-bottom: 16px">
          Manage suppliers for purchase. Click "Select" to use a supplier in your purchase application.
        </NAlert>

        <NDataTable
          :columns="supplierColumns"
          :data="supplierList"
          :pagination="{ pageSize: 10 }"
          :row-key="(row: Supplier) => row.id"
          size="small"
          striped
          :scroll-x="800"
        />

        <NEmpty v-if="supplierList.length === 0" description="No suppliers available" class="empty-state">
          <template #icon>
            <NIcon :component="BusinessOutline" :size="48" aria-hidden="true" />
          </template>
        </NEmpty>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="supplierDrawerVisible = false">Close</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-purchase-tab {
  padding: 16px;
}

/* Stats Grid */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card--draft {
  background: linear-gradient(135deg, #f5f5f5 0%, #e8e8e8 100%);
  border-left: 3px solid #909399;
}

.stat-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--ordered {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid #0088fe;
}

.stat-card--warehoused {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

/* Action Bar */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-bar__left {
  flex: 1;
}

.action-bar__right {
  flex-shrink: 0;
}

/* Tabs Card */
.tabs-card {
  border-radius: 8px;
}

/* Empty State */
.empty-state {
  padding: 48px 0;
}

/* Drawer Header */
.drawer-header {
  display: flex;
  align-items: center;
  font-weight: 600;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid #f0f0f0;
}

/* Detail Cards */
.detail-card {
  margin-bottom: 16px;
}

.detail-card:last-child {
  margin-bottom: 0;
}

/* Info Items */
.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
}

.info-value {
  font-size: 14px;
  color: #333;
}

/* Quantity Items */
.quantity-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 16px;
  background: #f8f9fa;
  border-radius: 8px;
}

.quantity-label {
  font-size: 12px;
  color: #666;
}

.quantity-value {
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.quantity-value.success {
  color: #67c23a;
}

/* Order Detail */
.order-detail {
  padding-bottom: 16px;
}

/* Acceptance Detail */
.acceptance-detail {
  padding-bottom: 16px;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 24px;
  font-weight: 600;
}

:deep(.n-tabs-nav) {
  padding-left: 16px;
}
</style>
