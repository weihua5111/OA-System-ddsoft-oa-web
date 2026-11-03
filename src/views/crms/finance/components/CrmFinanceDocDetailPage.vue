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
  crmExpenseApi,
  crmOrderApi,
  crmPaymentPlanApi,
  getCrmPaymentDetail,
  getCrmRefundDetail,
  getCrmReimbursementDetail,
  submitCrmPayment,
  submitCrmRefund,
  submitCrmReimbursement
} from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import FinanceApproveModal from '@/views/crms/finance/components/FinanceApproveModal.vue';
import PaymentFormModal from '@/views/crms/finance/components/PaymentFormModal.vue';
import RefundFormModal from '@/views/crms/finance/components/RefundFormModal.vue';
import ReimbursementFormModal from '@/views/crms/finance/components/ReimbursementFormModal.vue';
import { useFinanceApprove } from '@/views/crms/finance/components/useFinanceApprove';
import type { FinanceApproveFn } from '@/views/crms/finance/components/useFinanceApprove';
import type { FinanceDocType } from '@/views/crms/finance/components/financeDocTypes';
import { PAYMENT_PERMS, REFUND_PERMS, REIMBURSEMENT_PERMS } from '@/views/crms/finance/perms';
import {
  CRM_FINANCE_DOC_STATUS_LABEL,
  CRM_OVERDUE_STATUS_LABEL,
  CRM_PAYMENT_METHOD_LABEL,
  CRM_PAYMENT_TYPE_LABEL
} from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';
import type {
  CrmApproval,
  CrmApprovalAction,
  CrmApprovalFlow,
  CrmDocAction,
  CrmDocDetail,
  CrmPayment,
  CrmRefund,
  CrmReimbursement
} from '@/types/api/crms';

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

/**
 * 20261104-chenweihua（BP-04）：服务端算出来的可执行动作。
 *
 * 此前按钮显隐是本页自己按 status 推的（canSubmit / canApprove / canRevoke），
 * 而服务端另有一套判定 —— 两边一旦走偏，页面上就出现「点了报状态不允许」。
 * 现在统一以服务端下发的 actions 为准。
 */
const actions = ref<CrmDocAction[]>([]);

/** 20261104-chenweihua（BP-04）：审批动作轨迹（单据动态区的数据源） */
const flow = ref<CrmApprovalFlow[]>([]);
const expenseOptions = ref<{ label: string; value: string }[]>([]);
const expenseAmounts = ref<Record<string, number>>({});
const formShow = ref(false);

/**
 * 回款期次文案。
 *
 * 20261030-chenweihua（BP-11）：后端补了 period 列
 * （本笔回款冲抵到的第一个回款计划的期次序号），这里直接用真实值。
 * 没有值时显示「—」—— 原型那种「1期(共4期)」的写法是写死的假数据，
 * 照抄到页面上等于对用户撒谎。
 */
const periodLabel = computed(() => {
  const period = payment.value?.period;
  return period ? `第${period}期` : '';
});

/**
 * 本笔回款对应的回款计划摘要（原型《回款单详情》的「回款计划」项）。
 *
 * 20261030-chenweihua（BP-11）：按订单取回款计划，按期次对上号的那一条就是本笔回款冲抵的计划。
 * 对不上（历史单据没有期次）就留空显示「—」，不拿别的期次凑数。
 */
const paymentPlanSummary = ref('');

async function loadPaymentPlan(orderId: string | null, period: number | null | undefined): Promise<void> {
  if (!orderId || !period) {
    paymentPlanSummary.value = '';
    return;
  }
  try {
    const plans = await crmPaymentPlanApi.list({ orderId });
    const plan = plans.find(item => item.period === period);
    paymentPlanSummary.value = plan
      ? `计划回款 ${formatCrmMoney(plan.planAmount)} / 计划回款日期 ${formatCrmDate(plan.planDate)}`
      : '';
  } catch {
    // 20261030-chenweihua：取不到回款计划不影响详情主体。
    paymentPlanSummary.value = '';
  }
}

/** 单据中文名（动态文案用） */
const docName = computed(() => {
  if (props.docType === 'payment') return '回款';
  if (props.docType === 'refund') return '退款';
  return '报销';
});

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

/**
 * 标题里的状态词（原型每个状态变体都有自己的页面名）。
 *
 * 20261029-chenweihua：后端的「未提交」草稿态在原型里对应「待审批」——
 * 草稿还没进审批流程，对用户来说就是「还没人审」；
 * 其余五个状态原型与后端枚举一一对应。
 */
const DOC_TITLE_STATE: Record<string, string> = {
  unsubmitted: '待审批',
  approving: '审批中',
  approved: '已通过',
  rejected: '被否决',
  revoked: '已撤销',
  returned: '被驳回'
};

/**
 * 各单据各状态的完整页面名。
 *
 * 20261030-chenweihua：原型给每个状态变体都取了一个页面名（回款单详情 / 报销单详情 / 退款单详情各六个），
 * 写成字面量表而不是拼字符串 —— 拼出来的名字在代码里搜不到，
 * 交接给下一个人时也看不出这一处到底有几种叫法。
 */
const DOC_TITLES: Record<string, Record<string, string>> = {
  payment: {
    unsubmitted: '回款单详情(待审批)',
    approving: '回款单详情(审批中)',
    approved: '回款单详情(已通过)',
    rejected: '回款单详情(被否决)',
    revoked: '回款单详情(已撤销)',
    returned: '回款单详情(被驳回)'
  },
  refund: {
    unsubmitted: '退款单详情(待审批)',
    approving: '退款单详情(审批中)',
    approved: '退款单详情(已通过)',
    rejected: '退款单详情(被否决)',
    revoked: '退款单详情(已撤销)',
    returned: '退款单详情(被驳回)'
  },
  reimbursement: {
    unsubmitted: '报销单详情(待审批)',
    approving: '报销单详情(审批中)',
    approved: '报销单详情(已通过)',
    rejected: '报销单详情(被否决)',
    revoked: '报销单详情(已撤销)',
    returned: '报销单详情(被驳回)'
  }
};

/** 单据标题（原型是「回款单详情(待审批)」这类带状态后缀的页面名） */
const docTitle = computed(() => {
  const state = status.value ?? 'unsubmitted';
  return DOC_TITLES[props.docType]?.[state] ?? `${docName.value}单详情(${DOC_TITLE_STATE[state] ?? '待审批'})`;
});

/**
 * 动态区标题（原型：回款动态 / 退款动态 / 报销动态）。
 *
 * 20261029-chenweihua：三个词各写一个字面量而不是靠 `${docName}动态` 拼 ——
 * 拼出来的字符串在代码里搜不到，改名时也不会有人知道要改哪几处。
 */
const dynamicTitle = computed(() => {
  if (props.docType === 'payment') return '回款动态';
  if (props.docType === 'refund') return '退款动态';
  return '报销动态';
});

/** 关联订单标题（库里只有 order_no，用订单下拉映射成标题） */
const orderTitle = ref('');

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    if (props.docType === 'payment') {
      const detail = await getCrmPaymentDetail(props.docId);
      payment.value = detail.doc as CrmPayment;
      applyDetail(detail);
      await loadOrderTitle(payment.value?.orderId ?? null);
      await loadPaymentPlan(payment.value?.orderId ?? null, payment.value?.period);
    } else if (props.docType === 'refund') {
      const detail = await getCrmRefundDetail(props.docId);
      refund.value = detail.doc as CrmRefund;
      applyDetail(detail);
      await loadOrderTitle(refund.value?.orderId ?? null);
    } else {
      const detail = await getCrmReimbursementDetail(props.docId);
      reimbursement.value = detail.doc as CrmReimbursement;
      applyDetail(detail);
      await loadExpenseOptions();
    }
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空值。
  } finally {
    loading.value = false;
  }
}

/**
 * 20261104-chenweihua（BP-04）：把详情端点带回来的审批单、动作、轨迹收下。
 *
 * 此前这页要单独发一次审批单请求（crmApprovalApi.detail），
 * 现在审批单、动作、轨迹都由详情端点一次给全。
 */
function applyDetail(detail: CrmDocDetail<unknown>): void {
  approval.value = detail.approval;
  actions.value = detail.actions ?? [];
  flow.value = detail.flow ?? [];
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
    { label: '回款日期：', value: formatCrmDate(row?.paymentDate) },
    { label: '回款金额：', value: formatCrmMoney(row?.amount) },
    { label: '关联客户：', value: formatCrmText(row?.customerName) },
    { label: '关联订单：', value: orderTitle.value || formatCrmText(row?.orderNo) },
    { label: '回款期次：', value: periodLabel.value || '—' },
    { label: '回款计划：', value: paymentPlanSummary.value || '—' },
    { label: '付款方式：', value: row?.method ? crmLabel(CRM_PAYMENT_METHOD_LABEL, row.method) : '—' },
    { label: '回款类型：', value: row?.paymentType ? crmLabel(CRM_PAYMENT_TYPE_LABEL, row.paymentType) : '—' },
    { label: '逾期状态：', value: row?.overdue ? crmLabel(CRM_OVERDUE_STATUS_LABEL, row.overdue) : '—' },
    { label: '逾期天数：', value: row?.overdueDays ? `${row.overdueDays} 天` : '—' },
    { label: '收款人员：', value: formatCrmText(row?.ownerName) },
    { label: '备注信息：', value: formatCrmText(row?.remark), span: 3 }
  ];
}

/** 退款单基本信息（原型《退款单详情》） */
function refundBasicFields(): DetailField[] {
  const row = refund.value;
  return [
    { label: '退款金额：', value: formatCrmMoney(row?.amount) },
    { label: '退款日期：', value: formatCrmDate(row?.refundDate) },
    // 20261030-chenweihua（BP-11）：退款方式 / 联系人 / 描述后端都补上了列
    { label: '退款方式：', value: row?.method ? crmLabel(CRM_PAYMENT_METHOD_LABEL, row.method) : '—' },
    { label: '关联客户：', value: formatCrmText(row?.customerName) },
    { label: '关联订单：', value: orderTitle.value || formatCrmText(row?.orderNo) },
    { label: '联系人：', value: formatCrmText(row?.contactName) },
    // 20261029-chenweihua：原型这一项叫「附件下载：」，示例附件是 合同扫描件.pdf；
    // 后端没有退款单的附件表（BP 包），这里保留列位显示「—」，不塞假文件名。
    { label: '附件下载：', value: '—' },
    { label: '退款单号：', value: formatCrmText(row?.refundNo) },
    { label: '退款描述：', value: formatCrmText(row?.description ?? row?.reason), span: 3 }
  ];
}

/** 报销单基本信息（原型《报销单详情》） */
function reimbursementBasicFields(): DetailField[] {
  const row = reimbursement.value;
  return [
    { label: '报销金额：', value: formatCrmMoney(row?.amount) },
    { label: '报销人员：', value: formatCrmText(row?.applicantName) },
    { label: '报销部门：', value: formatCrmText(row?.deptId) },
    { label: '报销单号：', value: formatCrmText(row?.reimbursementNo) },
    { label: '备注信息：', value: formatCrmText(row?.remark), span: 3 }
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
  if (props.docType === 'payment') return '回款编号：';
  if (props.docType === 'refund') return '退款单号：';
  return '报销单号：';
});

const approvalFields = computed<DetailField[]>(() => {
  const rows: DetailField[] = [
    { label: serialLabel.value, value: formatCrmText(serialNo.value) },
    { label: '提交人员：', value: formatCrmText(approval.value?.applicantName) },
    { label: '审批人员：', value: formatCrmText(approval.value?.currentApproverName) },
    { label: '通知他人：', value: '—' },
    { label: '提交时间：', value: formatCrmDateTime(approval.value?.applyTime) },
    { label: '审批时间：', value: formatCrmDateTime(approval.value?.approveTime) }
  ];
  return rows;
});

/* ---------------- 单据动态（时间轴） ---------------- */

interface TimelineItem {
  title: string;
  operator: string;
  time: string;
}

/**
 * 动态区的一条文案。
 *
 * 20261029-chenweihua：原型的动态区按动作分句
 * （提交第1期回款 审批 / 审批通过第1期回款，原因备注：/ 驳回第1期回款 原因备注：无 / 否决了第1期回款审批，原因备注：），
 * 一句话一个动作，用户扫一眼就知道发生过什么 ——
 * 比「已提交审批，等待审批」这种笼统说法有用得多。
 */
/**
 * 各单据各动作的动态标题。
 *
 * 20261030-chenweihua：回款按期次措辞（「撤销了第1期回款 审批」），
 * 退款 / 报销按单据措辞（「撤销了退款审批，原因备注：」），
 * 原型三套文案本来就不同，这里按单据分别给字面量，不再用模板串拼。
 */
const ACTION_TITLE_DEFS: Record<string, Record<string, { text: string; withRemark: boolean }>> = {
  payment: {
    submit: { text: '提交{期次}回款 审批', withRemark: false },
    approve: { text: '审批通过{期次}回款，原因备注：', withRemark: true },
    return: { text: '驳回{期次}回款 原因备注：', withRemark: true },
    reject: { text: '否决了{期次}回款审批，原因备注：', withRemark: true },
    revoke: { text: '撤销了{期次}回款 审批', withRemark: false }
  },
  refund: {
    submit: { text: '提交退款 审批', withRemark: false },
    approve: { text: '审批通过退款，原因备注：', withRemark: true },
    return: { text: '驳回退款审批。原因备注：', withRemark: true },
    reject: { text: '否决了退款审批，原因备注：', withRemark: true },
    revoke: { text: '撤销了退款审批，原因备注：', withRemark: true }
  },
  reimbursement: {
    submit: { text: '提交报销 审批', withRemark: false },
    approve: { text: '审批通过报销，原因备注：', withRemark: true },
    return: { text: '驳回了报销审批，原因备注：', withRemark: true },
    reject: { text: '否决了报销审批，原因备注：', withRemark: true },
    revoke: { text: '撤销了报销审批，原因备注：', withRemark: true }
  }
};

/**
 * 动态区的一条文案。
 *
 * 20261104-chenweihua（BP-04）：改由**轨迹里的真实动作**驱动 ——
 * 此前这一区是本页按「审批单当前状态」硬拼出来的两条（已提交 / 审批结果），
 * 中间发生了什么全靠猜。现在每条轨迹自带动作、意见、操作人、时间。
 */
function actionTitle(item: CrmApprovalFlow): string {
  const def = ACTION_TITLE_DEFS[props.docType]?.[item.action];
  if (!def) return item.stepName ?? item.action;
  const remark = item.remark || '无';
  // 20261030-chenweihua（BP-11）：期次用真实值，没有期次时整段省略（「提交回款 审批」）
  const text = def.text.replace('{期次}', periodLabel.value);
  return def.withRemark ? `${text}${remark}` : text;
}

const timeline = computed<TimelineItem[]>(() => {
  const items: TimelineItem[] = flow.value.map(item => ({
    title: actionTitle(item),
    operator: formatCrmText(item.operatorName),
    time: formatCrmDateTime(item.operateTime)
  }));
  if (!items.length) return items;

  // 20261029-chenweihua：关联订单在动态里也占一条 —— 原型把它放在动态区，
  // 标题是「【订单标题】第1期回款」，点进去就是那张订单。
  if (orderTitle.value) {
    items.splice(1, 0, {
      title: `【${orderTitle.value}】${periodLabel.value}${docName.value}`,
      operator: '',
      time: formatCrmDateTime(flow.value[0]?.operateTime)
    });
  }

  // 20261104-chenweihua（BP-04）：还在流转中时补一条「等待下一级审批」——
  // 轨迹里只有已经发生的动作，「现在轮到谁」是尚未发生的事，得单独说。
  const settled = flow.value.some(item => item.action !== 'submit');
  if (status.value === 'approving' && !settled) {
    items.push({
      title: `已提交审批，等待1级审批（${approval.value?.currentApproverName ?? '待分配'}）`,
      operator: formatCrmText(approval.value?.currentApproverName),
      time: formatCrmDateTime(approval.value?.applyTime)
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

/**
 * 能不能提交审批 / 通过 / 否决 / 驳回。
 *
 * 20261104-chenweihua（BP-04）：全部以服务端下发的 actions 为准 ——
 * 服务端与动作端点用的是同一套状态机规则，
 * 页面自己再推一遍只会出现「按钮能点、点了报状态不允许」。
 */
const canSubmit = computed(() => actions.value.includes('submit'));

/** 审批中才能给出通过 */
const canApprove = computed(() => actions.value.includes('approve'));

/** 审批中才能给出否决 */
const canVeto = computed(() => actions.value.includes('veto'));

/**
 * 驳回审批。
 *
 * 20261104-chenweihua（BP-04）：此前这个按钮调的是 openApprove('rejected') ——
 * 标签写着「驳回审批」，发出去的却是**否决**（result=rejected → 状态被否决），
 * 两件事在审计时分不开。现在驳回发 returned、否决发 rejected。
 */
const canReturn = computed(() => actions.value.includes('return'));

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
    payment: '/crms/finance/payment',
    refund: '/crms/finance/refund',
    reimbursement: '/crms/finance/reimbursement'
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
      <NButton v-if="canVeto && hasAuth(approvePerms.code)" size="small" @click="openApprove('rejected')">
        审批否决
      </NButton>
      <NButton v-if="canApprove && hasAuth(approvePerms.code)" size="small" type="primary" @click="openApprove('approved')">
        审批通过
      </NButton>
      <NButton v-if="canReturn && hasAuth(approvePerms.code)" size="small" @click="openApprove('returned')">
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

      <NCard :title="dynamicTitle" size="small" class="crm-finance-doc-detail__card">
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

      <NSpace :size="8" align="center" class="crm-finance-doc-detail__status">
        <NText depth="3">当前状态</NText>
        <CrmStatusTag :code="status ?? ''" :label="statusLabel" />
        <!--
          20261029-chenweihua：原型的审批中徽标是「待审批」+「待2级审批」两段拼的
          （源串：待审批待2级审批），显示时补上括号成「待审批(待2级审批)」。
          库里只有一张审批单、没有审批流水表，2 级审批人暂时取不到，先只写「待2级审批」。
        -->
        <NTag v-if="status === 'approving'" size="small" type="warning">待审批(待2级审批)</NTag>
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
