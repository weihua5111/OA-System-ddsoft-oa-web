/**
 * 门户面板增强类型定义测试
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import type {
  ApiResult,
  CheckInLocation,
  CheckInQuery,
  CheckInRecord,
  CheckInResponse,
  DataCenterQuery,
  DataCenterStatistics,
  DutyQuery,
  DutyRecord,
  DutyResponse,
  DutyUser,
  MealConfig,
  MealOrder,
  MealOrderQuery,
  MealOrderResponse,
  MealStatistics,
  PageResult,
  PendingItem,
  PortalHomeData,
  QuickEntry,
  QuickEntryQuery,
  QuickEntryResponse,
  RankingItem,
  RankingQuery,
  RankingResponse,
  ScheduleEvent,
  ScheduleQuery,
  ScheduleResponse,
  WeatherInfo
} from '@/types/api/portal-panel-enhanced';

describe('portal-panel-enhanced.ts 类型定义测试', () => {
  describe('ApiResult 通用API响应', () => {
    it('应该正确表示成功响应', () => {
      const result: ApiResult<string> = {
        code: 200,
        message: 'success',
        data: 'test data'
      };

      expect(result.code).toBe(200);
      expect(result.data).toBe('test data');
    });
  });

  describe('PageResult 分页结果', () => {
    it('应该正确表示分页数据', () => {
      const result: PageResult<CheckInRecord> = {
        list: [],
        total: 100,
        page: 1,
        pageSize: 10
      };

      expect(result.total).toBe(100);
    });
  });

  describe('CheckInLocation 打卡地点信息', () => {
    it('应该正确表示打卡地点', () => {
      const location: CheckInLocation = {
        locInfos: '公司总部',
        locAddress: '北京市朝阳区xxx大厦',
        locLng: 116.4074,
        locLat: 39.9042
      };

      expect(location.locInfos).toBe('公司总部');
      expect(location.locLng).toBe(116.4074);
    });
  });

  describe('CheckInRecord 打卡记录', () => {
    it('应该允许创建完整的打卡记录', () => {
      const record: CheckInRecord = {
        id: 'C001',
        userId: 1,
        userName: '张三',
        date: '2026-04-07',
        startDate: '2026-04-07 09:00:00',
        endDate: '2026-04-07 18:00:00',
        checkInTime: '2026-04-07 08:55:00',
        checkOutTime: '2026-04-07 18:05:00',
        checkInFlag: 1,
        checkOutFlag: 1,
        checkInStatus: '正常',
        checkOutStatus: '正常',
        checkInDevice: 'Mobile',
        checkOutDevice: 'Mobile',
        checkInIp: '192.168.1.100',
        checkOutIp: '192.168.1.100',
        checkInAddress: '公司地址',
        checkOutAddress: '公司地址',
        createTime: '2026-04-07 18:05:00'
      };

      expect(record.checkInFlag).toBe(1);
      expect(record.checkOutFlag).toBe(1);
    });

    it('应该支持null的打卡时间', () => {
      const record: CheckInRecord = {
        id: 'C002',
        userId: 2,
        userName: '李四',
        date: '2026-04-07',
        startDate: '2026-04-07 09:00:00',
        endDate: '2026-04-07 18:00:00',
        checkInTime: null,
        checkOutTime: null,
        checkInFlag: 0,
        checkOutFlag: 0,
        checkInStatus: '未打卡',
        checkOutStatus: '未打卡',
        checkInDevice: 'PC',
        checkOutDevice: 'PC',
        createTime: '2026-04-07 23:59:59'
      };

      expect(record.checkInTime).toBeNull();
    });
  });

  describe('CheckInResponse 打卡响应结果', () => {
    it('应该正确表示打卡成功响应', () => {
      const response: CheckInResponse = {
        success: true,
        message: '打卡成功',
        data: {
          id: 'C001',
          userId: 1,
          userName: '张三',
          date: '2026-04-07',
          startDate: '2026-04-07 09:00:00',
          endDate: '2026-04-07 18:00:00',
          checkInTime: '2026-04-07 08:55:00',
          checkOutTime: null,
          checkInFlag: 1,
          checkOutFlag: 0,
          checkInStatus: '正常',
          checkOutStatus: '未打卡',
          checkInDevice: 'Mobile',
          checkOutDevice: 'PC',
          checkInIp: '192.168.1.100',
          checkOutIp: '',
          checkInAddress: '公司地址',
          checkOutAddress: '',
          createTime: '2026-04-07 08:55:00'
        }
      };

      expect(response.success).toBe(true);
      expect(response.data?.checkInFlag).toBe(1);
    });
  });

  describe('ScheduleEvent 日程事件', () => {
    it('应该正确表示日程事件', () => {
      const event: ScheduleEvent = {
        id: 'S001',
        title: '团队会议',
        description: '讨论项目进度',
        type: 'meeting',
        startTime: '2026-04-10 14:00:00',
        endTime: '2026-04-10 15:00:00',
        date: '2026-04-10',
        color: '#1890ff',
        bgcolor: '#e6f7ff',
        location: '会议室A',
        attendees: ['张三', '李四'],
        status: 'scheduled',
        createTime: '2026-04-07 00:00:00'
      };

      expect(event.type).toBe('meeting');
      expect(event.attendees).toHaveLength(2);
    });
  });

  describe('WeatherInfo 天气信息', () => {
    it('应该正确表示完整的天气信息', () => {
      const weather: WeatherInfo = {
        city: '北京',
        cityCode: '101010100',
        date: '2026-04-07',
        week: '星期二',
        wea: '晴',
        tem: 22,
        temDay: 26,
        temNight: 14,
        win: '北风',
        winSpeed: '3-4级',
        humidity: 45,
        air: 58,
        airLevel: '良',
        visibility: 15,
        pressure: 1013,
        updateTime: '2026-04-07 10:00:00',
        sunrise: '05:48',
        sunset: '18:45',
        tips: '适宜户外活动'
      };

      expect(weather.city).toBe('北京');
      expect(weather.wea).toBe('晴');
      expect(weather.tem).toBe(22);
      expect(weather.airLevel).toBe('良');
    });

    it('应该支持可选字段', () => {
      const weather: WeatherInfo = {
        city: '北京',
        date: '2026-04-07',
        week: '星期二',
        wea: '晴',
        tem: 22,
        win: '北风',
        winSpeed: '3-4级',
        updateTime: '2026-04-07 10:00:00'
      };

      expect(weather.humidity).toBeUndefined();
    });
  });

  describe('RankingItem 排行榜项', () => {
    it('应该正确表示排行榜项', () => {
      const item: RankingItem = {
        rank: 1,
        userId: 1,
        userName: '张三',
        nickName: '小张',
        avatar: 'https://example.com/avatar.jpg',
        department: '技术研发部',
        value: 100,
        unit: '任务完成数',
        trend: 'up',
        change: 15,
        medal: 'gold'
      };

      expect(item.rank).toBe(1);
      expect(item.trend).toBe('up');
      expect(item.medal).toBe('gold');
    });
  });

  describe('RankingResponse 排行榜响应结果', () => {
    it('应该正确表示排行榜响应', () => {
      const response: RankingResponse = {
        type: 'task',
        period: 'week',
        list: [
          { rank: 1, userId: 1, userName: '张三', value: 100, unit: '任务' },
          { rank: 2, userId: 2, userName: '李四', value: 90, unit: '任务' }
        ],
        total: 50,
        updateTime: '2026-04-07 12:00:00'
      };

      expect(response.list).toHaveLength(2);
      expect(response.total).toBe(50);
    });
  });

  describe('DataCenterStatistics 数据中心统计数据', () => {
    it('应该包含完整的数据统计', () => {
      const stats: DataCenterStatistics = {
        tasks: {
          total: 500,
          completed: 350,
          pending: 100,
          overdue: 50,
          completionRate: 0.7
        },
        projects: {
          total: 50,
          inProgress: 20,
          completed: 25,
          delayed: 5,
          completionRate: 0.5
        },
        workflows: {
          total: 200,
          pending: 50,
          processing: 30,
          completed: 120
        },
        meetings: {
          total: 100,
          today: 3,
          thisWeek: 15,
          thisMonth: 50
        },
        checkIn: {
          total: 1000,
          normal: 850,
          late: 100,
          early: 30,
          absent: 20
        }
      };

      expect(stats.tasks.total).toBe(500);
      expect(stats.projects.inProgress).toBe(20);
      expect(stats.checkIn.normal).toBe(850);
    });
  });

  describe('PendingItem 待办事项项', () => {
    it('应该正确表示待办事项', () => {
      const item: PendingItem = {
        id: 'P001',
        title: '完成项目报告',
        type: 'workflow',
        priority: 'high',
        deadline: '2026-04-15',
        status: 'pending',
        createTime: '2026-04-07 00:00:00'
      };

      expect(item.type).toBe('workflow');
      expect(item.priority).toBe('high');
    });
  });

  describe('MealConfig 订餐配置', () => {
    it('应该正确表示订餐配置', () => {
      const config: MealConfig = {
        id: 'CFG001',
        lunchDeadline: '10:30',
        dinnerDeadline: '16:30',
        enableLunch: true,
        enableDinner: true,
        lunchStart: '11:30',
        dinnerStart: '18:00',
        remarks: '周末不提供订餐'
      };

      expect(config.enableLunch).toBe(true);
      expect(config.enableDinner).toBe(true);
    });
  });

  describe('MealOrder 订餐记录', () => {
    it('应该正确表示订餐记录', () => {
      const order: MealOrder = {
        id: 'O001',
        userId: 1,
        userName: '张三',
        date: '2026-04-08',
        haveLunch: true,
        haveDinner: null,
        lunchTime: '2026-04-07 10:00:00',
        dinnerTime: undefined,
        status: 'confirmed',
        createTime: '2026-04-07 10:00:00'
      };

      expect(order.haveLunch).toBe(true);
      expect(order.haveDinner).toBeNull();
    });

    it('应该支持取消订餐', () => {
      const order: MealOrder = {
        id: 'O002',
        userId: 2,
        userName: '李四',
        date: '2026-04-08',
        haveLunch: false,
        haveDinner: false,
        status: 'cancelled',
        createTime: '2026-04-07 10:00:00'
      };

      expect(order.haveLunch).toBe(false);
      expect(order.haveDinner).toBe(false);
    });
  });

  describe('MealStatistics 订餐统计', () => {
    it('应该正确表示订餐统计', () => {
      const stats: MealStatistics = {
        date: '2026-04-08',
        lunch: {
          total: 100,
          ordered: 85,
          notOrdered: 15
        },
        dinner: {
          total: 100,
          ordered: 60,
          notOrdered: 40
        }
      };

      expect(stats.lunch.ordered).toBe(85);
      expect(stats.dinner.ordered).toBe(60);
    });
  });

  describe('DutyRecord 值班记录', () => {
    it('应该正确表示值班记录', () => {
      const record: DutyRecord = {
        id: 'D001',
        date: '2026-04-08',
        time: '08:00-20:00',
        type: '白班',
        leaderList: [
          {
            id: 1,
            name: '张三',
            userName: 'zhangsan',
            nickName: '小张',
            photo: 'photo.jpg',
            deptName: '技术部',
            postName: '经理'
          }
        ],
        ontudyList: [
          {
            id: 2,
            name: '李四',
            userName: 'lisi',
            nickName: '小李',
            photo: 'photo2.jpg',
            deptName: '技术部',
            postName: '工程师'
          }
        ],
        isEdit: 1,
        status: 'scheduled',
        createTime: '2026-04-01 00:00:00'
      };

      expect(record.type).toBe('白班');
      expect(record.leaderList).toHaveLength(1);
      expect(record.ontudyList).toHaveLength(1);
    });
  });

  describe('QuickEntry 快捷入口项', () => {
    it('应该正确表示快捷入口项', () => {
      const entry: QuickEntry = {
        id: 1,
        name: '工作流申请',
        icon: 'i-carbon-document-signed',
        url: '/workflow/apply',
        color: '#1890ff',
        sort: 1,
        category: 'workflow',
        description: '发起新的工作流申请',
        isSystem: true,
        target: '_self'
      };

      expect(entry.name).toBe('工作流申请');
      expect(entry.isSystem).toBe(true);
    });
  });

  describe('PortalHomeData 门户首页综合数据', () => {
    it('应该包含完整的首页数据', () => {
      const data: PortalHomeData = {
        statistics: {
          tasks: { total: 100, completed: 70, pending: 20, overdue: 10, completionRate: 0.7 },
          projects: { total: 20, inProgress: 8, completed: 10, delayed: 2, completionRate: 0.5 },
          workflows: { total: 50, pending: 15, processing: 10, completed: 25 },
          meetings: { total: 30, today: 2, thisWeek: 8, thisMonth: 20 },
          checkIn: { total: 100, normal: 85, late: 10, early: 3, absent: 2 }
        },
        pendingItems: [{ id: 'P1', title: '待办1', type: 'workflow', priority: 'high', deadline: '2026-04-15' }],
        weather: {
          city: '北京',
          date: '2026-04-07',
          week: '星期二',
          wea: '晴',
          tem: 22,
          win: '北风',
          winSpeed: '3-4级',
          updateTime: '2026-04-07 10:00:00'
        },
        meal: {
          config: {
            lunchDeadline: '10:30',
            dinnerDeadline: '16:30',
            enableLunch: true,
            enableDinner: true
          },
          today: {
            id: 'O001',
            userId: 1,
            userName: '张三',
            date: '2026-04-07',
            haveLunch: true,
            haveDinner: false,
            status: 'confirmed',
            createTime: '2026-04-07 10:00:00'
          },
          statistics: {
            date: '2026-04-07',
            lunch: { total: 100, ordered: 85, notOrdered: 15 },
            dinner: { total: 100, ordered: 60, notOrdered: 40 }
          }
        },
        duty: [],
        rankings: {
          type: 'task',
          period: 'week',
          list: [],
          total: 0,
          updateTime: '2026-04-07 12:00:00'
        },
        schedules: [],
        user: {
          id: 1,
          name: '张三',
          avatar: 'https://example.com/avatar.jpg',
          dept: '技术研发部',
          post: '高级工程师'
        }
      };

      expect(data.statistics.tasks.total).toBe(100);
      expect(data.weather?.city).toBe('北京');
      expect(data.user.name).toBe('张三');
    });

    it('应该支持天气为空', () => {
      const data: PortalHomeData = {
        statistics: {
          tasks: { total: 0, completed: 0, pending: 0, overdue: 0, completionRate: 0 },
          projects: { total: 0, inProgress: 0, completed: 0, delayed: 0, completionRate: 0 },
          workflows: { total: 0, pending: 0, processing: 0, completed: 0 },
          meetings: { total: 0, today: 0, thisWeek: 0, thisMonth: 0 },
          checkIn: { total: 0, normal: 0, late: 0, early: 0, absent: 0 }
        },
        pendingItems: [],
        weather: null,
        meal: {
          config: { lunchDeadline: '10:30', dinnerDeadline: '16:30', enableLunch: false, enableDinner: false },
          today: {
            id: '',
            userId: 0,
            userName: '',
            date: '',
            haveLunch: null,
            haveDinner: null,
            status: '',
            createTime: ''
          },
          statistics: {
            date: '',
            lunch: { total: 0, ordered: 0, notOrdered: 0 },
            dinner: { total: 0, ordered: 0, notOrdered: 0 }
          }
        },
        duty: [],
        rankings: { type: '', period: '', list: [], total: 0, updateTime: '' },
        schedules: [],
        user: { id: 0, name: '' }
      };

      expect(data.weather).toBeNull();
    });
  });
});
