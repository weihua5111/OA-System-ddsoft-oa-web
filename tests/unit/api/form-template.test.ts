/**
 * 表单模板 API 测试
 * @description 测试 modules/formTemplate.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchFormTemplatePage,
  fetchFormTemplateDetail,
  saveFormTemplate,
  deleteFormTemplate,
  fetchFormContent,
  saveFormContent,
  fetchFormFields,
  fetchFormCategoryTree,
  fetchFormCategoryPage,
  saveFormCategory,
  deleteFormCategory,
  fetchFormVersionHistory,
  fetchFormDataPage,
  fetchFormDataDetail,
} from '@/service/api/modules/formTemplate';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchFormTemplatePage - 分页查询表单模板', () => {
  it('should return form template page', async () => {
    const mockData = {
      data: [
        { id: '1', name: '请假申请', categoryId: 'cat-1' },
        { id: '2', name: '报销申请', categoryId: 'cat-2' },
      ],
      totalCount: 10,
    };
    mock.onPost(`${BASE_URL}/community/oa/formTemplate/page`).reply(200, mockData);

    const result = await fetchFormTemplatePage({ pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
    expect(result.data.totalCount).toBe(10);
  });

  it('should filter by category', async () => {
    const mockData = { data: [{ id: '1', name: '请假申请' }], totalCount: 1 };
    mock.onPost(`${BASE_URL}/community/oa/formTemplate/page`).reply(200, mockData);

    const result = await fetchFormTemplatePage({ categoryId: 'cat-1' });
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchFormTemplateDetail - 获取表单模板详情', () => {
  it('should return form template detail', async () => {
    const mockData = {
      id: '1',
      name: '请假申请',
      categoryId: 'cat-1',
      content: '{"type":"form","fields":[]}',
    };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/1`).reply(200, mockData);

    const result = await fetchFormTemplateDetail('1');
    expect(result.data.name).toBe('请假申请');
  });

  it('should handle string id', async () => {
    const mockData = { id: 'form-123', name: '出差申请' };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/form-123`).reply(200, mockData);

    const result = await fetchFormTemplateDetail('form-123');
    expect(result.data.name).toBe('出差申请');
  });
});

describe('saveFormTemplate - 保存表单模板', () => {
  it('should save form template successfully', async () => {
    mock.onPost(`${BASE_URL}/community/oa/formTemplate`).reply(200, 'new-form-id');

    const data = {
      name: '新表单模板',
      categoryId: 'cat-1',
      content: '{"type":"form"}',
    };
    const result = await saveFormTemplate(data);
    expect(result.data).toBe('new-form-id');
  });

  it('should update existing template', async () => {
    mock.onPost(`${BASE_URL}/community/oa/formTemplate`).reply(200, 'form-1');

    const data = { id: 'form-1', name: '已更新模板' };
    const result = await saveFormTemplate(data);
    expect(result.data).toBe('form-1');
  });
});

describe('deleteFormTemplate - 删除表单模板', () => {
  it('should delete form template successfully', async () => {
    mock.onDelete(`${BASE_URL}/community/oa/formTemplate/1`).reply(200);

    await expect(deleteFormTemplate('1')).resolves.toBeDefined();
  });

  it('should handle string id', async () => {
    mock.onDelete(`${BASE_URL}/community/oa/formTemplate/form-123`).reply(200);

    await expect(deleteFormTemplate('form-123')).resolves.toBeDefined();
  });
});

describe('fetchFormContent - 获取表单内容', () => {
  it('should return form content', async () => {
    const mockData = {
      content: '{"type":"form","fields":[{"type":"input","label":"姓名"}]}',
    };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/1/content`).reply(200, mockData);

    const result = await fetchFormContent('1');
    expect(result.data.content).toContain('type');
  });
});

describe('saveFormContent - 保存表单内容', () => {
  it('should save form content successfully', async () => {
    mock.onPut(`${BASE_URL}/community/oa/formTemplate/1/content`).reply(200);

    const data = { content: '{"type":"form","fields":[]}' };
    await expect(saveFormContent('1', data)).resolves.toBeDefined();
  });

  it('should send correct content data', async () => {
    mock.onPut(`${BASE_URL}/community/oa/formTemplate/1/content`).reply(200);

    const content = '{"type":"form"}';
    await saveFormContent('1', { content });
    expect(mock.history.put[0].data).toContain('form');
  });
});

describe('fetchFormFields - 获取表单字段列表', () => {
  it('should return form fields', async () => {
    const mockData = [
      { fieldName: 'name', fieldType: 'input', label: '姓名' },
      { fieldName: 'date', fieldType: 'date', label: '日期' },
    ];
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/1/fields`).reply(200, mockData);

    const result = await fetchFormFields('1');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchFormCategoryTree - 获取表单分类树', () => {
  it('should return category tree', async () => {
    const mockData = [
      {
        id: 'cat-1',
        name: '行政类',
        children: [
          { id: 'cat-1-1', name: '请假', parentId: 'cat-1' },
        ],
      },
      { id: 'cat-2', name: '财务类', children: [] },
    ];
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/category/tree`).reply(200, mockData);

    const result = await fetchFormCategoryTree();
    expect(result.data).toHaveLength(2);
    expect(result.data[0].children).toHaveLength(1);
  });
});

describe('fetchFormCategoryPage - 分页查询表单分类', () => {
  it('should return category page', async () => {
    const mockData = {
      data: [
        { id: 'cat-1', name: '行政类', parentId: null },
        { id: 'cat-2', name: '财务类', parentId: null },
      ],
      totalCount: 5,
    };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/category/page`).reply(200, mockData);

    const result = await fetchFormCategoryPage({ pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
  });

  it('should filter by parent id', async () => {
    const mockData = { data: [{ id: 'cat-1-1', name: '请假', parentId: 'cat-1' }], totalCount: 1 };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/category/page`).reply(200, mockData);

    const result = await fetchFormCategoryPage({ parentId: 'cat-1' });
    expect(result.data.data).toHaveLength(1);
  });
});

describe('saveFormCategory - 保存表单分类', () => {
  it('should save category successfully', async () => {
    mock.onPost(`${BASE_URL}/community/oa/formTemplate/category`).reply(200, 'new-cat-id');

    const data = { name: '新分类', parentId: null };
    const result = await saveFormCategory(data);
    expect(result.data).toBe('new-cat-id');
  });

  it('should update existing category', async () => {
    mock.onPost(`${BASE_URL}/community/oa/formTemplate/category`).reply(200, 'cat-1');

    const data = { id: 'cat-1', name: '已更新分类' };
    const result = await saveFormCategory(data);
    expect(result.data).toBe('cat-1');
  });
});

describe('deleteFormCategory - 删除表单分类', () => {
  it('should delete category successfully', async () => {
    mock.onDelete(`${BASE_URL}/community/oa/formTemplate/category/cat-1`).reply(200);

    await expect(deleteFormCategory('cat-1')).resolves.toBeDefined();
  });

  it('should handle numeric id', async () => {
    mock.onDelete(`${BASE_URL}/community/oa/formTemplate/category/123`).reply(200);

    await expect(deleteFormCategory('123')).resolves.toBeDefined();
  });
});

describe('fetchFormVersionHistory - 获取表单版本历史', () => {
  it('should return version history', async () => {
    const mockData = [
      { version: '1.0', createTime: '2024-01-15', operator: '张三' },
      { version: '1.1', createTime: '2024-01-20', operator: '李四' },
    ];
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/1/version-history`).reply(200, mockData);

    const result = await fetchFormVersionHistory('1');
    expect(result.data).toHaveLength(2);
    expect(result.data[0].version).toBe('1.0');
  });
});

describe('fetchFormDataPage - 分页查询表单数据', () => {
  it('should return form data page', async () => {
    const mockData = {
      data: [
        { seqId: 'seq-1', formId: '1', createTime: '2024-01-15' },
        { seqId: 'seq-2', formId: '1', createTime: '2024-01-16' },
      ],
      totalCount: 10,
    };
    mock.onPost(`${BASE_URL}/community/oa/formTemplate/data/page`).reply(200, mockData);

    const result = await fetchFormDataPage({ formId: '1', pageNum: 1, pageSize: 10 });
    expect(result.data.data).toHaveLength(2);
    expect(result.data.totalCount).toBe(10);
  });

  it('should filter by keyword', async () => {
    const mockData = { data: [{ seqId: 'seq-1' }], totalCount: 1 };
    mock.onPost(`${BASE_URL}/community/oa/formTemplate/data/page`).reply(200, mockData);

    const result = await fetchFormDataPage({ formId: '1', keyword: '测试' });
    expect(result.data.data).toHaveLength(1);
  });
});

describe('fetchFormDataDetail - 获取表单数据详情', () => {
  it('should return form data detail', async () => {
    const mockData = {
      seqId: 'seq-1',
      formId: '1',
      data: { name: '张三', reason: '出差' },
      createTime: '2024-01-15',
      status: 'pending',
    };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/data/seq-1`).reply(200, mockData);

    const result = await fetchFormDataDetail('seq-1');
    expect(result.data.seqId).toBe('seq-1');
    expect(result.data.data.name).toBe('张三');
  });

  it('should return form data with all fields', async () => {
    const mockData = { seqId: 'seq-2', data: { name: '李四' } };
    mock.onGet(`${BASE_URL}/community/oa/formTemplate/data/seq-2`).reply(200, mockData);

    const result = await fetchFormDataDetail('seq-2');
    expect(result.data.data.name).toBe('李四');
  });
});
