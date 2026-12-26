/**
 * 表单分组类型定义
 * @author chenweihua
 */

export interface FormGroup {
  /** 分组ID */
  id?: string;
  /** 分组名称 */
  groupName: string;
  /** 父分组ID */
  parentId?: string;
  /** 父分组名称 */
  parentName?: string;
  /** 分组编码 */
  groupCode?: string;
  /** 排序号 */
  sortNo?: number;
  /** 来源: form表单/design设计 */
  source?: string;
  /** 状态: 1启用 0禁用 */
  typeStatus?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
  /** 子分组列表 */
  children?: FormGroup[];
}

export interface FormGroupTreeNode {
  /** 分组ID */
  id: string;
  /** 分组名称 */
  groupName: string;
  /** 父分组ID */
  parentId: string;
  /** 父分组名称 */
  parentName?: string;
  /** 分组编码 */
  groupCode?: string;
  /** 排序号 */
  sortNo?: number;
  /** 来源 */
  source?: string;
  /** 状态 */
  typeStatus?: string;
  /** 子节点 */
  children?: FormGroupTreeNode[];
}

export interface FormGroupPageResult {
  list: FormGroup[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// ---------------------------------------------------------------------------
// 在线表单 CRUD / 内容 / 分享 / 评论 / 导入导出类型
//
// OnlineForm / OnlineFormQuery / OnlineFormVersion 的真实定义位于
// src/typings/api/onlineform.api.d.ts（全局 API 类型体系），这里直接 re-export，
// 避免重复定义；其余类型按 src/service/api/onlineform/index.ts 的实际请求/响应
// 契约补齐，字段均为可选的宽松结构，后端扩展字段可通过索引签名穿透。
// ---------------------------------------------------------------------------

export type { OnlineForm, OnlineFormQuery, OnlineFormVersion } from '@/typings/api/onlineform.api';

/** 创建表单入参 */
export interface OnlineFormCreate {
  formName: string;
  formUrl?: string;
  formType?: string;
  permissionType?: string;
  status?: string;
  remark?: string;
  [key: string]: unknown;
}

/** 更新表单入参（id 必填） */
export interface OnlineFormUpdate extends Partial<OnlineFormCreate> {
  id: string;
}

/** 表单内容 */
export interface OnlineFormContent {
  id?: string;
  formId?: string;
  content: string;
  userId?: number | string;
  version?: number;
  createTime?: string;
  updateTime?: string;
  [key: string]: unknown;
}

/** 表单分享配置 */
export interface OnlineFormShare {
  id?: string;
  formId?: string;
  shareUrl?: string;
  shareCode?: string;
  password?: string;
  expireTime?: string;
  status?: string;
  createBy?: string | number;
  createTime?: string;
  [key: string]: unknown;
}

/** 表单评论 */
export interface OnlineFormComment {
  id?: string;
  formId?: string;
  content: string;
  parentId?: string;
  userId?: string | number;
  userName?: string;
  userPhoto?: string;
  likeCount?: number;
  createTime?: string;
  children?: OnlineFormComment[];
  [key: string]: unknown;
}

/** Excel 导出参数 */
export interface ExcelExportParams {
  formId?: string;
  formName?: string;
  filePath?: string;
  fileName?: string;
  sheetName?: string;
  columns?: string[];
  [key: string]: unknown;
}

/** Excel 导入结果 */
export interface ExcelImportResult {
  totalCount?: number;
  successCount?: number;
  failCount?: number;
  successRows?: number[];
  failRows?: Array<{ rowIndex?: number; message?: string }>;
  filePath?: string;
  fileName?: string;
  [key: string]: unknown;
}

/** 导出历史查询参数 */
export interface ExportHistoryQuery {
  formId?: string;
  fileName?: string;
  status?: string;
  pageNo?: number;
  pageSize?: number;
  [key: string]: unknown;
}

/** 导出历史记录 */
export interface ExportHistoryRecord {
  id: string | number;
  formId?: string;
  formName?: string;
  fileName?: string;
  filePath?: string;
  fileSize?: number;
  status?: string;
  createBy?: string | number;
  createByName?: string;
  createTime?: string;
  [key: string]: unknown;
}

/** 导出配置 */
export interface ExportSetting {
  id?: string;
  formId?: string;
  fileNamePattern?: string;
  columns?: string[];
  sheetName?: string;
  includeHeader?: boolean;
  [key: string]: unknown;
}

/** 批量导出参数 */
export interface BatchExportParams {
  formIds?: Array<string | number>;
  formId?: string;
  fileName?: string;
  [key: string]: unknown;
}

/**
 * 表单设计定义（指标详情等接口的宽松载荷）。
 * 完整设计器结构在表单设计模块维护，这里仅声明服务层实际透传的公共字段。
 */
export interface FormDesign {
  id?: string | number;
  formId?: string;
  formName?: string;
  formContent?: string;
  content?: string;
  version?: number;
  status?: string;
  createTime?: string;
  updateTime?: string;
  [key: string]: unknown;
}
