/**
 * 指标管理 API
 * @author chenweihua
 * @description 指标管理图表相关接口
 */
import type { FormDesign } from './onlineform/types';
import { request } from '@/service/request';

/** 指标项 */
export interface IndicatorItem {
  /** 指标ID */
  id?: number;
  /** 指标名称 */
  formName?: string;
  /** 指标描述 */
  description?: string;
  /** 表单分组ID */
  formGroupId?: string;
  /** 表单分组名称 */
  formGroupName?: string;
  /** 版本号 */
  formVersion?: string;
  /** 负责人 */
  personResponsible?: string;
  /** 负责人姓名 */
  personResponsibleName?: string;
  /** 责任部门 */
  responsibleDepartment?: string;
  /** 责任部门名称 */
  responsibleDepartmentName?: string;
  /** 预警状态: 0-正常, 1-预警, 2-超限 */
  warningStatus?: number;
  /** 预警字段值（颜色） */
  warningFieldValue?: string;
  /** 预警提示 */
  riskWarning?: string;
  /** 是否关注 */
  ifFollowWithInterest?: boolean;
  /** 开启状态 */
  startSwitch?: number;
  /** 更新时间 */
  updateTime?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 指标列表请求参数 */
export interface IndicatorListParams {
  formName?: string;
  personResponsible?: string;
  formGroupId?: string;
  responsibleDepartment?: string;
  warningStatus?: number;
  riskWarning?: string;
  type?: number;
  pageNo?: number;
  pageSize?: number;
}

/** 指标列表响应 */
export interface IndicatorListResult {
  list: IndicatorItem[];
  count: number;
  pageNo: number;
  pageSize: number;
}

/** 指标数据报表 */
export interface IndicatorReport {
  /** 指标ID */
  formId?: number;
  /** 指标名称 */
  formName?: string;
  /** 指标描述 */
  introduce?: string;
  /** 开启状态 */
  switchAll?: number;
  /** 预警字段值 */
  warningFieldValue?: number;
  /** 单值数据 */
  oneFieldData?: OneFieldData;
  /** 值类型 */
  valueType?: string;
  /** 标签 */
  label?: string;
  /** 关联数据 */
  associationData?: AssociationData[];
  /** 风险提示 */
  riskWarning?: string;
  /** 饼图数据 */
  compositionList?: CompositionData[][];
  /** 趋势数据 */
  mapAccumulate?: TrendData[];
  /** 是否关注 */
  ifFollowWithInterest?: boolean;
  /** 菜单ID */
  menuId?: string;
}

/** 单值数据 */
export interface OneFieldData {
  currentValue?: number;
  qoqCurrentValue?: number;
  yoyCurrentValue?: number;
  accumulateValue?: number;
  qoqAccumulateValue?: number;
  yoyAccumulateValue?: number;
  averageValue?: number;
  qoqAverageValue?: number;
  yoyAverageValue?: number;
}

/** 关联数据 */
export interface AssociationData {
  name?: string;
  value?: number;
  fieldName?: string;
}

/** 饼图数据 */
export interface CompositionData {
  name?: string;
  value?: number;
  type?: string;
}

/** 趋势数据 */
export interface TrendData {
  month?: string;
  currentValue?: number;
  lastValue?: number;
}

/** 指标配置请求 */
export interface IndicatorConfigRequest {
  formId: number;
  startSwitch?: number;
  dataPermission?: {
    type: 'dept' | 'user' | 'all';
    deptIds?: string[];
    userIds?: string[];
  };
  warningConfig?: {
    fieldName: string;
    threshold: number;
    rule: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
    message: string;
  }[];
}

/** 指标汇总数据 */
export interface IndicatorOverview {
  /** 分类树 */
  treeData?: TreeNode[];
  /** 指标卡片列表 */
  indicators?: IndicatorCard[];
  /** 预警统计 */
  warningStats?: {
    normal: number;
    warning: number;
    exceed: number;
  };
  /** 关注数量 */
  followCount?: number;
  /** 分类数量 */
  categoryCount?: number;
}

/** 树节点 */
export interface TreeNode {
  key?: string;
  value?: string;
  title?: string;
  num?: number;
  children?: TreeNode[];
}

/** 指标卡片 */
export interface IndicatorCard {
  id?: number;
  formId?: number;
  formName?: string;
  icon?: string;
  currentValue?: number;
  warningStatus?: number;
  warningColor?: string;
  isFollowed?: boolean;
}

/** 预警历史 */
export interface WarningHistory {
  id?: number;
  warningprompt?: string;
  creationtime?: string;
}

/** 导出 API 代码 */
export enum IndicatorApiCode {
  SUCCESS = 0
}

/**
 * 获取指标列表
 */
export function fetchIndicatorList(params: IndicatorListParams) {
  return request<{ data: IndicatorListResult }>({
    url: '/formDataReport/indicator/list',
    method: 'get',
    params
  });
}

/**
 * 获取指标详情
 */
export function fetchIndicatorDetail(id: number) {
  return request<{ data: FormDesign }>({
    url: `/formDataReport/indicator/${id}`,
    method: 'get'
  });
}

/**
 * 配置指标
 */
export function configIndicator(data: IndicatorConfigRequest) {
  return request({
    url: '/formDataReport/indicator/config',
    method: 'post',
    data
  });
}

/**
 * 获取预警列表
 */
export function fetchWarningList(formId: number) {
  return request<{ data: WarningHistory[] }>({
    url: '/formDataReport/indicator/warnings',
    method: 'get',
    params: { formId }
  });
}

/**
 * 关注/取消关注指标
 */
export function toggleIndicatorFollow(id: number) {
  return request<{ data: boolean }>({
    url: `/formDataReport/indicator/follow/${id}`,
    method: 'post'
  });
}

/**
 * 获取指标汇总数据
 */
export function fetchIndicatorOverview(params?: {
  formGroupId?: string;
  warningStatus?: number;
  type?: number;
}) {
  return request<{ data: IndicatorOverview }>({
    url: '/formDataReport/indicator/overview',
    method: 'get',
    params
  });
}

/**
 * 获取指标数据报表
 */
export function fetchIndicatorReport(params: {
  formId: number;
  userId?: string;
  deptId?: string;
  startTime?: string;
  endTime?: string;
}) {
  return request<{ data: IndicatorReport }>({
    url: '/formDataReport/indicator/report',
    method: 'get',
    params
  });
}

/**
 * 获取预警历史
 */
export function fetchWarningHistory(params: {
  formId: number;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ data: { list: WarningHistory[]; totalCount: number } }>({
    url: '/formDataReport/indicator/warningHistory',
    method: 'get',
    params
  });
}

/**
 * 导出指标详情
 */
export function exportIndicatorDetail(formId: number) {
  return request({
    url: '/formDataReport/exportFormDetailData',
    method: 'get',
    params: { formId },
    responseType: 'blob'
  });
}
