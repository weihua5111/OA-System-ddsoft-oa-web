/**
 * 20260917-chenweihua
 * 左侧素材面板 → 画布 的投放链路（pragmatic-drag-and-drop）。
 *
 * 依赖：@atlaskit/pragmatic-drag-and-drop（子路径导入，见约束 1）、core/coords.ts、materials/
 * 被依赖：components/PanelLeft.vue、engine/dom/CanvasDom.vue
 * 约束：
 *   1. **只能从子路径导入**：包的根入口不导出任何内容（源码注释原文
 *      "Not exporting anything from the root entry point"）。`element/adapter`、`/combine`
 *      这类别名虽仍可用，但官方已标 @deprecated，不要图省事。
 *   2. 本文件只管「面板 → 画布」这一种拖拽。画布内组件的移动/缩放/旋转归 es-drager，
 *      **两者绝不绑到同一个 DOM 上** —— DOM 隔离是本项目的硬性纪律。
 *   3. 所有绑定函数返回的 cleanup 必须被调用，否则监听器泄漏，
 *      反复进出编辑器会让内存与监听器数单调增长。
 */

import { onBeforeUnmount, watch } from 'vue';
import type { Ref } from 'vue';
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element';
import { draggable, dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter';
import { combine } from '@atlaskit/pragmatic-drag-and-drop/utils/combine';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/utils/set-custom-native-drag-preview';
import { clientToWorld } from '../core/coords';
import type { MaterialItem } from '../types/material';
import type { Point } from '../types/geometry';
import type { ViewState } from '../types/schema';

/** source data 的判别字段。用它而不是 instanceof，因为数据要跨窗口序列化 */
const MATERIAL_KIND = 'canvas-material';

/**
 * 拖拽预览相对光标的偏移（屏幕像素）。
 * 与落点计算共用同一个常量，否则「预览里光标在左上角」而实际落点在别处。
 */
const PREVIEW_OFFSET = { x: 8, y: 8 };

export interface CanvasDropOptions {
  /** 画布视口元素（用于取容器矩形） */
  canvas: Ref<HTMLElement | null>;
  /** 可滚动容器，拖到边缘时自动滚动。通常与画布是同一个元素 */
  scroll: Ref<HTMLElement | null>;
  /** 实时读取当前视图状态。传函数而不是值：缩放会变，闭包捕获旧值会导致落点偏移 */
  getView: () => ViewState;
  /** 投放到世界坐标的回调 */
  onDrop: (materialKey: string, world: Point) => void;
}

/**
 * 把素材卡片变成可拖拽源。
 *
 * 返回的 bind 用于模板里的函数 ref（`:ref="el => bind(el, item)"`）：
 * 元素挂载时传入 DOM，卸载时传入 null。Vue 不保证传入顺序，
 * 因此内部按素材 key 记录 cleanup，重复绑定会先解绑旧的。
 */
export function useMaterialDrag() {
  const cleanups = new Map<HTMLElement, () => void>();

  function unbind(el: HTMLElement) {
    cleanups.get(el)?.();
    cleanups.delete(el);
  }

  /**
   * 绑定一个素材卡片。
   * 按元素而非 key 记录：配合 Vue 指令的 mounted/updated/unmounted 生命周期，
   * 元素与绑定一一对应，不会因为列表重排而绑错对象。
   */
  function bind(el: HTMLElement, material: MaterialItem) {
    unbind(el);

    cleanups.set(
      el,
      draggable({
        element: el,
        // 只放最小必要字段：getInitialData 调用频繁，且要能跨窗口序列化
        getInitialData: () => ({ kind: MATERIAL_KIND, materialKey: material.key }),
        onGenerateDragPreview({ nativeSetDragImage }) {
          setCustomNativeDragPreview({
            nativeSetDragImage,
            getOffset: () => PREVIEW_OFFSET,
            render: ({ container }) => {
              const preview = buildPreview(material);
              container.appendChild(preview);
            }
          });
        }
      })
    );
  }

  // 组件卸载时统一解绑：漏掉这一步是本项目反复进出内存增长的头号原因
  onBeforeUnmount(() => {
    cleanups.forEach(cleanup => cleanup());
    cleanups.clear();
  });

  return { bind, unbind };
}

/**
 * 构造拖拽预览。
 * 用真实尺寸的一半做缩略：预览跟着光标走，全尺寸会挡住落点区域。
 */
function buildPreview(material: MaterialItem): HTMLElement {
  const el = document.createElement('div');
  const w = Math.max(material.defaultSize.width / 2, 24);
  const h = Math.max(material.defaultSize.height / 2, 20);
  el.style.width = `${w}px`;
  el.style.height = `${h}px`;
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.gap = '4px';
  el.style.padding = '0 6px';
  el.style.border = '1px solid #2563eb';
  el.style.borderRadius = '4px';
  el.style.background = 'rgba(37, 99, 235, 0.12)';
  el.style.color = '#1d4ed8';
  el.style.fontSize = '12px';
  el.style.pointerEvents = 'none';

  const icon = document.createElement('span');
  icon.className = material.icon;
  const text = document.createElement('span');
  text.textContent = material.label;
  el.append(icon, text);
  return el;
}

/**
 * 把画布变成投放目标。
 *
 * 元素可能晚于 composable 挂载（v-if、懒加载），所以用 watch + flush:'post' 等 DOM 就绪；
 * 每次重绑前先执行上一次的 cleanup，避免同一个元素被绑两次。
 */
export function useCanvasDropTarget(options: CanvasDropOptions) {
  let cleanup: (() => void) | null = null;

  function setup() {
    cleanup?.();
    cleanup = null;
    const canvasEl = options.canvas.value;
    if (!canvasEl) return;

    cleanup = combine(
      dropTargetForElements({
        element: canvasEl,
        canDrop: ({ source }) => source.data.kind === MATERIAL_KIND,
        onDrop({ source, location }) {
          const key = source.data.materialKey;
          if (typeof key !== 'string') return;
          const input = location.current.input;
          const rect = canvasEl.getBoundingClientRect();
          // 减掉预览偏移：光标在预览内部的 (8,8) 处，落点应当对齐预览左上角
          const world = clientToWorld(
            { x: input.clientX - PREVIEW_OFFSET.x, y: input.clientY - PREVIEW_OFFSET.y },
            rect,
            options.getView()
          );
          options.onDrop(key, world);
        }
      }),
      autoScrollForElements({ element: options.scroll.value ?? canvasEl })
    );
  }

  watch([options.canvas, options.scroll], setup, { immediate: true, flush: 'post' });

  onBeforeUnmount(() => {
    cleanup?.();
    cleanup = null;
  });
}
