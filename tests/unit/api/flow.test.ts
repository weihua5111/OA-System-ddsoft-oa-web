/**
 * 流程 API 测试
 * @description 测试 flow.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetModelList,
  fetchGetProcessDetails,
  fetchInstallProcess,
  fetchLoadProcates,
} from '@/service/api/flow';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

afterEach(() => {
  mock.restore();
});

describe('fetchGetModelList - 获取流程模型列表', () => {
  it('应正确返回流程模型列表', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 1, name: '请假流程', key: 'leave', version: 1 },
        { id: 2, name: '报销流程', key: 'expense', version: 1 },
      ],
    };
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, mockData);

    const result = await fetchGetModelList({ pageNo: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('应正确传递分页参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({ pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });

  it('应正确传递名称搜索参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({ name: '请假' });
    expect(mock.history.get[0].params.name).toBe('请假');
  });

  it('应正确传递marketGroup参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({ marketGroup: 'market-A' });
    expect(mock.history.get[0].params.marketGroup).toBe('market-A');
  });

  it('应正确传递type参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({ type: 'approval' });
    expect(mock.history.get[0].params.type).toBe('approval');
  });

  it('应正确传递industry参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({ industry: 'IT' });
    expect(mock.history.get[0].params.industry).toBe('IT');
  });

  it('应正确传递pricing参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({ pricing: 'free' });
    expect(mock.history.get[0].params.pricing).toBe('free');
  });

  it('应传递所有可选参数', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    await fetchGetModelList({
      pageNo: 1,
      pageSize: 10,
      name: '测试流程',
      marketGroup: 'group1',
      type: 'auto',
      industry: 'finance',
      pricing: 'paid',
    });
    const params = mock.history.get[0].params;
    expect(params.name).toBe('测试流程');
    expect(params.marketGroup).toBe('group1');
    expect(params.type).toBe('auto');
    expect(params.industry).toBe('finance');
    expect(params.pricing).toBe('paid');
  });

  it('应处理空模型列表', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '0000', data: [] });

    const result = await fetchGetModelList({});
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(500);
    await expect(fetchGetModelList({})).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(404);
    await expect(fetchGetModelList({})).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).timeout();
    await expect(fetchGetModelList({})).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).networkError();
    await expect(fetchGetModelList({})).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, { code: '5000', msg: '查询失败' });
    await expect(fetchGetModelList({})).rejects.toThrow();
  });

  it('应支持复杂模型数据结构', async () => {
    const mockData = {
      code: '0000',
      data: [
        {
          id: 10,
          name: '复杂流程',
          key: 'complex',
          version: 3,
          marketGroup: 'A组',
          type: 'bpmn',
          industry: '互联网',
          pricing: 'free',
          createTime: '2024-01-01',
        },
      ],
    };
    mock.onGet(`${BASE_URL}/flow/model/list`).reply(200, mockData);

    const result = await fetchGetModelList({});
    expect(result.data.data[0].marketGroup).toBe('A组');
    expect(result.data.data[0].pricing).toBe('free');
  });
});

describe('fetchGetProcessDetails - 获取流程详情', () => {
  it('应正确返回流程详情', async () => {
    const mockData = {
      code: '0000',
      data: { id: 1, name: '请假流程详情', steps: ['提交', '审批', '完成'] },
    };
    mock.onGet(`${BASE_URL}/flow/model/details`).reply(200, mockData);

    const result = await fetchGetProcessDetails({ id: 1 });
    expect(result.data.data.name).toBe('请假流程详情');
  });

  it('应正确传递数字类型ID', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).reply(200, { code: '0000', data: {} });

    await fetchGetProcessDetails({ id: 123 });
    expect(mock.history.get[0].params.id).toBe(123);
  });

  it('应正确传递字符串类型ID', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).reply(200, { code: '0000', data: {} });

    await fetchGetProcessDetails({ id: 'proc-uuid-abc' as unknown as number });
    expect(mock.history.get[0].params.id).toBe('proc-uuid-abc');
  });

  it('应处理404流程不存在', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).reply(404);
    await expect(fetchGetProcessDetails({ id: 9999 })).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).reply(500);
    await expect(fetchGetProcessDetails({ id: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).timeout();
    await expect(fetchGetProcessDetails({ id: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).networkError();
    await expect(fetchGetProcessDetails({ id: 1 })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/flow/model/details`).reply(200, { code: '5000', msg: '权限不足' });
    await expect(fetchGetProcessDetails({ id: 1 })).rejects.toThrow();
  });
});

describe('fetchInstallProcess - 安装流程', () => {
  it('应正确安装流程', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).reply(200, { code: '0000' });

    const result = await fetchInstallProcess({ id: 1 });
    expect(result).toBeDefined();
  });

  it('应发送正确的ID参数', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).reply(200, { code: '0000' });

    await fetchInstallProcess({ id: 5 });
    expect(mock.history.post[0].data).toContain('"id":5');
  });

  it('应处理404流程不存在', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).reply(404);
    await expect(fetchInstallProcess({ id: 9999 })).rejects.toThrow();
  });

  it('应处理500错误', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).reply(500);
    await expect(fetchInstallProcess({ id: 1 })).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).timeout();
    await expect(fetchInstallProcess({ id: 1 })).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).networkError();
    await expect(fetchInstallProcess({ id: 1 })).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).reply(200, { code: '5000', msg: '安装失败' });
    await expect(fetchInstallProcess({ id: 1 })).rejects.toThrow();
  });

  it('应处理无权限错误', async () => {
    mock.onPost(`${BASE_URL}/flow/model/install`).reply(403, { code: '4030', msg: '无权限' });
    await expect(fetchInstallProcess({ id: 1 })).rejects.toThrow();
  });
});

describe('fetchLoadProcates - 加载流程分类', () => {
  it('应正确返回流程分类树', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 1, name: '行政类', children: [{ id: 2, name: '请假' }] },
        { id: 3, name: '财务类', children: [{ id: 4, name: '报销' }] },
      ],
    };
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(200, mockData);

    const result = await fetchLoadProcates();
    expect(result.data.data).toHaveLength(2);
  });

  it('应正确处理嵌套的分类结构', async () => {
    const mockData = {
      code: '0000',
      data: [
        {
          id: 1,
          name: '根分类',
          children: [
            { id: 2, name: '二级分类', children: [{ id: 3, name: '三级分类' }] },
          ],
        },
      ],
    };
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(200, mockData);

    const result = await fetchLoadProcates();
    expect(result.data.data[0].children[0].children[0].name).toBe('三级分类');
  });

  it('应处理空分类树', async () => {
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(200, { code: '0000', data: [] });

    const result = await fetchLoadProcates();
    expect(result.data.data).toHaveLength(0);
  });

  it('应处理500错误', async () => {
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(500);
    await expect(fetchLoadProcates()).rejects.toThrow();
  });

  it('应处理404错误', async () => {
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(404);
    await expect(fetchLoadProcates()).rejects.toThrow();
  });

  it('应处理超时错误', async () => {
    mock.onGet(`${BASE_URL}/flow/category/tree`).timeout();
    await expect(fetchLoadProcates()).rejects.toThrow();
  });

  it('应处理网络错误', async () => {
    mock.onGet(`${BASE_URL}/flow/category/tree`).networkError();
    await expect(fetchLoadProcates()).rejects.toThrow();
  });

  it('应正确处理后端失败响应', async () => {
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(200, { code: '5000', msg: '获取分类失败' });
    await expect(fetchLoadProcates()).rejects.toThrow();
  });

  it('应支持扁平化分类数据', async () => {
    const mockData = {
      code: '0000',
      data: [
        { id: 10, name: '审批流程', parentId: null },
        { id: 11, name: '数据流程', parentId: null },
        { id: 12, name: '通知流程', parentId: null },
      ],
    };
    mock.onGet(`${BASE_URL}/flow/category/tree`).reply(200, mockData);

    const result = await fetchLoadProcates();
    expect(result.data.data).toHaveLength(3);
    expect(result.data.data[0].id).toBe(10);
  });
});
