/**
 * 20260108-陈伟华-设计数据API
 * 用于与后端交互，保存和获取YFT-Design的页面数据
 */

import request from '@/views/design/utils/request';

/**
 * 20260108-陈伟华-获取设计数据
 * 从后端获取设置菜单中存储的页面数据
 *
 * @param projectId 项目ID（可选），传入则只获取该项目数据，不传则获取全局数据（兼容旧版编辑器）
 * @param mode full=全量（默认，兼容预览/旧逻辑）；meta=树形+当前顶层页 objects（编辑器首屏）
 * @returns 设计数据（JSON字符串）
 */
export function getDesignData(projectId?: string, mode: 'full' | 'meta' = 'full') {
  const params: Record<string, string> = { mode };
  if (projectId) {
    params.projectId = projectId;
  }
  return request({
    url: '/menu/getDesignData',
    method: 'get',
    params,
    withCredentials: true
  });
}

/**
 * 20260108-陈伟华-保存设计数据（全量保存）
 * 将所有页面数据保存到后端
 *
 * @param data 设计数据（JSON字符串）
 * @param projectId 项目ID（可选），传入则保存到该项目，不传则保存到全局（兼容旧版编辑器）
 * @returns 保存结果
 */
export function saveDesignData(data: string, projectId?: string) {
  return request({
    url: '/menu/saveDesignData',
    method: 'post',
    params: projectId ? { projectId } : undefined,
    data,
    headers: {
      'Content-Type': 'application/json;charset=utf-8'
    },
    withCredentials: true
  });
}

/**
 * 20260109-陈伟华-保存单个页面（高性能增量保存）
 * 只保存当前修改的页面，减少数据传输
 *
 * @param pageData 单个页面数据（JSON字符串）
 * @returns 保存结果
 */
export function saveDesignPage(pageData: string) {
  return request({
    url: '/menu/saveDesignPage',
    method: 'post',
    data: pageData,
    headers: {
      'Content-Type': 'application/json;charset=utf-8'
    },
    withCredentials: true
  });
}

/**
 * 20260108-陈伟华-设置设计菜单
 * 将指定菜单标记为设计菜单
 *
 * @param menuId 菜单ID
 * @returns 操作结果
 */
export function setDesignMenu(menuId: string) {
  return request({
    url: '/menu/setDesignMenu',
    method: 'post',
    params: { menuId },
    withCredentials: true
  });
}

/**
 * 20260108-陈伟华-获取设计菜单信息
 * 获取标记为设计菜单的菜单数据
 *
 * @returns 设计菜单信息
 */
export function getDesignMenu() {
  return request({
    url: '/menu/getDesignMenu',
    method: 'get',
    withCredentials: true
  });
}

/**
 * 20260109-陈伟华-获取菜单类型列表
 * 获取所有菜单类型，用于业务容器菜单选择
 *
 * @returns 菜单类型列表
 */
export function getMenuType() {
  return request({
    url: '/menu/findMenuType',
    method: 'get',
    withCredentials: true
  });
}

/**
 * 20260109-陈伟华-获取指定菜单的完整数据
 * 根据菜单ID获取菜单的完整树形结构数据
 *
 * @param menuId 菜单ID
 * @returns 菜单完整数据（包含子菜单）
 */
export function getMenuData(menuId: string) {
  return request({
    url: '/menu/getMenuByMenuType',
    method: 'get',
    params: { type: menuId, parentId: 0 },
    withCredentials: true
  });
}

/**
 * 20260112-陈伟华-获取单个设计页面（高性能）
 * 直接获取指定ID的页面数据，无需加载所有页面
 *
 * @param id 页面ID
 * @returns 单个页面数据
 */
export function getDesignPage(id: string) {
  return request({
    url: '/menu/getDesignPage',
    method: 'get',
    params: { id },
    withCredentials: true
  });
}
