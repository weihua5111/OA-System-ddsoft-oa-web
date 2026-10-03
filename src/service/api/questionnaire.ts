/**
 * 问卷管理模块 - API服务
 * @author chenweihua
 * @description 与后端 RuoYi-Vue-Plus-5.X CommunityQuestionnaireAdminController 接口对齐
 */
import { request } from '@/service/request';

/**
 * 问卷状态枚举
 */
export enum QuestionnaireState {
  /** 未发布 */
  UNPUBLISHED = 1,
  /** 已发布 */
  PUBLISHED = 2,
  /** 已开始 */
  STARTED = 3,
  /** 已结束 */
  ENDED = 4
}

/**
 * 问卷状态映射
 */
export const QuestionnaireStateMap = {
  [QuestionnaireState.UNPUBLISHED]: { label: '未发布', type: 'error' as const },
  [QuestionnaireState.PUBLISHED]: { label: '已发布', type: 'info' as const },
  [QuestionnaireState.STARTED]: { label: '已开始', type: 'warning' as const },
  [QuestionnaireState.ENDED]: { label: '已结束', type: 'success' as const }
};

/**
 * 问卷题目类型
 */
export enum QuestionType {
  /** 单选题 */
  SINGLE_CHOICE = 1,
  /** 多选题 */
  MULTIPLE_CHOICE = 2
}

/**
 * 问卷基础信息
 */
export interface QuestionnaireBase {
  id?: number | string;
  title?: string;
  synopsis?: string;
  cover?: string;
  state?: QuestionnaireState;
  startTime?: string;
  endTime?: string;
  createUser?: string;
  createUserName?: string;
  createTime?: string;
  singleChoice?: number;
  multipleChoice?: number;
  random?: number;
  randomSingle?: number;
  randomMultiple?: number;
  singleScore?: number;
  mutipleScore?: number;
}

/**
 * 问卷题目
 */
export interface QuestionnaireQuestion {
  id?: number | string;
  questionnaireId?: number | string;
  problem?: string;
  choiceType?: QuestionType;
  choiceValue?: string[];
  minChoiceNum?: number;
  maxChoiceNum?: number;
  answer?: string;
  sort?: number;
}

/**
 * 问卷完整信息（包括题目）
 */
export interface QuestionnaireDetail extends QuestionnaireBase {
  questionList?: QuestionnaireQuestion[];
  authUser?: any[];
}

/**
 * 问卷列表查询参数
 */
export interface QuestionnaireListParams {
  keyword?: string;
  state?: number;
  pageNo?: number;
  pageSize?: number;
}

/**
 * 问卷统计信息
 */
export interface QuestionnaireStatistics {
  totalCount?: number;
  participantCount?: number;
  submitCount?: number;
  answerRate?: number;
}

/**
 * 题目统计
 */
export interface QuestionStatistics {
  questionId?: number | string;
  problem?: string;
  choiceType?: QuestionType;
  options?: {
    value: string;
    count: number;
    percentage: number;
  }[];
  answerCount?: number;
}

/**
 * 参与人员
 */
export interface Participant {
  userId?: string;
  userName?: string;
  deptName?: string;
  submitTime?: string;
  score?: number;
}

// ============================================================
// 问卷管理 API
// ============================================================

/**
 * 获取问卷列表
 * @description 分页查询问卷列表
 */
export function getQuestionnaireList(params: QuestionnaireListParams) {
  return request<{
    list: QuestionnaireBase[];
    total: number;
    pageNo: number;
    pageSize: number;
  }>({
    url: '/community/questionnaire/list',
    method: 'get',
    params
  });
}

/**
 * 获取问卷详情
 * @description 根据ID获取问卷详情，包括题目信息
 */
export function getQuestionnaireDetail(id: number | string) {
  return request<QuestionnaireDetail>({
    url: `/community/questionnaire/${id}`,
    method: 'get'
  });
}

/**
 * 创建问卷
 * @description 创建新问卷，包含题目配置
 */
export function createQuestionnaire(data: Partial<QuestionnaireDetail>) {
  return request<{ id: number }>({
    url: '/community/questionnaire',
    method: 'post',
    data
  });
}

/**
 * 更新问卷
 * @description 修改问卷信息和题目配置
 */
export function updateQuestionnaire(id: number | string, data: Partial<QuestionnaireDetail>) {
  return request<void>({
    url: `/community/questionnaire/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除问卷
 * @description 删除问卷
 */
export function deleteQuestionnaire(id: number | string) {
  return request<void>({
    url: `/community/questionnaire/${id}`,
    method: 'delete'
  });
}

/**
 * 发布问卷
 * @description 发布问卷
 */
export function publishQuestionnaire(id: number | string) {
  return request<void>({
    url: `/community/questionnaire/${id}/publish`,
    method: 'post'
  });
}

/**
 * 关闭问卷
 * @description 关闭问卷
 */
export function closeQuestionnaire(id: number | string) {
  return request<void>({
    url: `/community/questionnaire/${id}/close`,
    method: 'post'
  });
}

/**
 * 获取问卷统计
 * @description 获取问卷统计结果
 */
export function getQuestionnaireStatistics(id: number | string) {
  return request<QuestionnaireStatistics>({
    url: `/community/questionnaire/${id}/statistics`,
    method: 'get'
  });
}

/**
 * 获取题目统计
 * @description 获取问卷题目统计结果
 */
export function getQuestionStatistics(id: number | string) {
  return request<QuestionStatistics[]>({
    url: `/community/questionnaire/${id}/question-stats`,
    method: 'get'
  });
}

/**
 * 获取参与人员
 * @description 获取问卷参与人员列表
 */
export function getQuestionnaireParticipants(id: number | string, pageNo = 1, pageSize = 20) {
  return request<{
    list: Participant[];
    total: number;
    pageNo: number;
    pageSize: number;
  }>({
    url: `/community/questionnaire/${id}/participants`,
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/**
 * 获取问卷统计概览
 * @description 获取问卷统计概览
 */
export function getQuestionnaireStatisticsOverview() {
  return request<{
    totalQuestionnaires: number;
    activeQuestionnaires: number;
    totalParticipants: number;
    totalSubmissions: number;
  }>({
    url: '/community/questionnaire/statistics',
    method: 'get'
  });
}

/**
 * 导出问卷结果
 * @description 导出问卷结果为Excel
 */
export function exportQuestionnaireData(id: number | string) {
  return request<Blob>({
    url: `/community/questionnaire/export/${id}`,
    method: 'get',
    responseType: 'blob'
  });
}

// ============================================================
// 兼容旧API（尽量不要前端调用）
// ============================================================

/**
 * @deprecated 使用 getQuestionnaireList 替代
 */
export function getAllQuestionnaire(data: any) {
  return request({
    url: '/admin/questionnaire/getAllQuestionnaire',
    method: 'post',
    data
  });
}

/**
 * @deprecated 使用 getQuestionnaireDetail 替代
 */
export function editQuestionnaire(params: { id: string }) {
  return getQuestionnaireDetail(params.id);
}

/**
 * @deprecated 使用 createQuestionnaire/updateQuestionnaire 替代
 */
export function saveQuestion(data: any) {
  if (data.id) {
    return updateQuestionnaire(data.id, data);
  }
  return createQuestionnaire(data);
}

/**
 * @deprecated 使用 deleteQuestionnaire 替代
 */
export function delQuestion(params: { id: string }) {
  return deleteQuestionnaire(params.id);
}

/**
 * @deprecated 使用 publishQuestionnaire/closeQuestionnaire 替代
 */
export function updateQuestionnaireState(params: { id: string; state: number }) {
  if (params.state === 2) {
    return publishQuestionnaire(params.id);
  } else if (params.state === 4) {
    return closeQuestionnaire(params.id);
  }
  return Promise.reject(new Error('未知状态'));
}

/**
 * @deprecated 使用 getQuestionnaireDetail 替代
 */
export function previewQuestionnaire(params: { id: string }) {
  return getQuestionnaireDetail(params.id);
}

/**
 * @deprecated 使用 getQuestionnaireStatisticsOverview 替代
 */
export function getHomeTotalNum() {
  return getQuestionnaireStatisticsOverview();
}

/**
 * @deprecated 使用 getQuestionnaireList 替代
 */
export function findMyInvolved(data: any) {
  return getQuestionnaireList({
    ...data,
    state: QuestionnaireState.PUBLISHED
  });
}

/**
 * @deprecated 使用 getQuestionnaireList 替代
 */
export function findMyAlreadyInvolved(data: any) {
  return getQuestionnaireList(data);
}

/**
 * @deprecated 使用 getQuestionnaireList 替代
 */
export function getMyInitiated(data: any) {
  return getQuestionnaireList(data);
}

/**
 * @deprecated 提交问卷答案
 */
export function submitAnswer(data: { questionnaireId: string; answerList: any[] }) {
  return request({
    url: '/admin/questionnaire/submitAnswer',
    method: 'post',
    data
  });
}

/**
 * @deprecated 使用 getQuestionnaireStatistics 替代
 */
export function getQuestionnaireStatistics_old(params: { id: string }) {
  return getQuestionnaireStatistics(params.id);
}

/**
 * @deprecated 获取用户答案
 */
export function findUserAnswer(params: { id: string; pageNo?: number; pageSize?: number }) {
  return request({
    url: '/admin/questionnaire/findUserAnswer',
    method: 'get',
    params
  });
}

/**
 * @deprecated 使用 exportQuestionnaireData 替代
 */
export function getQuestionSumExcel(data: { id: string }) {
  return exportQuestionnaireData(data.id);
}

/**
 * @deprecated Excel导入
 */
export function getQuestionExcel(params: { file: string }) {
  return request({
    url: '/admin/questionnaire/uploadFile',
    method: 'get',
    params
  });
}
