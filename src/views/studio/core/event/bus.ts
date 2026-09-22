/**
 * 自定义事件总线（文档 34 §3.3 / E3-T9）。
 *
 * 意图：raiseEvent → 同步派发已注册监听；先注册先执行；卸载不留悬挂。
 * 20260923-chenweihua
 */

export type BusHandler = (params: Record<string, string | number | boolean> | undefined) => void;

export interface EventBus {
  on(eventName: string, handler: BusHandler): () => void;
  off(eventName: string, handler: BusHandler): void;
  raise(eventName: string, params?: Record<string, string | number | boolean>): void;
  clear(): void;
}

/**
 * 创建空总线。handlers 按注册顺序存数组，raise 同步 for 循环。
 */
export function createEventBus(): EventBus {
  const map = new Map<string, BusHandler[]>();

  function on(eventName: string, handler: BusHandler): () => void {
    const key = eventName.trim();
    if (!key) return () => undefined;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(handler);
    return () => off(key, handler);
  }

  function off(eventName: string, handler: BusHandler): void {
    const list = map.get(eventName);
    if (!list?.length) return;
    const i = list.indexOf(handler);
    if (i >= 0) list.splice(i, 1);
    if (!list.length) map.delete(eventName);
  }

  function raise(eventName: string, params?: Record<string, string | number | boolean>): void {
    const key = eventName.trim();
    if (!key) return;
    const list = map.get(key);
    if (!list?.length) return;
    // 拷贝再调：回调里 on/off 不打乱本轮
    const snapshot = list.slice();
    for (const h of snapshot) h(params);
  }

  function clear(): void {
    map.clear();
  }

  return { on, off, raise, clear };
}
