/**
 * 部门管理 API 测试
 * @description 测试 system/dept.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetDeptList,
  fetchGetExcludeDeptList,
  fetchCreateDept,
  fetchUpdateDept,
  fetchBatchDeleteDept,
  fetchImportDept,
  fetchDownloadDeptTemplate,
  fetchGetDeptSelect,
} from '@/service/api/system/dept';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchGetDeptList - 获取部门列表', () => {
  it('should return department list', async () => {
    const mockData = [
      { deptId: 1, deptName: '总公司', parentId: 0 },
      { deptId: 2, deptName: '分公司', parentId: 1 },
    ];
    mock.onGet(`${BASE_URL}/system/dept/list`).reply(200, mockData);

    const result = await fetchGetDeptList();
    expect(result.data).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/system/dept/list`).reply(200, []);

    await fetchGetDeptList({ deptName: '技术部' });
    expect(mock.history.get[0].params.deptName).toBe('技术部');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/system/dept/list`).reply(200, []);

    const result = await fetchGetDeptList();
    expect(result.data).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/system/dept/list`).reply(500, 'Server error');

    await expect(fetchGetDeptList()).rejects.toThrow();
  });
});

describe('fetchGetExcludeDeptList - 获取排除部门列表', () => {
  it('should return exclude list', async () => {
    const mockData = [{ deptId: 3, deptName: '排除部门' }];
    mock.onGet(`${BASE_URL}/system/dept/list/exclude/1`).reply(200, mockData);

    const result = await fetchGetExcludeDeptList(1);
    expect(result.data).toHaveLength(1);
  });

  it('should handle undefined deptId', async () => {
    mock.onGet(`${BASE_URL}/system/dept/list/exclude/undefined`).reply(200, []);

    await fetchGetExcludeDeptList();
    expect(mock.history.get[0].url).toContain('exclude');
  });
});

describe('fetchCreateDept - 新增部门', () => {
  it('should create department successfully', async () => {
    mock.onPost(`${BASE_URL}/system/dept`).reply(200, true);

    await expect(fetchCreateDept({ deptName: '新部门', parentId: 1 })).resolves.toBeDefined();
  });

  it('should send correct data', async () => {
    mock.onPost(`${BASE_URL}/system/dept`).reply(200, true);

    await fetchCreateDept({ deptName: '完整部门', parentId: 1, orderNum: 1 });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchUpdateDept - 修改部门', () => {
  it('should update department successfully', async () => {
    mock.onPut(`${BASE_URL}/system/dept`).reply(200, true);

    await expect(fetchUpdateDept({ deptId: 1, deptName: '已更新' })).resolves.toBeDefined();
  });
});

describe('fetchBatchDeleteDept - 批量删除部门', () => {
  it('should batch delete successfully', async () => {
    mock.onDelete(`${BASE_URL}/system/dept/1,2,3`).reply(200, true);

    await expect(fetchBatchDeleteDept([1, 2, 3])).resolves.toBeDefined();
  });

  it('should send comma-separated ids', async () => {
    mock.onDelete(`${BASE_URL}/system/dept/1,2`).reply(200, true);

    await fetchBatchDeleteDept(['1', '2']);
    expect(mock.history.delete[0].url).toContain('1,2');
  });
});

describe('fetchImportDept - 批量导入部门', () => {
  it('should import departments successfully', async () => {
    mock.onPost(`${BASE_URL}/system/dept/importData`).reply(200, { code: 200, msg: '导入成功' });

    const formData = new FormData();
    formData.append('file', new Blob(['excel']));
    await expect(fetchImportDept(formData)).resolves.toBeDefined();
  });
});

describe('fetchDownloadDeptTemplate - 下载部门导入模板', () => {
  it('should download template successfully', async () => {
    const blobData = new Blob(['template']);
    mock.onGet(`${BASE_URL}/system/dept/template`).reply(200, blobData);

    const result = await fetchDownloadDeptTemplate();
    expect(result).toBeDefined();
  });
});

describe('fetchGetDeptSelect - 获取部门选择框列表', () => {
  it('should return select options', async () => {
    const mockData = [
      { deptId: 1, deptName: '总公司' },
      { deptId: 2, deptName: '分公司' },
    ];
    mock.onGet(`${BASE_URL}/system/dept/optionselect`).reply(200, mockData);

    const result = await fetchGetDeptSelect();
    expect(result.data).toHaveLength(2);
  });
});
