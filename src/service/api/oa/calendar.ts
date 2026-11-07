/**
 * 20261106-chenweihua-个人日历 API
 *
 * 依赖：@/service/request
 * 被依赖：src/views/_business/rili-calendar（composables/usePersonalEvents、CalendarEventEditor）
 * 约束：
 *  1. 后端接口前缀 /fe/oa/calendar（OaCalendarController），返回体是 R{code,msg,data}，
 *     request 扁平封装已经把 code/data 拆开；
 *  2. startTime / endTime 是 "yyyy-MM-dd HH:mm:ss" 本地时间字符串（无时区后缀），
 *     与流程日历 /workflow/task/calendar 口径一致；
 *  3. 后端 Jackson 配置会把 Number 序列化成字符串，remindMinutes 因此声明成 number | string；
 *  4. 重复日程（recurrenceRule != NONE）由后端按查询窗口展开，返回的每条都带 seriesId，
 *     前端删除时按 seriesId 删除整个序列。
 */
import { request } from '@/service/request';

/** 日程类型：个人 / 会议 / 任务 / 生日 / 节假日 */
export type CalendarEventType = 'personal' | 'meeting' | 'task' | 'birthday' | 'holiday';

/** 重复规则 */
export type CalendarRecurrenceRule = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

/**
 * 重复明细（20261107 新增）
 *
 * 后端目前只认 recurrenceRule，展开逻辑按「同星期 / 同日」等粗粒度处理；
 * 本对象把「每周选周几、每月按日或按第几周周几、每年按月日/按月第几周周几/按季度日」
 * 这些联动条件完整带过去，后端接入展开后直接消费即可，前端不需二次改造。
 * 数字口径：weekday 用 JS getDay（0=周日 … 6=周六）；month 1-12；weekOrdinal 1-5（5=最后）；
 * quarter 1-4；dayOfQuarter 1-92。
 */
export interface CalendarRecurrenceDetail {
  /** 每周：勾选的星期（可多选） */
  weekdays: number[];
  /** 每月/每年：定位方式 */
  byType: 'monthDay' | 'weekDay' | 'quarterDay';
  /** 按日：几号（1-31） */
  dayOfMonth: number;
  /** 每月按周定位：第几周（1-5，5=最后） */
  weekOfMonth: number;
  /** 每年按周定位：几月（1-12） */
  month: number;
  /** 每年按周定位：第几周（1-5，5=最后） */
  weekOrdinal: number;
  /** 每年按周定位：星期（0-6） */
  weekday: number;
  /** 每年按季度定位：季度（1-4） */
  quarter: number;
  /** 每年按季度定位：季度内第几天（1-92） */
  dayOfQuarter: number;
}

/** 日程附件 / 评论附件共用结构（走通用 OSS 上传） */
export interface CalendarAttachment {
  ossId: string;
  name: string;
  url: string;
}

/** 协同人（日程参与人） */
export interface CalendarCollaboratorRef {
  id: string;
  name: string;
  avatar?: string;
}

/** 后端返回的一条日程（重复序列已按窗口展开） */
export interface PersonalCalendarEvent {
  id: string;
  /** 重复序列ID（非重复事件等于 id） */
  seriesId?: string;
  /** 重复序列主记录的开始时间；编辑第 N 次发生时用它回填，避免整条序列被挪位 */
  seriesStartTime?: string | null;
  /** 重复序列主记录的结束时间 */
  seriesEndTime?: string | null;
  title: string;
  content?: string | null;
  /** 本地时间串 yyyy-MM-dd HH:mm:ss */
  startTime: string;
  endTime?: string | null;
  allDay?: boolean;
  eventType?: CalendarEventType | string;
  eventTypeName?: string;
  location?: string | null;
  color?: string;
  /** 提前提醒分钟数；后端 NumberAsString 序列化，可能是字符串 */
  remindMinutes?: number | string | null;
  recurrenceRule?: CalendarRecurrenceRule | string;
  recurring?: boolean;
  createBy?: string | null;
  createTime?: string | null;
  updateTime?: string | null;
}

/** 区间查询参数 */
export interface CalendarEventQuery {
  /** 窗口起点 yyyy-MM-dd HH:mm:ss */
  startTime: string;
  /** 窗口终点 yyyy-MM-dd HH:mm:ss */
  endTime: string;
  /** 标题 / 地点 / 备注关键词 */
  keyword?: string;
  /** 日程类型 */
  eventType?: string;
}

/** 新建 / 编辑日程的请求体 */
export interface CalendarEventSavePayload {
  title: string;
  startTime: string;
  endTime?: string | null;
  allDay?: boolean;
  eventType?: string;
  location?: string | null;
  color?: string | null;
  remindMinutes?: number | null;
  recurrenceRule?: string;
  content?: string | null;
  /** 日程内容（富文本 HTML，20261107 新增；后端未支持前由前端本地层暂存） */
  richContent?: string | null;
  /** 日程附件（20261107 新增） */
  attachments?: CalendarAttachment[];
  /** 重复明细（20261107 新增；recurrenceRule 非 NONE 时携带联动选择结果） */
  recurrenceDetail?: CalendarRecurrenceDetail | null;
  /** 协同人（日程参与人，20261107 新增） */
  collaborators?: CalendarCollaboratorRef[];
}

/**
 * 查询窗口内的日程
 *
 * @param params 时间窗口（闭区间）
 * @param signal 取消信号：翻页时丢弃在飞的旧查询
 */
export function fetchCalendarEvents(params: CalendarEventQuery, signal?: AbortSignal) {
  return request<PersonalCalendarEvent[]>({
    url: '/fe/oa/calendar/events',
    method: 'get',
    params,
    signal
  });
}

/** 查询单条日程 */
export function fetchCalendarEvent(id: string) {
  return request<PersonalCalendarEvent>({
    url: `/fe/oa/calendar/events/${encodeURIComponent(id)}`,
    method: 'get'
  });
}

/** 新建日程 */
export function createCalendarEvent(data: CalendarEventSavePayload) {
  return request<PersonalCalendarEvent>({
    url: '/fe/oa/calendar/events',
    method: 'post',
    data
  });
}

/** 编辑日程（重复事件修改整个序列） */
export function updateCalendarEvent(id: string, data: CalendarEventSavePayload) {
  return request<PersonalCalendarEvent>({
    url: `/fe/oa/calendar/events/${encodeURIComponent(id)}`,
    method: 'put',
    data
  });
}

/** 删除日程（重复事件删除整个序列） */
export function deleteCalendarEvent(id: string) {
  // 泛型实参用 null 而非 void：@typescript-eslint/no-invalid-void-type 不允许 void 出现在泛型里，
  // 后端返回 R<Void>（data 为 null），语义一致。
  return request<null>({
    url: `/fe/oa/calendar/events/${encodeURIComponent(id)}`,
    method: 'delete'
  });
}
