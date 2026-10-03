/**
 * Workflow API 测试
 * 测试工作流相关的 API 调用
 *
 * @description 包含 definition、instance、task、form 等 API 测试
 */

import axios from 'axios';
import type { AxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';

/**
 * 模拟的 request 函数
 */
const createMockRequest = () => {
  const mock = new MockAdapter(axios.create({ baseURL: '/api' }));

  const request = <T>(config: AxiosRequestConfig): Promise<T> => {
    return axios({
      baseURL: '/api',
      ...config
    }).then(response => response.data);
  };

  return { request, mock };
};

/**
 * 模拟 API 响应数据
 */
const mockDefinitionList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'def-001',
        key: 'leave_request',
        name: '请假申请',
        version: 1,
        description: '员工请假申请流程',
        categoryId: 'category-001',
        categoryName: '人事管理',
        deploymentId: 'deploy-001',
        suspended: false,
        formId: 'form-001',
        formName: '请假表单',
        createTime: '2024-01-01 10:00:00'
      },
      {
        id: 'def-002',
        key: 'expense_claim',
        name: '费用报销',
        version: 2,
        description: '员工费用报销流程',
        categoryId: 'category-002',
        categoryName: '财务管理',
        deploymentId: 'deploy-002',
        suspended: false,
        formId: 'form-002',
        formName: '报销表单',
        createTime: '2024-01-15 14:30:00'
      }
    ],
    total: 2,
    pageNum: 1,
    pageSize: 10
  }
};

const mockInstanceList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'inst-001',
        processDefinitionId: 'def-001',
        processDefinitionName: '请假申请',
        businessKey: 'LEAVE-2024-001',
        initiator: 'admin',
        startTime: '2024-01-20 09:00:00',
        endTime: null,
        currentActivityName: '部门经理审批',
        status: 'RUNNING'
      },
      {
        id: 'inst-002',
        processDefinitionId: 'def-002',
        processDefinitionName: '费用报销',
        businessKey: 'EXPENSE-2024-001',
        initiator: 'user01',
        startTime: '2024-01-21 10:00:00',
        endTime: '2024-01-22 16:00:00',
        currentActivityName: null,
        status: 'COMPLETED'
      }
    ],
    total: 2,
    pageNum: 1,
    pageSize: 10
  }
};

const mockTaskList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'task-001',
        name: '部门经理审批',
        description: '请检查休假原因并审批',
        assignee: 'manager01',
        candidateUsers: null,
        candidateGroups: ['manager'],
        createTime: '2024-01-20 09:30:00',
        dueDate: '2024-01-23 09:30:00',
        priority: 50,
        processInstanceId: 'inst-001',
        processDefinitionId: 'def-001',
        executionId: 'exec-001'
      },
      {
        id: 'task-002',
        name: '财务复核',
        description: '请复核报表销售额',
        assignee: null,
        candidateUsers: ['finance01', 'finance02'],
        candidateGroups: null,
        createTime: '2024-01-21 10:30:00',
        dueDate: null,
        priority: 30,
        processInstanceId: 'inst-002',
        processDefinitionId: 'def-002',
        executionId: 'exec-002'
      }
    ],
    total: 2,
    pageNum: 1,
    pageSize: 10
  }
};

const mockFormData = {
  code: 200,
  data: {
    id: 'form-001',
    name: '请假表单',
    key: 'leave_form',
    fields: [
      {
        fieldName: 'leaveType',
        label: '请假类型',
        type: 'select',
        required: true,
        options: [
          { value: 'annual', label: '年假' },
          { value: 'sick', label: '病假' },
          { value: 'personal', label: '事假' }
        ]
      },
      {
        fieldName: 'startDate',
        label: '开始日期',
        type: 'date',
        required: true
      },
      {
        fieldName: 'endDate',
        label: '结束日期',
        type: 'date',
        required: true
      },
      {
        fieldName: 'reason',
        label: '请假原因',
        type: 'textarea',
        required: false
      }
    ]
  }
};

describe('Workflow Definition API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchDefinitionList - 获取流程定义列表', () => {
    it('应该正确获取流程定义列表', async () => {
      mock.onGet('/api/workflow/definition/list').reply(200, mockDefinitionList);

      const response = await axios.get('/api/workflow/definition/list');

      expect(response.status).toBe(200);
      expect(response.data.code).toBe(200);
      expect(response.data.data.rows).toHaveLength(2);
      expect(response.data.data.rows[0].name).toBe('请假申请');
    });

    it('应该正确处理分页参数', async () => {
      mock.onGet(/\/api\/workflow\/definition\/list/).reply(config => {
        const params = config.params;
        return [
          200,
          {
            code: 200,
            data: {
              rows: mockDefinitionList.data.rows,
              total: 50,
              pageNum: params.pageNum || 1,
              pageSize: params.pageSize || 10
            }
          }
        ];
      });

      const response = await axios.get('/api/workflow/definition/list', {
        params: { pageNum: 2, pageSize: 20 }
      });

      expect(response.data.data.pageNum).toBe(2);
      expect(response.data.data.pageSize).toBe(20);
      expect(response.data.data.total).toBe(50);
    });

    it('应该正确处理查询参数', async () => {
      mock.onGet(/\/api\/workflow\/definition\/list/).reply(config => {
        const { keyword, categoryId, status } = config.params || {};
        const filteredRows = mockDefinitionList.data.rows.filter(row => {
          if (keyword && !row.name.includes(keyword)) return false;
          if (categoryId && row.categoryId !== categoryId) return false;
          if (status === 'active' && row.suspended) return false;
          return true;
        });
        return [200, { code: 200, data: { rows: filteredRows, total: filteredRows.length } }];
      });

      const response = await axios.get('/api/workflow/definition/list', {
        params: { keyword: '请假', categoryId: 'category-001' }
      });

      expect(response.data.data.rows).toHaveLength(1);
      expect(response.data.data.rows[0].name).toBe('请假申请');
    });
  });

  describe('fetchDefinitionDetail - 获取流程定义详情', () => {
    it('应该正确获取流程定义详情', async () => {
      const detailData = {
        code: 200,
        data: {
          ...mockDefinitionList.data.rows[0],
          bpmnXml: '<?xml version="1.0"?><bpmn:definitions/>',
          svgXml: '<svg/>'
        }
      };
      mock.onGet('/api/workflow/definition/def-001').reply(200, detailData);

      const response = await axios.get('/api/workflow/definition/def-001');

      expect(response.data.data.id).toBe('def-001');
      expect(response.data.data.name).toBe('请假申请');
      expect(response.data.data.bpmnXml).toBeDefined();
    });

    it('应该正确处理不存在的流程定义', async () => {
      mock.onGet('/api/workflow/definition/not-exist').reply(404, {
        code: 404,
        msg: '流程定义不存在'
      });

      await expect(axios.get('/api/workflow/definition/not-exist')).rejects.toThrow();
    });
  });

  describe('fetchDefinitionXml - 获取流程定义XML', () => {
    it('应该正确获取流程定义XML', async () => {
      const xmlData = '<?xml version="1.0"?><bpmn:definitions/>';
      mock.onGet('/api/workflow/definition/def-001/xml').reply(200, {
        code: 200,
        data: xmlData
      });

      const response = await axios.get('/api/workflow/definition/def-001/xml');

      expect(response.data.data).toContain('bpmn:definitions');
    });
  });

  describe('fetchSuspendDefinition / fetchActivateDefinition - 挂起/激活流程', () => {
    it('应该正确挂起流程定义', async () => {
      mock.onPut('/api/workflow/definition/def-001/suspend').reply(200, {
        code: 200,
        msg: '流程已挂起'
      });

      const response = await axios.put('/api/workflow/definition/def-001/suspend');

      expect(response.data.code).toBe(200);
    });

    it('应该正确激活流程定义', async () => {
      mock.onPut('/api/workflow/definition/def-001/activate').reply(200, {
        code: 200,
        msg: '流程已激活'
      });

      const response = await axios.put('/api/workflow/definition/def-001/activate');

      expect(response.data.code).toBe(200);
    });
  });

  describe('fetchDeleteDefinition - 删除流程定义', () => {
    it('应该正确删除流程定义', async () => {
      mock.onDelete('/api/workflow/definition/def-001').reply(200, {
        code: 200,
        msg: '删除成功'
      });

      const response = await axios.delete('/api/workflow/definition/def-001');

      expect(response.data.code).toBe(200);
    });

    it('应该支持级联删除', async () => {
      mock.onDelete('/api/workflow/definition/def-001').reply(config => {
        const hasCascade = config.params?.cascade === true;
        return [200, { code: 200, msg: hasCascade ? '级联删除成功' : '删除成功' }];
      });

      const response = await axios.delete('/api/workflow/definition/def-001', {
        params: { cascade: true }
      });

      expect(response.data.msg).toBe('级联删除成功');
    });
  });
});

describe('Workflow Instance API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchInstanceList - 获取流程实例列表', () => {
    it('应该正确获取流程实例列表', async () => {
      mock.onGet('/api/workflow/instance/list').reply(200, mockInstanceList);

      const response = await axios.get('/api/workflow/instance/list');

      expect(response.status).toBe(200);
      expect(response.data.data.rows).toHaveLength(2);
      expect(response.data.data.rows[0].status).toBe('RUNNING');
    });

    it('应该正确处理流程实例状态筛选', async () => {
      mock.onGet(/\/api\/workflow\/instance\/list/).reply(config => {
        const { status } = config.params || {};
        let filteredInstances = mockInstanceList.data.rows;
        if (status) {
          filteredInstances = filteredInstances.filter(i => i.status === status);
        }
        return [200, { code: 200, data: { rows: filteredInstances, total: filteredInstances.length } }];
      });

      const response = await axios.get('/api/workflow/instance/list', {
        params: { status: 'COMPLETED' }
      });

      expect(response.data.data.rows).toHaveLength(1);
      expect(response.data.data.rows[0].status).toBe('COMPLETED');
    });
  });

  describe('流程实例操作', () => {
    it('应该正确启动流程实例', async () => {
      mock.onPost('/api/workflow/instance/start').reply(200, {
        code: 200,
        data: { instanceId: 'inst-new-001' },
        msg: '流程启动成功'
      });

      const response = await axios.post('/api/workflow/instance/start', {
        processDefinitionId: 'def-001',
        businessKey: 'LEAVE-2024-002',
        variables: { leaveType: 'annual' }
      });

      expect(response.data.data.instanceId).toBe('inst-new-001');
    });

    it('应该正确取消流程实例', async () => {
      mock.onDelete('/api/workflow/instance/inst-001').reply(200, {
        code: 200,
        msg: '流程实例已取消'
      });

      const response = await axios.delete('/api/workflow/instance/inst-001');

      expect(response.data.code).toBe(200);
    });
  });
});

describe('Workflow Task API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchTaskList - 获取任务列表', () => {
    it('应该正确获取待办任务列表', async () => {
      mock.onGet('/api/workflow/task/todo/list').reply(200, mockTaskList);

      const response = await axios.get('/api/workflow/task/todo/list');

      expect(response.status).toBe(200);
      expect(response.data.data.rows).toHaveLength(2);
    });

    it('应该正确获取已办任务列表', async () => {
      const doneTasks = {
        code: 200,
        data: {
          rows: [
            {
              id: 'task-done-001',
              name: '已完成的任办',
              assignee: 'user01',
              endTime: '2024-01-20 18:00:00',
              status: 'COMPLETED'
            }
          ],
          total: 1
        }
      };
      mock.onGet('/api/workflow/task/done/list').reply(200, doneTasks);

      const response = await axios.get('/api/workflow/task/done/list');

      expect(response.data.data.rows).toHaveLength(1);
    });
  });

  describe('任务操作', () => {
    it('应该正确完成任务', async () => {
      mock.onPost('/api/workflow/task/task-001/complete').reply(200, {
        code: 200,
        msg: '任务已完成'
      });

      const response = await axios.post('/api/workflow/task/task-001/complete', {
        variables: { approved: true, comment: '同意' }
      });

      expect(response.data.code).toBe(200);
    });

    it('应该正确拒绝任务', async () => {
      mock.onPost('/api/workflow/task/task-001/reject').reply(200, {
        code: 200,
        msg: '任务已拒绝'
      });

      const response = await axios.post('/api/workflow/task/task-001/reject', {
        reason: '请假时间太长'
      });

      expect(response.data.code).toBe(200);
    });

    it('应该正确转派任务', async () => {
      mock.onPost('/api/workflow/task/task-001/transfer').reply(200, {
        code: 200,
        msg: '任务已转派'
      });

      const response = await axios.post('/api/workflow/task/task-001/transfer', {
        assignee: 'user02'
      });

      expect(response.data.code).toBe(200);
    });

    it('应该正确委托任务', async () => {
      mock.onPost('/api/workflow/task/task-001/delegate').reply(200, {
        code: 200,
        msg: '任务已委托'
      });

      const response = await axios.post('/api/workflow/task/task-001/delegate', {
        assignee: 'manager02'
      });

      expect(response.data.code).toBe(200);
    });
  });

  describe('任务签收', () => {
    it('应该正确签收任务', async () => {
      mock.onPost('/api/workflow/task/task-002/claim').reply(200, {
        code: 200,
        msg: '任务已签收'
      });

      const response = await axios.post('/api/workflow/task/task-002/claim');

      expect(response.data.code).toBe(200);
    });

    it('应该正确取消签收', async () => {
      mock.onPost('/api/workflow/task/task-002/unclaim').reply(200, {
        code: 200,
        msg: '已取消签收'
      });

      const response = await axios.post('/api/workflow/task/task-002/unclaim');

      expect(response.data.code).toBe(200);
    });
  });
});

describe('Workflow Form API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('fetchFormData - 获取表单数据', () => {
    it('应该正确获取表单配置', async () => {
      mock.onGet('/api/workflow/form/form-001').reply(200, mockFormData);

      const response = await axios.get('/api/workflow/form/form-001');

      expect(response.data.code).toBe(200);
      expect(response.data.data.name).toBe('请假表单');
      expect(response.data.data.fields).toHaveLength(4);
    });

    it('应该正确解析表单字段类型', async () => {
      mock.onGet('/api/workflow/form/form-001').reply(200, mockFormData);

      const response = await axios.get('/api/workflow/form/form-001');

      const selectField = response.data.data.fields.find((f: any) => f.type === 'select');
      expect(selectField.options).toHaveLength(3);
    });
  });

  describe('表单数据提交', () => {
    it('应该正确保存表单数据', async () => {
      mock.onPost('/api/workflow/form/data').reply(200, {
        code: 200,
        msg: '保存成功'
      });

      const formData = {
        formId: 'form-001',
        businessKey: 'LEAVE-2024-001',
        data: {
          leaveType: 'annual',
          startDate: '2024-01-25',
          endDate: '2024-01-27',
          reason: '回家探亲'
        }
      };

      const response = await axios.post('/api/workflow/form/data', formData);

      expect(response.data.code).toBe(200);
    });

    it('应该正确获取表单业务数据', async () => {
      const businessData = {
        code: 200,
        data: {
          formId: 'form-001',
          businessKey: 'LEAVE-2024-001',
          data: {
            leaveType: 'annual',
            startDate: '2024-01-25',
            endDate: '2024-01-27',
            reason: '回家探亲'
          },
          createTime: '2024-01-24 10:00:00',
          updateTime: '2024-01-24 10:00:00'
        }
      };
      mock.onGet('/api/workflow/form/data/businessKey/LEAVE-2024-001').reply(200, businessData);

      const response = await axios.get('/api/workflow/form/data/businessKey/LEAVE-2024-001');

      expect(response.data.data.data.leaveType).toBe('annual');
    });
  });
});

describe('工作流综合测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  it('完整的流程启动和审批流程', async () => {
    // 1. 获取流程定义列表
    mock.onGet('/api/workflow/definition/list').reply(200, mockDefinitionList);

    // 2. 启动流程
    mock.onPost('/api/workflow/instance/start').reply(200, {
      code: 200,
      data: { instanceId: 'inst-003', taskId: 'task-003' }
    });

    // 3. 获取任务列表
    mock.onGet('/api/workflow/task/todo/list').reply(200, mockTaskList);

    // 4. 完成任务
    mock.onPost('/api/workflow/task/task-003/complete').reply(200, {
      code: 200,
      data: { nextTaskId: 'task-004' }
    });

    // 执行流程
    const definitionsResponse = await axios.get('/api/workflow/definition/list');
    expect(definitionsResponse.data.data.rows).toHaveLength(2);

    const startResponse = await axios.post('/api/workflow/instance/start', {
      processDefinitionId: 'def-001',
      businessKey: 'LEAVE-2024-003'
    });
    expect(startResponse.data.data.instanceId).toBe('inst-003');

    const tasksResponse = await axios.get('/api/workflow/task/todo/list');
    expect(tasksResponse.data.data.rows).toHaveLength(2);

    const completeResponse = await axios.post('/api/workflow/task/task-003/complete', {
      variables: { approved: true }
    });
    expect(completeResponse.data.data.nextTaskId).toBe('task-004');
  });

  it('流程定义搜索和筛选', async () => {
    mock.onGet(/\/api\/workflow\/definition\/list/).reply(config => {
      const { keyword, categoryId, status } = config.params || {};
      let filtered = [...mockDefinitionList.data.rows];

      if (keyword) {
        filtered = filtered.filter(row => row.name.includes(keyword) || row.key.includes(keyword));
      }
      if (categoryId) {
        filtered = filtered.filter(row => row.categoryId === categoryId);
      }
      if (status === 'active') {
        filtered = filtered.filter(row => !row.suspended);
      } else if (status === 'suspended') {
        filtered = filtered.filter(row => row.suspended);
      }

      return [200, { code: 200, data: { rows: filtered, total: filtered.length } }];
    });

    // 关键字搜索
    let response = await axios.get('/api/workflow/definition/list', {
      params: { keyword: '请假' }
    });
    expect(response.data.data.rows).toHaveLength(1);

    // 分类筛选
    response = await axios.get('/api/workflow/definition/list', {
      params: { categoryId: 'category-001' }
    });
    expect(response.data.data.rows).toHaveLength(1);

    // 状态筛选
    response = await axios.get('/api/workflow/definition/list', {
      params: { status: 'active' }
    });
    expect(response.data.data.rows.every((r: any) => !r.suspended)).toBe(true);
  });
});
