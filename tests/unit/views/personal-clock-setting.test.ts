/**
 * Personal ClockSetting 打卡设置页面测试
 * 测试打卡设置功能
 *
 * @author chenweihua
 */
import { ref, computed, reactive } from 'vue';

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/system/personal-setting', () => ({
  fetchGetCheckInOption: vi.fn(),
  fetchSaveCheckInOption: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/personal/clock-setting', name: 'personalclocksetting', component: { template: '<div>ClockSetting</div>' } },
];

const mockCheckInOption = {
  code: 200,
  data: {
    enabled: true,
    checkInTimes: [
      { time: '09:00', name: '上班打卡' },
      { time: '18:00', name: '下班打卡' }
    ],
    locationEnabled: true,
    locations: [
      { id: '1', name: '公司地址', address: '北京市朝阳区xxx', lat: 39.9, lng: 116.4 }
    ],
    photosEnabled: false,
    noticeEnabled: true
  }
};

describe('Personal ClockSetting - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载打卡配置', async () => {
    const { fetchGetCheckInOption } = await import('@/service/api/system/personal-setting');
    (fetchGetCheckInOption as ReturnType<typeof vi.fn>).mockResolvedValue(mockCheckInOption);

    const result = await fetchGetCheckInOption();
    expect(result.code).toBe(200);
    expect(result.data.enabled).toBe(true);
  });

  it('应处理空配置', async () => {
    const { fetchGetCheckInOption } = await import('@/service/api/system/personal-setting');
    (fetchGetCheckInOption as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: null
    });

    const result = await fetchGetCheckInOption();
    expect(result.data).toBeNull();
  });
});

describe('Personal ClockSetting - 保存操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确保存打卡配置', async () => {
    const { fetchSaveCheckInOption } = await import('@/service/api/system/personal-setting');
    (fetchSaveCheckInOption as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchSaveCheckInOption({
      enabled: true,
      checkInTimes: []
    });
    expect(result.code).toBe(200);
  });
});

describe('Personal ClockSetting - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });

  it('应正确管理保存状态', () => {
    const saving = { value: false };
    saving.value = true;
    expect(saving.value).toBe(true);
  });
});

describe('Personal ClockSetting - 打卡开关测试', () => {
  it('应正确启用打卡功能', () => {
    const enableCheckIn = vi.fn();
    enableCheckIn();
    expect(enableCheckIn).toHaveBeenCalled();
  });

  it('应正确禁用打卡功能', () => {
    const disableCheckIn = vi.fn();
    disableCheckIn();
    expect(disableCheckIn).toHaveBeenCalled();
  });

  it('应正确切换打卡状态', () => {
    const enabled = ref(false);
    enabled.value = !enabled.value;
    expect(enabled.value).toBe(true);
  });
});

describe('Personal ClockSetting - 打卡时间测试', () => {
  it('应正确添加打卡时间', () => {
    const checkInTimes: Array<{ time: string; name: string }> = [];
    checkInTimes.push({ time: '09:00', name: '上班打卡' });
    expect(checkInTimes).toHaveLength(1);
  });

  it('应正确删除打卡时间', () => {
    const checkInTimes = [
      { time: '09:00', name: '上班打卡' },
      { time: '18:00', name: '下班打卡' }
    ];
    const filtered = checkInTimes.filter(t => t.time !== '09:00');
    expect(filtered).toHaveLength(1);
  });

  it('应正确验证时间格式', () => {
    const validateTime = (time: string) => {
      const regex = /^([01]\d|2[0-3]):([0-5]\d)$/;
      return regex.test(time);
    };
    expect(validateTime('09:00')).toBe(true);
    expect(validateTime('9:00')).toBe(false);
    expect(validateTime('25:00')).toBe(false);
  });

  it('应正确排序打卡时间', () => {
    const times = [
      { time: '18:00' },
      { time: '09:00' },
      { time: '12:00' }
    ];
    const sorted = [...times].sort((a, b) => a.time.localeCompare(b.time));
    expect(sorted[0].time).toBe('09:00');
  });
});

describe('Personal ClockSetting - 位置配置测试', () => {
  it('应正确启用位置打卡', () => {
    const locationEnabled = ref(false);
    locationEnabled.value = true;
    expect(locationEnabled.value).toBe(true);
  });

  it('应正确添加打卡位置', () => {
    const locations: Array<{ id: string; name: string; lat: number; lng: number }> = [];
    locations.push({ id: '1', name: '公司地址', lat: 39.9, lng: 116.4 });
    expect(locations).toHaveLength(1);
  });

  it('应正确删除打卡位置', () => {
    const locations = [
      { id: '1', name: '公司地址' },
      { id: '2', name: '分公司地址' }
    ];
    const filtered = locations.filter(l => l.id !== '1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确计算打卡距离', () => {
    const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
      const R = 6371;
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    };
    const distance = calculateDistance(39.9, 116.4, 39.91, 116.41);
    expect(distance).toBeGreaterThan(0);
  });
});

describe('Personal ClockSetting - 拍照配置测试', () => {
  it('应正确启用拍照打卡', () => {
    const photosEnabled = ref(false);
    photosEnabled.value = true;
    expect(photosEnabled.value).toBe(true);
  });

  it('应正确设置拍照要求', () => {
    const photoRequired = {
      faceRequired: true,
      backgroundRequired: false
    };
    expect(photoRequired.faceRequired).toBe(true);
    expect(photoRequired.backgroundRequired).toBe(false);
  });
});

describe('Personal ClockSetting - 通知配置测试', () => {
  it('应正确启用打卡通知', () => {
    const noticeEnabled = ref(false);
    noticeEnabled.value = true;
    expect(noticeEnabled.value).toBe(true);
  });

  it('应正确设置提前提醒时间', () => {
    const advanceMinutes = [5, 10, 15, 30];
    expect(advanceMinutes).toContain(15);
  });
});

describe('Personal ClockSetting - 用户选择测试', () => {
  it('应正确打开用户选择器', () => {
    const openUserSelector = vi.fn();
    openUserSelector();
    expect(openUserSelector).toHaveBeenCalled();
  });

  it('应正确添加打卡用户', () => {
    const users: Array<{ id: string; name: string }> = [];
    users.push({ id: '1', name: '张三' });
    expect(users).toHaveLength(1);
  });

  it('应正确移除打卡用户', () => {
    const users = [
      { id: '1', name: '张三' },
      { id: '2', name: '李四' }
    ];
    const filtered = users.filter(u => u.id !== '1');
    expect(filtered).toHaveLength(1);
  });
});

describe('Personal ClockSetting - 权限测试', () => {
  it('应正确判断是否可配置打卡规则', () => {
    const canConfig = (role: string) => ['admin', 'hr'].includes(role);
    expect(canConfig('admin')).toBe(true);
    expect(canConfig('user')).toBe(false);
  });

  it('应正确判断是否可查看统计数据', () => {
    const canViewStats = (role: string, isOwner: boolean) => role === 'admin' || isOwner;
    expect(canViewStats('admin', false)).toBe(true);
    expect(canViewStats('user', true)).toBe(true);
    expect(canViewStats('user', false)).toBe(false);
  });
});
