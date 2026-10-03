/**
 * 20260321-陈伟华-页面版本快照后台接口
 * 前端优先本地（IndexedDB），后台为可选镜像；切换本地时功能不受影响
 */
import request from '@/views/design/utils/request';

/**
 * 20260321-陈伟华-保存单页版本到服务端
 * 请求体：{ pageId, label, payload, createdAt, source }
 * 返回：{ success, data: { id, remoteId } }
 */
export function savePageVersionRemote(data: {
  pageId: string;
  label: string;
  payload: string;
  createdAt: number;
  source: 'manual' | 'auto';
}) {
  return request({
    url: '/menu/savePageVersion',
    method: 'post',
    data: JSON.stringify(data),
    headers: {
      'Content-Type': 'application/json;charset=utf-8'
    },
    withCredentials: true
  });
}

/**
 * 20260321-陈伟华-查询某页面的服务端版本列表
 * 返回：{ success, data: DesignPageVersion[] }
 */
export function getPageVersionListRemote(pageId: string) {
  return request({
    url: '/menu/getPageVersionList',
    method: 'get',
    params: { pageId },
    withCredentials: true
  });
}

/** 20260321-陈伟华-删除服务端单版本 */
export function deletePageVersionRemote(data: { remoteId: string }) {
  return request({
    url: '/menu/deletePageVersion',
    method: 'post',
    data: JSON.stringify(data),
    headers: {
      'Content-Type': 'application/json;charset=utf-8'
    },
    withCredentials: true
  });
}
