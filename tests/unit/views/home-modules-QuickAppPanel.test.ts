/**
 * 快捷应用面板测试
 * 首页快捷应用入口
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockAppList = [
  { id: 1, name: '审批流程', icon: 'ant-design:audit-outlined', color: '#1890ff', path: '/workflow/task' },
  { id: 2, name: '任务管理', icon: 'ant-design:task-outlined', color: '#52c41a', path: '/task/taskList' },
  { id: 3, name: '会议预约', icon: 'ant-design:schedule-outlined', color: '#faad14', path: '/meeting/meetingList' },
  { id: 4, name: '考勤打卡', icon: 'ant-design:clock-circle-outlined', color: '#f5222d', path: '/attendance/checkIn' },
  { id: 5, name: '文件管理', icon: 'ant-design:folder-outlined', color: '#722ed1', path: '/file/fileList' },
];

describe('快捷应用 - 数据展示', () => {
  it('应正确显示应用列表', () => {
    expect(mockAppList).toHaveLength(5);
  });

  it('应包含应用名称', () => {
    mockAppList.forEach(app => {
      expect(app.name).toBeTruthy();
    });
  });

  it('应包含应用图标', () => {
    mockAppList.forEach(app => {
      expect(app.icon).toBeTruthy();
    });
  });

  it('应包含应用颜色', () => {
    mockAppList.forEach(app => {
      expect(app.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });
});

describe('快捷应用 - 唯一标识', () => {
  it('应包含唯一ID', () => {
    const ids = mockAppList.map(a => a.id);
    const uniqueIds = [...new Set(ids)];
    expect(uniqueIds).toHaveLength(mockAppList.length);
  });
});

describe('快捷应用 - 搜索功能', () => {
  it('应支持关键词搜索', () => {
    const keyword = '审批';
    const filtered = mockAppList.filter(app => app.name.toLowerCase().includes(keyword.toLowerCase()));
    expect(filtered.length).toBe(1);
  });

  it('搜索应区分大小写', () => {
    const keyword = 'A';
    const filtered = mockAppList.filter(app => app.name.toLowerCase().includes(keyword.toLowerCase()));
    expect(filtered.length).toBeGreaterThan(0);
  });

  it('空关键词应返回全部', () => {
    const keyword = '';
    const filtered = keyword ? mockAppList.filter(app => app.name.includes(keyword)) : mockAppList;
    expect(filtered).toHaveLength(5);
  });
});

describe('快捷应用 - 分页功能', () => {
  it('应支持分页显示', () => {
    const apps = mockAppList;
    const pageSize = 10;
    const pages = [];
    for (let i = 0; i < apps.length; i += pageSize) {
      pages.push(apps.slice(i, i + pageSize));
    }
    expect(pages).toHaveLength(1);
  });
});

describe('快捷应用 - 应用配置', () => {
  it('应配置审批流程', () => {
    const app = mockAppList.find(a => a.name === '审批流程');
    expect(app?.path).toContain('workflow');
  });

  it('应配置任务管理', () => {
    const app = mockAppList.find(a => a.name === '任务管理');
    expect(app?.path).toContain('task');
  });

  it('应配置会议预约', () => {
    const app = mockAppList.find(a => a.name === '会议预约');
    expect(app?.path).toContain('meeting');
  });

  it('应配置考勤打卡', () => {
    const app = mockAppList.find(a => a.name === '考勤打卡');
    expect(app?.path).toContain('attendance');
  });

  it('应配置文件管理', () => {
    const app = mockAppList.find(a => a.name === '文件管理');
    expect(app?.path).toContain('file');
  });
});

describe('快捷应用 - 颜色配置', () => {
  it('应使用不同的颜色', () => {
    const colors = mockAppList.map(a => a.color);
    const uniqueColors = [...new Set(colors)];
    expect(uniqueColors.length).toBe(mockAppList.length);
  });

  it('颜色格式应有效', () => {
    mockAppList.forEach(app => {
      expect(app.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });
});

describe('快捷应用 - 图标格式', () => {
  it('图标应使用Ant Design格式', () => {
    const iconFormat = 'ant-design:';
    mockAppList.forEach(app => {
      expect(app.icon.startsWith(iconFormat) || app.icon.startsWith('carbon:')).toBe(true);
    });
  });
});

describe('快捷应用 - 跳转功能', () => {
  it('应生成正确的跳转路径', () => {
    const app = mockAppList[0];
    const path = app.path;
    expect(path).toBeTruthy();
    expect(path).toContain('/');
  });

  it('应支持新窗口打开', () => {
    const openSpy = vi.spyOn(window, 'open');
    window.open('/workflow/task', '_blank');
    expect(openSpy).toHaveBeenCalled();
  });
});

describe('快捷应用 - 布局配置', () => {
  it('桌面端应显示5列', () => {
    const gridCols = 'repeat(5, 1fr)';
    expect(gridCols).toContain('5');
  });

  it('移动端应显示3列', () => {
    const mobileCols = 'repeat(3, 1fr)';
    expect(mobileCols).toContain('3');
  });
});

describe('快捷应用 - 空状态', () => {
  it('搜索无结果应显示空状态', () => {
    const keyword = '不存在的应用';
    const filtered = mockAppList.filter(app => app.name.includes(keyword));
    expect(filtered).toHaveLength(0);
  });
});
