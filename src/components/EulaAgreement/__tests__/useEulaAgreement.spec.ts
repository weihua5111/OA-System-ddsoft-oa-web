/**
 * 20261013-chenweihua: EULA 同意状态单测。
 *
 * 覆盖 resolveInitialAgreed 的三态优先级（本文件的核心价值全在这里）：
 * 1. localStorage 有记录 → 以用户选择为准，**配置项不得覆盖**
 * 2. 无记录 + 配置 Y → 默认勾选
 * 3. 无记录 + 配置 N/未配置 → 不勾选
 *
 * 判据说明：第1 条尤其关键。若用真值判断（`localStg.get(EULA_KEY) || 默认值`），
 * 用户主动取消（存了 false）会被当成「没记录」，又被默认值顶回勾选态 ——
 * 相当于「取消」这个动作根本没生效。所以实现里必须 `typeof === 'boolean'`。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const EULA_KEY = 'eulaAgreed';

/** localStorage 的可编程替身：既能模拟「键不存在」，也能模拟已存值 */
const store = new Map<string, string>();

vi.mock('@/utils/storage', () => ({
  localStg: {
    get: (key: string) => {
      const raw = store.get(key);
      if (raw === undefined) return null;
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    },
    set: (key: string, value: unknown) => {
      store.set(key, JSON.stringify(value));
    },
    remove: (key: string) => {
      store.delete(key);
    }
  }
}));

/**
 * 每个用例都要重新加载模块：`agreed` 是模块级单例，
 * 初始值在 import 时就固化了，不重载测不到不同的初始状态。
 */
async function loadWithConfig(configValue: string | undefined, storedValue?: boolean) {
  store.clear();
  if (storedValue !== undefined) {
    store.set(EULA_KEY, JSON.stringify(storedValue));
  }
  vi.resetModules();
  vi.doMock('import.meta.env', () => ({
    VITE_EULA_DEFAULT_AGREED: configValue
  }));
  // import.meta.env 不能整体 doMock，实际是通过 stubGlobal 之外的 env 注入；
  // 这里直接改写 import.meta.env 的属性（vitest 环境下可写）。
  if (configValue === undefined) {
    delete (import.meta.env as Record<string, unknown>).VITE_EULA_DEFAULT_AGREED;
  } else {
    (import.meta.env as Record<string, unknown>).VITE_EULA_DEFAULT_AGREED = configValue;
  }
  const mod = await import('@/components/EulaAgreement/useEulaAgreement');
  return mod.useEulaAgreement();
}

describe('useEulaAgreement 初始态三态判定', () => {
  beforeEach(() => {
    store.clear();
  });

  it('无记录 + 配置 Y → 默认勾选', async () => {
    const { agreed } = await loadWithConfig('Y');
    expect(agreed.value).toBe(true);
  });

  it('无记录 + 配置 N → 不勾选', async () => {
    const { agreed } = await loadWithConfig('N');
    expect(agreed.value).toBe(false);
  });

  it('无记录 + 未配置 → 不勾选（合规默认值，不能因便利性倒向默认勾选）', async () => {
    const { agreed } = await loadWithConfig(undefined);
    expect(agreed.value).toBe(false);
  });

  it('已记录 true + 配置 N → 仍为勾选（配置不得翻掉用户已表达的同意）', async () => {
    const { agreed } = await loadWithConfig('N', true);
    expect(agreed.value).toBe(true);
  });

  it('已记录 false + 配置 Y → 仍为不勾选（用户取消过，默认值不许顶回勾选态）', async () => {
    const { agreed } = await loadWithConfig('Y', false);
    expect(agreed.value).toBe(false);
  });

  it('setAgreed 写入 localStorage，且取消能持久化', async () => {
    const { agreed, setAgreed } = await loadWithConfig('Y');
    expect(agreed.value).toBe(true);
    setAgreed(false);
    expect(agreed.value).toBe(false);
    expect(store.get(EULA_KEY)).toBe('false');
    // 重新加载后应读到 false，而不是被配置项 Y 顶回 true
    const reloaded = await loadWithConfig('Y', false);
    expect(reloaded.agreed.value).toBe(false);
  });
});
