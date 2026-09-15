/**
 * 2026-09-15 chenweihua：装饰对象 JSON → DOM Primitive DTO（零 Fabric）
 * 覆盖：文字 / 图 / 矩形 / Path / 线(Polyline) / 条码与二维码(Image+name)
 */
import { WorkSpaceCommonType } from '@/views/design/configs/canvas';
import { computePrimitiveStyle, pathArrayToSvgD, polylinePointsToSvg } from './computePrimitiveStyle';

export type DomPrimitiveKind = 'text' | 'image' | 'rect' | 'path' | 'line' | 'circle' | 'unknown';

export type DomPrimitiveItem = {
  id: string;
  kind: DomPrimitiveKind;
  style: Record<string, string>;
  /** 文本 */
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string | number;
  fontStyle?: string;
  textAlign?: string;
  lineHeight?: number;
  color?: string;
  /** 图 / 码 */
  src?: string;
  /** 矩形 / 圆 */
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  borderRadius?: string;
  /** path / line */
  svgD?: string;
  svgPoints?: string;
  pathOffsetX?: number;
  pathOffsetY?: number;
  strokeDashArray?: string;
  zIndex?: number;
};

function safeClone<T>(value: T): T {
  if (value == null) return value;
  try {
    return JSON.parse(JSON.stringify(value)) as T;
  } catch {
    return value;
  }
}

function isBusinessContainer(type: unknown, name?: unknown): boolean {
  const t = String(type || '').toLowerCase();
  if (t === 'businesscontainer') return true;
  return String(name || '') === 'BusinessContainer';
}

function classify(raw: any): DomPrimitiveKind {
  const n = String(raw?.name || '').toLowerCase();
  const t = String(raw?.type || '');
  const tl = t.toLowerCase();

  if (n === 'barcode' || n === 'qrcode') return 'image';
  if (n === 'line' || t === 'Polyline' || tl === 'polyline' || t === 'Line' || tl === 'line') {
    return 'line';
  }
  if (
    t === 'Textbox' ||
    t === 'Text' ||
    t === 'IText' ||
    t === 'VerticalText' ||
    t === 'ArcText' ||
    tl === 'textbox' ||
    tl === 'text' ||
    tl === 'i-text' ||
    tl === 'itext'
  ) {
    return 'text';
  }
  if (t === 'Image' || tl === 'image' || n === 'image') return 'image';
  if (t === 'Rect' || tl === 'rect' || n === 'rect') return 'rect';
  if (t === 'Path' || tl === 'path' || n === 'path') return 'path';
  if (t === 'Circle' || tl === 'circle') return 'circle';
  if (t === 'Triangle' || tl === 'triangle' || t === 'Ellipse' || tl === 'ellipse') return 'path';
  return 'unknown';
}

function dashArrayToCss(arr: unknown): string | undefined {
  if (!Array.isArray(arr) || arr.length === 0) return undefined;
  return arr.join(',');
}

/**
 * 从页面 objects 构建装饰 Primitive 列表（已减工作区原点）
 */
export function buildPrimitivesFromTemplateObjects(
  objects: any[] | undefined,
  workSpaceLeft = 0,
  workSpaceTop = 0
): DomPrimitiveItem[] {
  if (!Array.isArray(objects) || objects.length === 0) return [];

  const items: DomPrimitiveItem[] = [];
  let index = 0;

  for (const raw of objects) {
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;
    if (isBusinessContainer(raw.type, raw.name)) continue;

    index++;
    const kind = classify(raw);
    if (kind === 'unknown') continue;

    const width = Math.abs(Number(raw.width) || 0);
    const height = Math.abs(Number(raw.height) || 0);
    const style = computePrimitiveStyle(raw, workSpaceLeft, workSpaceTop, 'auto');
    // 保持 objects 数组顺序作为叠层
    style.zIndex = String(index);

    const id = String(raw.id || `prim_${index}`);
    const fill = raw.fill && typeof raw.fill === 'string' ? raw.fill : undefined;
    const stroke = raw.stroke && typeof raw.stroke === 'string' ? raw.stroke : undefined;
    const strokeWidth = Number(raw.strokeWidth) || 0;

    const base: DomPrimitiveItem = {
      id,
      kind,
      style,
      fill,
      stroke,
      strokeWidth,
      strokeDashArray: dashArrayToCss(raw.strokeDashArray),
      zIndex: index
    };

    if (kind === 'text') {
      items.push({
        ...base,
        text: String(raw.text ?? ''),
        fontSize: Number(raw.fontSize) || 16,
        fontFamily: raw.fontFamily || 'sans-serif',
        fontWeight: raw.fontWeight || 'normal',
        fontStyle: raw.fontStyle || 'normal',
        textAlign: raw.textAlign || 'left',
        lineHeight: Number(raw.lineHeight) || 1.16,
        color: typeof raw.fill === 'string' ? raw.fill : '#333'
      });
      continue;
    }

    if (kind === 'image') {
      items.push({
        ...base,
        src: String(raw.src || raw.originSrc || '')
      });
      continue;
    }

    if (kind === 'rect') {
      const rx = Number(raw.rx) || 0;
      items.push({
        ...base,
        borderRadius: rx > 0 ? `${rx}px` : undefined
      });
      continue;
    }

    if (kind === 'circle') {
      items.push({
        ...base,
        borderRadius: '50%'
      });
      continue;
    }

    if (kind === 'path') {
      let d = pathArrayToSvgD(raw.path);
      if (!d && String(raw.type).toLowerCase() === 'triangle') {
        d = `M ${width / 2} 0 L 0 ${height} L ${width} ${height} Z`;
      }
      items.push({
        ...base,
        svgD: d,
        pathOffsetX: Number(raw.pathOffset?.x) || 0,
        pathOffsetY: Number(raw.pathOffset?.y) || 0
      });
      continue;
    }

    if (kind === 'line') {
      items.push({
        ...base,
        svgPoints: polylinePointsToSvg(raw.points, raw.pathOffset, width, height),
        // 线通常无填充
        fill: 'none'
      });
      continue;
    }
  }

  return items;
}

/** 筛出无法 DOM 化、需 Fabric 兜底的装饰对象（含 Group 等） */
export function filterUnsupportedDecorativeObjects(objects: any[] | undefined): any[] {
  if (!Array.isArray(objects) || objects.length === 0) return [];
  const out: any[] = [];
  for (const raw of objects) {
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;
    if (isBusinessContainer(raw.type, raw.name)) continue;
    if (classify(raw) === 'unknown') out.push(raw);
  }
  return out;
}

/** 是否还有「本 Primitive 层未覆盖」的装饰类型名 */
export function listUnsupportedDecorativeTypes(objects: any[] | undefined): string[] {
  return filterUnsupportedDecorativeObjects(objects).map(raw => String(raw.type || raw.name || 'unknown'));
}

/** 优先全程 DOM：没有任何未适配装饰即可 */
export function canUseFullDomPreview(objects: any[] | undefined): boolean {
  return filterUnsupportedDecorativeObjects(objects).length === 0;
}

export { safeClone };
