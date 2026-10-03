import NProgress from 'nprogress';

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
  NProgress.configure({
    easing: 'ease',
    speed: 200,
    trickle: true,
    trickleSpeed: 100,
    trickleRate: 0.05,
    showSpinner: false,
    minimum: 0.15
  });

  // mount on window
  window.NProgress = NProgress;
}
