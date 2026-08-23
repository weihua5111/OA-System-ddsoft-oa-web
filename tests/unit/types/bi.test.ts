/**
 * BI报表模块类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  ApiResult,
  PageResult,
  OverviewCard,
  OverviewData,
  ProjectStatusStats,
  ProjectTrendData,
  ProjectCategoryStats,
  ProjectProgressStats,
  TaskStatusStats,
  TaskPriorityStats,
  TaskTrendData,
  TaskMemberStats,
  TaskDistributionStats,
  TeamEfficiencyStats,
  TeamWorkloadStats,
  ExportFormat,
  ExportDataType,
  ExportOptions,
  ExportColumn,
  ExportConfig,
  DateRangePreset,
  FilterOptions,
  BIDashboardData,
  StatisticsQuery,
  ExportQuery,
} from '@/types/api/bi';

describe('bi.ts 类型定义测试', () => {
  describe('ApiResult 通用API响应', () => {
    it('应该正确表示成功响应', () => {
      const result: ApiResult<{ count: number }> = {
        code: 200,
        msg: 'success',
        data: { count: 100 },
      };

      expect(result.code).toBe(200);
      expect(result.data.count).toBe(100);
    });

    it('应该支持错误响应', () => {
      const result: ApiResult<null> = {
        code: 500,
        msg: 'Internal server error',
        data: null,
      };

      expect(result.code).toBe(500);
      expect(result.data).toBeNull();
    });

    it('应该支持泛型类型', () => {
      const result: ApiResult<string[]> = {
        code: 200,
        msg: 'success',
        data: ['item1', 'item2', 'item3'],
      };

      expect(result.data).toHaveLength(3);
      expect(result.data[0]).toBe('item1');
    });
  });

  describe('PageResult 分页结果', () => {
    it('应该正确表示分页数据', () => {
      const result: PageResult<{ id: number; name: string }> = {
        list: [
          { id: 1, name: '项目一' },
          { id: 2, name: '项目二' },
        ],
        pagination: {
          page: 1,
          pageSize: 10,
          total: 100,
          totalPages: 10,
        },
      };

      expect(result.list).toHaveLength(2);
      expect(result.pagination.total).toBe(100);
    });

    it('应该支持空列表', () => {
      const result: PageResult<never> = {
        list: [],
        pagination: {
          page: 1,
          pageSize: 10,
          total: 0,
          totalPages: 0,
        },
      };

      expect(result.list).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
    });
  });

  describe('OverviewCard 数据概览卡片项', () => {
    it('应该正确表示概览卡片数据', () => {
      const card: OverviewCard = {
        label: '总项目数',
        value: 50,
        change: 10,
        changeType: 'up',
        icon: 'project',
        color: '#1890ff',
      };

      expect(card.label).toBe('总项目数');
      expect(card.value).toBe(50);
      expect(card.changeType).toBe('up');
    });

    it('应该支持字符串类型的值', () => {
      const card: OverviewCard = {
        label: '完成率',
        value: '85%',
      };

      expect(typeof card.value).toBe('string');
    });
  });

  describe('OverviewData 数据概览数据', () => {
    it('应该包含完整的概览统计数据', () => {
      const data: OverviewData = {
        totalProjects: 100,
        activeProjects: 30,
        completedProjects: 60,
        overdueProjects: 10,
        totalTasks: 500,
        completedTasks: 350,
        pendingTasks: 100,
        overdueTasks: 50,
        completionRate: 0.7,
        teamEfficiency: 0.85,
        avgTaskDuration: 5.2,
        onTimeRate: 0.9,
      };

      expect(data.totalProjects).toBe(100);
      expect(data.completionRate).toBe(0.7);
    });
  });

  describe('ProjectStatusStats 项目状态统计', () => {
    it('应该正确表示项目状态统计', () => {
      const stats: ProjectStatusStats = {
        status: 'active',
        statusName: '进行中',
        count: 30,
        percentage: 0.3,
        color: '#1890ff',
      };

      expect(stats.status).toBe('active');
      expect(stats.count).toBe(30);
    });
  });

  describe('ProjectTrendData 项目趋势数据', () => {
    it('应该正确表示项目趋势数据', () => {
      const trend: ProjectTrendData = {
        date: '2026-04-01',
        total: 100,
        completed: 20,
        active: 70,
        delayed: 10,
      };

      expect(trend.date).toBe('2026-04-01');
      expect(trend.total).toBe(100);
    });
  });

  describe('TaskStatusStats 任务状态统计', () => {
    it('应该正确表示任务状态统计', () => {
      const stats: TaskStatusStats = {
        status: 'completed',
        statusName: '已完成',
        count: 150,
        percentage: 0.5,
        color: '#52c41a',
      };

      expect(stats.status).toBe('completed');
      expect(stats.count).toBe(150);
    });
  });

  describe('TaskMemberStats 任务人员统计', () => {
    it('应该正确表示任务人员统计', () => {
      const stats: TaskMemberStats = {
        userId: 1,
        userName: '张三',
        avatar: 'https://example.com/avatar.jpg',
        totalTasks: 50,
        completedTasks: 40,
        overdueTasks: 2,
        completionRate: 0.8,
      };

      expect(stats.userName).toBe('张三');
      expect(stats.completionRate).toBe(0.8);
    });
  });

  describe('TeamEfficiencyStats 团队效率统计', () => {
    it('应该正确表示团队效率统计', () => {
      const stats: TeamEfficiencyStats = {
        userId: 1,
        userName: '李四',
        avatar: 'https://example.com/avatar2.jpg',
        efficiency: 0.92,
        completedTasks: 45,
        avgTaskDuration: 3.5,
        onTimeRate: 0.95,
      };

      expect(stats.efficiency).toBe(0.92);
      expect(stats.onTimeRate).toBe(0.95);
    });
  });

  describe('ExportFormat 导出格式枚举', () => {
    it('应该支持所有导出格式', () => {
      const formats: ExportFormat[] = ['excel', 'pdf', 'csv'];

      formats.forEach((format) => {
        expect(['excel', 'pdf', 'csv']).toContain(format);
      });
    });
  });

  describe('ExportDataType 导出数据类型枚举', () => {
    it('应该支持所有导出数据类型', () => {
      const types: ExportDataType[] = ['overview', 'project', 'task', 'team', 'all'];

      types.forEach((type) => {
        expect(['overview', 'project', 'task', 'team', 'all']).toContain(type);
      });
    });
  });

  describe('ExportOptions 导出选项', () => {
    it('应该正确表示完整的导出选项', () => {
      const options: ExportOptions = {
        format: 'excel',
        dataType: 'project',
        columns: ['name', 'status', 'progress'],
        includeCharts: true,
        dateRange: ['2026-01-01', '2026-04-01'],
        fileName: '项目统计报表',
      };

      expect(options.format).toBe('excel');
      expect(options.includeCharts).toBe(true);
    });

    it('应该支持可选的字段', () => {
      const options: ExportOptions = {
        format: 'pdf',
        dataType: 'overview',
      };

      expect(options.columns).toBeUndefined();
      expect(options.includeCharts).toBeUndefined();
    });
  });

  describe('DateRangePreset 日期范围快捷选项', () => {
    it('应该支持所有预设选项', () => {
      const presets: DateRangePreset[] = ['today', 'week', 'month', 'quarter', 'year', 'custom'];

      presets.forEach((preset) => {
        expect(['today', 'week', 'month', 'quarter', 'year', 'custom']).toContain(preset);
      });
    });
  });

  describe('BIDashboardData BI页面综合数据', () => {
    it('应该包含完整的BI页面数据', () => {
      const data: BIDashboardData = {
        overview: {
          totalProjects: 100,
          activeProjects: 30,
          completedProjects: 60,
          overdueProjects: 10,
          totalTasks: 500,
          completedTasks: 350,
          pendingTasks: 100,
          overdueTasks: 50,
          completionRate: 0.7,
          teamEfficiency: 0.85,
          avgTaskDuration: 5.2,
          onTimeRate: 0.9,
        },
        projectStats: {
          status: [
            { status: 'active', statusName: '进行中', count: 30, percentage: 0.3 },
          ],
          trend: [
            { date: '2026-04-01', total: 100, completed: 20, active: 70, delayed: 10 },
          ],
          category: [],
          progress: [],
        },
        taskStats: {
          status: [
            { status: 'completed', statusName: '已完成', count: 350, percentage: 0.7 },
          ],
          priority: [],
          trend: [],
          member: [],
          distribution: [],
        },
        teamStats: {
          efficiency: [],
          workload: [],
        },
        lastUpdateTime: '2026-04-07 12:00:00',
      };

      expect(data.overview.totalProjects).toBe(100);
      expect(data.projectStats.status).toHaveLength(1);
      expect(data.lastUpdateTime).toBe('2026-04-07 12:00:00');
    });
  });

  describe('StatisticsQuery 统计数据请求参数', () => {
    it('应该支持完整的查询参数', () => {
      const query: StatisticsQuery = {
        startDate: '2026-01-01',
        endDate: '2026-04-01',
        projectIds: ['p1', 'p2', 'p3'],
        userIds: [1, 2, 3],
        departmentIds: [10, 20],
      };

      expect(query.projectIds).toHaveLength(3);
      expect(query.userIds).toHaveLength(3);
    });

    it('应该支持空查询', () => {
      const query: StatisticsQuery = {};

      expect(query.startDate).toBeUndefined();
      expect(query.projectIds).toBeUndefined();
    });
  });

  describe('ExportQuery 导出请求参数', () => {
    it('应该包含统计查询和导出特定参数', () => {
      const query: ExportQuery = {
        startDate: '2026-01-01',
        endDate: '2026-04-01',
        format: 'excel',
        dataType: 'task',
        columns: ['title', 'status', 'assignee'],
      };

      expect(query.format).toBe('excel');
      expect(query.dataType).toBe('task');
    });
  });
});
