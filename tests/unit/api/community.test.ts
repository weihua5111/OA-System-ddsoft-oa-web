/**
 * 社区模块 API 测试
 * @description 测试 community/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchQuestionList,
  fetchQuestionDetail,
  fetchQuestionPublish,
  fetchQuestionAnswer,
  fetchQuestionAcceptAnswer,
  fetchQuestionCategoryList,
  fetchQuestionLike,
  fetchQuestionFavorite,
  fetchVoteList,
  fetchVoteDetail,
  fetchVoteCreate,
  fetchVoteSubmit,
  fetchVoteDelete,
  fetchVotePublish,
  fetchVoteEnd,
  fetchVoteUpdate,
  fetchVoteEdit,
  fetchVoteUpdateState,
  fetchVoteStatistics,
  fetchVoteUserSummary,
  fetchVoteHomeTotalNum,
  fetchVoteMyParticipate,
  fetchVoteMyAlreadyParticipate,
  fetchVoteMyCreate,
  fetchVotePreview,
  fetchVoteHomeMyParticipate,
  fetchVoteHomeMyCreate,
  fetchVoteParticipants,
  fetchQuestionnaireList,
  fetchQuestionnaireDetail,
  fetchQuestionnaireCreate,
  fetchQuestionnaireSubmit,
  fetchQuestionnaireDelete,
  fetchQuestionnairePublish,
  fetchQuestionnaireClose,
  fetchQuestionnaireStatistics,
  fetchQuestionnaireExport,
  fetchArticleList,
  fetchArticleDetail,
  fetchArticleMyList,
  fetchArticlePublish,
  fetchArticleDelete,
  fetchArticleBatchDelete,
  fetchArticleLike,
  fetchArticleShare,
  fetchArticleAudit,
  fetchArticleCommentList,
  fetchArticleComment,
  fetchEbookList,
  fetchEbookDetail,
  fetchEbookChapterList,
  fetchEbookChapterContent,
  fetchEbookAddToShelf,
  fetchEbookRemoveFromShelf,
  fetchEbookMyShelf,
  fetchEbookUpdateReadProgress,
  fetchEbookFavorite,
  fetchEbookUnfavorite,
  fetchEbookMyFavorites,
  fetchCommunityUserInfo,
  fetchFollowUser,
  fetchUnfollowUser,
  fetchMyFollowList,
  fetchMyFansList,
  fetchWeiboList,
  fetchWeiboMyList,
  fetchWeiboDetail,
  fetchWeiboUserPage,
  fetchWeiboPublish,
  fetchWeiboDelete,
  fetchWeiboLike,
  fetchWeiboComment,
  fetchWeiboCommentList,
  fetchWorkList,
  fetchWorkMyList,
  fetchWorkDetail,
  fetchWorkSave,
  fetchWorkDelete,
  fetchWorkFavorite,
  fetchWorkChapterList,
  fetchWorkChapterDetail,
  fetchWorkChapterSave,
  fetchWorkChapterDelete,
  fetchQuestionnaireHomeStats,
  fetchQuestionnaireParticipatedList,
  fetchQuestionnaireMyInitiatedList,
  fetchQuestionnaireUpdate,
  fetchQuestionnaireRemove,
  fetchQuestionnairePreview,
  fetchQuestionnaireParticipants,
  fetchQuestionnaireUserAnswers,
  fetchQuestionnaireStats,
  fetchQuestionnaireImportQuestions,
  publishQuestionnaire,
  closeQuestionnaire,
  deleteQuestionnaire,
  fetchQuestionnaireBackLog,
  markAsRead,
} from '@/service/api/community';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('问答系统 API', () => {
  describe('fetchQuestionList', () => {
    it('应返回问题列表', async () => {
      const mockData = { list: [{ id: 1, title: '问题1' }], total: 1, pageNo: 1, pageSize: 20 };
      mock.onGet(`${BASE_URL}/community/question/list`).reply(200, mockData);
      const result = await fetchQuestionList();
      expect(result.data.list).toHaveLength(1);
    });

    it('应发送默认分页参数', async () => {
      mock.onGet(`${BASE_URL}/community/question/list`).reply(200, { list: [], total: 0 });
      await fetchQuestionList();
      expect(mock.history.get[0].params.pageNo).toBe(1);
    });
  });

  describe('fetchQuestionDetail', () => {
    it('应返回问题详情', async () => {
      const mockData = { id: 1, title: '问题详情', answers: [] };
      mock.onGet(`${BASE_URL}/community/question/detail/1`).reply(200, mockData);
      const result = await fetchQuestionDetail(1);
      expect(result.data.title).toBe('问题详情');
    });
  });

  describe('fetchQuestionPublish', () => {
    it('应成功发布问题', async () => {
      mock.onPost(`${BASE_URL}/community/question/publish`).reply(200, 'q-1');
      const result = await fetchQuestionPublish({ title: '新问题', content: '内容' });
      expect(result.data).toBe('q-1');
    });
  });

  describe('fetchQuestionAnswer', () => {
    it('应成功发布回答', async () => {
      mock.onPost(`${BASE_URL}/community/question/answer`).reply(200, 'a-1');
      const result = await fetchQuestionAnswer(1, { content: '回答内容' });
      expect(result.data).toBe('a-1');
    });
  });

  describe('fetchQuestionAcceptAnswer', () => {
    it('应成功采纳答案', async () => {
      mock.onPost(`${BASE_URL}/community/question/accept`).reply(200);
      await expect(fetchQuestionAcceptAnswer(1, 2)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionCategoryList', () => {
    it('应返回分类列表', async () => {
      const mockData = [{ id: '1', name: '技术' }];
      mock.onGet(`${BASE_URL}/community/question/category/list`).reply(200, mockData);
      const result = await fetchQuestionCategoryList();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchQuestionLike', () => {
    it('应成功点赞', async () => {
      mock.onPost(`${BASE_URL}/community/question/like/1`).reply(200);
      await expect(fetchQuestionLike(1)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionFavorite', () => {
    it('应成功收藏', async () => {
      mock.onPost(`${BASE_URL}/community/question/favorite/1`).reply(200);
      await expect(fetchQuestionFavorite(1)).resolves.toBeDefined();
    });
  });
});

describe('投票系统 API', () => {
  describe('fetchVoteList', () => {
    it('应返回投票列表', async () => {
      const mockData = { list: [{ id: 1, title: '投票1' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/vote/list`).reply(200, mockData);
      const result = await fetchVoteList();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchVoteDetail', () => {
    it('应返回投票详情', async () => {
      const mockData = { id: 1, title: '投票详情' };
      mock.onGet(`${BASE_URL}/community/vote/detail/1`).reply(200, mockData);
      const result = await fetchVoteDetail(1);
      expect(result.data.title).toBe('投票详情');
    });
  });

  describe('fetchVoteCreate', () => {
    it('应成功创建投票', async () => {
      mock.onPost(`${BASE_URL}/community/vote/create`).reply(200, 'v-1');
      const result = await fetchVoteCreate({ title: '新投票', items: [] });
      expect(result.data).toBe('v-1');
    });
  });

  describe('fetchVoteSubmit', () => {
    it('应成功提交投票', async () => {
      mock.onPost(`${BASE_URL}/community/vote/submit`).reply(200);
      await expect(fetchVoteSubmit({ voteId: 1, optionIds: [1, 2] })).resolves.toBeDefined();
    });
  });

  describe('fetchVoteDelete', () => {
    it('应成功删除投票', async () => {
      mock.onPost(`${BASE_URL}/community/vote/delete/1`).reply(200);
      await expect(fetchVoteDelete(1)).resolves.toBeDefined();
    });
  });

  describe('fetchVotePublish', () => {
    it('应成功发布投票', async () => {
      mock.onPost(`${BASE_URL}/community/vote/publish/1`).reply(200);
      await expect(fetchVotePublish(1)).resolves.toBeDefined();
    });
  });

  describe('fetchVoteEnd', () => {
    it('应成功结束投票', async () => {
      mock.onPost(`${BASE_URL}/community/vote/end/1`).reply(200);
      await expect(fetchVoteEnd(1)).resolves.toBeDefined();
    });
  });

  describe('fetchVoteUpdate', () => {
    it('应成功更新投票', async () => {
      mock.onPost(`${BASE_URL}/community/vote/update`).reply(200, 'v-1');
      const result = await fetchVoteUpdate({ id: 1, title: '更新投票' });
      expect(result.data).toBe('v-1');
    });
  });

  describe('fetchVoteEdit', () => {
    it('应返回投票编辑数据', async () => {
      const mockData = { vote: { id: 1 }, items: [] };
      mock.onGet(`${BASE_URL}/community/vote/edit/1`).reply(200, mockData);
      const result = await fetchVoteEdit(1);
      expect(result.data.vote.id).toBe(1);
    });
  });

  describe('fetchVoteUpdateState', () => {
    it('应成功更新投票状态', async () => {
      mock.onPost(`${BASE_URL}/community/vote/updateState`).reply(200);
      await expect(fetchVoteUpdateState({ id: 1, status: 2 })).resolves.toBeDefined();
    });
  });

  describe('fetchVoteStatistics', () => {
    it('应返回投票统计', async () => {
      const mockData = { totalVotes: 100, options: [] };
      mock.onGet(`${BASE_URL}/community/vote/statistics/1`).reply(200, mockData);
      const result = await fetchVoteStatistics(1);
      expect(result.data.totalVotes).toBe(100);
    });
  });

  describe('fetchVoteUserSummary', () => {
    it('应返回用户投票结果', async () => {
      const mockData = { voteId: 1, selectedOptions: [] };
      mock.onGet(`${BASE_URL}/community/vote/userVoteSummary/1`).reply(200, mockData);
      const result = await fetchVoteUserSummary(1);
      expect(result.data.voteId).toBe(1);
    });
  });

  describe('fetchVoteHomeTotalNum', () => {
    it('应返回首页统计数量', async () => {
      const mockData = { total: 50, participated: 10 };
      mock.onGet(`${BASE_URL}/community/vote/homeTotalNum`).reply(200, mockData);
      const result = await fetchVoteHomeTotalNum();
      expect(result.data.total).toBe(50);
    });
  });

  describe('fetchVoteMyParticipate', () => {
    it('应返回我参与的投票', async () => {
      const mockData = { list: [{ id: 1 }], total: 1 };
      mock.onGet(`${BASE_URL}/community/vote/myParticipate`).reply(200, mockData);
      const result = await fetchVoteMyParticipate();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchVoteMyAlreadyParticipate', () => {
    it('应返回已参与的投票', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/vote/myAlreadyParticipate`).reply(200, mockData);
      const result = await fetchVoteMyAlreadyParticipate();
      expect(result.data.list).toHaveLength(0);
    });
  });

  describe('fetchVoteMyCreate', () => {
    it('应返回我发起的投票', async () => {
      const mockData = { list: [{ id: 1 }], total: 1 };
      mock.onGet(`${BASE_URL}/community/vote/myCreate`).reply(200, mockData);
      const result = await fetchVoteMyCreate();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchVotePreview', () => {
    it('应返回投票预览', async () => {
      const mockData = { voteId: 1, canVote: true };
      mock.onGet(`${BASE_URL}/community/vote/preview/1`).reply(200, mockData);
      const result = await fetchVotePreview(1);
      expect(result.data.canVote).toBe(true);
    });
  });

  describe('fetchVoteHomeMyParticipate', () => {
    it('应返回首页我参与的投票', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/vote/homeMyParticipate`).reply(200, mockData);
      const result = await fetchVoteHomeMyParticipate();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchVoteHomeMyCreate', () => {
    it('应返回首页我发起的投票', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/vote/homeMyCreate`).reply(200, mockData);
      const result = await fetchVoteHomeMyCreate();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchVoteParticipants', () => {
    it('应返回参与者名单', async () => {
      const mockData = { list: [{ userId: 1, userName: '张三' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/vote/participants/1`).reply(200, mockData);
      const result = await fetchVoteParticipants(1);
      expect(result.data.list).toHaveLength(1);
    });
  });
});

describe('问卷系统 API', () => {
  describe('fetchQuestionnaireList', () => {
    it('应返回问卷列表', async () => {
      const mockData = { list: [{ id: 1, title: '问卷1' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/questionnaire/list`).reply(200, mockData);
      const result = await fetchQuestionnaireList();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchQuestionnaireDetail', () => {
    it('应返回问卷详情', async () => {
      const mockData = { id: 1, title: '问卷详情' };
      mock.onGet(`${BASE_URL}/community/questionnaire/detail/1`).reply(200, mockData);
      const result = await fetchQuestionnaireDetail(1);
      expect(result.data.title).toBe('问卷详情');
    });
  });

  describe('fetchQuestionnaireCreate', () => {
    it('应成功创建问卷', async () => {
      mock.onPost(`${BASE_URL}/community/questionnaire/create`).reply(200, 'qnn-1');
      const result = await fetchQuestionnaireCreate({ title: '新问卷' });
      expect(result.data).toBe('qnn-1');
    });
  });

  describe('fetchQuestionnaireSubmit', () => {
    it('应成功提交问卷', async () => {
      mock.onPost(`${BASE_URL}/community/questionnaire/submit`).reply(200);
      await expect(fetchQuestionnaireSubmit({ questionnaireId: 1, answers: [] })).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnaireDelete', () => {
    it('应成功删除问卷', async () => {
      mock.onPost(`${BASE_URL}/community/questionnaire/delete/1`).reply(200);
      await expect(fetchQuestionnaireDelete(1)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnairePublish', () => {
    it('应成功发布问卷', async () => {
      mock.onPost(`${BASE_URL}/community/questionnaire/publish/1`).reply(200);
      await expect(fetchQuestionnairePublish(1)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnaireClose', () => {
    it('应成功关闭问卷', async () => {
      mock.onPost(`${BASE_URL}/community/questionnaire/close/1`).reply(200);
      await expect(fetchQuestionnaireClose(1)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnaireStatistics', () => {
    it('应返回问卷统计', async () => {
      const mockData = [{ questionId: 1, optionStats: [] }];
      mock.onGet(`${BASE_URL}/community/questionnaire/statistics/1`).reply(200, mockData);
      const result = await fetchQuestionnaireStatistics(1);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchQuestionnaireExport', () => {
    it('应成功导出问卷结果', async () => {
      const blobData = new Blob(['数据'], { type: 'application/vnd.ms-excel' });
      mock.onGet(`${BASE_URL}/community/questionnaire/export/1`).reply(200, blobData);
      const result = await fetchQuestionnaireExport(1);
      expect(result).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnaireHomeStats', () => {
    it('应返回首页统计', async () => {
      const mockData = { total: 10, active: 5 };
      mock.onGet(`${BASE_URL}/community/questionnaire/home/stats`).reply(200, mockData);
      const result = await fetchQuestionnaireHomeStats();
      expect(result.data.total).toBe(10);
    });
  });

  describe('fetchQuestionnaireParticipatedList', () => {
    it('应返回参与的问卷列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/questionnaire/home/participated`).reply(200, mockData);
      const result = await fetchQuestionnaireParticipatedList();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchQuestionnaireMyInitiatedList', () => {
    it('应返回发起的问卷列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/questionnaire/home/initiated`).reply(200, mockData);
      const result = await fetchQuestionnaireMyInitiatedList();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchQuestionnaireUpdate', () => {
    it('应成功更新问卷', async () => {
      mock.onPut(`${BASE_URL}/community/questionnaire/update/1`).reply(200);
      await expect(fetchQuestionnaireUpdate({ id: 1, title: '更新' })).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnaireRemove', () => {
    it('应成功删除问卷', async () => {
      mock.onDelete(`${BASE_URL}/community/questionnaire/remove/1`).reply(200);
      await expect(fetchQuestionnaireRemove(1)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnairePreview', () => {
    it('应返回问卷预览', async () => {
      const mockData = { id: 1, title: '预览问卷' };
      mock.onGet(`${BASE_URL}/community/questionnaire/preview/1`).reply(200, mockData);
      const result = await fetchQuestionnairePreview(1);
      expect(result.data.title).toBe('预览问卷');
    });
  });

  describe('fetchQuestionnaireParticipants', () => {
    it('应返回参与者列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/questionnaire/participants/1`).reply(200, mockData);
      const result = await fetchQuestionnaireParticipants(1);
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchQuestionnaireUserAnswers', () => {
    it('应返回用户答案', async () => {
      const mockData = [{ questionId: 1, answer: '我的答案' }];
      mock.onGet(`${BASE_URL}/community/questionnaire/user-answers/1`).reply(200, mockData);
      const result = await fetchQuestionnaireUserAnswers(1);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchQuestionnaireStats', () => {
    it('应返回问卷统计结果', async () => {
      const mockData = { total: 100, participants: 50 };
      mock.onGet(`${BASE_URL}/community/questionnaire/question-stats/1`).reply(200, mockData);
      const result = await fetchQuestionnaireStats(1);
      expect(result.data.total).toBe(100);
    });
  });

  describe('fetchQuestionnaireImportQuestions', () => {
    it('应成功导入题目', async () => {
      const mockData = [{ id: 1, content: '题目1' }];
      mock.onGet(`${BASE_URL}/community/questionnaire/import`).reply(200, mockData);
      const result = await fetchQuestionnaireImportQuestions('template.xlsx');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('publishQuestionnaire (put)', () => {
    it('应成功发布问卷', async () => {
      mock.onPut(`${BASE_URL}/community/questionnaire/publish/1`).reply(200);
      await expect(publishQuestionnaire(1)).resolves.toBeDefined();
    });
  });

  describe('closeQuestionnaire (put)', () => {
    it('应成功关闭问卷', async () => {
      mock.onPut(`${BASE_URL}/community/questionnaire/close/1`).reply(200);
      await expect(closeQuestionnaire(1)).resolves.toBeDefined();
    });
  });

  describe('deleteQuestionnaire', () => {
    it('应成功删除问卷', async () => {
      mock.onDelete(`${BASE_URL}/community/questionnaire/remove/1`).reply(200);
      await expect(deleteQuestionnaire(1)).resolves.toBeDefined();
    });
  });

  describe('fetchQuestionnaireBackLog', () => {
    it('应返回待填提醒列表', async () => {
      const mockData = { list: [], total: 0, pageNo: 1, pageSize: 20 };
      mock.onGet(`${BASE_URL}/community/questionnaire/backlog`).reply(200, mockData);
      const result = await fetchQuestionnaireBackLog();
      expect(result.data).toBeDefined();
    });
  });

  describe('markAsRead', () => {
    it('应成功标记已读', async () => {
      mock.onPut(`${BASE_URL}/community/questionnaire/backlog/read/1`).reply(200);
      await expect(markAsRead(1)).resolves.toBeDefined();
    });
  });
});

describe('文章系统 API', () => {
  describe('fetchArticleList', () => {
    it('应返回文章列表', async () => {
      const mockData = { list: [{ id: 1, title: '文章1' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/article/list`).reply(200, mockData);
      const result = await fetchArticleList();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchArticleDetail', () => {
    it('应返回文章详情', async () => {
      const mockData = { id: 1, title: '文章详情', comments: [] };
      mock.onGet(`${BASE_URL}/community/article/detail/1`).reply(200, mockData);
      const result = await fetchArticleDetail(1);
      expect(result.data.title).toBe('文章详情');
    });
  });

  describe('fetchArticleMyList', () => {
    it('应返回我的文章列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/article/my`).reply(200, mockData);
      const result = await fetchArticleMyList();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchArticlePublish', () => {
    it('应成功发布文章', async () => {
      mock.onPost(`${BASE_URL}/community/article/publish`).reply(200, 'a-1');
      const result = await fetchArticlePublish({ title: '新文章' });
      expect(result.data).toBe('a-1');
    });
  });

  describe('fetchArticleDelete', () => {
    it('应成功删除文章', async () => {
      mock.onPost(`${BASE_URL}/community/article/delete/1`).reply(200);
      await expect(fetchArticleDelete(1)).resolves.toBeDefined();
    });
  });

  describe('fetchArticleBatchDelete', () => {
    it('应成功批量删除文章', async () => {
      mock.onPost(`${BASE_URL}/community/article/batch/delete`).reply(200, 3);
      const result = await fetchArticleBatchDelete([1, 2, 3]);
      expect(result.data).toBe(3);
    });
  });

  describe('fetchArticleLike', () => {
    it('应成功点赞', async () => {
      mock.onPost(`${BASE_URL}/community/article/like/1`).reply(200);
      await expect(fetchArticleLike(1)).resolves.toBeDefined();
    });
  });

  describe('fetchArticleShare', () => {
    it('应成功分享', async () => {
      mock.onPost(`${BASE_URL}/community/article/share/1`).reply(200);
      await expect(fetchArticleShare(1)).resolves.toBeDefined();
    });
  });

  describe('fetchArticleAudit', () => {
    it('应成功审核', async () => {
      mock.onPost(`${BASE_URL}/community/article/audit`).reply(200, 2);
      const result = await fetchArticleAudit([1, 2], 'pass');
      expect(result.data).toBe(2);
    });
  });

  describe('fetchArticleCommentList', () => {
    it('应返回评论列表', async () => {
      const mockData = { list: [{ id: 1, content: '评论1' }], total: 1, pageNo: 1, pageSize: 20 };
      mock.onGet(`${BASE_URL}/community/article/comment/list/1`).reply(200, mockData);
      const result = await fetchArticleCommentList(1);
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchArticleComment', () => {
    it('应成功发布评论', async () => {
      mock.onPost(`${BASE_URL}/community/article/comment/publish`).reply(200, 'c-1');
      const result = await fetchArticleComment({ articleId: 1, content: '评论内容' });
      expect(result.data).toBe('c-1');
    });
  });
});

describe('电子书系统 API', () => {
  describe('fetchEbookList', () => {
    it('应返回电子书列表', async () => {
      const mockData = { list: [{ id: 1, name: '书籍1' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/ebook/list`).reply(200, mockData);
      const result = await fetchEbookList();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchEbookDetail', () => {
    it('应返回电子书详情', async () => {
      const mockData = { id: 1, name: '书籍详情' };
      mock.onGet(`${BASE_URL}/community/ebook/detail/1`).reply(200, mockData);
      const result = await fetchEbookDetail(1);
      expect(result.data.name).toBe('书籍详情');
    });
  });

  describe('fetchEbookChapterList', () => {
    it('应返回章节列表', async () => {
      const mockData = [{ id: 1, title: '第一章' }];
      mock.onGet(`${BASE_URL}/community/ebook/chapter/list/1`).reply(200, mockData);
      const result = await fetchEbookChapterList(1);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchEbookChapterContent', () => {
    it('应返回章节内容', async () => {
      const mockData = { id: 1, title: '第一章', content: '章节内容' };
      mock.onGet(`${BASE_URL}/community/ebook/chapter/content/1`).reply(200, mockData);
      const result = await fetchEbookChapterContent(1);
      expect(result.data.content).toBe('章节内容');
    });
  });

  describe('fetchEbookAddToShelf', () => {
    it('应成功添加到书架', async () => {
      mock.onPost(`${BASE_URL}/community/ebook/shelf/add`).reply(200);
      await expect(fetchEbookAddToShelf(1)).resolves.toBeDefined();
    });
  });

  describe('fetchEbookRemoveFromShelf', () => {
    it('应成功从书架移除', async () => {
      mock.onPost(`${BASE_URL}/community/ebook/shelf/remove`).reply(200);
      await expect(fetchEbookRemoveFromShelf(1)).resolves.toBeDefined();
    });
  });

  describe('fetchEbookMyShelf', () => {
    it('应返回我的书架', async () => {
      const mockData = [{ id: 1, name: '书架书籍' }];
      mock.onGet(`${BASE_URL}/community/ebook/shelf/my`).reply(200, mockData);
      const result = await fetchEbookMyShelf();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchEbookUpdateReadProgress', () => {
    it('应成功更新阅读进度', async () => {
      mock.onPost(`${BASE_URL}/community/ebook/shelf/progress`).reply(200);
      await expect(fetchEbookUpdateReadProgress(1, 50)).resolves.toBeDefined();
    });
  });

  describe('fetchEbookFavorite', () => {
    it('应成功收藏', async () => {
      mock.onPost(`${BASE_URL}/community/ebook/favorite/1`).reply(200);
      await expect(fetchEbookFavorite(1)).resolves.toBeDefined();
    });
  });

  describe('fetchEbookUnfavorite', () => {
    it('应成功取消收藏', async () => {
      mock.onPost(`${BASE_URL}/community/ebook/unfavorite/1`).reply(200);
      await expect(fetchEbookUnfavorite(1)).resolves.toBeDefined();
    });
  });

  describe('fetchEbookMyFavorites', () => {
    it('应返回我的收藏', async () => {
      const mockData = [{ id: 1, name: '收藏书籍' }];
      mock.onGet(`${BASE_URL}/community/ebook/favorites/my`).reply(200, mockData);
      const result = await fetchEbookMyFavorites();
      expect(result.data).toHaveLength(1);
    });
  });
});

describe('用户信息 API', () => {
  describe('fetchCommunityUserInfo', () => {
    it('应返回社区用户信息', async () => {
      const mockData = { userId: 'u-1', userName: '张三', followers: 100 };
      mock.onGet(`${BASE_URL}/community/user/info/u-1`).reply(200, mockData);
      const result = await fetchCommunityUserInfo('u-1');
      expect(result.data.followers).toBe(100);
    });
  });

  describe('fetchFollowUser', () => {
    it('应成功关注用户', async () => {
      mock.onPost(`${BASE_URL}/community/user/follow`).reply(200);
      await expect(fetchFollowUser('u-1')).resolves.toBeDefined();
    });
  });

  describe('fetchUnfollowUser', () => {
    it('应成功取消关注', async () => {
      mock.onPost(`${BASE_URL}/community/user/unfollow`).reply(200);
      await expect(fetchUnfollowUser('u-1')).resolves.toBeDefined();
    });
  });

  describe('fetchMyFollowList', () => {
    it('应返回关注列表', async () => {
      const mockData = [{ userId: 'u-1' }];
      mock.onGet(`${BASE_URL}/community/user/follow/list`).reply(200, mockData);
      const result = await fetchMyFollowList();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchMyFansList', () => {
    it('应返回粉丝列表', async () => {
      const mockData = [{ userId: 'u-2' }];
      mock.onGet(`${BASE_URL}/community/user/fans/list`).reply(200, mockData);
      const result = await fetchMyFansList();
      expect(result.data).toHaveLength(1);
    });
  });
});

describe('微博 API', () => {
  describe('fetchWeiboList', () => {
    it('应返回微博列表', async () => {
      const mockData = { list: [{ id: 1, content: '微博内容' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/weibo/list`).reply(200, mockData);
      const result = await fetchWeiboList();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchWeiboMyList', () => {
    it('应返回我的微博列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/weibo/my`).reply(200, mockData);
      const result = await fetchWeiboMyList();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchWeiboDetail', () => {
    it('应返回微博详情', async () => {
      const mockData = { id: 1, content: '微博详情' };
      mock.onGet(`${BASE_URL}/community/weibo/detail/1`).reply(200, mockData);
      const result = await fetchWeiboDetail(1);
      expect(result.data.content).toBe('微博详情');
    });
  });

  describe('fetchWeiboUserPage', () => {
    it('应返回用户微博主页', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/weibo/user/u-1`).reply(200, mockData);
      const result = await fetchWeiboUserPage('u-1');
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchWeiboPublish', () => {
    it('应成功发布微博', async () => {
      mock.onPost(`${BASE_URL}/community/weibo/publish`).reply(200, 'wb-1');
      const result = await fetchWeiboPublish({ content: '新微博' });
      expect(result.data).toBe('wb-1');
    });
  });

  describe('fetchWeiboDelete', () => {
    it('应成功删除微博', async () => {
      mock.onPost(`${BASE_URL}/community/weibo/delete/1`).reply(200);
      await expect(fetchWeiboDelete(1)).resolves.toBeDefined();
    });
  });

  describe('fetchWeiboLike', () => {
    it('应成功点赞', async () => {
      const mockData = { liked: true, likeCount: 10 };
      mock.onPost(`${BASE_URL}/community/weibo/like/1`).reply(200, mockData);
      const result = await fetchWeiboLike(1);
      expect(result.data.liked).toBe(true);
    });
  });

  describe('fetchWeiboComment', () => {
    it('应成功评论', async () => {
      mock.onPost(`${BASE_URL}/community/weibo/comment`).reply(200, 'c-1');
      const result = await fetchWeiboComment(1, '评论内容');
      expect(result.data).toBe('c-1');
    });
  });

  describe('fetchWeiboCommentList', () => {
    it('应返回评论列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/weibo/comment/list/1`).reply(200, mockData);
      const result = await fetchWeiboCommentList(1);
      expect(result.data).toBeDefined();
    });
  });
});

describe('作品集 API', () => {
  describe('fetchWorkList', () => {
    it('应返回作品列表', async () => {
      const mockData = { list: [{ id: 1, title: '作品1' }], total: 1 };
      mock.onGet(`${BASE_URL}/community/work/list`).reply(200, mockData);
      const result = await fetchWorkList();
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchWorkMyList', () => {
    it('应返回我的作品列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/work/my`).reply(200, mockData);
      const result = await fetchWorkMyList();
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchWorkDetail', () => {
    it('应返回作品详情', async () => {
      const mockData = { id: 1, title: '作品详情' };
      mock.onGet(`${BASE_URL}/community/work/detail/1`).reply(200, mockData);
      const result = await fetchWorkDetail(1);
      expect(result.data.title).toBe('作品详情');
    });
  });

  describe('fetchWorkSave', () => {
    it('应成功保存作品', async () => {
      mock.onPost(`${BASE_URL}/community/work/save`).reply(200, 'w-1');
      const result = await fetchWorkSave({ title: '新作品' });
      expect(result.data).toBe('w-1');
    });
  });

  describe('fetchWorkDelete', () => {
    it('应成功删除作品', async () => {
      mock.onPost(`${BASE_URL}/community/work/delete/1`).reply(200);
      await expect(fetchWorkDelete(1)).resolves.toBeDefined();
    });
  });

  describe('fetchWorkFavorite', () => {
    it('应成功收藏作品', async () => {
      const mockData = { favorited: true };
      mock.onPost(`${BASE_URL}/community/work/favorite/1`).reply(200, mockData);
      const result = await fetchWorkFavorite(1);
      expect(result.data.favorited).toBe(true);
    });
  });

  describe('fetchWorkChapterList', () => {
    it('应返回章节列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/community/work/chapter/list/1`).reply(200, mockData);
      const result = await fetchWorkChapterList(1);
      expect(result.data).toBeDefined();
    });
  });

  describe('fetchWorkChapterDetail', () => {
    it('应返回章节详情', async () => {
      const mockData = { id: 1, title: '章节详情' };
      mock.onGet(`${BASE_URL}/community/work/chapter/detail/1`).reply(200, mockData);
      const result = await fetchWorkChapterDetail(1);
      expect(result.data.title).toBe('章节详情');
    });
  });

  describe('fetchWorkChapterSave', () => {
    it('应成功保存章节', async () => {
      mock.onPost(`${BASE_URL}/community/work/chapter/save`).reply(200, 'ch-1');
      const result = await fetchWorkChapterSave({ workId: 1, title: '新章节' });
      expect(result.data).toBe('ch-1');
    });
  });

  describe('fetchWorkChapterDelete', () => {
    it('应成功删除章节', async () => {
      mock.onPost(`${BASE_URL}/community/work/chapter/delete/1`).reply(200);
      await expect(fetchWorkChapterDelete(1)).resolves.toBeDefined();
    });
  });
});
