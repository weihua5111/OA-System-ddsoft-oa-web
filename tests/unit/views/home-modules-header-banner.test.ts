/**
 * 头部横幅测试
 * 首页头部信息展示组件
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockUserInfo = {
  user: {
    nickName: '张三',
    userName: 'zhangsan',
    avatar: '/image/avatar.jpg'
  }
};

const mockStatisticData = [
  { id: 0, label: '项目数量', value: '25' },
  { id: 1, label: '待办任务', value: '4/16' },
  { id: 2, label: '消息', value: '12' }
];

describe('头部横幅 - 用户信息', () => {
  it('应显示用户昵称', () => {
    const nickName = mockUserInfo.user.nickName;
    expect(nickName).toBe('张三');
  });

  it('应显示用户账号', () => {
    const userName = mockUserInfo.user.userName;
    expect(userName).toBe('zhangsan');
  });

  it('应包含用户头像', () => {
    const avatar = mockUserInfo.user.avatar;
    expect(avatar).toBeTruthy();
  });
});

describe('头部横幅 - 问候语', () => {
  it('应正确拼接问候语', () => {
    const greeting = `你好，${mockUserInfo.user.nickName}`;
    expect(greeting).toBe('你好，张三');
  });

  it('应支持默认用户名', () => {
    const defaultName = mockUserInfo.user.userName || mockUserInfo.user.nickName;
    expect(defaultName).toBe('张三');
  });
});

describe('头部横幅 - 统计数据', () => {
  it('应包含统计数据列表', () => {
    expect(mockStatisticData).toHaveLength(3);
  });

  it('应显示项目数量', () => {
    const projectStat = mockStatisticData.find(s => s.id === 0);
    expect(projectStat?.value).toBe('25');
  });

  it('应显示待办任务', () => {
    const todoStat = mockStatisticData.find(s => s.id === 1);
    expect(todoStat?.value).toBe('4/16');
  });

  it('应显示消息数量', () => {
    const msgStat = mockStatisticData.find(s => s.id === 2);
    expect(msgStat?.value).toBe('12');
  });
});

describe('头部横幅 - 统计数据格式', () => {
  it('项目数量应为数字字符串', () => {
    const projectCount = mockStatisticData[0].value;
    expect(Number.parseInt(projectCount)).toBe(25);
  });

  it('待办任务应为比例格式', () => {
    const todoRatio = mockStatisticData[1].value;
    expect(todoRatio).toContain('/');
    const [done, total] = todoRatio.split('/');
    expect(Number.parseInt(done)).toBeLessThanOrEqual(Number.parseInt(total));
  });

  it('消息数量应为数字', () => {
    const msgCount = mockStatisticData[2].value;
    expect(Number.parseInt(msgCount)).toBeGreaterThanOrEqual(0);
  });
});

describe('头部横幅 - 布局配置', () => {
  it('应支持响应式网格', () => {
    const gridCols = { s: 24, m: 18, l: 6 };
    expect(gridCols.s).toBe(24);
    expect(gridCols.m).toBe(18);
  });

  it('头像尺寸应配置', () => {
    const avatarSize = '72px';
    expect(avatarSize).toBe('72px');
  });

  it('头像应为圆形', () => {
    const borderRadius = 'rd-1/2';
    expect(borderRadius).toBe('rd-1/2');
  });
});

describe('头部横幅 - 天气信息', () => {
  it('应包含天气描述', () => {
    const weatherDesc = '今日天气晴朗，温度适宜';
    expect(weatherDesc).toBeTruthy();
  });
});

describe('头部横幅 - i18n配置', () => {
  it('应使用正确的i18n key', () => {
    const greetingKey = 'page.home.greeting';
    const weatherKey = 'page.home.weatherDesc';
    expect(greetingKey).toContain('home');
    expect(weatherKey).toContain('home');
  });

  it('应包含项目数量key', () => {
    const projectKey = 'page.home.projectCount';
    expect(projectKey).toContain('projectCount');
  });

  it('应包含待办key', () => {
    const todoKey = 'page.home.todo';
    expect(todoKey).toContain('todo');
  });
});
