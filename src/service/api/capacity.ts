import { request } from '@/service/request';
import type { CapacityOverview, CapacityTierRow } from '@/types/api/capacity';

/**
 * 容量总览与预警。
 *
 * 后端只读内存快照，不在请求链路访问 Redis；预警建议动作由后端给出，
 * 前端不做二次推导，避免「页面算一套、后端算一套」。
 */
export function fetchCapacityOverview() {
  return request<CapacityOverview>({
    url: '/admin/capacity/overview',
    method: 'get'
  });
}

/** 在线人数阶梯表，用于核对「配置是否真的生效」 */
export function fetchCapacityTiers() {
  return request<CapacityTierRow[]>({
    url: '/admin/capacity/tiers',
    method: 'get'
  });
}
