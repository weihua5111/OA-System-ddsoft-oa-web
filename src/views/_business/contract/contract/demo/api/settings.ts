import { request } from '../utils/request';

export interface AppSettings {
  /** 到期提醒提前天数 */
  expiryAheadDays: number;
  /** 收付款临近提醒天数 */
  paymentAheadDays: number;
  /** 默认合同负责人 */
  defaultOwner: string;
  /** 默认风险等级 */
  defaultRiskLevel: string;
  /** 是否启用数据脱敏（账号/电话掩码） */
  maskSensitive: boolean;
  /** 是否启用合同自动编号 */
  autoNumbering: boolean;
  /** 每日提醒时间 */
  dailyReminderTime: string;
  /** 提醒接收人 */
  reminderReceivers: string[];
}

const KEY = 'contract-demo:settings';
export const DEFAULT_SETTINGS: AppSettings = {
  expiryAheadDays: 30,
  paymentAheadDays: 7,
  defaultOwner: '陈伟华',
  defaultRiskLevel: 'low',
  maskSensitive: true,
  autoNumbering: true,
  dailyReminderTime: '09:00',
  reminderReceivers: ['陈伟华', '李婷']
};

export function getSettings(): Promise<AppSettings> {
  return request(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    } catch {
      /* ignore */
    }
    return { ...DEFAULT_SETTINGS };
  });
}

export function saveSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  return request(async () => {
    const cur = await getSettings();
    const next = { ...cur, ...patch };
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  });
}

export function resetSettings(): Promise<AppSettings> {
  return request(() => {
    localStorage.removeItem(KEY);
    return { ...DEFAULT_SETTINGS };
  });
}
