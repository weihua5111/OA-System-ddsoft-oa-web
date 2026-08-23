// 20260105-陈伟华-表单字段版本管理API
import { request } from '@/service/request'

const api = {
  saveVersion: '/admin/formdesign/fieldVersion/save',
  getVersionList: '/admin/formdesign/fieldVersion/list',
  getVersion: '/admin/formdesign/fieldVersion/get',
  deleteVersion: '/admin/formdesign/fieldVersion/delete'
}

export default {
  saveVersion(params?: any) {
    return request({ url: api.saveVersion, method: 'post', data: params })
  },

  getVersionList(params?: any) {
    return request({ url: api.getVersionList, method: 'get', params: params })
  },

  getVersion(params?: any) {
    return request({ url: api.getVersion, method: 'get', params: params })
  },

  deleteVersion(id: string | number) {
    return request({ url: api.deleteVersion, method: 'post', params: { id } })
  }
}
