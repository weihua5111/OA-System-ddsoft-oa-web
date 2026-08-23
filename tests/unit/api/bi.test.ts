/**
 * BI报表 API 测试
 * @description 测试 modules/bi.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchOverviewData,
  fetchProjectStatusStats,
  fetchProjectTrendData,
  fetchProjectCategoryStats,
  fetchProjectProgressStats,
  fetchTaskStatusStats,
  fetchTaskPriorityStats,
  fetchTaskTrendData,
  fetchTaskMemberStats,
  fetchTeamEfficiencyStats,
  fetchTeamWorkloadStats,
  fetchBIDashboardData,
  exportBIReport,
  generateExportTask,
  getExportTaskStatus,
  downloadExportFile,
} from '@/service/api/modules/bi';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('数据概览 - fetchOverviewData', () => {
  it('should return overview data', async () => {
    const mockData = {
      totalProjects: 50,
      totalTasks: 200,
      completedTasks: 150,
      inProgressTasks: 50,
    };
    mock.onGet(`${BASE_URL}/bi/overview`).reply(200, mockData);

    const result = await fetchOverviewData();
    expect(result.data.totalProjects).toBe(50);
  });

  it('should pass query parameters', async () => {
    mock.onGet(`${BASE_URL}/bi/overview`).reply(200, {});
    await fetchOverviewData({ startDate: '2024-01-01', endDate: '2024-12-31' });
    expect(mock.history.get[0].params).toBeDefined();
  });
});

describe('fetchProjectStatusStats - 项目状态分布', () => {
  it('should return project status stats', async () => {
    const mockData = [
      { status: '进行中', count: 30 },
      { status: '已完成', count: 20 },
    ];
    mock.onGet(`${BASE_URL}/bi/project/status`).reply(200, mockData);

    const result = await fetchProjectStatusStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchProjectTrendData - 项目趋势数据', () => {
  it('should return project trend data', async () => {
    const mockData = [
      { date: '2024-01', count: 5 },
      { date: '2024-02', count: 8 },
    ];
    mock.onGet(`${BASE_URL}/bi/project/trend`).reply(200, mockData);

    const result = await fetchProjectTrendData();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchProjectCategoryStats - 项目分类统计', () => {
  it('should return category stats', async () => {
    const mockData = [
      { category: '技术', count: 25 },
      { category: '运营', count: 15 },
    ];
    mock.onGet(`${BASE_URL}/bi/project/category`).reply(200, mockData);

    const result = await fetchProjectCategoryStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchProjectProgressStats - 项目进度分布', () => {
  it('should return progress stats', async () => {
    const mockData = [
      { progress: '0-25%', count: 10 },
      { progress: '25-50%', count: 15 },
    ];
    mock.onGet(`${BASE_URL}/bi/project/progress`).reply(200, mockData);

    const result = await fetchProjectProgressStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTaskStatusStats - 任务状态分布', () => {
  it('should return task status stats', async () => {
    const mockData = [
      { status: '待处理', count: 30 },
      { status: '进行中', count: 20 },
      { status: '已完成', count: 50 },
    ];
    mock.onGet(`${BASE_URL}/bi/task/status`).reply(200, mockData);

    const result = await fetchTaskStatusStats();
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchTaskPriorityStats - 任务优先级分布', () => {
  it('should return priority stats', async () => {
    const mockData = [
      { priority: '高', count: 10 },
      { priority: '中', count: 30 },
      { priority: '低', count: 20 },
    ];
    mock.onGet(`${BASE_URL}/bi/task/priority`).reply(200, mockData);

    const result = await fetchTaskPriorityStats();
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchTaskTrendData - 任务趋势数据', () => {
  it('should return task trend data', async () => {
    const mockData = [
      { date: '2024-01', created: 10, completed: 8 },
      { date: '2024-02', created: 15, completed: 12 },
    ];
    mock.onGet(`${BASE_URL}/bi/task/trend`).reply(200, mockData);

    const result = await fetchTaskTrendData();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTaskMemberStats - 任务人员统计', () => {
  it('should return member stats', async () => {
    const mockData = [
      { member: '张三', taskCount: 25 },
      { member: '李四', taskCount: 20 },
    ];
    mock.onGet(`${BASE_URL}/bi/task/member`).reply(200, mockData);

    const result = await fetchTaskMemberStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTeamEfficiencyStats - 团队效率统计', () => {
  it('should return team efficiency stats', async () => {
    const mockData = [
      { team: '前端组', efficiency: 95 },
      { team: '后端组', efficiency: 88 },
    ];
    mock.onGet(`${BASE_URL}/bi/team/efficiency`).reply(200, mockData);

    const result = await fetchTeamEfficiencyStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTeamWorkloadStats - 团队工作量统计', () => {
  it('should return team workload stats', async () => {
    const mockData = [
      { team: '前端组', workload: 80 },
      { team: '后端组', workload: 65 },
    ];
    mock.onGet(`${BASE_URL}/bi/team/workload`).reply(200, mockData);

    const result = await fetchTeamWorkloadStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchBIDashboardData - BI仪表盘综合数据', () => {
  it('should return dashboard data', async () => {
    const mockData = {
      overview: { totalProjects: 50 },
      projectStats: [],
      taskStats: [],
    };
    mock.onGet(`${BASE_URL}/bi/dashboard`).reply(200, mockData);

    const result = await fetchBIDashboardData();
    expect(result.data.overview).toBeDefined();
  });
});

describe('exportBIReport - 导出BI报表', () => {
  it('should export report successfully', async () => {
    const blobData = new Blob([''], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/bi/export`).reply(200, blobData);

    const result = await exportBIReport({ type: 'project', format: 'excel' });
    expect(result).toBeDefined();
  });
});

describe('generateExportTask - 生成导出任务', () => {
  it('should generate export task successfully', async () => {
    const mockData = { taskId: 'task-123' };
    mock.onPost(`${BASE_URL}/bi/export/task`).reply(200, mockData);

    const result = await generateExportTask({ type: 'task', format: 'pdf' });
    expect(result.data.taskId).toBe('task-123');
  });
});

describe('getExportTaskStatus - 获取导出任务状态', () => {
  it('should return task status', async () => {
    const mockData = {
      taskId: 'task-123',
      status: 'completed',
      progress: 100,
      downloadUrl: '/downloads/report.xlsx',
    };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.status).toBe('completed');
    expect(result.data.downloadUrl).toBeDefined();
  });

  it('should handle pending status', async () => {
    const mockData = { taskId: 'task-123', status: 'pending', progress: 0 };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.status).toBe('pending');
  });

  it('should handle processing status', async () => {
    const mockData = { taskId: 'task-123', status: 'processing', progress: 50 };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.progress).toBe(50);
  });

  it('should handle failed status', async () => {
    const mockData = { taskId: 'task-123', status: 'failed' };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.status).toBe('failed');
  });
});

describe('downloadExportFile - 下载导出文件', () => {
  it('should download export file successfully', async () => {
    const blobData = new Blob([''], { type: 'application/zip' });
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/download`).reply(200, blobData);

    const result = await downloadExportFile('task-123');
    expect(result).toBeDefined();
  });
});
