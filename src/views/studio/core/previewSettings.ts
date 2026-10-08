/**
 * 页级预览设置：归一化、默认解析、布局 CSS。
 *
 * 性能：纯函数；预览首屏 L9 只算一次 style 对象。
 * 20260923-chenweihua
 * 依赖：types/schema
 * 被依赖：documentMapper、PreviewSettingsPanel、preview/index
 */

import type {
  PagePreviewSettings,
  PreviewContentMode,
  PreviewLayoutMode,
  PreviewLength,
  PreviewLengthUnit
} from '../types/schema';

export const DEFAULT_PAGE_PREVIEW: Readonly<PagePreviewSettings> = Object.freeze({
  contentMode: 'page',
  layout: 'fullscreen'
});

const CONTENT_MODES = new Set<PreviewContentMode>(['page', 'canvas']);
const LAYOUT_MODES = new Set<PreviewLayoutMode>(['fullscreen', 'centered', 'fixedSize', 'fixedWidth', 'fixedHeight']);
const UNITS = new Set<PreviewLengthUnit>(['px', '%']);

function asUnit(raw: unknown): PreviewLengthUnit {
  return typeof raw === 'string' && UNITS.has(raw as PreviewLengthUnit) ? (raw as PreviewLengthUnit) : 'px';
}

/** 旧 fixedWidth/fixedHeight → fixedSize（UI 只保留「指定高宽」）。20260923-chenweihua */
export function canonicalizeLayout(layout: PreviewLayoutMode): PreviewLayoutMode {
  if (layout === 'fixedWidth' || layout === 'fixedHeight') return 'fixedSize';
  return layout;
}

/** 是否为指定高宽（含旧枚举）。20260923-chenweihua */
export function isFixedSizeLayout(layout: PreviewLayoutMode): boolean {
  return layout === 'fixedSize' || layout === 'fixedWidth' || layout === 'fixedHeight';
}

/** 尺寸归一：非法回落默认。20260923-chenweihua */
export function normalizePreviewLength(raw: unknown, fallback: PreviewLength): PreviewLength {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  const obj = raw as { value?: unknown; unit?: unknown };
  const value = typeof obj.value === 'number' && Number.isFinite(obj.value) ? obj.value : fallback.value;
  return {
    value: Math.max(0, value),
    unit: asUnit(obj.unit) || fallback.unit
  };
}

/**
 * 落库/脏数据 → 合法 PagePreviewSettings；无法识别则 null（不挂字段）。
 * 旧 fixedWidth/fixedHeight 归一为 fixedSize。20260923-chenweihua
 */
export function normalizePagePreview(raw: unknown): PagePreviewSettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const contentMode = CONTENT_MODES.has(obj.contentMode as PreviewContentMode)
    ? (obj.contentMode as PreviewContentMode)
    : DEFAULT_PAGE_PREVIEW.contentMode;
  let layout = LAYOUT_MODES.has(obj.layout as PreviewLayoutMode)
    ? (obj.layout as PreviewLayoutMode)
    : DEFAULT_PAGE_PREVIEW.layout;
  layout = canonicalizeLayout(layout);
  const next: PagePreviewSettings = { contentMode, layout };
  if (obj.width != null) {
    next.width = normalizePreviewLength(obj.width, { value: 100, unit: '%' });
  }
  if (obj.height != null) {
    next.height = normalizePreviewLength(obj.height, { value: 100, unit: '%' });
  }
  if (isFixedSizeLayout(layout)) {
    if (!next.width) next.width = { value: 100, unit: '%' };
    if (!next.height) next.height = { value: 100, unit: '%' };
  }
  return next;
}

/** 读页：无字段用默认。20260923-chenweihua */
export function resolvePagePreview(raw: PagePreviewSettings | null | undefined): PagePreviewSettings {
  return normalizePagePreview(raw) ?? { ...DEFAULT_PAGE_PREVIEW };
}

function lengthCss(len: PreviewLength | undefined, fallback: string): string {
  if (!len) return fallback;
  return `${len.value}${len.unit}`;
}

export interface PreviewFrameStyle {
  width: string;
  height: string;
  maxWidth: string;
  maxHeight: string;
  aspectRatio?: string;
}

/**
 * 画布逻辑尺寸（预览画布的 100% 基准）。
 * 与 core/zoomFit 的 canvasSizeOf 同口径：组件级画布优先，再退文档尺寸。
 * 20261008-chenweihua
 */
export interface PreviewCanvasSize {
  width: number;
  height: number;
}

/**
 * 预览画框 CSS（不含定位；居中靠 stage flex）。
 * canvasAspect = 画布宽/高，缺一边时用 aspect-ratio 推另一边。
 * 20260923-chenweihua
 *
 * 20261008-chenweihua：预览按画布 100% 显示 —— 画框必须容得下画布。
 *   画布的 100% 尺寸由**画布属性**决定（可能是 1280×720、1440×900 或别的），
 *   预览不去猜、也不按窗口去 fit，只保证「画框 ≥ 画布」，缩放交给视口固定 zoom=1。
 *
 *   起因：面板提示曾写「预览固定按画布 100% 显示」，用户把「指定高宽」填成 100px，
 *   于是整张画布被塞进 100×100 的框、等比缩成缩略图，看起来像"预览坏了"。
 *   现在：
 *     fullscreen —— 画框就是画布尺寸（100%），居中可能被窗口裁边，尺寸不失真；
 *     fixedSize  —— 填的 px 值只是下限，比画布小就按画布尺寸（同样得到 100%）；
 *     两者都**不再加 max-width/max-height:100%**，否则小窗口下画框被压缩、
 *     画布又会被迫缩小，100% 就守不住了。
 */
export function previewFrameStyle(
  settings: PagePreviewSettings,
  canvasAspect: number,
  canvasSize?: PreviewCanvasSize
): PreviewFrameStyle {
  const aspect = canvasAspect > 0 && Number.isFinite(canvasAspect) ? canvasAspect : 16 / 9;
  const ratio = String(aspect);
  const layout = canonicalizeLayout(settings.layout);

  // 画布尺寸未知（文档未就绪）时退回旧行为：按窗口铺，不做尺寸钳制
  const canvasW = canvasSize && canvasSize.width > 0 ? Math.round(canvasSize.width) : 0;
  const canvasH = canvasSize && canvasSize.height > 0 ? Math.round(canvasSize.height) : 0;
  const known = canvasW > 0 && canvasH > 0;

  /** 用户填的 px 值作为下限，钳到不小于画布；百分比原样透出（相对画框算，本就是缩略图用法） */
  const floor = (len: PreviewLength | undefined, fallback: string, canvasSide: number): string => {
    if (!canvasSide) return lengthCss(len, fallback);
    if (!len || len.unit === '%') return lengthCss(len, fallback);
    return `${Math.max(0, Math.round(Math.max(len.value, canvasSide)))}px`;
  };

  if (layout === 'fullscreen') {
    // 画框 = 画布尺寸。maxWidth/maxHeight 必须放开，否则小窗口会把画框压小
    return known
      ? { width: `${canvasW}px`, height: `${canvasH}px`, maxWidth: 'none', maxHeight: 'none' }
      : { width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%' };
  }

  if (layout === 'centered') {
    return {
      width: '100%',
      height: 'auto',
      maxWidth: '100%',
      maxHeight: '100%',
      aspectRatio: ratio
    };
  }

  // fixedSize：宽高都有则双指定；缺一边用比例补
  const maxW = known ? 'none' : '100%';
  const maxH = known ? 'none' : '100%';
  const hasW = Boolean(settings.width);
  const hasH = Boolean(settings.height);
  if (hasW && hasH) {
    return {
      width: floor(settings.width, '100%', canvasW),
      height: floor(settings.height, '100%', canvasH),
      maxWidth: maxW,
      maxHeight: maxH
    };
  }
  if (hasW) {
    return {
      width: floor(settings.width, '100%', canvasW),
      height: 'auto',
      maxWidth: maxW,
      maxHeight: maxH,
      aspectRatio: ratio
    };
  }
  return {
    width: 'auto',
    height: floor(settings.height, '100%', canvasH),
    maxWidth: maxW,
    maxHeight: maxH,
    aspectRatio: ratio
  };
}
