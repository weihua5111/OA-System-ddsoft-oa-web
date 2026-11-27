/**
 * 20261106-chenweihua-日历统一条目模型
 *
 * 依赖：./flowEvents（时间解析 / 本地 ISO）、@/service/api/oa/calendar（个人日程类型）
 * 被依赖：composables/useCalendarItems、components/MonthCalendar、components/TimeGridCalendar、
 *        components/CalendarAgendaView、components/SidebarDayAgenda
 * 约束：
 *  1. 流程实例与个人日程在视图层共用同一条渲染管线（CalendarItem），
 *     这样月视图 / 时间轴 / 日程列表只需要实现一次「按天切片 + 定位」；
 *  2. 时间全部按本地时区计算，后端给的是无时区后缀的本地时间串；
 *  3. 个人日程没有结束时间时，按「起点 + 默认 30 分钟」画，避免零高度不可见。
 */
import type { PersonalCalendarEvent } from '@/service/api/oa/calendar';
import { parseLocalTime, startOfDay, toLocalIso } from './flowEvents';
import type { FlowCalendarEvent, FlowEventState } from './flowEvents';

/** 条目来源 */
export type CalendarItemSource = 'flow' | 'personal';

/** 日程类型默认色（与后端 TYPE_COLORS 保持一致） */
export const EVENT_TYPE_COLORS: Record<string, string> = {
  personal: '#0E62FF',
  meeting: '#FF782B',
  task: '#00B996',
  birthday: '#EB2F96',
  holiday: '#FF434D'
};

/** 日程类型默认名称（接口未返回 eventTypeName 时的兜底） */
export const EVENT_TYPE_NAMES: Record<string, string> = {
  personal: '个人日程',
  meeting: '会议',
  task: '任务',
  birthday: '生日',
  holiday: '节假日'
};

/** 无结束时间日程的默认时长（分钟） */
const DEFAULT_DURATION_MINUTES = 30;

/** 视图层统一条目 */
export interface CalendarItem {
  /** 渲染唯一键：重复日程同一序列会有多条发生，必须带时间区分 */
  key: string;
  source: CalendarItemSource;
  /** 业务ID：流程实例ID / 日程ID */
  id: string;
  /** 重复序列ID（删除整个序列时使用） */
  seriesId?: string;
  title: string;
  start: Date;
  /** 后端原始结束时间；null = 未结束 / 未设置 */
  end: Date | null;
  /** 实际绘制终点（进行中流程延伸到当前时刻；无结束日程按默认时长） */
  effectiveEnd: Date;
  allDay: boolean;
  /** 个人日程类型（personal / meeting / task / birthday / holiday） */
  eventType?: string;
  /** 主题色：个人日程取自身颜色，流程按状态取语义色 */
  color: string;
  /** 流程三态（仅 flow） */
  state?: FlowEventState;
  location?: string;
  content?: string | null;
  remindMinutes?: number | null;
  recurrenceRule?: string;
  /** 原始流程实例（点开后跳详情用） */
  flow?: FlowCalendarEvent;
  /** 原始日程（点开后编辑用） */
  personal?: PersonalCalendarEvent;
}

/** 条目按天切片后的一段 */
export interface CalendarItemSegment {
  item: CalendarItem;
  startMinute: number;
  endMinute: number;
  isFirstDay: boolean;
  isLastDay: boolean;
}

const MINUTES_PER_DAY = 24 * 60;

/** 流程状态 → 主题色（与 theme.css 的 --rili-flow-* 令牌同色） */
const FLOW_STATE_COLORS: Record<FlowEventState, string> = {
  running: '#00B996',
  warning: '#FF782B',
  done: '#98A2B3'
};

/** 个人日程 → 统一条目 */
export function toPersonalItem(event: PersonalCalendarEvent): CalendarItem | null {
  const start = parseLocalTime(event.startTime);
  if (!start) return null;

  const rawEnd = parseLocalTime(event.endTime);
  const allDay = Boolean(event.allDay);
  const fallbackEnd = new Date(start.getTime() + DEFAULT_DURATION_MINUTES * 60000);
  const end = rawEnd && rawEnd.getTime() > start.getTime() ? rawEnd : null;
  /**
   * 全天事件的绘制终点 = 最后一天的次日 00:00（半开区间）。
   *
   * 后端把全天结束归一到 23:59:59，直接 start+1 天会把多天全天日程压成 1 天；
   * 按 end 所在日期 + 1 天计算，单天与跨天都能得到正确的天数。
   */
  const allDayEnd = rawEnd && rawEnd.getTime() >= start.getTime() ? rawEnd : start;
  const effectiveEnd = allDay
    ? new Date(allDayEnd.getFullYear(), allDayEnd.getMonth(), allDayEnd.getDate() + 1)
    : (end ?? fallbackEnd);

  const eventType = event.eventType || 'personal';
  const color = event.color || EVENT_TYPE_COLORS[eventType] || EVENT_TYPE_COLORS.personal;

  return {
    // 重复日程展开后同一个 id 会出现多次，必须用「本次发生的开始时间」区分，
    // 否则同一天的两条发生共用同一个 v-for key，Vue 会复用错 DOM。
    key: `p-${event.id}-${event.startTime}`,
    source: 'personal',
    id: event.id,
    seriesId: event.seriesId || event.id,
    title: event.title,
    start,
    end,
    effectiveEnd,
    allDay,
    eventType,
    color,
    location: event.location || undefined,
    content: event.content,
    remindMinutes: numOrNull(event.remindMinutes),
    recurrenceRule: event.recurrenceRule,
    personal: event
  };
}

/** 流程实例 → 统一条目 */
export function toFlowItem(flow: FlowCalendarEvent): CalendarItem {
  return {
    key: `f-${flow.instId}`,
    source: 'flow',
    id: flow.instId,
    title: flow.title,
    start: flow.start,
    end: flow.end,
    effectiveEnd: flow.effectiveEnd,
    allDay: false,
    color: FLOW_STATE_COLORS[flow.state] ?? FLOW_STATE_COLORS.running,
    state: flow.state,
    location: flow.stepName || undefined,
    flow
  };
}

/**
 * 流程条目 → 按紧急程度着色的类名
 *
 * 20261127-chenweihua：月/周视图色块、列表条目、侧栏日程、更多浮层共用这一份判定，
 * 保证同一条流程在每个视图里都是同一个档位色（一般/非流程条目返回空串，保持原配色）。
 * 档位取自 item.flow.urgency（由 useFlowEvents 从接口带进来）。
 */
export function itemUrgencyClass(item: CalendarItem): string {
  const urgency = item.flow?.urgency;
  if (urgency === 'very_urgent') return 'is-very-urgent';
  if (urgency === 'urgent') return 'is-urgent';
  return '';
}

/**
 * 合并流程实例与个人日程
 *
 * @param flows 流程实例
 * @param personals 个人日程（后端已按窗口展开重复序列）
 */
export function buildCalendarItems(flows: FlowCalendarEvent[], personals: PersonalCalendarEvent[]): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const flow of flows) items.push(toFlowItem(flow));
  for (const event of personals) {
    const item = toPersonalItem(event);
    if (item) items.push(item);
  }
  return items.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/**
 * 把条目按天切开，返回「日期 → 片段列表」
 *
 * 规则与流程实例的切片一致：跨天条目在每一天各留一段，
 * 起始天显示时间与标题，后续天只显示延续条。
 */
export function buildItemSegments(items: CalendarItem[]): Map<string, CalendarItemSegment[]> {
  const result = new Map<string, CalendarItemSegment[]>();
  if (!items.length) return result;

  for (const item of items) {
    const start = item.start;
    const end = item.effectiveEnd.getTime() < start.getTime() ? start : item.effectiveEnd;

    const firstDay = startOfDay(start);
    /*
     * 结束时间是「排他」的：22:00-次日 00:00 的事件只应画在当天。
     * 直接用 startOfDay(end) 会多切出次日一整天，所以先回退 1 毫秒再取日期。
     */
    const lastDay = startOfDay(new Date(Math.max(start.getTime(), end.getTime() - 1)));
    // 防御：跨度异常大的脏数据最多切 400 天
    const maxDays = 400;
    let dayCursor = new Date(firstDay);
    let dayIndex = 0;

    while (dayCursor.getTime() <= lastDay.getTime() && dayIndex < maxDays) {
      const dayEnd = new Date(dayCursor.getFullYear(), dayCursor.getMonth(), dayCursor.getDate() + 1);
      const sliceStart = start.getTime() > dayCursor.getTime() ? start : dayCursor;
      const sliceEnd = end.getTime() < dayEnd.getTime() ? end : dayEnd;

      const startMinute = Math.max(0, Math.round((sliceStart.getTime() - dayCursor.getTime()) / 60000));
      const rawEndMinute = Math.round((sliceEnd.getTime() - dayCursor.getTime()) / 60000);
      const endMinute = rawEndMinute <= 0 ? MINUTES_PER_DAY : Math.min(MINUTES_PER_DAY, rawEndMinute);

      const iso = toLocalIso(dayCursor);
      const segment: CalendarItemSegment = {
        item,
        startMinute,
        endMinute,
        isFirstDay: dayCursor.getTime() === firstDay.getTime(),
        isLastDay: dayCursor.getTime() === lastDay.getTime()
      };
      const bucket = result.get(iso);
      if (bucket) bucket.push(segment);
      else result.set(iso, [segment]);

      dayCursor = dayEnd;
      dayIndex += 1;
    }
  }

  for (const segments of result.values()) {
    segments.sort((a, b) => {
      // 全天日程排在同一天的普通日程之前
      if (a.item.allDay !== b.item.allDay) return a.item.allDay ? -1 : 1;
      return a.startMinute - b.startMinute;
    });
  }
  return result;
}

/** 分列后的片段：col 从 0 起，cols 为所在重叠块的总列数 */
export interface LaidOutSegment extends CalendarItemSegment {
  col: number;
  cols: number;
  /** 所属重叠块序号（同一天内从 0 起），把同一块里被折叠的条目归到同一个「更多」入口 */
  cluster: number;
  /** 是否被折叠进「更多」：重叠列数超过上限时，最右侧的若干条 */
  overflow: boolean;
}

/** 判断某列在已排片段里是否与目标片段重叠 */
function hasCollision(cluster: LaidOutSegment[], col: number, segment: CalendarItemSegment): boolean {
  return cluster.some(
    other => other.col === col && other.endMinute > segment.startMinute && other.startMinute < segment.endMinute
  );
}

/**
 * 给同一天的重叠片段分列（时间轴并排显示）
 *
 * 逐段贪心取第一个空列；只在「当前连通重叠块」内比较，块结束后列宽一起回落到 1。
 * 全局比较会让块外不相关的事件永久占列，越往后越窄；块结束不重置则块数会被无限合并。
 *
 * 20261112-chenweihua-新增 maxCols：重叠列数超过上限时，最右侧一列让给「更多」，
 * `col >= maxCols - 1` 的片段标记 overflow 由调用方折叠。原因：几十条同时进行中的
 * 流程会算出几十列，每列宽 4%、标题必然被裁掉 —— 宁可折叠也不把标题挤没。
 *
 * @param segments 同一天的片段，必须按 startMinute 升序（buildItemSegments 已排序）
 * @param maxCols 允许并排的总列数（含「更多」那一列）；不传 = 不限制，保持旧行为
 */
export function layoutSegments(segments: CalendarItemSegment[], maxCols = Number.POSITIVE_INFINITY): LaidOutSegment[] {
  const limit = Math.max(1, maxCols);
  const placed: LaidOutSegment[] = segments.map(segment => ({
    ...segment,
    col: 0,
    cols: 1,
    cluster: 0,
    overflow: false
  }));
  let cluster: LaidOutSegment[] = [];
  let clusterEnd = -1;
  let clusterIndex = -1;

  const flush = () => {
    if (!cluster.length) return;
    const natural = cluster.reduce((max, segment) => Math.max(max, segment.col + 1), 1);
    if (natural > limit) {
      // 超限：最右侧一列留给「更多」，其余超出宽度的全部折叠
      for (const segment of cluster) {
        segment.overflow = segment.col >= limit - 1;
        segment.cols = limit;
      }
    } else {
      for (const segment of cluster) segment.cols = natural;
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const segment of placed) {
    if (cluster.length && segment.startMinute >= clusterEnd) flush();
    if (!cluster.length) clusterIndex += 1;
    let col = 0;
    while (hasCollision(cluster, col, segment)) col += 1;
    segment.col = col;
    segment.cluster = clusterIndex;
    cluster.push(segment);
    clusterEnd = Math.max(clusterEnd, segment.endMinute);
  }
  flush();
  return placed;
}

/** 按日期把条目分组（日程列表视图用） */
export function groupItemsByDay(items: CalendarItem[]): { iso: string; date: Date; items: CalendarItem[] }[] {
  const map = new Map<string, { iso: string; date: Date; items: CalendarItem[] }>();
  for (const item of items) {
    const day = startOfDay(item.start);
    const iso = toLocalIso(day);
    const bucket = map.get(iso);
    if (bucket) bucket.items.push(item);
    else map.set(iso, { iso, date: day, items: [item] });
  }
  return [...map.values()].sort((a, b) => a.iso.localeCompare(b.iso));
}

/** 关键词过滤：标题 / 地点 / 备注 */
export function itemMatchesKeyword(item: CalendarItem, keyword: string): boolean {
  const text = keyword.trim().toLowerCase();
  if (!text) return true;
  const haystack = [item.title, item.location, item.content].filter(Boolean).join(' ').toLowerCase();
  return haystack.includes(text);
}

/** 分类过滤的「全部」值（与 CalendarSearchBar 的下拉口径一致） */
const CATEGORY_ALL = 'all';

/**
 * 分类过滤
 *
 * 流程实例只看「是不是流程」，个人日程看自身 eventType ——
 * 两侧的分类值共用一个下拉，所以判定必须按来源分开，不能拿 eventType 去匹配流程。
 *
 * @param item 日历条目
 * @param categories 已选分类；空数组或含 all 视为不过滤
 */
export function itemMatchesCategory(item: CalendarItem, categories: string[]): boolean {
  if (!categories.length || categories.includes(CATEGORY_ALL)) return true;
  if (item.source === 'flow') return categories.includes('flow');
  return categories.includes(item.eventType || 'personal');
}

/**
 * 人员过滤
 *
 * 个人日程全部属于当前登录用户，人员条件对它没有意义（选了别人会把用户自己的日程全藏掉），
 * 所以只作用于流程实例：用姓名匹配发起人 / 当前处理人。
 *
 * @param item 日历条目
 * @param persons 已选人员；空数组视为不过滤
 */
export function itemMatchesPersons(item: CalendarItem, persons: { name: string }[]): boolean {
  if (!persons.length) return true;
  if (item.source !== 'flow') return true;
  const haystack = `${item.flow?.starterName ?? ''} ${item.flow?.curhandler ?? ''}`;
  return persons.some(person => Boolean(person.name) && haystack.includes(person.name));
}

/** 后端可能把数字序列化成字符串 */
function numOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}
