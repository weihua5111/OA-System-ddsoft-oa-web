<script setup lang="ts">
/**
 * 合同供货管理Tab组件
 *
 * 功能说明：
 * 1. 供货统计 - 计划总数/已供货/待供货/合格率
 * 2. 供货计划 - 供货时间、数量、产品明细
 * 3. 供货记录 - 实际供货数量、日期、签收状态
 * 4. 质量问题 - 供货质量问题登记和处理
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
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
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
// TruckOutline 在 @vicons/ionicons5 中不存在，改用图标 CarOutline
import { AddOutline, AlertCircleOutline, CarOutline, DocumentTextOutline, RefreshOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  planList: () => [],
  recordList: () => [],
  issueList: () => [],
  stats: () => ({
    totalPlanCount: 0,
    totalPlanQuantity: 0,
    deliveredQuantity: 0,
    pendingQuantity: 0,
    qualifiedRate: 100,
    deliveryCount: 0,
    signedCount: 0,
    rejectedCount: 0
  }),
  editable: false,
  loading: false
});

const emit = defineEmits<{
  (e: 'addPlan', data: SupplyPlanFormData): void;
  (e: 'addRecord', data: SupplyRecordFormData): void;
  (e: 'sign', record: SupplyRecord): void;
  (e: 'reject', record: SupplyRecord): void;
  (e: 'reportIssue', data: QualityIssueFormData): void;
  (e: 'resolveIssue', issue: QualityIssue): void;
  (e: 'viewPlan', plan: SupplyPlan): void;
  (e: 'viewRecord', record: SupplyRecord): void;
  (e: 'refresh'): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// ==================== 类型定义 ====================

/** 供货状态 */
type SupplyStatus = 'pending' | 'delivering' | 'delivered' | 'signed' | 'rejected';

/** 签收状态 */
type SignStatus = 'pending' | 'signed' | 'rejected';

/** 质量状态 */
type QualityStatus = 'qualified' | 'unqualified' | 'pending';

/** 供货计划项 */
interface SupplyPlan {
  id: string;
  productName: string;
  productCode?: string;
  quantity: number;
  deliveredQuantity: number;
  unit: string;
  planDate: string;
  actualDate?: string;
  status: SupplyStatus;
  remark?: string;
}

/** 供货记录项 */
interface SupplyRecord {
  id: string;
  planId: string;
  productName: string;
  quantity: number;
  deliveryDate: string;
  deliveryNo: string;
  signStatus: SignStatus;
  signDate?: string;
  signBy?: string;
  qualityStatus: QualityStatus;
  remark?: string;
}

/** 质量问题项 */
interface QualityIssue {
  id: string;
  recordId: string;
  deliveryNo: string;
  productName: string;
  issueType: string;
  description: string;
  quantity: number;
  status: 'reported' | 'processing' | 'resolved' | 'rejected';
  reporterName?: string;
  reportTime?: string;
  resolveTime?: string;
  resolveRemark?: string;
}

/** 供货计划表单 */
interface SupplyPlanFormData {
  productName: string;
  productCode: string;
  quantity: number;
  unit: string;
  planDate: number | null;
  remark: string;
}

/** 供货记录表单 */
interface SupplyRecordFormData {
  planId: string;
  quantity: number;
  deliveryDate: number | null;
  deliveryNo: string;
  remark: string;
}

/** 质量问题表单 */
interface QualityIssueFormData {
  recordId: string;
  deliveryNo: string;
  productName: string;
  issueType: string;
  description: string;
  quantity: number;
}

/** 供货统计 */
interface SupplyStats {
  totalPlanCount: number;
  totalPlanQuantity: number;
  deliveredQuantity: number;
  pendingQuantity: number;
  qualifiedRate: number;
  deliveryCount: number;
  signedCount: number;
  rejectedCount: number;
}

// ==================== 常量定义 ====================

/** 供货状态映射 */
const SUPPLY_STATUS_MAP: Record<
  SupplyStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: 'Pending', type: 'default' },
  delivering: { label: 'Delivering', type: 'info' },
  delivered: { label: 'Delivered', type: 'success' },
  signed: { label: 'Signed', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

/** 签收状态映射 */
const SIGN_STATUS_MAP: Record<SignStatus, { label: string; type: 'default' | 'success' | 'error' }> = {
  pending: { label: 'Pending', type: 'default' },
  signed: { label: 'Signed', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

/** 质量状态映射 */
const QUALITY_STATUS_MAP: Record<QualityStatus, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> =
  {
    pending: { label: 'Pending', type: 'default' },
    qualified: { label: 'Qualified', type: 'success' },
    unqualified: { label: 'Unqualified', type: 'error' }
  };

/** 质量问题类型选项 */
const ISSUE_TYPE_OPTIONS: SelectOption[] = [
  { label: 'Product Damage', value: 'damage' },
  { label: 'Quantity Shortage', value: 'shortage' },
  { label: 'Quality Issue', value: 'quality' },
  { label: 'Wrong Product', value: 'wrong' },
  { label: 'Expired Product', value: 'expired' },
  { label: 'Other', value: 'other' }
];

/** 质量问题状态映射 */
const ISSUE_STATUS_MAP: Record<string, { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> =
  {
    reported: { label: 'Reported', type: 'warning' },
    processing: { label: 'Processing', type: 'info' },
    resolved: { label: 'Resolved', type: 'success' },
    rejected: { label: 'Rejected', type: 'error' }
  };

// ==================== Props & Emits ====================

// 20261105-chenweihua planList/recordList/issueList/stats 由「必填」改为「可选」，消除控制台
// [Vue warn]: Missing required prop 存量告警（联调实测：合同详情 26 个 Tab 遍历共 28 条）。
// 根因：detail/index.vue 用通用 <component :is> 渲染所有 Tab，只透传 contractId，这些字段父层永远不传。
// Vue 报警的判据是 required && isAbsent —— 只看「属性有没有被传入」，不看值
// （取证 node_modules/@vue/runtime-core/dist/runtime-core.cjs.js:5247），
// 所以下方 withDefaults 已经给了默认值也压不掉这条告警，只能把声明改成可选。
// 默认值一个都不动 => 未传时的取值与改前完全一致，渲染行为零变化。
interface Props {
  /** 合同ID */
  contractId: string;
  /** 供货计划列表（父层未传，默认空列表） */
  planList?: SupplyPlan[];
  /** 供货记录列表（父层未传，默认空列表） */
  recordList?: SupplyRecord[];
  /** 质量问题列表（父层未传，默认空列表） */
  issueList?: QualityIssue[];
  /** 供货统计（父层未传，默认计数全 0、合格率 100） */
  stats?: SupplyStats;
  /** 是否可编辑 */
  editable?: boolean;
  /** 加载状态 */
  loading?: boolean;
}

// ==================== 响应式数据 ====================

const message = useMessage();

// 计算属性 - 替换模板中的toFixed方法调用
// 20261105-chenweihua 修正笔误：脚本里只有 props（defineProps 的返回值），没有名为 stats 的独立 ref，
// 写成 stats.value 编译期不报错，运行时才抛 ReferenceError: stats is not defined，
// 而这个 computed 被模板 L899 的「合格率」引用，等于整个「合同供货」Tab 一渲染就崩。
// props.stats 有默认对象（见上方 withDefaults），qualifiedRate 恒为 number，可直接 toFixed。
const qualifiedRateDisplay = computed(() => `${props.stats.qualifiedRate.toFixed(1)}%`);
const activeTab = ref('plan');

/** 新建计划抽屉 */
const planDrawerVisible = ref(false);
const planFormRef = ref();
const planFormData = reactive<SupplyPlanFormData>({
  productName: '',
  productCode: '',
  quantity: 0,
  unit: 'PCS',
  planDate: null,
  remark: ''
});

/** 新建记录抽屉 */
const recordDrawerVisible = ref(false);
const recordFormRef = ref();
const recordFormData = reactive<SupplyRecordFormData>({
  planId: '',
  quantity: 0,
  deliveryDate: null,
  deliveryNo: '',
  remark: ''
});

/** 质量问题抽屉 */
const issueDrawerVisible = ref(false);
const issueFormRef = ref();
const issueFormData = reactive<QualityIssueFormData>({
  recordId: '',
  deliveryNo: '',
  productName: '',
  issueType: '',
  description: '',
  quantity: 0
});

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const detailType = ref<'plan' | 'record'>('plan');
const detailData = ref<SupplyPlan | SupplyRecord | null>(null);

/** 签收确认弹窗 */
const signModalVisible = ref(false);
const signRecord = ref<SupplyRecord | null>(null);

/** 筛选状态 */
const filterStatus = ref<SupplyStatus | 'all'>('all');

/** 单位选项 */
const unitOptions: SelectOption[] = [
  { label: 'PCS', value: 'PCS' },
  { label: 'KG', value: 'KG' },
  { label: 'BOX', value: 'BOX' },
  { label: 'SET', value: 'SET' }
];

/** 筛选后的计划列表 */
const filteredPlanList = computed(() => {
  if (filterStatus.value === 'all') {
    return props.planList;
  }
  return props.planList.filter(plan => plan.status === filterStatus.value);
});

/** 计划表格列 */
const planColumns = computed<DataTableColumns<SupplyPlan>>(() => [
  {
    title: 'Product Name',
    key: 'productName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Product Code',
    key: 'productCode',
    width: 120,
    ellipsis: { tooltip: true },
    render(row) {
      return row.productCode || '-';
    }
  },
  {
    title: 'Planned Qty',
    key: 'quantity',
    width: 100,
    align: 'right',
    render(row) {
      return `${row.quantity} ${row.unit}`;
    }
  },
  {
    title: 'Delivered Qty',
    key: 'deliveredQuantity',
    width: 120,
    align: 'right',
    render(row) {
      const color = row.deliveredQuantity >= row.quantity ? '#67c23a' : '#e6a23c';
      return h('span', { style: { color } }, `${row.deliveredQuantity} ${row.unit}`);
    }
  },
  {
    title: 'Progress',
    key: 'progress',
    width: 140,
    render(row) {
      const percent = row.quantity > 0 ? Math.min(100, (row.deliveredQuantity / row.quantity) * 100) : 0;
      const status = percent >= 100 ? 'success' : percent > 0 ? 'active' : 'default';
      return h(NProgress, {
        type: 'line',
        percentage: percent,
        status,
        showIndicator: false,
        height: 8
      });
    }
  },
  {
    title: 'Plan Date',
    key: 'planDate',
    width: 110,
    render(row) {
      return row.planDate ? row.planDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = SUPPLY_STATUS_MAP[row.status];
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
    width: 120,
    fixed: 'right',
    render(row) {
      const actions = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewPlan(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (props.editable && row.status !== 'signed') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              text: true,
              onClick: () => handleAddRecord(row)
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

/** 记录表格列 */
const recordColumns = computed<DataTableColumns<SupplyRecord>>(() => [
  {
    title: 'Delivery No.',
    key: 'deliveryNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Product',
    key: 'productName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Quantity',
    key: 'quantity',
    width: 100,
    align: 'right',
    render(row) {
      return row.quantity.toLocaleString(getLocale());
    }
  },
  {
    title: 'Delivery Date',
    key: 'deliveryDate',
    width: 110,
    render(row) {
      return row.deliveryDate ? row.deliveryDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Quality',
    key: 'qualityStatus',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = QUALITY_STATUS_MAP[row.qualityStatus];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          bordered: false
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Sign Status',
    key: 'signStatus',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = SIGN_STATUS_MAP[row.signStatus];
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
    title: 'Sign Date',
    key: 'signDate',
    width: 110,
    render(row) {
      return row.signDate ? row.signDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewRecord(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (props.editable && row.signStatus === 'pending') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleSign(row)
            },
            {
              default: () => 'Sign'
            }
          )
        );
        actions.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleReject(row)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'error',
                    text: true
                  },
                  {
                    default: () => 'Reject'
                  }
                ),
              default: () => 'Confirm rejection?'
            }
          )
        );
      }

      if (row.signStatus === 'signed' && row.qualityStatus !== 'unqualified') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'warning',
              text: true,
              onClick: () => handleReportIssue(row)
            },
            {
              default: () => 'Report Issue'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 质量问题表格列 */
const issueColumns = computed<DataTableColumns<QualityIssue>>(() => [
  {
    title: 'Delivery No.',
    key: 'deliveryNo',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Product',
    key: 'productName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Issue Type',
    key: 'issueType',
    width: 120,
    render(row) {
      const option = ISSUE_TYPE_OPTIONS.find(o => o.value === row.issueType);
      return option?.label || row.issueType;
    }
  },
  {
    title: 'Quantity',
    key: 'quantity',
    width: 80,
    align: 'right'
  },
  {
    title: 'Description',
    key: 'description',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = ISSUE_STATUS_MAP[row.status];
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
    title: 'Reporter',
    key: 'reporterName',
    width: 100,
    render(row) {
      return row.reporterName || '-';
    }
  },
  {
    title: 'Report Time',
    key: 'reportTime',
    width: 140,
    render(row) {
      return row.reportTime ? row.reportTime.substring(0, 16) : '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      const actions = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleViewIssue(row)
          },
          {
            default: () => 'View'
          }
        )
      ];

      if (props.editable && row.status === 'reported') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              text: true,
              onClick: () => handleProcessIssue(row)
            },
            {
              default: () => 'Process'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

// ==================== 方法 ====================

/** 打开新建计划抽屉 */
function openPlanDrawer() {
  resetPlanForm();
  planDrawerVisible.value = true;
}

/** 重置计划表单 */
function resetPlanForm() {
  planFormData.productName = '';
  planFormData.productCode = '';
  planFormData.quantity = 0;
  planFormData.unit = 'PCS';
  planFormData.planDate = null;
  planFormData.remark = '';
}

/** 提交计划 */
function handleSubmitPlan() {
  planFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('addPlan', { ...planFormData });
    planDrawerVisible.value = false;
    message.success('Supply plan created successfully');
    resetPlanForm();
  });
}

/** 查看计划详情 */
function handleViewPlan(plan: SupplyPlan) {
  detailType.value = 'plan';
  detailData.value = plan;
  detailDrawerVisible.value = true;
}

/** 打开新建记录 */
function handleAddRecord(plan: SupplyPlan) {
  resetRecordForm();
  recordFormData.planId = plan.id;
  recordFormData.quantity = plan.quantity - plan.deliveredQuantity;
  recordDrawerVisible.value = true;
}

/** 重置记录表单 */
function resetRecordForm() {
  recordFormData.planId = '';
  recordFormData.quantity = 0;
  recordFormData.deliveryDate = null;
  recordFormData.deliveryNo = '';
  recordFormData.remark = '';
}

/** 提交记录 */
function handleSubmitRecord() {
  recordFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('addRecord', { ...recordFormData });
    recordDrawerVisible.value = false;
    message.success('Supply record created successfully');
    resetRecordForm();
  });
}

/** 查看记录详情 */
function handleViewRecord(record: SupplyRecord) {
  detailType.value = 'record';
  detailData.value = record;
  detailDrawerVisible.value = true;
}

/** 签收确认 */
function handleSign(record: SupplyRecord) {
  signRecord.value = record;
  signModalVisible.value = true;
}

/** 确认签收 */
function confirmSign() {
  if (signRecord.value) {
    emit('sign', signRecord.value);
    signModalVisible.value = false;
    signRecord.value = null;
    message.success('Signed successfully');
  }
}

/** 拒收 */
function handleReject(record: SupplyRecord) {
  emit('reject', record);
  message.info('Rejected');
}

/** 打开问题登记 */
function handleReportIssue(record: SupplyRecord) {
  resetIssueForm();
  issueFormData.recordId = record.id;
  issueFormData.deliveryNo = record.deliveryNo;
  issueFormData.productName = record.productName;
  issueDrawerVisible.value = true;
}

/** 重置问题表单 */
function resetIssueForm() {
  issueFormData.recordId = '';
  issueFormData.deliveryNo = '';
  issueFormData.productName = '';
  issueFormData.issueType = '';
  issueFormData.description = '';
  issueFormData.quantity = 0;
}

/** 提交问题 */
function handleSubmitIssue() {
  issueFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('reportIssue', { ...issueFormData });
    issueDrawerVisible.value = false;
    message.success('Quality issue reported');
    resetIssueForm();
  });
}

/** 处理问题 */
function handleProcessIssue(issue: QualityIssue) {
  emit('resolveIssue', issue);
  message.success('Issue processing started');
}

/** 查看问题详情 */
function handleViewIssue(issue: QualityIssue) {
  detailType.value = 'issue';
  detailData.value = issue as unknown as SupplyPlan;
  detailDrawerVisible.value = true;
}

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}
</script>

<template>
  <div class="contract-supply-tab">
    <!-- Supply Statistics Cards -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--plan">
          <NStatistic label="Total Plans" :value="stats.totalPlanCount">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--delivered">
          <NStatistic label="Delivered Qty">
            <template #default>
              <span class="stat-value">{{ formatNumber(stats.deliveredQuantity) }}</span>
            </template>
            <template #suffix>
              <span class="stat-suffix">/ {{ formatNumber(stats.totalPlanQuantity) }}</span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--pending">
          <NStatistic label="Pending Qty" :value="stats.pendingQuantity">
            <template #prefix>
              <NIcon :component="CarOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--quality">
          <NStatistic label="Qualified Rate">
            <template #default>
              <span class="stat-value stat-value--rate">{{ qualifiedRateDisplay }}</span>
            </template>
          </NStatistic>
          <template #suffix>
            <NProgress
              type="line"
              :percentage="stats.qualifiedRate"
              :height="6"
              :border-radius="3"
              :fill-border-radius="3"
              :show-indicator="false"
              status="success"
            />
          </template>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Action Bar -->
    <div class="action-bar">
      <div class="action-bar__left">
        <NSelect
          v-model:value="filterStatus"
          :options="[
            { label: 'All Status', value: 'all' },
            { label: 'Pending', value: 'pending' },
            { label: 'Delivering', value: 'delivering' },
            { label: 'Delivered', value: 'delivered' },
            { label: 'Signed', value: 'signed' },
            { label: 'Rejected', value: 'rejected' }
          ]"
          style="width: 140px"
          placeholder="Filter by status"
        />
        <NAlert type="info" :show-icon="false" :bordered="false" style="margin-left: 12px">
          {{ filteredPlanList.length }} plans / {{ recordList.length }} records
        </NAlert>
      </div>
      <div class="action-bar__right">
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          Refresh
        </NButton>
        <NButton v-if="editable" type="primary" style="margin-left: 8px" @click="openPlanDrawer">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          New Plan
        </NButton>
      </div>
    </div>

    <!-- Main Tabs -->
    <NCard :bordered="false" class="main-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Supply Plan Tab -->
        <NTabPane name="plan" tab="Supply Plan">
          <NDataTable
            :columns="planColumns"
            :data="filteredPlanList"
            :pagination="false"
            :row-key="(row: SupplyPlan) => row.id"
            size="small"
            striped
            :scroll-x="1200"
          />
          <NEmpty v-if="filteredPlanList.length === 0" description="No supply plans" class="empty-state">
            <template #icon>
              <NIcon :component="CarOutline" :size="48" aria-hidden="true" />
            </template>
            <template #extra>
              <NButton v-if="editable" type="primary" size="small" @click="openPlanDrawer">Create First Plan</NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Supply Record Tab -->
        <NTabPane name="record" tab="Supply Record">
          <NDataTable
            :columns="recordColumns"
            :data="recordList"
            :pagination="false"
            :row-key="(row: SupplyRecord) => row.id"
            size="small"
            striped
            :scroll-x="1300"
          />
          <NEmpty v-if="recordList.length === 0" description="No supply records" class="empty-state">
            <template #icon>
              <NIcon :component="DocumentTextOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Quality Issue Tab -->
        <NTabPane name="issue" tab="Quality Issues">
          <NDataTable
            :columns="issueColumns"
            :data="issueList"
            :pagination="false"
            :row-key="(row: QualityIssue) => row.id"
            size="small"
            striped
            :scroll-x="1400"
          />
          <NEmpty v-if="issueList.length === 0" description="No quality issues" class="empty-state">
            <template #icon>
              <NIcon :component="AlertCircleOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- New Plan Drawer -->
    <NDrawer v-model:show="planDrawerVisible" :width="480" @close="planDrawerVisible = false">
      <NDrawerContent title="New Supply Plan" closable>
        <template #header>
          <span>New Supply Plan</span>
        </template>

        <NForm ref="planFormRef" :model="planFormData" label-placement="top" require-mark-placement="right-hanging">
          <NFormItem label="Product Name" path="productName" required>
            <NInput v-model:value="planFormData.productName" placeholder="Enter product name" maxlength="100" />
          </NFormItem>

          <NFormItem label="Product Code" path="productCode">
            <NInput v-model:value="planFormData.productCode" placeholder="Enter product code" maxlength="50" />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="Quantity" path="quantity" required>
                <NInputNumber
                  v-model:value="planFormData.quantity"
                  :min="1"
                  :precision="0"
                  placeholder="Enter quantity"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Unit" path="unit">
                <NSelect v-model:value="planFormData.unit" :options="unitOptions" placeholder="Select unit" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="Plan Date" path="planDate" required>
            <NDatePicker
              v-model:value="planFormData.planDate"
              type="date"
              placeholder="Select plan date"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Remarks" path="remark">
            <NInput
              v-model:value="planFormData.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="3"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="planDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitPlan">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- New Record Drawer -->
    <NDrawer v-model:show="recordDrawerVisible" :width="480" @close="recordDrawerVisible = false">
      <NDrawerContent title="New Supply Record" closable>
        <template #header>
          <span>New Supply Record</span>
        </template>

        <NForm ref="recordFormRef" :model="recordFormData" label-placement="top" require-mark-placement="right-hanging">
          <NFormItem label="Delivery No." path="deliveryNo" required>
            <NInput v-model:value="recordFormData.deliveryNo" placeholder="Enter delivery note number" maxlength="50" />
          </NFormItem>

          <NFormItem label="Quantity" path="quantity" required>
            <NInputNumber
              v-model:value="recordFormData.quantity"
              :min="1"
              :precision="0"
              placeholder="Enter delivery quantity"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Delivery Date" path="deliveryDate" required>
            <NDatePicker
              v-model:value="recordFormData.deliveryDate"
              type="date"
              placeholder="Select delivery date"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Remarks" path="remark">
            <NInput
              v-model:value="recordFormData.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="3"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="recordDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitRecord">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Quality Issue Drawer -->
    <NDrawer v-model:show="issueDrawerVisible" :width="480" @close="issueDrawerVisible = false">
      <NDrawerContent title="Report Quality Issue" closable>
        <template #header>
          <span>Report Quality Issue</span>
        </template>

        <NForm ref="issueFormRef" :model="issueFormData" label-placement="top" require-mark-placement="right-hanging">
          <NFormItem label="Delivery No.">
            <NInput :value="issueFormData.deliveryNo" disabled />
          </NFormItem>

          <NFormItem label="Product">
            <NInput :value="issueFormData.productName" disabled />
          </NFormItem>

          <NFormItem label="Issue Type" path="issueType" required>
            <NSelect
              v-model:value="issueFormData.issueType"
              :options="ISSUE_TYPE_OPTIONS"
              placeholder="Select issue type"
            />
          </NFormItem>

          <NFormItem label="Affected Quantity" path="quantity" required>
            <NInputNumber
              v-model:value="issueFormData.quantity"
              :min="1"
              :precision="0"
              placeholder="Enter affected quantity"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="Description" path="description" required>
            <NInput
              v-model:value="issueFormData.description"
              type="textarea"
              placeholder="Describe the quality issue"
              :rows="4"
              maxlength="500"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="issueDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitIssue">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Sign Confirmation Modal -->
    <NModal
      v-model:show="signModalVisible"
      preset="dialog"
      title="Confirm Sign"
      positive-text="Confirm"
      negative-text="Cancel"
      @positive-click="confirmSign"
      @negative-click="signModalVisible = false"
    >
      <NAlert type="info" :bordered="false">
        <template v-if="signRecord">
          Confirm signing for delivery
          <strong>{{ signRecord.deliveryNo }}</strong>
          ?
        </template>
      </NAlert>
    </NModal>

    <!-- Detail Drawer -->
    <NDrawer v-model:show="detailDrawerVisible" :width="560" placement="right">
      <NDrawerContent
        :title="detailType === 'plan' ? 'Plan Detail' : detailType === 'record' ? 'Record Detail' : 'Issue Detail'"
        closable
      >
        <NDescriptions v-if="detailType === 'plan' && detailData" :column="1" label-placement="left" bordered>
          <NDescriptionsItem label="Product Name">{{ (detailData as SupplyPlan).productName }}</NDescriptionsItem>
          <NDescriptionsItem label="Product Code">
            {{ (detailData as SupplyPlan).productCode || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Planned Quantity">
            {{ (detailData as SupplyPlan).quantity }} {{ (detailData as SupplyPlan).unit }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Delivered Quantity">
            {{ (detailData as SupplyPlan).deliveredQuantity }} {{ (detailData as SupplyPlan).unit }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Plan Date">
            {{ (detailData as SupplyPlan).planDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Actual Date">
            {{ (detailData as SupplyPlan).actualDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Status">
            <NTag :type="SUPPLY_STATUS_MAP[(detailData as SupplyPlan).status].type" size="small" round>
              {{ SUPPLY_STATUS_MAP[(detailData as SupplyPlan).status].label }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="Remarks">{{ (detailData as SupplyPlan).remark || '-' }}</NDescriptionsItem>
        </NDescriptions>

        <NDescriptions v-else-if="detailType === 'record' && detailData" :column="1" label-placement="left" bordered>
          <NDescriptionsItem label="Delivery No.">{{ (detailData as SupplyRecord).deliveryNo }}</NDescriptionsItem>
          <NDescriptionsItem label="Product">{{ (detailData as SupplyRecord).productName }}</NDescriptionsItem>
          <NDescriptionsItem label="Quantity">
            {{ formatNumber((detailData as SupplyRecord).quantity) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Delivery Date">
            {{ (detailData as SupplyRecord).deliveryDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Quality Status">
            <NTag :type="QUALITY_STATUS_MAP[(detailData as SupplyRecord).qualityStatus].type" size="small">
              {{ QUALITY_STATUS_MAP[(detailData as SupplyRecord).qualityStatus].label }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="Sign Status">
            <NTag :type="SIGN_STATUS_MAP[(detailData as SupplyRecord).signStatus].type" size="small" round>
              {{ SIGN_STATUS_MAP[(detailData as SupplyRecord).signStatus].label }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="Sign Date">
            {{ (detailData as SupplyRecord).signDate?.substring(0, 10) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Sign By">{{ (detailData as SupplyRecord).signBy || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="Remarks">{{ (detailData as SupplyRecord).remark || '-' }}</NDescriptionsItem>
        </NDescriptions>

        <NDescriptions v-else-if="detailType === 'issue' && detailData" :column="1" label-placement="left" bordered>
          <NDescriptionsItem label="Delivery No.">{{ (detailData as QualityIssue).deliveryNo }}</NDescriptionsItem>
          <NDescriptionsItem label="Product">{{ (detailData as QualityIssue).productName }}</NDescriptionsItem>
          <NDescriptionsItem label="Issue Type">
            {{ ISSUE_TYPE_OPTIONS.find(o => o.value === (detailData as QualityIssue).issueType)?.label }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Quantity">{{ (detailData as QualityIssue).quantity }}</NDescriptionsItem>
          <NDescriptionsItem label="Description">{{ (detailData as QualityIssue).description }}</NDescriptionsItem>
          <NDescriptionsItem label="Status">
            <NTag :type="ISSUE_STATUS_MAP[(detailData as QualityIssue).status].type" size="small" round>
              {{ ISSUE_STATUS_MAP[(detailData as QualityIssue).status].label }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="Reporter">{{ (detailData as QualityIssue).reporterName || '-' }}</NDescriptionsItem>
          <NDescriptionsItem label="Report Time">
            {{ (detailData as QualityIssue).reportTime?.substring(0, 16) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Resolve Time">
            {{ (detailData as QualityIssue).resolveTime?.substring(0, 16) || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="Resolve Remarks">
            {{ (detailData as QualityIssue).resolveRemark || '-' }}
          </NDescriptionsItem>
        </NDescriptions>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="detailDrawerVisible = false">Close</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-supply-tab {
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

.stat-card--plan {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid #0088fe;
}

.stat-card--delivered {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--quality {
  background: linear-gradient(135deg, #f0f7ff 0%, #e0ecff 100%);
  border-left: 3px solid #909399;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #0088fe;
}

.stat-value--rate {
  color: #67c23a;
}

.stat-suffix {
  font-size: 14px;
  color: #909399;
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
  display: flex;
  align-items: center;
  flex: 1;
}

.action-bar__right {
  flex-shrink: 0;
}

/* Main Card */
.main-card {
  border-radius: 8px;
}

/* Empty State */
.empty-state {
  padding: 48px 0;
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
