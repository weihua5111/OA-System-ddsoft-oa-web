/**
 * OKR 数据层「外壳归一」单测 —— 页面能不能稳定拿到 `res.data` 的唯一防线。
 *
 * 20261106-chenweihua：原用例直接 import 私有辅助 `fromReal`，数据层按后端契约重写后
 * 那个函数已不存在（换成 `call` + `toApiResult`，两者都不导出），9 条全红。
 * 这里改成**从页面真正调用的导出函数打进去**：守的仍是同一件事 ——
 * `service/request` 的 transform 对后端 `R` 有四种走向（见 service/request/index.ts），
 * 页面统一按 `ApiResult` 取 `res.data`，一旦解包形态判错，切真实接口那天所有页面同时空白
 * 且不报任何错，是最难在联调现场定位的一类故障。
 * 附带钉住重写后的两条新约定：后端字符串数字要归一，ID 一律保持字符串。
 */
import type { AxiosError } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchCycleTrend,
  fetchKeyResultPage,
  fetchKeyResults,
  fetchObjectiveScoreSummary,
  fetchObjectiveTrend,
  fetchScoreSheet,
  fetchTeams,
  updateKeyResult
} from '@/service/api/okr';

const requestMock = vi.hoisted(() => vi.fn());

vi.mock('@/service/request', () => ({ request: requestMock }));

/** 构造一个 AxiosError 形状的对象（call() 只读 message） */
function axiosError(message: string): AxiosError {
  return Object.assign(new Error(message), { isAxiosError: true }) as AxiosError;
}

/** 后端 `@RequestBody FeOkrKeyResult` 的最小必填集 */
const KR_CMD = {
  objectiveId: 'o1',
  title: '新用户数',
  startValue: 0,
  targetValue: 100,
  ownerId: '1'
};

describe('外壳归一 · transform 四种返回形态', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('形态1 普通 R<List>：transform 已剥壳，须把载荷重新包成 ApiResult', async () => {
    const rows = [{ id: '1', name: '产品团队' }];
    // 后端 R.ok(rows) → transform 返回 rows 本身，外壳信息已经丢失
    requestMock.mockResolvedValue({ data: rows, error: null });

    const res = await fetchTeams();

    expect(res.code).toBe(200);
    // 🔴 关键断言：页面取 res.data 必须拿到业务数据，而不是 undefined
    expect(res.data).toEqual(rows);
    expect(res.data[0].name).toBe('产品团队');
  });

  it('形态2 R<PageResult>：{total, rows} 整体作为 data，字符串数字归一、ID 保持字符串', async () => {
    const page = { total: '42', rows: [{ id: 'kr1' }], pageNum: '1', pageSize: '500' };
    requestMock.mockResolvedValue({ data: page, error: null });

    const res = await fetchKeyResultPage({ cycleId: 'c1' });

    expect(res.data.total).toBe(42);
    expect(res.data.rows).toHaveLength(1);
    // 🔴 19 位雪花 ID 过 Number() 会丢精度，那是数据错误不是风格问题，所以 ID 不进归一名单
    expect(res.data.rows[0].id).toBe('kr1');
  });

  it('形态3 R<Void>（data 为 null）：transform 原样返回外壳，此处把 msg 归一为 message', async () => {
    const envelope = { code: 200, msg: '操作成功', data: null };
    requestMock.mockResolvedValue({ data: envelope, error: null });

    const res = await updateKeyResult(KR_CMD);

    // 外壳的 code 要保留：拦截器据此判断成功；msg→message 是数据层唯一的改名点
    expect(res.code).toBe(200);
    expect(res.message).toBe('操作成功');
    expect(res.data).toBeNull();
  });

  it('形态4 无 code 的裸响应（Map）：裸对象即业务数据，且值要还原成 number', async () => {
    // GET /okr/score/objectiveSummary → Map<objectiveId, 加权得分>，后端数字以字符串下发
    requestMock.mockResolvedValue({ data: { o1: '86.5', o2: '12' }, error: null });

    const res = await fetchObjectiveScoreSummary('c1');

    expect(res.code).toBe(200);
    expect(res.data).toEqual({ o1: 86.5, o2: 12 });
  });

  it('🔴 rows 分页外壳经列表端点摊平：页面拿到数组，而不是 undefined', async () => {
    const rows = [{ id: 'kr1', progress: '35' }];
    const envelope = { code: 200, msg: '查询成功', rows, total: 1 };
    requestMock.mockResolvedValue({ data: envelope, error: null });

    const res = await fetchKeyResults({ cycleId: 'c1' });

    // 若把整个外壳原样当 ApiResult，res.data 会是 undefined，页面直接空白
    // 🔴 这里对的是**归一后**的载荷：`progress` 后端下发字符串 '35'，数据层按契约转成数字，
    //    而 `id` 不在归一名单里（19 位雪花 ID 过 Number() 会丢精度），必须保持字符串。
    expect(res.data).toEqual([{ id: 'kr1', progress: 35 }]);
    expect(res.data[0].progress).toBe(35);
  });

  it('query 参数必须透传给 request（否则 cycleId 永远发不出去）', async () => {
    requestMock.mockResolvedValue({ data: [], error: null });

    await fetchScoreSheet('c2');

    expect(requestMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/okr/score/sheet', method: 'GET', params: { cycleId: 'c2' } })
    );
  });
});

describe('错误路径（v3.1 §5.4 不给假数据）', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('HTTP/网络错误走 {error} 分支：必须抛出且带方法、接口路径与原因', async () => {
    requestMock.mockResolvedValue({ data: null, error: axiosError('Network Error') });

    await expect(fetchScoreSheet('c1')).rejects.toThrow(/\[OKR\] GET \/okr\/score\/sheet 请求失败：Network Error/);
  });

  it('🔴 业务码失败由 createFlatRequest re-throw，此处只需不吞异常', async () => {
    // code∉{0,200} 时 createFlatRequest 直接 throw，压根走不到 {error} 分支。
    // 若本层 try/catch 兜住返回空对象，就会把「后端明确失败」伪装成「查无数据」。
    requestMock.mockRejectedValue(axiosError('the backend request error'));

    await expect(fetchScoreSheet('c1')).rejects.toThrow();
  });

  it('错误时不得 resolve 出任何伪造的空业务数据', async () => {
    requestMock.mockResolvedValue({ data: null, error: axiosError('timeout') });

    const settled = await fetchScoreSheet('c1').then(
      () => 'resolved',
      () => 'rejected'
    );
    expect(settled).toBe('rejected');
  });
});

/**
 * 跨周期趋势 / 目标逐周进度（9b 周期统计图）
 *
 * 20261110-chenweihua：这两个端点的输出全部直接喂进 ECharts 的 data 数组，
 * 归一名单漏一个字段，字符串 `'52'` 会被图表当成 0 或画不上点，而页面**不报任何错**——
 * 曲线悄悄变平是最难发现的一类故障，所以这里既钉 URL/参数透传，也钉 null 的去处。
 * 🔴 null 必须原样保留：它表示「该周期无 KR 样本」，落成 0 就成了「达成率为 0」。
 */
describe('趋势端点 · 参数透传与比率归一', () => {
  beforeEach(() => {
    requestMock.mockReset();
  });

  it('fetchCycleTrend：deptId/limit 透传，比率与计数转数字，null 保持 null', async () => {
    requestMock.mockResolvedValue({
      data: [
        {
          cycleId: 'c1',
          cycleName: '2026 Q3',
          startDate: '2026-07-01',
          endDate: '2026-09-30',
          status: 'archived',
          objectiveCount: '3',
          krCount: '12',
          avgScore: '0.72',
          achievementRate: '0.5',
          checkinRate: null,
          openBlockerCount: '1'
        }
      ],
      error: null
    });

    const res = await fetchCycleTrend(8, '3');

    expect(requestMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/okr/stat/trend', method: 'GET', params: { deptId: '3', limit: 8 } })
    );
    expect(res.data[0].objectiveCount).toBe(3);
    expect(res.data[0].avgScore).toBe(0.72);
    expect(res.data[0].achievementRate).toBe(0.5);
    expect(res.data[0].checkinRate).toBeNull();
    // 周期 id 是 19 位雪花号，归一名单里没有它
    expect(res.data[0].cycleId).toBe('c1');
    // status 是枚举名，靠形状判据原样穿过，不能变成 NaN
    expect(res.data[0].status).toBe('archived');
  });

  it('fetchCycleTrend：不传 limit/deptId 时不得把 undefined 发成查询参数', async () => {
    requestMock.mockResolvedValue({ data: [], error: null });

    await fetchCycleTrend();

    expect(requestMock).toHaveBeenCalledWith(expect.objectContaining({ url: '/okr/stat/trend', params: {} }));
  });

  it('fetchObjectiveTrend：objectiveId 透传，cycleWeek/checkinCount 归一，进度 null 保持 null', async () => {
    requestMock.mockResolvedValue({
      data: [
        { cycleWeek: '1', weekStart: '2026-07-01', progress: '25', checkinCount: '2' },
        { cycleWeek: '2', weekStart: '2026-07-08', progress: null, checkinCount: '0' }
      ],
      error: null
    });

    const res = await fetchObjectiveTrend('o1');

    expect(requestMock).toHaveBeenCalledWith(
      expect.objectContaining({ url: '/okr/stat/objectiveTrend', method: 'GET', params: { objectiveId: 'o1' } })
    );
    expect(res.data[0].cycleWeek).toBe(1);
    expect(res.data[0].progress).toBe(25);
    expect(res.data[1].checkinCount).toBe(0);
    expect(res.data[1].progress).toBeNull();
  });
});
