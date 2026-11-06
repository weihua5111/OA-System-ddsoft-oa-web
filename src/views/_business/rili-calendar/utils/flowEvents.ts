/**
 * 20261026-chenweihua-流程实例在日历上的时间模型
 *
 * 依赖：无（纯计算）
 * 被依赖：composables/useFlowEvents.ts、utils/calendarItems.ts（按天切片在那里统做）
 * 约束：
 *  1. 一个流程实例在日历上是一条从「新建时间」跨到「审核结束时间」的连续色条；
 *  2. 所有时间都在本地时区计算，不做 UTC 换算（后端给的就是本地时间字符串）。
 */

/** 日历上流程实例的三种状态（决定色条配色） */
export type FlowEventState = 'running' | 'warning' | 'done';

/** 日历上的一个流程实例 */
export interface FlowCalendarEvent {
  /** 流程实例ID */
  instId: string;
  /** 业务标题 */
  title: string;
  /** 流水号 */
  sn: string;
  /** 发起人姓名 */
  starterName: string;
  /** 当前办理人 */
  curhandler: string;
  /** 当前步骤名称 */
  stepName: string;
  /** 实例新建（发起）时间 */
  start: Date;
  /** 审核结束时间；null = 尚未办结 */
  end: Date | null;
  /** 色条实际止点：已办结=审核结束时间；进行中=当前时刻 */
  effectiveEnd: Date;
  /** 进行中 / 预警（超时）/ 已完成 */
  state: FlowEventState;
  /** 当前任务ID（跳审批详情用） */
  taskId: string;
  /** 表单ID（跳审批详情用） */
  formId: string;
  /**
   * 流程键（跳流程详情用，充当详情页 URL 里的 definitionId）
   *
   * 20261027-chenweihua-补：审批列表页的「查看详情」用
   * {@code definitionId = procKey ?? procId} 拼 /workflow/form-detail/{instId}/{definitionId}，
   * 日历这边必须给同一个值，否则新窗口里的详情页取不到表单定义。
   */
  procKey: string;
}

/** 一天的分钟数 */
const MINUTES_PER_DAY = 24 * 60;

/** 本地时区的 ISO 日期串（不能用 toISOString，那是 UTC，东八区会退化成前一天） */
export function toLocalIso(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 取某天的零点 */
export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * 把分钟数格式化成 HH:mm
 *
 * 1440（一天的末尾）单独处理成 24:00 —— 取模 24 会把它显示成 00:00，
 * 跨天实例的「占满一天」那段时间就会显示成「00:00 - 00:00」，看起来像零长度。
 */
export function formatMinute(minute: number): string {
  const clamped = Math.max(0, Math.min(MINUTES_PER_DAY, minute));
  const hour = Math.floor(clamped / 60);
  const min = Math.round(clamped % 60);
  return `${`${hour}`.padStart(2, '0')}:${`${min}`.padStart(2, '0')}`;
}

/** 把 "yyyy-MM-dd HH:mm:ss" 或 ISO 字符串解析成本地 Date */
export function parseLocalTime(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // "yyyy-MM-dd HH:mm:ss" / "yyyy-MM-dd HH:mm" / "yyyy-MM-dd"
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(trimmed);
  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  const parsed = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour ?? 0),
    Number(minute ?? 0),
    Number(second ?? 0)
  );
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
