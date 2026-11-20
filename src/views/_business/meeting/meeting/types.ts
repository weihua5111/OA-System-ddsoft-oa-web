/**
 * 会议模块类型定义
 * Meeting 模块
 *
 * 定义会议相关的接口类型
 */
import type { UserInfo } from '@/types';

/** ========== 会议状态枚举 ========== */
export type MeetingStatus = '未开始' | '即将开始' | '进行中' | '已完成' | '已取消';

/** 会议状态映射 */
export const MEETING_STATUS_MAP: Record<MeetingStatus, { label: string; color: string; bgColor: string }> = {
  未开始: { label: '未开始', color: '#8c8c8c', bgColor: '#f5f5f5' },
  即将开始: { label: '即将开始', color: '#FF685E', bgColor: '#fff1f0' },
  进行中: { label: '进行中', color: '#1890FF', bgColor: '#e6f7ff' },
  已完成: { label: '已完成', color: '#52C41A', bgColor: '#f6ffed' },
  已取消: { label: '已取消', color: '#8c8c8c', bgColor: '#f5f5f5' }
};

/** ========== 会议基本类型 ========== */

/**
 * 会议基本信息
 */
export interface MeetingBase {
  /** 会议ID */
  id: string;
  /** 会议标题 */
  title: string;
  /** 会议类型 */
  type?: string;
  /** 会议类型名称 */
  typeName?: string;
  /** 会议状态 */
  status?: MeetingStatus;
  /** 会议状态名称（后端 getStatusText 下发） */
  statusText?: string;
  /** 开始时间 */
  beginDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 报名截止时间 */
  deadline?: string;
  /** 会议内容 */
  content?: string;
  /** 通知文本 */
  noticeText?: string;
  /** 通知类型 */
  noticeType?: string;
  /** 提前多少分钟提醒 */
  noticeBeforeMinutes?: number;
  /** 提醒次数 */
  noticeTimes?: number;
  /** 提醒间隔（分钟） */
  noticeTimeInterval?: number;
  /** 创建时间 */
  createDate?: string;
  /** 创建人 */
  createBy?: UserInfo;
  /** 创建人ID */
  createById?: number;
  /** 会议室ID */
  roomId?: string;
  /** 会议室名称（列表接口平铺下发） */
  roomName?: string;
  /** 会议室 */
  room?: MeetingRoom;
  /** 新建人姓名（列表接口平铺下发） */
  createByName?: string;
  /** 主持人ID */
  hostUserId?: number;
  /** 主持人 */
  hostUser?: UserInfo;
  /** 记录人ID */
  logUserId?: number;
  /** 记录人 */
  logUser?: UserInfo;
  /** 发起人ID */
  convenor?: number;
  /** 发起人 */
  publisher?: UserInfo;
  /** 参与人数 */
  userCount?: number;
  /** 报名标识 0-不参加 1-参加 */
  joinFlag?: string;
  /** 签到标识 0-未签到 1-已签到 */
  signFlag?: string;
  /** 会议时长（分钟） */
  duration?: number;
}

/**
 * 会议详情
 */
export interface MeetingDetail extends MeetingBase {
  /** 参与人列表 */
  oaMeetingPersonList?: MeetingPerson[];
  /** 参与部门列表 */
  oaMeetingDeptList?: MeetingDept[];
  /** 会议议程列表 */
  oaMeetingAgendaList?: MeetingAgenda[];
  /** 附件列表 */
  dataFileList?: MeetingFile[];
  /** 相关数据列表 */
  sysDataList?: SysData[];
  /** 会议纪要列表 */
  meetingMinutesList?: MeetingMinutes[];
}

/**
 * 会议参与人
 */
export interface MeetingPerson {
  /** ID */
  id?: string;
  /** 会议ID */
  meetingId?: string;
  /** 用户ID */
  userId?: number;
  /** 用户信息 */
  user?: UserInfo;
  /** 类型 1-参与 2-请假 */
  type?: string;
  /** 报名标识 0-不参加 1-参加 */
  joinFlag?: string;
  /** 签到标识 0-未签到 1-已签到 */
  signFlag?: string;
  /** 签到时间 */
  signDate?: string;
  /** 是否已读 0-未读 1-已读 */
  readFlag?: number;
  /** 备注 */
  memo?: string;
}

/**
 * 会议参与部门
 */
export interface MeetingDept {
  /** ID */
  id?: string;
  /** 会议ID */
  meetingId?: string;
  /** 部门ID */
  deptId?: number;
  /** 部门信息 */
  dept?: {
    id?: number;
    name?: string;
    title?: string;
  };
  /** 类型 1-参与 2-请假 */
  type?: string;
  /** 报名人数 */
  joinCount?: number;
  /** 请假人数 */
  leaveCount?: number;
  /** 是否已读 0-未读 1-已读 */
  readFlag?: number;
  /** 备注 */
  memo?: string;
}

/**
 * 会议部门人员
 */
export interface MeetingDeptPerson {
  /** ID */
  id?: string;
  /** 会议ID */
  meetingId?: string;
  /** 部门ID */
  deptId?: number;
  /** 部门 */
  dept?: {
    id?: number;
    name?: string;
  };
  /** 用户ID */
  userId?: number;
  /** 用户信息 */
  user?: UserInfo;
  /** 类型 1-参与 2-请假 */
  type?: string;
  /** 签到标识 0-未签到 1-已签到 */
  signFlag?: number;
  /** 签到时间 */
  signDate?: string;
}

/** ========== 会议议程 ========== */

/**
 * 会议议程
 */
export interface MeetingAgenda {
  /** 议程ID */
  id?: string;
  /** 会议ID */
  meetingId?: string;
  /** 排序号 */
  sort?: number;
  /** 议程标题 */
  title?: string;
  /** 议程内容 */
  content?: string;
  /** 议题结论 */
  conclusion?: string;
  /** 汇报部门ID */
  reportDeptId?: number;
  /** 汇报部门 */
  reportDept?: {
    id?: number;
    name?: string;
    title?: string;
  };
  /** 汇报人ID */
  reportUserId?: number;
  /** 汇报人 */
  reportUser?: UserInfo;
  /** 事项列表 */
  matterList?: AgendaMatter[];
}

/**
 * 议程事项（交办任务）
 */
export interface AgendaMatter {
  /** 事项ID */
  id?: string;
  /** 议程ID */
  agendaId?: string;
  /** 事项名称 */
  name?: string;
  /** 事项内容 */
  content?: string;
  /** 截止时间 */
  deadline?: string;
  /** 负责人列表 */
  personList?: UserInfo[];
  /** 相关数据 */
  sysDataList?: SysData[];
}

/** ========== 会议纪要 ========== */

/**
 * 会议纪要
 */
export interface MeetingMinutes {
  /** 纪要ID */
  id?: string;
  /** 会议ID */
  meetingId?: string;
  /** 纪要标题 */
  title?: string;
  /** 纪要内容 */
  content?: string;
  /** 特别备注 */
  memo?: string;
  /** 通知文本 */
  noticeText?: string;
  /** 通知类型 */
  noticeType?: string;
  /** 创建时间 */
  createDate?: string;
  /** 创建时间（后端字段名） */
  createTime?: string;
  /** 创建人 */
  createBy?: UserInfo;
  /** 创建人姓名（后端平铺下发） */
  createByName?: string;
  /** 附件列表 */
  dataFileList?: MeetingFile[];
  /** 抄送人列表 */
  personList?: Array<{ user?: UserInfo; userId?: number }>;
  /** 相关数据 */
  sysDataList?: SysData[];
  /** 议程详情列表 */
  agendaDetailsList?: AgendaDetails[];
}

/**
 * 议程详情（纪要中的议程）
 */
export interface AgendaDetails {
  /** 议程ID */
  id?: string;
  /** 会议纪要ID */
  minutesId?: string;
  /** 议程标题 */
  title?: string;
  /** 讨论内容 */
  content?: string;
  /** 汇报部门 */
  reportDept?: {
    id?: number;
    name?: string;
    title?: string;
  };
  /** 汇报人 */
  reportUser?: UserInfo;
  /** 议题结论 */
  conclusion?: string;
  /** 事项列表 */
  matterList?: AgendaMatter[];
}

/** ========== 会议室 ========== */

/**
 * 会议室
 */
export interface MeetingRoom {
  /** 会议室ID */
  id: string;
  /** 会议室名称 */
  name: string;
  /** 会议室地点 */
  address?: string;
  /** 会议室类型 */
  type?: string;
  /** 会议室类型名称 */
  typeVal?: string;
  /** 会议室容量 */
  capacity?: number;
  /** 会议室设备 */
  device?: string;
  /** 归属公司ID */
  companyId?: number;
  /** 归属公司 */
  company?: {
    id?: number;
    name?: string;
  };
  /** 备注 */
  memo?: string;
  /** 开放日（逗号分隔，如"1,2,3,4,5"表示周一至周五） */
  openDays?: string;
  /** 开始开放时间 */
  beginOpenTime?: string;
  /** 结束开放时间 */
  endOpenTime?: string;
  /** 会议室图片列表 */
  picList?: Array<{
    id?: string;
    filePath?: string;
  }>;
}

/**
 * 会议室查询参数
 */
export interface MeetingRoomQuery {
  /** 会议室名称 */
  name?: string;
  /** 会议室设备 */
  device?: string;
  /** 归属公司ID */
  companyId?: number;
  /** 容量 */
  capacity?: number;
}

/** ========== 附件相关 ========== */

/**
 * 会议附件
 */
export interface MeetingFile {
  /** 文件ID */
  id?: string;
  /** 文件名 */
  fileName?: string;
  /** 文件路径 */
  filePath?: string;
  /** 文件URL */
  url?: string;
  /** 上传状态 */
  status?: 'done' | 'uploading' | 'error';
  /** UID */
  uid?: string;
}

/**
 * 相关数据
 */
export interface SysData {
  /** 数据名称 */
  dataName?: string;
  /** 数据URL */
  dataUrl?: string;
  /** APP数据URL */
  appDataUrl?: string;
  /** 数据类型 */
  type?: string;
  /** 数据来源 */
  dataSources?: string;
}

/** ========== 查询参数 ========== */

/**
 * 会议列表查询参数
 */
export interface MeetingListQuery {
  /** 会议标题 */
  title?: string;
  /** 会议状态 */
  status?: MeetingStatus;
  /** 会议室ID */
  roomId?: string;
  /** 开始时间起 */
  beginBeginDate?: string;
  /** 开始时间止 */
  endBeginDate?: string;
  /** 搜索用户ID */
  searchUserId?: string;
  /** 搜索部门ID */
  searchDeptId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/**
 * 会议统计数据
 */
export interface MeetingStatistics {
  /** 未开始 */
  notStarted?: number;
  /** 即将开始 */
  starting?: number;
  /** 进行中 */
  ongoing?: number;
  /** 已完成 */
  completed?: number;
}

/** ========== 表单类型 ========== */

/**
 * 会议保存请求
 */
export interface MeetingSaveRequest {
  /** 会议ID（编辑时需要） */
  id?: string;
  /** 会议标题 */
  title: string;
  /** 会议类型 */
  type: string;
  /** 开始时间 */
  beginDate: string;
  /** 结束时间 */
  endDate: string;
  /** 报名截止时间 */
  deadline: string;
  /** 会议室ID */
  roomId: string;
  /** 主持人ID */
  hostUser: string;
  /** 记录人ID */
  logUser: string;
  /** 发起人ID */
  convenor?: string;
  /** 发布人ID */
  publisher?: string;
  /** 会议内容 */
  content: string;
  /** 通知文本 */
  noticeText?: string;
  /** 通知类型 */
  noticeType?: string;
  /** 提前多少分钟提醒 */
  noticeBeforeMinutes?: number;
  /** 提醒次数 */
  noticeTimes?: number;
  /** 提醒间隔 */
  noticeTimeInterval?: number;
  /** 参与人列表 */
  oaMeetingPersonList?: Array<{ userId: string | number; type: string }>;
  /** 参与部门列表 */
  oaMeetingDeptList?: Array<{ deptId: string | number; type: string }>;
  /** 议程列表 */
  oaMeetingAgendaList?: Array<{
    id?: string;
    sort: number;
    title: string;
    content: string;
    reportDept: string;
    reportUser: string;
    conclusion?: string;
  }>;
  /** 附件列表 */
  dataFileList?: Array<{ fileName: string; filePath: string }>;
  /** 相关数据 */
  sysDataList?: SysData[];
}

/**
 * 会议纪要保存请求
 */
export interface MinutesSaveRequest {
  /** 纪要ID（编辑时需要） */
  id?: string;
  /** 会议ID */
  meetingId: string;
  /** 纪要标题 */
  title?: string;
  /** 纪要内容 */
  content: string;
  /** 特别备注 */
  memo?: string;
  /** 通知文本 */
  noticeText?: string;
  /** 通知类型 */
  noticeType?: string;
  /** 抄送人列表 */
  personList?: Array<{ userId: string | number; type: string }>;
  /** 附件列表 */
  dataFileList?: Array<{ fileName: string; filePath: string }>;
  /** 相关数据 */
  sysDataList?: SysData[];
  /** 议程详情列表 */
  agendaList?: Array<{
    id?: string;
    title: string;
    content: string;
    reportDept: string | number;
    reportUser: string | number;
    conclusion: string;
    matterList?: Array<{
      id?: string;
      name: string;
      content: string;
      deadline: string;
      personList: Array<{ userId: string | number }>;
      sysDataList?: SysData[];
    }>;
  }>;
}

/**
 * 日历事件
 */
export interface CalendarEvent {
  /** 事件ID */
  id: string;
  /** 事件标题 */
  title: string;
  /** 开始时间 */
  start: string;
  /** 结束时间 */
  end: string;
  /** 背景颜色 */
  backgroundColor?: string;
  /** 是否可拖拽 */
  editable?: boolean;
}

/**
 * 日志项
 */
export interface MeetingLog {
  /** 日志ID */
  id: string;
  /** 创建时间 */
  createDate?: string;
  /** 用户ID */
  userId?: number;
  /** 用户名 */
  userName?: string;
  /** 日志内容 */
  memo?: string;
}

/** ========== 导出类型 ========== */
export type {
  MeetingBase,
  MeetingDetail,
  MeetingPerson,
  MeetingDept,
  MeetingDeptPerson,
  MeetingAgenda,
  AgendaMatter,
  MeetingMinutes,
  AgendaDetails,
  MeetingRoom,
  MeetingRoomQuery,
  MeetingFile,
  SysData,
  MeetingListQuery,
  MeetingStatistics,
  MeetingSaveRequest,
  MinutesSaveRequest,
  CalendarEvent,
  MeetingLog
};
