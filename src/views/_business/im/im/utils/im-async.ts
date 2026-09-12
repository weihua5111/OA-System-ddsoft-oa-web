/**
 * 简单节流日志 / 提醒（纯函数工厂，不依赖 Vue）
 */
export function createThrottledNotifier(intervalMs: number) {
  let last = 0;
  return (now: number, emit: () => void): boolean => {
    if (now - last < intervalMs) return false;
    last = now;
    emit();
    return true;
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
