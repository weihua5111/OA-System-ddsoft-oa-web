/**
 * 表单字段版本管理 API
 * 从j前端 (trunk) 迁移而来
 * @迁移日期 2026-05-28
 */
import { axios } from '@/plugins/axios';

export default {
  // 保存版本
  saveVersion(params) {
    return axios({
      url: '/admin/formdesign/fieldVersion/save',
      method: 'post',
      data: params,
    });
  },

  // 获取版本列表
  getVersionList(params) {
    return axios({
      url: '/admin/formdesign/fieldVersion/list',
      method: 'get',
      params: params,
    });
  },

  // 获取指定版本
  getVersion(params) {
    return axios({
      url: '/admin/formdesign/fieldVersion/get',
      method: 'get',
      params: params,
    });
  },

  // 删除版本
  deleteVersion(id) {
    return axios({
      url: '/admin/formdesign/fieldVersion/delete',
      method: 'post',
      params: { id },
    });
  },
};
