/**
 * 面板配置 API 服务
 * FlowEngine 工具与配置模块 *
 * 生成时间：2026-04-02
 */
import { request } from '@/service/request';
import type { DesktopConfig, DesktopConfigSaveDTO } from '@/types/api/desktop';

/**
 * 获取面板配置列表
 */
export function fetchDesktopConfigList(userId: string, configType: number) {
  return request<DesktopConfig[]>({
    url: '/portal/desktop/list',
    method: 'get',
    params: { userId, configType }
  });
}

/**
 * 获取默认配置
 */
export function fetchDefaultConfig(userId: string, configType: number) {
  return request<DesktopConfig | null>({
    url: '/portal/desktop/default',
    method: 'get',
    params: { userId, configType }
  });
}

/**
 * 获取公共配置
 */
export function fetchPublicConfigs(configType: number) {
  return request<DesktopConfig[]>({
    url: '/portal/desktop/public',
    method: 'get',
    params: { configType }
  });
}

/**
 * 保存配置
 */
export function saveDesktopConfig(data: DesktopConfigSaveDTO) {
  return request<number>({
    url: '/portal/desktop',
    method: 'post',
    data
  });
}

/**
 * 删除配置
 */
export function deleteDesktopConfig(id: number, userId: string) {
  return request<void>({
    url: `/portal/desktop/${id}`,
    method: 'delete',
    params: { userId }
  });
}

/**
 * 设置默认配置
 */
export function setDefaultConfig(id: number, userId: string, configType: number) {
  return request<void>({
    url: `/portal/desktop/${id}/default`,
    method: 'put',
    params: { userId, configType }
  });
}
