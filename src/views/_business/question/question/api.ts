import { request } from '@/service/request';

/**
 * 问题管理 API
 */

// 获取分类列表
export function getListClass(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/getListClass',
    params
  });
}

// 保存分类
export function saveClass(data) {
  return axios({
    method: 'post',
    url: '/admin/questions/saveClass',
    data
  });
}

// 删除分类
export function delClass(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/delClass',
    params
  });
}

// 获取栏目列表
export function getListColumn(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/getListColumn',
    params
  });
}

// 保存栏目
export function saveColumn(data) {
  return axios({
    method: 'post',
    url: '/admin/questions/saveColumn',
    data
  });
}

// 删除栏目
export function delColumn(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/delColumn',
    params
  });
}

// 获取问题详情
export function getQuestionDetail(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/getQuestionDetail',
    params
  });
}

// 更新问题
export function updateQuestion(data) {
  return axios({
    method: 'post',
    url: '/admin/questions/updateQuestion',
    data
  });
}

// 获取评论列表
export function getCommentList(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/getCommentList',
    params
  });
}

// 删除评论
export function delComment(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/delComment',
    params
  });
}

// 获取分类详情
export function getClassDetail(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/getClassDetail',
    params
  });
}

// 获取栏目视频详情
export function getColumnVideoDetail(params) {
  return axios({
    method: 'get',
    url: '/admin/questions/getColumnVideoDetail',
    params
  });
}

// 保存问题
export function saveQuestion(data) {
  return axios({
    method: 'post',
    url: '/admin/questions/saveQuestion',
    data
  });
}
