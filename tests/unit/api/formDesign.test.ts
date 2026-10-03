/**
 * 表单设计 API 测试
 * @description 测试 formDesign.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchCopyForm,
  fetchDeleteForm,
  fetchGetFormContent,
  fetchGetFormDesignPage,
  fetchGetFormDetails,
  fetchGetFormFields,
  fetchGetFormVersions,
  fetchGetSubclassListValue,
  fetchInstallForm,
  fetchPublishForm,
  fetchSaveForm,
  fetchSaveFormContent,
  fetchUndeployForm,
  fetchUpdateForm
} from '@/service/api/formDesign';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 50 });
});

describe('fetchGetFormDesignPage - 获取表单设计列表', () => {
  it('应正确返回表单列表', async () => {
    const mockData = { records: [{ id: 'f1', name: '表单A' }], total: 1, pageNo: 1, pageSize: 10 };
    mock.onPost(`${BASE_URL}/formdesign/page`).reply(200, mockData);
    const result = await fetchGetFormDesignPage({ pageNo: 1, pageSize: 10 });
    expect(result.data?.data?.records).toHaveLength(1);
    expect(result.data?.data?.total).toBe(1);
  });

  it('应支持筛选参数', async () => {
    mock.onPost(`${BASE_URL}/formdesign/page`).reply(200, { records: [], total: 0, pageNo: 1, pageSize: 10 });
    await fetchGetFormDesignPage({ name: '测试表单', status: 1, marketGroup: 'office' });
    expect(mock.history.post[0].data.name).toBe('测试表单');
    expect(mock.history.post[0].data.status).toBe(1);
  });

  it('应处理空数据', async () => {
    mock.onPost(`${BASE_URL}/formdesign/page`).reply(200, { records: [], total: 0, pageNo: 1, pageSize: 10 });
    const result = await fetchGetFormDesignPage({});
    expect(result.data?.data?.records).toHaveLength(0);
  });
});

describe('fetchGetFormDetails - 获取表单详情', () => {
  it('应正确返回表单详情', async () => {
    const mockData = { id: 'f1', name: '表单详情', code: 'FORM_001', version: 1 };
    mock.onGet(`${BASE_URL}/formdesign/f1`).reply(200, mockData);
    const result = await fetchGetFormDetails({ id: 'f1' });
    expect(result.data?.data?.name).toBe('表单详情');
    expect(result.data?.data?.code).toBe('FORM_001');
  });

  it('应处理 404 错误', async () => {
    mock.onGet(`${BASE_URL}/formdesign/notfound`).reply(404);
    await expect(fetchGetFormDetails({ id: 'notfound' })).rejects.toThrow();
  });
});

describe('fetchGetFormContent - 获取表单内容', () => {
  it('应正确返回表单内容', async () => {
    const mockData = { id: 'c1', formId: 'f1', content: '{"fields":[]}' };
    mock.onGet(`${BASE_URL}/formdesign/f1/content`).reply(200, mockData);
    const result = await fetchGetFormContent({ id: 'f1' });
    expect(result.data?.data?.content).toBeDefined();
  });

  it('应支持版本参数', async () => {
    mock.onGet(`${BASE_URL}/formdesign/f1/content`).reply(200, {});
    await fetchGetFormContent({ id: 'f1', version: 2 });
    expect(mock.history.get[0].params.version).toBe(2);
  });
});

describe('fetchSaveForm - 保存表单', () => {
  it('应正确保存表单', async () => {
    mock.onPost(`${BASE_URL}/formdesign`).reply(200, { code: 200, data: { id: 'f-new' } });
    const result = await fetchSaveForm({ name: '新表单', code: 'NEW_FORM' });
    expect(result).toBeDefined();
  });

  it('应发送正确的表单数据', async () => {
    mock.onPost(`${BASE_URL}/formdesign`).reply(200, { code: 200 });
    await fetchSaveForm({ name: '测试表单', code: 'TEST_FORM', remark: '备注' });
    expect(mock.history.post[0].data.name).toBe('测试表单');
    expect(mock.history.post[0].data.code).toBe('TEST_FORM');
  });

  it('应处理保存失败', async () => {
    mock.onPost(`${BASE_URL}/formdesign`).reply(500);
    await expect(fetchSaveForm({ name: '失败', code: 'FAIL' })).rejects.toThrow();
  });
});

describe('fetchUpdateForm - 更新表单', () => {
  it('应正确更新表单', async () => {
    mock.onPut(`${BASE_URL}/formdesign/f1`).reply(200, { code: 200 });
    const result = await fetchUpdateForm('f1', { name: '已更新' });
    expect(result).toBeDefined();
  });

  it('应发送更新数据', async () => {
    mock.onPut(`${BASE_URL}/formdesign/f2`).reply(200, { code: 200 });
    await fetchUpdateForm('f2', { name: '修改名称', remark: '新备注' });
    expect(mock.history.put[0].data.name).toBe('修改名称');
  });
});

describe('fetchDeleteForm - 删除表单', () => {
  it('应正确删除表单', async () => {
    mock.onDelete(`${BASE_URL}/formdesign/f1`).reply(200, { code: 200 });
    await expect(fetchDeleteForm('f1')).resolves.toBeDefined();
  });

  it('应传递正确的表单ID', async () => {
    mock.onDelete(`${BASE_URL}/formdesign/form-abc`).reply(200, { code: 200 });
    await fetchDeleteForm('form-abc');
    expect(mock.history.delete[0].url).toContain('form-abc');
  });
});

describe('fetchSaveFormContent - 保存表单内容', () => {
  it('应正确保存表单内容', async () => {
    mock.onPost(`${BASE_URL}/formdesign/f1/content`).reply(200, { code: 200 });
    const result = await fetchSaveFormContent({ formId: 'f1', content: '{"type":"form"}' });
    expect(result).toBeDefined();
  });

  it('应发送内容数据', async () => {
    mock.onPost(`${BASE_URL}/formdesign/f2/content`).reply(200, { code: 200 });
    await fetchSaveFormContent({ formId: 'f2', content: '{}', version: 2 });
    expect(mock.history.post[0].data.content).toBe('{}');
    expect(mock.history.post[0].data.version).toBe(2);
  });
});

describe('fetchPublishForm - 发布表单', () => {
  it('应正确发布表单', async () => {
    mock.onPost(`${BASE_URL}/formdesign/f1/publish`).reply(200, { code: 200 });
    const result = await fetchPublishForm('f1');
    expect(result).toBeDefined();
  });

  it('应处理发布失败', async () => {
    mock.onPost(`${BASE_URL}/formdesign/f1/publish`).reply(500);
    await expect(fetchPublishForm('f1')).rejects.toThrow();
  });
});

describe('fetchUndeployForm - 下线表单', () => {
  it('应正确下线表单', async () => {
    mock.onPost(`${BASE_URL}/formdesign/f1/undeploy`).reply(200, { code: 200 });
    const result = await fetchUndeployForm('f1');
    expect(result).toBeDefined();
  });
});

describe('fetchGetFormVersions - 获取表单版本历史', () => {
  it('应正确返回版本列表', async () => {
    const mockData = {
      records: [
        { id: 'f1', version: 2 },
        { id: 'f1', version: 1 }
      ],
      total: 2,
      pageNo: 1,
      pageSize: 10
    };
    mock.onGet(`${BASE_URL}/formdesign/f1/versions`).reply(200, mockData);
    const result = await fetchGetFormVersions({ id: 'f1' });
    expect(result.data?.data?.records).toHaveLength(2);
  });

  it('应支持分页参数', async () => {
    mock.onGet(`${BASE_URL}/formdesign/f1/versions`).reply(200, { records: [], total: 0, pageNo: 2, pageSize: 20 });
    await fetchGetFormVersions({ id: 'f1', pageNo: 2, pageSize: 20 });
    expect(mock.history.get[0].params.pageNo).toBe(2);
    expect(mock.history.get[0].params.pageSize).toBe(20);
  });
});

describe('fetchGetFormFields - 获取表单字段', () => {
  it('应正确返回表单字段', async () => {
    const mockData = [
      { name: 'field1', type: 'input' },
      { name: 'field2', type: 'select' }
    ];
    mock.onGet(`${BASE_URL}/formdesign/f1/fields`).reply(200, mockData);
    const result = await fetchGetFormFields({ id: 'f1' });
    expect(result.data?.data).toHaveLength(2);
  });

  it('应支持版本参数', async () => {
    mock.onGet(`${BASE_URL}/formdesign/f1/fields`).reply(200, []);
    await fetchGetFormFields({ id: 'f1', version: 2 });
    expect(mock.history.get[0].params.version).toBe(2);
  });
});

describe('fetchCopyForm - 复制表单', () => {
  it('应正确复制表单', async () => {
    const mockData = { id: 'f-copy', name: '复制表单' };
    mock.onPost(`${BASE_URL}/formdesign/f1/copy`).reply(200, mockData);
    const result = await fetchCopyForm('f1');
    expect(result).toBeDefined();
  });
});

describe('fetchGetSubclassListValue - 获取字典子项列表', () => {
  it('应正确返回字典子项', async () => {
    const mockData = [
      { label: '选项A', value: 'a' },
      { label: '选项B', value: 'b' }
    ];
    mock.onGet(`${BASE_URL}/system/dict/data`).reply(200, mockData);
    const result = await fetchGetSubclassListValue({ value: 'status_type' });
    expect(result).toBeDefined();
  });

  it('应发送字典值参数', async () => {
    mock.onGet(`${BASE_URL}/system/dict/data`).reply(200, []);
    await fetchGetSubclassListValue({ value: 'gender', marketId: 1 });
    expect(mock.history.get[0].params.value).toBe('gender');
    expect(mock.history.get[0].params.marketId).toBe(1);
  });
});

describe('fetchInstallForm - 安装表单 (兼容API)', () => {
  it('应正确安装表单', async () => {
    mock.onPost(`${BASE_URL}/formdesign/install`).reply(200, { code: 200 });
    const result = await fetchInstallForm({ formId: 123 });
    expect(result).toBeDefined();
  });

  it('应发送表单ID参数', async () => {
    mock.onPost(`${BASE_URL}/formdesign/install`).reply(200, { code: 200 });
    await fetchInstallForm({ formId: 456 });
    expect(mock.history.post[0].data.formId).toBe(456);
  });
});
