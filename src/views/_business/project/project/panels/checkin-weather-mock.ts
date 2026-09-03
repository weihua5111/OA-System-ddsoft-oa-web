import { getLocale } from '@/utils/format';


// ==================== 考勤打卡相关类型 ====================

/**
 * 打卡记录
 * @example
 * {
 *   id: 1,
 *   clockInDate: "2026-04-28",
 *   startTime: "09:02:30",
 *   endTime: "18:05:45",
 *   startAddress: "公司总部",
 *   endAddress: "公司总部",
 *   startIp: "192.168.1.100",
 *   endIp: "192.168.1.100",
 *   startType: "正常打卡",
 *   endType: "正常打卡"
 * }
 */
export interface CheckInRecord {
  id: number;
  clockInDate: string;
  startTime: string | null;
  endTime: string | null;
  startAddress: string | null;
  endAddress: string | null;
  startIp: string | null;
  endIp: string | null;
  startType: string | null;
  endType: string | null;
  startDevice?: string;
  endDevice?: string;
}

/**
 * 打卡地点
 * @example
 * { id: 1, label: "公司总部" }
 */
export interface CheckInAddress {
  id: number;
  label: string;
}

/**
 * 打卡类型
 * @example
 * { id: 1, label: "正常打卡" }
 */
export interface CheckInType {
  id: number;
  label: string;
}

/**
 * 打卡查询参数
 */
export interface CheckInQuery {
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
}

/**
 * 打卡统计数据
 * @example
 * {
 *   totalDays: 22,
 *   normalDays: 20,
 *   lateDays: 2,
 *   absentDays: 0,
 *   earlyDays: 1
 * }
 */
export interface CheckInStatistics {
  totalDays: number;
  normalDays: number;
  lateDays: number;
  absentDays: number;
  earlyDays: number;
}

// ==================== 天气相关类型 ====================

/**
 * 天气信息
 * @example
 * {
 *   city: "广州",
 *   wea: "晴",
 *   tem: "26",
 *   win: "东南风",
 *   win_speed: "3级",
 *   humidity: "65%",
 *   airQuality: "良",
 *   updateTime: "2026-04-28 10:00:00"
 * }
 */
export interface WeatherInfo {
  city: string;
  wea: string;
  tem: string;
  win: string;
  win_speed: string;
  humidity?: string;
  airQuality?: string;
  updateTime?: string;
}

/**
 * 天气预报
 * @example
 * {
 *   date: "2026-04-29",
 *   dayWea: "多云",
 *   nightWea: "晴",
 *   dayTem: "28",
 *   nightTem: "20",
 *   dayWin: "东南风",
 *   dayWinSpeed: "3级"
 * }
 */
export interface WeatherForecast {
  date: string;
  dayWea: string;
  nightWea: string;
  dayTem: string;
  nightTem: string;
  dayWin: string;
  dayWinSpeed: string;
}

// ==================== 考勤Mock数据 ====================

/**
 * 打卡地点Mock数据
 */
export const mockCheckInAddresses: CheckInAddress[] = [
  { id: 1, label: '公司总部' },
  { id: 2, label: '分公司' },
  { id: 3, label: '居家办公' },
  { id: 4, label: '外勤地点' }
];

/**
 * 打卡类型Mock数据
 */
export const mockCheckInTypes: CheckInType[] = [
  { id: 1, label: '正常打卡' },
  { id: 2, label: '外勤打卡' },
  { id: 3, label: '补卡' }
];

/**
 * 打卡记录Mock数据
 */
export const mockCheckInRecords: CheckInRecord[] = [
  {
    id: 1,
    clockInDate: '2026-04-28',
    startTime: '09:02:30',
    endTime: null,
    startAddress: '公司总部',
    endAddress: null,
    startIp: '192.168.1.100',
    endIp: null,
    startType: '正常打卡',
    endType: null,
    startDevice: 'PC',
    endDevice: null
  },
  {
    id: 2,
    clockInDate: '2026-04-27',
    startTime: '09:15:00',
    endTime: '18:30:45',
    startAddress: '公司总部',
    endAddress: '公司总部',
    startIp: '192.168.1.100',
    endIp: '192.168.1.100',
    startType: '正常打卡',
    endType: '正常打卡',
    startDevice: 'PC',
    endDevice: 'PC'
  },
  {
    id: 3,
    clockInDate: '2026-04-26',
    startTime: '08:55:20',
    endTime: '18:05:10',
    startAddress: '公司总部',
    endAddress: '公司总部',
    startIp: '192.168.1.100',
    endIp: '192.168.1.100',
    startType: '正常打卡',
    endType: '正常打卡',
    startDevice: 'Mobile',
    endDevice: 'Mobile'
  },
  {
    id: 4,
    clockInDate: '2026-04-25',
    startTime: '09:00:00',
    endTime: '18:00:00',
    startAddress: '分公司',
    endAddress: '分公司',
    startIp: '192.168.2.50',
    endIp: '192.168.2.50',
    startType: '正常打卡',
    endType: '正常打卡',
    startDevice: 'PC',
    endDevice: 'PC'
  },
  {
    id: 5,
    clockInDate: '2026-04-24',
    startTime: '09:10:30',
    endTime: '18:20:00',
    startAddress: '居家办公',
    endAddress: '居家办公',
    startIp: '10.0.0.1',
    endIp: '10.0.0.1',
    startType: '正常打卡',
    endType: '正常打卡',
    startDevice: 'Mobile',
    endDevice: 'Mobile'
  },
  {
    id: 6,
    clockInDate: '2026-04-23',
    startTime: '09:05:00',
    endTime: '18:15:30',
    startAddress: '公司总部',
    endAddress: '公司总部',
    startIp: '192.168.1.100',
    endIp: '192.168.1.100',
    startType: '正常打卡',
    endType: '正常打卡',
    startDevice: 'PC',
    endDevice: 'PC'
  },
  {
    id: 7,
    clockInDate: '2026-04-22',
    startTime: '09:00:00',
    endTime: '18:00:00',
    startAddress: '公司总部',
    endAddress: '公司总部',
    startIp: '192.168.1.100',
    endIp: '192.168.1.100',
    startType: '正常打卡',
    endType: '正常打卡',
    startDevice: 'PC',
    endDevice: 'PC'
  }
];

/**
 * 打卡统计Mock数据
 */
export const mockCheckInStatistics: CheckInStatistics = {
  totalDays: 22,
  normalDays: 20,
  lateDays: 1,
  absentDays: 0,
  earlyDays: 1
};

// ==================== 天气Mock数据 ====================

/**
 * 当前天气Mock数据
 */
export const mockCurrentWeather: WeatherInfo = {
  city: '广州',
  wea: '晴',
  tem: '26',
  win: '东南风',
  win_speed: '3级',
  humidity: '65%',
  airQuality: '良',
  updateTime: '2026-04-28 10:00:00'
};

/**
 * 天气预报Mock数据
 */
export const mockWeatherForecasts: WeatherForecast[] = [
  {
    date: '2026-04-29',
    dayWea: '多云',
    nightWea: '晴',
    dayTem: '28',
    nightTem: '21',
    dayWin: '东南风',
    dayWinSpeed: '3级'
  },
  {
    date: '2026-04-30',
    dayWea: '晴',
    nightWea: '晴',
    dayTem: '30',
    nightTem: '22',
    dayWin: '南风',
    dayWinSpeed: '2级'
  },
  {
    date: '2026-05-01',
    dayWea: '小雨',
    nightWea: '中雨',
    dayTem: '27',
    nightTem: '20',
    dayWin: '东南风',
    dayWinSpeed: '4级'
  },
  {
    date: '2026-05-02',
    dayWea: '中雨',
    nightWea: '小雨',
    dayTem: '25',
    nightTem: '19',
    dayWin: '东南风',
    dayWinSpeed: '3级'
  },
  {
    date: '2026-05-03',
    dayWea: '多云',
    nightWea: '晴',
    dayTem: '26',
    nightTem: '18',
    dayWin: '东风',
    dayWinSpeed: '2级'
  }
];

// ==================== 考勤API接口定义 ====================

/**
 * 获取打卡记录列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<CheckInRecord[]>>
 */
export async function fetchCheckInList(params: CheckInQuery): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockCheckInRecords
  };
}

/**
 * 获取今日打卡记录
 * @param date - 日期
 * @returns Promise<ApiResult<CheckInRecord>>
 */
export async function fetchTodayCheckIn(date?: string): Promise<any> {
  const today = date || new Date().toISOString().split('T')[0];
  const todayRecord = mockCheckInRecords.find(r => r.clockInDate === today);
  return {
    code: 0,
    message: 'success',
    data: todayRecord || null
  };
}

/**
 * 获取打卡地点列表
 * @returns Promise<ApiResult<CheckInAddress[]>>
 */
export async function fetchCheckInAddresses(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockCheckInAddresses
  };
}

/**
 * 获取打卡类型列表
 * @returns Promise<ApiResult<CheckInType[]>>
 */
export async function fetchCheckInTypes(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockCheckInTypes
  };
}

/**
 * 上班打卡
 * @param data - 打卡数据
 * @returns Promise<ApiResult>
 */
export async function addCheckIn(data: { type?: string; addressId?: number; clockInDate?: string }): Promise<any> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        code: 0,
        message: '打卡成功',
        data: {
          id: Date.now(),
          clockInDate: data.clockInDate || new Date().toISOString().split('T')[0],
          startTime: new Date().toTimeString().split(' ')[0],
          startAddress: mockCheckInAddresses.find(a => a.id === data.addressId)?.label || '公司总部',
          startType: mockCheckInTypes.find(t => t.id === Number(data.type))?.label || '正常打卡',
          startIp: '192.168.1.' + Math.floor(Math.random() * 255)
        }
      });
    }, 500);
  });
}

/**
 * 下班打卡
 * @param data - 打卡数据
 * @returns Promise<ApiResult>
 */
export async function addCheckOut(data: { type?: string; addressId?: number; clockInDate?: string }): Promise<any> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        code: 0,
        message: '打卡成功',
        data: {
          id: Date.now(),
          clockInDate: data.clockInDate || new Date().toISOString().split('T')[0],
          endTime: new Date().toTimeString().split(' ')[0],
          endAddress: mockCheckInAddresses.find(a => a.id === data.addressId)?.label || '公司总部',
          endType: mockCheckInTypes.find(t => t.id === Number(data.type))?.label || '正常打卡',
          endIp: '192.168.1.' + Math.floor(Math.random() * 255)
        }
      });
    }, 500);
  });
}

/**
 * 获取打卡统计
 * @returns Promise<ApiResult<CheckInStatistics>>
 */
export async function fetchCheckInStatistics(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockCheckInStatistics
  };
}

/**
 * 获取已打卡日期列表
 * @returns Promise<ApiResult<string[]>>
 */
export async function fetchClockInDates(): Promise<any> {
  const dates = mockCheckInRecords.map(r => r.clockInDate);
  return {
    code: 0,
    message: 'success',
    data: dates
  };
}

// ==================== 天气API接口定义 ====================

/**
 * 获取当前天气
 * @param city - 城市名称
 * @returns Promise<ApiResult<WeatherInfo>>
 */
export async function fetchCurrentWeather(city?: string): Promise<any> {
  const weather = { ...mockCurrentWeather };
  if (city) {
    weather.city = city;
    if (city.includes('北京')) {
      weather.tem = String(Math.floor(Math.random() * 10) + 18);
    } else if (city.includes('上海')) {
      weather.tem = String(Math.floor(Math.random() * 8) + 22);
    } else if (city.includes('深圳')) {
      weather.tem = String(Math.floor(Math.random() * 6) + 28);
    }
  }
  weather.updateTime = new Date().toLocaleString(getLocale());
  return {
    code: 0,
    message: 'success',
    data: weather
  };
}

/**
 * 获取天气预报
 * @param city - 城市名称
 * @param days - 天数
 * @returns Promise<ApiResult<WeatherForecast[]>>
 */
export async function fetchWeatherForecast(city?: string, days: number = 5): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockWeatherForecasts.slice(0, days)
  };
}

// ==================== 面板配置说明 ====================

/**
 * 考勤打卡面板配置项
 */
export interface CheckInPanelConfig {
  /** 页面大小 */
  pageSize?: number;
  /** 是否显示打卡记录按钮 */
  showRecordButton?: boolean;
  /** 是否显示更多按钮 */
  showMore?: boolean;
}

/**
 * 天气面板配置项
 */
export interface WeatherPanelConfig {
  /** 城市 */
  city?: string;
  /** 是否显示风力信息 */
  showWind?: boolean;
  /** 是否显示湿度信息 */
  showHumidity?: boolean;
  /** 是否可切换城市 */
  changeable?: boolean;
  /** 背景样式 */
  backgroundStyle?: 'gradient' | 'solid' | 'image';
}
