/**
 * 考勤打卡模块 API
 * @author chenweihua
 * @version 1.0.0
 */
import { request } from '@/service/request';

// ==================== 打卡签到 API ====================

/** 上班打卡 */
export function fetchCheckIn(data: {
  device: number;
  truthInfos?: string;
  truthAddress?: string;
  truthLng?: number;
  truthLat?: number;
}) {
  return request<void>({
    url: '/attendance/checkIn',
    method: 'post',
    data
  });
}

/** 下班打卡 */
export function fetchCheckOut(data: {
  device: number;
  truthInfos?: string;
  truthAddress?: string;
  truthLng?: number;
  truthLat?: number;
}) {
  return request<void>({
    url: '/attendance/checkOut',
    method: 'post',
    data
  });
}

/** 外勤打卡 */
export function fetchOutsideCheckIn(data: {
  checkType: string;
  checkDate: string;
  checkTime: string;
  locationName: string;
  address: string;
  longitude: number;
  latitude: number;
  remark?: string;
}) {
  return request<void>({
    url: '/attendance/outsideCheckIn',
    method: 'post',
    data
  });
}

/** 获取当日打卡记录 */
export function fetchTodayRecords() {
  return request<AttendanceTodayRecord[]>({
    url: '/attendance/todayRecords',
    method: 'get'
  });
}

/** 获取月度打卡记录 */
export function fetchMonthRecords(startDate: string, endDate: string) {
  return request<AttendanceMonthRecord[]>({
    url: '/attendance/monthRecords',
    method: 'get',
    params: { startDate, endDate }
  });
}

/** 获取外勤打卡记录 */
export function fetchOutsideRecords(startDate?: string, endDate?: string) {
  return request<AttendanceOutsideRecord[]>({
    url: '/attendance/outsideRecords',
    method: 'get',
    params: { startDate, endDate }
  });
}

/** 获取考勤统计 */
export function fetchAttendanceStatistics(startDate: string, endDate: string) {
  return request<AttendanceStatistics>({
    url: '/attendance/statistics',
    method: 'get',
    params: { startDate, endDate }
  });
}

/** 获取用户考勤地点 */
export function fetchUserLocation() {
  return request<AttendanceLocation>({
    url: '/attendance/userLocation',
    method: 'get'
  });
}

// ==================== 考勤管理 API ====================

/** 获取考勤地点列表 */
export function fetchLocationList() {
  return request<AttendanceLocation[]>({
    url: '/attendance/admin/locations',
    method: 'get'
  });
}

/** 获取考勤地点详情 */
export function fetchLocationDetail(id: number) {
  return request<AttendanceLocation>({
    url: `/attendance/admin/location/${id}`,
    method: 'get'
  });
}

/**
 * 考勤地点表单 → 后端 DTO 字段映射
 *
 * 页面表单用 name/radius/status，后端 AttendanceLocationRequestDTO
 * 要 locName/checkRadius/allowOutside。字段名对不上时后端 @Validated 会 400。
 */
function toLocationDto(data: Record<string, any>) {
  return {
    id: data.id,
    locName: data.name ?? data.locName,
    address: data.address,
    longitude: data.longitude,
    latitude: data.latitude,
    checkRadius: data.radius ?? data.checkRadius,
    allowOutside: data.type ?? data.allowOutside,
    remark: data.remark,
    userIds: data.userIds
  };
}

/** 创建考勤地点 */
export function fetchCreateLocation(data: Record<string, any>) {
  return request<void>({
    url: '/attendance/admin/location',
    method: 'post',
    data: toLocationDto(data)
  });
}

/** 更新考勤地点 */
export function fetchUpdateLocation(data: Record<string, any>) {
  return request<void>({
    url: '/attendance/admin/location',
    method: 'put',
    data: toLocationDto(data)
  });
}

/** 删除考勤地点 */
export function fetchDeleteLocation(id: number) {
  return request<void>({
    url: `/attendance/admin/location/${id}`,
    method: 'delete'
  });
}

/** 获取考勤组列表 */
export function fetchGroupList() {
  return request<AttendanceGroup[]>({
    url: '/attendance/admin/groups',
    method: 'get'
  });
}

/** 获取考勤组详情 */
export function fetchGroupDetail(id: number) {
  return request<AttendanceGroup>({
    url: `/attendance/admin/group/${id}`,
    method: 'get'
  });
}

/**
 * 考勤组表单 → 后端 DTO 字段映射
 *
 * 页面表单用 name/workStartTime/workEndTime/status，后端
 * AttendanceGroupRequestDTO 要 groupName/startTime/endTime/enable。
 * 字段名对不上时后端 @Validated 的必填校验收不到值，直接 400。
 */
function toGroupDto(data: Record<string, any>) {
  return {
    id: data.id,
    groupName: data.name ?? data.groupName,
    startTime: data.workStartTime ?? data.startTime,
    endTime: data.workEndTime ?? data.endTime,
    enable: data.status ?? data.enable,
    userIds: data.userIds
  };
}

/** 创建考勤组 */
export function fetchCreateGroup(data: Record<string, any>) {
  return request<void>({
    url: '/attendance/admin/group',
    method: 'post',
    data: toGroupDto(data)
  });
}

/** 更新考勤组 */
export function fetchUpdateGroup(data: Record<string, any>) {
  return request<void>({
    url: '/attendance/admin/group',
    method: 'put',
    data: toGroupDto(data)
  });
}

/** 删除考勤组 */
export function fetchDeleteGroup(id: number) {
  return request<void>({
    url: `/attendance/admin/group/${id}`,
    method: 'delete'
  });
}

/** 获取用户考勤组 */
export function fetchUserGroups(userId: number) {
  return request<AttendanceGroup[]>({
    url: `/attendance/admin/userGroups/${userId}`,
    method: 'get'
  });
}

/** 获取考勤规则列表 */
export function fetchRuleList() {
  return request<AttendanceRule[]>({
    url: '/attendance/admin/rules',
    method: 'get'
  });
}

/** 获取考勤规则详情 */
export function fetchRuleDetail(id: number) {
  return request<AttendanceRule>({
    url: `/attendance/admin/rule/${id}`,
    method: 'get'
  });
}

/** 「当天的第几秒」转 HH:mm */
function toTimeText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * 考勤规则表单 → 后端 DTO 字段映射
 *
 * 页面的表单字段名是按界面语义定的（name/workStartTime/lateMinutes），
 * 后端 AttendanceRuleRequestDTO 用的是 ruleName/workStartTime/lateAllowMinutes，
 * 两边对不上。后端加上 @Validated 后必填字段收不到就直接 400，
 * 这里在 api 层统一改名，页面表单与展示逻辑不必跟着改。
 */
function toRuleDto(data: Record<string, any>) {
  return {
    id: data.id,
    ruleName: data.name ?? data.ruleName,
    // NTimePicker 的值是「当天的第几秒」，后端要 HH:mm 字符串
    workStartTime: typeof data.workStartTime === 'number' ? toTimeText(data.workStartTime) : data.workStartTime,
    workEndTime: typeof data.workEndTime === 'number' ? toTimeText(data.workEndTime) : data.workEndTime,
    lateAllowMinutes: data.lateMinutes ?? data.lateAllowMinutes,
    earlyLeaveAllowMinutes: data.earlyLeaveMinutes ?? data.earlyLeaveAllowMinutes,
    groupId: data.groupId,
    enable: data.status ?? data.enable,
    remark: data.remark
  };
}

/** 创建考勤规则 */
export function fetchCreateRule(data: Record<string, any>) {
  return request<void>({
    url: '/attendance/admin/rule',
    method: 'post',
    data: toRuleDto(data)
  });
}

/** 更新考勤规则 */
export function fetchUpdateRule(data: Record<string, any>) {
  return request<void>({
    url: '/attendance/admin/rule',
    method: 'put',
    data: toRuleDto(data)
  });
}

/** 删除考勤规则 */
export function fetchDeleteRule(id: number) {
  return request<void>({
    url: `/attendance/admin/rule/${id}`,
    method: 'delete'
  });
}

/** 获取考勤组下的规则 */
export function fetchGroupRules(groupId: number) {
  return request<AttendanceRule[]>({
    url: `/attendance/admin/group/${groupId}/rules`,
    method: 'get'
  });
}

// ==================== 类型定义 ====================

/** 当日打卡记录 */
export interface AttendanceTodayRecord {
  id: number;
  locationId: number;
  ruleId: number;
  groupId: number;
  userId: number;
  userName: string;
  deptId: number;
  deptName: string;
  checkInDate: string;
  checkInTime: string;
  checkInType: string;
  checkInTypeName: string;
  status: string;
  shiftName: string;
  abnormalMinutes: number;
  device: string;
  deviceName: string;
  ipAddress: string;
  actualAddress: string;
  actualLongitude: number;
  actualLatitude: number;
}

/**
 * 月度打卡记录
 *
 * 20261027-chenweihua：后端 `/attendance/monthRecords` 实际返回的是
 * `CheckInRecordResponseDTO`（**上班 / 下班各一条记录**，靠 checkInType 区分：
 * '1' = 签到，'2' = 签退），不是「一天一行、签到签退两个字段」的结构。
 * 早先把 checkOutTime / lateMinutes 这些字段当成后端返回，实际全是 undefined，
 * 页面上「迟到 / 早退」统计永远算成 0。这里按后端真实字段对齐，
 * 旧字段保留为可选，避免老页面编译不过。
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
 * 20261027-chenweihua：后端 `/attendance/statistics` 返回
 * `AttendanceStatisticsResponseDTO`，字段是 shouldAttendDays / normalDays /
 * lateDays / earlyLeaveDays / absentDays / totalLateMinutes …，
 * 早前端写的那套 totalWorkDays / normalRate 是对不上的，这里按后端字段对齐。
 */
export interface AttendanceStatistics {
  userId: number;
  userName: string;
  /** 应到天数 */
  shouldAttendDays: number;
  /** 实到天数 */
  actualAttendDays: number;
  /** 正常天数 */
  normalDays: number;
  /** 迟到天数 */
  lateDays: number;
  /** 早退天数 */
  earlyLeaveDays: number;
  /** 缺勤天数 */
  absentDays: number;
  /** 迟到总时长（分钟） */
  totalLateMinutes: number;
  /** 早退总时长（分钟） */
  totalEarlyLeaveMinutes: number;
  /** 出差天数 */
  businessTripDays: number;
  /** 外勤天数 */
  outsideDays: number;
  /** 请假天数 */
  leaveDays: number;
  /** 旧版前端字段（后端不再返回，保留声明避免旧页面报错） */
  totalWorkDays?: number;
  actualWorkDays?: number;
  lateMinutes?: number;
  earlyLeaveMinutes?: number;
  normalRate?: string;
  checkInRecords?: AttendanceMonthRecord[];
}

/** 考勤地点 */
export interface AttendanceLocation {
  id: number;
  locName: string;
  address: string;
  longitude: number;
  latitude: number;
  checkRadius: number;
  allowOutside: string;
  remark: string;
}

/** 考勤组 */
export interface AttendanceGroup {
  id: number;
  groupName: string;
  uuid: string;
  startTime: string;
  endTime: string;
  enable: string;
}

/** 考勤规则 */
export interface AttendanceRule {
  id: number;
  ruleName: string;
  workStartTime: string;
  workEndTime: string;
  lateAllowMinutes: number;
  earlyLeaveAllowMinutes: number;
  groupId: number;
  enable: string;
  remark: string;
}
