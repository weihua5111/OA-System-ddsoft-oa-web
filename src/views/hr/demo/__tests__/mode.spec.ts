// src/views/hr/demo/__tests__/mode.spec.ts
// 20261117-chenweihua：B4-T5 语义翻转——生产默认后台态（无键=后台真实数据），演示 opt-in（仅显式 'on'）。
// demoMode 在模块加载时一次性读 localStorage，故默认值用例用 vi.resetModules + 动态 import 取全新模块，
// 保证断言测的是「加载时默认」而非上一用例遗留的内存态（有区分度）。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { demoMode, demoRole, setDemoMode, setDemoRole } from '../mode';

async function importFreshMode() {
  vi.resetModules();
  return import('../mode');
}

describe('hr demo mode', () => {
  beforeEach(() => localStorage.clear());
  it('无键默认后台态（生产默认，演示 opt-in）', async () => {
    expect(localStorage.getItem('hr-demo-mode')).toBeNull();
    const fresh = await importFreshMode();
    expect(fresh.demoMode.value).toBe(false);
  });
  it('显式 on 才开启演示', async () => {
    localStorage.setItem('hr-demo-mode', 'on');
    const fresh = await importFreshMode();
    expect(fresh.demoMode.value).toBe(true);
  });
  it('非 on 值（off/脏值）一律后台态，不静默回退演示', async () => {
    localStorage.setItem('hr-demo-mode', 'off');
    expect((await importFreshMode()).demoMode.value).toBe(false);
    localStorage.setItem('hr-demo-mode', '1');
    expect((await importFreshMode()).demoMode.value).toBe(false);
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
