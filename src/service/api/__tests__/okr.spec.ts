/**
 * OKR 服务层（src/service/api/okr.ts）单测。
 *
 * 历史背景：本文件早期版本面向已下线的 mock service 层（假数据数组、fetchAllTaskLinks、
 * calcProgress 旧名、无参 fetchRadarData/fetchObjectiveTree 等），契约演进后整体失配。
 * 现按当前真实出口重写，钉住三类契约：
 * 1. 红线纯函数 calcProgressPercent / isTaskDoneButKrUnmet（与 views/okr/utils/score.ts 同实现）；
 * 2. request 被 mock：只验证扁平信封解包、URL/参数/请求体拼装，不打真实网络；
 * 3. 失败信封 { data:null, error } 由 call() 转成 reject，不回退假数据。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import * as okrApi from '@/service/api/okr';
import { calcProgressPercent, isTaskDoneButKrUnmet } from '@/views/okr/utils/score';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

interface MockRequestConfig {
  url: string;
  method: string;
  params?: Record<string, unknown>;
  data?: unknown;
}

/** 模拟 createFlatRequest 成功时的扁平返回（transform 后 data 即业务载荷） */
function mockFlat<T>(data: T) {
  mockRequest.mockResolvedValueOnce({ data, error: null } as never);
}

function lastConfig(): MockRequestConfig {
  const calls = mockRequest.mock.calls;
  return calls[calls.length - 1][0] as MockRequestConfig;
}

beforeEach(() => {
  mockRequest.mockReset();
});

describe('OKR 红线纯函数：进度计算与「任务全完成但 KR 未达标」判定', () => {
  it('calcProgressPercent：正向 KR 按起止/当前值计算并夹在 0-100', () => {
    expect(calcProgressPercent({ start: 0, target: 100, current: 50 })).toBe(50);
    expect(calcProgressPercent({ start: 0, target: 100, current: 200 })).toBe(100);
    expect(calcProgressPercent({ start: 0, target: 100, current: -10 })).toBe(0);
  });

  it('calcProgressPercent：逆向 KR 分子分母同时取反；分母为 0 或缺失返回 0', () => {
    expect(calcProgressPercent({ start: 100, target: 0, current: 50, direction: 'decrease' })).toBe(50);
    expect(calcProgressPercent({ start: 100, target: 100, current: 50 })).toBe(0);
    expect(calcProgressPercent({ start: 0, target: 100, current: Number.NaN })).toBe(0);
  });

  it('isTaskDoneButKrUnmet：关联任务全部 ≥100 且 KR 进度 <100 才命中', () => {
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 100], krProgress: 80 })).toBe(true);
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 90], krProgress: 80 })).toBe(false);
    expect(isTaskDoneButKrUnmet({ taskProgressList: [100, 100], krProgress: 100 })).toBe(false);
    expect(isTaskDoneButKrUnmet({ taskProgressList: [], krProgress: 80 })).toBe(false);
  });

  it('按 KR 聚合任务进度后，只有全完成且未达标的 KR 进入冲突集合（v3.1 §2 红线）', () => {
    const progressByKr = new Map<string, number[]>([
      ['kr-conflict', [100, 100]],
      ['kr-partial', [100, 60]],
      ['kr-done', [100, 100]]
    ]);
    const krProgress = new Map<string, number>([
      ['kr-conflict', 72],
      ['kr-partial', 40],
      ['kr-done', 100]
    ]);

    const conflicting = [...progressByKr.entries()]
      .filter(([krId, list]) => isTaskDoneButKrUnmet({ taskProgressList: list, krProgress: krProgress.get(krId) ?? 0 }))
      .map(([krId]) => krId);

    expect(conflicting).toEqual(['kr-conflict']);
  });
});

describe('okr 服务层：扁平信封解包与请求拼装', () => {
  it('fetchTeams：GET /okr/team/list，裸数组原样进入 ApiResult.data', async () => {
    mockFlat([{ id: 'd1', name: '研发中心' }]);
    const res = await okrApi.fetchTeams();

    expect(res.code).toBe(200);
    expect(res.data).toHaveLength(1);
    expect(res.data[0].id).toBe('d1');
    expect(lastConfig()).toMatchObject({ url: '/okr/team/list', method: 'GET' });
  });

  it('fetchCycles：GET /okr/cycle/list 无参', async () => {
    mockFlat([{ id: 'c1', name: '2026 Q4' }]);
    const res = await okrApi.fetchCycles();

    expect(res.data[0].id).toBe('c1');
    expect(lastConfig().url).toBe('/okr/cycle/list');
  });

  it('fetchObjectiveTree：必传 cycleId 并作为 query 下发（后端返回平铺数组）', async () => {
    mockFlat([{ id: 'o1', parentId: '0' }]);
    const res = await okrApi.fetchObjectiveTree('c1');

    expect(res.data[0].parentId).toBe('0');
    expect(lastConfig()).toMatchObject({ url: '/okr/goal/tree', method: 'GET', params: { cycleId: 'c1' } });
  });

  it('fetchKeyResultPage：分页参数透传，空值参数被剔除', async () => {
    mockFlat({ total: 1, rows: [], pageNum: 1, pageSize: 5 });
    await okrApi.fetchKeyResultPage({ pageNum: 1, pageSize: 5, keyword: '' });

    expect(lastConfig().params).toEqual({ pageNum: 1, pageSize: 5 });
  });

  it('阻塞：fetchBlockersByKr 走路径参数；fetchOpenBlockers 走 query', async () => {
    mockFlat([]);
    await okrApi.fetchBlockersByKr('kr1');
    expect(lastConfig().url).toBe('/okr/blocker/list/kr1');

    mockFlat([]);
    await okrApi.fetchOpenBlockers('c1', 'd1');
    expect(lastConfig()).toMatchObject({ url: '/okr/blocker/open', params: { cycleId: 'c1', deptId: 'd1' } });
  });

  it('任务关联：fetchLinkedTasks 路径参数；fetchTaskLinksByTask 走 taskId query', async () => {
    mockFlat([{ taskId: 't1', progress: 100 }]);
    const linked = await okrApi.fetchLinkedTasks('kr1');
    expect(linked.data[0].taskId).toBe('t1');
    expect(lastConfig().url).toBe('/okr/link/tasks/kr1');

    mockFlat([]);
    await okrApi.fetchTaskLinksByTask('t1');
    expect(lastConfig()).toMatchObject({ url: '/okr/link/keyResults', params: { taskId: 't1' } });
  });

  it('统计：雷达维度/达成分布的数字字符串归一，summary 原样透传', async () => {
    mockFlat({ dimensions: { achievementRate: '0.6', progressRate: '0.8' } });
    const radar = await okrApi.fetchRadarData('c1');
    expect(radar.data.dimensions.achievementRate).toBe(0.6);
    expect(radar.data.dimensions.progressRate).toBe(0.8);
    expect(lastConfig().params).toEqual({ cycleId: 'c1' });

    mockFlat({ onTrack: '3', atRisk: '1' });
    const dist = await okrApi.fetchDistribution('c1');
    expect(dist.data.onTrack).toBe(3);

    mockFlat({ objectiveCount: 10, krCount: 24 });
    const summary = await okrApi.fetchSummary('c1');
    expect(summary.data.objectiveCount).toBe(10);
  });

  it('createCycle：POST body 为 cmd 本身（不是裸 undefined）', async () => {
    const cmd = { cycleName: '2026 Q4' } as unknown as Parameters<typeof okrApi.createCycle>[0];
    mockFlat('new-id');
    const res = await okrApi.createCycle(cmd);

    expect(res.data).toBe('new-id');
    const config = lastConfig();
    expect(config.method).toBe('POST');
    expect(config.url).toBe('/okr/cycle');
    expect(config.data).toBe(cmd);
  });

  it('R 外壳（code/msg/data）：msg 归一为 message，data 取内层', async () => {
    mockFlat({ code: 0, msg: 'ok', data: { id: 'o1' } });
    const res = await okrApi.fetchObjectiveById('o1');

    expect(res.code).toBe(0);
    expect(res.message).toBe('ok');
    expect(res.data.id).toBe('o1');
  });

  it('失败信封：error 非空时 call() reject，不返回假数据', async () => {
    mockRequest.mockResolvedValueOnce({ data: null, error: new Error('boom') } as never);
    await expect(okrApi.fetchTeams()).rejects.toThrow('boom');
  });
});
