/**
 * BI报表模块 API 测试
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
  downloadExportFile
} from '@/service/api/modules/bi';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchOverviewData - 获取数据概览', () => {
  it('应返回数据概览', async () => {
    const mockData = {
      totalProjects: 100,
      totalTasks: 500,
      completedTasks: 350,
      overdueTasks: 20
    };
    mock.onGet(`${BASE_URL}/bi/overview`).reply(200, mockData);

    const result = await fetchOverviewData();
    expect(result.data.totalProjects).toBe(100);
  });

  it('应支持查询参数', async () => {
    mock.onGet(`${BASE_URL}/bi/overview`).reply(200, {});

    await fetchOverviewData({ startDate: '2024-01-01', endDate: '2024-12-31' });
    expect(mock.history.get[0].params).toBeDefined();
  });

  it('应处理 API 错误', async () => {
    mock.onGet(`${BASE_URL}/bi/overview`).reply(500, 'Server error');

    await expect(fetchOverviewData()).rejects.toThrow();
  });
});

describe('fetchProjectStatusStats - 获取项目状态分布', () => {
  it('应返回项目状态统计', async () => {
    const mockData = [
      { status: '进行中', count: 50 },
      { status: '已完成', count: 30 },
      { status: '已暂停', count: 20 }
    ];
    mock.onGet(`${BASE_URL}/bi/project/status`).reply(200, mockData);

    const result = await fetchProjectStatusStats();
    expect(result.data).toHaveLength(3);
  });

  it('应支持查询参数', async () => {
    mock.onGet(`${BASE_URL}/bi/project/status`).reply(200, []);

    await fetchProjectStatusStats({ startDate: '2024-01-01' });
    expect(mock.history.get[0].params).toBeDefined();
  });
});

describe('fetchProjectTrendData - 获取项目趋势数据', () => {
  it('应返回项目趋势数据', async () => {
    const mockData = [
      { date: '2024-01', count: 10 },
      { date: '2024-02', count: 15 }
    ];
    mock.onGet(`${BASE_URL}/bi/project/trend`).reply(200, mockData);

    const result = await fetchProjectTrendData();
    expect(result.data).toHaveLength(2);
  });

  it('应处理空数据', async () => {
    mock.onGet(`${BASE_URL}/bi/project/trend`).reply(200, []);

    const result = await fetchProjectTrendData();
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchProjectCategoryStats - 获取项目分类统计', () => {
  it('应返回项目分类统计', async () => {
    const mockData = [
      { category: '研发', count: 40 },
      { category: '运营', count: 30 }
    ];
    mock.onGet(`${BASE_URL}/bi/project/category`).reply(200, mockData);

    const result = await fetchProjectCategoryStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchProjectProgressStats - 获取项目进度分布', () => {
  it('应返回项目进度统计', async () => {
    const mockData = [
      { progress: '0-25%', count: 10 },
      { progress: '25-50%', count: 20 },
      { progress: '50-75%', count: 30 },
      { progress: '75-100%', count: 40 }
    ];
    mock.onGet(`${BASE_URL}/bi/project/progress`).reply(200, mockData);

    const result = await fetchProjectProgressStats();
    expect(result.data).toHaveLength(4);
  });
});

describe('fetchTaskStatusStats - 获取任务状态分布', () => {
  it('应返回任务状态统计', async () => {
    const mockData = [
      { status: '待办', count: 100 },
      { status: '进行中', count: 50 },
      { status: '已完成', count: 200 }
    ];
    mock.onGet(`${BASE_URL}/bi/task/status`).reply(200, mockData);

    const result = await fetchTaskStatusStats();
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchTaskPriorityStats - 获取任务优先级分布', () => {
  it('应返回任务优先级统计', async () => {
    const mockData = [
      { priority: '高', count: 30 },
      { priority: '中', count: 50 },
      { priority: '低', count: 20 }
    ];
    mock.onGet(`${BASE_URL}/bi/task/priority`).reply(200, mockData);

    const result = await fetchTaskPriorityStats();
    expect(result.data).toHaveLength(3);
  });
});

describe('fetchTaskTrendData - 获取任务趋势数据', () => {
  it('应返回任务趋势数据', async () => {
    const mockData = [
      { date: '2024-01', created: 50, completed: 40 },
      { date: '2024-02', created: 60, completed: 55 }
    ];
    mock.onGet(`${BASE_URL}/bi/task/trend`).reply(200, mockData);

    const result = await fetchTaskTrendData();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTaskMemberStats - 获取任务人员统计', () => {
  it('应返回任务人员统计', async () => {
    const mockData = [
      { userId: 'user-1', userName: '张三', taskCount: 20 },
      { userId: 'user-2', userName: '李四', taskCount: 15 }
    ];
    mock.onGet(`${BASE_URL}/bi/task/member`).reply(200, mockData);

    const result = await fetchTaskMemberStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTeamEfficiencyStats - 获取团队效率统计', () => {
  it('应返回团队效率统计', async () => {
    const mockData = [
      { team: '研发部', efficiency: 0.85, avgDuration: 5.2 },
      { team: '运营部', efficiency: 0.90, avgDuration: 3.8 }
    ];
    mock.onGet(`${BASE_URL}/bi/team/efficiency`).reply(200, mockData);

    const result = await fetchTeamEfficiencyStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchTeamWorkloadStats - 获取团队工作量统计', () => {
  it('应返回团队工作量统计', async () => {
    const mockData = [
      { userId: 'user-1', userName: '张三', workload: 80 },
      { userId: 'user-2', userName: '李四', workload: 65 }
    ];
    mock.onGet(`${BASE_URL}/bi/team/workload`).reply(200, mockData);

    const result = await fetchTeamWorkloadStats();
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchBIDashboardData - 获取BI仪表盘综合数据', () => {
  it('应返回仪表盘数据', async () => {
    const mockData = {
      overview: { totalProjects: 100 },
      projectStats: { inProgress: 50 },
      taskStats: { todo: 30 }
    };
    mock.onGet(`${BASE_URL}/bi/dashboard`).reply(200, mockData);

    const result = await fetchBIDashboardData();
    expect(result.data.overview.totalProjects).toBe(100);
  });

  it('应支持查询参数', async () => {
    mock.onGet(`${BASE_URL}/bi/dashboard`).reply(200, {});

    await fetchBIDashboardData({ startDate: '2024-01-01' });
    expect(mock.history.get[0].params).toBeDefined();
  });
});

describe('exportBIReport - 导出BI报表', () => {
  it('应成功导出报表', async () => {
    const blobData = new Blob(['report data'], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/bi/export`).reply(200, blobData);

    const result = await exportBIReport({ format: 'excel', type: 'project' });
    expect(result).resolves.toBeDefined();
  });

  it('应发送导出选项', async () => {
    const blobData = new Blob(['report data'], { type: 'application/vnd.ms-excel' });
    mock.onPost(`${BASE_URL}/bi/export`).reply(200, blobData);

    await exportBIReport({ format: 'excel', type: 'task', dateRange: '2024-01-01,2024-12-31' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('generateExportTask - 生成导出任务', () => {
  it('应成功创建导出任务', async () => {
    const mockData = { taskId: 'task-123' };
    mock.onPost(`${BASE_URL}/bi/export/task`).reply(200, mockData);

    const result = await generateExportTask({ format: 'excel' });
    expect(result.data.taskId).toBe('task-123');
  });

  it('应发送导出选项', async () => {
    mock.onPost(`${BASE_URL}/bi/export/task`).reply(200, { taskId: 'task-1' });

    await generateExportTask({ format: 'pdf', type: 'task' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('getExportTaskStatus - 获取导出任务状态', () => {
  it('应返回任务状态', async () => {
    const mockData = {
      taskId: 'task-123',
      status: 'processing',
      progress: 50
    };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.status).toBe('processing');
    expect(result.data.progress).toBe(50);
  });

  it('应处理已完成状态', async () => {
    const mockData = {
      taskId: 'task-123',
      status: 'completed',
      downloadUrl: '/download/task-123.xlsx'
    };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.status).toBe('completed');
    expect(result.data.downloadUrl).toBeDefined();
  });

  it('应处理失败状态', async () => {
    const mockData = {
      taskId: 'task-123',
      status: 'failed',
      error: '导出失败'
    };
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/status`).reply(200, mockData);

    const result = await getExportTaskStatus('task-123');
    expect(result.data.status).toBe('failed');
  });
});

describe('downloadExportFile - 下载导出文件', () => {
  it('应成功下载文件', async () => {
    const blobData = new Blob(['file content'], { type: 'application/vnd.ms-excel' });
    mock.onGet(`${BASE_URL}/bi/export/task/task-123/download`).reply(200, blobData);

    const result = await downloadExportFile('task-123');
    expect(result).resolves.toBeDefined();
  });

  it('应使用正确的任务ID', async () => {
    const blobData = new Blob(['file content'], { type: 'application/vnd.ms-excel' });
    mock.onGet(`${BASE_URL}/bi/export/task/task-456/download`).reply(200, blobData);

    await downloadExportFile('task-456');
    expect(mock.history.get[0].url).toContain('task-456');
  });
});
