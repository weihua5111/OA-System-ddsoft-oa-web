/**
 * CRM 表单里的「任务提醒」小节（原型《添加线索》《添加联系人》《添加商机》《创建客户》都有这一段）
 *
 * 20261028-chenweihua：四个原型里这一段的结构完全一样 ——
 * 「任务提醒：□ 创建跟进任务」，勾上以后出现「提醒方式（系统消息 / 邮件通知 / 短信通知）、
 * 准时提醒、跟进内容」三项，取消勾选则隐藏。
 *
 * <p>四个表单都要用，抽成一个组件而不是各写一遍 ——
 * 少一处改动就少一处「线索表单有提醒方式、联系人表单没有」的不一致。
 *
 * <p>「系统消息」在原型里是**默认选中且不可取消**，这里照做。
 */

/** 提醒方式勾选值 */
export type CrmRemindWay = 'system' | 'mail' | 'sms';

/** 准时提醒取值 */
export type CrmRemindBefore = 'ontime' | '5m' | '15m' | '30m' | '1h' | '2h' | '1d';

/** 提醒方式选项（系统消息默认选中且不可取消） */
export const CRM_REMIND_WAY_OPTIONS = [
  { label: '系统消息', value: 'system', disabled: true },
  { label: '邮件通知', value: 'mail', disabled: false },
  { label: '短信通知', value: 'sms', disabled: false }
];

/** 准时提醒选项 */
export const CRM_REMIND_BEFORE_OPTIONS = [
  { label: '准时提醒', value: 'ontime' },
  { label: '提前5分钟', value: '5m' },
  { label: '提前15分钟', value: '15m' },
  { label: '提前30分钟', value: '30m' },
  { label: '提前1小时', value: '1h' },
  { label: '提前2小时', value: '2h' },
  { label: '提前1天', value: '1d' }
];

/** 「任务提醒」小节的表单值 */
export interface CrmFollowupTaskValue {
  /** 是否创建跟进任务 */
  createTask: boolean;
  /** 提醒方式 */
  remindWays: string[];
  /** 准时提醒 */
  remindBefore: string;
  /** 跟进内容 */
  followupContent: string;
}

/** 空的任务提醒值 */
export function createCrmFollowupTaskValue(): CrmFollowupTaskValue {
  return {
    createTask: false,
    remindWays: ['system'],
    remindBefore: 'ontime',
    followupContent: ''
  };
}

/**
 * 跟进任务草稿（商机 / 订单 / 客户表单提交时一并带出去）。
 *
 * <p>20261028-chenweihua：商机 / 订单 / 客户的表单都由**页面**负责提交主单
 * （后端要先拿到主单 id 才能挂任务），所以表单只把任务的这几项交出去，
 * 由页面在建完主单后再建任务。
 */
export interface CrmFollowupTaskDraft {
  /** 跟进人 id */
  ownerId: string | null;
  /** 跟进人姓名 */
  ownerName: string;
  /** 截止时间（下次跟进时间） */
  deadline: string | null;
  /** 跟进内容 */
  content: string;
  /** 备注（提醒方式与准时提醒写在这里） */
  remark: string;
}

/** 空的任务草稿 */
export function createCrmFollowupTaskDraft(): CrmFollowupTaskDraft {
  return {
    ownerId: null,
    ownerName: '',
    deadline: null,
    content: '',
    remark: ''
  };
}

/**
 * 提醒方式与准时提醒的说明文案。
 *
 * <p>20261028-chenweihua：任务表没有独立的提醒字段，
 * 所以这两项随任务备注一起保存（用户能在备注里看到自己选了什么，不是静默丢弃）。
 */
export function buildCrmRemindSummary(value: CrmFollowupTaskValue): string {
  const ways = value.remindWays
    .map(way => CRM_REMIND_WAY_OPTIONS.find(item => item.value === way)?.label)
    .filter((label): label is string => Boolean(label));
  const before = CRM_REMIND_BEFORE_OPTIONS.find(item => item.value === value.remindBefore)?.label ?? '准时提醒';
  return `提醒方式：${ways.join('、')} · ${before}`;
}
