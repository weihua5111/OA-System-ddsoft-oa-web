/**
 * 表单分组 API 测试
 * @description 测试 modules/onlineform/formGroup.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchFormGroupList,
  fetchFormGroupTree,
  fetchFormGroupDetail,
  createFormGroup,
  updateFormGroup,
  deleteFormGroup,
  ApiCode,
} from '@/service/api/onlineform/formGroup';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

// ============================================================
// 枚举验证
// ============================================================

describe('ApiCode - API 枚举', () => {
  it('should have correct SUCCESS code', () => {
    expect(ApiCode.SUCCESS).toBe(0);
  });
});

// ============================================================
// fetchFormGroupList - 获取分组列表
// ============================================================

describe('fetchFormGroupList - 获取分组列表', () => {
  it('should return group list with pagination', async () => {
    const mockData = {
      data: {
        records: [
          { id: '1', groupName: '分组1', sortNo: 1 },
          { id: '2', groupName: '分组2', sortNo: 2 },
        ],
        total: 10,
      },
    };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/list`).reply(200, mockData);

    const result = await fetchFormGroupList({ pageNum: 1, pageSize: 10 });
    expect(result.data.data.records).toHaveLength(2);
    expect(result.data.data.total).toBe(10);
  });

  it('should pass pagination parameters', async () => {
    const mockData = { data: { records: [], total: 0 } };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/list`).reply(200, mockData);

    await fetchFormGroupList({ pageNum: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNum).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('should pass filter parameters', async () => {
    const mockData = { data: { records: [], total: 0 } };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/list`).reply(200, mockData);

    await fetchFormGroupList({ groupName: '测试', source: 'pc', typeStatus: '1' });
    expect(mock.history.get[0].params.groupName).toBe('测试');
    expect(mock.history.get[0].params.source).toBe('pc');
    expect(mock.history.get[0].params.typeStatus).toBe('1');
  });

  it('should handle empty pagination params', async () => {
    const mockData = { data: { records: [], total: 0 } };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/list`).reply(200, mockData);

    const result = await fetchFormGroupList({});
    expect(result.data.data.records).toHaveLength(0);
  });
});

// ============================================================
// fetchFormGroupTree - 获取分组树形结构
// ============================================================

describe('fetchFormGroupTree - 获取分组树形结构', () => {
  it('should return group tree', async () => {
    const mockData = {
      data: [
        {
          id: '1',
          groupName: '父分组',
          children: [
            { id: '2', groupName: '子分组1', children: [] },
            { id: '3', groupName: '子分组2', children: [] },
          ],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/treeData`).reply(200, mockData);

    const result = await fetchFormGroupTree();
    expect(result.data.data).toHaveLength(1);
    expect(result.data.data[0].children).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    const mockData = { data: [] };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/treeData`).reply(200, mockData);

    await fetchFormGroupTree({ groupName: '销售', source: 'mobile' });
    expect(mock.history.get[0].params.groupName).toBe('销售');
    expect(mock.history.get[0].params.source).toBe('mobile');
  });

  it('should handle optional parameters', async () => {
    const mockData = { data: [] };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/treeData`).reply(200, mockData);

    const result = await fetchFormGroupTree();
    expect(result.data.data).toEqual([]);
  });

  it('should pass typeStatus parameter', async () => {
    const mockData = { data: [] };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/treeData`).reply(200, mockData);

    await fetchFormGroupTree({ typeStatus: '0' });
    expect(mock.history.get[0].params.typeStatus).toBe('0');
  });
});

// ============================================================
// fetchFormGroupDetail - 获取分组详情
// ============================================================

describe('fetchFormGroupDetail - 获取分组详情', () => {
  it('should return group detail', async () => {
    const mockData = {
      data: {
        id: '1',
        groupName: '分组详情',
        parentId: '0',
        sortNo: 1,
        source: 'pc',
      },
    };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/1`).reply(200, mockData);

    const result = await fetchFormGroupDetail('1');
    expect(result.data.data.groupName).toBe('分组详情');
  });

  it('should handle string id', async () => {
    const mockData = {
      data: { id: 'group-123', groupName: '字符串ID分组' },
    };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/group-123`).reply(200, mockData);

    const result = await fetchFormGroupDetail('group-123');
    expect(result.data.data.id).toBe('group-123');
  });

  it('should include id in URL', async () => {
    const mockData = { data: {} };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/detail-id`).reply(200, mockData);

    await fetchFormGroupDetail('detail-id');
    expect(mock.history.get[0].url).toContain('detail-id');
  });
});

// ============================================================
// createFormGroup - 创建分组
// ============================================================

describe('createFormGroup - 创建分组', () => {
  it('should create group successfully', async () => {
    const mockData = {
      data: { id: 'new-group-id', groupName: '新分组', sortNo: 1 },
    };
    mock.onPost(`${BASE_URL}/onlineform/formGroup`).reply(200, mockData);

    const data = { groupName: '新分组', parentId: '0' };
    const result = await createFormGroup(data);
    expect(result.data.data.id).toBe('new-group-id');
  });

  it('should send correct request data', async () => {
    mock.onPost(`${BASE_URL}/onlineform/formGroup`).reply(200, { data: {} });

    const data = { groupName: '测试分组', sortNo: 5, source: 'pc' };
    await createFormGroup(data);
    expect(mock.history.post[0].data).toBeDefined();
  });

  it('should accept partial data', async () => {
    mock.onPost(`${BASE_URL}/onlineform/formGroup`).reply(200, { data: {} });

    const data = { groupName: '最小数据' };
    const result = await createFormGroup(data);
    expect(result).toBeDefined();
  });

  it('should handle all optional fields', async () => {
    mock.onPost(`${BASE_URL}/onlineform/formGroup`).reply(200, { data: {} });

    const data = {
      groupName: '完整分组',
      parentId: 'parent-1',
      sortNo: 10,
      source: 'mobile',
      typeStatus: '1',
      description: '分组描述',
    };
    await createFormGroup(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

// ============================================================
// updateFormGroup - 更新分组
// ============================================================

describe('updateFormGroup - 更新分组', () => {
  it('should update group successfully', async () => {
    const mockData = {
      data: { id: '1', groupName: '已更新分组' },
    };
    mock.onPut(`${BASE_URL}/onlineform/formGroup/1`).reply(200, mockData);

    const data = { groupName: '已更新分组', sortNo: 2 };
    const result = await updateFormGroup('1', data);
    expect(result.data.data.groupName).toBe('已更新分组');
  });

  it('should include id in URL', async () => {
    mock.onPut(`${BASE_URL}/onlineform/formGroup/update-id`).reply(200, { data: {} });

    await updateFormGroup('update-id', { groupName: '更新' });
    expect(mock.history.put[0].url).toContain('update-id');
  });

  it('should handle string id', async () => {
    mock.onPut(`${BASE_URL}/onlineform/formGroup/group-update`).reply(200, { data: {} });

    await updateFormGroup('group-update', { groupName: '字符串ID更新' });
    expect(mock.history.put[0].url).toContain('group-update');
  });

  it('should send correct request data', async () => {
    mock.onPut(`${BASE_URL}/onlineform/formGroup/1`).reply(200, { data: {} });

    const data = { groupName: '新名称', sortNo: 5, source: 'pc' };
    await updateFormGroup('1', data);
    expect(mock.history.put[0].data).toBeDefined();
  });

  it('should accept partial update data', async () => {
    mock.onPut(`${BASE_URL}/onlineform/formGroup/1`).reply(200, { data: {} });

    const data = { sortNo: 99 };
    const result = await updateFormGroup('1', data);
    expect(result).toBeDefined();
  });
});

// ============================================================
// deleteFormGroup - 删除分组
// ============================================================

describe('deleteFormGroup - 删除分组', () => {
  it('should delete group successfully', async () => {
    mock.onDelete(`${BASE_URL}/onlineform/formGroup/1`).reply(200);

    await expect(deleteFormGroup('1')).resolves.toBeDefined();
  });

  it('should handle string id', async () => {
    mock.onDelete(`${BASE_URL}/onlineform/formGroup/del-group`).reply(200);

    await expect(deleteFormGroup('del-group')).resolves.toBeDefined();
  });

  it('should include id in URL', async () => {
    mock.onDelete(`${BASE_URL}/onlineform/formGroup/delete-id`).reply(200);

    await deleteFormGroup('delete-id');
    expect(mock.history.delete[0].url).toContain('delete-id');
  });

  it('should use DELETE method', async () => {
    mock.onDelete(`${BASE_URL}/onlineform/formGroup/1`).reply(200);

    await deleteFormGroup('1');
    expect(mock.history.delete[0].method).toBe('delete');
  });
});

// ============================================================
// 集成场景测试
// ============================================================

describe('表单分组 CRUD 完整流程', () => {
  it('should handle complete CRUD workflow', async () => {
    const groupId = 'workflow-group';

    // 创建分组
    mock.onPost(`${BASE_URL}/onlineform/formGroup`).reply(200, {
      data: { id: groupId, groupName: '工作流分组', sortNo: 1 },
    });

    const createResult = await createFormGroup({ groupName: '工作流分组', sortNo: 1 });
    expect(createResult.data.data.id).toBe(groupId);

    // 获取详情
    mock.onGet(`${BASE_URL}/onlineform/formGroup/${groupId}`).reply(200, {
      data: { id: groupId, groupName: '工作流分组' },
    });

    const detailResult = await fetchFormGroupDetail(groupId);
    expect(detailResult.data.data.id).toBe(groupId);

    // 更新分组
    mock.onPut(`${BASE_URL}/onlineform/formGroup/${groupId}`).reply(200, {
      data: { id: groupId, groupName: '已更新工作流分组' },
    });

    const updateResult = await updateFormGroup(groupId, { groupName: '已更新工作流分组' });
    expect(updateResult.data.data.groupName).toBe('已更新工作流分组');

    // 删除分组
    mock.onDelete(`${BASE_URL}/onlineform/formGroup/${groupId}`).reply(200);

    await expect(deleteFormGroup(groupId)).resolves.toBeDefined();
  });

  it('should handle tree with multiple levels', async () => {
    const mockData = {
      data: [
        {
          id: '1',
          groupName: '一级分组',
          children: [
            {
              id: '2',
              groupName: '二级分组A',
              children: [
                { id: '3', groupName: '三级分组', children: [] },
              ],
            },
            { id: '4', groupName: '二级分组B', children: [] },
          ],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/onlineform/formGroup/treeData`).reply(200, mockData);

    const result = await fetchFormGroupTree();
    expect(result.data.data).toHaveLength(1);
    expect(result.data.data[0].children).toHaveLength(2);
    expect(result.data.data[0].children[0].children).toHaveLength(1);
  });
});
