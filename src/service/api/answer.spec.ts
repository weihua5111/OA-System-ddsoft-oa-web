/**
 * 问答系统 API 层归一测试（20261126-chenweihua）
 *
 * 钉住三条契约（依据 src/types/api/answer.ts 文件头）：
 * 1. write-numbers-as-strings 下数值字段以字符串下发，api 层必须归一为 number；
 * 2. 19 位雪花 ID 恒为 string，绝不 Number()（丢精度是数据错误）；
 * 3. 请求形态与 community/answer.ts 同形：createFlatRequest 的 {data,error} 扁平返回，
 *    失败不抛异常、不回退假数据。
 *
 * request 被 mock：本测试只验证归一与 URL/参数拼装，不打真实网络。
 */
import { describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import {
  fetchMyAnswers,
  fetchMyQuestions,
  fetchPointsRecords,
  fetchPublishQuestion,
  fetchQuestionList,
  fetchSetBounty,
  normalizeAnswer,
  normalizePage,
  normalizeQuestion
} from './answer';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

/** 19 位雪花 ID：Number() 会静默改写末几位（1993282858383872001 → ...872000） */
const SNOWFLAKE_ID = '1993282858383872001';

/** 后端 QuestionVO 的真实下发形状：数值全是字符串（write-numbers-as-strings） */
const RAW_QUESTION = {
  id: SNOWFLAKE_ID,
  title: '如何配置流程网关？',
  categoryId: '1990000000000000002',
  categoryName: '流程引擎',
  authorId: '1990000000000000003',
  authorName: '陈伟华',
  status: 'open',
  viewCount: '3',
  answerCount: '2',
  likeCount: '10',
  collectCount: '4',
  bountyPoints: '100',
  bountyStatus: 'active',
  bountyDeadline: '2026-12-01 00:00:00',
  acceptedAnswerId: null,
  isTop: '1',
  tags: ['流程', '网关'],
  isLiked: true,
  isCollected: false,
  createTime: '2026-11-26 10:00:00'
};

describe('normalizeQuestion 数值归一', () => {
  it('字符串数字归一为 number（viewCount 等计数字段）', () => {
    const q = normalizeQuestion(RAW_QUESTION);
    expect(q.viewCount).toBe(3);
    expect(q.answerCount).toBe(2);
    expect(q.likeCount).toBe(10);
    expect(q.collectCount).toBe(4);
    expect(q.bountyPoints).toBe(100);
    expect(typeof q.viewCount).toBe('number');
  });

  it('ID 恒为 string，不被 Number 化（19 位雪花 ID 精度不丢）', () => {
    const q = normalizeQuestion(RAW_QUESTION);
    expect(q.id).toBe(SNOWFLAKE_ID);
    expect(typeof q.id).toBe('string');
    expect(q.categoryId).toBe('1990000000000000002');
    expect(q.authorId).toBe('1990000000000000003');
    // 反证：一旦 Number 化，末几位会被静默改写
    expect(String(Number(SNOWFLAKE_ID))).not.toBe(SNOWFLAKE_ID);
  });

  it("isTop 保持 char(1) '0'|'1' 口径，布尔与文本字段原样穿过", () => {
    const q = normalizeQuestion(RAW_QUESTION);
    expect(q.isTop).toBe('1');
    expect(q.isLiked).toBe(true);
    expect(q.isCollected).toBe(false);
    expect(q.status).toBe('open');
    expect(q.bountyStatus).toBe('active');
    expect(q.tags).toEqual(['流程', '网关']);
    expect(q.createTime).toBe('2026-11-26 10:00:00');
    expect(q.acceptedAnswerId).toBeNull();
  });

  it('数值缺失或非数字文本时落 0，不产出 NaN', () => {
    const q = normalizeQuestion({ id: SNOWFLAKE_ID, title: 't', viewCount: 'abc' });
    expect(q.viewCount).toBe(0);
    expect(q.bountyPoints).toBe(0);
    expect(Number.isNaN(q.likeCount)).toBe(false);
    expect(q.tags).toEqual([]);
  });
});

describe('normalizeAnswer 归一', () => {
  it('likeCount 字符串→number，ID/questionId 保持 string，questionTitle 穿过（/my?type=answer 行）', () => {
    const a = normalizeAnswer({
      id: SNOWFLAKE_ID,
      questionId: '1990000000000000002',
      questionTitle: '如何配置流程网关？',
      content: '<p>看文档</p>',
      authorId: '1990000000000000003',
      authorName: '陈伟华',
      likeCount: '7',
      isAccepted: true,
      isLiked: false,
      attachments: [{ id: '1990000000000000009', fileName: 'a.pdf', fileHref: '/oss/a.pdf' }],
      createTime: '2026-11-26 11:00:00'
    });
    expect(a.likeCount).toBe(7);
    expect(a.id).toBe(SNOWFLAKE_ID);
    expect(a.questionId).toBe('1990000000000000002');
    expect(a.questionTitle).toBe('如何配置流程网关？');
    expect(a.isAccepted).toBe(true);
    expect(a.attachments[0].id).toBe('1990000000000000009');
  });
});

describe('normalizePage 分页外壳归一', () => {
  it('PageResultVO{total,rows,pageNum,pageSize}：total 字符串→number，rows 逐行归一', () => {
    const page = normalizePage({ total: '25', rows: [RAW_QUESTION], pageNum: '1', pageSize: '10' }, normalizeQuestion);
    expect(page.total).toBe(25);
    expect(page.pageNum).toBe(1);
    expect(page.pageSize).toBe(10);
    expect(page.rows).toHaveLength(1);
    expect(page.rows[0].viewCount).toBe(3);
    expect(page.rows[0].id).toBe(SNOWFLAKE_ID);
  });

  it('rows 缺失时给空数组，不抛异常', () => {
    const page = normalizePage({ total: '0' }, normalizeQuestion);
    expect(page.total).toBe(0);
    expect(page.rows).toEqual([]);
  });
});

describe('api 方法：扁平返回与 URL 拼装', () => {
  it('fetchQuestionList：GET /answer/question/list，成功时 {data:归一分页, error:null}', async () => {
    mockRequest.mockResolvedValueOnce({
      data: { total: '25', rows: [RAW_QUESTION], pageNum: '1', pageSize: '10' },
      error: null
    } as never);
    const res = await fetchQuestionList({ pageNum: 1, pageSize: 10, keyword: '' });
    expect(res.error).toBeNull();
    expect(res.data?.total).toBe(25);
    expect(res.data?.rows[0].viewCount).toBe(3);
    expect(res.data?.rows[0].id).toBe(SNOWFLAKE_ID);
    const config = mockRequest.mock.calls[0][0] as { url: string; method: string; params: Record<string, unknown> };
    expect(config.url).toBe('/answer/question/list');
    expect(config.method).toBe('get');
    // 空串过滤项出门前剔除（后端 @RequestParam 类型转换约束）
    expect(config.params).toEqual({ pageNum: 1, pageSize: 10 });
  });

  it('fetchQuestionList：失败时 {data:null, error}，不抛异常也不回退假数据', async () => {
    const boom = new Error('backend down');
    mockRequest.mockResolvedValueOnce({ data: null, error: boom } as never);
    const res = await fetchQuestionList({ pageNum: 1, pageSize: 10 });
    expect(res.data).toBeNull();
    expect(res.error).toBe(boom);
  });

  it('fetchMyQuestions 与 fetchMyAnswers 分道：同一 /my 端点，type 参数区分异构行', async () => {
    mockRequest.mockResolvedValue({ data: { total: '0', rows: [] }, error: null } as never);
    await fetchMyQuestions('question', 1, 10);
    await fetchMyAnswers(2, 10);
    const first = mockRequest.mock.calls[0][0] as { url: string; params: Record<string, unknown> };
    const second = mockRequest.mock.calls[1][0] as { url: string; params: Record<string, unknown> };
    expect(first.url).toBe('/answer/question/my');
    expect(first.params).toEqual({ type: 'question', pageNum: 1, pageSize: 10 });
    expect(second.params).toEqual({ type: 'answer', pageNum: 2, pageSize: 10 });
    mockRequest.mockReset();
  });

  it('fetchPublishQuestion：新增返回的雪花 ID 原样保持 string', async () => {
    mockRequest.mockResolvedValueOnce({ data: SNOWFLAKE_ID, error: null } as never);
    const res = await fetchPublishQuestion({ title: 't', content: 'c', categoryId: '1990000000000000002' });
    expect(res.data).toBe(SNOWFLAKE_ID);
    const config = mockRequest.mock.calls[0][0] as { url: string; method: string };
    expect(config.url).toBe('/answer/question/publish');
    expect(config.method).toBe('post');
  });

  it('fetchSetBounty：POST /answer/bounty/question/{qid}?points=&deadline=', async () => {
    mockRequest.mockResolvedValueOnce({ data: { code: 200, msg: 'ok', data: null }, error: null } as never);
    const res = await fetchSetBounty(SNOWFLAKE_ID, 100, '2026-12-01 00:00:00');
    expect(res.error).toBeNull();
    const config = mockRequest.mock.calls[0][0] as { url: string; method: string; params: Record<string, unknown> };
    expect(config.url).toBe(`/answer/bounty/question/${SNOWFLAKE_ID}`);
    expect(config.method).toBe('post');
    expect(config.params).toEqual({ points: 100, deadline: '2026-12-01 00:00:00' });
  });

  it('fetchPointsRecords：保留旧 URL /fe/community/points/records 与 pageNo 参数，IPage 外壳归一', async () => {
    mockRequest.mockResolvedValueOnce({
      data: {
        records: [
          {
            id: SNOWFLAKE_ID,
            userId: '1990000000000000003',
            bizType: 'QA_ASK',
            bizTypeName: '发布提问',
            refId: '1990000000000000002',
            delta: '-5',
            beforePoints: '100',
            afterPoints: '95',
            remark: '冻结悬赏',
            createTime: '2026-11-26 12:00:00'
          }
        ],
        total: '42',
        size: '20',
        current: '2',
        pages: '3'
      },
      error: null
    } as never);
    const res = await fetchPointsRecords(2, 20);
    expect(res.error).toBeNull();
    expect(res.data?.total).toBe(42);
    expect(res.data?.current).toBe(2);
    expect(res.data?.records[0].delta).toBe(-5);
    expect(res.data?.records[0].id).toBe(SNOWFLAKE_ID);
    const config = mockRequest.mock.calls[0][0] as { url: string; params: Record<string, unknown> };
    expect(config.url).toBe('/fe/community/points/records');
    expect(config.params).toEqual({ pageNo: 2, pageSize: 20 });
  });
});
