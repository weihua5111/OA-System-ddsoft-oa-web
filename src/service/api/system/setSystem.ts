import { request } from '@/service/request';

/**
 * 查询系统设置数据
 * 基础设置-系统设置菜单：系统配置统一走配置中心
 * 后端新接口为 GET /config/findData（flowengine-configuration 模块），
 * 返回 R<SystemConfigVO>，其中 data 为单个配置对象（而非旧接口的数组）。
 */
function findData() {
  return request<any>({
    url: '/config/findData',
    method: 'get'
  });
}

/** 获取组织架构树 - 20261118 部门去重：改走 system 的 /system/dept/tree */
function treeData(params: { type?: string; isAll?: boolean }) {
  return request<any[]>({
    url: '/system/dept/tree',
    method: 'get',
    params
  });
}

/** 获取角色列表 - 对齐trunk前端 */
function findList(params?: Record<string, unknown>) {
  return request<any[]>({
    url: '/admin/api/role/findList',
    method: 'get',
    params
  });
}

/** 保存合同设置 - 对齐trunk前端 */
function saveContract(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveContract',
    method: 'post',
    data
  });
}

/** 保存合同记录 - 对齐trunk前端 */
function saveRecord(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveRecord',
    method: 'post',
    data
  });
}

/** 保存合同金额设置 - 对齐trunk前端 */
function saveWaga(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveWaga',
    method: 'post',
    data
  });
}

/** 更新信息 - 对齐trunk前端：路径为 /config/updateInfo */
function updateInfo(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/updateInfo',
    method: 'post',
    data
  });
}

/** 保存成员渠道 - 对齐trunk前端 */
function saveMemberChannl(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveMemberChannl',
    method: 'post',
    data
  });
}

/** 删除成员渠道 - 对齐trunk前端：路径为 /config/delMemberChannl */
function delMemberChannl(params: { id: string | number; type: string }) {
  return request<boolean>({
    url: '/config/delMemberChannl',
    method: 'post',
    data: params
  });
}

/** 保存地址 - 对齐trunk前端 */
function saveAddress(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveAddress',
    method: 'post',
    data
  });
}

/** 删除地址 - 对齐trunk前端：路径为 /config/delAddress */
function delAddress(params: { id: string | number }) {
  return request<boolean>({
    url: '/config/delAddress',
    method: 'post',
    data: params
  });
}

/** 保存APP首页选项卡 - 对齐trunk前端：路径为 /config/saveAppIndex */
function saveAppIndex(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveAppIndex',
    method: 'post',
    data
  });
}

/** 删除APP首页选项卡 - 对齐trunk前端：路径为 /config/dleAppIndex（注意：trunk中使用dle拼写） */
function delAppIndex(params: { id: string | number }) {
  return request<boolean>({
    url: '/config/dleAppIndex',
    method: 'post',
    data: params
  });
}

/** 保存PC登录页面URL - 对齐trunk前端：路径为 /config/saveLoginUrl */
function saveLoginUrl(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveLoginUrl',
    method: 'post',
    data
  });
}

/** 删除PC登录页面URL - 对齐trunk前端：路径为 /config/delLoginUrl */
function delLoginUrl(params: { id: string | number }) {
  return request<boolean>({
    url: '/config/delLoginUrl',
    method: 'post',
    data: params
  });
}

/** 保存APP登录页面URL - 对齐trunk前端：路径为 /config/saveAppUrlSettin */
function saveAppUrlSettin(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveAppUrlSettin',
    method: 'post',
    data
  });
}

/** 保存APP登录页面URL - 对齐trunk前端：路径为 /config/dleAppUrlSettin（注意：trunk中使用dle拼写） */
function delAppUrlSettin(params: { id: string | number }) {
  return request<boolean>({
    url: '/config/dleAppUrlSettin',
    method: 'post',
    data: params
  });
}

/** 保存自定义皮肤 - 基础设置-样式相关菜单：路径为 /config/saveCssSettin */
function saveCssSettin(data: Record<string, unknown>) {
  return request<boolean>({
    url: '/config/saveCssSettin',
    method: 'post',
    data
  });
}

/** 删除自定义皮肤 - 基础设置-样式相关菜单：路径为 /config/delCssSettin */
function delCssSettin(params: { id: string | number }) {
  return request<boolean>({
    url: '/config/delCssSettin',
    method: 'post',
    data: params
  });
}

export default {
  findData,
  treeData,
  findList,
  saveContract,
  saveRecord,
  saveWaga,
  updateInfo,
  saveMemberChannl,
  delMemberChannl,
  saveAddress,
  delAddress,
  saveAppIndex,
  delAppIndex,
  saveLoginUrl,
  delLoginUrl,
  saveAppUrlSettin,
  delAppUrlSettin,
  saveCssSettin,
  delCssSettin
};
