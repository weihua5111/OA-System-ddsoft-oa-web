// 20261115-chenweihua：防作弊单测（需求 EX-TAKE-06，用例 AC-T01~T06）。
import { describe, expect, it } from 'vitest';
import type { AntiCheatPolicy } from '@/types/api/exam';
import { registerViolation } from '../anti-cheat';

const POLICY: AntiCheatPolicy = {
  switchLimit: 3,
  forceSubmit: true,
  disableCopy: true,
  monitorFullscreen: true,
  shuffleQuestions: false,
  shuffleOptions: false
};

describe('registerViolation', () => {
  it('AC-T01 切屏未达上限：计数+1，动作=警告', () => {
    const r = registerViolation({ switchCount: 0, violations: [] }, 'switch_screen', { policy: POLICY, now: 1000 });
    expect(r.switchCount).toBe(1);
    expect(r.action).toBe('warn');
    expect(r.violation!.type).toBe('switch_screen');
  });

  it('AC-T02 达上限且 forceSubmit → 强制交卷', () => {
    const r = registerViolation({ switchCount: 2, violations: [] }, 'switch_screen', { policy: POLICY, now: 1000 });
    expect(r.switchCount).toBe(3);
    expect(r.action).toBe('force_submit');
  });

  it('AC-T03 达上限但不强制交卷 → 仅记录', () => {
    const r = registerViolation({ switchCount: 2, violations: [] }, 'switch_screen', {
      policy: { ...POLICY, forceSubmit: false },
      now: 1000
    });
    expect(r.action).toBe('record');
  });

  it('上限 0 = 不限制：只记录不警告不交卷', () => {
    const r = registerViolation({ switchCount: 9, violations: [] }, 'switch_screen', {
      policy: { ...POLICY, switchLimit: 0 },
      now: 1000
    });
    expect(r.action).toBe('record');
    expect(r.switchCount).toBe(10);
  });

  it('AC-T04 复制/粘贴：disableCopy 时拦截并记录', () => {
    const copy = registerViolation({ switchCount: 0, violations: [] }, 'copy', { policy: POLICY, now: 1000 });
    expect(copy.blocked).toBe(true);
    expect(copy.violation!.type).toBe('copy');
    const paste = registerViolation({ switchCount: 0, violations: [] }, 'paste', { policy: POLICY, now: 1000 });
    expect(paste.blocked).toBe(true);
    const off = registerViolation({ switchCount: 0, violations: [] }, 'copy', {
      policy: { ...POLICY, disableCopy: false },
      now: 1000
    });
    expect(off.blocked).toBe(false);
    expect(off.violation).toBeNull();
  });

  it('AC-T05 退出全屏：记录但不强制交卷', () => {
    const r = registerViolation({ switchCount: 0, violations: [] }, 'fullscreen_exit', { policy: POLICY, now: 1000 });
    expect(r.action).toBe('record');
    expect(r.violation!.type).toBe('fullscreen_exit');
    const off = registerViolation({ switchCount: 0, violations: [] }, 'fullscreen_exit', {
      policy: { ...POLICY, monitorFullscreen: false },
      now: 1000
    });
    expect(off.violation).toBeNull();
  });

  it('AC-T06 违规留痕：含类型/时间/详情，输入不被修改（不可变追加）', () => {
    const input = { switchCount: 1, violations: [] };
    const r = registerViolation(input, 'switch_screen', { policy: POLICY, now: 1234 });
    expect(r.violation).toMatchObject({ type: 'switch_screen', time: 1234 });
    expect(r.violation!.detail.length).toBeGreaterThan(0);
    expect(input.switchCount).toBe(1);
    expect(input.violations).toHaveLength(0);
    expect(r.violations).toHaveLength(1);
  });
});
