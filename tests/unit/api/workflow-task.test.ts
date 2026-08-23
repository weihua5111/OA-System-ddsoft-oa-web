/**
 * 流程任务 API 测试
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import axios from 'axios';
import {
  fetchTaskCount,
  fetchTodoTaskList,
  fetchDoneTaskList,
  fetchCcTaskList,
  fetchMyLaunchTaskList,
  fetchTaskDetail,
  fetchTaskNodeUsers,
  fetchCompleteTask,
  fetchApproveTask,
  fetchRejectTask,
  fetchReturnTask,
  fetchRejectableSteps,
  fetchTransferTask,
  fetchDelegateTask,
  fetchAddSign,
  fetchRemoveSign,
  fetchClaimTask,
  fetchUnclaimTask,
  fetchNextSteps,
  fetchWithdrawProcess,
  fetchConfirmCc,
  fetchDeleteCc
} from '@/service/api/workflow/task';

describe('流程任务 API', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios);
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchTaskCount', () => {
    it('应正确获取任务统计', async () => {
      const mockData = { todo: 5, done: 10, cc: 3 };
      mock.onGet('/workflow/task/count').reply(200, mockData);
      const result = await fetchTaskCount();
      expect(result.data.todo).toBe(5);
    });
  });

  describe('fetchTodoTaskList', () => {
    it('应正确获取待办任务列表', async () => {
      const mockData = {
        rows: [
          { id: '1', title: '待办任务1', status: 'pending' },
          { id: '2', title: '待办任务2', status: 'pending' }
        ],
        total: 2
      };
      mock.onGet('/workflow/task/todo').reply(200, mockData);
      const result = await fetchTodoTaskList();
      expect(result.data.rows).toHaveLength(2);
    });

    it('应支持查询参数', async () => {
      mock.onGet('/workflow/task/todo').reply(200, { rows: [], total: 0 });
      await fetchTodoTaskList({ keyword: '审批', pageNum: 1, pageSize: 10 });
      expect(mock.history.get[0].params.keyword).toBe('审批');
    });
  });

  describe('fetchDoneTaskList', () => {
    it('应正确获取已办任务列表', async () => {
      const mockData = {
        rows: [{ id: '1', title: '已完成', status: 'completed' }],
        total: 1
      };
      mock.onGet('/workflow/task/done').reply(200, mockData);
      const result = await fetchDoneTaskList();
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchCcTaskList', () => {
    it('应正确获取抄送任务列表', async () => {
      const mockData = {
        rows: [{ id: '1', title: '抄送我' }],
        total: 1
      };
      mock.onGet('/workflow/task/cc').reply(200, mockData);
      const result = await fetchCcTaskList();
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchMyLaunchTaskList', () => {
    it('应正确获取我发起的任务列表', async () => {
      const mockData = {
        rows: [{ id: '1', title: '我发起的' }],
        total: 1
      };
      mock.onGet('/workflow/task/my-launch').reply(200, mockData);
      const result = await fetchMyLaunchTaskList();
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchTaskDetail', () => {
    it('应正确获取任务详情', async () => {
      const mockData = {
        id: 'task1',
        title: '任务详情',
        formConfig: { fields: [] }
      };
      mock.onGet('/workflow/task/task1').reply(200, mockData);
      const result = await fetchTaskDetail('task1');
      expect(result.data.id).toBe('task1');
    });
  });

  describe('fetchTaskNodeUsers', () => {
    it('应正确获取任务节点用户', async () => {
      const mockData = [
        { userId: '1', userName: '用户1' },
        { userId: '2', userName: '用户2' }
      ];
      mock.onGet('/workflow/task/instance1/step1/users').reply(200, mockData);
      const result = await fetchTaskNodeUsers('instance1', 'step1');
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchCompleteTask', () => {
    it('应正确完成任务', async () => {
      mock.onPost('/workflow/task/complete').reply(200);
      await fetchCompleteTask({ taskId: 'task1', opinion: '同意' });
      expect(mock.history.post[0].method).toBe('post');
    });

    it('应正确传递任务数据', async () => {
      mock.onPost('/workflow/task/complete').reply(200);
      await fetchCompleteTask({ taskId: 'task1', approvalResult: 'agree' });
      expect(JSON.parse(mock.history.post[0].data).taskId).toBe('task1');
    });
  });

  describe('fetchApproveTask', () => {
    it('应正确同意任务', async () => {
      mock.onPost('/workflow/task/approve').reply(200);
      await fetchApproveTask({ taskId: 'task1', opinion: '同意' });
      expect(mock.history.post[0].url).toContain('/workflow/task/approve');
    });
  });

  describe('fetchRejectTask', () => {
    it('应正确驳回任务', async () => {
      mock.onPost('/workflow/task/reject').reply(200);
      await fetchRejectTask({ taskId: 'task1', opinion: '驳回原因' });
      expect(JSON.parse(mock.history.post[0].data).taskId).toBe('task1');
    });
  });

  describe('fetchReturnTask', () => {
    it('应正确退回任务', async () => {
      mock.onPost('/workflow/task/return').reply(200);
      await fetchReturnTask({ taskId: 'task1', targetStepId: 'step1' });
      expect(mock.history.post[0].url).toContain('/workflow/task/return');
    });
  });

  describe('fetchRejectableSteps', () => {
    it('应正确获取可退回步骤', async () => {
      const mockData = [
        { stepId: 'step1', stepName: '步骤1' },
        { stepId: 'step2', stepName: '步骤2' }
      ];
      mock.onGet('/workflow/task/task1/rejectable-steps').reply(200, mockData);
      const result = await fetchRejectableSteps('task1');
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchTransferTask', () => {
    it('应正确转派任务', async () => {
      mock.onPost('/workflow/task/transfer').reply(200);
      await fetchTransferTask({ taskId: 'task1', targetUserId: 'user2' });
      expect(JSON.parse(mock.history.post[0].data).targetUserId).toBe('user2');
    });
  });

  describe('fetchDelegateTask', () => {
    it('应正确委托任务', async () => {
      mock.onPost('/workflow/task/delegate').reply(200);
      await fetchDelegateTask({ taskId: 'task1', targetUserId: 'user2' });
      expect(mock.history.post[0].url).toContain('/workflow/task/delegate');
    });
  });

  describe('fetchAddSign', () => {
    it('应正确加签任务', async () => {
      mock.onPost('/workflow/task/add-sign').reply(200, 'signId');
      const result = await fetchAddSign({ instanceId: 'inst1', stepId: 'step1', targetUserId: 'user1' });
      expect(result.data).toBe('signId');
    });
  });

  describe('fetchRemoveSign', () => {
    it('应正确减签任务', async () => {
      mock.onPost('/workflow/task/remove-sign').reply(200, 'ok');
      await fetchRemoveSign({ taskId: 'task1', targetUserId: 'user1' });
      expect(mock.history.post[0].url).toContain('/workflow/task/remove-sign');
    });
  });

  describe('fetchClaimTask', () => {
    it('应正确签收任务', async () => {
      mock.onPost('/workflow/task/task1/claim').reply(200);
      await fetchClaimTask('task1');
      expect(mock.history.post[0].url).toContain('/workflow/task/task1/claim');
    });
  });

  describe('fetchUnclaimTask', () => {
    it('应正确取消签收任务', async () => {
      mock.onPost('/workflow/task/task1/unclaim').reply(200);
      await fetchUnclaimTask('task1');
      expect(mock.history.post[0].url).toContain('/workflow/task/task1/unclaim');
    });
  });

  describe('fetchNextSteps', () => {
    it('应正确获取下一步骤', async () => {
      const mockData = [
        { stepId: 'next1', stepName: '下一步' }
      ];
      mock.onGet('/workflow/task/task1/next-steps').reply(200, mockData);
      const result = await fetchNextSteps('task1');
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchWithdrawProcess', () => {
    it('应正确撤回流程', async () => {
      mock.onPost('/workflow/task/withdraw').reply(200);
      await fetchWithdrawProcess({ instanceId: 'inst1' });
      expect(mock.history.post[0].url).toContain('/workflow/task/withdraw');
    });
  });

  describe('fetchConfirmCc', () => {
    it('应正确确认抄送', async () => {
      mock.onPut('/workflow/task/cc/123/confirm').reply(200);
      await fetchConfirmCc(123);
      expect(mock.history.put[0].url).toContain('/workflow/task/cc/123/confirm');
    });
  });

  describe('fetchDeleteCc', () => {
    it('应正确删除抄送', async () => {
      mock.onDelete('/workflow/task/cc/123').reply(200);
      await fetchDeleteCc(123);
      expect(mock.history.delete[0].method).toBe('delete');
    });
  });
});
