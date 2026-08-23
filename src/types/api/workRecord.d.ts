/**
 * 工作实录模块 API 类型定义
 * Work Record API Types
 */

/**
 * 工作记录类型枚举
 */
export type WorkRecordType = 'day' | 'week' | 'month' | 'quarter';

/**
 * 考勤类型选项
 */
export interface CheckinTypeOption {
  /** 字典编码 */
  dictCode: string;
  /** 字典标签 */
  dictLabel: string;
  /** 字典值 */
  dictValue: string;
  /** 排序 */
  dictSort: number;
}

/**
 * 基础工作记录
 */
export interface BaseWorkRecord {
  /** 主键ID */
  id: string;
  /** 公司名称 */
  companyName: string;
  /** 部门名称 */
  deptName: string;
  /** 用户名称 */
  userName: string;
  /** 工作内容 */
  content: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/**
 * 日工作记录
 */
export interface DayWorkRecord extends BaseWorkRecord {
  /** 考勤日期 */
  clockInDate: string;
  /** 考勤类型名称 */
  typeName: string;
  /** 考勤类型值 */
  type: string;
  /** 所属周 */
  zhou?: string;
  /** 所属期 */
  quarter?: string;
}

/**
 * 周工作记录
 */
export interface WeekWorkRecord extends BaseWorkRecord {
  /** 所属年 */
  year: string;
  /** 所属月 */
  month: string;
  /** 所属周 */
  zhou: string;
  /** 考勤类型 */
  type?: string;
  /** 考勤类型名称 */
  typeName?: string;
}

/**
 * 月工作记录
 */
export interface MonthWorkRecord extends BaseWorkRecord {
  /** 所属年 */
  year: string;
  /** 所属月 */
  month: string;
  /** 考勤类型 */
  type?: string;
  /** 考勤类型名称 */
  typeName?: string;
}

/**
 * 季度工作记录
 */
export interface QuarterWorkRecord extends BaseWorkRecord {
  /** 所属年 */
  year: string;
  /** 所属期 */
  quarter: string;
  /** 考勤类型 */
  type?: string;
  /** 考勤类型名称 */
  typeName?: string;
}

/**
 * 日记录查询参数
 */
export interface DayRecordSearchParams {
  /** 用户名称 */
  userName?: string;
  /** 部门 */
  dept?: string;
  /** 公司 */
  company?: string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
  /** 考勤类型 */
  type?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页大小 */
  pageSize?: number;
}

/**
 * 周记录查询参数
 */
export interface WeekRecordSearchParams {
  /** 用户名称 */
  userName?: string;
  /** 部门 */
  dept?: string;
  /** 公司 */
  company?: string;
  /** 年份 */
  year?: string | number;
  /** 月份 */
  month?: string | number;
  /** 周次 */
  zhou?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页大小 */
  pageSize?: number;
}

/**
 * 月记录查询参数
 */
export interface MonthRecordSearchParams {
  /** 用户名称 */
  userName?: string;
  /** 部门 */
  dept?: string;
  /** 公司 */
  company?: string;
  /** 年份 */
  year?: string | number;
  /** 月份 */
  month?: string | number;
  /** 页码 */
  pageNo?: number;
  /** 每页大小 */
  pageSize?: number;
}

/**
 * 季度记录查询参数
 */
export interface QuarterRecordSearchParams {
  /** 用户名称 */
  userName?: string;
  /** 部门 */
  dept?: string;
  /** 公司 */
  company?: string;
  /** 年份 */
  year?: string;
  /** 季度 */
  quarter?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页大小 */
  pageSize?: number;
}

/**
 * 更新记录内容参数
 */
export interface UpdateRecordContentParams {
  /** 记录ID */
  id: string;
  /** 工作内容 */
  content: string;
}

/**
 * 记录列表响应
 */
export interface WorkRecordListResponse<T> {
  /** 状态码 */
  code: string;
  /** 消息 */
  msg: string;
  /** 数据列表 */
  data: T[];
  /** 总记录数 */
  totalCount?: number;
  /** 总页数 */
  totalPage?: number;
}
