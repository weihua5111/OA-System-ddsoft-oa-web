/**
 * 群发审核档的筛选模型与列口径
 *
 * 20261027-chenweihua：原型《群发审核》《群发审核_1》是短信群发 / 邮件群发页面上的第二档页签，
 * 它的筛选行与列都跟「群发记录」档不一样：
 * - 筛选：搜索关键词 / 审核状态 / 提交时间 / 审批时间 / 提交人员；
 * - 列：短信内容（邮件标题）/ 短信条数（邮件数量）/ 提交人员 / 审核状态 / 提交时间 / 审核人员 / 审批时间 / 操作。
 *
 * <p>后端群发状态把「审核结论」与「发送进度」揉在一个字段里
 * （审核通过后状态直接变成 pending_send），所以审核页的「审核状态」是**推导**出来的：
 * 待审核 → 等待审核，待发送 / 已发送 → 审核通过，未通过 → 审核否决。
 * 后端另给了 auditStatus 入参做精确筛选，前端这里只负责展示。
 */
import type { CrmMassSendAuditStatus, CrmMassSendStatus, CrmSmsTaskQuery } from '@/types/api/crms';

/** 审核状态档位（与后端 CrmMassSendAuditStatus 同源） */
export type MassSendAuditStatus = CrmMassSendAuditStatus;

/** 审核状态选项（原型：全部 / 等待审核 / 审核通过 / 审核否决） */
export const MASS_SEND_AUDIT_STATUS_OPTIONS: { label: string; value: MassSendAuditStatus }[] = [
  { label: '全部', value: 'all' },
  { label: '等待审核', value: 'pending' },
  { label: '审核通过', value: 'approved' },
  { label: '审核否决', value: 'rejected' }
];

/** 审核状态 label 表 */
export const MASS_SEND_AUDIT_STATUS_LABEL: Record<Exclude<MassSendAuditStatus, 'all'>, string> = {
  pending: '等待审核',
  approved: '审核通过',
  rejected: '审核否决'
};

/**
 * 由群发状态推导审核状态。
 *
 * @param status 群发状态
 */
export function massSendAuditStatusOf(status: CrmMassSendStatus): Exclude<MassSendAuditStatus, 'all'> | null {
  switch (status) {
    case 'pending_audit':
      return 'pending';
    case 'audit_failed':
      return 'rejected';
    case 'pending_send':
    case 'sent':
      return 'approved';
    default:
      return null;
  }
}

/** 审核档筛选态 */
export interface MassSendAuditFilterValue {
  keyword: string;
  /** 审核状态 */
  auditStatus: MassSendAuditStatus;
  /** 提交时间区间（后端 date_start / date_end 落在 create_time 上） */
  submitDateRange: [string, string] | null;
  /** 审批时间区间（后端没有对应入参，当前只对已加载的这一页生效） */
  auditDateRange: [string, string] | null;
  /** 提交人员（单选，与原型一致） */
  submitterId: string | null;
}

/** 空筛选态 */
export function createMassSendAuditFilters(): MassSendAuditFilterValue {
  return {
    keyword: '',
    auditStatus: 'all',
    submitDateRange: null,
    auditDateRange: null,
    submitterId: null
  };
}

/**
 * 由筛选态拼出后端查询对象。
 *
 * 20261027-chenweihua：审核档默认只看「已进入审核流程」的任务（auditStatus = all），
 * 与群发记录档的「全部任务」不是一回事 —— 记录档要把草稿也列出来。
 *
 * @param filters 筛选态
 * @param pageNum 页码
 * @param pageSize 每页条数
 */
export function buildMassSendAuditQuery(
  filters: MassSendAuditFilterValue,
  pageNum: number,
  pageSize: number
): CrmSmsTaskQuery {
  const query: CrmSmsTaskQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined,
    auditStatus: filters.auditStatus
  };
  if (filters.submitDateRange) {
    query.dateStart = filters.submitDateRange[0];
    query.dateEnd = filters.submitDateRange[1];
  }
  if (filters.submitterId) query.creatorId = filters.submitterId;
  return query;
}

/**
 * 审批时间筛选：后端没有入参，只对当前页生效。
 *
 * @param rows 当前页行
 * @param filters 筛选态
 */
export function filterAuditRowsByApproveTime<T extends { auditTime?: string | null }>(
  rows: T[],
  filters: MassSendAuditFilterValue
): T[] {
  if (!filters.auditDateRange) return rows;
  const [start, end] = filters.auditDateRange;
  return rows.filter(row => {
    if (!row.auditTime) return false;
    const at = row.auditTime.replace(' ', 'T');
    return at >= start && at <= end;
  });
}
