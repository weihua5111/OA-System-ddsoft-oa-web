/**
 * 20261007-chenweihua
 * 门户配置接口：品牌 + 文案 + 首页布局，匿名可取。
 * 前端启动渲染前先拉它，之后所有页面文案与主题都读 store。
 *
 * 20261228-chenweihua：接入演示数据层（门户配置/运行时配置/时段余量均走内存库）。
 */
import { request } from '@/service/request';
import { isReservationDemo } from './demo/mode';
import { reservationDemoApi as demoApi } from './demo';

/** 按 portalKey 拉取门户配置（后端免登录放行） */
export function fetchPortalConfig(portalKey: string) {
  if (isReservationDemo()) return demoApi.fetchPortalConfig(portalKey);
  return request<Api.Reservation.PortalConfig>({
    url: '/reservation/portal/config',
    method: 'get',
    params: { portalKey }
  });
}

/** 服务运行时配置：前台页面渲染唯一依据 */
export function fetchServiceRuntimeConfig(serviceId: string) {
  if (isReservationDemo()) return demoApi.fetchServiceRuntimeConfig(serviceId);
  return request<Api.Reservation.ServiceRuntimeConfig>({
    url: `/reservation/service/${serviceId}/runtime-config`,
    method: 'get'
  });
}

/** 时段余量查询 */
export function fetchSlots(params: { serviceId: string; dateFrom: string; dateTo: string; resourceId?: string }) {
  if (isReservationDemo()) return demoApi.fetchSlots(params);
  return request<Api.Reservation.Slot[]>({
    url: '/reservation/slot/query',
    method: 'get',
    params
  });
}
