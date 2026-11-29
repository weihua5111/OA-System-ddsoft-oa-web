/**
 * 项目/会议/日程类型定义
 *
 * 20261128-chenweihua：旧项目管理模块已整体下线，原本在这里的项目、任务、流程、
 * 打卡、值班、排名、新闻、看板、甘特、统计等类型一并移除。仅保留其它模块仍在使用的：
 *   · ApiResult / PageResult：合约等模块的接口约定；
 *   · Meeting / MeetingQuery：工作流人员选择器；
 *   · Schedule / ScheduleQuery：关联选择器。
 *
 * @author chenweihua
 * @since 2026-11-28
 */

/** 通用 API 响应结果 */
export interface ApiResult<T = unknown> {
  code: number | string;
  message: string;
  data: T;
}

/** 分页结果 */
export interface PageResult<T = unknown> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 会议状态 */
export type MeetingStatus = 'not_started' | 'starting' | 'ongoing' | 'completed';

/** 会议室 */
export interface MeetingRoom {
  id: string;
  name: string;
  capacity?: number;
  location?: string;
  equipment?: string[];
}

/** 会议信息 */
export interface Meeting {
  id: string;
  title: string;
  room?: MeetingRoom;
  status: MeetingStatus;
  statusText?: string;
  beginDate: string;
  endDate?: string;
  deadline?: string;
  organizer?: {
    id: number;
    name: string;
    photo?: string;
  };
  attendees?: Array<{
    id: number;
    name: string;
    photo?: string;
  }>;
  description?: string;
  location?: string;
  signUpCount?: number;
  createTime?: string;
}

/** 会议查询参数 */
export interface MeetingQuery {
  status?: string;
  page?: number;
  pageSize?: number;
  keyword?: string;
  roomId?: string;
  startDate?: string;
  endDate?: string;
}

/** 日程类型 */
export type ScheduleType = 'meeting' | 'task' | 'reminder' | 'other';

/** 日程 */
export interface Schedule {
  id: string;
  title: string;
  description?: string;
  type: ScheduleType;
  startTime: string;
  endTime?: string;
  date: string;
  color?: string;
  bgcolor?: string;
  location?: string;
  attendees?: string[];
  status?: string;
  createTime?: string;
}

/** 日程查询参数 */
export interface ScheduleQuery {
  startDate?: string;
  endDate?: string;
  type?: string;
  page?: number;
  pageSize?: number;
}
