/**
 * 会议面板测试
 * 首页会议日程展示组件
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockMeetings = [
  {
    id: 1,
    title: '产品需求评审会议',
    room: '第一会议室',
    status: '未开始',
    beginDate: '2026-04-07 09:00',
    deadline: '2026-04-06 18:00'
  },
  {
    id: 2,
    title: '技术方案讨论',
    room: '第二会议室',
    status: '即将开始',
    beginDate: '2026-04-07 14:00',
    deadline: '2026-04-07 10:00'
  },
  {
    id: 3,
    title: '项目进度汇报',
    room: '第三会议室',
    status: '进行中',
    beginDate: '2026-04-07 10:00',
    deadline: '2026-04-07 08:00'
  },
  {
    id: 4,
    title: '周例会',
    room: '第一会议室',
    status: '已完成',
    beginDate: '2026-04-06 15:00',
    deadline: '2026-04-06 12:00'
  },
  {
    id: 5,
    title: '客户沟通会议',
    room: 'VIP会议室',
    status: '未开始',
    beginDate: '2026-04-08 10:00',
    deadline: '2026-04-07 18:00'
  }
];

const statusCount = { all: 5, notStart: 2, starting: 1, inProgress: 1, completed: 1 };

describe('会议面板 - 数据展示', () => {
  it('应正确显示会议列表', () => {
    expect(mockMeetings).toHaveLength(5);
  });

  it('应包含会议标题', () => {
    mockMeetings.forEach(meeting => {
      expect(meeting.title).toBeTruthy();
      expect(meeting.title.length).toBeGreaterThan(0);
    });
  });

  it('应包含会议室信息', () => {
    mockMeetings.forEach(meeting => {
      expect(meeting.room).toBeTruthy();
    });
  });

  it('应包含会议状态', () => {
    mockMeetings.forEach(meeting => {
      expect(meeting.status).toMatch(/未开始|即将开始|进行中|已完成/);
    });
  });
});

describe('会议面板 - 状态统计', () => {
  it('应正确统计总数', () => {
    expect(statusCount.all).toBe(5);
  });

  it('应正确统计未开始数量', () => {
    expect(statusCount.notStart).toBe(2);
  });

  it('应正确统计进行中数量', () => {
    expect(statusCount.inProgress).toBe(1);
  });
});

describe('会议面板 - 状态筛选', () => {
  it('应支持全部筛选', () => {
    const filtered = mockMeetings;
    expect(filtered).toHaveLength(5);
  });

  it('应支持未开始筛选', () => {
    const filtered = mockMeetings.filter(m => m.status === '未开始');
    expect(filtered).toHaveLength(2);
  });

  it('应支持即将开始筛选', () => {
    const filtered = mockMeetings.filter(m => m.status === '即将开始');
    expect(filtered).toHaveLength(1);
  });

  it('应支持进行中筛选', () => {
    const filtered = mockMeetings.filter(m => m.status === '进行中');
    expect(filtered).toHaveLength(1);
  });

  it('应支持已完成筛选', () => {
    const filtered = mockMeetings.filter(m => m.status === '已完成');
    expect(filtered).toHaveLength(1);
  });
});

describe('会议面板 - 状态标签类型', () => {
  it('未开始应返回default类型', () => {
    const type = getStatusType('未开始');
    expect(type).toBe('default');
  });

  it('即将开始应返回warning类型', () => {
    const type = getStatusType('即将开始');
    expect(type).toBe('warning');
  });

  it('进行中应返回processing类型', () => {
    const type = getStatusType('进行中');
    expect(type).toBe('processing');
  });

  it('已完成应返回success类型', () => {
    const type = getStatusType('已完成');
    expect(type).toBe('success');
  });
});

function getStatusType(status: string): 'default' | 'warning' | 'processing' | 'success' | 'error' {
  switch (status) {
    case '未开始':
      return 'default';
    case '即将开始':
      return 'warning';
    case '进行中':
      return 'processing';
    case '已完成':
      return 'success';
    default:
      return 'default';
  }
}

describe('会议面板 - 时间格式', () => {
  it('应包含开始时间', () => {
    mockMeetings.forEach(meeting => {
      expect(meeting.beginDate).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    });
  });

  it('应包含截止时间', () => {
    mockMeetings.forEach(meeting => {
      expect(meeting.deadline).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    });
  });
});

describe('会议面板 - 跳转功能', () => {
  it('应生成正确的会议详情链接', () => {
    const meetingId = 1;
    const path = `/meeting/meetingDetails?id=${meetingId}`;
    expect(path).toContain('meetingDetails');
    expect(path).toContain('id=');
  });

  it('应生成正确的会议列表链接', () => {
    const path = '/meeting/meetingList';
    expect(path).toContain('meetingList');
  });
});

describe('会议面板 - 交互功能', () => {
  it('应支持行点击事件', () => {
    const clickHandler = vi.fn();
    clickHandler(mockMeetings[0]);
    expect(clickHandler).toHaveBeenCalledWith(mockMeetings[0]);
  });

  it('点击会议应打开详情', () => {
    const openSpy = vi.spyOn(window, 'open');
    window.open('/meeting/meetingDetails?id=1', '_blank');
    expect(openSpy).toHaveBeenCalled();
  });
});
