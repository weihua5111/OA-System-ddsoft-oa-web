import { request } from '@/service/request';

const api = {
  baseUrl: '/admin/formVersion',

  getVersionHistory: (formId, params) => {
    return request({ url: `${api.baseUrl}/${formId}/history`, method: 'get', params });
  },

  getVersionDetail: (formId, versionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/detail`, method: 'get', params: { versionNo } });
  },

  compareVersions: data => {
    return request({ url: `${api.baseUrl}/diff`, method: 'post', data });
  },

  getDiffHistory: (formId, params) => {
    return request({ url: `${api.baseUrl}/${formId}/diffHistory`, method: 'get', params });
  },

  previewDiff: (formId, versionNo, compareVersion) => {
    return request({
      url: `${api.baseUrl}/${formId}/previewDiff`,
      method: 'get',
      params: { versionNo, compareVersion }
    });
  },

  restoreVersion: (formId, versionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/restore`, method: 'post', params: { versionNo } });
  },

  batchDeleteVersions: (formId, versionNos) => {
    return request({ url: `${api.baseUrl}/${formId}/batch`, method: 'delete', data: versionNos });
  },

  lockVersion: (formId, versionNo, reason) => {
    return request({ url: `${api.baseUrl}/${formId}/lock`, method: 'post', params: { versionNo, reason } });
  },

  unlockVersion: (formId, versionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/unlock`, method: 'post', params: { versionNo } });
  },

  getLockInfo: (formId, versionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/lockInfo`, method: 'get', params: { versionNo } });
  },

  addTag: data => {
    return request({ url: `${api.baseUrl}/tag`, method: 'post', data });
  },

  removeTag: tagId => {
    return request({ url: `${api.baseUrl}/tag/${tagId}`, method: 'delete' });
  },

  updateTag: data => {
    return request({ url: `${api.baseUrl}/tag`, method: 'put', data });
  },

  getVersionTags: (formId, versionNo) => {
    return request({ url: `${api.baseUrl}/${formId}/tags`, method: 'get', params: { versionNo } });
  },

  getAllTags: formId => {
    return request({ url: `${api.baseUrl}/${formId}/allTags`, method: 'get' });
  }
};

export default api;
