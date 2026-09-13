import type { App, Plugin } from 'vue';
import { ensureElementPlusCoreReady } from '@/plugins/deferredBootstrap';

/**
 * 设计器模块懒加载注册器
 * 将重磅设计器模块（指令/组件/图标/store/IM）从入口同步加载改为按需注册
 */

let _app: App | null = null;
let _designRegistered = false;
let _imRegistered = false;
let _designLoading: Promise<void> | null = null;

async function registerDesign(app: App) {
  if (_designRegistered) return;

  // 20260913-chenweihua-设计器首屏不依赖 FormCreate/Avue，只等 EP 核心，显著缩短挡骨架时间
  await ensureElementPlusCoreReady();

  const [{ default: DesignDirective }, { default: DesignComponent }, { setupDesignIcons }, { setupDesignStore }] =
    await Promise.all([
      import('@/views/design/plugins/directive'),
      import('@/views/design/plugins/component'),
      import('@/plugins/designIcons'),
      import('@/store')
    ]);

  _designRegistered = true;

  const designPlugin = DesignComponent as Plugin;
  if (designPlugin?.install) {
    app.use(designPlugin);
  }
  DesignDirective.install(app);
  setupDesignIcons(app);
  await setupDesignStore();
}

async function registerIm() {
  if (_imRegistered) return;
  _imRegistered = true;

  const { setupImStore } = await import('@/store');
  await setupImStore();
}

export function setAppInstance(app: App) {
  _app = app;
}

export function resetDesignState() {
  _designRegistered = false;
  _imRegistered = false;
  _designLoading = null;
}

/**
 * 确保设计器已注册。可并发调用，共享同一 Promise。
 */
export async function ensureDesignLoaded(): Promise<void> {
  if (!_app) {
    return;
  }
  if (_designRegistered) {
    return;
  }
  if (!_designLoading) {
    _designLoading = registerDesign(_app).finally(() => {
      _designLoading = null;
    });
  }
  await _designLoading;
}

export async function ensureImLoaded(): Promise<void> {
  await registerIm();
}

export function preloadDesignModules() {
  if (_designRegistered || !_app) return;

  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => void })
    .requestIdleCallback;

  const run = () => {
    void ensureDesignLoaded()
      .then(() => {
        window.__DESIGNER_PRELOADED__ = true;
      })
      .catch(() => {});
  };

  if (idle) {
    idle(run, { timeout: 2000 });
  } else {
    setTimeout(run, 500);
  }
}
