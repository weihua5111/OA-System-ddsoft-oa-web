/**
 * 20261109-chenweihua：/app-admin「关联流程」下拉的数据源契约回归。
 *
 * 修复前 fetchGetFlowList 打的是 /workflow/task/all（个人任务实例五路并集），
 * 返回体字段为 taskId/instId/procKey，页面却按 id/name/modelid 取值 ——
 * 下拉恒为空，首屏还白付一次五路并集重查询。
 * fetchGetFlowStepList 走的 /process/getProcStepList 在现后端已 404。
 *
 * 只锁 API 层的 URL / 参数 / 返回形状，不依赖真实后端。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchGetFlowList, fetchGetFlowStepList } from '@/service/api/system/app-admin';

function flat<T>(data: T) {
  return { data, error: null, response: {} as never };
}

const { requestMock } = vi.hoisted(() => ({ requestMock: vi.fn() }));
vi.mock('@/service/request', () => ({ request: requestMock }));

beforeEach(() => {
  requestMock.mockReset();
});

describe('fetchGetFlowList —— 必须取流程定义而非个人任务实例', () => {
  it('打已发布流程定义接口，且分页带上限（禁止全表拉取）', async () => {
    requestMock.mockResolvedValue(flat({ list: [], total: 0 }));

    await fetchGetFlowList();

    const config = requestMock.mock.calls[0][0];
    expect(config.url).toBe('/workflow/definition/published');
    expect(config.method).toBe('get');
    expect(config.params.pageNum).toBe(1);
    expect(config.params.pageSize).toBeGreaterThan(0);
    expect(config.params.pageSize).toBeLessThanOrEqual(1000);
    expect(config.url).not.toContain('/task/all');
  });

  it('把 { list } 适配成页面期望的 { data: [{ id, name, modelid }] }', async () => {
    requestMock.mockResolvedValue(
      flat({
        list: [
          { id: '2117267713747210242', name: '测试流程', key: 'model_1ae5c15f6d494001' },
          { id: '2117267713747210243', name: '请假流程', key: 'model_abc' }
        ],
        total: 2
      })
    );

    const res = await fetchGetFlowList();

    // 页面里是 flowRes.value.data，flat 包装必须保留
    expect(res).toHaveProperty('error');
    expect(res.data).toEqual([
      { id: '2117267713747210242', name: '测试流程', modelid: 'model_1ae5c15f6d494001' },
      { id: '2117267713747210243', name: '请假流程', modelid: 'model_abc' }
    ]);
  });

  it('响应体为空/缺 list 时返回空数组，不抛异常', async () => {
    requestMock.mockResolvedValue(flat(null));
    await expect(fetchGetFlowList()).resolves.toMatchObject({ data: [] });
  });
});

describe('fetchGetFlowStepList —— 必须走现存的轻量步骤接口', () => {
  it('打 /workflow/model/steps/{id} 且关闭 stepSets 快照', async () => {
    requestMock.mockResolvedValue(flat({ steps: [] }));

    await fetchGetFlowStepList('2117267713747210242');

    const config = requestMock.mock.calls[0][0];
    expect(config.url).toBe('/workflow/model/steps/2117267713747210242');
    expect(config.method).toBe('get');
    expect(config.params).toMatchObject({ includeStepSets: false });
    expect(config.url).not.toContain('/process/getProcStepList');
  });

  it('把 { steps: [{ key, label }] } 适配成页面期望的 { stepId, stepName }', async () => {
    requestMock.mockResolvedValue(
      flat({
        steps: [
          { key: 'Activity_1t4e43w', label: '申请' },
          { key: 'Activity_1tjbncb', label: '部门审核' }
        ]
      })
    );

    const res = await fetchGetFlowStepList('2117267713747210242');

    expect(res.data).toEqual([
      { stepId: 'Activity_1t4e43w', stepName: '申请' },
      { stepId: 'Activity_1tjbncb', stepName: '部门审核' }
    ]);
  });

  it('响应体为空时返回空数组', async () => {
    requestMock.mockResolvedValue(flat(null));
    await expect(fetchGetFlowStepList('x')).resolves.toMatchObject({ data: [] });
  });
});
