import NProgress from 'nprogress';

type NProgressConfigureOptions = Parameters<typeof NProgress.configure>[0] & {
  /** 当前 @types/nprogress 未声明但运行时会传入的增量速率选项 */
  trickleRate?: number;
};

/**
 * Setup plugin NProgress
 *
 * 2026-08-08 性能优化：
 * - speed 从 500ms 降到 200ms（路由切换反馈更快）
 * - trickleSpeed 100ms（自动增量进度条，更平滑）
 * - 移除 spinner（圆形转圈，避免和 loading 双重加载感）
 * - trickleRate 0.1（更慢的增量，避免一闪而逝）
 */
export function setupNProgress() {
  // trickleRate 是运行时传入但当前 @types/nprogress 的 NProgressOptions 未声明的选项，
  // 用交叉类型保留该键与原运行时对象，不删除配置。
  const options: NProgressConfigureOptions = {
    easing: 'ease',
    speed: 200,
    trickle: true,
    trickleSpeed: 100,
    trickleRate: 0.05,
    showSpinner: false,
    minimum: 0.15
  };
  NProgress.configure(options);

  // mount on window
  window.NProgress = NProgress;
}
