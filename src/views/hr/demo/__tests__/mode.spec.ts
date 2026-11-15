// src/views/hr/demo/__tests__/mode.spec.ts
import { beforeEach, describe, expect, it } from 'vitest';
import { demoMode, demoRole, setDemoMode, setDemoRole } from '../mode';

describe('hr demo mode', () => {
  beforeEach(() => localStorage.clear());
  it('默认开启演示', () => {
    expect(demoMode.value).toBe(true);
  });
  it('setDemoMode 持久化到 hr-demo-mode', () => {
    setDemoMode(false);
    expect(localStorage.getItem('hr-demo-mode')).toBe('off');
    expect(demoMode.value).toBe(false);
    setDemoMode(true);
    expect(localStorage.getItem('hr-demo-mode')).toBe('on');
  });
  it('演示角色默认 hrAdmin 且可切换', () => {
    expect(demoRole.value).toBe('hrAdmin');
    setDemoRole('employee');
    expect(demoRole.value).toBe('employee');
  });
});
