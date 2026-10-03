/**
 * 问答（Question/Answer）模块 API
 * 对应后端 /fe/community/question/* 与 /fe/community/points/*
 *
 * @author chenweihua
 */
import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 问题 VO（与后端 QuestionVO 对齐） */
export interface QuestionVO {
  id: number;
  questionTitle?: string;
  title?: string;
  content?: string;
  category?: string;
  tagList?: string[];
  tags?: string;
  userId: number;
  userName?: string;
  userAvatar?: string;
  status?: string;
  viewCount?: number;
  answerCount?: number;
  likeCount?: number;
  collectCount?: number;
  /** 悬赏积分 */
  rewardPoints?: number;
  /** 是否已采纳：0-否 1-是 */
  hasAccepted?: string;
  topFlag?: string;
  eliteFlag?: string;
  auditStatus?: string;
  isLiked?: boolean;
  isCollected?: boolean;
  createTime?: string;
  updateTime?: string;
}

/** 问题查询 DTO */
export interface QuestionQueryDTO {
  keyword?: string;
  category?: string;
  /** 后端字段名为 tag，保留 tags 兼容旧页面调用。 */
  tag?: string;
  tags?: string;
  status?: string;
  hasAccepted?: string;
  topFlag?: string;
  eliteFlag?: string;
  auditStatus?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 问题创建 DTO */
export interface QuestionCreateDTO {
  title: string;
  content: string;
  category?: string;
  tags?: string[];
  /** 悬赏积分，0 表示无悬赏 */
  rewardPoints?: number;
}

/** 问题更新 DTO */
export interface QuestionUpdateDTO {
  title: string;
  content: string;
  category?: string;
  tags?: string[];
  rewardPoints?: number;
}

/** 回答 VO */
export interface AnswerVO {
  id: number;
  questionId: number;
  content: string;
  userId: number;
  userName?: string;
  userAvatar?: string;
  likeCount?: number;
  commentCount?: number;
  isAccepted?: string;
  createTime?: string;
  updateTime?: string;
}

/** 回答提交 DTO */
export interface AnswerCreateDTO {
  content: string;
}

/** 积分账户 VO */
export interface PointsAccountVO {
  id?: number;
  userId?: number;
  userName?: string;
  totalPoints?: number;
  frozenPoints?: number;
  availablePoints?: number;
  updateTime?: string;
}

/** 积分流水 VO */
export interface PointsRecordVO {
  id: number;
  userId: number;
  bizType: string;
  bizTypeName?: string;
  refId?: number;
  delta: number;
  beforePoints?: number;
  afterPoints?: number;
  remark?: string;
  createTime?: string;
}

/** 分页响应 */
export interface PageResp<T> {
  records: T[];
  total: number;
  size: number;
  current: number;
  pages: number;
}

// ============================================================
// 问题相关
// ============================================================

/** 问题分页列表 */
export function fetchQuestionList(params?: QuestionQueryDTO) {
  return request<PageResp<QuestionVO>>({
    url: '/fe/community/question/list',
    method: 'post',
    data: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取问题详情 */
export function fetchQuestionDetail(id: string | number) {
  return request<QuestionVO>({
    url: `/fe/community/question/${id}`,
    method: 'get'
  });
}

/** 提问 */
export function fetchAskQuestion(data: QuestionCreateDTO) {
  return request<number>({
    url: '/fe/community/question',
    method: 'post',
    data
  });
}

/** 更新问题 */
export function fetchUpdateQuestion(id: string | number, data: QuestionUpdateDTO) {
  return request<void>({
    url: `/fe/community/question/${id}`,
    method: 'put',
    data
  });
}

/** 删除问题 */
export function fetchDeleteQuestion(id: string | number) {
  return request<void>({
    url: `/fe/community/question/${id}`,
    method: 'delete'
  });
}

/** 我的提问 */
export function fetchMyQuestions(params?: QuestionQueryDTO) {
  return request<PageResp<QuestionVO>>({
    url: '/fe/community/question/my',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 点赞问题 */
export function fetchLikeQuestion(id: string | number) {
  return request<void>({
    url: `/fe/community/question/${id}/like`,
    method: 'post'
  });
}

/** 取消点赞 */
export function fetchUnlikeQuestion(id: string | number) {
  return request<void>({
    url: `/fe/community/question/${id}/like`,
    method: 'delete'
  });
}

/** 收藏问题 */
export function fetchCollectQuestion(id: string | number) {
  return request<void>({
    url: `/fe/community/question/${id}/collect`,
    method: 'post'
  });
}

/** 取消收藏 */
export function fetchUncollectQuestion(id: string | number) {
  return request<void>({
    url: `/fe/community/question/${id}/collect`,
    method: 'delete'
  });
}

// ============================================================
// 回答相关
// ============================================================

/** 获取回答列表 */
export function fetchAnswerList(questionId: string | number, pageNo = 1, pageSize = 20) {
  return request<PageResp<AnswerVO>>({
    url: `/fe/community/question/${questionId}/answers`,
    method: 'get',
    params: { pageNo, pageSize }
  });
}

/** 提交回答 */
export function fetchSubmitAnswer(questionId: string | number, data: AnswerCreateDTO) {
  return request<number>({
    url: `/fe/community/question/${questionId}/answer`,
    method: 'post',
    data
  });
}

/** 采纳回答 */
export function fetchAcceptAnswer(questionId: string | number, answerId: string | number) {
  return request<void>({
    url: `/fe/community/question/${questionId}/accept/${answerId}`,
    method: 'post'
  });
}

// ============================================================
// 积分相关
// ============================================================

/** 获取当前用户积分账户 */
export function fetchPointsAccount() {
  return request<PointsAccountVO>({
    url: '/fe/community/points/account',
    method: 'get'
  });
}

/** 获取积分流水 */
export function fetchPointsRecords(pageNo = 1, pageSize = 20) {
  return request<PageResp<PointsRecordVO>>({
    url: '/fe/community/points/records',
    method: 'get',
    params: { pageNo, pageSize }
  });
}
