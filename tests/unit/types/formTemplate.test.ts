/**
 * 表单模板类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  FormTemplateItem,
  FormTemplateDetail,
  FormTemplateQuery,
  FormTemplateSaveParams,
  FormCategoryItem,
  FormCategoryTreeNode,
  FormCategorySaveParams,
  FormField,
  FormVersionHistory,
  FormDataRecord,
} from '@/types/api/formTemplate';

describe('formTemplate.ts 类型定义测试', () => {
  describe('FormTemplateItem 表单模板列表项', () => {
    it('应该允许创建完整的表单模板项', () => {
      const item: FormTemplateItem = {
        formId: 'F001',
        formName: '请假申请模板',
        formGroup: 'leave',
        formGroupName: '请假申请',
        formVersion: 'v2.0',
        description: '用于提交请假申请的表单模板',
        updateTime: '2026-04-01 10:00:00',
        createTime: '2026-01-01 00:00:00',
        createUserName: '管理员',
      };

      expect(item.formName).toBe('请假申请模板');
      expect(item.formVersion).toBe('v2.0');
    });

    it('应该支持最小化创建', () => {
      const item: FormTemplateItem = {};

      expect(item.formId).toBeUndefined();
      expect(item.formName).toBeUndefined();
    });
  });

  describe('FormTemplateDetail 表单模板详情', () => {
    it('应该允许创建完整的表单模板详情', () => {
      const detail: FormTemplateDetail = {
        formId: 'F001',
        formName: '请假申请模板',
        formGroup: 'leave',
        formGroupName: '请假申请',
        formVersion: 'v2.0',
        description: '用于提交请假申请的表单模板',
        updateTime: '2026-04-01 10:00:00',
        createTime: '2026-01-01 00:00:00',
        createUserName: '管理员',
        formContent: '<form>...</form>',
        formDesignJson: '{"components": []}',
        marketFlag: 1,
        recommendFlag: 1,
        boutiqueFlag: 1,
        selectedFlag: 0,
        mostUsedFlag: 1,
        newFlag: 0,
        priceType: 2,
        price: 299,
        trialDays: 7,
        industry: '通用',
        tags: '请假,审批,工作流',
        coverImage: 'https://example.com/cover.jpg',
        previewImages: ['https://example.com/preview1.jpg', 'https://example.com/preview2.jpg'],
        formIntro: '这是一个请假申请表单模板，支持多种请假类型...',
      };

      expect(detail.marketFlag).toBe(1);
      expect(detail.priceType).toBe(2);
      expect(detail.price).toBe(299);
      expect(detail.previewImages).toHaveLength(2);
    });

    it('应该支持免费模板', () => {
      const detail: FormTemplateDetail = {
        formId: 'F002',
        formName: '免费模板',
        priceType: 0,
        price: 0,
      };

      expect(detail.priceType).toBe(0);
      expect(detail.price).toBe(0);
    });
  });

  describe('FormTemplateQuery 表单模板查询参数', () => {
    it('应该支持完整的查询参数', () => {
      const query: FormTemplateQuery = {
        pageNum: 1,
        pageSize: 20,
        formName: '请假',
        description: '审批',
        formGroup: 'leave',
      };

      expect(query.pageNum).toBe(1);
      expect(query.formName).toBe('请假');
    });

    it('应该支持空查询', () => {
      const query: FormTemplateQuery = {};

      expect(query.formName).toBeUndefined();
    });
  });

  describe('FormTemplateSaveParams 表单模板保存参数', () => {
    it('应该支持创建新模板', () => {
      const params: FormTemplateSaveParams = {
        formName: '新建模板',
        formGroup: 'custom',
        description: '自定义表单模板',
        formContent: '<form>...</form>',
        formDesignJson: '{"components": []}',
        marketFlag: 0,
        recommendFlag: 0,
        priceType: 0,
        price: 0,
      };

      expect(params.formName).toBe('新建模板');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有模板', () => {
      const params: FormTemplateSaveParams = {
        formId: 'F001',
        formName: '更新模板',
        formGroup: 'leave',
      };

      expect(params.formId).toBe('F001');
    });

    it('应该支持付费模板设置', () => {
      const params: FormTemplateSaveParams = {
        formName: '付费模板',
        marketFlag: 1,
        priceType: 1,
        price: 599,
        trialDays: 7,
      };

      expect(params.priceType).toBe(1);
      expect(params.price).toBe(599);
    });
  });

  describe('FormCategoryItem 表单分类项', () => {
    it('应该正确表示表单分类', () => {
      const category: FormCategoryItem = {
        id: 'C001',
        name: '请假申请',
        sortNo: 1,
        parentId: '0',
        parentIds: '0',
        parentNames: '根分类',
        children: [
          { id: 'C002', name: '年假申请', sortNo: 1, parentId: 'C001' },
          { id: 'C003', name: '病假申请', sortNo: 2, parentId: 'C001' },
        ],
      };

      expect(category.name).toBe('请假申请');
      expect(category.children).toHaveLength(2);
    });

    it('应该支持空分类', () => {
      const category: FormCategoryItem = {
        id: 'C004',
        name: '空分类',
        sortNo: 1,
      };

      expect(category.children).toBeUndefined();
    });
  });

  describe('FormCategoryTreeNode 表单分类树节点', () => {
    it('应该正确表示树节点', () => {
      const node: FormCategoryTreeNode = {
        key: 'C001',
        title: '请假申请',
        value: 'C001',
        children: [
          { key: 'C002', title: '年假申请', value: 'C002' },
        ],
      };

      expect(node.key).toBe('C001');
      expect(node.children).toHaveLength(1);
    });
  });

  describe('FormField 表单字段', () => {
    it('应该正确表示表单字段', () => {
      const field: FormField = {
        fieldName: 'leaveType',
        fieldLabel: '请假类型',
        fieldType: 'select',
        required: true,
        defaultValue: '年假',
      };

      expect(field.fieldName).toBe('leaveType');
      expect(field.required).toBe(true);
    });
  });

  describe('FormVersionHistory 表单版本历史', () => {
    it('应该正确表示版本历史', () => {
      const history: FormVersionHistory = {
        id: 'H001',
        formId: 'F001',
        formVersion: 'v2.0',
        description: '更新了字段验证规则',
        createUserName: '管理员',
        createTime: '2026-04-01 10:00:00',
      };

      expect(history.formVersion).toBe('v2.0');
      expect(history.description).toBe('更新了字段验证规则');
    });
  });

  describe('FormDataRecord 表单数据记录', () => {
    it('应该正确表示表单数据记录', () => {
      const record: FormDataRecord = {
        id: 'R001',
        formId: 'F001',
        seqId: 'SEQ202604070001',
        dataJson: '{"leaveType": "年假", "days": 5}',
        createBy: 'zhangsan',
        createTime: '2026-04-07 10:00:00',
        updateTime: '2026-04-07 10:00:00',
      };

      expect(record.seqId).toBe('SEQ202604070001');
      expect(record.dataJson).toContain('年假');
    });
  });
});
