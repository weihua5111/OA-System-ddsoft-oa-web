<script setup lang="ts">
/**
 * 财务单据详情页（回款单 / 退款单 / 报销单共用）
 *
 * 20261027-chenweihua：原型里这三个详情页是同一套骨架 ——
 * 标题（单号 + 状态标签）/ 基本信息 / 单据动态（时间轴）/ 审批信息 /
 * 动作区（审批通过 · 审批否决 · 编辑单据 · 转他人审批 · 驳回审批），
 * 差别只在「基本信息」有哪些字段、动态区叫什么名字 ——
 * 所以做成一个组件 + 三个入口页，避免三页各写一遍再走样。
 *
 * 20261027-chenweihua：**多级审批流水的缺口**。
 * 原型的动态区能列出「提交 → 1 级审批 → 2 级审批 → 驳回 → 撤销」的全部节点，
 * 但库里只有一张 `fe_crm_approval`（一张单一条审批记录），**没有审批流水表** ——
 * 所以动态区当前只能渲染「已提交」与「审批结果」两条，
 * 页面下方写明多级流水待后端补表（BP 包）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import {
  approveCrmPayment,
  approveCrmRefund,
  approveCrmReimbursement,
  crmApprovalApi,
  crmExpenseApi,
  crmOrderApi,
  crmPaymentApi,
  crmRefundApi,
  crmReimbursementApi,
  submitCrmPayment,
  submitCrmRefund,
  submitCrmReimbursement
} from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import FinanceApproveModal from '@/views/cmrs/finance/components/FinanceApproveModal.vue';
import PaymentFormModal from '@/views/cmrs/finance/components/PaymentFormModal.vue';
import RefundFormModal from '@/views/cmrs/finance/components/RefundFormModal.vue';
import ReimbursementFormModal from '@/views/cmrs/finance/components/ReimbursementFormModal.vue';
import { useFinanceApprove } from '@/views/cmrs/finance/components/useFinanceApprove';
import type { FinanceApproveFn } from '@/views/cmrs/finance/components/useFinanceApprove';
import type { FinanceDocType } from '@/views/cmrs/finance/components/financeDocTypes';
import { PAYMENT_PERMS, REFUND_PERMS, REIMBURSEMENT_PERMS } from '@/views/cmrs/finance/perms';
import { CRM_FINANCE_DOC_STATUS_LABEL, CRM_PAYMENT_METHOD_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmApproval, CrmApprovalAction, CrmPayment, CrmRefund, CrmReimbursement } from '@/types/api/cmrs';

interface Props {
  docType: FinanceDocType;
  docId: string;
}

const props = defineProps<Props>();

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();
const store = useCrmStore();

const loading = ref(false);
const submitting = ref(false);
const payment = ref<CrmPayment | null>(null);
const refund = ref<CrmRefund | null>(null);
const reimbursement = ref<CrmReimbursement | null>(null);
const approval = ref<CrmApproval | null>(null);
const expenseOptions = ref<{ label: string; value: string }[]>([]);
const expenseAmounts = ref<Record<string, number>>({});
const formShow = ref(false);

/** 单据中文名（动态文案用） */
const docName = computed(() => {
  if (props.docType === 'payment') return '回款';
  if (props.docType === 'refund') return '退款';
  return '报销';
});

/** 单据标题（原型是「回款单详情」/「退款单详情」/「报销单详情」） */
const docTitle = computed(() => `${docName.value}单详情`);

/** 单号 */
const serialNo = computed(() => {
  if (props.docType === 'payment') return payment.value?.paymentNo ?? '';
  if (props.docType === 'refund') return refund.value?.refundNo ?? '';
  return reimbursement.value?.reimbursementNo ?? '';
});

/** 状态码 */
const status = computed(() => {
  if (props.docType === 'payment') return payment.value?.status ?? null;
  if (props.docType === 'refund') return refund.value?.status ?? null;
  return reimbursement.value?.status ?? null;
});

const statusLabel = computed(() => (status.value ? crmLabel(CRM_FINANCE_DOC_STATUS_LABEL, status.value) : '—'));

/** 关联订单标题（库里只有 order_no，用订单下拉映射成标题） */
const orderTitle = ref('');

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    if (props.docType === 'payment') {
      payment.value = await crmPaymentApi.detail(props.docId);
      await loadApproval(payment.value?.approvalId ?? null);
      await loadOrderTitle(payment.value?.orderId ?? null);
    } else if (props.docType === 'refund') {
      refund.value = await crmRefundApi.detail(props.docId);
      await loadApproval(refund.value?.approvalId ?? null);
      await loadOrderTitle(refund.value?.orderId ?? null);
    } else {
      reimbursement.value = await crmReimbursementApi.detail(props.docId);
      await loadApproval(reimbursement.value?.approvalId ?? null);
      await loadExpenseOptions();
    }
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空值。
  } finally {
    loading.value = false;
  }
}

/**
 * 关联订单标题。
 *
 * 20261027-chenweihua：单据表里只有 order_no，原型显示的是订单标题 ——
 * 这里按订单 id 映射一次；取不到就退回订单号，不留空白。
 */
async function loadOrderTitle(orderId: string | null): Promise<void> {
  if (!orderId) {
    orderTitle.value = '';
    return;
  }
  try {
    const orders = await crmOrderApi.list({});
    orderTitle.value = orders.find(item => item.id === orderId)?.orderName ?? '';
  } catch {
    // 20261026-chenweihua：订单标题取不到不影响详情主体。
    orderTitle.value = '';
  }
}

async function loadApproval(approvalId: string | null): Promise<void> {
  if (!approvalId) {
    approval.value = null;
    return;
  }
  try {
    approval.value = await crmApprovalApi.detail(approvalId);
  } catch {
    // 20261026-chenweihua：审批单取不到不影响单据本身，动态区显示为空即可。
    approval.value = null;
  }
}

/** 报销单的关联费用（费用信息区） */
async function loadExpenseOptions(): Promise<void> {
  try {
    const list = await crmExpenseApi.list({ status: 'unreimbursed' });
    expenseOptions.value = list.map(item => ({ label: item.expenseNo, value: item.id }));
    const amounts: Record<string, number> = {};
    list.forEach(item => {
      amounts[item.id] = item.amount;
    });
    expenseAmounts.value = amounts;
  } catch {
    // 20261026-chenweihua：请求层已冒泡，费用信息区留空。
  }
}

/* ---------------- 基本信息 ---------------- */

interface DetailField {
  label: string;
  value: string;
  span?: number;
}

/**
 * 回款单基本信息（原型《回款单详情》）。
 *
 * 20261027-chenweihua：拆成三个函数而不是写在一个 computed 里 ——
 * 一个函数里塞三套字段表，圈复杂度直接超 ESLint 上限（20），
 * 拆开后每套字段各自一目了然。
 */
function paymentBasicFields(): DetailField[] {
  const row = payment.value;
  return [
    { label: '回款日期', value: formatCrmDate(row?.paymentDate) },
    { label: '回款金额', value: formatCrmMoney(row?.amount) },
    { label: '关联客户', value: formatCrmText(row?.customerName) },
    { label: '关联订单', value: orderTitle.value || formatCrmText(row?.orderNo) },
    // 20261027-chenweihua：回款期次 / 回款计划 / 回款类型 / 逾期状态 / 逾期天数后端暂无字段
    { label: '回款期次', value: '—' },
    { label: '回款计划', value: '—' },
    { label: '付款方式', value: row?.method ? crmLabel(CRM_PAYMENT_METHOD_LABEL, row.method) : '—' },
    { label: '回款类型', value: '—' },
    { label: '逾期状态', value: '—' },
    { label: '逾期天数', value: '—' },
    { label: '收款人员', value: formatCrmText(row?.ownerName) },
    { label: '备注信息', value: formatCrmText(row?.remark), span: 3 }
  ];
}

/** 退款单基本信息（原型《退款单详情》） */
function refundBasicFields(): DetailField[] {
  const row = refund.value;
  return [
    { label: '退款金额', value: formatCrmMoney(row?.amount) },
    { label: '退款日期', value: formatCrmDate(row?.refundDate) },
    // 20261027-chenweihua：退款方式后端暂无字段
    { label: '退款方式', value: '—' },
    { label: '关联客户', value: formatCrmText(row?.customerName) },
    { label: '关联订单', value: orderTitle.value || formatCrmText(row?.orderNo) },
    { label: '联系人', value: '—' },
    { label: '相关附件', value: '—' },
    { label: '退款单号', value: formatCrmText(row?.refundNo) },
    { label: '退款描述', value: formatCrmText(row?.reason), span: 3 }
  ];
}

/** 报销单基本信息（原型《报销单详情》） */
function reimbursementBasicFields(): DetailField[] {
  const row = reimbursement.value;
  return [
    { label: '报销金额', value: formatCrmMoney(row?.amount) },
    { label: '报销人员', value: formatCrmText(row?.applicantName) },
    { label: '报销部门', value: formatCrmText(row?.deptId) },
    { label: '报销单号', value: formatCrmText(row?.reimbursementNo) },
    { label: '备注信息', value: formatCrmText(row?.remark), span: 3 }
  ];
}

const basicFields = computed<DetailField[]>(() => {
  if (props.docType === 'payment') return paymentBasicFields();
  if (props.docType === 'refund') return refundBasicFields();
  return reimbursementBasicFields();
});

/* ---------------- 审批信息 / 系统信息 ---------------- */

/**
 * 原型里「待审批」态这一节叫**系统信息**，「已出结果」态叫**审批信息** ——
 * 名字跟着状态走，这里按状态取。
 */
const approvalSectionTitle = computed(() => (status.value === 'approving' ? '系统信息' : '审批信息'));

/** 单据编号在审批信息区里的标签名（各单据叫法不同） */
const serialLabel = computed(() => {
  if (props.docType === 'payment') return '回款编号';
  if (props.docType === 'refund') return '退款单号';
  return '报销单号';
});

const approvalFields = computed<DetailField[]>(() => {
  const rows: DetailField[] = [
    { label: serialLabel.value, value: formatCrmText(serialNo.value) },
    { label: '提交人员', value: formatCrmText(approval.value?.applicantName) },
    { label: '审批人员', value: formatCrmText(approval.value?.currentApproverName) },
    { label: '通知他人', value: '—' },
    { label: '提交时间', value: formatCrmDateTime(approval.value?.applyTime) },
    { label: '审批时间', value: formatCrmDateTime(approval.value?.approveTime) }
  ];
  return rows;
});

/* ---------------- 单据动态（时间轴） ---------------- */

interface TimelineItem {
  title: string;
  operator: string;
  time: string;
}

const timeline = computed<TimelineItem[]>(() => {
  const items: TimelineItem[] = [];
  if (!approval.value) return items;
  items.push({
    title: `已提交${docName.value}审批，等待审批（${approval.value.currentApproverName ?? '待分配'}）`,
    operator: formatCrmText(approval.value.applicantName),
    time: formatCrmDateTime(approval.value.applyTime)
  });
  if (approval.value.approveTime) {
    const remark = approval.value.approveRemark ? `，原因备注：${approval.value.approveRemark}` : '';
    items.push({
      title: `${statusLabel.value}${docName.value}审批${remark}`,
      operator: formatCrmText(approval.value.currentApproverName),
      time: formatCrmDateTime(approval.value.approveTime)
    });
  }
  return items;
});

/* ---------------- 动作 ---------------- */

/** 审批权限点：三个单据的审批权限点各是一个，按单据类型取 */
const approvePerms = computed(() => {
  if (props.docType === 'payment') return PAYMENT_PERMS.approve;
  if (props.docType === 'refund') return REFUND_PERMS.approve;
  return REIMBURSEMENT_PERMS.approve;
});

/** 编辑权限点 */
const editPerms = computed(() => {
  if (props.docType === 'payment') return PAYMENT_PERMS.edit;
  if (props.docType === 'refund') return REFUND_PERMS.edit;
  return REIMBURSEMENT_PERMS.edit;
});

/** 待审批（未提交审批单的草稿态）才能提交审批 */
const canSubmit = computed(() => {
  if (props.docType === 'payment') return !payment.value?.approvalId && status.value === 'approving';
  if (props.docType === 'refund') return !refund.value?.approvalId && status.value === 'approving';
  return !reimbursement.value?.approvalId && status.value === 'approving';
});

/** 审批中才能给出通过 / 否决 */
const canApprove = computed(() => status.value === 'approving' && Boolean(approval.value));

/** 已通过的单据可以驳回 */
const canRevoke = computed(() => status.value === 'approved');

async function handleSubmit(): Promise<void> {
  try {
    if (props.docType === 'payment') {
      await submitCrmPayment(props.docId);
    } else if (props.docType === 'refund') {
      await submitCrmRefund(props.docId);
    } else {
      await submitCrmReimbursement(props.docId);
    }
    message.success('已提交审批');
    store.bump();
    await loadData();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  }
}

/**
 * 审批动作按单据类型分发。
 *
 * 20261027-chenweihua：三个单据的 approve 接口形状一致，但函数各不相同 ——
 * 这里用一个显式包装函数分发，不用联合类型直接传给 useFinanceApprove
 * （联合类型的调用签名在 TS 里推不出来，会报「不是所有分支都可调用」）。
 */
const approveFn: FinanceApproveFn = async (id, body) => {
  if (props.docType === 'payment') {
    await approveCrmPayment(id, body);
    return;
  }
  if (props.docType === 'refund') {
    await approveCrmRefund(id, body);
    return;
  }
  await approveCrmReimbursement(id, body);
};

const {
  show: approveShow,
  result: approveResult,
  submitting: approveSubmitting,
  open: openApproveModal,
  submit: doApprove
} = useFinanceApprove(approveFn);

async function submitApprove(remark: string): Promise<void> {
  await doApprove(remark);
  store.bump();
  await loadData();
}

function openApprove(result: CrmApprovalAction): void {
  openApproveModal(props.docId, result);
}

function goBack(): void {
  const backMap: Record<FinanceDocType, string> = {
    payment: '/cmrs/finance/payment',
    refund: '/cmrs/finance/refund',
    reimbursement: '/cmrs/finance/reimbursement'
  };
  router.push(backMap[props.docType]);
}

function openEdit(): void {
  formShow.value = true;
}

watch(
  () => [props.docType, props.docId],
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="docTitle" :description="serialNo ? `${docName}单号 ${serialNo}` : ''">
    <template #extra>
      <NButton size="small" @click="goBack">返回列表</NButton>
      <NButton v-if="canSubmit" size="small" type="primary" @click="handleSubmit">提交审批</NButton>
      <NButton v-if="canApprove && hasAuth(approvePerms.code)" size="small" @click="openApprove('rejected')">
        审批否决
      </NButton>
      <NButton
        v-if="canApprove && hasAuth(approvePerms.code)"
        size="small"
        type="primary"
        @click="openApprove('approved')"
      >
        审批通过
      </NButton>
      <NButton v-if="canRevoke && hasAuth(approvePerms.code)" size="small" @click="openApprove('rejected')">
        驳回审批
      </NButton>
      <NButton v-if="hasAuth(editPerms.code)" size="small" @click="openEdit">编辑{{ docName }}单</NButton>
    </template>

    <NSpin :show="loading">
      <NCard title="基本信息" size="small" class="crm-finance-doc-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem
            v-for="field in basicFields"
            :key="field.label"
            :label="field.label"
            :span="field.span ?? 1"
          >
            {{ field.value }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard :title="`${docName}动态`" size="small" class="crm-finance-doc-detail__card">
        <NEmpty v-if="!timeline.length" description="暂无动态记录" size="small" />
        <NTimeline v-else>
          <NTimelineItem
            v-for="(item, index) in timeline"
            :key="index"
            :type="index === 0 ? 'info' : 'default'"
            :title="item.title"
            :content="`${item.operator} · ${item.time}`"
          />
        </NTimeline>
        <NAlert type="info" :bordered="false" size="small" class="crm-finance-doc-detail__tip">
          原型的动态区能列出多级审批的每一个节点（1 级 / 2 级审批 / 撤销 / 驳回）；
          库里目前只有一张审批单、**没有审批流水表**，所以这里只能显示「已提交」与「审批结果」两条 （多级流水随 BP
          包补表后自动补齐）。
        </NAlert>
      </NCard>

      <NCard :title="approvalSectionTitle" size="small" class="crm-finance-doc-detail__card">
        <NDescriptions :column="3" label-placement="left" bordered size="small">
          <NDescriptionsItem v-for="field in approvalFields" :key="field.label" :label="field.label">
            {{ field.value }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <NCard v-if="docType === 'reimbursement'" title="费用信息" size="small" class="crm-finance-doc-detail__card">
        <NEmpty description="暂无关联费用" size="small" />
      </NCard>

      <NSpace align="center" class="crm-finance-doc-detail__status">
        <NText depth="3">当前状态</NText>
        <CrmStatusTag :code="status ?? ''" :label="statusLabel" />
      </NSpace>
    </NSpin>

    <FinanceApproveModal
      :show="approveShow"
      :result="approveResult"
      :submitting="approveSubmitting"
      @update:show="v => (approveShow = v)"
      @submit="submitApprove"
    />

    <PaymentFormModal
      v-if="docType === 'payment'"
      :show="formShow"
      :payment="payment"
      :customer-options="[]"
      :user-options="[]"
      :order-options="[]"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
    />

    <RefundFormModal
      v-if="docType === 'refund'"
      :show="formShow"
      :refund="refund"
      :customer-options="[]"
      :user-options="[]"
      :order-options="[]"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
    />

    <ReimbursementFormModal
      v-if="docType === 'reimbursement'"
      :show="formShow"
      :reimbursement="reimbursement"
      :expense-options="expenseOptions"
      :expense-amounts="expenseAmounts"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-doc-detail__card {
  margin-bottom: 12px;
}

.crm-finance-doc-detail__tip {
  margin-top: 12px;
}

.crm-finance-doc-detail__status {
  margin-top: 4px;
}
</style>
