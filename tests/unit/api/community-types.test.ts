/**
 * 社区模块类型测试
 * @description 测试 community/types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  CommunityQuestion,
  CommunityQuestionQuery,
  CommunityQuestionListResp,
  CommunityQuestionCreateDTO,
  CommunityAnswer,
  CommunityAnswerCreateDTO,
  CommunityVoteItem,
  CommunityVote,
  CommunityVoteQuery,
  CommunityVoteListResp,
  CommunityVoteCreateDTO,
  CommunityVoteItemDTO,
  CommunityVoteSubmitDTO,
  CommunityVoteStatisticsItem,
  CommunityVoteStatistics,
  CommunityVoteHomeTotalNum,
  CommunityVoteParticipant,
  CommunityVoteParticipantsResp,
  CommunityVoteUpdateStateDTO,
  CommunityVoteEditData,
  CommunityQuestionnaireQuestion,
  CommunityQuestionnaireOption,
  CommunityQuestionnaire,
  CommunityQuestionnaireQuery,
  CommunityQuestionnaireListResp,
  CommunityQuestionnaireCreateDTO,
  CommunityQuestionnaireQuestionDTO,
  CommunityQuestionnaireSubmitDTO,
  CommunityQuestionnaireAnswerDTO,
  CommunityArticle,
  CommunityArticleQuery,
  CommunityArticleListResp,
  CommunityArticleCreateDTO,
  CommunityComment,
  CommunityCommentCreateDTO,
  CommunityEbook,
  CommunityEbookChapter,
  CommunityBookshelfItem,
  CommunityEbookQuery,
  CommunityEbookListResp,
  CommunityUserInfo,
  CommunityFollow,
  CommunityWeibo,
  CommunityWeiboQuery,
  CommunityWeiboListResp,
  CommunityWeiboPublishDTO,
  CommunityWeiboLikeResp,
  CommunityWeiboComment,
  CommunityWeiboCommentListResp,
  CommunityCollectedWork,
  CommunityCollectedWorkQuery,
  CommunityCollectedWorkListResp,
  CommunityCollectedWorkCreateDTO,
  CommunityCollectedWorkFavoriteResp,
  CommunityCollectedWorkChapter,
  CommunityCollectedWorkChapterListResp,
  CommunityCollectedWorkChapterCreateDTO,
  CommunityQuestionnaireHomeStats,
  CommunityQuestionnaireParticipant,
  CommunityQuestionnaireAnswerDetail,
  CommunityQuestionnaireParticipantQuery,
  CommunityQuestionnaireParticipantListResp,
  CommunityQuestionnaireQuestionStat,
  CommunityQuestionnaireOptionStat,
  CommunityQuestionnaireStatisticsResp,
  CommunityQuestionnaireUpdateDTO,
  CommunityQuestionnairePreviewData,
  CommunityQuestionnaireQuestionPreview,
} from '@/service/api/community/types';

describe('CommunityQuestion 类型定义', () => {
  it('应该包含必要属性', () => {
    const q: CommunityQuestion = {
      id: 'q-1',
      title: '测试问题',
      comment: '问题内容',
      userId: 'user-1',
    };
    expect(q.id).toBe('q-1');
    expect(q.title).toBe('测试问题');
    expect(q.userId).toBe('user-1');
  });

  it('应该支持可选属性', () => {
    const q: CommunityQuestion = {
      id: 1,
      title: '完整问题',
      comment: '内容',
      userId: 'user-1',
      userName: '张三',
      tag: 'javascript',
      columnId: 'col-1',
      columnName: '前端开发',
      answerCount: 5,
      readCount: 100,
      likeCount: 10,
      topFlag: '1',
      eliteFlag: '1',
      rewardPoints: 50,
      accepted: true,
      acceptedAnswerId: 'ans-1',
      createTime: '2024-01-01 10:00:00',
    };
    expect(q.tag).toBe('javascript');
    expect(q.answerCount).toBe(5);
    expect(q.accepted).toBe(true);
  });
});

describe('CommunityQuestionQuery 类型定义', () => {
  it('应该支持分页参数', () => {
    const query: CommunityQuestionQuery = {
      keyword: '测试',
      columnId: 'col-1',
      classId: 'class-1',
      tag: 'vue',
      topFlag: '1',
      eliteFlag: '1',
      pageNo: 1,
      pageSize: 20,
    };
    expect(query.keyword).toBe('测试');
    expect(query.pageNo).toBe(1);
  });

  it('应该支持空查询', () => {
    const query: CommunityQuestionQuery = {};
    expect(query.keyword).toBeUndefined();
  });
});

describe('CommunityQuestionListResp 类型定义', () => {
  it('应该包含分页信息', () => {
    const resp: CommunityQuestionListResp = {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
    };
    expect(resp.total).toBe(0);
    expect(resp.pageSize).toBe(10);
  });
});

describe('CommunityQuestionCreateDTO 类型定义', () => {
  it('应该包含创建必填字段', () => {
    const dto: CommunityQuestionCreateDTO = {
      title: '新问题',
      content: '问题内容',
    };
    expect(dto.title).toBe('新问题');
    expect(dto.content).toBe('问题内容');
  });

  it('应该支持可选字段', () => {
    const dto: CommunityQuestionCreateDTO = {
      title: '新问题',
      content: '内容',
      tag: 'react',
      columnId: 'col-1',
      classId: 'class-1',
      accessFlag: 'public',
    };
    expect(dto.tag).toBe('react');
  });
});

describe('CommunityAnswer 类型定义', () => {
  it('应该包含回答必要属性', () => {
    const a: CommunityAnswer = {
      id: 'a-1',
      questionId: 'q-1',
      comment: '这是回答内容',
      userId: 'user-1',
    };
    expect(a.id).toBe('a-1');
    expect(a.comment).toBe('这是回答内容');
  });

  it('应该支持回复属性', () => {
    const a: CommunityAnswer = {
      id: 'a-2',
      questionId: 'q-1',
      parentId: 'a-1',
      comment: '这是回复',
      userId: 'user-2',
      userName: '李四',
      likeCount: 3,
      topFlag: '1',
      eliteFlag: '1',
      accepted: true,
    };
    expect(a.parentId).toBe('a-1');
    expect(a.accepted).toBe(true);
  });
});

describe('CommunityVote 类型定义', () => {
  it('应该包含投票必填属性', () => {
    const v: CommunityVote = {
      id: 'v-1',
      title: '投票标题',
      state: 2,
      voteCount: 0,
      createUser: 'user-1',
    };
    expect(v.id).toBe('v-1');
    expect(v.state).toBe(2);
  });

  it('应该支持时间范围', () => {
    const v: CommunityVote = {
      id: 'v-2',
      title: '限时投票',
      state: 3,
      voteCount: 50,
      createUser: 'user-1',
      startTime: '2024-01-01 00:00:00',
      endTime: '2024-12-31 23:59:59',
      authAllUser: '1',
      everydayMaxNum: 5,
    };
    expect(v.startTime).toBeDefined();
    expect(v.everydayMaxNum).toBe(5);
  });
});

describe('CommunityVoteSubmitDTO 类型定义', () => {
  it('应该包含投票提交数据', () => {
    const dto: CommunityVoteSubmitDTO = {
      voteId: 'v-1',
      voteListIds: ['item-1', 'item-2'],
    };
    expect(dto.voteId).toBe('v-1');
    expect(dto.voteListIds).toHaveLength(2);
  });
});

describe('CommunityQuestionnaire 类型定义', () => {
  it('应该包含问卷必填属性', () => {
    const q: CommunityQuestionnaire = {
      id: 'q-1',
      title: '问卷标题',
      state: 'published',
    };
    expect(q.id).toBe('q-1');
    expect(q.state).toBe('published');
  });

  it('应该支持问卷详情', () => {
    const q: CommunityQuestionnaire = {
      id: 'q-2',
      title: '完整问卷',
      description: '问卷说明',
      startTime: '2024-01-01',
      endTime: '2024-12-31',
      state: 'published',
      anonymous: true,
      participantCount: 100,
      submittedCount: 80,
      createUser: 'admin',
      createTime: '2024-01-01 00:00:00',
      questions: [],
    };
    expect(q.anonymous).toBe(true);
    expect(q.submittedCount).toBe(80);
  });
});

describe('CommunityQuestionnaireSubmitDTO 类型定义', () => {
  it('应该包含问卷提交数据', () => {
    const dto: CommunityQuestionnaireSubmitDTO = {
      questionnaireId: 'q-1',
      answers: [
        { questionId: 'q1', answerContent: '选项A' },
        { questionId: 'q2', answerContent: '选项B' },
      ],
    };
    expect(dto.answers).toHaveLength(2);
  });
});

describe('CommunityArticle 类型定义', () => {
  it('应该包含文章必要属性', () => {
    const a: CommunityArticle = {
      id: 'a-1',
      articleTitle: '文章标题',
      articleContent: '文章内容',
      userId: 'user-1',
      auditStatus: 'approved',
    };
    expect(a.id).toBe('a-1');
    expect(a.auditStatus).toBe('approved');
  });

  it('应该支持统计属性', () => {
    const a: CommunityArticle = {
      id: 'a-2',
      articleTitle: '热门文章',
      articleContent: '内容',
      userId: 'user-1',
      auditStatus: 'approved',
      readCount: 1000,
      likeCount: 50,
      commentCount: 20,
      shareCount: 5,
      topFlag: '1',
      eliteFlag: '1',
      liked: true,
      favorited: false,
    };
    expect(a.readCount).toBe(1000);
    expect(a.liked).toBe(true);
  });
});

describe('CommunityComment 类型定义', () => {
  it('应该包含评论必要属性', () => {
    const c: CommunityComment = {
      id: 'c-1',
      articleId: 'a-1',
      comment: '评论内容',
      userId: 'user-1',
    };
    expect(c.id).toBe('c-1');
    expect(c.comment).toBe('评论内容');
  });

  it('应该支持嵌套回复', () => {
    const c: CommunityComment = {
      id: 'c-2',
      articleId: 'a-1',
      replyId: 'c-1',
      comment: '回复内容',
      userId: 'user-2',
      userName: '李四',
      children: [],
    };
    expect(c.replyId).toBe('c-1');
    expect(Array.isArray(c.children)).toBe(true);
  });
});

describe('CommunityEbook 类型定义', () => {
  it('应该包含电子书必要属性', () => {
    const e: CommunityEbook = {
      id: 'e-1',
      ebookName: 'JavaScript高级程序设计',
      author: 'Nicholas C. Zakas',
    };
    expect(e.id).toBe('e-1');
    expect(e.ebookName).toBe('JavaScript高级程序设计');
  });

  it('应该支持分类和统计', () => {
    const e: CommunityEbook = {
      id: 'e-2',
      ebookName: '算法导论',
      author: 'Thomas H. Cormen',
      coverImage: 'https://example.com/cover.jpg',
      description: '经典算法教材',
      categoryId: 'cat-1',
      categoryName: '计算机科学',
      chapterCount: 35,
      readCount: 5000,
      favoriteCount: 300,
    };
    expect(e.categoryName).toBe('计算机科学');
    expect(e.chapterCount).toBe(35);
  });
});

describe('CommunityEbookChapter 类型定义', () => {
  it('应该包含章节必要属性', () => {
    const ch: CommunityEbookChapter = {
      id: 'ch-1',
      ebookId: 'e-1',
      chapterTitle: '第一章：变量',
      chapterNo: 1,
    };
    expect(ch.chapterNo).toBe(1);
    expect(ch.chapterTitle).toBe('第一章：变量');
  });

  it('应该支持翻页信息', () => {
    const ch: CommunityEbookChapter = {
      id: 'ch-2',
      ebookId: 'e-1',
      chapterTitle: '第二章：函数',
      chapterNo: 2,
      prevChapterId: 'ch-1',
      nextChapterId: 'ch-3',
      readProgress: 50,
    };
    expect(ch.prevChapterId).toBe('ch-1');
    expect(ch.readProgress).toBe(50);
  });
});

describe('CommunityWeibo 类型定义', () => {
  it('应该包含微博必要属性', () => {
    const w: CommunityWeibo = {
      id: 'w-1',
      userId: 'user-1',
      content: '发布了一条微博',
      status: 'published',
    };
    expect(w.id).toBe('w-1');
    expect(w.status).toBe('published');
  });

  it('应该支持多媒体和话题', () => {
    const w: CommunityWeibo = {
      id: 'w-2',
      userId: 'user-1',
      userName: '张三',
      content: '分享图片',
      imageUrls: '["img1.jpg","img2.jpg"]',
      videoUrl: 'https://example.com/video.mp4',
      topicIds: 'topic-1,topic-2',
      topicNames: '前端,javascript',
      location: '北京',
      likeCount: 100,
      commentCount: 20,
      forwardCount: 10,
      status: 'published',
      liked: true,
      commented: false,
      forwarded: false,
    };
    expect(w.imageUrls).toBeDefined();
    expect(w.topicNames).toBe('前端,javascript');
    expect(w.liked).toBe(true);
  });
});

describe('CommunityCollectedWork 类型定义', () => {
  it('应该包含作品必要属性', () => {
    const w: CommunityCollectedWork = {
      id: 'w-1',
      userId: 'user-1',
      title: '我的小说',
      status: 'published',
    };
    expect(w.id).toBe('w-1');
    expect(w.title).toBe('我的小说');
  });

  it('应该支持作品详情', () => {
    const w: CommunityCollectedWork = {
      id: 'w-2',
      userId: 'user-1',
      userName: '作者',
      title: '完整作品',
      coverImage: 'https://cover.jpg',
      description: '作品简介',
      category: '小说',
      tags: '["言情","现代"]',
      chapterCount: 50,
      viewCount: 10000,
      collectCount: 500,
      scoreAvg: 4.5,
      scoreCount: 200,
      wordCount: 200000,
      status: 'published',
      isPublic: '1',
      isRecommend: '1',
      topFlag: '1',
      favorited: true,
    };
    expect(w.category).toBe('小说');
    expect(w.scoreAvg).toBe(4.5);
    expect(w.favorited).toBe(true);
  });
});

describe('CommunityQuestionnaireHomeStats 类型定义', () => {
  it('应该包含首页统计', () => {
    const stats: CommunityQuestionnaireHomeStats = {
      notSubmit: 10,
      submitComplete: 50,
      myCreate: 5,
    };
    expect(stats.notSubmit).toBe(10);
    expect(stats.submitComplete).toBe(50);
  });
});

describe('CommunityQuestionnaireParticipant 类型定义', () => {
  it('应该包含参与者信息', () => {
    const p: CommunityQuestionnaireParticipant = {
      id: 'p-1',
      questionnaireId: 'q-1',
      userId: 'user-1',
      submitState: 1,
      submitTime: '2024-01-01 10:00:00',
      ipAddress: '192.168.1.1',
      duration: 300,
      score: 85,
    };
    expect(p.submitState).toBe(1);
    expect(p.duration).toBe(300);
  });
});

describe('CommunityQuestionnaireStatisticsResp 类型定义', () => {
  it('应该包含统计结果', () => {
    const stats: CommunityQuestionnaireStatisticsResp = {
      questionnaireId: 'q-1',
      totalParticipants: 100,
      submittedCount: 80,
      completionRate: 0.8,
      questionStats: [],
    };
    expect(stats.totalParticipants).toBe(100);
    expect(stats.completionRate).toBe(0.8);
  });
});
