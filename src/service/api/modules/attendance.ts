/**
 * CRM 考勤读取 API（老 /attendance 读端点的唯一保留集）
 *
 * 20261117-chenweihua：宿主考勤 5 个页面与写端点已下架；
 * 这里只保留 CRM「考勤日历 / 考勤统计 / 移动签到 / 员工绩效」四个页面仍在用的
 * 4 个读接口，后端实现已迁至 flowengine-crm-*，对外 URL 不变。
 */
import { request as flatRequest } from '@/service/request';

/**
 * 解包后的请求函数。
 *
 * 20261104-chenweihua：`request` 由 createFlatRequest 创建，成功与失败都 resolve 成
 * `{ data, error, response }` 包装对象（业务 code 非 0/200 才 re-throw）。
 * error 非空即抛出，成功只返回内层 data。
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

// ==================== CRM 仍在使用考勤读接口 ====================

/** 获取月度打卡记录（CRM 考勤日历 / 员工绩效用） */
export function fetchMonthRecords(startDate: string, endDate: string) {
  return request<AttendanceMonthRecord[]>({
    url: '/attendance/monthRecords',
    method: 'get',
    params: { startDate, endDate }
  });
}

/** 获取外勤打卡记录（CRM 移动签到用） */
export function fetchOutsideRecords(startDate?: string, endDate?: string) {
  return request<AttendanceOutsideRecord[]>({
    url: '/attendance/outsideRecords',
    method: 'get',
    params: { startDate, endDate }
  });
}

/** 获取考勤统计（CRM 考勤日历用） */
export function fetchAttendanceStatistics(startDate: string, endDate: string) {
  return request<AttendanceStatistics>({
    url: '/attendance/statistics',
    method: 'get',
    params: { startDate, endDate }
  });
}

/** 管理端：按部门 / 人员查全员考勤汇总（CRM 考勤统计 / 员工绩效用） */
export function fetchAttendanceUserSummaries(params: AttendanceUserSummaryQuery) {
  return request<AttendanceUserSummary[]>({
    url: '/attendance/admin/userSummaries',
    method: 'get',
    params
  });
}

// ==================== 类型定义 ====================

/**
 * 月度打卡记录
 *
 * 后端实际返回的是 `CheckInRecordResponseDTO`（**上班 / 下班各一条记录**，靠 checkInType 区分：
 * '1' = 签到，'2' = 签退），不是「一天一行、签到签退两个字段」的结构。
 */
export interface AttendanceMonthRecord {
  id: number;
  userId: number;
  userName: string;
  deptId: number;
  deptName: string;
  /** yyyy-MM-dd */
  checkInDate: string;
  /** HH:mm */
  checkInTime: string;
  /** '1' 上班签到 / '2' 下班签退 */
  checkInType: string;
  /** 签到 / 签退 */
  checkInTypeName: string;
  /** 正常 / 迟到 / 早退 */
  status: string;
  shiftName: string;
  abnormalMinutes: number;
  /** 设备类型码 */
  device: string;
  /** 设备类型名（手机 / 考勤机…） */
  deviceName: string;
  ipAddress: string;
  actualAddress: string;
  actualLongitude: number;
  actualLatitude: number;
  createTime: string;
  /** 旧版前端字段（后端不再返回，保留声明避免旧页面报错） */
  checkOutTime?: string;
  checkInStatus?: string;
  checkOutStatus?: string;
  lateMinutes?: number;
  earlyLeaveMinutes?: number;
  absent?: string;
}

/** 外勤打卡记录 */
export interface AttendanceOutsideRecord {
  id: number;
  userId: number;
  userName: string;
  deptId: number;
  deptName: string;
  checkType: string;
  checkTypeName: string;
  checkDate: string;
  checkTime: string;
  locationName: string;
  address: string;
  longitude: number;
  latitude: number;
  remark: string;
  attachments: string;
}

/**
 * 考勤统计
 *
 * 后端字段为 Integer（可空）；出差 / 外勤 / 请假三项服务层没有算，实际返回 null。
 */
export interface AttendanceStatistics {
  userId: number;
  userName: string;
  /** 应到天数 */
  shouldAttendDays: number | null;
  /** 实到天数 */
  actualAttendDays: number | null;
  /** 正常天数 */
  normalDays: number | null;
  /** 迟到天数 */
  lateDays: number | null;
  /** 早退天数 */
  earlyLeaveDays: number | null;
  /** 缺勤天数 */
  absentDays: number | null;
  /** 迟到总时长（分钟） */
  totalLateMinutes: number | null;
  /** 早退总时长（分钟） */
  totalEarlyLeaveMinutes: number | null;
  /** 出差天数 */
  businessTripDays: number | null;
  /** 外勤天数 */
  outsideDays: number | null;
  /** 请假天数 */
  leaveDays: number | null;
  /** 旧版前端字段（后端不再返回，保留声明避免旧页面报错） */
  totalWorkDays?: number;
  actualWorkDays?: number;
  lateMinutes?: number;
  earlyLeaveMinutes?: number;
  normalRate?: string;
  checkInRecords?: AttendanceMonthRecord[];
}

/** 管理端全员考勤汇总的查询参数（都可选，留空表示不限） */
export interface AttendanceUserSummaryQuery {
  /** 部门 id，留空查全部部门 */
  deptId?: string;
  /** 用户 id，留空查全部人员 */
  userId?: string;
  /** 开始日期 yyyy-MM-dd（含） */
  startDate?: string;
  /** 结束日期 yyyy-MM-dd（含） */
  endDate?: string;
}

/**
 * 某人某天的考勤记录（全员汇总里的一天）
 *
 * `days` 只含有打卡或缺卡记录的日子，周末与没有记录的日子不会出现在数组里。
 */
export interface AttendanceUserDayItem {
  /** yyyy-MM-dd */
  checkDate: string;
  /** 当天整体状态：正常 / 迟到 / 早退 / 异常 */
  status: string;
  /** HH:mm:ss，无上班打卡为 null */
  checkInTime: string | null;
  /** HH:mm:ss，无下班打卡为 null */
  checkOutTime: string | null;
  /** 当天迟到分钟 */
  lateMinutes: number | null;
  /** 当天早退分钟 */
  earlyLeaveMinutes: number | null;
  /**
   * 当天是否缺卡。
   * null 表示当天没有缺卡记录，判断缺卡只能用 `absent === true`。
   */
  absent: boolean | null;
}

/**
 * 管理端全员考勤汇总（一个人一行）
 * 对应 `GET /attendance/admin/userSummaries`，数组直接挂在 data 上。
 */
export interface AttendanceUserSummary {
  userId: string;
  userName: string;
  deptId: string;
  deptName: string;
  /** 正常天数（按天去重） */
  normalDays: number;
  /** 迟到次数（按天去重） */
  lateDays: number;
  /** 早退次数（按天去重） */
  earlyLeaveDays: number;
  /** 缺卡天数 */
  absentDays: number;
  /** 累计迟到分钟 */
  totalLateMinutes: number;
  /** 累计早退分钟 */
  totalEarlyLeaveMinutes: number;
  /** 每天一条，只含有打卡或缺卡记录的日子 */
  days: AttendanceUserDayItem[];
}
