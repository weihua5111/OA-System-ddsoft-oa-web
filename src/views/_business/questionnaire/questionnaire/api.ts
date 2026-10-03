import { request } from '@/service/request';

/**
 * 问卷调查 API
 */

// 获取所有问卷
export function getAllQuestionnaire(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/getAllQuestionnaire',
    data
  });
}

// 获取单个问卷内容
export function editQuestionnaire(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/editQuestionnaire',
    params
  });
}

// 保存问卷
export function saveQuestion(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/saveQuestion',
    data
  });
}

// 删除问卷
export function delQuestion(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/del',
    params
  });
}

// 更新问卷状态
export function updateQuestionnaireState(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/updateQuestionnaireState',
    params
  });
}

// 预览问卷
export function previewQuestionnaire(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/previewQuestionnaire',
    params
  });
}

// 获取首页统计数据
export function getHomeTotalNum(params?: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/getHomeTotalNum',
    params
  });
}

// 获取我要参与的问卷列表
export function findMyInvolved(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/findMyInvolved',
    data
  });
}

// 获取我已参与的问卷列表
export function findMyAlreadyInvolved(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/findMyAlreadyInvolved',
    data
  });
}

// 获取我发起的问卷列表
export function getMyInitiated(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/getMyInitiated',
    data
  });
}

// 提交问卷答案
export function submitAnswer(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/submitAnswer',
    data
  });
}

// 获取问卷统计
export function getQuestionnaireStatistics(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/getQuestionnaireStatistics',
    params
  });
}

// 获取用户答案
export function findUserAnswer(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/findUserAnswer',
    params
  });
}

// 导出问卷结果Excel
export function getQuestionSumExcel(data: any) {
  return axios({
    method: 'post',
    url: '/fe/questionnaire/export',
    data
  });
}

// 导入Excel
export function getQuestionExcel(params: any) {
  return axios({
    method: 'get',
    url: '/fe/questionnaire/uploadFile',
    params
  });
}
