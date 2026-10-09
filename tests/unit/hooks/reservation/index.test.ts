/**
 * 预约 hooks 出口（barrel）单测：确认页面统一从 '@/hooks/reservation' 取 hook。
 */
import { describe, expect, it, vi } from 'vitest';
import * as reservationHooks from '@/hooks/reservation';

vi.mock('@/service/api/reservation', () => ({
  fetchPortalConfig: vi.fn(),
  fetchServiceRuntimeConfig: vi.fn()
}));

describe('hooks/reservation (index)', () => {
  it('导出 date 工具', () => {
    expect(typeof reservationHooks.localDateStr).toBe('function');
    expect(typeof reservationHooks.addDays).toBe('function');
    expect(typeof reservationHooks.localDateTimeStr).toBe('function');
  });

  it('导出门户配置 / 文案 hook', () => {
    expect(typeof reservationHooks.usePortalConfig).toBe('function');
    expect(typeof reservationHooks.usePortalText).toBe('function');
  });

  it('导出门户作用域 hook 与常量', () => {
    expect(typeof reservationHooks.usePortalScope).toBe('function');
    expect(typeof reservationHooks.setActivePortalKey).toBe('function');
    expect(reservationHooks.DEFAULT_PORTAL_KEY).toBe('booking');
    expect([...reservationHooks.PORTAL_KEYS]).toContain('onsite');
  });

  it('导出服务运行时 hook', () => {
    expect(typeof reservationHooks.useServiceRuntime).toBe('function');
  });
});
