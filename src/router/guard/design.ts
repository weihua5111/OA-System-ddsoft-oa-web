import type { App, Plugin } from 'vue';
import { ensureElementPlusReady } from '@/plugins/deferredBootstrap';

/**
 * 20260421-性能优化：设计器模块懒加载注册器
 * 将重磅设计器模块（指令/组件/图标/store/IM）从入口同步加载改为按需注册
 */

/** Vue App 实例（由 main.ts 设置） */
let _app: App | null = null;

/** 是否已注册 */
let _designRegistered = false;
let _imRegistered = false;

/** 注册设计器（指令/组件/图标/store） */
async function registerDesign(app: App) {
  if (_designRegistered) return;

  // 20260822-性能优化：设计器页面依赖 Element Plus 全局组件与 FormCreate（<form-create> 等），
  // 自 20260822 起它们在 main.ts mount 之后才后台安装（不再阻塞首屏）。
  // 这里在进入设计器路由前显式等待安装完成，保证渲染时组件一定已注册；
  // 若后台安装早已完成，该 await 立即通过，无额外开销。
  await ensureElementPlusReady();

  // 4 个模块并行加载，减少等待时间
  const [{ default: DesignDirective }, { default: DesignComponent }, { setupDesignIcons }, { setupDesignStore }] =
    await Promise.all([
      import('@/views/design/plugins/directive'),
      import('@/views/design/plugins/component'),
      import('@/plugins/designIcons'),
      import('@/store')
    ]);

  _designRegistered = true;

  // 注册设计器插件；其中 component/directive 内部已处理具体注册
  const designPlugin = DesignComponent as Plugin;
  if (designPlugin?.install) {
    app.use(designPlugin);
  }
  // 注册指令（DesignDirective.install 会检查是否已注册）
  DesignDirective.install(app);
  setupDesignIcons(app);
  await setupDesignStore();
}

/** 注册 IM 模块 */
async function registerIm() {
  if (_imRegistered) return;
  _imRegistered = true;

  const { setupImStore } = await import('@/store');
  await setupImStore();
}

/**
 * 设置 Vue App 实例（main.ts 中调用，在 app 创建后）
 */
export function setAppInstance(app: App) {
  _app = app;
}

/**
 * 重置注册状态（用于测试/重载）
 */
export function resetDesignState() {
  _designRegistered = false;
  _imRegistered = false;
}

/**
 * 注册设计器模块
 * 由路由守卫调用，首次进入设计器路由时触发
 */
export async function ensureDesignLoaded(): Promise<void> {
  if (!_app) {
    return;
  }
  // 20260913-性能优化：如果已经预加载，直接跳过
  if (_designRegistered) {
    console.log('[设计器守卫] 设计器模块已预加载，跳过注册');
    return;
  }
  await registerDesign(_app);
}

/**
 * 注册 IM 模块
 * 由路由守卫调用，首次进入 IM 路由时触发
 */
export async function ensureImLoaded(): Promise<void> {
  await registerIm();
}

/**
 * 预加载设计器模块（可选）
 * 在浏览器空闲时预加载，不阻塞主流程
 */
export function preloadDesignModules() {
  if (_designRegistered || !_app) return;

  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  const schedule = idle
    ? () =>
        idle(async () => {
          await registerDesign(_app!);
          // 20260913-性能优化：预加载完成后设置全局标记
          window.__DESIGNER_PRELOADED__ = true;
        })
    : () =>
        setTimeout(async () => {
          await registerDesign(_app!);
          window.__DESIGNER_PRELOADED__ = true;
        }, 2000);

  schedule();
}
