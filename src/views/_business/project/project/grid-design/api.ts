/**
 * 网格设计器 API 服务
 * GridDesign 模块
 * 基于 soybean-master 的 API 结构
 */
import { request } from '@/service/request';
import type { ApiResult } from '@/types/api/project';
import type { GridItemConfig, PanelDataResponse, PanelSaveRequest } from './types';

/**
 * 视图内历史 ApiResult 信封（{ code, data, message }）与全局 request 的 FlatResponseData 不一致。
 * 仅在本视图 API 适配层做类型断言，运行时仍原样返回 request 结果，不改变请求与响应处理；
 * 后续共享 service 契约统一后可移除。
 */
function requestApiResult(config: Parameters<typeof request>[0]): Promise<ApiResult<any>> {
  return request(config) as unknown as Promise<ApiResult<any>>;
}

/**
 * 面板数据接口
 */

/**
 * 获取用户首页面板数据
 * @param panelId 面板ID（可选）
 */
export function fetchGridPanelData(panelId?: string): Promise<ApiResult<PanelDataResponse>> {
  return requestApiResult({
    url: '/admin/task/getUserHomePanel',
    method: 'get',
    params: { panelId }
  });
}

/**
 * 根据ID获取面板数据
 * @param panelId 面板ID
 */
export function fetchPanelDataById(panelId: string): Promise<ApiResult<PanelDataResponse>> {
  return requestApiResult({
    url: '/admin/task/getHomePanelById',
    method: 'get',
    params: { panelId }
  });
}

/**
 * 保存网格布局
 * @param data 面板保存数据
 */
export function saveGridLayout(data: PanelSaveRequest): Promise<ApiResult<void>> {
  return requestApiResult({
    url: '/admin/task/saveHomePanel',
    method: 'post',
    data
  });
}

/**
 * 删除面板
 * @param panelId 面板ID
 */
export function deleteGridPanel(panelId: string): Promise<ApiResult<void>> {
  return requestApiResult({
    url: '/admin/task/deleteHomePanel',
    method: 'delete',
    params: { panelId }
  });
}

/**
 * 获取面板列表
 */
export function fetchPanelList(): Promise<
  ApiResult<
    Array<{
      panelId: string;
      panelName: string;
      createTime: string;
      updateTime: string;
    }>
  >
> {
  return requestApiResult({
    url: '/admin/task/getPanelList',
    method: 'get'
  });
}

/**
 * 复制面板布局
 * @param sourcePanelId 源面板ID
 * @param targetPanelName 目标面板名称
 */
export function copyGridLayout(sourcePanelId: string, targetPanelName: string): Promise<ApiResult<string>> {
  return requestApiResult({
    url: '/admin/task/copyHomePanel',
    method: 'post',
    params: { sourcePanelId, targetPanelName }
  });
}

/**
 * 重命名面板
 * @param panelId 面板ID
 * @param panelName 新名称
 */
export function renameGridPanel(panelId: string, panelName: string): Promise<ApiResult<void>> {
  return requestApiResult({
    url: '/admin/task/renameHomePanel',
    method: 'put',
    params: { panelId, panelName }
  });
}

/**
 * 预设模板接口
 */

/**
 * 获取预设面板模板列表
 */
export function fetchPanelTemplates(): Promise<
  ApiResult<
    Array<{
      id: string;
      name: string;
      description: string;
      preview: string;
      items: GridItemConfig[];
    }>
  >
> {
  return requestApiResult({
    url: '/admin/task/getPanelTemplates',
    method: 'get'
  });
}

/**
 * 应用预设模板
 * @param templateId 模板ID
 */
export function applyPanelTemplate(templateId: string): Promise<ApiResult<GridItemConfig[]>> {
  return requestApiResult({
    url: '/admin/task/applyTemplate',
    method: 'post',
    params: { templateId }
  });
}

/**
 * 用户布局接口
 */

/**
 * 获取用户布局配置
 * @param userId 用户ID（可选，默认当前用户）
 * @param layoutType 布局类型
 */
export function fetchUserLayout(
  userId?: number,
  layoutType = 'home'
): Promise<
  ApiResult<{
    layoutConfig: string;
    layoutId: string;
  }>
> {
  return requestApiResult({
    url: '/portal/layout/home',
    method: 'get',
    params: { userId, layoutType }
  });
}

/**
 * 保存用户布局配置
 * @param userId 用户ID
 * @param layoutType 布局类型
 * @param layoutConfig 布局配置JSON
 */
export function saveUserLayout(userId: number, layoutType: string, layoutConfig: string): Promise<ApiResult<void>> {
  return requestApiResult({
    url: '/portal/layout/config',
    method: 'put',
    params: { userId, layoutType },
    data: layoutConfig,
    headers: {
      'Content-Type': 'text/plain'
    }
  });
}

/**
 * 辅助函数
 */

/**
 * 序列化布局数据
 * @param items 网格项配置
 */
export function serializeLayout(items: GridItemConfig[]): string {
  return JSON.stringify(items);
}

/**
 * 反序列化布局数据
 * @param data JSON字符串
 */
export function deserializeLayout(data: string | null | undefined): GridItemConfig[] {
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    console.error('Failed to parse layout data:', data);
    return [];
  }
}
