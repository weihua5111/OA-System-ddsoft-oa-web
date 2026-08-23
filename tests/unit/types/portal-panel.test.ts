/**
 * 门户面板类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  PanelItem,
  PortalPanel,
  PortalUserLayout,
  HomePanelData,
  PortalPanelSaveDTO,
  PortalUserLayoutSaveDTO,
  PanelDataQueryDTO,
} from '@/types/api/portal-panel';

describe('portal-panel.ts 类型定义测试', () => {
  describe('PanelItem 面板项配置', () => {
    it('应该允许创建完整的面板项', () => {
      const item: PanelItem = {
        instanceId: 'PI001',
        panelId: 'P001',
        panelCode: 'project_stats',
        panelName: '项目统计',
        componentPath: '/components/ProjectStats',
        configJson: '{"refreshInterval": 300}',
        dataApi: '/api/project/stats',
        span: 6,
        height: 300,
        x: 0,
        y: 0,
        sort: 1,
        collapsed: false,
        refreshing: false,
      };

      expect(item.panelCode).toBe('project_stats');
      expect(item.panelName).toBe('项目统计');
      expect(item.span).toBe(6);
    });

    it('应该支持收起状态', () => {
      const item: PanelItem = {
        instanceId: 'PI002',
        panelId: 'P002',
        panelCode: 'task_list',
        panelName: '任务列表',
        componentPath: '/components/TaskList',
        configJson: '{}',
        dataApi: '/api/task/list',
        span: 12,
        height: 400,
        x: 0,
        y: 0,
        sort: 2,
        collapsed: true,
        refreshing: false,
      };

      expect(item.collapsed).toBe(true);
    });
  });

  describe('PortalPanel 面板配置', () => {
    it('应该正确表示面板配置', () => {
      const panel: PortalPanel = {
        id: 'P001',
        panelCode: 'project_stats',
        panelName: '项目统计',
        panelType: 'chart',
        category: 'project',
        icon: 'i-carbon-chart-bar',
        description: '展示项目统计数据的图表面板',
        configJson: '{"chartType": "bar"}',
        dataApi: '/api/project/stats',
        componentPath: '/components/ProjectStats',
        sortNo: 1,
        status: '1',
        userConfigurable: '1',
        defaultSpan: 6,
        defaultHeight: 300,
        createTime: '2026-04-01 00:00:00',
      };

      expect(panel.panelCode).toBe('project_stats');
      expect(panel.panelType).toBe('chart');
      expect(panel.icon).toBe('i-carbon-chart-bar');
    });
  });

  describe('PortalUserLayout 用户布局', () => {
    it('应该正确表示用户布局', () => {
      const layout: PortalUserLayout = {
        id: 'L001',
        userId: 1,
        layoutName: '我的工作台',
        layoutType: 'custom',
        layoutConfig: '{"columns": 2, "gap": 16}',
        isDefault: '1',
        status: '1',
        sortNo: 1,
        remark: '自定义工作台布局',
        createTime: '2026-04-01 00:00:00',
        updateTime: '2026-04-07 00:00:00',
      };

      expect(layout.layoutName).toBe('我的工作台');
      expect(layout.layoutType).toBe('custom');
      expect(layout.isDefault).toBe('1');
    });
  });

  describe('HomePanelData 首页面板数据', () => {
    it('应该包含完整的首页数据', () => {
      const data: HomePanelData = {
        layout: {
          id: 'L001',
          userId: 1,
          layoutName: '我的工作台',
          layoutType: 'custom',
          layoutConfig: '{}',
          isDefault: '1',
          status: '1',
          sortNo: 1,
          remark: '',
          createTime: '',
          updateTime: '',
        },
        panels: [
          {
            instanceId: 'PI001',
            panelId: 'P001',
            panelCode: 'stats',
            panelName: '统计',
            componentPath: '/components/Stats',
            configJson: '{}',
            dataApi: '/api/stats',
            span: 6,
            height: 200,
            x: 0,
            y: 0,
            sort: 1,
            collapsed: false,
            refreshing: false,
          },
        ],
        panelData: {
          project_stats: { total: 100, completed: 80 },
          task_list: { total: 500, pending: 100 },
        },
      };

      expect(data.layout?.layoutName).toBe('我的工作台');
      expect(data.panels).toHaveLength(1);
      expect(data.panelData.project_stats).toBeDefined();
    });

    it('应该支持空布局', () => {
      const data: HomePanelData = {
        layout: null,
        panels: [],
        panelData: {},
      };

      expect(data.layout).toBeNull();
      expect(data.panels).toHaveLength(0);
    });
  });

  describe('PortalPanelSaveDTO 面板保存DTO', () => {
    it('应该支持创建新面板', () => {
      const params: PortalPanelSaveDTO = {
        panelCode: 'custom_panel',
        panelName: '自定义面板',
        panelType: 'custom',
        category: 'custom',
        icon: 'i-carbon-add',
        description: '用户自定义面板',
        configJson: '{}',
        dataApi: '/api/custom',
        componentPath: '/components/CustomPanel',
        sortNo: 1,
        status: '1',
        userConfigurable: '1',
        defaultSpan: 6,
        defaultHeight: 300,
      };

      expect(params.panelCode).toBe('custom_panel');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有面板', () => {
      const params: PortalPanelSaveDTO = {
        id: 'P001',
        panelCode: 'updated_panel',
        panelName: '更新面板',
      };

      expect(params.id).toBe('P001');
    });
  });

  describe('PortalUserLayoutSaveDTO 用户布局保存DTO', () => {
    it('应该支持创建新布局', () => {
      const params: PortalUserLayoutSaveDTO = {
        userId: 1,
        layoutName: '新建布局',
        layoutType: 'custom',
        layoutConfig: '{"columns": 3}',
        isDefault: '0',
        status: '1',
        sortNo: 1,
        remark: '备注',
      };

      expect(params.layoutName).toBe('新建布局');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有布局', () => {
      const params: PortalUserLayoutSaveDTO = {
        id: 'L001',
        layoutName: '更新布局',
        layoutConfig: '{"columns": 2}',
      };

      expect(params.id).toBe('L001');
    });

    it('应该支持设置默认布局', () => {
      const params: PortalUserLayoutSaveDTO = {
        layoutName: '默认布局',
        layoutConfig: '{}',
        isDefault: '1',
      };

      expect(params.isDefault).toBe('1');
    });
  });

  describe('PanelDataQueryDTO 面板数据查询DTO', () => {
    it('应该支持完整查询参数', () => {
      const params: PanelDataQueryDTO = {
        layoutId: 'L001',
        layoutType: 'custom',
        panelCodes: 'stats,tasks,meetings',
        userId: 1,
      };

      expect(params.layoutId).toBe('L001');
      expect(params.panelCodes).toContain('stats');
    });

    it('应该支持最小化查询', () => {
      const params: PanelDataQueryDTO = {
        layoutId: 'L001',
      };

      expect(params.layoutType).toBeUndefined();
      expect(params.panelCodes).toBeUndefined();
    });
  });
});
