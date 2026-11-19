// src/views/hr/demo/__tests__/mode.spec.ts
// 20261119-chenweihua：用户裁决——演示开关默认开（无键=演示种子），仅显式 'off' 才切后台真实数据。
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
  it('无键默认演示态（演示默认开）', async () => {
    expect(localStorage.getItem('hr-demo-mode')).toBeNull();
    const fresh = await importFreshMode();
    expect(fresh.demoMode.value).toBe(true);
  });
  it('显式 off 才关闭演示切后台', async () => {
    localStorage.setItem('hr-demo-mode', 'off');
    const fresh = await importFreshMode();
    expect(fresh.demoMode.value).toBe(false);
  });
  it('非 off 值（on/脏值）一律演示态', async () => {
    localStorage.setItem('hr-demo-mode', 'on');
    expect((await importFreshMode()).demoMode.value).toBe(true);
    localStorage.setItem('hr-demo-mode', '1');
    expect((await importFreshMode()).demoMode.value).toBe(true);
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
