import { request } from '@/service/request';

/** 查询模块消息推送状态（通知渠道开关状态） */
export function findModularMsgPushState() {
  return request<{ code: number; data: ModularMsgPushItem[]; message?: string }>({
    url: '/admin/task/findModularMsgPushState',
    method: 'get'
  });
}

/** 保存模块消息推送状态 */
export function saveModularMsgPushState(data: { data: ModularMsgPushItem[] }) {
  return request<{ code: number; message?: string }>({
    url: '/admin/task/saveModularMsgPushState',
    method: 'post',
    data
  });
}

/** 通知渠道项 */
export interface ModularMsgPushItem {
  name: string;
  state: number; // 1=开启, 2=关闭
}
