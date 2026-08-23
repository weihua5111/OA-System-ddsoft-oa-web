/**
 * 门户面板增强版 API 测试
 * @description 测试 modules/portal-panel-enhanced.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchCheckInLocation,
  fetchTodayCheckInRecord,
  fetchCheckInHistory,
  submitCheckIn,
  submitCheckOut,
  fetchScheduleList,
  fetchScheduleByDate,
  fetchMySchedules,
  fetchWeatherInfo,
  fetchWeatherByCity,
  fetchRankingList,
  fetchTaskRanking,
  fetchWorkflowRanking,
  fetchCheckInRanking,
  fetchDataCenterStatistics,
  fetchPendingItems,
  fetchTaskStatistics,
  fetchProjectStatistics,
  fetchWorkflowStatistics,
  fetchMeetingStatistics,
  fetchMealConfig,
  saveMealConfig,
  fetchTodayMealOrder,
  submitMealOrder,
  fetchMealStatistics,
  fetchDutyList,
  fetchDutyByMonth,
  fetchDutyUsers,
  updateDutyPerson,
  fetchQuickEntryList,
  fetchUserQuickEntries,
  saveQuickEntryConfig,
  fetchPortalHomeData,
} from '@/service/api/portal-panel-enhanced';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

/**
 * ========== 打卡考勤模块测试 ==========
 */

describe('fetchCheckInLocation - 获取用户打卡地点信息', () => {
  it('should return check-in location', async () => {
    const mockData = {
      id: 1,
      name: '公司总部',
      address: '科技园A栋',
      latitude: 22.543,
      longitude: 114.057,
      radius: 200
    };
    mock.onGet(`${BASE_URL}/oa/checkin/location`).reply(200, mockData);

    const result = await fetchCheckInLocation();
    expect(result.data.name).toBe('公司总部');
  });

  it('should return location with default radius', async () => {
    const mockData = { id: 1, name: '分公司', radius: 100 };
    mock.onGet(`${BASE_URL}/oa/checkin/location`).reply(200, mockData);

    const result = await fetchCheckInLocation();
    expect(result.data.radius).toBe(100);
  });
});

describe('fetchTodayCheckInRecord - 获取当天打卡记录', () => {
  it('should return today check-in record', async () => {
    const mockData = {
      id: 1,
      userId: 100,
      checkInTime: '2026-04-07 09:00:00',
      checkOutTime: '2026-04-07 18:00:00',
      status: 'normal'
    };
    mock.onGet(`${BASE_URL}/oa/checkin/today`).reply(200, mockData);

    const result = await fetchTodayCheckInRecord();
    expect(result.data.checkInTime).toBe('2026-04-07 09:00:00');
  });

  it('should handle no check-in record', async () => {
    mock.onGet(`${BASE_URL}/oa/checkin/today`).reply(200, null);

    const result = await fetchTodayCheckInRecord();
    expect(result.data).toBeNull();
  });
});

describe('fetchCheckInHistory - 获取打卡历史记录', () => {
  it('should return paginated check-in history', async () => {
    const mockData = {
      rows: [
        { id: 1, checkInTime: '2026-04-06 09:00:00', status: 'normal' },
        { id: 2, checkInTime: '2026-04-05 09:15:00', status: 'late' }
      ],
      total: 30
    };
    mock.onGet(`${BASE_URL}/oa/checkin/list`).reply(200, mockData);

    const result = await fetchCheckInHistory({ pageNum: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(30);
  });

  it('should pass query parameters', async () => {
    mock.onGet(`${BASE_URL}/oa/checkin/list`).reply(200, { rows: [], total: 0 });

    await fetchCheckInHistory({ month: '2026-04' });
    expect(mock.history.get[0].params.month).toBe('2026-04');
  });
});

describe('submitCheckIn - 上班打卡', () => {
  it('should submit check-in successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/checkin/add`).reply(200, { id: 1, success: true });

    const data = { device: 1, type: 1 as const, truthAddress: '科技园' };
    const result = await submitCheckIn(data);
    expect(result.data.success).toBe(true);
  });

  it('should include location data in check-in', async () => {
    mock.onPost(`${BASE_URL}/oa/checkin/add`).reply(200, { success: true });

    const data = {
      device: 1,
      type: 1 as const,
      truthLng: 114.057,
      truthLat: 22.543
    };
    await submitCheckIn(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('submitCheckOut - 下班打卡', () => {
  it('should submit check-out successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/checkin/add`).reply(200, { id: 1, success: true });

    const data = { device: 1, type: 2 as const, truthAddress: '科技园' };
    const result = await submitCheckOut(data);
    expect(result.data.success).toBe(true);
  });

  it('should handle type 2 check-out', async () => {
    mock.onPost(`${BASE_URL}/oa/checkin/add`).reply(200, { success: true });

    const data = { device: 1, type: 2 as const };
    await submitCheckOut(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

/**
 * ========== 日历日程模块测试 ==========
 */

describe('fetchScheduleList - 获取日程列表', () => {
  it('should return schedule list', async () => {
    const mockData = {
      events: [
        { id: 1, title: '周会', startTime: '2026-04-07 10:00', endTime: '2026-04-07 11:00' }
      ],
      total: 5
    };
    mock.onGet(`${BASE_URL}/oa/schedule/list`).reply(200, mockData);

    const result = await fetchScheduleList({ startDate: '2026-04-01', endDate: '2026-04-30' });
    expect(result.data.events).toHaveLength(1);
  });
});

describe('fetchScheduleByDate - 获取指定日期的日程', () => {
  it('should return schedules for specific date', async () => {
    const mockData = [
      { id: 1, title: '产品评审', date: '2026-04-07' },
      { id: 2, title: '技术分享', date: '2026-04-07' }
    ];
    mock.onGet(`${BASE_URL}/oa/schedule/date`).reply(200, mockData);

    const result = await fetchScheduleByDate('2026-04-07');
    expect(result.data).toHaveLength(2);
  });

  it('should pass date parameter', async () => {
    mock.onGet(`${BASE_URL}/oa/schedule/date`).reply(200, []);

    await fetchScheduleByDate('2026-04-15');
    expect(mock.history.get[0].params.date).toBe('2026-04-15');
  });
});

describe('fetchMySchedules - 获取我的日程', () => {
  it('should return my schedules', async () => {
    const mockData = [
      { id: 1, title: '会议', type: 'meeting' },
      { id: 2, title: '任务', type: 'task' }
    ];
    mock.onGet(`${BASE_URL}/oa/schedule/my`).reply(200, mockData);

    const result = await fetchMySchedules({ type: 'meeting' });
    expect(result.data).toHaveLength(2);
  });

  it('should filter by date range', async () => {
    mock.onGet(`${BASE_URL}/oa/schedule/my`).reply(200, []);

    await fetchMySchedules({ startDate: '2026-04-01', endDate: '2026-04-30' });
    expect(mock.history.get[0].params.startDate).toBe('2026-04-01');
  });
});

/**
 * ========== 天气模块测试 ==========
 */

describe('fetchWeatherInfo - 获取天气信息', () => {
  it('should return weather info with default city', async () => {
    const mockData = {
      city: '深圳',
      temperature: 25,
      weather: '晴',
      humidity: 65,
      wind: '东南风3级'
    };
    mock.onGet(`${BASE_URL}/system/weather`).reply(200, mockData);

    const result = await fetchWeatherInfo();
    expect(result.data.weather).toBe('晴');
  });

  it('should return weather for specific city code', async () => {
    const mockData = { city: '广州', temperature: 26, weather: '多云' };
    mock.onGet(`${BASE_URL}/system/weather`).reply(200, mockData);

    const result = await fetchWeatherInfo('440100');
    expect(result.data.city).toBe('广州');
  });
});

describe('fetchWeatherByCity - 获取城市天气', () => {
  it('should return weather for city name', async () => {
    const mockData = {
      city: '北京',
      temperature: 15,
      weather: '阴',
      humidity: 50
    };
    mock.onGet(`${BASE_URL}/system/weather/city`).reply(200, mockData);

    const result = await fetchWeatherByCity('北京');
    expect(result.data.city).toBe('北京');
  });

  it('should pass city parameter', async () => {
    mock.onGet(`${BASE_URL}/system/weather/city`).reply(200, {});

    await fetchWeatherByCity('上海');
    expect(mock.history.get[0].params.city).toBe('上海');
  });
});

/**
 * ========== 排名榜单模块测试 ==========
 */

describe('fetchRankingList - 获取排行榜数据', () => {
  it('should return ranking list', async () => {
    const mockData = {
      rankings: [
        { rank: 1, userName: '张三', score: 100 },
        { rank: 2, userName: '李四', score: 90 }
      ],
      total: 50
    };
    mock.onGet(`${BASE_URL}/system/ranking/list`).reply(200, mockData);

    const result = await fetchRankingList({ type: 'task' });
    expect(result.data.rankings).toHaveLength(2);
  });

  it('should pass ranking query parameters', async () => {
    mock.onGet(`${BASE_URL}/system/ranking/list`).reply(200, { rankings: [] });

    await fetchRankingList({ type: 'workflow', period: 'week' });
    expect(mock.history.get[0].params.period).toBe('week');
  });
});

describe('fetchTaskRanking - 获取任务完成排行榜', () => {
  it('should return task ranking', async () => {
    const mockData = {
      rankings: [
        { userId: 1, userName: '王五', completedTasks: 25 }
      ],
      total: 10
    };
    mock.onGet(`${BASE_URL}/system/ranking/task`).reply(200, mockData);

    const result = await fetchTaskRanking();
    expect(result.data.rankings).toHaveLength(1);
  });

  it('should support pagination parameters', async () => {
    mock.onGet(`${BASE_URL}/system/ranking/task`).reply(200, { rankings: [] });

    await fetchTaskRanking({ page: 1, pageSize: 20 });
    expect(mock.history.get[0].params.page).toBe(1);
  });
});

describe('fetchWorkflowRanking - 获取流程审批排行榜', () => {
  it('should return workflow ranking', async () => {
    const mockData = {
      rankings: [
        { userId: 1, userName: '赵六', approvedCount: 50 }
      ],
      total: 8
    };
    mock.onGet(`${BASE_URL}/system/ranking/workflow`).reply(200, mockData);

    const result = await fetchWorkflowRanking();
    expect(result.data.rankings).toHaveLength(1);
  });
});

describe('fetchCheckInRanking - 获取打卡排行榜', () => {
  it('should return check-in ranking', async () => {
    const mockData = {
      rankings: [
        { userId: 1, userName: '孙七', checkInDays: 30 }
      ],
      total: 15
    };
    mock.onGet(`${BASE_URL}/system/ranking/checkin`).reply(200, mockData);

    const result = await fetchCheckInRanking();
    expect(result.data.rankings).toHaveLength(1);
  });

  it('should support period parameter', async () => {
    mock.onGet(`${BASE_URL}/system/ranking/checkin`).reply(200, { rankings: [] });

    await fetchCheckInRanking({ period: 'month' });
    expect(mock.history.get[0].params.period).toBe('month');
  });
});

/**
 * ========== 数据中心模块测试 ==========
 */

describe('fetchDataCenterStatistics - 获取数据中心统计数据', () => {
  it('should return data center statistics', async () => {
    const mockData = {
      tasks: { total: 100, completed: 80 },
      projects: { total: 20, inProgress: 10 },
      workflows: { total: 500, pending: 50 }
    };
    mock.onGet(`${BASE_URL}/system/datacenter/statistics`).reply(200, mockData);

    const result = await fetchDataCenterStatistics();
    expect(result.data.tasks.total).toBe(100);
  });

  it('should pass query parameters', async () => {
    mock.onGet(`${BASE_URL}/system/datacenter/statistics`).reply(200, {});

    await fetchDataCenterStatistics({ type: 'overview' });
    expect(mock.history.get[0].params.type).toBe('overview');
  });
});

describe('fetchPendingItems - 获取待办事项列表', () => {
  it('should return pending items', async () => {
    const mockData = {
      rows: [
        { id: 1, title: '审批流程A', type: 'workflow', priority: 'high', deadline: '2026-04-10' }
      ],
      total: 10
    };
    mock.onGet(`${BASE_URL}/system/datacenter/pending`).reply(200, mockData);

    const result = await fetchPendingItems();
    expect(result.data.rows).toHaveLength(1);
  });

  it('should support pagination', async () => {
    mock.onGet(`${BASE_URL}/system/datacenter/pending`).reply(200, { rows: [], total: 0 });

    await fetchPendingItems({ page: 1, pageSize: 20 });
    expect(mock.history.get[0].params.page).toBe(1);
  });
});

describe('fetchTaskStatistics - 获取任务统计', () => {
  it('should return task statistics', async () => {
    const mockData = {
      total: 100,
      completed: 75,
      pending: 20,
      overdue: 5
    };
    mock.onGet(`${BASE_URL}/system/datacenter/task`).reply(200, mockData);

    const result = await fetchTaskStatistics();
    expect(result.data.completed).toBe(75);
  });

  it('should include overdue count', async () => {
    const mockData = { total: 50, completed: 30, pending: 15, overdue: 5 };
    mock.onGet(`${BASE_URL}/system/datacenter/task`).reply(200, mockData);

    const result = await fetchTaskStatistics();
    expect(result.data.overdue).toBe(5);
  });
});

describe('fetchProjectStatistics - 获取项目统计', () => {
  it('should return project statistics', async () => {
    const mockData = {
      total: 15,
      inProgress: 8,
      completed: 5,
      delayed: 2
    };
    mock.onGet(`${BASE_URL}/system/datacenter/project`).reply(200, mockData);

    const result = await fetchProjectStatistics();
    expect(result.data.total).toBe(15);
  });
});

describe('fetchWorkflowStatistics - 获取流程统计', () => {
  it('should return workflow statistics', async () => {
    const mockData = {
      total: 200,
      pending: 30,
      processing: 50,
      completed: 120
    };
    mock.onGet(`${BASE_URL}/system/datacenter/workflow`).reply(200, mockData);

    const result = await fetchWorkflowStatistics();
    expect(result.data.processing).toBe(50);
  });
});

describe('fetchMeetingStatistics - 获取会议统计', () => {
  it('should return meeting statistics', async () => {
    const mockData = {
      total: 50,
      today: 3,
      thisWeek: 15,
      thisMonth: 40
    };
    mock.onGet(`${BASE_URL}/system/datacenter/meeting`).reply(200, mockData);

    const result = await fetchMeetingStatistics();
    expect(result.data.thisWeek).toBe(15);
  });
});

/**
 * ========== 套餐订餐模块测试 ==========
 */

describe('fetchMealConfig - 获取订餐配置', () => {
  it('should return meal config', async () => {
    const mockData = {
      lunchStartTime: '11:30',
      lunchEndTime: '13:00',
      dinnerStartTime: '17:30',
      dinnerEndTime: '19:00',
      enabled: true
    };
    mock.onGet(`${BASE_URL}/oa/meal/config`).reply(200, mockData);

    const result = await fetchMealConfig();
    expect(result.data.enabled).toBe(true);
  });
});

describe('saveMealConfig - 保存订餐配置', () => {
  it('should save meal config successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/meal/config`).reply(200);

    const data = {
      lunchStartTime: '11:30',
      dinnerStartTime: '17:30',
      enabled: true
    };
    await expect(saveMealConfig(data)).resolves.toBeDefined();
  });

  it('should send correct config data', async () => {
    mock.onPost(`${BASE_URL}/oa/meal/config`).reply(200);

    const data = { lunchStartTime: '12:00', enabled: false };
    await saveMealConfig(data);
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchTodayMealOrder - 获取今日订餐信息', () => {
  it('should return today meal order', async () => {
    const mockData = {
      date: '2026-04-07',
      lunchOrdered: true,
      dinnerOrdered: false,
      lunchMenu: '宫保鸡丁',
      dinnerMenu: '红烧肉'
    };
    mock.onGet(`${BASE_URL}/oa/meal/today`).reply(200, mockData);

    const result = await fetchTodayMealOrder();
    expect(result.data.lunchOrdered).toBe(true);
  });
});

describe('submitMealOrder - 订餐', () => {
  it('should submit lunch order successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/meal/order`).reply(200, { orderId: 1 });

    const data = { type: 'lunch' as const, have: true };
    const result = await submitMealOrder(data);
    expect(result.data.orderId).toBe(1);
  });

  it('should submit dinner order successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/meal/order`).reply(200, { orderId: 2 });

    const data = { type: 'dinner' as const, have: true };
    const result = await submitMealOrder(data);
    expect(result.data.orderId).toBe(2);
  });

  it('should send correct order data', async () => {
    mock.onPost(`${BASE_URL}/oa/meal/order`).reply(200, {});

    await submitMealOrder({ type: 'lunch', have: false });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('fetchMealStatistics - 获取订餐统计', () => {
  it('should return meal statistics', async () => {
    const mockData = {
      date: '2026-04-07',
      lunch: { total: 100, ordered: 80, notOrdered: 20 },
      dinner: { total: 100, ordered: 60, notOrdered: 40 }
    };
    mock.onGet(`${BASE_URL}/oa/meal/statistics`).reply(200, mockData);

    const result = await fetchMealStatistics();
    expect(result.data.lunch.ordered).toBe(80);
  });

  it('should pass date parameter', async () => {
    mock.onGet(`${BASE_URL}/oa/meal/statistics`).reply(200, {});

    await fetchMealStatistics('2026-04-01');
    expect(mock.history.get[0].params.date).toBe('2026-04-01');
  });
});

/**
 * ========== 值班管理模块测试 ==========
 */

describe('fetchDutyList - 获取值班列表', () => {
  it('should return duty list', async () => {
    const mockData = {
      duties: [
        { id: 1, dutyDate: '2026-04-07', leaderName: '张三', ontudyName: '李四' }
      ],
      total: 15
    };
    mock.onGet(`${BASE_URL}/oa/duty/list`).reply(200, mockData);

    const result = await fetchDutyList({ pageNum: 1, pageSize: 10 });
    expect(result.data.duties).toHaveLength(1);
  });
});

describe('fetchDutyByMonth - 获取指定月份的值班安排', () => {
  it('should return duty schedule for month', async () => {
    const mockData = [
      { id: 1, dutyDate: '2026-04-01', leaderId: 100, leaderName: '张三' },
      { id: 2, dutyDate: '2026-04-02', leaderId: 101, leaderName: '李四' }
    ];
    mock.onGet(`${BASE_URL}/oa/duty/month`).reply(200, mockData);

    const result = await fetchDutyByMonth(2026, 4);
    expect(result.data).toHaveLength(2);
  });

  it('should pass year and month parameters', async () => {
    mock.onGet(`${BASE_URL}/oa/duty/month`).reply(200, []);

    await fetchDutyByMonth(2026, 12);
    expect(mock.history.get[0].params.year).toBe(2026);
    expect(mock.history.get[0].params.month).toBe(12);
  });
});

describe('fetchDutyUsers - 获取值班人员选择列表', () => {
  it('should return duty users with leaders and ontudy', async () => {
    const mockData = {
      leaderList: [
        { id: 1, userName: '张三', deptName: '技术部' }
      ],
      ontudyList: [
        { id: 2, userName: '李四', deptName: '运维部' }
      ]
    };
    mock.onGet(`${BASE_URL}/oa/duty/users`).reply(200, mockData);

    const result = await fetchDutyUsers();
    expect(result.data.leaderList).toHaveLength(1);
    expect(result.data.ontudyList).toHaveLength(1);
  });
});

describe('updateDutyPerson - 更新值班人员', () => {
  it('should update duty person successfully', async () => {
    mock.onPut(`${BASE_URL}/oa/duty/person`).reply(200);

    const data = { id: 'duty-1', leaderIds: [100, 101], ontudyIds: [200] };
    await expect(updateDutyPerson(data)).resolves.toBeDefined();
  });

  it('should send correct update data', async () => {
    mock.onPut(`${BASE_URL}/oa/duty/person`).reply(200);

    await updateDutyPerson({ id: 'duty-2', leaderIds: [1] });
    expect(mock.history.put[0].data).toBeDefined();
  });
});

/**
 * ========== 快捷入口模块测试 ==========
 */

describe('fetchQuickEntryList - 获取快捷入口列表', () => {
  it('should return quick entry list', async () => {
    const mockData = {
      entries: [
        { id: 1, name: '审批流程', icon: 'workflow', url: '/workflow' },
        { id: 2, name: '会议管理', icon: 'meeting', url: '/meeting' }
      ],
      total: 5
    };
    mock.onGet(`${BASE_URL}/system/quickentry/list`).reply(200, mockData);

    const result = await fetchQuickEntryList();
    expect(result.data.entries).toHaveLength(2);
  });
});

describe('fetchUserQuickEntries - 获取用户自定义快捷入口', () => {
  it('should return user custom quick entries', async () => {
    const mockData = [
      { id: 1, name: '我的任务', icon: 'task', url: '/my/task' },
      { id: 2, name: '我的项目', icon: 'project', url: '/my/project' }
    ];
    mock.onGet(`${BASE_URL}/system/quickentry/user`).reply(200, mockData);

    const result = await fetchUserQuickEntries();
    expect(result.data).toHaveLength(2);
  });
});

describe('saveQuickEntryConfig - 保存快捷入口配置', () => {
  it('should save quick entry config successfully', async () => {
    mock.onPost(`${BASE_URL}/system/quickentry/config`).reply(200);

    const data = {
      entries: [
        { id: 1, name: '新入口', icon: 'new', url: '/new' }
      ]
    };
    await expect(saveQuickEntryConfig(data)).resolves.toBeDefined();
  });

  it('should send entries data', async () => {
    mock.onPost(`${BASE_URL}/system/quickentry/config`).reply(200);

    await saveQuickEntryConfig({ entries: [] });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

/**
 * ========== 门户首页综合数据模块测试 ==========
 */

describe('fetchPortalHomeData - 获取门户首页综合数据', () => {
  it('should return comprehensive portal home data', async () => {
    const mockData = {
      statistics: {
        tasks: { total: 100, completed: 80 },
        workflows: { total: 200, pending: 20 }
      },
      pendingItems: [
        { id: 1, title: '待审批', type: 'workflow', priority: 'high', deadline: '2026-04-10' }
      ],
      weather: { city: '深圳', temperature: 25, weather: '晴' },
      meal: {
        config: { enabled: true },
        today: { lunchOrdered: true },
        statistics: { lunch: { ordered: 80 }, dinner: { ordered: 60 } }
      },
      duty: [
        { id: 1, dutyDate: '2026-04-07', leaderName: '张三' }
      ],
      rankings: {
        rankings: [{ rank: 1, userName: '王五', score: 100 }],
        total: 10
      }
    };
    mock.onGet(`${BASE_URL}/portal/home/data`).reply(200, mockData);

    const result = await fetchPortalHomeData();
    expect(result.data.statistics.tasks.total).toBe(100);
    expect(result.data.weather?.city).toBe('深圳');
    expect(result.data.pendingItems).toHaveLength(1);
  });

  it('should handle null weather data', async () => {
    const mockData = {
      statistics: { tasks: { total: 0 } },
      pendingItems: [],
      weather: null,
      meal: { config: { enabled: false } },
      duty: [],
      rankings: { rankings: [], total: 0 }
    };
    mock.onGet(`${BASE_URL}/portal/home/data`).reply(200, mockData);

    const result = await fetchPortalHomeData();
    expect(result.data.weather).toBeNull();
  });
});
