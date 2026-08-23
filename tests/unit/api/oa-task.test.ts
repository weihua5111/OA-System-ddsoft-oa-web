/**
 * OA任务管理 API 测试
 * @description 测试 oa/task.ts 中的任务管理 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchTaskList,
  fetchTaskDetail,
  fetchTaskCreate,
  fetchTaskUpdate,
  fetchTaskDelete,
  fetchTaskFinish,
  fetchTaskPause,
  fetchTaskResume,
  fetchTaskStart,
} from '@/service/api/oa/task';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchTaskList - 获取任务列表', () => {
  it('should return task list with pagination', async () => {
    const mockData = {
      rows: [
        { id: 'task-1', title: '任务1', status: '1' },
        { id: 'task-2', title: '任务2', status: '2' },
      ],
      total: 10,
    };
    mock.onGet(`${BASE_URL}/oa/task/list`).reply(200, mockData);

    const result = await fetchTaskList({ pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(10);
  });

  it('should pass default pagination params', async () => {
    mock.onGet(`${BASE_URL}/oa/task/list`).reply(200, { rows: [], total: 0 });

    await fetchTaskList();
    expect(mock.history.get[0].params.pageNo).toBe(1);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('should pass custom search params', async () => {
    mock.onGet(`${BASE_URL}/oa/task/list`).reply(200, { rows: [], total: 0 });

    await fetchTaskList({ title: '测试任务', status: '1' });
    expect(mock.history.get[0].params.title).toBe('测试任务');
    expect(mock.history.get[0].params.status).toBe('1');
  });
});

describe('fetchTaskDetail - 获取任务详情', () => {
  it('should return task detail by id', async () => {
    const mockData = {
      id: 'task-1',
      title: '任务详情',
      content: '这是任务内容',
      priority: 'high',
    };
    mock.onGet(`${BASE_URL}/oa/task/detail/task-1`).reply(200, mockData);

    const result = await fetchTaskDetail('task-1');
    expect(result.data.title).toBe('任务详情');
    expect(result.data.priority).toBe('high');
  });

  it('should handle numeric task id', async () => {
    const mockData = { id: '1', title: '数字ID任务' };
    mock.onGet(`${BASE_URL}/oa/task/detail/1`).reply(200, mockData);

    const result = await fetchTaskDetail('1');
    expect(result.data.title).toBe('数字ID任务');
  });
});

describe('fetchTaskCreate - 创建任务', () => {
  it('should create task successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/task/create`).reply(200, 'new-task-id');

    const data = { title: '新任务', content: '任务内容' };
    const result = await fetchTaskCreate(data);
    expect(result.data).toBe('new-task-id');
  });

  it('should send correct task data', async () => {
    mock.onPost(`${BASE_URL}/oa/task/create`).reply(200, 'created');

    const data = {
      title: '测试任务',
      priority: 'high',
      executorId: 'user-1',
    };
    await fetchTaskCreate(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should handle create with parent task', async () => {
    mock.onPost(`${BASE_URL}/oa/task/create`).reply(200, 'sub-task-id');

    const data = { title: '子任务', parentId: 'parent-1' };
    const result = await fetchTaskCreate(data);
    expect(result.data).toBe('sub-task-id');
  });
});

describe('fetchTaskUpdate - 更新任务', () => {
  it('should update task successfully', async () => {
    mock.onPut(`${BASE_URL}/oa/task/update/task-1`).reply(200);

    const data = { title: '已更新任务', status: '2' };
    const result = await fetchTaskUpdate('task-1', data);
    expect(result).toBeDefined();
  });

  it('should send update data with correct id', async () => {
    mock.onPut(`${BASE_URL}/oa/task/update/task-2`).reply(200);

    const data = { title: '修改标题' };
    await fetchTaskUpdate('task-2', data);
    expect(mock.history.put[0].url).toContain('/oa/task/update/task-2');
  });

  it('should support partial update', async () => {
    mock.onPut(`${BASE_URL}/oa/task/update/task-1`).reply(200);

    const data = { status: 'completed' };
    await fetchTaskUpdate('task-1', data);
    expect(mock.history.put[0].data).toContain('status');
  });
});

describe('fetchTaskDelete - 删除任务', () => {
  it('should delete task successfully', async () => {
    mock.onDelete(`${BASE_URL}/oa/task/delete/task-1`).reply(200);

    const result = await fetchTaskDelete('task-1');
    expect(result).toBeDefined();
  });

  it('should send correct task id in url', async () => {
    mock.onDelete(`${BASE_URL}/oa/task/delete/task-2`).reply(200);

    await fetchTaskDelete('task-2');
    expect(mock.history.delete[0].url).toContain('/oa/task/delete/task-2');
  });

  it('should handle numeric id', async () => {
    mock.onDelete(`${BASE_URL}/oa/task/delete/123`).reply(200);

    await fetchTaskDelete('123');
    expect(mock.history.delete[0].url).toBe(`${BASE_URL}/oa/task/delete/123`);
  });
});

describe('fetchTaskFinish - 完成任务', () => {
  it('should finish task successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/task/finish`).reply(200);

    const result = await fetchTaskFinish('task-1');
    expect(result).toBeDefined();
  });

  it('should pass task id as param', async () => {
    mock.onPost(`${BASE_URL}/oa/task/finish`).reply(200);

    await fetchTaskFinish('task-1');
    expect(mock.history.post[0].params.id).toBe('task-1');
  });

  it('should handle finish with comment', async () => {
    mock.onPost(`${BASE_URL}/oa/task/finish`).reply(200);

    await fetchTaskFinish('task-2');
    expect(mock.history.post[0].params.id).toBe('task-2');
  });
});

describe('fetchTaskPause - 暂停任务', () => {
  it('should pause task successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/task/pause`).reply(200);

    const result = await fetchTaskPause('task-1');
    expect(result).toBeDefined();
  });

  it('should pass correct task id', async () => {
    mock.onPost(`${BASE_URL}/oa/task/pause`).reply(200);

    await fetchTaskPause('task-1');
    expect(mock.history.post[0].params.id).toBe('task-1');
  });
});

describe('fetchTaskResume - 恢复任务', () => {
  it('should resume task successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/task/resume`).reply(200);

    const result = await fetchTaskResume('task-1');
    expect(result).toBeDefined();
  });

  it('should pass correct task id', async () => {
    mock.onPost(`${BASE_URL}/oa/task/resume`).reply(200);

    await fetchTaskResume('task-1');
    expect(mock.history.post[0].params.id).toBe('task-1');
  });
});

describe('fetchTaskStart - 开始任务', () => {
  it('should start task successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/task/start`).reply(200);

    const result = await fetchTaskStart('task-1');
    expect(result).toBeDefined();
  });

  it('should pass task id as param', async () => {
    mock.onPost(`${BASE_URL}/oa/task/start`).reply(200);

    await fetchTaskStart('task-1');
    expect(mock.history.post[0].params.id).toBe('task-1');
  });
});
