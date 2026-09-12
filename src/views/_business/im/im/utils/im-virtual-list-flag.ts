/**
 * IM 虚拟列表开关（C2 试点）
 * localStorage.setItem('imVirtualList', '1') 开启；默认关闭，仍走 MessageArea DOM 窗口。
 */
export function isImVirtualListEnabled(): boolean {
  try {
    return localStorage.getItem('imVirtualList') === '1';
  } catch {
    return false;
  }
}
