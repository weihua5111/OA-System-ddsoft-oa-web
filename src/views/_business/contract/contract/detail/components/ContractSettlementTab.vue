<script setup lang="ts">
/**
 * 合同结算管理组件
 *
 * 功能说明：
 * 1. 结算统计展示
 * 2. 结算申请
 * 3. 结算记录列表
 * 4. 结算详情查看
 *
 * 20261104-chenweihua 数据来源切换说明：
 * 列表、统计、新增、删除、提交审批全部直连 /system/contract/settlement 真实接口，
 * 组件内不再保留写死数据、setTimeout 假延迟、自造 st_1 主键，也不再按可见行 reduce 自算统计
 * （前端 reduce 只覆盖当前页，与服务端「已结算=已通过/已完成、待结算=草稿/待审」的口径必然对不上）。
 * 后端未提供结算审批接口（api.ts 只有 submitSettlement），故本组件不提供「审核」入口，避免假按钮。
 */
import { computed, h, ref, watch } from 'vue';
import {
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
  NPopconfirm,
  NProgress,
  NRadio,
  NRadioGroup,
  NSelect,
  NSkeleton,
  NSpace,
  NStep,
  NSteps,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormRules } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  ArrowUndoOutline,
  CheckmarkCircleOutline,
  ReceiptOutline,
  RefreshOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
// 20261104-chenweihua 改用后端接口的真实返回类型 ContractSettlementItem / ContractSettlementStats；
// SettlementItem 仅用于给详情抽屉的可选展示块（附件、审批节点、关联信息）取字段定义，不再作为数据来源类型。
import type {
  ContractSettlementItem,
  ContractSettlementStats,
  PaymentPlanItem,
  SettlementFormData,
  SettlementItem
} from '../../types';
import { SETTLEMENT_METHOD_OPTIONS, SETTLEMENT_STATUS_MAP, SETTLEMENT_TYPE_MAP } from '../../types';
// 20261104-chenweihua 真实结算接口（api.ts 未提供结算审批接口，故此处只到 submitSettlement 为止）
import {
  deleteSettlement,
  fetchSettlementList,
  fetchSettlementStats,
  saveSettlement,
  submitSettlement
} from '../../api';

const props = withDefaults(defineProps<Props>(), {
  paymentPlans: () => [],
  canApply: true
});

/**
 * 20261104-chenweihua 统计兜底形状：四个金额与后端 stats 接口字段一一对应，
 * 仅在 contractId 为空时用于清空展示，不参与任何计算。
 */
const EMPTY_STATS: ContractSettlementStats = {
  totalAmount: 0,
  settledAmount: 0,
  pendingAmount: 0,
  unsettledAmount: 0
};

/**
 * 20261104-chenweihua 表格与详情抽屉的行类型 = 后端下发字段 + 详情抽屉既有展示块的可选扩展。
 * 后端 ContractSettlementItem 不含备注/附件/审批节点/关联付款计划/关联发票，
 * 模板这几块保留但按 types.ts 既有定义声明为可选：字段缺失即整块隐藏，不参与金额计算。
 */
type SettlementRow = ContractSettlementItem &
  Pick<SettlementItem, 'remark'> &
  Partial<Pick<SettlementItem, 'attachments' | 'approvalNodes' | 'relatedPaymentPlanId' | 'relatedInvoiceId'>>;

/**
 * 20261104-chenweihua 新增结算的提交体：
 * id（后端雪花ID）、statusName（后端派生的状态中文名）、settlementNo（后端生成的 JS+日期+序号）、
 * applicantName（后端按登录态写入）一律不由前端提交。
 * 尤其不能给 id 传空串——后端多半按「id 非空」判定走更新分支，故这里让字段整体不出现在请求体里，
 * 调用 saveSettlement 时按接口签名收窄一次断言即可，不做任何自编主键/单号。
 */
type SettlementSaveBody = Omit<ContractSettlementItem, 'id' | 'statusName' | 'settlementNo' | 'applicantName'> &
  Pick<SettlementItem, 'remark' | 'relatedPaymentPlanId' | 'relatedInvoiceId'>;

// 20261105-chenweihua contractAmount 由「必填」改为「可选」，消除控制台
// [Vue warn]: Missing required prop 存量告警（联调实测：合同详情 26 个 Tab 遍历共 28 条）。
// 根因：detail/index.vue 用通用 <component :is> 渲染所有 Tab，只透传 contractId，本字段父层永远不传。
// Vue 报警的判据是 required && isAbsent —— 只看「属性有没有被传入」，不看值
// （取证 node_modules/@vue/runtime-core/dist/runtime-core.cjs.js:5247），改可选是唯一干净的修法。
// 本字段全文只有一处用法（结算金额输入框的 :max）：不传时 NInputNumber 的 max 为 undefined，
// 即「不限上限」，与改前实际运行结果一致，行为零变化。
// 注意：不要在 detail/index.vue 的通用分支里补 :contract-amount —— 该分支服务所有 Tab，
// 多数 Tab 没声明这个 prop，会原样落到组件根元素变成多余的 attribute。
interface Props {
  /** 合同ID */
  contractId: string;
  /** 合同总金额（父层未传，仅用作结算金额上限） */
  contractAmount?: number;
  /** 付款计划列表（用于关联） */
  paymentPlans?: PaymentPlanItem[];
  /** 是否可申请结算 */
  canApply?: boolean;
}

// 20261104-chenweihua 删除 apply/approve/recall/refresh 四个 emit：
// 结算的增删改查与刷新全部在本组件内直连接口完成，父组件 detail/index.vue 只传 contractId，
// 原来靠 emit 把动作抛给父级「假装处理」，是这条链路一直拿不到真实数据的根因。

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const message = useMessage();

/** 结算列表：来自 fetchSettlementList，组件内自持，不再由父级透传假数据 */
const list = ref<SettlementRow[]>([]);

/** 结算统计：来自 fetchSettlementStats，四个数全部由服务端算好 */
const stats = ref<ContractSettlementStats>({ ...EMPTY_STATS });

/** 列表请求加载态 */
const listLoading = ref(false);

/** 统计请求加载态 */
const statsLoading = ref(false);

/** 模板既有的 loading：两个请求任一在途即为真，保证列表与统计都有加载反馈 */
const loading = computed(() => listLoading.value || statsLoading.value);

// 计算属性 - 替换模板中的toFixed方法调用
const settlementPercentDisplay = computed(() => `${statsComputed.value.settlementPercent.toFixed(1)}%`);

/**
 * 结算统计展示值
 * 20261104-chenweihua 四个金额一律直取后端 stats 接口返回值，
 * 原先这里用 totalAmount - settledAmount - pendingAmount 反推未结金额（还夹了 Math.max 兜底），
 * 等于用前端口径覆盖服务端口径，已连同列表 reduce 的算法一起删除；
 * 仅保留 settlementPercent 一个纯展示用比例（settled/total，两个数都来自服务端）。
 */
const statsComputed = computed(() => {
  const { totalAmount, settledAmount, pendingAmount, unsettledAmount } = stats.value;
  return {
    totalAmount,
    settledAmount,
    pendingAmount,
    unsettledAmount,
    settlementPercent: totalAmount > 0 ? (settledAmount / totalAmount) * 100 : 0
  };
});

/**
 * 20261104-chenweihua 拉列表。
 * 成功判据是 res.code === '0'（ApiResult 信封由 api.ts 统一补齐），失败弹后端 message。
 * 所有 id 运行时都是字符串（雪花ID），不做 Number() 转换、不用数组下标当 key。
 */
async function loadList(): Promise<void> {
  if (!props.contractId) return;

  listLoading.value = true;
  try {
    const res = await fetchSettlementList(props.contractId);
    if (res.code === '0') {
      list.value = res.data;
    } else {
      list.value = [];
      message.error(res.message || '获取结算列表失败');
    }
  } finally {
    listLoading.value = false;
  }
}

/** 20261104-chenweihua 拉统计：口径（已结算=已通过/已完成，待结算=草稿/待审）只在服务端一处定义 */
async function loadStats(): Promise<void> {
  if (!props.contractId) return;

  statsLoading.value = true;
  try {
    const res = await fetchSettlementStats(props.contractId);
    if (res.code === '0') {
      stats.value = res.data;
    } else {
      stats.value = { ...EMPTY_STATS };
      message.error(res.message || '获取结算统计失败');
    }
  } finally {
    statsLoading.value = false;
  }
}

/** 20261104-chenweihua 列表与统计并发重拉：首次加载、手动刷新、任一写操作成功后共用同一入口，两处数据同源同刻 */
function loadAll(): Promise<unknown[]> {
  return Promise.all([loadList(), loadStats()]);
}

/**
 * 20261104-chenweihua 挂载即拉、contractId 变化即重拉、为空不发请求（并清掉上一个合同的数据）。
 * immediate 覆盖首次挂载，省掉再写一个 onMounted 重复判空。
 */
watch(
  () => props.contractId,
  id => {
    if (!id) {
      list.value = [];
      stats.value = { ...EMPTY_STATS };
      return;
    }
    void loadAll();
  },
  { immediate: true }
);

/** 表格列定义 */
const columns: DataTableColumns<SettlementRow> = [
  {
    title: '结算编号',
    key: 'settlementNo',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '结算类型',
    key: 'settlementType',
    width: 100,
    align: 'center',
    render(row) {
      const typeInfo = SETTLEMENT_TYPE_MAP[row.settlementType] || SETTLEMENT_TYPE_MAP.partial;
      return h(
        NTag,
        {
          size: 'small',
          type: 'default',
          bordered: false
        },
        { default: () => typeInfo.label }
      );
    }
  },
  {
    title: '结算金额',
    key: 'amount',
    width: 130,
    align: 'right',
    render(row) {
      return row.amount ? `￥${row.amount.toLocaleString(getLocale())}` : '-';
    }
  },
  {
    title: '结算日期',
    key: 'settlementDate',
    width: 120,
    render(row) {
      return row.settlementDate ? row.settlementDate.substring(0, 10) : '-';
    }
  },
  {
    title: '结算方式',
    key: 'settlementMethod',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      const method = SETTLEMENT_METHOD_OPTIONS.find(m => m.value === row.settlementMethod);
      return method?.label || row.settlementMethod || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
    render(row) {
      // 20261104-chenweihua 状态文案直接用后端下发的派生字段 statusName，
      // 本地 SETTLEMENT_STATUS_MAP 只用来取标签颜色并兜底（后端万一没给中文名）。
      const statusInfo = SETTLEMENT_STATUS_MAP[row.status] || SETTLEMENT_STATUS_MAP.draft;
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => row.statusName || statusInfo.label }
      );
    }
  },
  {
    title: '申请人',
    key: 'applicantName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '申请时间',
    key: 'applyTime',
    width: 160,
    render(row) {
      return row.applyTime ? row.applyTime.substring(0, 19).replace('T', ' ') : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      // 查看详情
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => openDetailDrawer(row)
          },
          { default: () => '详情' }
        )
      );

      // 20261104-chenweihua 移除「审核」入口：api.ts 未提供结算审批接口（只有 submitSettlement），
      // 原按钮只 emit('approve') 给父组件、父组件无人处理，是点了没反应的假交互，故按现有能力只保留「提交」。
      // 同理移除原「撤回」：后端没有撤回接口，草稿可编辑期直接删除即可。

      // 提交（仅草稿：draft -> pending 必须走 submitSettlement 专用接口，
      // 绝不用 saveSettlement 改 status 假装状态流转）
      if (row.status === 'draft') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleSubmit(row)
            },
            { default: () => '提交' }
          )
        );
      }

      // 删除（仅草稿状态，真实调用 deleteSettlement）
      if (row.status === 'draft') {
        actions.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
              default: () => '确定删除该结算单？'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const detailDrawerLoading = ref(false);
const currentSettlement = ref<SettlementRow | null>(null);

/** 申请表单抽屉 */
const applyDrawerVisible = ref(false);
const applyFormRef = ref();
const applyFormLoading = ref(false);

/** 申请表单数据 */
const applyFormData = ref<SettlementFormData>({
  settlementType: 'partial',
  amount: 0,
  taxRate: 0,
  settlementDate: Date.now(),
  settlementMethod: 'bank_transfer',
  basis: '',
  relatedPaymentPlanId: '',
  relatedInvoiceId: '',
  remark: ''
});

/** 表单验证规则 */
const formRules: FormRules = {
  amount: {
    required: true,
    type: 'number',
    message: '请输入结算金额',
    trigger: ['blur', 'input']
  },
  settlementDate: {
    required: true,
    type: 'number',
    message: '请选择结算日期',
    trigger: ['blur', 'change']
  },
  settlementMethod: {
    required: true,
    message: '请选择结算方式',
    trigger: ['blur', 'change']
  }
};

/** 税率选项 */
const taxRateOptions = [
  { label: '0%', value: 0 },
  { label: '3%', value: 3 },
  { label: '6%', value: 6 },
  { label: '9%', value: 9 },
  { label: '13%', value: 13 }
];

/** 付款计划选项 */
const paymentPlanOptions = computed(() => {
  return (props.paymentPlans || []).map(plan => ({
    label: `第${plan.sequenceNo}期 - ${plan.condition || ''} (￥${plan.amount?.toLocaleString(getLocale()) || 0})`,
    value: plan.id || ''
  }));
});

/** 税额计算 */
const taxAmount = computed(() => {
  const { amount, taxRate } = applyFormData.value;
  if (!amount || !taxRate) return 0;
  return amount * (taxRate / 100);
});

/** 打开详情抽屉 */
function openDetailDrawer(item: SettlementRow) {
  currentSettlement.value = item;
  detailDrawerVisible.value = true;
}

/** 关闭详情抽屉 */
function closeDetailDrawer() {
  detailDrawerVisible.value = false;
  currentSettlement.value = null;
}

/** 打开申请抽屉 */
function openApplyDrawer() {
  // 重置表单
  applyFormData.value = {
    settlementType: 'partial',
    amount: 0,
    taxRate: 0,
    settlementDate: Date.now(),
    settlementMethod: 'bank_transfer',
    basis: '',
    relatedPaymentPlanId: '',
    relatedInvoiceId: '',
    remark: ''
  };
  applyDrawerVisible.value = true;
}

/** 关闭申请抽屉 */
function closeApplyDrawer() {
  applyDrawerVisible.value = false;
}

/**
 * 20261104-chenweihua 毫秒时间戳 -> 后端严格解析的 'yyyy-MM-dd'。
 * 必须手动取本地时区的年/月/日拼串：toISOString() 按 UTC 输出，东八区会整体偏一天，
 * 且带 T/Z 的格式后端日期解析器直接 400。
 * （反向回填控件用 new Date(后端串.replace(/-/g, '/')).getTime()，避免 Safari/IE 解析失败，
 * 本组件当前只有新增、没有编辑回填，故暂不需要。）
 */
function toYmd(ts: number): string {
  const d = new Date(ts);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/**
 * 提交结算申请（真实调用 saveSettlement）
 * 20261104-chenweihua 提交体只带后端认识的字段：
 * - 不提交 id / settlementNo / statusName / applicantName，全部由后端生成或派生；
 * - 新增固定 status = 'draft'，后续 draft -> pending 走 submitSettlement 专用接口；
 * - settlementDate 控件里是毫秒时间戳，提交前转成 'yyyy-MM-dd'；
 * - taxAmount 后端不重算，按 金额 × 税率 提交并收敛到两位小数（与 BigDecimal scale 对齐）。
 */
async function handleSubmitApply() {
  if (!props.contractId) {
    message.warning('缺少合同ID');
    return;
  }

  const dateTs = applyFormData.value.settlementDate;
  if (!dateTs) {
    message.warning('请选择结算日期');
    return;
  }

  const body: SettlementSaveBody = {
    contractId: props.contractId,
    settlementType: applyFormData.value.settlementType,
    amount: applyFormData.value.amount ?? 0,
    taxRate: applyFormData.value.taxRate ?? 0,
    taxAmount: Math.round(taxAmount.value * 100) / 100,
    settlementDate: toYmd(dateTs),
    settlementMethod: applyFormData.value.settlementMethod ?? '',
    basis: applyFormData.value.basis ?? '',
    remark: applyFormData.value.remark ?? '',
    relatedPaymentPlanId: applyFormData.value.relatedPaymentPlanId,
    relatedInvoiceId: applyFormData.value.relatedInvoiceId,
    status: 'draft'
  };

  applyFormLoading.value = true;

  try {
    // SettlementSaveBody 刻意不含后端生成字段，调用处按接口签名收窄一次断言
    const res = await saveSettlement(body as ContractSettlementItem);
    if (res.code === '0') {
      message.success('结算申请提交成功');
      closeApplyDrawer();
      await loadAll();
    } else {
      message.error(res.message || '提交失败');
    }
  } finally {
    applyFormLoading.value = false;
  }
}

/**
 * 提交审批（草稿 -> 待审批）
 * 20261104-chenweihua 走 submitSettlement 专用接口，由服务端校验状态并流转，
 * 不用 saveSettlement 改 status 假装流转；id 全程按字符串传递。
 */
async function handleSubmit(row: SettlementRow) {
  listLoading.value = true;
  try {
    const res = await submitSettlement(row.id);
    if (res.code === '0') {
      message.success('已提交审批');
      await loadAll();
    } else {
      message.error(res.message || '提交审批失败');
    }
  } finally {
    listLoading.value = false;
  }
}

/** 删除结算单（真实调用 deleteSettlement，成功后列表与统计一起重拉） */
async function handleDelete(row: SettlementRow) {
  listLoading.value = true;
  try {
    const res = await deleteSettlement(row.id);
    if (res.code === '0') {
      message.success('删除成功');
      await loadAll();
    } else {
      message.error(res.message || '删除失败');
    }
  } finally {
    listLoading.value = false;
  }
}

/** 刷新数据：20261104-chenweihua 直连接口重拉列表与统计，不再只 emit 一个无人处理的事件 */
function handleRefresh() {
  return loadAll();
}

/** 格式化金额 */
function formatAmount(value: number | undefined): string {
  if (!value && value !== 0) return '-';
  return `￥${value.toLocaleString(getLocale())}`;
}
</script>

<template>
  <div class="contract-settlement-tab">
    <!-- 结算统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard class="stat-card stat-total">
          <div class="stat-content">
            <div class="stat-label">合同总金额</div>
            <div class="stat-value">{{ formatAmount(statsComputed.totalAmount) }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="ReceiptOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-settled">
          <div class="stat-content">
            <div class="stat-label">已结金额</div>
            <div class="stat-value success">{{ formatAmount(statsComputed.settledAmount) }}</div>
            <NProgress
              v-if="statsComputed.totalAmount > 0"
              type="line"
              :percentage="statsComputed.settlementPercent"
              :height="6"
              :border-radius="3"
              :fill-border-radius="3"
              color="#67c23a"
              rail-color="#e6f7ff"
              :show-indicator="false"
              class="stat-progress"
            />
            <div class="stat-percent">{{ settlementPercentDisplay }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="CheckmarkCircleOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-pending">
          <div class="stat-content">
            <div class="stat-label">待结金额</div>
            <div class="stat-value warning">{{ formatAmount(statsComputed.pendingAmount) }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="ArrowUndoOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-unsettled">
          <div class="stat-content">
            <div class="stat-label">未结金额</div>
            <div class="stat-value danger">{{ formatAmount(statsComputed.unsettledAmount) }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="RefreshOutline" :size="32" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <div class="action-bar">
      <div class="action-left">
        <NText depth="3">共 {{ list.length }} 条结算记录</NText>
      </div>
      <div class="action-right">
        <NButton size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton v-if="canApply" size="small" type="primary" @click="openApplyDrawer">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          申请结算
        </NButton>
      </div>
    </div>

    <!-- 结算记录列表 -->
    <NCard :bordered="false" class="list-card">
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="list"
          :pagination="false"
          :row-key="(row: SettlementRow) => row.id"
          striped
          size="small"
        />

        <NEmpty v-if="list.length === 0 && !loading" description="暂无结算记录" />
      </NSpin>
    </NCard>

    <!-- 详情抽屉 -->
    <NDrawer
      v-model:show="detailDrawerVisible"
      :width="560"
      placement="right"
      @update:show="(val: boolean) => !val && closeDetailDrawer()"
    >
      <NDrawerContent title="结算详情" closable>
        <template v-if="currentSettlement">
          <!-- 基本信息 -->
          <NDescriptions label-placement="left" :column="1" bordered size="small">
            <NDescriptionsItem label="结算编号">
              {{ currentSettlement.settlementNo }}
            </NDescriptionsItem>
            <NDescriptionsItem label="结算类型">
              <NTag
                size="small"
                :type="SETTLEMENT_TYPE_MAP[currentSettlement.settlementType]?.color === '#0088fe' ? 'info' : 'warning'"
                round
              >
                {{ SETTLEMENT_TYPE_MAP[currentSettlement.settlementType]?.label || '-' }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="结算金额">
              <span class="amount-text">￥{{ formatNumber(currentSettlement.amount) }}</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="税率">
              {{ currentSettlement.taxRate !== undefined ? `${currentSettlement.taxRate}%` : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="税额">
              {{ currentSettlement.taxAmount ? `￥${formatNumber(currentSettlement.taxAmount)}` : '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="结算日期">
              {{ currentSettlement.settlementDate?.substring(0, 10) || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="结算方式">
              {{
                SETTLEMENT_METHOD_OPTIONS.find(m => m.value === currentSettlement?.settlementMethod)?.label ||
                currentSettlement.settlementMethod ||
                '-'
              }}
            </NDescriptionsItem>
            <NDescriptionsItem label="状态">
              <NTag :type="SETTLEMENT_STATUS_MAP[currentSettlement.status]?.type" size="small" round>
                <!-- 20261104-chenweihua 状态文案优先用后端派生的 statusName，本地字典仅兜底 -->
                {{ currentSettlement.statusName || SETTLEMENT_STATUS_MAP[currentSettlement.status]?.label || '-' }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="申请人">
              {{ currentSettlement.applicantName || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="申请时间">
              {{ currentSettlement.applyTime?.substring(0, 19).replace('T', ' ') || '-' }}
            </NDescriptionsItem>
          </NDescriptions>

          <!-- 结算依据 -->
          <template v-if="currentSettlement.basis">
            <h4 class="section-title">结算依据</h4>
            <NInput :value="currentSettlement.basis" type="textarea" readonly :rows="3" />
          </template>

          <!-- 关联信息 -->
          <template v-if="currentSettlement.relatedPaymentPlanId || currentSettlement.relatedInvoiceId">
            <h4 class="section-title">关联信息</h4>
            <NDescriptions label-placement="left" :column="1" bordered size="small">
              <NDescriptionsItem v-if="currentSettlement.relatedPaymentPlanId" label="关联付款计划">
                {{
                  paymentPlanOptions.find(p => p.value === currentSettlement?.relatedPaymentPlanId)?.label ||
                  currentSettlement.relatedPaymentPlanId
                }}
              </NDescriptionsItem>
              <NDescriptionsItem v-if="currentSettlement.relatedInvoiceId" label="关联发票">
                {{ currentSettlement.relatedInvoiceId }}
              </NDescriptionsItem>
            </NDescriptions>
          </template>

          <!-- 附件列表 -->
          <template v-if="currentSettlement.attachments && currentSettlement.attachments.length > 0">
            <h4 class="section-title">附件</h4>
            <div class="attachment-list">
              <div v-for="(file, index) in currentSettlement.attachments" :key="index" class="attachment-item">
                <NIcon :component="ReceiptOutline" aria-hidden="true" />
                <span class="attachment-name">{{ file.name }}</span>
              </div>
            </div>
          </template>

          <!-- 审批流程 -->
          <template v-if="currentSettlement.approvalNodes && currentSettlement.approvalNodes.length > 0">
            <h4 class="section-title">审批流程</h4>
            <NSteps
              :current="currentSettlement.approvalNodes.findIndex(n => n.status === 'pending')"
              vertical
              size="small"
            >
              <NStep
                v-for="node in currentSettlement.approvalNodes"
                :key="node.id"
                :title="node.name"
                :description="node.approver"
                :status="node.status === 'approved' ? 'process' : node.status === 'rejected' ? 'error' : 'wait'"
              >
                <template v-if="node.comment">
                  <div class="approval-comment">{{ node.comment }}</div>
                </template>
                <template v-if="node.time">
                  <div class="approval-time">{{ node.time.substring(0, 19).replace('T', ' ') }}</div>
                </template>
              </NStep>
            </NSteps>
          </template>

          <!-- 备注 -->
          <template v-if="currentSettlement.remark">
            <h4 class="section-title">备注</h4>
            <NInput :value="currentSettlement.remark" type="textarea" readonly :rows="2" />
          </template>
        </template>

        <template v-else>
          <NSkeleton height="200px" />
        </template>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeDetailDrawer">关闭</NButton>
            <!--
              20261104-chenweihua 原「审核」按钮已移除：api.ts 未提供结算审批接口，
              该按钮只 emit('approve') 且父组件无人处理，属于点了没反应的假入口；
              状态流转入口只保留列表行的「提交」（走 submitSettlement 专用接口）。
            -->
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 申请表单抽屉 -->
    <NDrawer
      v-model:show="applyDrawerVisible"
      :width="480"
      placement="right"
      @update:show="(val: boolean) => !val && closeApplyDrawer()"
    >
      <NDrawerContent title="申请结算" closable>
        <NForm
          ref="applyFormRef"
          :model="applyFormData"
          :rules="formRules"
          label-placement="left"
          label-width="100"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="结算类型" path="settlementType">
            <NRadioGroup v-model:value="applyFormData.settlementType">
              <NRadio value="partial">部分结算</NRadio>
              <NRadio value="final">最终结算</NRadio>
            </NRadioGroup>
          </NFormItem>

          <NFormItem label="结算金额" path="amount">
            <NInputNumber
              v-model:value="applyFormData.amount"
              :min="0"
              :precision="2"
              :max="contractAmount"
              placeholder="请输入结算金额"
              style="width: 100%"
            >
              <template #suffix>元</template>
            </NInputNumber>
          </NFormItem>

          <NFormItem label="税率" path="taxRate">
            <NSelect
              v-model:value="applyFormData.taxRate"
              :options="taxRateOptions"
              placeholder="选择税率"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="税额">
            <NText depth="3">
              {{ taxAmount > 0 ? `￥${formatNumber(taxAmount)}` : '自动计算' }}
            </NText>
          </NFormItem>

          <NFormItem label="结算日期" path="settlementDate">
            <NDatePicker
              v-model:value="applyFormData.settlementDate"
              type="date"
              placeholder="选择结算日期"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="结算方式" path="settlementMethod">
            <NSelect
              v-model:value="applyFormData.settlementMethod"
              :options="SETTLEMENT_METHOD_OPTIONS"
              placeholder="选择结算方式"
              style="width: 100%"
            />
          </NFormItem>

          <NFormItem label="关联付款计划">
            <NSelect
              v-model:value="applyFormData.relatedPaymentPlanId"
              :options="paymentPlanOptions"
              placeholder="选择关联付款计划（可选）"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="关联发票">
            <NInput v-model:value="applyFormData.relatedInvoiceId" placeholder="输入发票编号（可选）" />
          </NFormItem>

          <NFormItem label="结算依据">
            <NInput v-model:value="applyFormData.basis" type="textarea" placeholder="请输入结算依据" :rows="3" />
          </NFormItem>

          <NFormItem label="备注">
            <NInput v-model:value="applyFormData.remark" type="textarea" placeholder="请输入备注信息" :rows="2" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeApplyDrawer">取消</NButton>
            <NButton type="primary" :loading="applyFormLoading" @click="handleSubmitApply">提交申请</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-settlement-tab {
  padding: 16px;
}

/* 统计卡片样式 */
.stats-grid {
  margin-bottom: 16px;
}

/*
 * 需求9：四张统计卡等高。
 * 高度差只来自内容——只有「已结金额」那张多了一条结算进度条 + 百分比，其余三张只到金额行。
 * 而 NGrid 的默认 align-items 是 stretch，每个 NGi 早就被拉到了整行最高格的行高，
 * 只是 NCard 自己没有高度约束，仍按内容高度停着，所以补齐 height: 100% 就够了：
 * 拉伸后的网格项对百分比子元素而言是确定高度，四张卡因此统一到同一高度，无需写死任何 min-height。
 */
.stat-card {
  position: relative;
  overflow: hidden;
  height: 100%;
}

/*
 * 同时修正一处一直失效的选择器：naive-ui v2 内容容器的真实类名是 .n-card-content
 * （详情页实测 DOM 为 <div class="n-card-content" role="none">），原来写的 .n-card__content
 * 匹配不到任何节点，等于「左侧内容 + 右侧图标」的 flex 排版从未生效、图标被挤到文字下面。
 * 本条也不再加 padding: 16px——卡片内边距由 NCard 自身的 --n-padding-* 变量提供，
 * 这里再补一层 padding 会变成双倍内边距。
 */
.stat-card :deep(.n-card-content) {
  display: flex;
  flex: 1;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1);
}

.stat-value.success {
  color: #67c23a;
}

.stat-value.warning {
  color: #e6a23c;
}

.stat-value.danger {
  color: #f56c6c;
}

.stat-progress {
  margin-top: 8px;
  margin-bottom: 4px;
}

.stat-percent {
  font-size: 12px;
  color: #67c23a;
}

.stat-icon {
  opacity: 0.6;
}

.stat-total .stat-icon {
  color: rgb(var(--primary-color));
}

.stat-settled .stat-icon {
  color: #67c23a;
}

.stat-pending .stat-icon {
  color: #e6a23c;
}

.stat-unsettled .stat-icon {
  color: #f56c6c;
}

/* 操作栏 */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-left {
  font-size: 13px;
}

.action-right {
  display: flex;
  gap: 8px;
}

/* 列表卡片 */
.list-card {
  border-radius: 8px;
}

/* 详情抽屉样式 */
.amount-text {
  font-weight: 600;
  color: #67c23a;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin: 20px 0 12px 0;
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}

.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  font-size: 13px;
}

.attachment-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.approval-comment {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
}

.approval-time {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}
</style>
