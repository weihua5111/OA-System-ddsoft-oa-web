/**
 * 招标公告 + 聚合云市场 + 训练学院 + 图书馆 + 论坛 + 百科 + 模块管理 API
 * 对应后端 Market/College/Library/Answer/Wiki/Module API 模块
 * @author chenweihua
 * @version 1.0.0
 */

import { request } from '@/service/request';
import type {
  MarketTender,
  MarketTenderQuery,
  MarketTenderListResp,
  MarketTenderCreateDTO,
  MarketApp,
  MarketAppQuery,
  MarketAppListResp,
  MarketFormTemplate,
  MarketFormTemplateQuery,
  MarketFormTemplateListResp,
  MarketProcessTemplate,
  MarketProcessTemplateQuery,
  MarketProcessTemplateListResp,
  CollegeCourse,
  CollegeCourseQuery,
  CollegeCourseListResp,
  CollegeChapter,
  CollegeLearningRecord,
  LibraryBook,
  LibraryBookQuery,
  LibraryBookListResp,
  LibraryChapter,
  AnswerQuestion,
  AnswerQuestionQuery,
  AnswerQuestionListResp,
  AnswerReply,
  WikiEntry,
  WikiEntryQuery,
  WikiEntryListResp,
  WikiCategory,
  WikiVersion
} from './types';

// ============================================================
// 招标公告系统 API
// ============================================================

/** 获取招标列表 */
export function fetchTenderList(params?: MarketTenderQuery) {
  return request<MarketTenderListResp>({
    url: '/market/tender/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取招标详情 */
export function fetchTenderDetail(id: string | number) {
  return request<MarketTender>({
    url: `/market/tender/detail/${id}`,
    method: 'get'
  });
}

/** 发布招标 */
export function fetchTenderPublish(data: MarketTenderCreateDTO) {
  return request<string | number>({
    url: '/market/tender/publish',
    method: 'post',
    data
  });
}

/** 更新招标 */
export function fetchTenderUpdate(id: string | number, data: MarketTenderCreateDTO) {
  return request<void>({
    url: `/market/tender/update/${id}`,
    method: 'put',
    data
  });
}

/** 删除招标 */
export function fetchTenderDelete(id: string | number) {
  return request<void>({
    url: `/market/tender/delete/${id}`,
    method: 'delete'
  });
}

/** 收藏招标 */
export function fetchTenderFavorite(id: string | number) {
  return request<void>({
    url: `/market/tender/favorite/${id}`,
    method: 'post'
  });
}

/** 取消收藏招标 */
export function fetchTenderUnfavorite(id: string | number) {
  return request<void>({
    url: `/market/tender/unfavorite/${id}`,
    method: 'post'
  });
}

/** 获取我的收藏列表 */
export function fetchTenderMyFavorites(params?: { pageNo?: number; pageSize?: number }) {
  return request<{ list: MarketTender[]; total: number; pageNo: number; pageSize: number }>({
    url: '/market/tender/favorites/my',
    method: 'get',
    params
  });
}

// ============================================================
// 应用市场 API
// ============================================================

/** 获取应用列表 */
export function fetchMarketAppList(params?: MarketAppQuery) {
  return request<MarketAppListResp>({
    url: '/market/app/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取应用详情 */
export function fetchMarketAppDetail(id: string | number) {
  return request<MarketApp>({
    url: `/market/app/detail/${id}`,
    method: 'get'
  });
}

/** 获取我的应用 */
export function fetchMarketAppMy() {
  return request<MarketApp[]>({
    url: '/market/app/my',
    method: 'get'
  });
}

/** 下载应用 */
export function fetchMarketAppDownload(id: string | number) {
  return request<void>({
    url: `/market/app/download/${id}`,
    method: 'post'
  });
}

/** 评分应用 */
export function fetchMarketAppRate(id: string | number, rating: number) {
  return request<void>({
    url: `/market/app/rate/${id}`,
    method: 'post',
    params: { rating }
  });
}

// ============================================================
// 表单市场 API
// ============================================================

/** 获取表单模板列表 */
export function fetchFormTemplateList(params?: MarketFormTemplateQuery) {
  return request<MarketFormTemplateListResp>({
    url: '/market/form/template/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取表单模板详情 */
export function fetchFormTemplateDetail(id: string | number) {
  return request<MarketFormTemplate>({
    url: `/market/form/template/detail/${id}`,
    method: 'get'
  });
}

/** 使用表单模板 */
export function fetchFormTemplateUse(id: string | number) {
  return request<string>({
    url: `/market/form/template/use/${id}`,
    method: 'post'
  });
}

/** 收藏表单模板 */
export function fetchFormTemplateFavorite(id: string | number) {
  return request<void>({
    url: `/market/form/template/favorite/${id}`,
    method: 'post'
  });
}

// ============================================================
// 流程市场 API
// ============================================================

/** 获取流程模板列表 */
export function fetchProcessTemplateList(params?: MarketProcessTemplateQuery) {
  return request<MarketProcessTemplateListResp>({
    url: '/market/process/template/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取流程模板详情 */
export function fetchProcessTemplateDetail(id: string | number) {
  return request<MarketProcessTemplate>({
    url: `/market/process/template/detail/${id}`,
    method: 'get'
  });
}

/** 使用流程模板 */
export function fetchProcessTemplateUse(id: string | number) {
  return request<string>({
    url: `/market/process/template/use/${id}`,
    method: 'post'
  });
}

/** 收藏流程模板 */
export function fetchProcessTemplateFavorite(id: string | number) {
  return request<void>({
    url: `/market/process/template/favorite/${id}`,
    method: 'post'
  });
}

// ============================================================
// 训练学院 API
// ============================================================

/** 获取课程列表 */
export function fetchCollegeCourseList(params?: CollegeCourseQuery) {
  return request<CollegeCourseListResp>({
    url: '/college/course/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取课程详情 */
export function fetchCollegeCourseDetail(id: string | number) {
  return request<CollegeCourse & { chapters: CollegeChapter[] }>({
    url: `/college/course/detail/${id}`,
    method: 'get'
  });
}

/** 获取课程章节列表 */
export function fetchCollegeChapterList(courseId: string | number) {
  return request<CollegeChapter[]>({
    url: `/college/course/chapter/list/${courseId}`,
    method: 'get'
  });
}

/** 开始学习*/
export function fetchCollegeStartLearn(courseId: string | number, chapterId: string | number) {
  return request<void>({
    url: '/college/course/learn/start',
    method: 'post',
    params: { courseId, chapterId }
  });
}

/** 更新学习进度 */
export function fetchCollegeUpdateProgress(chapterId: string | number, progress: number) {
  return request<void>({
    url: '/college/course/learn/progress',
    method: 'post',
    params: { chapterId, progress }
  });
}

/** 获取我的学习记录 */
export function fetchCollegeMyLearning() {
  return request<CollegeLearningRecord[]>({
    url: '/college/course/learn/my',
    method: 'get'
  });
}

/** 获取课程分类列表 */
export function fetchCollegeCategoryList() {
  return request<{ id: string; name: string; children?: { id: string; name: string }[] }[]>({
    url: '/college/category/list',
    method: 'get'
  });
}

/** 获取栏目列表 */
export function fetchCollegeColumnList() {
  return request<{ id: string; name: string; children?: { id: string; name: string }[] }[]>({
    url: '/college/column/list',
    method: 'get'
  });
}

// ============================================================
// 图书馆 API
// ============================================================

/** 获取图书列表 */
export function fetchLibraryBookList(params?: LibraryBookQuery) {
  return request<LibraryBookListResp>({
    url: '/library/book/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取图书详情 */
export function fetchLibraryBookDetail(id: string | number) {
  return request<LibraryBook & { chapters: LibraryChapter[] }>({
    url: `/library/book/detail/${id}`,
    method: 'get'
  });
}

/** 获取图书章节列表 */
export function fetchLibraryChapterList(bookId: string | number) {
  return request<LibraryChapter[]>({
    url: `/library/book/chapter/list/${bookId}`,
    method: 'get'
  });
}

/** 收藏图书 */
export function fetchLibraryBookFavorite(id: string | number) {
  return request<void>({
    url: `/library/book/favorite/${id}`,
    method: 'post'
  });
}

/** 取消收藏图书 */
export function fetchLibraryBookUnfavorite(id: string | number) {
  return request<void>({
    url: `/library/book/unfavorite/${id}`,
    method: 'post'
  });
}

/** 获取图书分类列表 */
export function fetchLibraryCategoryList() {
  return request<{ id: string; name: string; children?: { id: string; name: string }[] }[]>({
    url: '/library/category/list',
    method: 'get'
  });
}

/** 获取推荐图书 */
export function fetchLibraryBookRecommend() {
  return request<LibraryBook[]>({
    url: '/library/book/recommend',
    method: 'get'
  });
}

/** 获取图书排行榜*/
export function fetchLibraryBookRanking(type: 'hot' | 'new' | 'favorite') {
  return request<LibraryBook[]>({
    url: '/library/book/ranking',
    method: 'get',
    params: { type }
  });
}

/** 获取搜索热词 */
export function fetchLibrarySearchHot() {
  return request<string[]>({
    url: '/library/search/hot',
    method: 'get'
  });
}

// ============================================================
// 论坛系统 API
// ============================================================

/** 获取论坛列表 */
export function fetchAnswerQuestionList(params?: AnswerQuestionQuery) {
  return request<AnswerQuestionListResp>({
    url: '/answer/question/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取论坛详情 */
export function fetchAnswerQuestionDetail(id: string | number) {
  return request<AnswerQuestion & { answers: AnswerReply[] }>({
    url: `/answer/question/detail/${id}`,
    method: 'get'
  });
}

/** 发布论坛 */
export function fetchAnswerQuestionPublish(data: {
  questionTitle: string;
  questionContent: string;
  categoryId?: string;
  tags?: string[];
  rewardPoints?: number;
}) {
  return request<string | number>({
    url: '/answer/question/publish',
    method: 'post',
    data
  });
}

/** 发布回复 */
export function fetchAnswerReplyPublish(questionId: string | number, answerContent: string) {
  return request<string | number>({
    url: '/answer/question/reply',
    method: 'post',
    params: { questionId, answerContent }
  });
}

/** 采纳回复 */
export function fetchAnswerAcceptReply(questionId: string | number, answerId: string | number) {
  return request<void>({
    url: '/answer/question/accept',
    method: 'post',
    params: { questionId, answerId }
  });
}

/** 点赞论坛 */
export function fetchAnswerQuestionLike(id: string | number) {
  return request<void>({
    url: `/answer/question/like/${id}`,
    method: 'post'
  });
}

/** 获取论坛分类列表 */
export function fetchAnswerCategoryList() {
  return request<{ id: string; name: string; children?: { id: string; name: string }[] }[]>({
    url: '/answer/category/list',
    method: 'get'
  });
}

// ============================================================
// 百科 API
// ============================================================

/** 获取百科词条列表 */
export function fetchWikiEntryList(params?: WikiEntryQuery) {
  return request<WikiEntryListResp>({
    url: '/wiki/entry/list',
    method: 'get',
    params: {
      pageNo: 1,
      pageSize: 20,
      ...params
    }
  });
}

/** 获取百科词条详情 */
export function fetchWikiEntryDetail(id: string | number) {
  return request<WikiEntry>({
    url: `/wiki/entry/detail/${id}`,
    method: 'get'
  });
}

/** 创建百科词条 */
export function fetchWikiEntryCreate(data: { entryTitle: string; entryContent: string; categoryId?: string }) {
  return request<string | number>({
    url: '/wiki/entry/create',
    method: 'post',
    data
  });
}

/** 更新百科词条 */
export function fetchWikiEntryUpdate(
  id: string | number,
  data: { entryTitle: string; entryContent: string; categoryId?: string; changeContent?: string }
) {
  return request<void>({
    url: `/wiki/entry/update/${id}`,
    method: 'put',
    data
  });
}

/** 获取词条版本历史 */
export function fetchWikiVersionList(entryId: string | number) {
  return request<WikiVersion[]>({
    url: `/wiki/entry/version/list/${entryId}`,
    method: 'get'
  });
}

/** 获取百科分类列表 */
export function fetchWikiCategoryList() {
  return request<WikiCategory[]>({
    url: '/wiki/category/list',
    method: 'get'
  });
}

/** 点赞百科词条 */
export function fetchWikiEntryLike(id: string | number) {
  return request<void>({
    url: `/wiki/entry/like/${id}`,
    method: 'post'
  });
}

/** 收藏百科词条 */
export function fetchWikiEntryFavorite(id: string | number) {
  return request<void>({
    url: `/wiki/entry/favorite/${id}`,
    method: 'post'
  });
}

// ============================================================
// 模块管理 API
// ============================================================

/** 获取模块统计信息 */
export function fetchModuleStatistics() {
  return request<{
    courseCount: number;
    questionCount: number;
    entryCount: number;
    forumCount: number;
  }>({
    url: '/module/statistics',
    method: 'get'
  });
}

/** 删除课程 */
export function fetchModuleCourseDelete(id: string | number) {
  return request<void>({
    url: `/module/course/delete/${id}`,
    method: 'delete'
  });
}

/** 审核论坛 */
export function fetchModuleQuestionAudit(id: string | number, status: string) {
  return request<void>({
    url: '/module/question/audit',
    method: 'post',
    params: { id, status }
  });
}

/** 删除论坛 */
export function fetchModuleQuestionDelete(id: string | number) {
  return request<void>({
    url: `/module/question/delete/${id}`,
    method: 'delete'
  });
}

/** 审核词条 */
export function fetchModuleEntryAudit(id: string | number, status: string) {
  return request<void>({
    url: '/module/entry/audit',
    method: 'post',
    params: { id, status }
  });
}

/** 删除词条 */
export function fetchModuleEntryDelete(id: string | number) {
  return request<void>({
    url: `/module/entry/delete/${id}`,
    method: 'delete'
  });
}

/** 审核帖子 */
export function fetchModuleForumAudit(id: string | number, status: string) {
  return request<void>({
    url: '/module/forum/audit',
    method: 'post',
    params: { id, status }
  });
}

/** 删除帖子 */
export function fetchModuleForumDelete(id: string | number) {
  return request<void>({
    url: `/module/forum/delete/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 聚合云（HHY）市场 API
// ============================================================

/** 获取 HHY 应用市场列表 */
export function fetchHhyMarketAppList(params?: {
  keyword?: string;
  categoryId?: string;
  appType?: string;
  sortBy?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number; pages: number }>({
    url: '/hhy/app/list',
    method: 'get',
    params
  });
}

/** 获取 HHY 应用详情 */
export function fetchHhyMarketAppDetail(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/app/detail/${id}`,
    method: 'get'
  });
}

/** 应用市场排行榜*/
export function fetchAppRanking(params: { type: string; pageSize?: number }) {
  return request<{ list: Record<string, unknown>[] }>({
    url: '/hhy/app/ranking',
    method: 'get',
    params
  });
}

/** 获取应用分类列表 */
export function fetchAppCategoryList() {
  return request<{ data: Record<string, unknown>[] }>({
    url: '/hhy/app/category/list',
    method: 'get'
  });
}

/** 安装应用 */
export function fetchInstallApp(id: string | number) {
  return request<void>({
    url: `/hhy/app/install/${id}`,
    method: 'post'
  });
}

/** 获取表单市场列表 */
export function fetchFormMarketList(params?: {
  keyword?: string;
  categoryId?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number; pages: number }>({
    url: '/hhy/form/list',
    method: 'get',
    params
  });
}

/** 获取表单模板详情 */
export function fetchFormMarketDetail(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/form/detail/${id}`,
    method: 'get'
  });
}

/** 获取流程市场列表 */
export function fetchProcessMarketList(params?: {
  keyword?: string;
  categoryId?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number; pages: number }>({
    url: '/hhy/process/list',
    method: 'get',
    params
  });
}

/** 获取流程模板详情 */
export function fetchProcessMarketDetail(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/process/detail/${id}`,
    method: 'get'
  });
}

/** 获取栏列表（流程栅格）*/
export function fetchLineTableList(params?: {
  keyword?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number }>({
    url: '/hhy/linetable/list',
    method: 'get',
    params
  });
}

/** 获取栏表配置详情 */
export function fetchLineTableConfig(id: string | number) {
  return request<Record<string, unknown>>({
    url: `/hhy/linetable/config/${id}`,
    method: 'get'
  });
}

/** 获取移动端配置*/
export function fetchMobileDeployConfig() {
  return request<Record<string, unknown>>({
    url: '/hhy/mobile/deploy/config',
    method: 'get'
  });
}

/** 获取 PC 端IM 配置 */
export function fetchPcImConfig() {
  return request<Record<string, unknown>>({
    url: '/hhy/pcim/config',
    method: 'get'
  });
}

/** 获取报表系统数据 */
export function fetchReportingList(params?: {
  keyword?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ records: Record<string, unknown>[]; total: number }>({
    url: '/hhy/reporting/list',
    method: 'get',
    params
  });
}

// ============================================================
// 招标公告应用增强 API
// ============================================================

import type { MarketTenderDetail, MarketTenderAttachment, MarketTenderEnrollment, MarketTenderEnrollmentDTO, MarketTenderNotice } from './types';

/** 获取招标详情(扩展) */
export function fetchTenderDetailExtended(id: string | number) {
  return request<MarketTenderDetail>({
    url: `/market/tender/detail/extended/${id}`,
    method: 'get'
  });
}

/** 获取招标附件列表 */
export function fetchTenderAttachments(tenderId: string | number) {
  return request<MarketTenderAttachment[]>({
    url: `/market/tender/attachments/${tenderId}`,
    method: 'get'
  });
}

/** 下载招标附件 */
export function fetchTenderAttachmentDownload(attachmentId: string | number) {
  return request<string>({
    url: `/market/tender/attachment/download/${attachmentId}`,
    method: 'get'
  });
}

/** 报名参与招标 */
export function fetchTenderEnroll(data: MarketTenderEnrollmentDTO) {
  return request<string | number>({
    url: '/market/tender/enroll',
    method: 'post',
    data
  });
}

/** 获取招标报名列表 */
export function fetchTenderEnrollmentList(tenderId: string | number, params?: { pageNo?: number; pageSize?: number }) {
  return request<{ list: MarketTenderEnrollment[]; total: number }>({
    url: `/market/tender/enrollment/list/${tenderId}`,
    method: 'get',
    params
  });
}

/** 获取我的报名列表 */
export function fetchTenderMyEnrollments(params?: { pageNo?: number; pageSize?: number }) {
  return request<{ list: MarketTenderEnrollment[]; total: number }>({
    url: '/market/tender/enrollment/my',
    method: 'get',
    params
  });
}

/** 取消报名 */
export function fetchTenderCancelEnrollment(tenderId: string | number) {
  return request<void>({
    url: `/market/tender/enrollment/cancel/${tenderId}`,
    method: 'post'
  });
}

/** 获取招标公告列表 */
export function fetchTenderNoticeList(tenderId: string | number) {
  return request<MarketTenderNotice[]>({
    url: `/market/tender/notice/list/${tenderId}`,
    method: 'get'
  });
}

/** 获取招标公告详情 */
export function fetchTenderNoticeDetail(noticeId: string | number) {
  return request<MarketTenderNotice>({
    url: `/market/tender/notice/detail/${noticeId}`,
    method: 'get'
  });
}
