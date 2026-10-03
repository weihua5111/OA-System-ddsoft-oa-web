/**
 * 业务配置 API
 * 覆盖：业务组混合配置 + 接口/SQL配置
 * @author chenweihua
 * 【对齐trunk businessConfig.js: 补充 Interface.vue 所需API】
 */

import { request } from '@/service/request';

// ==================== 业务接口配置 API (Interface.vue 使用) ====================

/** 接口&SQL配置项 */
export interface InterFaceDTO {
  id?: string;
  type?: string;
  name?: string;
  content?: string;
  showConnectConfigModal?: boolean;
  sqlConfigName?: string | object;
  reslut?: string;
}

/** 保存接口&SQL配置 */
export function saveInterFace(data: InterFaceDTO) {
  return request({
    url: '/admin/config/saveInterFace',
    method: 'post',
    data
  });
}

/** 获取接口&SQL列表 */
export function getInterFace(params?: object) {
  return request<{ code: number; data: InterFaceDTO[] }>({
    url: '/admin/config/findInterFace',
    method: 'post',
    data: params
  });
}

/** 删除接口配置 */
export function deleteInterFace(params: { id: string }) {
  return request({
    url: '/admin/config/deleteInterFace',
    method: 'get',
    params
  });
}

/** 测试接口 */
export function getInfo(params: { id: string }) {
  return request<{ code: number; data: string }>({
    url: '/admin/config/getInfo',
    method: 'get',
    params
  });
}

// 【对齐trunk: 导出为对象形式供 Interface.vue 使用】
const interApi = {
  saveInterFace,
  getInterFace,
  deleteInterFace,
  getInfo
};
export default interApi;

/** 业务配置 */
export interface BusinessConfigDTO {
  id?: string;
  name?: string;
  subName?: string;
  columnId?: string;
  columnName?: string;
  typeId?: string;
  typeName?: string;
  classifyId?: string;
  classifyName?: string;
  menuId?: string;
  menuName?: string;
  mainTable?: string;
  subTable?: string;
  iconUrl?: string;
  description?: string;
  authType?: 'dept' | 'user' | 'public';
  authUserIds?: string;
  authDeptIds?: string;
  sortOrder?: number;
  status?: '1' | '0';
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

/** 业务接口配置 */
export interface BusinessInterfaceDTO {
  id?: string;
  businessId?: string;
  interfaceName?: string;
  interfaceUrl?: string;
  interfaceMethod?: string;
  interfaceType?: 'http' | 'sql';
  sqlContent?: string;
  paramsJson?: string;
  resultJson?: string;
  description?: string;
  testResult?: string;
  sortOrder?: number;
  status?: '1' | '0';
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  delFlag?: string;
  tenantCode?: string;
}

// ==================== 业务配置 API ====================

export function fetchBusinessConfigList(params?: { pageNum?: number; pageSize?: number }) {
  return request<{ data: BusinessConfigDTO[]; totalCount: number }>({
    url: '/business/config/list',
    method: 'post',
    data: params
  });
}

export function fetchBusinessConfig(id: string) {
  return request<BusinessConfigDTO>({
    url: `/business/config/${id}`,
    method: 'get'
  });
}

export function saveBusinessConfig(data: BusinessConfigDTO) {
  return request<void>({
    url: '/business/config',
    method: 'post',
    data
  });
}

export function deleteBusinessConfig(id: string) {
  return request<void>({
    url: `/business/config/${id}`,
    method: 'delete'
  });
}

// ==================== 业务接口配置 API ====================

export function fetchBusinessInterfaceList(businessId: string) {
  return request<BusinessInterfaceDTO[]>({
    url: `/business/config/${businessId}/interface/list`,
    method: 'get'
  });
}

export function saveBusinessInterface(data: BusinessInterfaceDTO) {
  return request<void>({
    url: '/business/config/interface',
    method: 'post',
    data
  });
}

export function deleteBusinessInterface(id: string) {
  return request<void>({
    url: `/business/config/interface/${id}`,
    method: 'delete'
  });
}

export function testBusinessInterface(id: string) {
  return request<string>({
    url: `/business/config/interface/${id}/test`,
    method: 'post'
  });
}

// ==================== 业务配置扩展 API ====================

/** 业务配置详情（含扩展配置） */
export interface BusinessConfigDetailDTO extends BusinessConfigDTO {
  /** 权限配置 */
  authUsers?: Array<{ id: string; name: string }>;
  authDepts?: Array<{ id: string; name: string }>;
  authRoles?: Array<{ id: string; name: string }>;
  /** 自动编号配置 */
  autoBeginNumber?: number;
  autoNumberLength?: number;
  workNameExpression?: string;
  /** 业务审批配置 */
  enableBusinessAudit?: boolean;
  auditType?: 'workflow' | 'free';
  workflowId?: string;
  workflowName?: string;
  freeAuditConfig?: {
    allowMultiAuditor?: boolean;
    maxAuditorCount?: number;
    requireAllAgree?: boolean;
    auditTimeoutHours?: number;
    timeoutAction?: 'pass' | 'reject' | 'suspend';
  };
  /** 字段摘要配置 */
  summaryFields?: string[];
  fieldSettings?: Record<string, any>;
  /** 自定义Tab配置 */
  customTabs?: Array<{
    id: string;
    name: string;
    code: string;
    type: 'main' | 'sub' | 'custom';
    sourceId?: string;
    sourceName?: string;
    enabled?: boolean;
    order?: number;
  }>;
  /** 主表从表配置 */
  mainTableFields?: Array<{
    id: string;
    label: string;
    fieldName: string;
    fieldType: string;
    isKey?: boolean;
    inSummary?: boolean;
  }>;
  subTables?: Array<{
    id: string;
    name: string;
    tableName: string;
    enabled?: boolean;
    fields?: Array<{
      id: string;
      label: string;
      fieldName: string;
      fieldType: string;
      isColumnField?: boolean;
    }>;
    linkFields?: Array<{
      mainField: string;
      subField: string;
      linkType: 'cascade' | 'filter';
    }>;
  }>;
}

/** 保存业务配置扩展配置 */
export function saveBusinessConfigExtend(data: {
  id?: string;
  authUsers?: Array<{ id: string; name: string }>;
  authDepts?: Array<{ id: string; name: string }>;
  authRoles?: Array<{ id: string; name: string }>;
  autoBeginNumber?: number;
  autoNumberLength?: number;
  workNameExpression?: string;
  enableBusinessAudit?: boolean;
  auditType?: 'workflow' | 'free';
  workflowId?: string;
  freeAuditConfig?: any;
  summaryFields?: string[];
  fieldSettings?: Record<string, any>;
  customTabs?: any[];
  mainTableFields?: any[];
  subTables?: any[];
}) {
  return request<void>({
    url: '/business/config/extend',
    method: 'post',
    data
  });
}

/** 获取业务配置扩展配置 */
export function fetchBusinessConfigExtend(id: string) {
  return request<BusinessConfigDetailDTO>({
    url: `/business/config/${id}/extend`,
    method: 'get'
  });
}

/** 业务表单列表 */
export function fetchBusinessFormList() {
  return request<Array<{ formId: string; formName: string; version: number }>>({
    url: '/business/form/list',
    method: 'get'
  });
}

/** 获取表单字段列表 */
export function fetchFormFields(formId: string, version?: number) {
  return request<
    Array<{
      fieldId: string;
      fieldName: string;
      fieldType: string;
      parentId?: string;
    }>
  >({
    url: `/business/form/${formId}/fields`,
    method: 'get',
    params: { version }
  });
}
