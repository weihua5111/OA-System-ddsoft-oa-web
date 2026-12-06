/**
 * IM 消息区虚拟列表开关（20261206-chenweihua）
 * <p>
 * 默认开启：消息区改由 VirtualMessageList 承载（只渲染视口附近的气泡），
 * 长会话滚动时不再为整屏消息维护 DOM。
 * <p>
 * 线上回退：人工在控制台执行 localStorage.setItem('imVirtualList', '0') 后刷新，
 * 即回到原来的 DOM 窗口路径（displayMessages 截断 + content-visibility），
 * 不需要改代码重新发版；显式传 '1' 仍视为开启，兼容旧的灰度口径。
 * <p>
 * 虚拟列表依赖 ResizeObserver 实测行高，环境不支持时直接回退 DOM 窗口，避免高度测量恒为预估值。
 */
export function isImVirtualListEnabled(): boolean {
  try {
    if (localStorage.getItem('imVirtualList') === '0') return false;
    return typeof ResizeObserver !== 'undefined';
  } catch {
    // localStorage 不可用（隐私模式/沙箱）时按不支持处理，走 DOM 窗口
    return false;
  }
}
