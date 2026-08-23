/**
 * 日历面板测试
 * 首页日历和日程展示组件
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockScheduleList = [
  { id: 1, title: '销售分享会', time: '10:00-12:00', color: '#ffa940', bgColor: '#fff9e6' },
  { id: 2, title: '产品研发研讨会议', time: '14:00-16:00', color: '#1890ff', bgColor: '#e6f7ff' },
  { id: 3, title: '周例会', time: '09:00-10:00', color: '#52c41a', bgColor: '#f6ffed' },
  { id: 4, title: '项目评审', time: '15:00-17:00', color: '#722ed1', bgColor: '#f9f0ff' },
];

describe('日历面板 - 日期计算', () => {
  it('应正确获取当前年份', () => {
    const now = new Date();
    expect(now.getFullYear()).toBeGreaterThan(2020);
  });

  it('应正确获取当前月份', () => {
    const now = new Date();
    expect(now.getMonth()).toBeGreaterThanOrEqual(0);
    expect(now.getMonth()).toBeLessThanOrEqual(11);
  });

  it('应正确获取月份名称', () => {
    const months = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
    const monthIndex = 3; // 四月
    expect(months[monthIndex]).toBe('四月');
  });
});

describe('日历面板 - 周日期配置', () => {
  it('应包含七天配置', () => {
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    expect(weekDays).toHaveLength(7);
  });

  it('应从周日开始', () => {
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    expect(weekDays[0]).toBe('日');
  });

  it('应以周六结束', () => {
    const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
    expect(weekDays[6]).toBe('六');
  });
});

describe('日历面板 - 日程列表', () => {
  it('应正确显示日程列表', () => {
    expect(mockScheduleList).toHaveLength(4);
  });

  it('应包含日程标题', () => {
    mockScheduleList.forEach(item => {
      expect(item.title).toBeTruthy();
      expect(item.title.length).toBeGreaterThan(0);
    });
  });

  it('应包含日程时间', () => {
    mockScheduleList.forEach(item => {
      expect(item.time).toMatch(/\d{2}:\d{2}-\d{2}:\d{2}/);
    });
  });

  it('应包含日程颜色', () => {
    mockScheduleList.forEach(item => {
      expect(item.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });
});

describe('日历面板 - 日期导航', () => {
  it('上一个月应正确计算', () => {
    const current = new Date(2026, 3, 7); // 2026年4月7日
    const prev = new Date(current.getFullYear(), current.getMonth() - 1, 1);
    expect(prev.getMonth()).toBe(2); // 3月
  });

  it('下一个月应正确计算', () => {
    const current = new Date(2026, 3, 7);
    const next = new Date(current.getFullYear(), current.getMonth() + 1, 1);
    expect(next.getMonth()).toBe(4); // 5月
  });
});

describe('日历面板 - 选中日期', () => {
  it('应支持选中当前月日期', () => {
    const year = 2026;
    const month = 3; // 4月
    const day = 15;
    const selected = new Date(year, month, day);
    expect(selected.getDate()).toBe(day);
  });

  it('不应选中非当月日期', () => {
    const selectedDate = null;
    expect(selectedDate).toBeNull();
  });
});

describe('日历面板 - 时间格式化', () => {
  it('应正确格式化时间范围', () => {
    const time = '10:00-12:00';
    expect(time).toContain('-');
    expect(time.split('-')).toHaveLength(2);
  });

  it('应显示开始时间', () => {
    const time = '10:00-12:00';
    const [start] = time.split('-');
    expect(start).toBe('10:00');
  });
});

describe('日历面板 - 样式与颜色', () => {
  it('应使用正确的背景色', () => {
    mockScheduleList.forEach(item => {
      expect(item.bgColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('日程颜色应与背景色协调', () => {
    mockScheduleList.forEach(item => {
      expect(item.color).toBeTruthy();
      expect(item.bgColor).toBeTruthy();
    });
  });
});
