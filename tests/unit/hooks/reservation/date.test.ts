/**
 * 预约模块日期工具单测。
 *
 * 背景（P4 审计）：原实现散落 8 处 `new Date().toISOString().slice(0, 10)`，
 * toISOString() 走 UTC，中国区（UTC+8）本地 00:00–07:59 的 UTC 日期是「昨天」，
 * 于是每天早上 8 点前打开页面，默认日期/可约日历/按期展开整体前移一天。
 * 本文件把「日期一律取本地时区」钉死。
 */
import { describe, expect, it } from 'vitest';
import { addDays, localDateStr, localDateTimeStr } from '@/hooks/reservation/date';

describe('hooks/reservation/date', () => {
  describe('localDateStr', () => {
    it('取本地时区的 YYYY-MM-DD（月/日补零）', () => {
      // 用本地构造器 new Date(y, m, d, h, min)，避免用例本身引入时区歧义
      expect(localDateStr(new Date(2026, 0, 5, 12, 0))).toBe('2026-01-05');
      expect(localDateStr(new Date(2026, 9, 9, 12, 0))).toBe('2026-10-09');
      expect(localDateStr(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    });

    it('本地凌晨 0–8 点仍取当天，不因 UTC 回退到昨天', () => {
      // 这是原 toISOString().slice(0,10) 的翻车区间（UTC+8 下本地 00:00–07:59）
      for (const hour of [0, 1, 3, 7, 8]) {
        expect(localDateStr(new Date(2026, 9, 9, hour, 0))).toBe('2026-10-09');
      }
    });

    it('缺省参数时返回今天（本地）', () => {
      const now = new Date();
      const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')}`;
      expect(localDateStr()).toBe(expected);
    });
  });

  describe('addDays', () => {
    it('正数向后推进、负数向前回退，且不改动原对象', () => {
      const base = new Date(2026, 9, 9, 10, 0);
      const snapshot = base.getTime();
      expect(localDateStr(addDays(base, 1))).toBe('2026-10-10');
      expect(localDateStr(addDays(base, -1))).toBe('2026-10-08');
      // 原对象必须保持不变（函数式语义，页面里 base 常是共享的默认日期）
      expect(base.getTime()).toBe(snapshot);
    });

    it('跨月安全', () => {
      expect(localDateStr(addDays(new Date(2026, 9, 31, 9, 0), 1))).toBe('2026-11-01');
      expect(localDateStr(addDays(new Date(2026, 10, 1, 9, 0), -1))).toBe('2026-10-31');
    });

    it('跨年安全', () => {
      expect(localDateStr(addDays(new Date(2026, 11, 31, 9, 0), 1))).toBe('2027-01-01');
      expect(localDateStr(addDays(new Date(2027, 0, 1, 9, 0), -1))).toBe('2026-12-31');
    });

    it('闰年 2 月安全', () => {
      expect(localDateStr(addDays(new Date(2028, 1, 28, 9, 0), 1))).toBe('2028-02-29');
      expect(localDateStr(addDays(new Date(2028, 1, 29, 9, 0), 1))).toBe('2028-03-01');
    });

    it('days=0 返回同一时刻', () => {
      const base = new Date(2026, 9, 9, 10, 30);
      expect(addDays(base, 0).getTime()).toBe(base.getTime());
    });
  });

  describe('localDateTimeStr', () => {
    it('返回本地 YYYY-MM-DD HH:mm（时/分补零）', () => {
      expect(localDateTimeStr(new Date(2026, 9, 9, 3, 5))).toBe('2026-10-09 03:05');
      expect(localDateTimeStr(new Date(2026, 9, 9, 23, 59))).toBe('2026-10-09 23:59');
    });

    it('缺省参数时返回当前本地时刻', () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      expect(localDateTimeStr()).toBe(`${localDateStr(now)} ${hh}:${mm}`);
    });
  });
});
