/**
 * 预约 store 出口（barrel）单测：确认外部只从本出口取 store。
 */
import { describe, expect, it, vi } from 'vitest';
import * as reservationStore from '@/store/modules/reservation';

vi.mock('@/service/api/reservation', () => ({
  fetchPortalConfig: vi.fn()
}));

describe('store/modules/reservation (index)', () => {
  it('导出 usePortalStore', () => {
    expect(typeof reservationStore.usePortalStore).toBe('function');
  });
});
