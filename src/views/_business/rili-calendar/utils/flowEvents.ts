/**
 * 20261026-chenweihua-流程实例在日历上的「按天切片」工具
 *
 * 依赖：无（纯计算）
 * 被依赖：composables/useFlowEvents.ts、components/MonthCalendar.vue、components/TimeGridCalendar.vue
 * 约束：
 *  1. 一个流程实例在日历上是一条从「新建时间」跨到「审核结束时间」的连续色条，
 *     跨天时必须按天切开，否则月视图的格子与周视图的时间轴都对不上；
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

/** 某个流程实例在某一天上的片段（跨天事件被切开后的一段） */
export interface FlowDaySegment {
  /** 所属流程实例 */
  event: FlowCalendarEvent;
  /** 在这一天的起始分钟（0~1440） */
  startMinute: number;
  /** 在这一天的结束分钟（0~1440） */
  endMinute: number;
  /** 是否事件的第一天（决定要不要显示起始时间与标题） */
  isFirstDay: boolean;
  /** 是否事件的最后一天 */
  isLastDay: boolean;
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
 * 把流程实例按天切开，返回「日期 → 该天的片段列表」
 *
 * @param events 流程实例列表
 * @returns key 是本地 ISO 日期串（yyyy-MM-dd）
 */
export function buildDaySegments(events: FlowCalendarEvent[]): Map<string, FlowDaySegment[]> {
  const result = new Map<string, FlowDaySegment[]>();
  if (!events.length) return result;

  for (const event of events) {
    const start = event.start;
    // 结束早于开始（脏数据）时按开始时刻收口，避免出现负时长的条
    const end = event.effectiveEnd.getTime() < start.getTime() ? start : event.effectiveEnd;

    const firstDay = startOfDay(start);
    const lastDay = startOfDay(end);
    // 防御：事件跨度异常大时最多切 400 天，避免一条脏数据把日历拖死
    const maxDays = 400;
    let dayCursor = new Date(firstDay);
    let dayIndex = 0;

    while (dayCursor.getTime() <= lastDay.getTime() && dayIndex < maxDays) {
      const dayEnd = new Date(dayCursor.getFullYear(), dayCursor.getMonth(), dayCursor.getDate() + 1);
      const sliceStart = start.getTime() > dayCursor.getTime() ? start : dayCursor;
      const sliceEnd = end.getTime() < dayEnd.getTime() ? end : dayEnd;

      const startMinute = Math.max(0, Math.round((sliceStart.getTime() - dayCursor.getTime()) / 60000));
      // 结束正好落在零点时算满一整天（1440），否则会被算成 0 分钟、片段高度归零
      const rawEndMinute = Math.round((sliceEnd.getTime() - dayCursor.getTime()) / 60000);
      const endMinute = rawEndMinute <= 0 ? MINUTES_PER_DAY : Math.min(MINUTES_PER_DAY, rawEndMinute);

      const iso = toLocalIso(dayCursor);
      const segment: FlowDaySegment = {
        event,
        startMinute,
        endMinute,
        isFirstDay: dayCursor.getTime() === firstDay.getTime(),
        isLastDay: dayCursor.getTime() === lastDay.getTime()
      };
      const bucket = result.get(iso);
      if (bucket) {
        bucket.push(segment);
      } else {
        result.set(iso, [segment]);
      }

      dayCursor = dayEnd;
      dayIndex += 1;
    }
  }

  // 同一天内按开始时间排序，先开始的排前面
  for (const segments of result.values()) {
    segments.sort((a, b) => a.startMinute - b.startMinute);
  }
  return result;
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
