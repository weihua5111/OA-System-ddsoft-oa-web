/**
 * 流程审批数据管理 API 测试
 * @description 测试 workflow/tableFlowData.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchApprovalList,
  fetchApprovalDetail,
  fetchSaveApproval,
  fetchUserOperationAuth,
  fetchAppUserOperationAuth,
  fetchUrgent,
  fetchUrgentAll,
  fetchTodoList,
  fetchDoneList,
  fetchMyApplyList,
  fetchCCList,
  fetchAllList,
  fetchOpinionUpdateRecord,
  fetchUrgeRecords,
  fetchUrgeStatus,
  FlowApprovalQuery,
  FlowApprovalData,
  SaveApprovalParams,
  UserOperationAuth,
  OpinionRecord,
  UrgeRecord,
  UrgeStatus,
} from '@/service/api/workflow/tableFlowData';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchApprovalList - 获取流程数据列表', () => {
  it('应正确返回流程数据列表', async () => {
    const mockData = {
      list: [
        { id: 'data-1', instanceId: 'inst-1', definitionId: 'def-1', stepName: '部门审批' },
        { id: 'data-2', instanceId: 'inst-2', definitionId: 'def-2', stepName: '财务审批' },
      ],
      total: 2,
      pageNum: 1,
      pageSize: 10,
    };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    const result = await fetchApprovalList({ pageNum: 1, pageSize: 10 });

    expect(result.list).toHaveLength(2);
    expect(result.total).toBe(2);
  });

  it('应支持分页参数', async () => {
    const mockData = { list: [], total: 0, pageNum: 2, pageSize: 20 };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    await fetchApprovalList({ pageNum: 2, pageSize: 20 });

    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应支持流程定义ID筛选', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    await fetchApprovalList({ definitionId: 'def-1' });

    expect(mock.history.get[0].params.definitionId).toBe('def-1');
  });

  it('应支持审批状态筛选', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    await fetchApprovalList({ approvalStatus: 0 });

    expect(mock.history.get[0].params.approvalStatus).toBe(0);
  });

  it('应支持关键词搜索', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    await fetchApprovalList({ keyword: '请假' });

    expect(mock.history.get[0].params.keyword).toBe('请假');
  });

  it('应支持日期范围筛选', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    await fetchApprovalList({ startDate: '2024-01-01', endDate: '2024-12-31' });

    expect(mock.history.get[0].params.startDate).toBe('2024-01-01');
    expect(mock.history.get[0].params.endDate).toBe('2024-12-31');
  });

  it('应处理空数据', async () => {
    const mockData = { list: [], total: 0, pageNum: 1, pageSize: 10 };
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(200, mockData);

    const result = await fetchApprovalList({});

    expect(result.list).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('应处理 500 错误', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/findList`).reply(500);

    await expect(fetchApprovalList({})).rejects.toThrow();
  });
});

describe('fetchApprovalDetail - 获取流程数据详情', () => {
  it('应正确返回流程数据详情', async () => {
    const mockData = {
      id: 'data-1',
      instanceId: 'inst-1',
      definitionId: 'def-1',
      stepName: '部门审批',
      opinion: '同意',
    };
    mock.onGet(`${BASE_URL}/tableFlowData/detail`).reply(200, mockData);

    const result = await fetchApprovalDetail('data-1', 'form-1');

    expect(result.id).toBe('data-1');
    expect(result.stepName).toBe('部门审批');
  });

  it('应传递正确的参数', async () => {
    const mockData = { id: 'data-1' };
    mock.onGet(`${BASE_URL}/tableFlowData/detail`).reply(200, mockData);

    await fetchApprovalDetail('data-1', 'form-1');

    expect(mock.history.get[0].params.dataId).toBe('data-1');
    expect(mock.history.get[0].params.formId).toBe('form-1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/detail`).reply(404);

    await expect(fetchApprovalDetail('not-exist', 'form-1')).rejects.toThrow();
  });
});

describe('fetchSaveApproval - 保存审批意见', () => {
  it('应正确保存审批意见', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/save`).reply(200, { code: 200 });

    await expect(fetchSaveApproval({
      dataId: 'data-1',
      formId: 'form-1',
      approvalResult: 'pass',
    })).resolves.toBeDefined();
  });

  it('应发送完整数据', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/save`).reply(200);

    await fetchSaveApproval({
      dataId: 'data-1',
      formId: 'form-1',
      opinion: '同意该申请',
      approvalResult: 'pass',
      approvalEnd: 1,
      urgency: 'general',
      businessTitle: '请假申请',
      businessKey: 'LEAVE-2024-001',
    });

    expect(mock.history.post[0].data).toBeDefined();
  });

  it('应处理 500 错误', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/save`).reply(500);

    await expect(fetchSaveApproval({
      dataId: 'data-1',
      formId: 'form-1',
      approvalResult: 'pass',
    })).rejects.toThrow();
  });
});

describe('fetchUserOperationAuth - 获取用户操作权限(Web)', () => {
  it('应正确返回操作权限', async () => {
    const mockData = {
      dataId: 'data-1',
      formId: 'form-1',
      canApprove: true,
      canReject: true,
      canTransfer: false,
      canDelegate: false,
    };
    mock.onGet(`${BASE_URL}/tableFlowData/getUserOperationAuth`).reply(200, mockData);

    const result = await fetchUserOperationAuth('data-1', 'form-1');

    expect(result.canApprove).toBe(true);
    expect(result.canReject).toBe(true);
  });

  it('应传递正确的参数', async () => {
    const mockData = { dataId: 'data-1', formId: 'form-1', canApprove: true };
    mock.onGet(`${BASE_URL}/tableFlowData/getUserOperationAuth`).reply(200, mockData);

    await fetchUserOperationAuth('data-1', 'form-1');

    expect(mock.history.get[0].params.dataId).toBe('data-1');
    expect(mock.history.get[0].params.formId).toBe('form-1');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/getUserOperationAuth`).reply(404);

    await expect(fetchUserOperationAuth('not-exist', 'form-1')).rejects.toThrow();
  });
});

describe('fetchAppUserOperationAuth - 获取用户操作权限(APP)', () => {
  it('应正确返回APP操作权限', async () => {
    const mockData = {
      dataId: 'data-1',
      formId: 'form-1',
      canApprove: true,
      canReject: false,
    };
    mock.onGet(`${BASE_URL}/tableFlowData/getAppUserOperationAuth`).reply(200, mockData);

    const result = await fetchAppUserOperationAuth('data-1', 'form-1');

    expect(result.canApprove).toBe(true);
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/getAppUserOperationAuth`).reply(404);

    await expect(fetchAppUserOperationAuth('not-exist', 'form-1')).rejects.toThrow();
  });
});

describe('fetchUrgent - 催办', () => {
  it('应正确发起催办', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/urgent`).reply(200, { code: 200 });

    await expect(fetchUrgent('data-1', 'form-1')).resolves.toBeDefined();
  });

  it('应支持指定催办用户', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/urgent`).reply(200);

    await fetchUrgent('data-1', 'form-1', 'user-1');

    expect(mock.history.post[0].params.userId).toBe('user-1');
  });

  it('应处理 500 错误', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/urgent`).reply(500);

    await expect(fetchUrgent('data-1', 'form-1')).rejects.toThrow();
  });
});

describe('fetchUrgentAll - 催办所有人', () => {
  it('应正确催办所有人', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/urgentAll`).reply(200, { code: 200 });

    await expect(fetchUrgentAll('data-1', 'form-1')).resolves.toBeDefined();
  });

  it('应传递正确的参数', async () => {
    mock.onPost(`${BASE_URL}/tableFlowData/urgentAll`).reply(200);

    await fetchUrgentAll('data-1', 'form-1');

    expect(mock.history.post[0].params.dataId).toBe('data-1');
    expect(mock.history.post[0].params.formId).toBe('form-1');
  });
});

describe('fetchTodoList - 获取待我审批列表', () => {
  it('应正确返回待我审批列表', async () => {
    const mockData = [
      { id: 'data-1', stepName: '部门审批', approvalStatus: 0 },
      { id: 'data-2', stepName: '财务审批', approvalStatus: 0 },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/todoList`).reply(200, mockData);

    const result = await fetchTodoList();

    expect(result).toHaveLength(2);
  });

  it('应支持关键词搜索', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/todoList`).reply(200, mockData);

    await fetchTodoList('请假');

    expect(mock.history.get[0].params.keyword).toBe('请假');
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/todoList`).reply(200, []);

    const result = await fetchTodoList();

    expect(result).toHaveLength(0);
  });
});

describe('fetchDoneList - 获取我已审批列表', () => {
  it('应正确返回我已审批列表', async () => {
    const mockData = [
      { id: 'data-1', stepName: '部门审批', approvalStatus: 1 },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/doneList`).reply(200, mockData);

    const result = await fetchDoneList();

    expect(result).toHaveLength(1);
  });

  it('应支持关键词搜索', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/doneList`).reply(200, mockData);

    await fetchDoneList('报销');

    expect(mock.history.get[0].params.keyword).toBe('报销');
  });
});

describe('fetchMyApplyList - 获取我的申请列表', () => {
  it('应正确返回我的申请列表', async () => {
    const mockData = [
      { id: 'data-1', businessTitle: '请假申请', approvalStatus: 1 },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/myApplyList`).reply(200, mockData);

    const result = await fetchMyApplyList();

    expect(result).toHaveLength(1);
  });

  it('应支持关键词搜索', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/myApplyList`).reply(200, mockData);

    await fetchMyApplyList('请假');

    expect(mock.history.get[0].params.keyword).toBe('请假');
  });
});

describe('fetchCCList - 获取抄送我的列表', () => {
  it('应正确返回抄送我的列表', async () => {
    const mockData = [
      { id: 'data-1', businessTitle: '会议通知' },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/ccList`).reply(200, mockData);

    const result = await fetchCCList();

    expect(result).toHaveLength(1);
  });

  it('应支持关键词搜索', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/ccList`).reply(200, mockData);

    await fetchCCList('会议');

    expect(mock.history.get[0].params.keyword).toBe('会议');
  });
});

describe('fetchAllList - 获取全部列表', () => {
  it('应正确返回全部列表', async () => {
    const mockData = [
      { id: 'data-1', stepName: '部门审批' },
      { id: 'data-2', stepName: '财务审批' },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/allList`).reply(200, mockData);

    const result = await fetchAllList();

    expect(result).toHaveLength(2);
  });

  it('应支持关键词搜索', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/allList`).reply(200, mockData);

    await fetchAllList('测试');

    expect(mock.history.get[0].params.keyword).toBe('测试');
  });
});

describe('fetchOpinionUpdateRecord - 获取处理意见修改记录', () => {
  it('应正确返回意见修改记录', async () => {
    const mockData = [
      { id: 'record-1', oldOpinion: '同意', newOpinion: '同意（已修改）', modifyUserName: '张三' },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/findOpinionUpdateRecord`).reply(200, mockData);

    const result = await fetchOpinionUpdateRecord('flowData-1');

    expect(result).toHaveLength(1);
    expect(result[0].modifyUserName).toBe('张三');
  });

  it('应传递正确的流程数据ID', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/findOpinionUpdateRecord`).reply(200, mockData);

    await fetchOpinionUpdateRecord('flowData-1');

    expect(mock.history.get[0].params.flowDataId).toBe('flowData-1');
  });

  it('应处理空记录', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/findOpinionUpdateRecord`).reply(200, []);

    const result = await fetchOpinionUpdateRecord('flowData-1');

    expect(result).toHaveLength(0);
  });
});

describe('fetchUrgeRecords - 获取催办记录', () => {
  it('应正确返回催办记录', async () => {
    const mockData = [
      { id: 'urge-1', operatorName: '张三', urgedUserName: '李四', urgeType: 'single' },
    ];
    mock.onGet(`${BASE_URL}/tableFlowData/urgeRecords`).reply(200, mockData);

    const result = await fetchUrgeRecords('data-1');

    expect(result).toHaveLength(1);
    expect(result[0].operatorName).toBe('张三');
  });

  it('应传递正确的数据ID', async () => {
    const mockData = [];
    mock.onGet(`${BASE_URL}/tableFlowData/urgeRecords`).reply(200, mockData);

    await fetchUrgeRecords('data-1');

    expect(mock.history.get[0].params.dataId).toBe('data-1');
  });

  it('应处理空记录', async () => {
    mock.onGet(`${BASE_URL}/tableFlowData/urgeRecords`).reply(200, []);

    const result = await fetchUrgeRecords('data-1');

    expect(result).toHaveLength(0);
  });
});

describe('fetchUrgeStatus - 获取催办状态', () => {
  it('应正确返回催办状态', async () => {
    const mockData = {
      canUrge: true,
      remainTime: 3600,
      remainTimeText: '1小时',
    };
    mock.onGet(`${BASE_URL}/tableFlowData/urgeStatus`).reply(200, mockData);

    const result = await fetchUrgeStatus('data-1');

    expect(result.canUrge).toBe(true);
    expect(result.remainTime).toBe(3600);
  });

  it('应传递正确的数据ID', async () => {
    const mockData = { canUrge: false, remainTime: 0, remainTimeText: '' };
    mock.onGet(`${BASE_URL}/tableFlowData/urgeStatus`).reply(200, mockData);

    await fetchUrgeStatus('data-1');

    expect(mock.history.get[0].params.dataId).toBe('data-1');
  });

  it('应处理不可催办状态', async () => {
    const mockData = {
      canUrge: false,
      remainTime: 0,
      remainTimeText: '不可催办',
    };
    mock.onGet(`${BASE_URL}/tableFlowData/urgeStatus`).reply(200, mockData);

    const result = await fetchUrgeStatus('data-1');

    expect(result.canUrge).toBe(false);
  });
});
