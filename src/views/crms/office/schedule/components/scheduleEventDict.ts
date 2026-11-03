/**
 * 日程事件的类型 / 状态文案
 *
 * 20261030-chenweihua：原型《全局规则》把日程与任务的事件分成三类 ——
 * 普通任务、跟进任务（任务）、自定义日程（独立的日程），
 * 日历格子里事件标题是**「状态 + 类型 + 事件」**连写的（如「未开始普通任务事件」）。
 * 原型《日程组件》把每一类事件的每个状态都画了出来，这里照抄成一张表，
 * 日历里的事件条与图例都从这张表取文案，保证页面上出现的写法与原型一字不差。
 */
import type { CrmSchedule } from '@/types/api/crms';

/** 事件类型 */
export type ScheduleEventKind = '普通任务' | '跟进任务' | '自定义日程';

/** 事件配色（对应原型里不同状态的颜色） */
export type ScheduleEventTone = 'pending' | 'doing' | 'timeout' | 'done' | 'cancelled';

/** 原型《日程组件》里「状态 + 类型 + 事件」的一条写法 */
export interface ScheduleEventSample {
  /** 事件类型 */
  kind: ScheduleEventKind;
  /** 后端状态码 */
  code: string;
  /** 状态文案 */
  status: string;
  /** 原型写法 */
  text: string;
  /** 配色 */
  tone: ScheduleEventTone;
}

/** 原型《日程组件》给出的事件写法全集 */
export const SCHEDULE_EVENT_SAMPLES: ScheduleEventSample[] = [
  { kind: '普通任务', code: 'not_started', status: '未开始', text: '未开始普通任务事件', tone: 'pending' },
  { kind: '普通任务', code: 'doing', status: '进行中', text: '进行中普通任务事件', tone: 'doing' },
  { kind: '普通任务', code: 'timeout', status: '已超时', text: '已超时普通任务事件', tone: 'timeout' },
  { kind: '普通任务', code: 'cancelled', status: '已取消', text: '已取消普通任务事件', tone: 'cancelled' },
  { kind: '普通任务', code: 'finished', status: '已完成', text: '已完成普通任务事件', tone: 'done' },
  { kind: '普通任务', code: 'unfinished', status: '未完成', text: '未完成普通任务事件', tone: 'timeout' },
  { kind: '跟进任务', code: 'not_started', status: '未开始', text: '未开始跟进任务事件', tone: 'pending' },
  { kind: '跟进任务', code: 'doing', status: '进行中', text: '进行中跟进任务事件', tone: 'doing' },
  { kind: '跟进任务', code: 'timeout', status: '已超时', text: '已超时跟进任务事件', tone: 'timeout' },
  { kind: '跟进任务', code: 'cancelled', status: '已取消', text: '已取消跟进任务事件', tone: 'cancelled' },
  { kind: '跟进任务', code: 'finished', status: '已完成', text: '已完成跟进任务事件', tone: 'done' },
  { kind: '跟进任务', code: 'unfinished', status: '未完成', text: '未完成跟进任务事件', tone: 'timeout' },
  { kind: '自定义日程', code: 'not_started', status: '未开始', text: '未开始自定义日程事件', tone: 'pending' },
  { kind: '自定义日程', code: 'doing', status: '进行中', text: '进行中自定义日程事件', tone: 'doing' },
  { kind: '自定义日程', code: 'timeout', status: '已超时', text: '已超时自定义日程事件', tone: 'timeout' },
  { kind: '自定义日程', code: 'finished', status: '已结束', text: '已结束自定义日程事件', tone: 'done' },
  { kind: '自定义日程', code: 'cancelled', status: '已取消', text: '已取消自定义日程事件', tone: 'cancelled' }
];

/** 原型里单格最多摆 4 条事件，多出来的用「查看全部」链接展开 */
export const SCHEDULE_EVENT_CELL_LIMIT = 4;

/** 原型《日程管理(日)》的「全天」行只摆 2 条，后面折成「查看全部」链接 */
export const SCHEDULE_EVENT_ALLDAY_LIMIT = 2;

/** 原型《日程管理》里「查看全部」链接的写法 */
export const SCHEDULE_EVENT_MORE_TEXT = '查看全部(10条)';

/** 「类型 + 状态码」→ 原型写法 */
function sampleOf(kind: ScheduleEventKind, code: string): ScheduleEventSample | undefined {
  return SCHEDULE_EVENT_SAMPLES.find(sample => sample.kind === kind && sample.code === code);
}

/**
 * 把后端的自由文本类型归一到原型的三种事件类型。
 *
 * 20261030-chenweihua：fe_crm_schedule.schedule_type 是自由字符串，
 * 存的值不是这三类时按「自定义日程」算 —— 没挂任务的日程本来就是自定义日程。
 */
export function scheduleEventKindOf(scheduleType?: string | null): ScheduleEventKind {
  const text = (scheduleType ?? '').trim();
  if (text.includes('跟进')) return '跟进任务';
  if (text.includes('普通')) return '普通任务';
  return '自定义日程';
}

/**
 * 「类型」列的取值。
 *
 * 20261030-chenweihua：后端 fe_crm_schedule.schedule_type 是自由文本，
 * 原型《列表模式》这一列的取值只有「自定义日程」这一类，
 * 这里空值按自定义日程算（没挂任务、没挂跟进的日程本来就是自定义日程），
 * 有值就按原样显示，不替后端改口径。
 */
export function scheduleTypeLabel(scheduleType?: string | null): string {
  const text = (scheduleType ?? '').trim();
  if (!text) return '自定义日程';
  return text;
}

/** 事件条上的标题（原型写法：状态 + 类型 + 事件） */
export function scheduleEventText(item: CrmSchedule): string {
  const kind = scheduleEventKindOf(item.scheduleType);
  const sample = sampleOf(kind, item.status);
  if (sample) return sample.text;
  return `${item.status}${kind}事件`;
}

/** 事件条的配色类名 */
export function scheduleEventToneOf(item: CrmSchedule): string {
  const kind = scheduleEventKindOf(item.scheduleType);
  return sampleOf(kind, item.status)?.tone ?? 'pending';
}
