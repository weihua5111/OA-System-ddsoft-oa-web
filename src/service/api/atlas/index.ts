/**
 * 图集管理 API 服务
 * FlowEngine 工具与配置模块 *
 * 生成时间：2026-04-02
 */
import { request } from '@/service/request';
import type { PortalAtlas, AtlasSaveParams } from '@/types/api/atlas';

/**
 * 获取图集列表
 */
export function fetchAtlasList() {
  return request<PortalAtlas[]>({
    url: '/portal/atlas/list',
    method: 'get'
  });
}

/**
 * 获取图集详情
 */
export function fetchAtlasDetail(id: string) {
  return request<PortalAtlas>({
    url: `/portal/atlas/detail/${id}`,
    method: 'get'
  });
}

/**
 * 创建图集
 */
export function createAtlas(data: AtlasSaveParams) {
  return request<void>({
    url: '/portal/atlas',
    method: 'post',
    data
  });
}

/**
 * 更新图集
 */
export function updateAtlas(data: AtlasSaveParams) {
  return request<void>({
    url: '/portal/atlas',
    method: 'put',
    data
  });
}

/**
 * 删除图集
 */
export function deleteAtlas(id: string) {
  return request<void>({
    url: `/portal/atlas/${id}`,
    method: 'delete'
  });
}
