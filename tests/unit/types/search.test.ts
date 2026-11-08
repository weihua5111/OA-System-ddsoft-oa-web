/**
 * 全局搜索类型定义测试
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import type {
  DocumentSearchItem,
  FavoriteParams,
  OtherSearchItem,
  SearchFavorite,
  SearchHistory,
  SearchParams,
  SearchResult,
  WorkflowSearchItem
} from '@/types/api/search';
// SEARCH_TYPE / SEARCH_TYPE_OPTIONS 是运行期常量（对象与数组），必须用值导入，
// 用 import type 会在编译期被抹除，导致运行时读取 SEARCH_TYPE.ALL 报 undefined
import { SEARCH_TYPE, SEARCH_TYPE_OPTIONS } from '@/types/api/search';

describe('search.ts 类型定义测试', () => {
  describe('SEARCH_TYPE 搜索类型枚举', () => {
    it('应该包含正确的搜索类型', () => {
      expect(SEARCH_TYPE.ALL).toBe('all');
      expect(SEARCH_TYPE.WORKFLOW).toBe('workflow');
      expect(SEARCH_TYPE.DOCUMENT).toBe('document');
      expect(SEARCH_TYPE.TASK).toBe('task');
      expect(SEARCH_TYPE.MEETING).toBe('meeting');
      expect(SEARCH_TYPE.PROJECT).toBe('project');
      expect(SEARCH_TYPE.OBJECTIVE).toBe('objective');
      expect(SEARCH_TYPE.SCHEDULE).toBe('schedule');
      expect(SEARCH_TYPE.FILE).toBe('file');
      expect(SEARCH_TYPE.USER).toBe('user');
      expect(SEARCH_TYPE.FORM).toBe('form');
      expect(SEARCH_TYPE.NOTE).toBe('note');
      expect(SEARCH_TYPE.CONTRACT).toBe('contract');
      expect(SEARCH_TYPE.NOTICE).toBe('notice');
      expect(SEARCH_TYPE.COMMUNITY).toBe('community');
    });

    it('应该使用as const断言', () => {
      expect(SEARCH_TYPE).toEqual({
        ALL: 'all',
        WORKFLOW: 'workflow',
        DOCUMENT: 'document',
        TASK: 'task',
        MEETING: 'meeting',
        PROJECT: 'project',
        OBJECTIVE: 'objective',
        SCHEDULE: 'schedule',
        FILE: 'file',
        USER: 'user',
        FORM: 'form',
        NOTE: 'note',
        CONTRACT: 'contract',
        NOTICE: 'notice',
        COMMUNITY: 'community'
      });
    });
  });

  describe('SEARCH_TYPE_OPTIONS 搜索类型选项', () => {
    it('应该包含全部 15 个选项', () => {
      expect(SEARCH_TYPE_OPTIONS).toHaveLength(15);
      expect(SEARCH_TYPE_OPTIONS[0]).toEqual({ value: 'all', label: '全部' });
      expect(SEARCH_TYPE_OPTIONS[1]).toEqual({ value: 'workflow', label: '流程' });
      expect(SEARCH_TYPE_OPTIONS[2]).toEqual({ value: 'document', label: '文档' });
      expect(SEARCH_TYPE_OPTIONS.map(o => o.value)).toContain('task');
      expect(SEARCH_TYPE_OPTIONS.map(o => o.value)).toContain('community');
    });
  });

  describe('SearchParams 搜索参数', () => {
    it('应该允许创建完整的搜索参数', () => {
      const params: SearchParams = {
        keyword: 'FlowEngine',
        searchType: 'workflow',
        userId: 'U001',
        pageNum: 1,
        pageSize: 20
      };

      expect(params.keyword).toBe('FlowEngine');
      expect(params.searchType).toBe('workflow');
    });

    it('应该支持最小化创建', () => {
      const params: SearchParams = {
        keyword: '搜索关键词'
      };

      expect(params.keyword).toBe('搜索关键词');
      expect(params.searchType).toBeUndefined();
    });

    it('应该支持全部类型搜索', () => {
      const params: SearchParams = {
        keyword: '搜索',
        searchType: 'all'
      };

      expect(params.searchType).toBe('all');
    });
  });

  describe('WorkflowSearchItem 工作流搜索项', () => {
    it('应该正确表示工作流搜索项', () => {
      const item: WorkflowSearchItem = {
        procId: 'PROC001',
        procName: '请假申请流程',
        procKey: 'leave_process',
        procCategory: 'leave',
        status: 'running',
        createTime: '2026-04-01 00:00:00',
        updateTime: '2026-04-07 00:00:00'
      };

      expect(item.procName).toBe('请假申请流程');
      expect(item.procKey).toBe('leave_process');
      expect(item.status).toBe('running');
    });
  });

  describe('DocumentSearchItem 文档搜索项', () => {
    it('应该正确表示文档搜索项', () => {
      const item: DocumentSearchItem = {
        id: 1,
        title: 'FlowEngine开发文档',
        content: '这是一个关于FlowEngine的开发文档...',
        docType: 'markdown',
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        viewCount: 100
      };

      expect(item.title).toBe('FlowEngine开发文档');
      expect(item.docType).toBe('markdown');
      expect(item.viewCount).toBe(100);
    });
  });

  describe('OtherSearchItem 其他搜索项', () => {
    it('应该正确表示其他搜索项', () => {
      const item: OtherSearchItem = {
        module: 'project',
        title: 'FlowEngine项目',
        summary: '项目概述...',
        url: '/project/detail/1'
      };

      expect(item.module).toBe('project');
      expect(item.url).toBe('/project/detail/1');
    });
  });

  describe('SearchResult 搜索结果', () => {
    it('应该包含完整的搜索结果', () => {
      const result: SearchResult = {
        keyword: 'FlowEngine',
        searchType: 'all',
        totalCount: 100,
        workflows: [
          {
            procId: 'P001',
            procName: '请假流程',
            procKey: 'leave',
            procCategory: 'leave',
            status: 'running',
            createTime: '',
            updateTime: ''
          }
        ],
        documents: [
          {
            id: 1,
            title: '开发文档',
            content: '内容...',
            docType: 'md',
            createBy: 'admin',
            createTime: '',
            viewCount: 50
          }
        ],
        others: [{ module: 'project', title: '项目', summary: '项目', url: '/project/1' }],
        costTime: 125
      };

      expect(result.keyword).toBe('FlowEngine');
      expect(result.totalCount).toBe(100);
      expect(result.workflows).toHaveLength(1);
      expect(result.documents).toHaveLength(1);
      expect(result.others).toHaveLength(1);
      expect(result.costTime).toBe(125);
    });

    it('应该支持空结果', () => {
      const result: SearchResult = {
        keyword: '不存在',
        searchType: 'all',
        totalCount: 0,
        workflows: [],
        documents: [],
        others: [],
        costTime: 50
      };

      expect(result.totalCount).toBe(0);
      expect(result.workflows).toHaveLength(0);
    });
  });

  describe('SearchHistory 搜索历史记录', () => {
    it('应该正确表示搜索历史', () => {
      const history: SearchHistory = {
        id: 1,
        userId: 'U001',
        keyword: 'FlowEngine',
        searchType: 'workflow',
        sourceModule: 'search',
        resultCount: 50,
        clickCount: 10,
        createTime: '2026-04-07 10:00:00'
      };

      expect(history.keyword).toBe('FlowEngine');
      expect(history.resultCount).toBe(50);
      expect(history.clickCount).toBe(10);
    });
  });

  describe('SearchFavorite 搜索收藏', () => {
    it('应该正确表示搜索收藏', () => {
      const favorite: SearchFavorite = {
        id: 1,
        userId: 'U001',
        keyword: 'FlowEngine',
        name: 'FlowEngine相关搜索',
        searchType: 'all',
        filterParams: '{"category": "tech"}',
        remark: '收藏备注',
        sortOrder: 1,
        createTime: '2026-04-01 00:00:00',
        updateTime: '2026-04-07 00:00:00'
      };

      expect(favorite.name).toBe('FlowEngine相关搜索');
      expect(favorite.filterParams).toContain('tech');
    });
  });

  describe('FavoriteParams 收藏搜索参数', () => {
    it('应该支持创建收藏参数', () => {
      const params: FavoriteParams = {
        userId: 'U001',
        keyword: 'FlowEngine',
        name: '我的收藏',
        searchType: 'workflow',
        remark: '收藏备注'
      };

      expect(params.keyword).toBe('FlowEngine');
      expect(params.name).toBe('我的收藏');
    });

    it('应该支持最小化创建', () => {
      const params: FavoriteParams = {
        userId: 'U001',
        keyword: '搜索词'
      };

      expect(params.name).toBeUndefined();
      expect(params.remark).toBeUndefined();
    });
  });
});
