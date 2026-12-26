<script setup lang="ts">
/**
 * 合同收付款Tab组件
 *
 * 20261105-chenweihua 需求5：收起「收付款统计」子页签——统计卡片和「计划 vs 实际对比」
 * 现在常驻在「收付款管理」卡片的上方，不再是需要多点一次才能看到的第三个页签。
 * 因此本组件只剩两个子页签：付款计划、付款记录。
 */
import { computed, h, ref } from 'vue';
import {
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
  NProgress,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { AddOutline, AlertCircleOutline, CashOutline, TimeOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { ContractDetail, PaymentPlanItem, PaymentRecord } from '../../types';
import { addPaymentRecord, deletePaymentPlan, deletePaymentRecord, savePaymentPlan } from '../../api';

// Props 定义

interface Props {
  /** 合同详情数据 */
  contractData?: ContractDetail | null;
  /** 付款计划列表 */
  paymentPlanList?: PaymentPlanItem[];
  /** 付款记录列表 */
  paymentRecordList?: PaymentRecord[];
  /** 是否可编辑 */
  editable?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  contractData: null,
  paymentPlanList: () => [],
  paymentRecordList: () => [],
  editable: true
});

// Emits 定义

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'update:paymentPlanList', list: PaymentPlanItem[]): void;
  (e: 'update:paymentRecordList', list: PaymentRecord[]): void;
}>();

// 常量定义

/** 付款方式选项（label 声明为纯字符串，避免 SelectOption.label 的渲染函数联合污染列 render 返回类型） */
const PAYMENT_METHOD_OPTIONS: Array<{ label: string; value: string }> = [
  { label: '银行转账', value: 'bank' },
  { label: '现金', value: 'cash' },
  { label: '支票', value: 'cheque' },
  { label: '汇票', value: 'draft' },
  { label: '商业承兑汇票', value: 'commercial_draft' },
  { label: '银行承兑汇票', value: 'bank_draft' },
  { label: '信用证', value: 'letter_credit' },
  { label: '其他', value: 'other' }
];

// 响应式数据

const message = useMessage();

/** 当前Tab（需求5 后只剩计划/记录两个子页签，统计已外提为常驻区） */
const currentTab = ref<'plan' | 'record'>('plan');

/** 抽屉状态 */
const drawerVisible = ref(false);
const drawerTitle = ref('');
const drawerType = ref<'plan' | 'record'>('plan');

/**
 * 表单态日期字段同时承载后端下发的字符串与 NDatePicker 写入的时间戳，
 * 共享类型只声明了 string，这里在视图侧放宽为 number | string | null，运行时取值不变。
 */
type PlanFormState = Omit<Partial<PaymentPlanItem>, 'taskTime'> & { taskTime?: number | string | null };
type RecordFormState = Omit<Partial<PaymentRecord>, 'paymentTime'> & { paymentTime?: number | string | null };

/** 付款计划表单 */
const planForm = ref<PlanFormState>({
  batchNo: 1,
  sequenceNo: 1,
  ratio: 0,
  amount: 0,
  condition: '',
  paymentMethod: '',
  acceptanceStandard: '',
  taskTime: '',
  remarks: ''
});

/** 付款记录表单 */
const recordForm = ref<RecordFormState>({
  amount: 0,
  paymentTime: Date.now(),
  paymentMethod: '',
  payer: '',
  payee: '',
  remarks: ''
});

/**
 * NDatePicker 的 v-model 只接受 number | null（时间戳）。
 * 表单态历史上混存字符串/时间戳，这里做零转换透传桥接：get/set 不改写实际存储值，
 * 仅在组件边界完成类型收窄，避免改动既有提交数据形态。
 */
const planTaskTimePicker = computed<number | null>({
  get: () => (typeof planForm.value.taskTime === 'number' ? planForm.value.taskTime : null),
  set: value => {
    planForm.value.taskTime = value as number | null;
  }
});
const recordPaymentTimePicker = computed<number | null>({
  get: () => (typeof recordForm.value.paymentTime === 'number' ? recordForm.value.paymentTime : null),
  set: value => {
    recordForm.value.paymentTime = value as number | null;
  }
});

/** 当前编辑的记录ID */
const editingId = ref<string | null>(null);

/** 加载状态 */
const loading = ref(false);

// 计算属性

/** 合同总金额 */
const totalAmount = computed(() => {
  return props.contractData?.contractMoney ?? props.contractData?.amount ?? 0;
});

/** 已收金额 */
const receivedAmount = computed(() => {
  return props.contractData?.gathering ?? props.contractData?.receivedAmount ?? 0;
});

/** 已付金额 */
const paidAmount = computed(() => {
  return props.contractData?.payment ?? props.contractData?.paidAmount ?? 0;
});

/** 待收/付金额 */
const pendingAmount = computed(() => {
  return totalAmount.value - receivedAmount.value - paidAmount.value;
});

/** 已逾期金额（计划已过期但未付款的） */
const overdueAmount = computed(() => {
  const now = new Date().getTime();
  return (
    props.paymentPlanList
      ?.filter(plan => {
        if (plan.status === '1') return false; // 已付款不计算
        if (!plan.taskTime) return false;
        return new Date(plan.taskTime).getTime() < now;
      })
      ?.reduce((sum, plan) => sum + (plan.amount ?? 0), 0) ?? 0
  );
});

/** 收款进度百分比 */
const receivedProgress = computed(() => {
  if (totalAmount.value <= 0) return 0;
  return Math.round((receivedAmount.value / totalAmount.value) * 100);
});

/** 计划vs实际对比数据 */
const planVsActualList = computed(() => {
  return (
    props.paymentPlanList?.map(plan => {
      const relatedRecords = props.paymentRecordList?.filter(record => record.contractId === plan.id) ?? [];
      const actualAmount = relatedRecords.reduce((sum, r) => sum + (r.amount ?? 0), 0);
      const diff = (plan.amount ?? 0) - actualAmount;
      const progress = (plan.amount ?? 0) > 0 ? Math.round((actualAmount / (plan.amount ?? 1)) * 100) : 0;

      return {
        id: plan.id,
        sequenceNo: plan.sequenceNo ?? 1,
        planAmount: plan.amount ?? 0,
        actualAmount,
        diff,
        progress,
        status: plan.status ?? '0'
      };
    }) ?? []
  );
});

// 表格列定义

/** 付款计划表格列 */
const planColumns: DataTableColumns<PaymentPlanItem> = [
  {
    title: '批次',
    key: 'sequenceNo',
    width: 70,
    align: 'center'
  },
  {
    title: '付款比例',
    key: 'ratio',
    width: 90,
    align: 'right',
    render(row) {
      return row.ratio ? `${row.ratio}%` : '-';
    }
  },
  {
    title: '付款金额',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return row.amount ? `¥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '付款条件',
    key: 'condition',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      const option = PAYMENT_METHOD_OPTIONS.find(opt => opt.value === row.paymentMethod);
      return option?.label ?? row.paymentMethod ?? '-';
    }
  },
  {
    title: '验收标准',
    key: 'acceptanceStandard',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '计划时间',
    key: 'taskTime',
    width: 110,
    render(row) {
      return row.taskTime ? row.taskTime.substring(0, 10) : '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
    render(row) {
      const statusMap: Record<string, { label: string; type: 'default' | 'success' | 'warning' | 'error' }> = {
        '0': { label: '待付', type: 'warning' },
        '1': { label: '已付', type: 'success' },
        '2': { label: '已逾期', type: 'error' }
      };
      const status = statusMap[row.status ?? '0'] ?? statusMap['0'];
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
    title: '备注',
    key: 'remarks',
    width: 120,
    ellipsis: { tooltip: true }
  }
];

/** 付款记录表格列 */
const recordColumns: DataTableColumns<PaymentRecord> = [
  {
    title: '付款金额',
    key: 'amount',
    width: 110,
    align: 'right',
    render(row) {
      return row.amount ? `¥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '付款时间',
    key: 'paymentTime',
    width: 110,
    render(row) {
      return row.paymentTime ? row.paymentTime.substring(0, 10) : '-';
    }
  },
  {
    title: '付款方式',
    key: 'paymentMethod',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      const option = PAYMENT_METHOD_OPTIONS.find(opt => opt.value === row.paymentMethod);
      return option?.label ?? row.paymentMethod ?? '-';
    }
  },
  {
    title: '付款人',
    key: 'payer',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '收款人',
    key: 'payee',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '备注',
    key: 'remarks',
    width: 150,
    ellipsis: { tooltip: true }
  }
];

// 可编辑表格列

/** 付款计划操作列（显式标注列类型，避免 fixed 宽化为 string、render row 隐式 any） */
const planActionColumn: DataTableColumns<PaymentPlanItem>[number] = {
  title: '操作',
  key: 'actions',
  width: 150,
  fixed: 'right',
  render(row: PaymentPlanItem) {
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
              onClick: () => handleEditPlan(row)
            },
            { default: () => '编辑' }
          ),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDeletePlan(row.id)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
              default: () => '确定删除该计划？'
            }
          )
        ]
      }
    );
  }
};

/** 带操作列的付款计划表格列 */
const planColumnsWithActions = computed<DataTableColumns<PaymentPlanItem>>(() => {
  if (!props.editable) return planColumns;

  return [...planColumns, planActionColumn];
});

/** 付款记录操作列（显式标注列类型，避免 fixed 宽化为 string、render row 隐式 any） */
const recordActionColumn: DataTableColumns<PaymentRecord>[number] = {
  title: '操作',
  key: 'actions',
  width: 120,
  fixed: 'right',
  render(row: PaymentRecord) {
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
              onClick: () => handleEditRecord(row)
            },
            { default: () => '编辑' }
          ),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDeleteRecord(row.id)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
              default: () => '确定删除该记录？'
            }
          )
        ]
      }
    );
  }
};

/** 带操作列的付款记录表格列 */
const recordColumnsWithActions = computed<DataTableColumns<PaymentRecord>>(() => {
  if (!props.editable) return recordColumns;

  return [...recordColumns, recordActionColumn];
});

// 方法定义

/** 格式化金额 */
function formatMoney(amount: number): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency: 'CNY',
    minimumFractionDigits: 2
  }).format(amount);
}

/** 打开新增付款计划抽屉 */
function openAddPlanDrawer(): void {
  editingId.value = null;
  drawerTitle.value = '添加付款计划';
  drawerType.value = 'plan';
  planForm.value = {
    batchNo: props.paymentPlanList?.length ?? 0,
    sequenceNo: (props.paymentPlanList?.length ?? 0) + 1,
    ratio: 0,
    amount: 0,
    condition: '',
    paymentMethod: '',
    acceptanceStandard: '',
    taskTime: '',
    remarks: ''
  };
  drawerVisible.value = true;
}

/** 打开新增付款记录抽屉 */
function openAddRecordDrawer(): void {
  editingId.value = null;
  drawerTitle.value = '添加付款记录';
  drawerType.value = 'record';
  recordForm.value = {
    amount: 0,
    paymentTime: Date.now(),
    paymentMethod: '',
    payer: '',
    payee: '',
    remarks: ''
  };
  drawerVisible.value = true;
}

/**
 * 暴露给父层（详情页顶部「快捷操作」下拉，需求4）
 * <script setup> 默认全封闭，父层拿不到任何内部方法，必须显式 defineExpose；
 * 只暴露这一个开抽屉的入口，其余增删改仍是组件内部的事。
 */
defineExpose({ openAddRecordDrawer });

/** 编辑付款计划 */
function handleEditPlan(row: PaymentPlanItem): void {
  editingId.value = row.id ?? null;
  drawerTitle.value = '编辑付款计划';
  drawerType.value = 'plan';
  planForm.value = { ...row };
  drawerVisible.value = true;
}

/** 编辑付款记录 */
function handleEditRecord(row: PaymentRecord): void {
  editingId.value = row.id ?? null;
  drawerTitle.value = '编辑付款记录';
  drawerType.value = 'record';
  recordForm.value = {
    ...row,
    paymentTime: row.paymentTime ? new Date(row.paymentTime).getTime() : Date.now()
  };
  drawerVisible.value = true;
}

/** 提交付款计划表单 */
async function handleSubmitPlan(): Promise<void> {
  if (!props.contractData?.id) {
    message.warning('缺少合同ID');
    return;
  }

  loading.value = true;

  try {
    const submitData = {
      ...planForm.value,
      contractId: props.contractData.id
    };

    if (editingId.value) {
      (submitData as { id: string }).id = editingId.value;
    }

    await savePaymentPlan(submitData as PaymentPlanItem & { contractId: string });

    message.success(editingId.value ? '更新成功' : '添加成功');
    drawerVisible.value = false;
    emit('refresh');
  } catch (error) {
    console.error('保存付款计划失败:', error);
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

/** 提交付款记录表单 */
async function handleSubmitRecord(): Promise<void> {
  if (!props.contractData?.id) {
    message.warning('缺少合同ID');
    return;
  }

  loading.value = true;

  try {
    const submitData: PaymentRecord = {
      ...recordForm.value,
      contractId: props.contractData.id,
      paymentTime: recordForm.value.paymentTime ? new Date(recordForm.value.paymentTime).toISOString() : undefined
    };

    if (editingId.value) {
      submitData.id = editingId.value;
    }

    await addPaymentRecord(submitData);

    message.success(editingId.value ? '更新成功' : '添加成功');
    drawerVisible.value = false;
    emit('refresh');
  } catch (error) {
    console.error('保存付款记录失败:', error);
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

/** 删除付款计划 */
async function handleDeletePlan(id?: string): Promise<void> {
  if (!id) return;

  loading.value = true;

  try {
    await deletePaymentPlan(id);
    message.success('删除成功');
    emit('refresh');
  } catch (error) {
    console.error('删除付款计划失败:', error);
    message.error('删除失败');
  } finally {
    loading.value = false;
  }
}

/** 删除付款记录 */
async function handleDeleteRecord(id?: string): Promise<void> {
  if (!id) return;

  loading.value = true;

  try {
    await deletePaymentRecord(id);
    message.success('删除成功');
    emit('refresh');
  } catch (error) {
    console.error('删除付款记录失败:', error);
    message.error('删除失败');
  } finally {
    loading.value = false;
  }
}

/** 确认收款 */
function handleConfirmPayment(plan: PaymentPlanItem): void {
  // 打开付款记录抽屉，关联该计划
  openAddRecordDrawer();
}

const formatDiff = (diff: number) => {
  return Math.abs(diff);
};
</script>

<template>
  <!--
    需求5（20261105-chenweihua）：统计卡片与「计划 vs 实际对比」外提到「收付款管理」卡片上方常驻，
    不再是藏在第三个子页签里。组件因此是多根节点（fragment）：父层只传 props 和已声明的 refresh 事件，
    没有 class/style 之类的透传属性，不存在「attrs 无法自动继承」的告警，模板 ref 拿 expose 也不受影响。
  -->
  <NGrid :cols="4" :x-gap="16" :y-gap="16">
    <NGi>
      <NCard size="small" class="stat-card">
        <div class="stat-content">
          <div class="stat-icon primary">
            <NIcon :component="CashOutline" :size="24" aria-hidden="true" />
          </div>
          <div class="stat-info">
            <div class="stat-label">应收金额</div>
            <div class="stat-value primary">{{ formatMoney(totalAmount) }}</div>
          </div>
        </div>
      </NCard>
    </NGi>

    <NGi>
      <NCard size="small" class="stat-card">
        <div class="stat-content">
          <div class="stat-icon success">
            <NIcon :component="CashOutline" :size="24" aria-hidden="true" />
          </div>
          <div class="stat-info">
            <div class="stat-label">已收金额</div>
            <div class="stat-value success">{{ formatMoney(receivedAmount) }}</div>
            <NProgress
              type="line"
              :percentage="receivedProgress"
              :show-indicator="false"
              :height="6"
              fill-color="#67c23a"
              style="margin-top: 4px"
            />
          </div>
        </div>
      </NCard>
    </NGi>

    <NGi>
      <NCard size="small" class="stat-card">
        <div class="stat-content">
          <div class="stat-icon warning">
            <NIcon :component="TimeOutline" :size="24" aria-hidden="true" />
          </div>
          <div class="stat-info">
            <div class="stat-label">待收金额</div>
            <div class="stat-value warning">{{ formatMoney(pendingAmount) }}</div>
          </div>
        </div>
      </NCard>
    </NGi>

    <NGi>
      <NCard size="small" class="stat-card" :class="{ 'overdue-card': overdueAmount > 0 }">
        <div class="stat-content">
          <div class="stat-icon error">
            <NIcon :component="AlertCircleOutline" :size="24" aria-hidden="true" />
          </div>
          <div class="stat-info">
            <div class="stat-label">已逾期金额</div>
            <div class="stat-value error">{{ formatMoney(overdueAmount) }}</div>
          </div>
        </div>
      </NCard>
    </NGi>
  </NGrid>

  <!-- 计划vs实际对比 -->
  <div class="comparison-section">
    <div class="section-title">计划 vs 实际对比</div>

    <div v-if="planVsActualList.length > 0" class="comparison-list">
      <div v-for="item in planVsActualList" :key="item.id" class="comparison-item">
        <div class="comparison-header">
          <span class="batch-label">第 {{ item.sequenceNo }} 批次</span>
          <NTag :type="item.status === '1' ? 'success' : item.status === '2' ? 'error' : 'warning'" size="small" round>
            {{ item.status === '1' ? '已完成' : item.status === '2' ? '已逾期' : '待付款' }}
          </NTag>
        </div>

        <div class="comparison-amounts">
          <div class="amount-item">
            <span class="amount-label">计划金额</span>
            <span class="amount-value">{{ formatMoney(item.planAmount) }}</span>
          </div>
          <div class="amount-item">
            <span class="amount-label">已付金额</span>
            <span class="amount-value success">{{ formatMoney(item.actualAmount) }}</span>
          </div>
          <div class="amount-item">
            <span class="amount-label">差额</span>
            <span class="amount-value" :class="[item.diff > 0 ? 'warning' : 'success']">
              {{ item.diff > 0 ? '-' : '+' }}{{ formatDiff(item.diff) }}
            </span>
          </div>
        </div>

        <div class="comparison-progress">
          <NProgress
            type="line"
            :percentage="Math.min(item.progress, 100)"
            indicator-text-color="#67c23a"
            fill-color="#67c23a"
            :height="8"
          />
          <span class="progress-text">{{ item.progress }}%</span>
        </div>
      </div>
    </div>

    <NEmpty v-else description="暂无计划数据" size="small" />
  </div>

  <NCard title="收付款管理" :bordered="false" size="small">
    <NTabs v-model:value="currentTab" type="card" animated>
      <!-- 付款计划 Tab -->
      <NTabPane name="plan" tab="付款计划">
        <div class="tab-toolbar">
          <NButton v-if="editable" type="primary" size="small" @click="openAddPlanDrawer">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            添加计划
          </NButton>
        </div>

        <NDataTable
          :columns="planColumnsWithActions"
          :data="paymentPlanList ?? []"
          :pagination="false"
          size="small"
          :row-key="(row: PaymentPlanItem) => row.id || Math.random()"
          striped
        />

        <NEmpty v-if="!paymentPlanList?.length" description="暂无付款计划" size="small" style="margin-top: 16px" />
      </NTabPane>

      <!-- 付款记录 Tab -->
      <NTabPane name="record" tab="付款记录">
        <div class="tab-toolbar">
          <NButton v-if="editable" type="primary" size="small" @click="openAddRecordDrawer">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            添加记录
          </NButton>
        </div>

        <NDataTable
          :columns="recordColumnsWithActions"
          :data="paymentRecordList ?? []"
          :pagination="false"
          size="small"
          :row-key="(row: PaymentRecord) => row.id || Math.random()"
          striped
        />

        <NEmpty v-if="!paymentRecordList?.length" description="暂无付款记录" size="small" style="margin-top: 16px" />
      </NTabPane>
    </NTabs>

    <!-- 抽屉表单 -->
    <NDrawer v-model:show="drawerVisible" :width="480" placement="right">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <span>{{ drawerTitle }}</span>
        </template>

        <!-- 付款计划表单 -->
        <NForm
          v-if="drawerType === 'plan'"
          :model="planForm"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="总批次" path="batchNo">
            <NInputNumber v-model:value="planForm.batchNo" :min="1" placeholder="请输入总批次" style="width: 100%" />
          </NFormItem>

          <NFormItem label="第几批次" path="sequenceNo">
            <NInputNumber
              v-model:value="planForm.sequenceNo"
              :min="1"
              placeholder="请输入第几批次"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="付款比例 (%)" path="ratio">
            <NInputNumber
              v-model:value="planForm.ratio"
              :min="0"
              :max="100"
              :precision="2"
              placeholder="请输入付款比例"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="付款金额" path="amount">
            <NInputNumber
              v-model:value="planForm.amount"
              :min="0"
              :precision="2"
              placeholder="请输入付款金额"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="付款条件" path="condition">
            <NInput v-model:value="planForm.condition" type="textarea" placeholder="请输入付款条件" :rows="2" />
          </NFormItem>

          <NFormItem label="付款方式" path="paymentMethod">
            <NSelect
              v-model:value="planForm.paymentMethod"
              :options="PAYMENT_METHOD_OPTIONS"
              placeholder="请选择付款方式"
            />
          </NFormItem>

          <NFormItem label="验收标准" path="acceptanceStandard">
            <NInput
              v-model:value="planForm.acceptanceStandard"
              type="textarea"
              placeholder="请输入验收标准"
              :rows="2"
            />
          </NFormItem>

          <NFormItem label="计划时间" path="taskTime">
            <NDatePicker
              v-model:value="planTaskTimePicker"
              type="date"
              placeholder="请选择计划时间"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="备注" path="remarks">
            <NInput v-model:value="planForm.remarks" type="textarea" placeholder="请输入备注" :rows="3" />
          </NFormItem>
        </NForm>

        <!-- 付款记录表单 -->
        <NForm v-else :model="recordForm" label-placement="top" require-mark-placement="right-hanging">
          <NFormItem label="付款金额" path="amount">
            <NInputNumber
              v-model:value="recordForm.amount"
              :min="0"
              :precision="2"
              placeholder="请输入付款金额"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="付款时间" path="paymentTime">
            <NDatePicker
              v-model:value="recordPaymentTimePicker"
              type="datetime"
              placeholder="请选择付款时间"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="付款方式" path="paymentMethod">
            <NSelect
              v-model:value="recordForm.paymentMethod"
              :options="PAYMENT_METHOD_OPTIONS"
              placeholder="请选择付款方式"
            />
          </NFormItem>

          <NFormItem label="付款人" path="payer">
            <NInput v-model:value="recordForm.payer" placeholder="请输入付款人" />
          </NFormItem>

          <NFormItem label="收款人" path="payee">
            <NInput v-model:value="recordForm.payee" placeholder="请输入收款人" />
          </NFormItem>

          <NFormItem label="备注" path="remarks">
            <NInput v-model:value="recordForm.remarks" type="textarea" placeholder="请输入备注" :rows="3" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="loading"
              @click="drawerType === 'plan' ? handleSubmitPlan() : handleSubmitRecord()"
            >
              确定
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </NCard>
</template>

<style scoped>
.tab-toolbar {
  margin-bottom: 12px;
}

.stat-card {
  background: linear-gradient(135deg, #f5f7fa 0%, #ffffff 100%);
}

.stat-card.overdue-card {
  background: linear-gradient(135deg, #fff5f5 0%, #ffffff 100%);
  border: 1px solid #ffcccc;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  flex-shrink: 0;
}

.stat-icon.primary {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.stat-icon.success {
  background: #f0f9eb;
  color: #67c23a;
}

.stat-icon.warning {
  background: #fdf6ec;
  color: #e6a23c;
}

.stat-icon.error {
  background: #fef0f0;
  color: #f56c6c;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.stat-value {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.3;
}

.stat-value.primary {
  color: var(--text-1);
}

.stat-value.success {
  color: #67c23a;
}

.stat-value.warning {
  color: #e6a23c;
}

.stat-value.error {
  color: #f56c6c;
}

/*
 * 需求5：这块从「收付款统计」子页签里外提到了统计网格与「收付款管理」卡片之间，
 * 原本只有 margin-top（它在页签内是首个元素，下方不需要留白），现在上下都得有间距，
 * 否则「计划 vs 实际对比」的列表会贴死在下一张卡片上。
 */
.comparison-section {
  margin: 16px 0;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 16px;
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}

.comparison-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.comparison-item {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 16px;
}

.comparison-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.batch-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.comparison-amounts {
  display: flex;
  justify-content: space-between;
  margin-bottom: 12px;
}

.amount-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.amount-label {
  font-size: 12px;
  color: var(--text-3);
}

.amount-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.amount-value.success {
  color: #67c23a;
}

.amount-value.warning {
  color: #e6a23c;
}

.comparison-progress {
  display: flex;
  align-items: center;
  gap: 12px;
}

.comparison-progress :deep(.n-progress) {
  flex: 1;
}

.progress-text {
  font-size: 12px;
  color: #67c23a;
  font-weight: 600;
  min-width: 40px;
  text-align: right;
}
</style>
