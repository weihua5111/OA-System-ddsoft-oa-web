// 20261127-chenweihua：问答数据源桥接（仿 partner demo/source）。
// 依赖：demo/mode、demo/store、service/api/answer、types/api/answer。被依赖：answer 各页与组件。
// 约束：演示开=静态种子 + 本地乐观写；演示关=原样透传后台 {data,error}，不静默回退假数据。
import * as real from '@/service/api/answer';
import type { AnswerApiResult } from '@/service/api/answer';
import type {
  AnswerPublishCmd,
  AnswerVO,
  CategoryCmd,
  CategoryVO,
  CommentPublishCmd,
  CommentTargetType,
  CommentVO,
  InviteVO,
  PageResult,
  PointsAccountVO,
  PointsRecordPage,
  QuestionBriefVO,
  QuestionDetailVO,
  QuestionListQuery,
  QuestionPublishCmd,
  QuestionUpdateCmd,
  QuestionVO,
  TagVO
} from '@/types/api/answer';
import { demoMode, setDemoMode } from './mode';
import * as store from './store';
import type { MyStats, SquareStats } from './store';

export type { MyStats, SquareStats };

/** 顶栏开关统一入口：切回演示时重置种子，避免上一轮演示改动延续 */
export function setDemo(on: boolean): void {
  if (on) store.resetDemoData();
  setDemoMode(on);
}

async function exec<T>(fn: () => T): Promise<AnswerApiResult<T>> {
  try {
    return { data: fn(), error: null };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e : new Error(String(e)) };
  }
}

/* 问题 */

export function fetchQuestionList(params: QuestionListQuery): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return demoMode.value ? exec(() => store.listQuestions(params)) : real.fetchQuestionList(params);
}

/**
 * 广场概览数字。真实态只用列表接口能给出的 total，拿不到的维度返回 null，
 * 由页面跳过渲染——宁缺毋滥，不把 0 伪装成真实统计。
 */
export async function fetchSquareStats(): Promise<AnswerApiResult<SquareStats>> {
  if (demoMode.value) return exec(() => store.squareStats());
  const base = { pageNum: 1, pageSize: 1 };
  const [all, resolved, unanswered, bounty] = await Promise.all([
    real.fetchQuestionList({ ...base, tab: 'latest' }),
    real.fetchQuestionList({ ...base, status: 'resolved' }),
    real.fetchQuestionList({ ...base, tab: 'unanswered' }),
    real.fetchQuestionList({ ...base, tab: 'bounty' })
  ]);
  if (all.error) return { data: null, error: all.error };
  return {
    data: {
      questionTotal: all.data?.total ?? 0,
      answerTotal: null,
      resolvedTotal: resolved.error ? null : (resolved.data?.total ?? 0),
      unansweredTotal: unanswered.error ? null : (unanswered.data?.total ?? 0),
      bountyActive: bounty.error ? null : (bounty.data?.total ?? 0),
      bountyPoints: null,
      tagTotal: null,
      contributors: null
    },
    error: null
  };
}

/** 「我的」概览：真实态待处理邀请数不可得（接口只给全量），返回 null 由页面隐藏 */
export async function fetchMyStats(): Promise<AnswerApiResult<MyStats>> {
  if (demoMode.value) return exec(() => store.myStats());
  const [q, a, c] = await Promise.all([
    real.fetchMyQuestions('question', 1, 1),
    real.fetchMyAnswers(1, 1),
    real.fetchMyQuestions('collect', 1, 1)
  ]);
  if (q.error) return { data: null, error: q.error };
  if (c.error) return { data: null, error: c.error };
  return {
    data: {
      question: q.data?.total ?? 0,
      answer: a.error ? null : (a.data?.total ?? 0),
      collect: c.data?.total ?? 0,
      pendingInvite: null
    },
    error: null
  };
}

export function fetchQuestionDetail(id: string): Promise<AnswerApiResult<QuestionDetailVO>> {
  return demoMode.value ? exec(() => store.getQuestionDetail(id)) : real.fetchQuestionDetail(id);
}

export function fetchSimilarQuestions(title: string): Promise<AnswerApiResult<QuestionBriefVO[]>> {
  return demoMode.value ? exec(() => store.similarQuestions(title)) : real.fetchSimilarQuestions(title);
}

export function fetchPublishQuestion(data: QuestionPublishCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? exec(() => store.publishQuestion(data)) : real.fetchPublishQuestion(data);
}

export function fetchUpdateQuestion(id: string, data: QuestionUpdateCmd): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.updateQuestion(id, data)) : real.fetchUpdateQuestion(id, data);
}

export function fetchDeleteQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.deleteQuestion(id)) : real.fetchDeleteQuestion(id);
}

export function fetchLikeQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.likeQuestion(id)) : real.fetchLikeQuestion(id);
}

export function fetchUnlikeQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.unlikeQuestion(id)) : real.fetchUnlikeQuestion(id);
}

export function fetchCollectQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.collectQuestion(id)) : real.fetchCollectQuestion(id);
}

export function fetchUncollectQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.uncollectQuestion(id)) : real.fetchUncollectQuestion(id);
}

export function fetchCloseQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.closeQuestion(id)) : real.fetchCloseQuestion(id);
}

export function fetchMyQuestions(
  type: 'question' | 'collect',
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return demoMode.value
    ? exec(() => store.myQuestions(type, pageNum, pageSize))
    : real.fetchMyQuestions(type, pageNum, pageSize);
}

export function fetchMyAnswers(pageNum = 1, pageSize = 10): Promise<AnswerApiResult<PageResult<AnswerVO>>> {
  return demoMode.value ? exec(() => store.myAnswers(pageNum, pageSize)) : real.fetchMyAnswers(pageNum, pageSize);
}

/* 回答 */

export function fetchAnswerList(
  qid: string,
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<AnswerVO>>> {
  return demoMode.value
    ? exec(() => store.answerList(qid, pageNum, pageSize))
    : real.fetchAnswerList(qid, pageNum, pageSize);
}

export function fetchPublishAnswer(data: AnswerPublishCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? exec(() => store.publishAnswer(data)) : real.fetchPublishAnswer(data);
}

export function fetchUpdateAnswer(id: string, data: AnswerPublishCmd): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.updateAnswer(id, data)) : real.fetchUpdateAnswer(id, data);
}

export function fetchDeleteAnswer(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.deleteAnswer(id)) : real.fetchDeleteAnswer(id);
}

export function fetchLikeAnswer(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.likeAnswer(id)) : real.fetchLikeAnswer(id);
}

export function fetchUnlikeAnswer(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.unlikeAnswer(id)) : real.fetchUnlikeAnswer(id);
}

export function fetchAcceptAnswer(qid: string, aid: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.acceptAnswer(qid, aid)) : real.fetchAcceptAnswer(qid, aid);
}

/* 评论 */

// eslint-disable-next-line max-params -- 与真实 request 层签名保持一致，四参不可收拢
export function fetchCommentList(
  targetType: CommentTargetType,
  targetId: string,
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<CommentVO>>> {
  return demoMode.value
    ? exec(() => store.commentList(targetType, targetId, pageNum, pageSize))
    : real.fetchCommentList(targetType, targetId, pageNum, pageSize);
}

export function fetchPublishComment(data: CommentPublishCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? exec(() => store.publishComment(data)) : real.fetchPublishComment(data);
}

export function fetchDeleteComment(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.deleteComment(id)) : real.fetchDeleteComment(id);
}

/* 邀请 / 悬赏 */

export function fetchInvite(qid: string, userIds: string[]): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.invite(qid, userIds)) : real.fetchInvite(qid, userIds);
}

export function fetchMyInvites(pageNum = 1, pageSize = 10): Promise<AnswerApiResult<PageResult<InviteVO>>> {
  return demoMode.value ? exec(() => store.myInvites(pageNum, pageSize)) : real.fetchMyInvites(pageNum, pageSize);
}

export function fetchSetBounty(qid: string, points: number, deadline: string): Promise<AnswerApiResult<null>> {
  return demoMode.value
    ? exec(() => store.setBounty(qid, points, deadline))
    : real.fetchSetBounty(qid, points, deadline);
}

/* 元数据 */

export function fetchCategoryList(): Promise<AnswerApiResult<CategoryVO[]>> {
  return demoMode.value ? exec(() => store.categoryList(true)) : real.fetchCategoryList();
}

export function fetchHotTags(): Promise<AnswerApiResult<TagVO[]>> {
  return demoMode.value ? exec(() => store.hotTags()) : real.fetchHotTags();
}

/* 管理端 */

export function fetchAdminCategoryList(): Promise<AnswerApiResult<CategoryVO[]>> {
  return demoMode.value ? exec(() => store.categoryList(false)) : real.fetchAdminCategoryList();
}

export function fetchAdminCategorySave(data: CategoryCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? exec(() => store.saveCategory(data)) : real.fetchAdminCategorySave(data);
}

export function fetchAdminCategoryUpdate(id: string, data: CategoryCmd): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.updateCategory(id, data)) : real.fetchAdminCategoryUpdate(id, data);
}

export function fetchAdminCategoryDelete(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.deleteCategory(id)) : real.fetchAdminCategoryDelete(id);
}

export function fetchAdminTagPage(params: {
  keyword?: string;
  pageNum: number;
  pageSize: number;
}): Promise<AnswerApiResult<PageResult<TagVO>>> {
  return demoMode.value
    ? exec(() => store.tagPage(params.keyword, params.pageNum, params.pageSize))
    : real.fetchAdminTagPage(params);
}

export function fetchAdminTagDelete(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.deleteTag(id)) : real.fetchAdminTagDelete(id);
}

export function fetchAdminQuestionPage(params: QuestionListQuery): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return demoMode.value ? exec(() => store.adminQuestionPage(params)) : real.fetchAdminQuestionPage(params);
}

export function fetchAdminQuestionTop(id: string, isTop: boolean): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.adminTop(id, isTop)) : real.fetchAdminQuestionTop(id, isTop);
}

export function fetchAdminQuestionClose(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.adminClose(id)) : real.fetchAdminQuestionClose(id);
}

export function fetchAdminQuestionDelete(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? exec(() => store.adminDelete(id)) : real.fetchAdminQuestionDelete(id);
}

/* 积分 */

export function fetchPointsAccount(): Promise<AnswerApiResult<PointsAccountVO>> {
  return demoMode.value ? exec(() => store.pointsAccount()) : real.fetchPointsAccount();
}

export function fetchPointsRecords(pageNum = 1, pageSize = 20): Promise<AnswerApiResult<PointsRecordPage>> {
  return demoMode.value
    ? exec(() => store.pointsRecords(pageNum, pageSize))
    : real.fetchPointsRecords(pageNum, pageSize);
}
