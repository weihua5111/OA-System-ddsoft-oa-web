/**
 * 流程实例 API 测试
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import axios from 'axios';
import {
  fetchInstanceList,
  fetchMyApplyList,
  fetchFlowProfile,
  fetchInstanceDetail,
  fetchStartInstance,
  fetchWithdrawInstance,
  fetchCancelInstance,
  fetchDeleteInstance,
  fetchTimeline,
  fetchUrgeInstance,
  fetchSuspendInstance,
  fetchActivateInstance,
  fetchTerminateInstance,
  fetchInstanceTrace,
  fetchUpdateWorkName,
  fetchUpdateUrgency,
  fetchFavoriteInstance,
  fetchUnfavoriteInstance,
  fetchInstanceData,
  fetchRunningInstanceList
} from '@/service/api/workflow/instance';

describe('流程实例 API', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchInstanceList', () => {
    it('应正确获取流程实例列表', async () => {
      const mockData = {
        rows: [
          { id: '1', title: '实例1', status: 1 },
          { id: '2', title: '实例2', status: 2 }
        ],
        total: 2
      };
      mock.onGet('/workflow/instance/page').reply(200, mockData);
      const result = await fetchInstanceList();
      expect(result.data.rows).toHaveLength(2);
    });

    it('应支持查询参数', async () => {
      mock.onGet('/workflow/instance/page').reply(200, { rows: [], total: 0 });
      await fetchInstanceList({ definitionId: 'def1', status: '1' });
      expect(mock.history.get[0].params.definitionId).toBe('def1');
    });
  });

  describe('fetchMyApplyList', () => {
    it('应正确获取我的申请列表', async () => {
      const mockData = {
        rows: [{ id: '1', title: '我的申请' }],
        total: 1
      };
      mock.onGet('/workflow/instance/my-apply').reply(200, mockData);
      const result = await fetchMyApplyList();
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchFlowProfile', () => {
    it('应正确获取流程概况', async () => {
      const mockData = { id: 'inst1', steps: [], form: {} };
      mock.onGet('/workflow/instance/inst1/profile').reply(200, mockData);
      const result = await fetchFlowProfile('inst1');
      expect(result.data.id).toBe('inst1');
    });

    it('应支持taskId参数', async () => {
      mock.onGet('/workflow/instance/inst1/profile').reply(200, {});
      await fetchFlowProfile('inst1', 'task1');
      expect(mock.history.get[0].params.taskId).toBe('task1');
    });
  });

  describe('fetchInstanceDetail', () => {
    it('应正确获取流程实例详情', async () => {
      const mockData = { id: 'inst1', title: '详情' };
      mock.onGet('/workflow/instance/inst1').reply(200, mockData);
      const result = await fetchInstanceDetail('inst1');
      expect(result.data.id).toBe('inst1');
    });
  });

  describe('fetchStartInstance', () => {
    it('应正确启动流程', async () => {
      const mockData = { instanceId: 'newInst', taskId: 'task1' };
      mock.onPost('/workflow/instance/start').reply(200, mockData);
      const result = await fetchStartInstance({ definitionId: 'def1', title: '新实例' });
      expect(result.data.instanceId).toBe('newInst');
    });

    it('应正确传递启动参数', async () => {
      mock.onPost('/workflow/instance/start').reply(200, {});
      await fetchStartInstance({ definitionId: 'def1', urgency: 'high' });
      expect(JSON.parse(mock.history.post[0].data).urgency).toBe('high');
    });
  });

  describe('fetchWithdrawInstance', () => {
    it('应正确撤回流程', async () => {
      mock.onPost('/workflow/instance/withdraw').reply(200);
      await fetchWithdrawInstance({ instanceId: 'inst1' });
      expect(mock.history.post[0].url).toContain('/workflow/instance/withdraw');
    });
  });

  describe('fetchCancelInstance', () => {
    it('应正确取消流程', async () => {
      mock.onDelete('/workflow/instance/inst1/cancel').reply(200);
      await fetchCancelInstance('inst1', '取消原因');
      expect(JSON.parse(mock.history.delete[0].data).reason).toBe('取消原因');
    });
  });

  describe('fetchDeleteInstance', () => {
    it('应正确删除流程实例', async () => {
      mock.onDelete('/workflow/instance/inst1').reply(200);
      await fetchDeleteInstance('inst1');
      expect(mock.history.delete[0].url).toContain('/workflow/instance/inst1');
    });
  });

  describe('fetchTimeline', () => {
    it('应正确获取流程时间线', async () => {
      const mockData = [
        { stepKey: 'step1', stepName: '步骤1', status: 'completed' }
      ];
      mock.onGet('/workflow/instance/inst1/timeline').reply(200, mockData);
      const result = await fetchTimeline('inst1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchUrgeInstance', () => {
    it('应正确催办流程', async () => {
      mock.onPost('/workflow/instance/urge').reply(200);
      await fetchUrgeInstance({ instanceId: 'inst1', message: '请尽快处理' });
      expect(mock.history.post[0].url).toContain('/workflow/instance/urge');
    });
  });

  describe('fetchSuspendInstance', () => {
    it('应正确挂起流程实例', async () => {
      mock.onPut('/workflow/instance/inst1/suspend').reply(200);
      await fetchSuspendInstance('inst1');
      expect(mock.history.put[0].url).toContain('/workflow/instance/inst1/suspend');
    });
  });

  describe('fetchActivateInstance', () => {
    it('应正确激活流程实例', async () => {
      mock.onPut('/workflow/instance/inst1/activate').reply(200);
      await fetchActivateInstance('inst1');
      expect(mock.history.put[0].url).toContain('/workflow/instance/inst1/activate');
    });
  });

  describe('fetchTerminateInstance', () => {
    it('应正确终止流程实例', async () => {
      mock.onPost('/workflow/instance/inst1/terminate').reply(200);
      await fetchTerminateInstance('inst1', '终止原因');
      expect(JSON.parse(mock.history.post[0].data).reason).toBe('终止原因');
    });
  });

  describe('fetchInstanceTrace', () => {
    it('应正确获取流程追溯信息', async () => {
      const mockData = [
        { stepKey: 'step1', status: 'completed' as const }
      ];
      mock.onGet('/workflow/instance/inst1/trace').reply(200, mockData);
      const result = await fetchInstanceTrace('inst1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchUpdateWorkName', () => {
    it('应正确更新工作名称', async () => {
      mock.onPut('/workflow/instance/inst1/workName').reply(200);
      await fetchUpdateWorkName('inst1', '新名称');
      expect(mock.history.put[0].params.workName).toBe('新名称');
    });
  });

  describe('fetchUpdateUrgency', () => {
    it('应正确更新紧急程度', async () => {
      mock.onPut('/workflow/instance/inst1/urgency').reply(200);
      await fetchUpdateUrgency('inst1', 'high');
      expect(mock.history.put[0].params.urgency).toBe('high');
    });
  });

  describe('fetchFavoriteInstance', () => {
    it('应正确收藏流程实例', async () => {
      mock.onPost('/workflow/instance/inst1/favorite').reply(200);
      await fetchFavoriteInstance('inst1');
      expect(mock.history.post[0].url).toContain('/workflow/instance/inst1/favorite');
    });
  });

  describe('fetchUnfavoriteInstance', () => {
    it('应正确取消收藏流程实例', async () => {
      mock.onDelete('/workflow/instance/inst1/favorite').reply(200);
      await fetchUnfavoriteInstance('inst1');
      expect(mock.history.delete[0].url).toContain('/workflow/instance/inst1/favorite');
    });
  });

  describe('fetchInstanceData', () => {
    it('应正确获取流程实例数据', async () => {
      const mockData = { field1: 'value1' };
      mock.onGet('/workflow/instance/inst1/data').reply(200, mockData);
      const result = await fetchInstanceData({ instId: 'inst1' });
      expect(result.data.field1).toBe('value1');
    });
  });

  describe('fetchRunningInstanceList', () => {
    it('应正确获取运行中的实例列表', async () => {
      const mockData = {
        rows: [{ id: '1', status: 'running' }],
        total: 1
      };
      mock.onGet('/workflow/monitor/running').reply(200, mockData);
      const result = await fetchRunningInstanceList();
      expect(result.data.rows).toHaveLength(1);
    });
  });
});
