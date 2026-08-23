/**
 * 表单模板管理 API 测试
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

describe('表单模板 API', () => {
  describe('fetchFormTemplatePage - 分页查询表单模板', () => {
    it('should return form template page', async () => {
      const mockData = { data: [{ id: '1', name: '模板1' }], totalCount: 1 };
      mock.onPost(`${BASE_URL}/community/oa/formTemplate/page`).reply(200, mockData);

      const result = await fetchFormTemplatePage({ pageNum: 1, pageSize: 10 });
      expect(result.data.data).toHaveLength(1);
    });

    it('should pass pagination params', async () => {
      mock.onPost(`${BASE_URL}/community/oa/formTemplate/page`).reply(200, { data: [], totalCount: 0 });
      await fetchFormTemplatePage({ pageNum: 2, pageSize: 20 });
      expect(mock.history.post[0].data).toContain('pageNum');
    });
  });

  describe('fetchFormTemplateDetail - 获取表单模板详情', () => {
    it('should return form template detail', async () => {
      const mockData = { id: 'f1', name: '请假单', content: '{}' };
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/f1`).reply(200, mockData);

      const result = await fetchFormTemplateDetail('f1');
      expect(result.data.name).toBe('请假单');
    });

    it('should handle 404 error', async () => {
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/999`).reply(404, 'Not found');
      await expect(fetchFormTemplateDetail('999')).rejects.toThrow();
    });
  });

  describe('saveFormTemplate - 保存表单模板', () => {
    it('should save form template successfully', async () => {
      mock.onPost(`${BASE_URL}/community/oa/formTemplate`).reply(200, 'new-template-id');

      const result = await saveFormTemplate({ name: '新模板', content: '{}' });
      expect(result.data).toBe('new-template-id');
    });
  });

  describe('deleteFormTemplate - 删除表单模板', () => {
    it('should delete form template successfully', async () => {
      mock.onDelete(`${BASE_URL}/community/oa/formTemplate/t1`).reply(200);

      await expect(deleteFormTemplate('t1')).resolves.toBeUndefined();
    });
  });

  describe('fetchFormContent - 获取表单内容', () => {
    it('should return form content', async () => {
      const mockData = { content: '{"fields":[]}' };
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/f1/content`).reply(200, mockData);

      const result = await fetchFormContent('f1');
      expect(result.data.content).toBeDefined();
    });
  });

  describe('saveFormContent - 保存表单内容', () => {
    it('should save form content successfully', async () => {
      mock.onPut(`${BASE_URL}/community/oa/formTemplate/f1/content`).reply(200);

      await expect(saveFormContent('f1', { content: '{}' })).resolves.toBeUndefined();
    });
  });

  describe('fetchFormFields - 获取表单字段列表', () => {
    it('should return form fields', async () => {
      const mockData = [{ id: 'field1', label: '姓名', type: 'input' }];
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/f1/fields`).reply(200, mockData);

      const result = await fetchFormFields('f1');
      expect(result.data).toHaveLength(1);
    });
  });
});

describe('表单分类 API', () => {
  describe('fetchFormCategoryTree - 获取表单分类树', () => {
    it('should return form category tree', async () => {
      const mockData = [{ id: 'c1', name: '分类1', children: [] }];
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/category/tree`).reply(200, mockData);

      const result = await fetchFormCategoryTree();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchFormCategoryPage - 分页查询表单分类', () => {
    it('should return form category page', async () => {
      const mockData = { data: [{ id: 'c1', name: '分类1' }], totalCount: 1 };
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/category/page`).reply(200, mockData);

      const result = await fetchFormCategoryPage({ pageNum: 1 });
      expect(result.data.data).toHaveLength(1);
    });
  });

  describe('saveFormCategory - 保存表单分类', () => {
    it('should save form category successfully', async () => {
      mock.onPost(`${BASE_URL}/community/oa/formTemplate/category`).reply(200, 'new-category-id');

      const result = await saveFormCategory({ name: '新分类' });
      expect(result.data).toBe('new-category-id');
    });
  });

  describe('deleteFormCategory - 删除表单分类', () => {
    it('should delete form category successfully', async () => {
      mock.onDelete(`${BASE_URL}/community/oa/formTemplate/category/c1`).reply(200);

      await expect(deleteFormCategory('c1')).resolves.toBeUndefined();
    });
  });
});

describe('表单版本历史 API', () => {
  describe('fetchFormVersionHistory - 获取表单版本历史', () => {
    it('should return form version history', async () => {
      const mockData = [{ id: 'v1', version: 1, createTime: '2024-01-01' }];
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/f1/version-history`).reply(200, mockData);

      const result = await fetchFormVersionHistory('f1');
      expect(result.data).toHaveLength(1);
    });
  });
});

describe('表单数据 API', () => {
  describe('fetchFormDataPage - 分页查询表单数据', () => {
    it('should return form data page', async () => {
      const mockData = { data: [{ seqId: 'd1', formId: 'f1' }], totalCount: 1 };
      mock.onPost(`${BASE_URL}/community/oa/formTemplate/data/page`).reply(200, mockData);

      const result = await fetchFormDataPage({ formId: 'f1', pageNum: 1 });
      expect(result.data.data).toHaveLength(1);
    });
  });

  describe('fetchFormDataDetail - 获取表单数据详情', () => {
    it('should return form data detail', async () => {
      const mockData = { seqId: 'd1', formId: 'f1', data: { name: '张三' } };
      mock.onGet(`${BASE_URL}/community/oa/formTemplate/data/d1`).reply(200, mockData);

      const result = await fetchFormDataDetail('d1');
      expect(result.data.seqId).toBe('d1');
    });
  });
});
