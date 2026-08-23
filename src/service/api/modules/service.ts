/**
 * 服务管理模块 - API 接口
 * @author chenweihua
 */

import { request } from '@/service/request';
import type {
  ServiceSpecialDTO,
  WorkSpecialDTO,
  ColumnDTO,
  ClassifyDTO,
  ServiceListParams,
  WorkSpecialListParams,
  ServiceSpecialSaveParams,
  WorkSpecialSaveParams,
  ServiceBaseInfo,
  ServiceReviewDTO,
  ServiceWorkOrderDTO,
  ServiceConsultDTO,
  ReviewListParams,
  WorkOrderListParams,
  ConsultListParams,
  FavoriteParams,
  ApplyServiceParams
} from '../../../views/_business/service/service/types';

/** 栏目API前缀 */
const COLUMN_API_PREFIX = '/oa/service/column';

/** 服务专题API前缀 */
const SERVICE_API_PREFIX = '/business/special/service';

/** 事项专题API前缀 */
const WORK_API_PREFIX = '/business/special/work';

// ==================== 栏目 API ====================

/**
 * 获取栏目列表
 * @param moduleId 模块ID
 */
export function fetchColumnList(moduleId: string | number) {
  return request<ColumnDTO[]>({
    url: `${COLUMN_API_PREFIX}/list`,
    method: 'get',
    params: { moduleId }
  });
}

/**
 * 获取分类列表
 * @param columnId 栏目ID
 */
export function fetchClassifyList(columnId: string | number) {
  return request<ClassifyDTO[]>({
    url: `${COLUMN_API_PREFIX}/classify/list`,
    method: 'get',
    params: { columnId }
  });
}

// ==================== 服务专题 API ====================

/**
 * 获取服务专题列表
 * @param params 分页参数
 */
export function fetchServiceList(params?: ServiceListParams) {
  return request<{
    rows: ServiceSpecialDTO[];
    total: number;
  }>({
    url: `${SERVICE_API_PREFIX}/list`,
    method: 'get',
    params
  });
}

/**
 * 获取服务专题详情
 * @param id 专题ID
 */
export function fetchServiceDetail(id: string | number) {
  return request<ServiceSpecialDTO[]>({
    url: `${SERVICE_API_PREFIX}/all`,
    method: 'get',
    params: { id }
  });
}

/**
 * 获取单个服务专题
 * @param id 专题ID
 */
export function fetchServiceSpecialById(id: string | number) {
  return request<ServiceSpecialDTO>({
    url: `${SERVICE_API_PREFIX}/${id}`,
    method: 'get'
  });
}

/**
 * 保存服务专题
 * @param data 专题数据
 */
export function saveService(data: ServiceSpecialSaveParams) {
  return request<string>({
    url: SERVICE_API_PREFIX,
    method: 'post',
    data
  });
}

/**
 * 更新服务专题
 * @param data 专题数据
 */
export function updateService(data: ServiceSpecialSaveParams) {
  return request<string>({
    url: SERVICE_API_PREFIX,
    method: 'put',
    data
  });
}

/**
 * 删除服务专题
 * @param id 专题ID
 */
export function deleteService(id: string | number) {
  return request<string>({
    url: `${SERVICE_API_PREFIX}/${id}`,
    method: 'delete'
  });
}

/**
 * 获取服务专题统计
 */
export function fetchServiceStat() {
  return request<number>({
    url: `${SERVICE_API_PREFIX}/stat`,
    method: 'get'
  });
}

/**
 * 获取服务专题详情（用于详情页显示）
 * @param id 专题ID
 */
export function fetchServiceSpecialDetail(id: string | number) {
  return request<ServiceSpecialDTO[]>({
    url: `${SERVICE_API_PREFIX}/all`,
    method: 'get',
    params: { id }
  });
}

// ==================== 事项专题 API ====================

/**
 * 获取事项专题列表
 * @param params 分页参数
 */
export function fetchWorkList(params?: WorkSpecialListParams) {
  return request<{
    rows: WorkSpecialDTO[];
    total: number;
  }>({
    url: `${WORK_API_PREFIX}/list`,
    method: 'get',
    params
  });
}

/**
 * 获取事项专题详情（用于详情页显示）
 * @param id 专题ID
 */
export function fetchWorkDetail(id: string | number) {
  return request<WorkSpecialDTO[]>({
    url: `${WORK_API_PREFIX}/all`,
    method: 'get',
    params: { id }
  });
}

/**
 * 获取单个事项专题
 * @param id 专题ID
 */
export function fetchWorkSpecialById(id: string | number) {
  return request<WorkSpecialDTO>({
    url: `${WORK_API_PREFIX}/${id}`,
    method: 'get'
  });
}

/**
 * 保存事项专题
 * @param data 专题数据
 */
export function saveWorkSpecial(data: WorkSpecialSaveParams) {
  return request<string>({
    url: WORK_API_PREFIX,
    method: 'post',
    data
  });
}

/**
 * 更新事项专题
 * @param data 专题数据
 */
export function updateWorkSpecial(data: WorkSpecialSaveParams) {
  return request<string>({
    url: WORK_API_PREFIX,
    method: 'put',
    data
  });
}

/**
 * 删除事项专题
 * @param id 专题ID
 */
export function deleteWorkSpecial(id: string | number) {
  return request<string>({
    url: `${WORK_API_PREFIX}/${id}`,
    method: 'delete'
  });
}

/**
 * 获取事项专题统计
 */
export function fetchWorkSpecialStat() {
  return request<number>({
    url: `${WORK_API_PREFIX}/stat`,
    method: 'get'
  });
}

// ==================== 应用相关 API ====================

/**
 * 获取应用详情（通过应用ID）
 * @param id 应用ID
 */
export function fetchAppDetail(id: string | number) {
  return request({
    url: `/admin/app/findOne`,
    method: 'get',
    params: { id }
  });
}

/**
 * 根据应用ID列表获取应用
 * @param ids 应用ID列表
 */
export function fetchAppsByIds(ids: string) {
  return request({
    url: `/admin/app/findByIds`,
    method: 'get',
    params: { ids }
  });
}

/**
 * 获取最近使用的应用
 */
export function fetchRecentApps() {
  return request({
    url: `/admin/app/findUsedApplication`,
    method: 'get'
  });
}

/**
 * 获取应用分组列表
 */
export function fetchAppGroupList(params?: { groupName?: string; typeStatus?: number }) {
  return request({
    url: `/admin/app/groupTreeData`,
    method: 'get',
    params
  });
}

/**
 * 根据分组获取应用列表
 */
export function fetchAppsByGroup(appGroup: string | number) {
  return request({
    url: `/admin/app/findList`,
    method: 'get',
    params: { appGroup }
  });
}

// ==================== 菜单 API ====================

/**
 * 获取菜单类型列表
 */
export function fetchMenuTypeList(params?: { id?: string }) {
  return request<{ id: string; name: string }[]>({
    url: '/admin/menu/typeList',
    method: 'get',
    params
  });
}

/**
 * 根据菜单类型获取菜单
 */
export function fetchMenuByType(type: string | number, parentId: number = 0) {
  return request({
    url: '/admin/menu/getMenuByMenuType',
    method: 'get',
    params: { type, parentId }
  });
}

// ==================== 服务详情相关 API ====================

/** 服务详情API前缀 */
const SERVICE_DETAIL_API_PREFIX = '/oa/service';

/**
 * 获取服务基本信息
 * @param id 服务ID
 */
export function fetchServiceBaseInfo(id: string | number) {
  return request<ServiceBaseInfo>({
    url: `${SERVICE_DETAIL_API_PREFIX}/info/${id}`,
    method: 'get'
  });
}

/**
 * 获取服务评价列表
 * @param params 查询参数
 */
export function fetchServiceReviews(params: ReviewListParams) {
  return request<{
    rows: ServiceReviewDTO[];
    total: number;
  }>({
    url: `${SERVICE_DETAIL_API_PREFIX}/review/list`,
    method: 'get',
    params
  });
}

/**
 * 提交服务评价
 * @param data 评价数据
 */
export function submitServiceReview(data: {
  serviceId: string | number;
  rating: number;
  content: string;
  images?: string[];
}) {
  return request<string>({
    url: `${SERVICE_DETAIL_API_PREFIX}/review`,
    method: 'post',
    data
  });
}

/**
 * 获取服务工单列表
 * @param params 查询参数
 */
export function fetchServiceWorkOrders(params: WorkOrderListParams) {
  return request<{
    rows: ServiceWorkOrderDTO[];
    total: number;
  }>({
    url: `${SERVICE_DETAIL_API_PREFIX}/workOrder/list`,
    method: 'get',
    params
  });
}

/**
 * 创建服务工单
 * @param data 工单数据
 */
export function createServiceWorkOrder(data: {
  serviceId: string | number;
  title: string;
  description: string;
  priority?: number;
}) {
  return request<string>({
    url: `${SERVICE_DETAIL_API_PREFIX}/workOrder`,
    method: 'post',
    data
  });
}

/**
 * 获取服务咨询列表
 * @param params 查询参数
 */
export function fetchServiceConsults(params: ConsultListParams) {
  return request<{
    rows: ServiceConsultDTO[];
    total: number;
  }>({
    url: `${SERVICE_DETAIL_API_PREFIX}/consult/list`,
    method: 'get',
    params
  });
}

/**
 * 提交服务咨询
 * @param data 咨询数据
 */
export function submitServiceConsult(data: {
  serviceId: string | number;
  question: string;
}) {
  return request<string>({
    url: `${SERVICE_DETAIL_API_PREFIX}/consult`,
    method: 'post',
    data
  });
}

/**
 * 回复咨询
 * @param data 回复数据
 */
export function replyServiceConsult(data: {
  consultId: string | number;
  answer: string;
}) {
  return request<string>({
    url: `${SERVICE_DETAIL_API_PREFIX}/consult/reply`,
    method: 'put',
    data
  });
}

/**
 * 收藏/取消收藏服务
 * @param params 收藏参数
 */
export function toggleFavorite(params: FavoriteParams) {
  return request<boolean>({
    url: `${SERVICE_DETAIL_API_PREFIX}/favorite`,
    method: 'post',
    params
  });
}

/**
 * 检查服务是否已收藏
 * @param serviceId 服务ID
 */
export function checkFavoriteStatus(serviceId: string | number) {
  return request<boolean>({
    url: `${SERVICE_DETAIL_API_PREFIX}/favorite/check`,
    method: 'get',
    params: { serviceId }
  });
}

/**
 * 申请服务
 * @param data 申请数据
 */
export function applyForService(data: ApplyServiceParams) {
  return request<string>({
    url: `${SERVICE_DETAIL_API_PREFIX}/apply`,
    method: 'post',
    data
  });
}

/**
 * 获取服务分享链接
 * @param serviceId 服务ID
 */
export function getServiceShareUrl(serviceId: string | number) {
  return request<string>({
    url: `${SERVICE_DETAIL_API_PREFIX}/share/${serviceId}`,
    method: 'get'
  });
}

/**
 * 分享服务
 * @param serviceId 服务ID
 * @param platform 分享平台
 */
export function shareService(serviceId: string | number, platform: string) {
  return request({
    url: `${SERVICE_DETAIL_API_PREFIX}/share`,
    method: 'post',
    data: { serviceId, platform }
  });
}
