/**
 * 系统配置API
 * 用于获取浏览器标题、图标等系统配置
 */

import request from '@/views/design/utils/request';

/**
 * 获取系统配置数据
 * 包含 systemTitle（浏览器标题）和 systemTitleIcon（浏览器图标）
 * 注意：使用 /api 前缀，通过 nginx 代理到后端
 */
export function findConfigData() {
  return request({
    url: '/config/getSystem',
    method: 'post',
    data: {},
    withCredentials: true
  });
}
