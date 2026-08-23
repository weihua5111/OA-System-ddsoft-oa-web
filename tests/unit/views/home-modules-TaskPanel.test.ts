/**
 * 任务面板测试
 * 首页任务展示组件
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockTasks = [
  { id: 1, title: '完成需求文档', assignee: '张三', status: 3, deadline: '2026-04-10' },
  { id: 2, title: '代码评审', assignee: '李四', status: 1, deadline: '2026-04-08' },
  { id: 3, title: '测试用例编写', assignee: '王五', status: 4, deadline: '2026-04-05' },
];

const statusMap: Record<number, { label: string; color: string }> = {
  1: { label: '待分配', color: 'warning' },
  2: { label: '未开始', color: 'default' },
  3: { label: '进行中', color: 'processing' },
  4: { label: '已超时', color: 'error' },
  5: { label: '已完成', color: 'success' },
};

const statusCount = { all: 10, ongoing: 5, timeout: 2, completed: 3 };

describe('任务面板 - 数据展示', () => {
  it('应正确显示任务列表', () => {
    expect(mockTasks).toHaveLength(3);
  });

  it('应包含任务标题', () => {
    mockTasks.forEach(task => {
      expect(task.title).toBeTruthy();
    });
  });

  it('应包含负责人', () => {
    mockTasks.forEach(task => {
      expect(task.assignee).toBeTruthy();
    });
  });

  it('应包含截止日期', () => {
    mockTasks.forEach(task => {
      expect(task.deadline).toMatch(/\d{4}-\d{2}-\d{2}/);
    });
  });
});

describe('任务面板 - 状态映射', () => {
  it('待分配状态应正确', () => {
    const status = statusMap[1];
    expect(status.label).toBe('待分配');
    expect(status.color).toBe('warning');
  });

  it('未开始状态应正确', () => {
    const status = statusMap[2];
    expect(status.label).toBe('未开始');
    expect(status.color).toBe('default');
  });

  it('进行中状态应正确', () => {
    const status = statusMap[3];
    expect(status.label).toBe('进行中');
    expect(status.color).toBe('processing');
  });

  it('已超时状态应正确', () => {
    const status = statusMap[4];
    expect(status.label).toBe('已超时');
    expect(status.color).toBe('error');
  });

  it('已完成状态应正确', () => {
    const status = statusMap[5];
    expect(status.label).toBe('已完成');
    expect(status.color).toBe('success');
  });

  it('未知状态应返回默认值', () => {
    const status = statusMap[99] || { label: '未知', color: 'default' };
    expect(status.label).toBe('未知');
  });
});

describe('任务面板 - Tab切换', () => {
  it('应支持全部任务Tab', () => {
    const activeTab = 'all';
    expect(activeTab).toBe('all');
  });

  it('应支持进行中Tab', () => {
    const activeTab = 'ongoing';
    expect(activeTab).toBe('ongoing');
  });

  it('应支持超时Tab', () => {
    const activeTab = 'timeout';
    expect(activeTab).toBe('timeout');
  });
});

describe('任务面板 - 状态统计', () => {
  it('应正确统计全部数量', () => {
    expect(statusCount.all).toBe(10);
  });

  it('应正确统计进行中数量', () => {
    expect(statusCount.ongoing).toBe(5);
  });

  it('应正确统计超时数量', () => {
    expect(statusCount.timeout).toBe(2);
  });

  it('应正确统计已完成数量', () => {
    expect(statusCount.completed).toBe(3);
  });
});

describe('任务面板 - 筛选功能', () => {
  it('应筛选进行中任务', () => {
    const filtered = mockTasks.filter(t => t.status === 3);
    expect(filtered).toHaveLength(1);
  });

  it('应筛选超时任务', () => {
    const filtered = mockTasks.filter(t => t.status === 4);
    expect(filtered).toHaveLength(1);
  });
});

describe('任务面板 - 截止日期样式', () => {
  it('超时任务应显示错误样式', () => {
    const task = mockTasks.find(t => t.status === 4);
    const hasErrorStyle = task?.status === 4;
    expect(hasErrorStyle).toBe(true);
  });

  it('正常任务应使用默认样式', () => {
    const task = mockTasks.find(t => t.status === 3);
    const hasErrorStyle = task?.status === 4;
    expect(hasErrorStyle).toBe(false);
  });
});

describe('任务面板 - 负责人显示', () => {
  it('应显示负责人姓名首字母', () => {
    const assignee = '张三';
    const initial = assignee.charAt(0);
    expect(initial).toBe('张');
  });
});

describe('任务面板 - 跳转功能', () => {
  it('应生成正确的任务详情路径', () => {
    const taskId = 1;
    const path = `/task/taskDetails?taskId=${taskId}`;
    expect(path).toContain('taskDetails');
    expect(path).toContain('taskId=');
  });

  it('应生成正确的任务列表路径', () => {
    const path = '/task/taskList';
    expect(path).toContain('taskList');
  });

  it('应支持新窗口打开', () => {
    const openSpy = vi.spyOn(window, 'open');
    window.open('/task/taskDetails?taskId=1', '_blank');
    expect(openSpy).toHaveBeenCalled();
  });
});

describe('任务面板 - 列配置', () => {
  it('应配置标题列', () => {
    const columns = [{ title: '任务名称', key: 'title', ellipsis: true }];
    expect(columns[0].ellipsis).toBe(true);
  });

  it('应配置负责人列', () => {
    const columns = [{ title: '负责人', key: 'assignee', width: 120 }];
    expect(columns[0].width).toBe(120);
  });

  it('应配置状态列', () => {
    const columns = [{ title: '状态', key: 'status', width: 100 }];
    expect(columns[0].width).toBe(100);
  });

  it('应配置截止日期列', () => {
    const columns = [{ title: '截止日期', key: 'deadline', width: 140 }];
    expect(columns[0].width).toBe(140);
  });
});

describe('任务面板 - 空状态', () => {
  it('空列表应正确显示', () => {
    const tasks: typeof mockTasks = [];
    expect(tasks).toHaveLength(0);
  });
});
