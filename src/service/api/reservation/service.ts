/**
 * 20261007-chenweihua
 * 服务目录接口：广场/详情页用。
 *
 * 20261228-chenweihua：接入演示数据层——演示开关开启时走 demoReservationApi，
 * 关闭时走真实后端；返回形状与 request 一致，页面无需感知。
 */
import { request } from '@/service/request';
import { isReservationDemo } from './demo/mode';
import { reservationDemoApi as demoApi } from './demo';

/** 服务目录列表（首页/广场用，支持场景与形态过滤） */
export function fetchServiceCatalog(params: {
  pageNum?: number;
  pageSize?: number;
  sceneId?: string;
  bizForm?: string;
  keyword?: string;
}) {
  if (isReservationDemo()) return demoApi.fetchServiceCatalog(params);
  return request<Api.Reservation.PageListResult<Api.Reservation.ServiceCatalogItem>>({
    url: '/reservation/service/page',
    method: 'get',
    params
  });
}

/** 服务详情（含规则/表单/派单规则/SLA 摘要） */
export function fetchServiceDetail(id: string) {
  if (isReservationDemo()) return demoApi.fetchServiceDetail(id);
  return request<Api.Reservation.ServiceCatalogItem>({
    url: `/reservation/service/${id}`,
    method: 'get'
  });
}

/** 资源列表 */
export function fetchResources(params: {
  pageNum?: number;
  pageSize?: number;
  serviceId?: string;
  type?: string;
  keyword?: string;
}) {
  if (isReservationDemo()) return demoApi.fetchResources(params);
  return request<Api.Reservation.PageListResult<Api.Reservation.Resource>>({
    url: '/reservation/resource/page',
    method: 'get',
    params
  });
}

/** 知识库检索（工单/报修场景） */
export function fetchKb(params: { pageNum?: number; pageSize?: number; faultCodeId?: string; keyword?: string }) {
  if (isReservationDemo()) return demoApi.fetchKb(params);
  return request<Api.Reservation.PageListResult<Api.Reservation.Kb>>({
    url: '/reservation/kb/page',
    method: 'get',
    params
  });
}

/** 故障分类树 */
export function fetchFaultCodeTree() {
  if (isReservationDemo()) return demoApi.fetchFaultCodeTree();
  return request<Api.Reservation.FaultCode[]>({
    url: '/reservation/fault-code/tree',
    method: 'get'
  });
}
