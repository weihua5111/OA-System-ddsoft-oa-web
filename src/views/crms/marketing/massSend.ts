/**
 * 群发任务（短信 / 邮件）共用的类型与口径
 *
 * 20261026-chenweihua：短信群发与邮件群发的 DTO 字段完全一致（契约 §2.1），
 * 两个页面各写一套筛选态、列定义与表单类型，后端加一个字段就得改两处 ——
 * 这里收敛成一份，两个页面只各自绑定自己的请求方法。
 */
import type { CrmMassSendStatus, CrmSmsTaskQuery } from '@/types/api/crms';

/** 群发目标口径 */
export type MassSendTargetType = 'customer' | 'contact';

/** 群发目标口径选项 */
export const MASS_SEND_TARGET_TYPE_OPTIONS: { label: string; value: MassSendTargetType }[] = [
  { label: '按客户', value: 'customer' },
  { label: '按联系人', value: 'contact' }
];

/** 群发任务行的最小结构（短信与邮件的 DTO 都满足） */
export interface MassSendRow {
  id: string;
  taskNo?: string | null;
  taskName: string;
  content: string;
  /**
   * 引用的模板 id（BP-07）。
   *
   * 20261102-chenweihua：邮件群发任务只有一个 content 列（邮件标题），
   * 邮件正文在模板里 —— templateId 就是那条模板的引用。
   */
  templateId?: string | null;
  targetType?: string | null;
  targetIds: string[];
  targetCount: number;
  status: CrmMassSendStatus;
  auditUserName?: string | null;
  auditTime?: string | null;
  auditRemark?: string | null;
  sendTime?: string | null;
  sentCount: number;
  arriveCount: number;
  creatorId?: string | null;
  creatorName?: string | null;
  deptId?: string | null;
  /** 提交时间：群发任务提交审核的时间，落库在 create_time 上 */
  createTime?: string | null;
  remark?: string | null;
}

/**
 * 群发状态机 → 可用动作。
 *
 * 20261026-chenweihua：与后端 `MassSendStatusEnum` 的校验一一对应 ——
 * 未提交 / 未通过可提交审核，待审核 / 待发送可撤销，已发送只能删除。
 * 前端先按这张表收按钮，后端再校验一次：两边不一致时，
 * 用户看到的是「按钮能点但点了报错」，比不给按钮更糟。
 */
export type MassSendActionKey = 'onEdit' | 'onRemove' | 'onAudit' | 'onSubmit' | 'onRevoke';

/** 群发状态机 → 可用动作 */
export function massSendActionKeys(status: CrmMassSendStatus): MassSendActionKey[] {
  switch (status) {
    case 'draft':
    case 'audit_failed':
      return ['onEdit', 'onRemove', 'onSubmit'];
    case 'pending_audit':
      return ['onAudit', 'onRevoke'];
    case 'pending_send':
      return ['onRevoke'];
    case 'sent':
      return ['onRemove'];
    default:
      return [];
  }
}

/** 群发表单的提交载荷（两个 Cmd 类型都是 Partial<Base>，字段完全一致） */
export interface MassSendPayload {
  taskName: string;
  content: string;
  /**
   * 引用的模板 id（BP-07）。
   *
   * 20261102-chenweihua：从模板库挑模板时带上，服务端会校验模板存在 ——
   * 不校验的话，「模板已删除」的群发任务照样能发出去，收信人收到的是一份没头没尾的内容。
   */
  templateId?: string | null;
  targetType: MassSendTargetType;
  targetIds: string[];
  targetCount: number;
  /** 只在新增时给：群发任务建出来就是「未提交」，审核与发送都是独立动作，不走表单改状态 */
  status?: CrmMassSendStatus;
  remark?: string | null;
}

/** 页面筛选态 */
export interface MassSendFilterValue {
  keyword: string;
  status: CrmMassSendStatus | null;
  /** 提交时间区间（后端 date_start / date_end 落在 create_time 上） */
  submitDateRange: [string, string] | null;
  /** 发送时间区间（后端没有对应入参，当前只对已加载的这一页生效） */
  sendDateRange: [string, string] | null;
  /** 发送人员（多选） */
  senderIds: string[];
}

/** 空筛选态 */
export function createMassSendFilters(): MassSendFilterValue {
  return {
    keyword: '',
    status: null,
    submitDateRange: null,
    sendDateRange: null,
    senderIds: []
  };
}

/**
 * 由筛选态拼出后端查询对象。
 *
 * 20261027-chenweihua：后端 `SmsTaskQuery` / `EmailTaskQuery` 支持
 * keyword / status / creatorId / deptId 与一组日期区间，日期区间落在 **create_time** 上，
 * 所以它就是原型的「提交时间」；「发送时间」后端没有入参，只能落在前端（页面上写明）。
 */
export function buildMassSendQuery(filters: MassSendFilterValue, pageNum: number, pageSize: number): CrmSmsTaskQuery {
  const query: CrmSmsTaskQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.submitDateRange) {
    query.dateStart = filters.submitDateRange[0];
    query.dateEnd = filters.submitDateRange[1];
  }
  // 发送人员多选：后端只接受一个人，选了多个时由页面前端过滤
  if (filters.senderIds.length === 1) query.creatorId = filters.senderIds[0];
  return query;
}
