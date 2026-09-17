import type { Fn } from '@vueuse/shared';
import { tryOnScopeDispose } from '@vueuse/shared';
import type { Canvas, CanvasEvents, ObjectEvents } from 'fabric';
import useCanvas, { requireDesignCanvas } from '@/views/design/views/Canvas/useCanvas';

type TEventCallback<T = any> = (options: T) => any;
type IEvent = CanvasEvents & ObjectEvents;

export function useCanvasEvent<K extends keyof IEvent, E extends IEvent[K]>(
  eventName: K,
  handler: TEventCallback<E>,
  fabricCanvas?: Canvas | null
): Fn;

export function useCanvasEvent<K extends keyof IEvent, E extends IEvent[K]>(
  handlers: Record<K, TEventCallback<E>>,
  fabricCanvas?: Canvas | null
): Fn;

/**
 * 2026-09-17 chenweihua：画布必须存在才能绑事件。
 * 优先用入参实例（FabricTool 构造时传入）；否则 requireDesignCanvas 强制取得。
 */
export function useCanvasEvent(eventName: any, handler?: any, fabricCanvas?: Canvas | null) {
  let canvas: Canvas | null | undefined = fabricCanvas ?? null;
  const ev = eventName;
  let hn = handler;

  // useCanvasEvent(handlersMap, canvasInstance)
  if (
    ev &&
    typeof ev === 'object' &&
    hn &&
    typeof (hn as Canvas).on === 'function' &&
    typeof (hn as Canvas).getObjects === 'function'
  ) {
    canvas = hn as Canvas;
    hn = undefined;
  }

  if (!canvas) {
    const [fromStore] = useCanvas();
    canvas = fromStore;
  }
  if (!canvas || typeof (canvas as any).on !== 'function') {
    canvas = requireDesignCanvas();
  }

  canvas.on(ev, hn);

  const stop = () => {
    canvas!.off(ev, hn);
  };

  tryOnScopeDispose(stop);

  return stop;
}
