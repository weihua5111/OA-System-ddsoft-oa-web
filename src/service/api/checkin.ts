/**
 * 打卡模块 API 服务
 * j前端参考: trunk/src/api/checkin.js
 *
 * 创建时间：2026-04-28
 */
import { request } from '@/service/request';

/**
 * ========== 打卡签到 API ==========
 */

/**
 * 获取打卡记录
 * @param params 查询参数
 */
export function fetchClockIn(params: { clockInDate: string }) {
  return request({
    url: '/oa/checkin/getClockIn',
    method: 'get',
    params
  });
}

/**
 * 上班打卡
 * @param data 打卡数据
 */
export function clockIn(data: { type: string; clockInDate: string; addressId: string }) {
  return request({
    url: '/oa/checkin/clockIn',
    method: 'post',
    data
  });
}

/**
 * 下班打卡
 * @param data 打卡数据
 */
export function clockOut(data: { type: string; clockInDate: string; addressId: string }) {
  return request({
    url: '/oa/checkin/clockOut',
    method: 'post',
    data
  });
}

/**
 * 获取打卡地点列表
 */
export function fetchAddress() {
  return request({
    url: '/oa/checkin/getAddress',
    method: 'get'
  });
}

/**
 * 获取打卡类型列表
 */
export function fetchCheckinType() {
  return request({
    url: '/oa/checkin/getCheckinType',
    method: 'get'
  });
}

/**
 * 获取打卡记录列表
 * @param params 查询参数
 */
export function fetchCheckInRecord(params?: { clockInDate?: string }) {
  return request({
    url: '/oa/checkin/list',
    method: 'get',
    params
  });
}

/**
 * 获取日历打卡记录列表（已打卡日期）
 */
export function fetchClockInList(params?: { clockInDate?: string }) {
  return request({
    url: '/oa/checkin/clockInList',
    method: 'get',
    params
  });
}

/**
 * ========== 周纪实 API ==========
 */

/**
 * 获取周纪实
 * @param params 查询参数
 */
export function fetchFindZhou(params: { clockDate?: string; year?: string; moth?: string; zhou?: number }) {
  return request({
    url: '/oa/checkin/findZhou',
    method: 'get',
    params
  });
}

/**
 * 更新周纪实
 * @param data 周纪实数据
 */
export function fetchUpdateZhou(data: { id?: string | null; content: string; zhou?: number; clockDate?: string }) {
  return request({
    url: '/oa/checkin/updateZhou',
    method: 'post',
    data
  });
}

/**
 * ========== Mock 数据（开发调试用） ==========
 */

/** Mock 打卡数据 */
export const mockCheckInData = {
  /** 今日打卡数据 */
  today: {
    morning: {
      time: '09:00',
      status: '正常',
      address: '公司总部',
      ip: '203.0.113.100',
      device: 'PC'
    },
    evening: {
      time: '18:05',
      status: '正常',
      address: '公司总部',
      ip: '203.0.113.100',
      device: 'PC'
    }
  },
  /** 打卡统计 */
  statistics: {
    normal: 20,
    late: 2,
    absent: 0,
    earlyLeave: 1
  },
  /** 打卡地点列表 */
  addresses: [
    { id: '1', label: '公司总部' },
    { id: '2', label: '分部办公室' },
    { id: '3', label: '远程办公' }
  ],
  /** 打卡类型列表 */
  checkinTypes: [
    { id: '1', label: '正常上班' },
    { id: '2', label: '外勤' },
    { id: '3', label: '出差' }
  ]
};

/** Mock 获取打卡数据 */
export function mockFetchClockIn(params: { clockInDate: string }) {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({
        startTime: JSON.stringify([
          {
            startTime: '09:00',
            Address: '公司总部',
            ip: '203.0.113.100'
          }
        ]),
        endTime: JSON.stringify([
          {
            endTime: '18:05',
            Address: '公司总部',
            ip: '203.0.113.100'
          }
        ]),
        typeName: '正常',
        endTypeName: '正常'
      });
    }, 300);
  });
}

/** Mock 获取打卡记录列表 */
export function mockFetchCheckInRecord() {
  return new Promise(resolve => {
    setTimeout(() => {
      const dates = [];
      const today = new Date();
      for (let i = 0; i < 30; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        if (date.getDay() !== 0 && date.getDay() !== 6) {
          dates.push({
            clockInDate: date.toISOString().split('T')[0]
          });
        }
      }
      resolve(dates);
    }, 300);
  });
}

/** Mock 打卡 */
export function mockClockIn(data: { type: string; clockInDate: string; addressId: string }) {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve({ code: 0, message: '打卡成功' });
    }, 500);
  });
}

/** Mock 获取打卡地点 */
export function mockFetchAddress() {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve(mockCheckInData.addresses);
    }, 200);
  });
}

/** Mock 获取打卡类型 */
export function mockFetchCheckinType() {
  return new Promise(resolve => {
    setTimeout(() => {
      resolve(mockCheckInData.checkinTypes);
    }, 200);
  });
}
