/**
 * 20260917-chenweihua
 * 左侧素材/模板面板 → 画布 的投放链路（pragmatic-drag-and-drop）。
 *
 * 依赖：@atlaskit/pragmatic-drag-and-drop（子路径导入，见约束 1）、core/coords.ts、materials/
 * 被依赖：components/PanelLeft.vue、panels/TemplatePanel.vue、engine/dom/CanvasDom.vue
 * 约束：
 *   1. 只能从子路径导入：包的根入口不导出任何内容（源码注释原文
 *      "Not exporting anything from the root entry point"）。`element/adapter`、`/combine`
 *      这类别名虽仍可用，但官方已标 @deprecated，不要图省事。
 *   2. 本文件只管「面板 → 画布」这一种拖拽。画布内组件的移动/缩放/旋转归 es-drager，
 *      两者绝不绑到同一个 DOM 上 —— DOM 隔离是本项目的硬性纪律。
 *   3. 所有绑定函数返回的 cleanup 必须被调用，否则监听器泄漏，
 *      反复进出编辑器会让内存与监听器数单调增长。
 *   20260923-chenweihua: 模板与素材共用一套拖源绑定。
 */

import { onBeforeUnmount, watch } from 'vue';
import type { Ref } from 'vue';
import { draggable, dropTargetForElements } from '@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter';
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/utils/set-custom-native-drag-preview';
import { clientToWorld } from '../core/coords';
import type { MaterialItem } from '../types/material';
import type { Point } from '../types/geometry';
import type { ViewState } from '../types/schema';
import type { TemplateSource } from '../templates/resolve';

/** source data 的判别字段。用它而不是 instanceof，因为数据要跨窗口序列化 */
const MATERIAL_KIND = 'canvas-material';
/** 模板面板投放（组件预设 / 页面 / 白板）。20260923-chenweihua */
const TEMPLATE_KIND = 'canvas-template';

/**
 * 拖拽预览相对光标的偏移（屏幕像素）。
 * 与落点计算共用同一个常量，否则「预览里光标在左上角」而实际落点在别处。
 */
const PREVIEW_OFFSET = { x: 8, y: 8 };

/** 模板拖源：声明式预览尺寸，禁止 build 探针。20260923-chenweihua */
export interface TemplateDragItem {
  source: TemplateSource;
  id: string;
  label: string;
  previewSize?: { width: number; height: number };
}

/** 面板拖源统一口径（素材 | 模板）。20260923-chenweihua */
export type PanelDragSource =
  { kind: 'material'; material: MaterialItem } | { kind: 'template'; item: TemplateDragItem };

export interface CanvasDropOptions {
  /** 画布视口元素（用于取容器矩形） */
  canvas: Ref<HTMLElement | null>;
  /** 实时读取当前视图状态。传函数而不是值：缩放会变，闭包捕获旧值会导致落点偏移 */
  getView: () => ViewState;
  /** 素材投放到世界坐标的回调 */
  onDrop: (materialKey: string, world: Point) => void;
  /** 模板投放到世界坐标（左上角）。20260923-chenweihua */
  onTemplateDrop?: (payload: { source: TemplateSource; id: string }, world: Point) => void;
  /**
   * 是否允许投放（预览只读 / 本页只读时为 false）。20260923-chenweihua
   *
   * 20261216-chenweihua：这个开关现在会被「响应式地」反复求值，见下方 watch。
   * 编辑器接入只读态后，readonly 会在运行中翻转（本页锁定↔解锁、协同占用↔抢占编辑权）。
   * 以前只在挂载时判一次：从锁定页进编辑器 → 解除锁定后投放目标仍然是缺席的，
   * 表现就是「点模板能插入、拖模板死活进不去画布」，而且刷新前无解。
   */
  enabled?: () => boolean;
}

export interface PanelDragOptions {
  /**
   * 运行期判定「这一刻能不能起拖」。
   *
   * 20261216-chenweihua：只读页不该让用户拖。投放目标在只读时不注册（见 CanvasDropOptions.enabled），
   * 若拖源还照常放行，用户会把组件拖到半空、松手、什么都没发生 —— 与点击插入会收到的
   * 「页面已锁定」提示互相打脸。返回 false 时 pragmatic 直接 preventDefault 掉 dragstart，
   * 起不了拖，视觉上就是图标不给抓手反馈。
   */
  canDrag?: () => boolean;
}

/**
 * 素材 + 模板共用拖源绑定。
 * 20260923-chenweihua
 */
export function usePanelDrag(options: PanelDragOptions = {}) {
  const cleanups = new Map<HTMLElement, () => void>();

  function unbind(el: HTMLElement) {
    cleanups.get(el)?.();
    cleanups.delete(el);
  }

  function bind(el: HTMLElement, source: PanelDragSource) {
    unbind(el);
    cleanups.set(
      el,
      draggable({
        element: el,
        // 不传 canDrag 时保持 undefined，让 pragmatic 走默认放行分支
        canDrag: options.canDrag ? () => options.canDrag!() : undefined,
        getInitialData: () =>
          source.kind === 'material'
            ? { kind: MATERIAL_KIND, materialKey: source.material.key }
            : {
                kind: TEMPLATE_KIND,
                templateSource: source.item.source,
                templateId: source.item.id
              },
        onGenerateDragPreview({ nativeSetDragImage }) {
          setCustomNativeDragPreview({
            nativeSetDragImage,
            getOffset: () => PREVIEW_OFFSET,
            render: ({ container }) => {
              container.appendChild(buildPreview(source));
            }
          });
        }
      })
    );
  }

  onBeforeUnmount(() => {
    cleanups.forEach(cleanup => cleanup());
    cleanups.clear();
  });

  return { bind, unbind };
}

/** @deprecated 用 usePanelDrag；保留薄封装以免旧调用方断裂。20260923-chenweihua */
export function useMaterialDrag(options?: PanelDragOptions) {
  const { bind: bindSource, unbind } = usePanelDrag(options);
  return {
    bind(el: HTMLElement, material: MaterialItem) {
      bindSource(el, { kind: 'material', material });
    },
    unbind
  };
}

/** @deprecated 用 usePanelDrag；保留薄封装。20260923-chenweihua */
export function useTemplateDrag(options?: PanelDragOptions) {
  const { bind: bindSource, unbind } = usePanelDrag(options);
  return {
    bind(el: HTMLElement, item: TemplateDragItem) {
      bindSource(el, { kind: 'template', item });
    },
    unbind
  };
}

function buildPreview(source: PanelDragSource): HTMLElement {
  if (source.kind === 'material') {
    const m = source.material;
    return buildChipPreview(m.label, m.icon, m.defaultSize.width, m.defaultSize.height);
  }
  const item = source.item;
  const w = item.previewSize?.width ?? 160;
  const h = item.previewSize?.height ?? 48;
  return buildChipPreview(item.label, '', w, h);
}

function buildChipPreview(label: string, iconClass: string, worldW: number, worldH: number): HTMLElement {
  const el = document.createElement('div');
  const w = Math.max(Math.min(worldW / 2, 220), 24);
  const h = Math.max(Math.min(worldH / 2, 120), 20);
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
  el.style.overflow = 'hidden';
  el.style.whiteSpace = 'nowrap';

  if (iconClass) {
    const icon = document.createElement('span');
    icon.className = iconClass;
    el.appendChild(icon);
  }
  const text = document.createElement('span');
  text.textContent = label;
  el.appendChild(text);
  return el;
}

/**
 * 把画布变成投放目标。
 *
 * 元素可能晚于 composable 挂载（v-if、懒加载），所以用 watch + flush:'post' 等 DOM 就绪；
 * 每次重绑前先执行上一次的 cleanup，避免同一个元素被绑两次。
 *
 * 不挂 pragmatic autoScroll：视口是 transform 平移 + overflow:hidden，
 * 不是原生可滚动容器，挂上去只会打 console 警告且永无效。
 * 边缘自动平移若需要，应走 viewport.panBy，另开能力。
 */
export function useCanvasDropTarget(options: CanvasDropOptions) {
  let cleanup: (() => void) | null = null;

  function setup() {
    cleanup?.();
    cleanup = null;
    if (options.enabled && !options.enabled()) return;
    const canvasEl = options.canvas.value;
    if (!canvasEl) return;

    cleanup = dropTargetForElements({
      element: canvasEl,
      canDrop: ({ source }) => source.data.kind === MATERIAL_KIND || source.data.kind === TEMPLATE_KIND,
      onDrop({ source, location }) {
        const input = location.current.input;
        const rect = canvasEl.getBoundingClientRect();
        // 减掉预览偏移：光标在预览内部的 (8,8) 处，落点应当对齐预览左上角
        const world = clientToWorld(
          { x: input.clientX - PREVIEW_OFFSET.x, y: input.clientY - PREVIEW_OFFSET.y },
          rect,
          options.getView()
        );
        if (source.data.kind === TEMPLATE_KIND) {
          const templateSource = source.data.templateSource;
          const templateId = source.data.templateId;
          if (
            (templateSource === 'ui' || templateSource === 'page' || templateSource === 'board') &&
            typeof templateId === 'string'
          ) {
            options.onTemplateDrop?.({ source: templateSource, id: templateId }, world);
          }
          return;
        }
        const key = source.data.materialKey;
        if (typeof key !== 'string') return;
        options.onDrop(key, world);
      }
    });
  }

  /**
   * 依赖同时盯住「容器元素」和「enabled 结论」，任一变化就重绑。
   *
   * 这里不能再写成 watch(options.canvas, ...)：canvas 是个只在挂载时变一次的 ref，
   * enabled 翻转（锁定→解锁）根本不会触发回调，投放目标会永久缺席 ——
   * 症状是「点模板能插入、拖模板进不去」，因为点击链路不读投放目标，拖拽链路全靠它。
   * getter 里读 ref + 调 enabled()，两条响应式依赖都被登记，值一变就重新 setup。
   */
  watch(() => [options.canvas.value, options.enabled ? options.enabled() : true] as const, setup, {
    immediate: true,
    flush: 'post'
  });

  onBeforeUnmount(() => {
    cleanup?.();
    cleanup = null;
  });
}
