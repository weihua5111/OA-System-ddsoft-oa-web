/**
 * IM 应用列表 API
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 获取 IM 顶部应用列表
 */
export function getImAppList() {
  return request<any>({
    url: '/fe/im/app/getImAppList',
    method: 'get',
  });
}

/**
 * 获取 IM 个人设置
 */
export function getImMsgSettingByUserId() {
  return request<any>({
    url: '/admin/imMsgSetting/getImMsgSettingByUserId',
    method: 'get',
  });
}

/**
 * 保存 IM 个人设置
 * 20260807-修正错位 URL：/sys/user/saveImMsgSetting 属于旧 jees 用户模块路径，
 * IM 消息设置的读写应成对落在 /admin/imMsgSetting/*（读取见上方 getImMsgSettingByUserId）。
 */
export function saveImMsgSetting(data: any) {
  return request<any>({
    url: '/admin/imMsgSetting/saveImMsgSetting',
    method: 'post',
    data,
  });
}

/**
 * 获取左上角自定义
 */
export function getImTopLeftCornerCustomByUserId() {
  return request<any>({
    url: '/fe/im/corner/active',
    method: 'get',
  });
}
