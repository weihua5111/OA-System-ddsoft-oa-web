/**
 * 订单详情各弹窗的提交处理
 *
 * 20261029-chenweihua：从 useOrderDetailActions 里拆出来 ——
 * 「哪个弹窗按什么字段提交、调哪个接口」是一张对照表，单独一个文件读起来比埋在 composable 里快；
 * 提交成功后统一由调用方关弹窗并刷新页面。
 */
import {
  approveCrmOrder,
  approveCrmPayment,
  crmApprovalApi,
  crmExpenseApi,
  crmFollowupApi,
  crmInvoiceApi,
  crmOrderApi,
  crmPaymentApi,
  crmRefundApi,
  crmTaskApi,
  revokeCrmApproval,
  transferCrmOrder
} from '@/service/api/crms';
import type { CrmExpenseType, CrmInvoiceType, CrmOrder, CrmPaymentMethod, CrmTeamMember } from '@/types/api/crms';
import type { OrderModalValues } from './detailTypes';

/** 提交时拿得到的东西 */
export interface OrderModalSubmitContext {
  /** 订单 id */
  id: string;
  /** 订单 */
  order: CrmOrder | null;
  /** 人员下拉里查姓名 */
  userName: (userId: string) => string | undefined;
  /** 成功提示 */
  success: (text: string) => void;
  /** 一般提示 */
  info: (text: string) => void;
  /** 警告提示 */
  warn: (text: string) => void;
}

/** 一个弹窗的提交处理 */
type OrderModalHandler = (values: OrderModalValues, context: OrderModalSubmitContext) => Promise<boolean>;

/** 各弹窗的提交处理 */
const HANDLERS: Record<string, OrderModalHandler> = {
  approve: async (values, context) => {
    await approveCrmOrder(context.id, { result: 'approved', remark: textOf(values, 'remark') });
    context.success('订单已通过审批');
    return true;
  },
  veto: async (values, context) => {
    await approveCrmOrder(context.id, { result: 'rejected', remark: textOf(values, 'reason') });
    context.success('订单已被否决');
    return true;
  },
  rejectApproval: async (values, context) => {
    await approveCrmOrder(context.id, { result: 'returned', remark: textOf(values, 'reason') });
    context.success('订单已被驳回');
    return true;
  },
  revoke: async (values, context) => {
    await revokeApproval(textOf(values, 'reason'), context);
    return true;
  },
  transferApproval: async (_values, context) => {
    context.info('转他人审批需要多级审批轨迹，后端尚未提供（进度总表 BP-04）');
    return false;
  },
  uploadAttachment: async (_values, context) => {
    context.info('附件上传接口尚未接入（进度总表 BP-04），附件随跟进记录保存');
    return false;
  },
  transfer: async (values, context) => {
    const ownerId = textOf(values, 'ownerId');
    // 20261030-chenweihua（BP-09）：走独立的转移端点 ——
    // 后端要落变更流水留痕，并按「选择类型」勾选的关联记录一并转移负责人；
    // 用 update 只改归属，这两件事都不会发生。
    await transferCrmOrder(context.id, {
      ownerId,
      ownerName: context.userName(ownerId) ?? null,
      reason: textOf(values, 'reason'),
      relatedTypes: relatedTypesOf(values),
      remark: textOf(values, 'remark') || null
    });
    context.success('订单已转移');
    return true;
  },
  team: async (values, context) => {
    await crmOrderApi.update({ id: context.id, team: buildTeam(values, context) });
    context.success('协作人已更新');
    return true;
  },
  writeFollowup: async (values, context) => {
    await crmFollowupApi.create({
      bizType: 'order',
      bizId: context.id,
      bizName: context.order?.orderName,
      followType: 'visit',
      content: textOf(values, 'content'),
      followTime: new Date().toISOString(),
      attachments: [],
      nextContent: textOf(values, 'description')
    });
    context.success('跟进已保存');
    return true;
  },
  payment: async (values, context) => {
    await crmPaymentApi.create({
      paymentNo: `PAY-${Date.now()}`,
      customerId: context.order?.customerId ?? '',
      customerName: context.order?.customerName,
      orderId: context.id,
      amount: numberOf(values, 'amount'),
      paymentDate: textOf(values, 'paymentDate'),
      method: (textOf(values, 'method') || 'cash') as CrmPaymentMethod,
      status: 'unsubmitted',
      ownerId: textOf(values, 'ownerId'),
      ownerName: context.userName(textOf(values, 'ownerId')),
      remark: textOf(values, 'remark')
    });
    context.success('回款记录已添加');
    return true;
  },
  invoice: async (values, context) => {
    await crmInvoiceApi.create({
      invoiceNo: textOf(values, 'invoiceNo') || `INV-${Date.now()}`,
      customerId: context.order?.customerId ?? '',
      customerName: context.order?.customerName,
      orderId: context.id,
      amount: numberOf(values, 'amount'),
      taxAmount: 0,
      invoiceType: (textOf(values, 'invoiceType') || 'special') as CrmInvoiceType,
      invoiceDate: textOf(values, 'invoiceDate'),
      status: 'issued',
      ownerId: textOf(values, 'ownerId'),
      ownerName: context.userName(textOf(values, 'ownerId'))
    });
    context.success('发票记录已添加');
    return true;
  },
  expense: async (values, context) => {
    await crmExpenseApi.create({
      expenseNo: `EXP-${Date.now()}`,
      customerId: context.order?.customerId ?? '',
      customerName: context.order?.customerName,
      orderId: context.id,
      expenseType: (textOf(values, 'expenseType') || 'other') as CrmExpenseType,
      amount: numberOf(values, 'amount'),
      expenseDate: textOf(values, 'expenseDate'),
      status: 'unreimbursed',
      ownerId: textOf(values, 'ownerId'),
      ownerName: context.userName(textOf(values, 'ownerId')),
      remark: textOf(values, 'description')
    });
    context.success('费用记录已添加');
    return true;
  },
  refund: async (values, context) => {
    await crmRefundApi.create({
      refundNo: `REF-${Date.now()}`,
      customerId: context.order?.customerId ?? '',
      customerName: context.order?.customerName,
      orderId: context.id,
      amount: numberOf(values, 'amount'),
      refundDate: textOf(values, 'refundDate'),
      reason: textOf(values, 'reason'),
      status: 'unsubmitted',
      ownerId: textOf(values, 'ownerId'),
      ownerName: context.userName(textOf(values, 'ownerId'))
    });
    context.success('退款记录已添加');
    return true;
  },
  task: async (values, context) => {
    const ownerId = textOf(values, 'participantIds');
    await crmTaskApi.create({
      taskNo: `TASK-${Date.now()}`,
      title: textOf(values, 'title'),
      taskType: 'normal',
      bizType: 'order',
      bizId: context.id,
      bizName: context.order?.orderName,
      status: 'not_started',
      startTime: textOf(values, 'startTime'),
      deadline: textOf(values, 'endTime'),
      content: textOf(values, 'content'),
      ownerId,
      ownerName: context.userName(ownerId),
      // 20261123-chenweihua：弹窗本就有「紧要程度 / 任务提醒」两个控件，此前被静默丢弃，现在随任务落库
      priority: textOf(values, 'priority') || undefined,
      remindType: textOf(values, 'remindType') || undefined
    });
    context.success('任务已创建');
    return true;
  },
  paymentReject: async (values, context) => {
    await approveCrmPayment(textOf(values, 'rowId'), { result: 'returned', remark: textOf(values, 'reason') });
    context.success('回款单已驳回');
    return true;
  }
};

/**
 * 按 kind 提交弹窗。
 *
 * @returns true 表示已提交成功（调用方可以关弹窗并刷新）
 */
export async function submitOrderModal(
  kind: string,
  values: OrderModalValues,
  context: OrderModalSubmitContext
): Promise<boolean> {
  const handler = HANDLERS[kind];
  if (!handler) return false;
  return handler(values, context);
}

/** 取字符串值 */
function textOf(values: OrderModalValues, key: string): string {
  return String(values[key] ?? '');
}

/**
 * 取「选择类型」勾选的关联记录类型。
 *
 * 20261030-chenweihua（BP-09）：多选控件回传的是数组，
 * 但表单控件被换成单选时回传的是字符串 —— 两种都要认，
 * 否则「勾了没生效」会表现为「框里明明选中了」。
 */
function relatedTypesOf(values: OrderModalValues): string[] {
  const raw = values.relatedTypes;
  if (Array.isArray(raw)) {
    return raw.map(item => String(item)).filter(item => item.length > 0);
  }
  if (typeof raw === 'string' && raw) {
    return [raw];
  }
  return [];
}

/** 取数字值 */
function numberOf(values: OrderModalValues, key: string): number {
  const current = values[key];
  return typeof current === 'number' ? current : Number(current ?? 0);
}

/** 撤销审批 */
async function revokeApproval(reason: string, context: OrderModalSubmitContext): Promise<void> {
  const res = await crmApprovalApi.page({
    bizType: 'order',
    bizId: context.id,
    status: 'approving',
    pageNum: 1,
    pageSize: 1
  } as never);
  const target = res.rows[0];
  if (!target) {
    context.warn('未找到该订单进行中的审批单');
    return;
  }
  await revokeCrmApproval(target.id);
  context.success('已撤销审批');
  // 20261029-chenweihua：后端的撤销接口没有原因字段，原因只能提示给用户，
  // 免得审批人以为原因已经留痕了。
  if (reason) context.info(`撤销原因「${reason}」暂未入库：后端撤销接口未接收原因字段（进度总表 BP-04）`);
}

/** 协作人（按「新增 / 替换 / 移除」处理） */
function buildTeam(values: OrderModalValues, context: OrderModalSubmitContext): CrmTeamMember[] {
  const current = context.order?.team ?? [];
  const picked = Array.isArray(values.userIds) ? values.userIds : [];
  const members = picked.map(item => {
    const id = String(item);
    return { userId: id, name: context.userName(id) ?? id };
  });
  const mode = String(values.mode ?? '新增');
  if (mode === '替换') return members;
  if (mode === '移除') return current.filter(item => !picked.includes(item.userId));
  return [...current, ...members];
}
