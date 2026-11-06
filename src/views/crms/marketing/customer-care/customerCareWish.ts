/**
 * 祝福发送记录档（原型《祝福记录》）的筛选态与查询参数构造
 *
 * 20261028-chenweihua：原型《客户关怀》与《祝福记录》是同一个页面的两个页签 ——
 * 《客户关怀》停在「客户生日查询」档，《祝福记录》停在「祝福发送记录」档，
 * 两档的筛选位与列完全不同，所以祝福发送记录单独一套筛选态与列定义。
 *
 * <p><b>后端口径</b>：
 * - 「祝福类型」对应关怀类型 careType，能精确下发；
 * - 「发送方式」对应关怀记录上的 send_channel，本轮给后端补了这个入参，能精确下发；
 * - 「发送时间」后端只有一组落在**生日**上的日期区间，没有发送时间入参 ⇒ 当前页过滤，页面上写明；
 * - 「发送状态」后端没有把祝福的发送结果关联到关怀记录 ⇒ 筛选位保留但禁用，列显示「—」。
 */
import type { CrmCareSendStatus, CrmCareType, CrmCustomerCareQuery } from '@/types/api/crms';

/** 发送方式选项（原型《祝福记录》只有短信与邮件两种） */
export const CARE_WISH_CHANNEL_OPTIONS: { label: string; value: string }[] = [
  { label: '短信', value: '短信' },
  { label: '邮件', value: '邮件' }
];

/**
 * 发送状态选项（原型：发送成功 / 发送失败）。
 *
 * 20261102-chenweihua：取值改为 sent / failed ——
 * 与后端 `BlessingSendStatusEnum`（sent / failed）以及群发任务状态里的 sent 同一套口径。
 */
export const CARE_WISH_SEND_STATUS_OPTIONS: { label: string; value: CrmCareSendStatus }[] = [
  { label: '发送成功', value: 'sent' },
  { label: '发送失败', value: 'failed' }
];

/** 祝福发送记录档筛选态 */
export interface CustomerCareWishFilterValue {
  /** 发送时间区间（后端无入参，当前只对已加载的这一页生效） */
  sendDateRange: [string, string] | null;
  /** 祝福类型 */
  careType: CrmCareType | null;
  /** 发送方式 */
  sendChannel: string | null;
  /** 发送状态（20261102-chenweihua BP-07：后端已能精确下发，不再是禁用位） */
  sendStatus: CrmCareSendStatus | null;
}

/** 空筛选态 */
export function createCustomerCareWishFilters(): CustomerCareWishFilterValue {
  return {
    sendDateRange: null,
    careType: null,
    sendChannel: null,
    sendStatus: null
  };
}

/**
 * 由筛选态拼出后端查询对象。
 *
 * @param filters 筛选态
 * @param pageNum 页码
 * @param pageSize 每页条数
 *
 * <p>20261106-chenweihua（审计 C-2）：数据范围（scope）由调用方赋值，
 * 与「客户生日查询」档同一做法 —— 两档共用同一个后端表，口径必须一起发，
 * 只在一档里发会出现「生日档收敛、祝福档看全量」。
 */
export function buildCustomerCareWishQuery(
  filters: CustomerCareWishFilterValue,
  pageNum: number,
  pageSize: number
): CrmCustomerCareQuery {
  const query: CrmCustomerCareQuery = {
    pageNum,
    pageSize,
    // 这一档看的是「已经送出去的祝福」，所以固定只查已处理的记录
    status: 'handled'
  };
  if (filters.careType) query.careType = filters.careType;
  if (filters.sendChannel) query.sendChannel = filters.sendChannel;
  // 20261102-chenweihua（BP-07）：发送状态已能精确下发到后端 send_status 过滤
  if (filters.sendStatus) query.sendStatus = filters.sendStatus;
  return query;
}

/**
 * 发送时间筛选：后端没有入参，只对当前页生效。
 *
 * @param rows 当前页行
 * @param filters 筛选态
 */
export function filterCareWishRowsBySendTime<T extends { handleTime?: string | null }>(
  rows: T[],
  filters: CustomerCareWishFilterValue
): T[] {
  if (!filters.sendDateRange) return rows;
  const [start, end] = filters.sendDateRange;
  return rows.filter(row => {
    if (!row.handleTime) return false;
    const at = row.handleTime.replace(' ', 'T');
    return at >= start && at <= end;
  });
}
