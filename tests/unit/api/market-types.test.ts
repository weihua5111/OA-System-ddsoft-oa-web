/**
 * 招投标模块类型测试
 * @description 测试 market/types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  MarketTender,
  MarketTenderQuery,
  MarketTenderStatus,
  MarketTenderListResp,
  MarketTenderCreateDTO,
  MarketTenderFavorite,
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
  WikiVersion,
  MarketTenderAttachment,
  MarketTenderEnrollment,
  MarketTenderNotice,
  MarketTenderEnrollmentDTO,
  MarketTenderDetail,
} from '@/service/api/market/types';

describe('MarketTender 类型定义', () => {
  it('应该包含招标必要属性', () => {
    const t: MarketTender = {
      id: 't-1',
      tenderTitle: '软件开发招标',
      status: 'published',
      createUser: 'user-1',
    };
    expect(t.id).toBe('t-1');
    expect(t.status).toBe('published');
  });

  it('应该支持完整属性', () => {
    const t: MarketTender = {
      id: 't-2',
      tenderTitle: '完整招标',
      tenderContent: '招标内容详情',
      tenderType: '公开招标',
      region: '北京',
      industry: 'IT',
      budgetAmount: 1000000,
      publishTime: '2024-01-01',
      deadline: '2024-12-31',
      status: 'published',
      readCount: 500,
      favoriteCount: 50,
      createUser: 'user-1',
      createUserName: '发布者',
      createTime: '2024-01-01 00:00:00',
      favorited: true,
    };
    expect(t.budgetAmount).toBe(1000000);
    expect(t.region).toBe('北京');
    expect(t.favorited).toBe(true);
  });
});

describe('MarketTenderQuery 类型定义', () => {
  it('应该支持查询参数', () => {
    const query: MarketTenderQuery = {
      keyword: '软件开发',
      region: '北京',
      industry: 'IT',
      status: 1,
      startTime: '2024-01-01',
      endTime: '2024-12-31',
      pageNo: 1,
      pageSize: 20,
    };
    expect(query.keyword).toBe('软件开发');
    expect(query.status).toBe(1);
  });

  it('应该支持空查询', () => {
    const query: MarketTenderQuery = {};
    expect(query.keyword).toBeUndefined();
  });
});

describe('MarketTenderStatus 类型定义', () => {
  it('应该包含所有招标状态', () => {
    const statuses: MarketTenderStatus[] = [0, 1, 2, 3];
    expect(statuses).toContain(0);
    expect(statuses).toContain(3);
  });
});

describe('MarketApp 类型定义', () => {
  it('应该包含应用必要属性', () => {
    const app: MarketApp = {
      id: 'app-1',
      appName: '办公套件',
    };
    expect(app.id).toBe('app-1');
    expect(app.appName).toBe('办公套件');
  });

  it('应该支持完整属性', () => {
    const app: MarketApp = {
      id: 'app-2',
      appName: 'CRM系统',
      appDesc: '客户关系管理',
      appIcon: 'https://icon.com/crm.png',
      categoryId: 'cat-1',
      categoryName: '企业管理',
      appUrl: 'https://crm.example.com',
      appType: 'SaaS',
      version: '2.0.0',
      downloadCount: 1000,
      rating: 4.5,
      status: 'active',
      createTime: '2024-01-01',
    };
    expect(app.downloadCount).toBe(1000);
    expect(app.rating).toBe(4.5);
  });
});

describe('MarketFormTemplate 类型定义', () => {
  it('应该包含表单模板属性', () => {
    const t: MarketFormTemplate = {
      id: 'tmpl-1',
      templateName: '请假申请模板',
      templateDesc: '标准请假流程',
      coverImage: 'https://cover.jpg',
      categoryId: 'cat-1',
      categoryName: '行政办公',
      useCount: 500,
      rating: 4.8,
      createUser: 'admin',
    };
    expect(t.templateName).toBe('请假申请模板');
    expect(t.useCount).toBe(500);
  });
});

describe('MarketProcessTemplate 类型定义', () => {
  it('应该包含流程模板属性', () => {
    const t: MarketProcessTemplate = {
      id: 'proc-1',
      templateName: '审批流程模板',
      processKey: 'approval-flow',
      categoryId: 'cat-1',
      categoryName: '审批类',
      flowChart: 'https://flowchart.json',
      useCount: 200,
      rating: 4.6,
    };
    expect(t.processKey).toBe('approval-flow');
    expect(t.flowChart).toBeDefined();
  });
});

describe('CollegeCourse 类型定义', () => {
  it('应该包含课程必要属性', () => {
    const c: CollegeCourse = {
      id: 'course-1',
      courseName: 'Vue3实战课程',
    };
    expect(c.id).toBe('course-1');
    expect(c.courseName).toBe('Vue3实战课程');
  });

  it('应该支持课程详情', () => {
    const c: CollegeCourse = {
      id: 'course-2',
      courseName: 'TypeScript进阶',
      courseDesc: '深入理解TypeScript',
      coverImage: 'https://cover.jpg',
      teacherName: '王老师',
      teacherAvatar: 'https://avatar.jpg',
      duration: 1200,
      categoryId: 'cat-1',
      categoryName: '前端开发',
      columnId: 'col-1',
      columnName: '在线课程',
      studentCount: 5000,
      rating: 4.9,
      status: 'published',
      isFree: false,
      price: 299,
    };
    expect(c.isFree).toBe(false);
    expect(c.price).toBe(299);
    expect(c.studentCount).toBe(5000);
  });
});

describe('CollegeChapter 类型定义', () => {
  it('应该包含章节属性', () => {
    const ch: CollegeChapter = {
      id: 'ch-1',
      courseId: 'course-1',
      chapterName: '第一章：入门',
      chapterNo: 1,
      duration: 600,
      videoUrl: 'https://video.mp4',
      progress: 80,
      learned: true,
    };
    expect(ch.chapterNo).toBe(1);
    expect(ch.learned).toBe(true);
  });
});

describe('LibraryBook 类型定义', () => {
  it('应该包含图书必要属性', () => {
    const b: LibraryBook = {
      id: 'book-1',
      bookName: 'Java编程思想',
      author: 'Bruce Eckel',
    };
    expect(b.id).toBe('book-1');
    expect(b.author).toBe('Bruce Eckel');
  });

  it('应该支持完整属性', () => {
    const b: LibraryBook = {
      id: 'book-2',
      bookName: '算法导论',
      author: 'Thomas H. Cormen',
      coverImage: 'https://cover.jpg',
      description: '经典算法教材',
      categoryId: 'cat-1',
      categoryName: '计算机科学',
      chapterCount: 35,
      readCount: 10000,
      favoriteCount: 1000,
      rating: 4.8,
    };
    expect(b.chapterCount).toBe(35);
    expect(b.rating).toBe(4.8);
  });
});

describe('AnswerQuestion 类型定义', () => {
  it('应该包含问答必要属性', () => {
    const q: AnswerQuestion = {
      id: 'q-1',
      questionTitle: '如何优化React性能？',
      questionContent: '详细描述...',
      userId: 'user-1',
      userName: '提问者',
      answerCount: 5,
      readCount: 200,
      likeCount: 20,
      accepted: false,
    };
    expect(q.accepted).toBe(false);
    expect(q.answerCount).toBe(5);
  });

  it('应该支持悬赏属性', () => {
    const q: AnswerQuestion = {
      id: 'q-2',
      questionTitle: '技术问题',
      questionContent: '内容',
      userId: 'user-1',
      categoryId: 'cat-1',
      categoryName: '前端开发',
      tags: ['React', '性能优化'],
      rewardPoints: 100,
      accepted: true,
      acceptedAnswerId: 'ans-1',
    };
    expect(q.rewardPoints).toBe(100);
    expect(q.tags).toHaveLength(2);
  });
});

describe('WikiEntry 类型定义', () => {
  it('应该包含百科词条属性', () => {
    const w: WikiEntry = {
      id: 'wiki-1',
      entryTitle: 'JavaScript',
      entryContent: 'JavaScript是一种脚本语言...',
      categoryId: 'cat-1',
      categoryName: '编程语言',
      userId: 'user-1',
      userName: '编辑者',
      readCount: 10000,
      favoriteCount: 500,
      likeCount: 200,
      version: 5,
      status: 'published',
    };
    expect(w.version).toBe(5);
    expect(w.entryTitle).toBe('JavaScript');
  });
});

describe('MarketTenderDetail 类型定义', () => {
  it('应该包含招标详情扩展属性', () => {
    const d: MarketTenderDetail = {
      id: 't-1',
      tenderTitle: '完整招标',
      status: 'published',
      createUser: 'user-1',
      tenderCode: 'T2024001',
      publisherId: 'pub-1',
      publisherName: '发布者公司',
      publisherAvatar: 'https://avatar.jpg',
      publisherCompany: 'XX科技有限公司',
      contactPerson: '张三',
      contactPhone: '13800138000',
      contactEmail: 'zhangsan@example.com',
      contactAddress: '北京市朝阳区',
      applyCount: 20,
      requirements: '具有相关资质',
      attachments: [],
      notices: [],
    };
    expect(d.tenderCode).toBe('T2024001');
    expect(d.applyCount).toBe(20);
    expect(Array.isArray(d.attachments)).toBe(true);
  });
});

describe('MarketTenderEnrollment 类型定义', () => {
  it('应该包含报名信息', () => {
    const e: MarketTenderEnrollment = {
      id: 'enroll-1',
      tenderId: 't-1',
      userId: 'user-1',
      userName: '报名者',
      companyName: '投标公司',
      contactPerson: '李四',
      contactPhone: '13900139000',
      status: 'approved',
      createTime: '2024-01-01',
    };
    expect(e.companyName).toBe('投标公司');
    expect(e.status).toBe('approved');
  });
});
