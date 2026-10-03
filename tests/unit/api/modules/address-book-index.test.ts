/**
 * 通讯录 re-export 测试
 * @description 测试 modules/address-book.ts 的 re-export
 */
import { describe, expect, it } from 'vitest';

// This file tests that the re-export from modules/address-book works correctly
describe('modules/address-book re-exports', () => {
  it('should export all functions from address-book module', async () => {
    const module = await import('@/service/api/modules/address-book');
    expect(typeof module.fetchAddressBookList).toBe('function');
    expect(typeof module.fetchAddressBookDetail).toBe('function');
    expect(typeof module.fetchAddressBookGroup).toBe('function');
    expect(typeof module.fetchAddressBookSimple).toBe('function');
  });
});
