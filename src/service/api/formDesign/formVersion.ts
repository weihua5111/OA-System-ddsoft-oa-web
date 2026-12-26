import { request } from '@/service/request';

/** 表单 ID（雪花 ID 可能为字符串，兼容数字） */
type FormId = string | number;
/** 版本号（历史接口可能传数字或字符串） */
type VersionNo = string | number;
/** 查询/请求参数：后端透传的松散键值对象 */
type QueryParams = Record<string, unknown>;
/** 写入载荷 */
type Payload = Record<string, unknown>;

const api = {
  baseUrl: '/admin/formVersion',

  getVersionHistory: (formId: FormId, params?: QueryParams) => {
    return request({ url: `${api.baseUrl}/${formId}/history`, method: 'get', params });
  },

  getVersionDetail: (formId: FormId, versionNo: VersionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/detail`, method: 'get', params: { versionNo } });
  },

  compareVersions: (data: Payload) => {
    return request({ url: `${api.baseUrl}/diff`, method: 'post', data });
  },

  getDiffHistory: (formId: FormId, params?: QueryParams) => {
    return request({ url: `${api.baseUrl}/${formId}/diffHistory`, method: 'get', params });
  },

  previewDiff: (formId: FormId, versionNo: VersionNo, compareVersion: VersionNo) => {
    return request({
      url: `${api.baseUrl}/${formId}/previewDiff`,
      method: 'get',
      params: { versionNo, compareVersion }
    });
  },

  restoreVersion: (formId: FormId, versionNo: VersionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/restore`, method: 'post', params: { versionNo } });
  },

  batchDeleteVersions: (formId: FormId, versionNos: VersionNo[] | VersionNo | string) => {
    return request({ url: `${api.baseUrl}/${formId}/batch`, method: 'delete', data: versionNos });
  },

  lockVersion: (formId: FormId, versionNo: VersionNo, reason: string) => {
    return request({ url: `${api.baseUrl}/${formId}/lock`, method: 'post', params: { versionNo, reason } });
  },

  unlockVersion: (formId: FormId, versionNo: VersionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/unlock`, method: 'post', params: { versionNo } });
  },

  getLockInfo: (formId: FormId, versionNo: VersionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/lockInfo`, method: 'get', params: { versionNo } });
  },

  addTag: (data: Payload) => {
    return request({ url: `${api.baseUrl}/tag`, method: 'post', data });
  },

  removeTag: (tagId: string | number) => {
    return request({ url: `${api.baseUrl}/tag/${tagId}`, method: 'delete' });
  },

  updateTag: (data: Payload) => {
    return request({ url: `${api.baseUrl}/tag`, method: 'put', data });
  },

  getVersionTags: (formId: FormId, versionNo: VersionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/tags`, method: 'get', params: { versionNo } });
  },

  getAllTags: (formId: FormId) => {
    return request({ url: `${api.baseUrl}/${formId}/allTags`, method: 'get' });
  }
};

export default api;
