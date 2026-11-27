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
import { demoMode, demoSupported, setDemoMode } from './mode';
import type { MyStats, SquareStats } from './store';

export type { MyStats, SquareStats };

type DemoStore = typeof import('./store');

/** 已加载的演示 store 缓存：开关复位要同步生效，避免切换后首轮请求读到旧状态 */
let demoStore: DemoStore | null = null;

async function loadDemoStore(): Promise<DemoStore> {
  demoStore ??= await import('./store');
  return demoStore;
}

/** 顶栏开关统一入口：切回演示时重置种子，避免上一轮演示改动延续。生产态 demoSupported=false，直接忽略。 */
export function setDemo(on: boolean): Promise<void> {
  const next = demoSupported && on;
  setDemoMode(next);
  if (!next) return Promise.resolve();
  // 已加载过则同步复位：开关后的首轮请求立即读到的就是新种子
  if (demoStore) {
    demoStore.resetDemoData();
    return Promise.resolve();
  }
  // 首次加载种子是尽力而为：chunk 拉取失败不影响当前演示会话，故显式吞掉拒绝
  return loadDemoStore()
    .then(store => store.resetDemoData())
    .catch(() => {});
}

/**
 * 演示分支统一入口：store 走动态 import，种子数据（data.ts，约 60KB）
 * 单独成 chunk。演示关闭时 demoMode 恒为 false，该 chunk 不会被请求，
 * 首屏包不背静态演示数据；仅 demoSupported 开启（DEV 或 VITE_ANSWER_DEMO=Y）时按需加载。
 */
async function execDemo<T>(fn: (store: DemoStore) => T): Promise<AnswerApiResult<T>> {
  try {
    const store = await loadDemoStore();
    return { data: fn(store), error: null };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e : new Error(String(e)) };
  }
}

/* 问题 */

export function fetchQuestionList(params: QuestionListQuery): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return demoMode.value ? execDemo(s => s.listQuestions(params)) : real.fetchQuestionList(params);
}

/**
 * 广场概览数字。真实态只用列表接口能给出的 total，拿不到的维度返回 null，
 * 由页面跳过渲染——宁缺毋滥，不把 0 伪装成真实统计。
 */
export async function fetchSquareStats(): Promise<AnswerApiResult<SquareStats>> {
  if (demoMode.value) return execDemo(s => s.squareStats());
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
  if (demoMode.value) return execDemo(s => s.myStats());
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
  return demoMode.value ? execDemo(s => s.getQuestionDetail(id)) : real.fetchQuestionDetail(id);
}

export function fetchSimilarQuestions(title: string): Promise<AnswerApiResult<QuestionBriefVO[]>> {
  return demoMode.value ? execDemo(s => s.similarQuestions(title)) : real.fetchSimilarQuestions(title);
}

export function fetchPublishQuestion(data: QuestionPublishCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? execDemo(s => s.publishQuestion(data)) : real.fetchPublishQuestion(data);
}

export function fetchUpdateQuestion(id: string, data: QuestionUpdateCmd): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.updateQuestion(id, data)) : real.fetchUpdateQuestion(id, data);
}

export function fetchDeleteQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.deleteQuestion(id)) : real.fetchDeleteQuestion(id);
}

export function fetchLikeQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.likeQuestion(id)) : real.fetchLikeQuestion(id);
}

export function fetchUnlikeQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.unlikeQuestion(id)) : real.fetchUnlikeQuestion(id);
}

export function fetchCollectQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.collectQuestion(id)) : real.fetchCollectQuestion(id);
}

export function fetchUncollectQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.uncollectQuestion(id)) : real.fetchUncollectQuestion(id);
}

export function fetchCloseQuestion(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.closeQuestion(id)) : real.fetchCloseQuestion(id);
}

export function fetchMyQuestions(
  type: 'question' | 'collect',
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return demoMode.value
    ? execDemo(s => s.myQuestions(type, pageNum, pageSize))
    : real.fetchMyQuestions(type, pageNum, pageSize);
}

export function fetchMyAnswers(pageNum = 1, pageSize = 10): Promise<AnswerApiResult<PageResult<AnswerVO>>> {
  return demoMode.value ? execDemo(s => s.myAnswers(pageNum, pageSize)) : real.fetchMyAnswers(pageNum, pageSize);
}

/* 回答 */

export function fetchAnswerList(
  qid: string,
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<AnswerVO>>> {
  return demoMode.value
    ? execDemo(s => s.answerList(qid, pageNum, pageSize))
    : real.fetchAnswerList(qid, pageNum, pageSize);
}

export function fetchPublishAnswer(data: AnswerPublishCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? execDemo(s => s.publishAnswer(data)) : real.fetchPublishAnswer(data);
}

export function fetchUpdateAnswer(id: string, data: AnswerPublishCmd): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.updateAnswer(id, data)) : real.fetchUpdateAnswer(id, data);
}

export function fetchDeleteAnswer(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.deleteAnswer(id)) : real.fetchDeleteAnswer(id);
}

export function fetchLikeAnswer(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.likeAnswer(id)) : real.fetchLikeAnswer(id);
}

export function fetchUnlikeAnswer(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.unlikeAnswer(id)) : real.fetchUnlikeAnswer(id);
}

export function fetchAcceptAnswer(qid: string, aid: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.acceptAnswer(qid, aid)) : real.fetchAcceptAnswer(qid, aid);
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
    ? execDemo(s => s.commentList(targetType, targetId, pageNum, pageSize))
    : real.fetchCommentList(targetType, targetId, pageNum, pageSize);
}

export function fetchPublishComment(data: CommentPublishCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? execDemo(s => s.publishComment(data)) : real.fetchPublishComment(data);
}

export function fetchDeleteComment(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.deleteComment(id)) : real.fetchDeleteComment(id);
}

/* 邀请 / 悬赏 */

export function fetchInvite(qid: string, userIds: string[]): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.invite(qid, userIds)) : real.fetchInvite(qid, userIds);
}

export function fetchMyInvites(pageNum = 1, pageSize = 10): Promise<AnswerApiResult<PageResult<InviteVO>>> {
  return demoMode.value ? execDemo(s => s.myInvites(pageNum, pageSize)) : real.fetchMyInvites(pageNum, pageSize);
}

export function fetchSetBounty(qid: string, points: number, deadline: string): Promise<AnswerApiResult<null>> {
  return demoMode.value
    ? execDemo(s => s.setBounty(qid, points, deadline))
    : real.fetchSetBounty(qid, points, deadline);
}

/* 元数据 */

export function fetchCategoryList(): Promise<AnswerApiResult<CategoryVO[]>> {
  return demoMode.value ? execDemo(s => s.categoryList(true)) : real.fetchCategoryList();
}

export function fetchHotTags(): Promise<AnswerApiResult<TagVO[]>> {
  return demoMode.value ? execDemo(s => s.hotTags()) : real.fetchHotTags();
}

/* 管理端 */

export function fetchAdminCategoryList(): Promise<AnswerApiResult<CategoryVO[]>> {
  return demoMode.value ? execDemo(s => s.categoryList(false)) : real.fetchAdminCategoryList();
}

export function fetchAdminCategorySave(data: CategoryCmd): Promise<AnswerApiResult<string>> {
  return demoMode.value ? execDemo(s => s.saveCategory(data)) : real.fetchAdminCategorySave(data);
}

export function fetchAdminCategoryUpdate(id: string, data: CategoryCmd): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.updateCategory(id, data)) : real.fetchAdminCategoryUpdate(id, data);
}

export function fetchAdminCategoryDelete(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.deleteCategory(id)) : real.fetchAdminCategoryDelete(id);
}

export function fetchAdminTagPage(params: {
  keyword?: string;
  pageNum: number;
  pageSize: number;
}): Promise<AnswerApiResult<PageResult<TagVO>>> {
  return demoMode.value
    ? execDemo(s => s.tagPage(params.keyword, params.pageNum, params.pageSize))
    : real.fetchAdminTagPage(params);
}

export function fetchAdminTagDelete(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.deleteTag(id)) : real.fetchAdminTagDelete(id);
}

export function fetchAdminQuestionPage(params: QuestionListQuery): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return demoMode.value ? execDemo(s => s.adminQuestionPage(params)) : real.fetchAdminQuestionPage(params);
}

export function fetchAdminQuestionTop(id: string, isTop: boolean): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.adminTop(id, isTop)) : real.fetchAdminQuestionTop(id, isTop);
}

export function fetchAdminQuestionClose(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.adminClose(id)) : real.fetchAdminQuestionClose(id);
}

export function fetchAdminQuestionDelete(id: string): Promise<AnswerApiResult<null>> {
  return demoMode.value ? execDemo(s => s.adminDelete(id)) : real.fetchAdminQuestionDelete(id);
}

/* 积分 */

export function fetchPointsAccount(): Promise<AnswerApiResult<PointsAccountVO>> {
  return demoMode.value ? execDemo(s => s.pointsAccount()) : real.fetchPointsAccount();
}

export function fetchPointsRecords(pageNum = 1, pageSize = 20): Promise<AnswerApiResult<PointsRecordPage>> {
  return demoMode.value
    ? execDemo(s => s.pointsRecords(pageNum, pageSize))
    : real.fetchPointsRecords(pageNum, pageSize);
}
