/**
 * 考勤打卡模块 API
 * @author chenweihua
 * @version 1.0.0
 */
import { request as flatRequest } from '@/service/request';

/**
 * 解包后的请求函数。
 *
 * 20261104-chenweihua：`request` 由 createFlatRequest 创建，成功与失败都 resolve 成
 * `{ data, error, response }` 包装对象（业务 code 非 0/200 才 re-throw）。
 * 本模块原先直接把包装对象当业务数据返回，而各处 TS 签名却写的是 `request<T>`（承诺返回 T）——
 * **类型与运行时不一致**，于是：
 *   · CRM「员工绩效」页拿到的是 `{data: [...]}` 而不是数组，
 *     `checkinByOwner` 里 `list.forEach` 抛 TypeError；
 *   · 该页的 catch 是静默的（保留原数据），于是表格恒为「无数据」，
 *     控制台与接口日志都看不出异常（后端明明返回了 7 行）。
 *   · 同源的「考勤统计」「移动打卡」「考勤日历」与宿主考勤几个页一起中招。
 * 现在与 crms.ts 一致：error 非空即抛出，成功只返回内层 data。
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

// ==================== 打卡签到 API ====================

/** 上班打卡 */
export function fetchCheckIn(data: {
  device: number;
  truthInfos?: string;
  truthAddress?: string;
  truthLng?: number;
  truthLat?: number;
}) {
  return request<undefined>({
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
  return request<undefined>({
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
  return request<undefined>({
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
  return request<undefined>({
    url: '/attendance/admin/location',
    method: 'post',
    data: toLocationDto(data)
  });
}

/** 更新考勤地点 */
export function fetchUpdateLocation(data: Record<string, any>) {
  return request<undefined>({
    url: '/attendance/admin/location',
    method: 'put',
    data: toLocationDto(data)
  });
}

/** 删除考勤地点 */
export function fetchDeleteLocation(id: number) {
  return request<undefined>({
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
  return request<undefined>({
    url: '/attendance/admin/group',
    method: 'post',
    data: toGroupDto(data)
  });
}

/** 更新考勤组 */
export function fetchUpdateGroup(data: Record<string, any>) {
  return request<undefined>({
    url: '/attendance/admin/group',
    method: 'put',
    data: toGroupDto(data)
  });
}

/** 删除考勤组 */
export function fetchDeleteGroup(id: number) {
  return request<undefined>({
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

/**
 * 管理端：按部门 / 人员查全员考勤汇总
 *
 * 20261031-chenweihua：管理端全员查询端点。返回的是**数组**（行直接在 data 里，
 * 不是分页对象），一行一个人，含当月每天的状态与该人的汇总数字。
 * 注意：只返回**有打卡 / 缺卡记录**的人，没有记录的人不会出现在结果里，
 * 页面上要用人员目录补足这些行。
 */
export function fetchAttendanceUserSummaries(params: AttendanceUserSummaryQuery) {
  return request<AttendanceUserSummary[]>({
    url: '/attendance/admin/userSummaries',
    method: 'get',
    params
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
  return request<undefined>({
    url: '/attendance/admin/rule',
    method: 'post',
    data: toRuleDto(data)
  });
}

/** 更新考勤规则 */
export function fetchUpdateRule(data: Record<string, any>) {
  return request<undefined>({
    url: '/attendance/admin/rule',
    method: 'put',
    data: toRuleDto(data)
  });
}

/** 删除考勤规则 */
export function fetchDeleteRule(id: number) {
  return request<undefined>({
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
 *
 * 20261104-chenweihua：后端这些字段全是 `Integer`（可空），
 * 且出差 / 外勤 / 请假三项**服务层没有算**，实际返回 null ⇒ 这里如实声明成可空。
 * 声明成不可空会让「null 天」直接拼进页面文案（请假日历页曾显示「请假: null天」）。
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
 * 20261031-chenweihua：`days` **只含有打卡或缺卡记录的日子**，
 * 周末与没有记录的日子根本不会出现在数组里（页面按「查不到就是没有记录」处理）。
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
   *
   * 20261031-chenweihua：**null 表示当天没有缺卡记录**（不是 false），
   * 判断缺卡只能用 `absent === true`，不能拿 null 一律当 false 兜底。
   */
  absent: boolean | null;
}

/**
 * 管理端全员考勤汇总（一个人一行）
 *
 * 20261031-chenweihua：对应 `GET /attendance/admin/userSummaries`，
 * 数组直接挂在 data 上（不是分页对象）。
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
