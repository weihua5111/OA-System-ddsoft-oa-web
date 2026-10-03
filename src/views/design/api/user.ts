import request from '@/views/design/utils/request';

/**
 * 用户相关 API
 * 20260129-陈伟华-使用与 trunk 项目相同的接口路径
 */

/**
 * 获取用户选择器列表
 */
export const getUserSelectorList = (params: any) => {
  return request.get('/admin/userselector/list', { params });
};

/**
 * 获取用户选择器树
 */
export const getUserSelectorTree = () => {
  return request.get('/admin/userselector/tree');
};

/**
 * 设置用户收藏
 */
export const setUserFavcate = (data: any) => {
  return request.post('/admin/userselector/setfavuser', data);
};

/**
 * 设置常用用户
 */
export const setUserSelectorOftenuser = (data: any) => {
  return request.post('/admin/userselector/setoftenuser', data);
};

/**
 * 20260515-陈伟华-新增：新建用户分组
 */
export const addUserSelectorGroup = (data: any) => {
  return request.post('/admin/userselector/addgroup', data);
};

/**
 * 20260515-陈伟华-新增：编辑用户分组
 */
export const updateUserSelectorGroup = (data: any) => {
  return request.post('/admin/userselector/updategroup', data);
};

/**
 * 20260515-陈伟华-新增：删除用户分组
 */
export const deleteUserSelectorGroup = (data: any) => {
  return request.post('/admin/userselector/deletegroup', null, { params: data });
};

/**
 * 20260515-陈伟华-新增：设置分组成员
 */
export const setUserSelectorGroupUsers = (data: any) => {
  return request.post('/admin/userselector/setgrpuser', data);
};

/**
 * 分享搜索结果给用户
 * 20260129-陈伟华-使用全局搜索模块的分享接口
 */
export const shareSearchResult = (data: {
  users: string[];
  title?: string;
  url?: string;
  appUrl?: string;
  indexName?: string;
  docId?: string;
  content?: string;
}) => {
  return request.post('/admin/globalSearch/share', data, {
    headers: {
      'Content-Type': 'application/json'
    }
  });
};

/**
 * 获取分享给我的列表
 */
export const getSharedToMe = (size: number = 50) => {
  return request.get('/admin/globalSearch/share/tome', {
    params: { size }
  });
};

/**
 * 获取我分享的列表
 */
export const getMyShares = (size: number = 50) => {
  return request.get('/admin/globalSearch/share/mine', {
    params: { size }
  });
};

/**
 * 删除分享记录
 */
export const deleteShare = (id: number) => {
  return request.delete(`/admin/globalSearch/share/${id}`);
};

/**
 * 标记分享为已读
 */
export const markShareAsRead = (id: number) => {
  return request.post(`/admin/globalSearch/share/${id}/read`);
};
