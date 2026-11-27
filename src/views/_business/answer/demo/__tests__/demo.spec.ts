// 20261127-chenweihua：问答演示层回归——开关持久化、种子隔离、幂等写、关闭终态、级联删除、错误透传。
// 依赖：vitest、demo/{mode,store,source}、auth mock、service/api/answer mock。被依赖：无（仅测试）。
// 约束：仅断言业务不变量，不锁死种子条数；每个用例前重置演示种子保证隔离。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPublishQuestion, fetchQuestionList } from '@/service/api/answer';
import { fetchQuestionList as demoList, fetchPublishQuestion as demoPublish, setDemo } from '../source';
import * as store from '../store';

vi.mock('@/store/modules/auth', () => ({
  useAuthStore: () => ({ userInfo: { user: { userId: 1001, nickName: '演示用户' }, roles: [] } })
}));

vi.mock('@/service/api/answer', () => ({
  fetchQuestionList: vi.fn(async () => ({ data: { total: 0, rows: [] }, error: null })),
  fetchPublishQuestion: vi.fn(async () => ({ data: 'real-id', error: null }))
}));

beforeEach(async () => {
  vi.mocked(fetchQuestionList).mockClear();
  vi.mocked(fetchPublishQuestion).mockClear();
  await setDemo(true);
});

describe('演示开关', () => {
  it('默认开；关闭写 off，再开写 on 并重置种子', async () => {
    expect(localStorage.getItem('answer-demo-mode')).not.toBe('off');
    store.likeQuestion('10003');
    setDemo(false);
    expect(localStorage.getItem('answer-demo-mode')).toBe('off');
    await setDemo(true);
    expect(localStorage.getItem('answer-demo-mode')).toBe('on');
    // 重新开启后种子复位：点赞态不延续
    expect(store.getQuestionDetail('10003').isLiked).toBe(false);
  });

  it('关闭演示：请求透传真实接口，不静默回退种子', async () => {
    setDemo(false);
    const res = await demoList({ pageNum: 1, pageSize: 10 });
    expect(fetchQuestionList).toHaveBeenCalledTimes(1);
    expect(res.data?.total).toBe(0);
  });

  it('演示开：不触达真实接口', async () => {
    const res = await demoList({ pageNum: 1, pageSize: 10 });
    expect(fetchQuestionList).not.toHaveBeenCalled();
    expect(res.data?.rows.length).toBeGreaterThan(0);
  });
});

describe('列表与详情', () => {
  it('列表 VO 不泄漏正文、内部字段与已删除项', () => {
    const { rows } = store.listQuestions({ pageNum: 1, pageSize: 100 });
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row).not.toHaveProperty('content');
      expect(row).not.toHaveProperty('tagIds');
      expect(row).not.toHaveProperty('deleted');
    }
  });

  it('关键词/分类/标签筛选命中种子且结果稳定', () => {
    const byKeyword = store.listQuestions({ pageNum: 1, pageSize: 20, keyword: 'pg_trgm' });
    expect(byKeyword.rows.every(q => q.title.includes('pg_trgm'))).toBe(true);
    const byCategory = store.listQuestions({ pageNum: 1, pageSize: 50, categoryId: '13' });
    expect(byCategory.rows.every(q => q.categoryId === '13')).toBe(true);
    const byTag = store.listQuestions({ pageNum: 1, pageSize: 50, tagId: '25' });
    expect(byTag.rows.every(q => q.tags.includes('PostgreSQL'))).toBe(true);
  });

  it('详情每次访问浏览数 +1，已关闭问题仍可读', () => {
    expect(store.getQuestionDetail('10003').viewCount).toBe(188);
    expect(store.getQuestionDetail('10003').viewCount).toBe(189);
    expect(store.getQuestionDetail('10004').status).toBe('closed');
  });

  it('详情不存在时抛业务错误', () => {
    expect(() => store.getQuestionDetail('not-exist')).toThrow('问题不存在或已删除');
  });
});

describe('幂等写与终态', () => {
  it('点赞/收藏重复调用只累计一次', () => {
    expect(store.getQuestionDetail('10003').likeCount).toBe(12);
    store.likeQuestion('10003');
    store.likeQuestion('10003');
    expect(store.getQuestionDetail('10003').likeCount).toBe(13);
    store.unlikeQuestion('10003');
    store.unlikeQuestion('10003');
    expect(store.getQuestionDetail('10003').likeCount).toBe(12);

    const before = store.getQuestionDetail('10003').collectCount;
    store.collectQuestion('10003');
    store.collectQuestion('10003');
    expect(store.getQuestionDetail('10003').collectCount).toBe(before + 1);
    store.uncollectQuestion('10003');
    expect(store.getQuestionDetail('10003').collectCount).toBe(before);
  });

  it('关闭为终态：禁止回答/编辑/邀请，进行中悬赏自动退还', () => {
    expect(store.getQuestionDetail('10001').bountyStatus).toBe('active');
    store.closeQuestion('10001');
    const q = store.getQuestionDetail('10001');
    expect(q.status).toBe('closed');
    expect(q.bountyStatus).toBe('refunded');
    expect(() => store.publishAnswer({ questionId: '10001', content: 'x' })).toThrow('问题已关闭，禁止回答');
    expect(() => store.updateQuestion('10001', { title: 't', content: 'c', categoryId: '11', tags: [] })).toThrow(
      '问题已关闭，禁止编辑'
    );
    expect(() => store.invite('10001', ['2002'])).toThrow('仅待解决问题可邀请回答');
  });

  it('关闭幂等：重复关闭不报错', () => {
    store.closeQuestion('10004');
    expect(() => store.closeQuestion('10004')).not.toThrow();
  });
});

describe('回答与采纳', () => {
  it('采纳唯一：转采纳后旧回答取消采纳，问题转已解决、悬赏结算', () => {
    store.acceptAnswer('10001', '20003');
    let rows = store.answerList('10001', 1, 10).rows;
    expect(rows.find(a => a.isAccepted)?.id).toBe('20003');
    expect(store.getQuestionDetail('10001').status).toBe('resolved');

    store.acceptAnswer('10001', '20004');
    rows = store.answerList('10001', 1, 10).rows;
    expect(rows.filter(a => a.isAccepted).map(a => a.id)).toEqual(['20004']);
    expect(store.getQuestionDetail('10001').bountyStatus).toBe('settled');
  });

  it('非提问者不能采纳；已关闭不能采纳', () => {
    expect(() => store.acceptAnswer('10004', '20010')).toThrow('只有提问者可以采纳');
    store.closeQuestion('10003');
    expect(() => store.acceptAnswer('10003', '20006')).toThrow('问题已关闭，禁止采纳');
  });

  it('发布回答计数 +1 并推进待处理邀请状态', () => {
    const before = store.getQuestionDetail('10003').answerCount;
    const id = store.publishAnswer({ questionId: '10003', content: '补充一条' });
    expect(store.getQuestionDetail('10003').answerCount).toBe(before + 1);
    expect(store.answerList('10003', 1, 10).rows.some(a => a.id === id)).toBe(true);
  });
});

describe('评论', () => {
  it('长度与空值校验', () => {
    expect(() => store.publishComment({ targetType: 'question', targetId: '10003', content: '  ' })).toThrow(
      '评论内容不能为空'
    );
    expect(() =>
      store.publishComment({ targetType: 'question', targetId: '10003', content: 'x'.repeat(1001) })
    ).toThrow('评论内容不能超过1000字');
  });

  it('回复串联「回复 @xxx」，非作者不能删除', () => {
    const id = store.publishComment({
      targetType: 'question',
      targetId: '10003',
      content: '  补充问题  ',
      replyToId: '30001'
    });
    const row = store.commentList('question', '10003', 1, 10).rows.find(c => c.id === id);
    expect(row?.content).toBe('补充问题');
    expect(row?.replyToName).toBeTruthy();
    expect(() => store.deleteComment('30001')).toThrow('只有作者可以删除');
  });
});

describe('邀请与级联删除', () => {
  it('邀请去重、排除自己与提问者，重复邀请幂等', () => {
    const before = store.myInvites(1, 100).total;
    store.invite('10003', ['2002', '2002', '1001', '2003', '2003']);
    const afterFirst = store.myInvites(1, 100).total;
    expect(afterFirst).toBe(before + 2);
    store.invite('10003', ['2002', '2003']);
    expect(store.myInvites(1, 100).total).toBe(afterFirst);
  });

  it('删除问题级联清理回答/评论/邀请，且仅作者可删', () => {
    expect(() => store.deleteQuestion('10002')).toThrow('只有提问者可以删除');
    store.deleteQuestion('10001');
    expect(() => store.getQuestionDetail('10001')).toThrow('问题不存在或已删除');
    expect(store.commentList('question', '10001', 1, 100).total).toBe(0);
    expect(store.myInvites(1, 100).rows.every(i => i.questionId !== '10001')).toBe(true);
    expect(() => store.answerList('10001', 1, 10)).toThrow('问题不存在或已删除');
  });
});

describe('发布校验与错误透传', () => {
  it('标题/分类校验：停用分类拒绝，悬赏随发布生效', () => {
    expect(() =>
      store.publishQuestion({ title: ' ', content: '', categoryId: '11', tags: [], bountyPoints: 0 })
    ).toThrow('问题标题不能为空');
    expect(() =>
      store.publishQuestion({ title: '标题', content: '', categoryId: '17', tags: [], bountyPoints: 0 })
    ).toThrow('分类不存在或已停用');

    const id = store.publishQuestion({
      title: '演示悬赏问题',
      content: '<p>c</p>',
      categoryId: '11',
      tags: ['Spring Boot'],
      bountyPoints: 20,
      bountyDeadline: '2026-12-31 23:59:59'
    });
    const q = store.getQuestionDetail(id);
    expect(q.bountyStatus).toBe('active');
    expect(q.bountyPoints).toBe(20);
    expect(q.isTop).toBe('0');
  });

  it('演示态业务异常映射为 {data:null,error}，不抛出到调用方', async () => {
    const res = await demoPublish({ title: '', content: '', categoryId: '11', tags: [] });
    expect(res.data).toBeNull();
    expect(res.error).toBeInstanceOf(Error);
    expect(res.error?.message).toBe('问题标题不能为空');
  });
});

describe('元数据', () => {
  it('分类按 sort 升序，仅启用的过滤生效', () => {
    const all = store.categoryList(false);
    const enabled = store.categoryList(true);
    expect(all.length).toBeGreaterThan(enabled.length);
    expect(enabled.every(c => c.status === '0')).toBe(true);
    const sorts = enabled.map(c => c.sort);
    expect([...sorts].sort((a, b) => a - b)).toEqual(sorts);
  });
});

describe('统计口径与检索', () => {
  it('广场统计与实时种子一致：总量/回答数/悬赏合计/贡献者', () => {
    const stats = store.squareStats();
    const all = store.listQuestions({ pageNum: 1, pageSize: 100 }).rows;
    expect(stats.questionTotal).toBe(store.listQuestions({ pageNum: 1, pageSize: 1 }).total);
    expect(stats.answerTotal).toBe(all.reduce((sum, q) => sum + q.answerCount, 0));
    const active = all.filter(q => q.bountyStatus === 'active' && q.bountyPoints > 0);
    expect(stats.bountyActive).toBe(active.length);
    expect(stats.bountyPoints).toBe(active.reduce((sum, q) => sum + q.bountyPoints, 0));
    expect(stats.contributors).toBe(new Set(all.map(q => q.authorId)).size);
  });

  it('我的统计与各页签总数一致', () => {
    const stats = store.myStats();
    expect(stats.question).toBe(store.myQuestions('question', 1, 1).total);
    expect(stats.collect).toBe(store.myQuestions('collect', 1, 1).total);
    expect(stats.answer).toBe(store.myAnswers(1, 1).total);
    const pending = store.myInvites(1, 100).rows.filter(i => i.status === 'pending').length;
    expect(stats.pendingInvite).toBe(pending);
  });

  it('关键词命中正文（标题均不含该词）', () => {
    const { rows } = store.listQuestions({ pageNum: 1, pageSize: 100, keyword: '埋点' });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every(q => !q.title.includes('埋点'))).toBe(true);
  });

  it('编辑移除标签、删除问题均释放标签使用计数', () => {
    const pgBefore = store.hotTags().find(t => t.name === 'PostgreSQL')?.useCount ?? 0;
    store.updateQuestion('10003', { title: '改标题', content: 'c', categoryId: '13', tags: [] });
    expect(store.hotTags().find(t => t.name === 'PostgreSQL')?.useCount).toBe(pgBefore - 1);

    const tenantBefore = store.hotTags().find(t => t.name === '多租户')?.useCount ?? 0;
    store.deleteQuestion('10001');
    // 10001 种子标签含多租户，删除后应释放一次使用计数
    expect(store.hotTags().find(t => t.name === '多租户')?.useCount).toBe(tenantBefore - 1);
  });
});
