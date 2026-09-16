/**
 * 2026-09-15 chenweihua：装饰对象 JSON → DOM Primitive DTO（零 Fabric）
 * 覆盖：文字 / 图 / 矩形 / Path / 线(Polyline) / 条码与二维码(Image+name)
 * Group：递归展开子对象，矩阵合成后仍全程 DOM（子项均可 classify 时）
 */
import { WorkSpaceCommonType } from '@/views/design/configs/canvas';
import { isPersistedGridLine } from '@/views/design/utils/gridLineFilter';
import {
  type AffineMatrix,
  localAffineMatrix,
  multiplyAffine,
  pathArrayToSvgD,
  polylinePointsToSvg
} from './computePrimitiveStyle';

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

/** Fabric Group / ActiveSelection 序列化 */
function isGroupType(raw: any): boolean {
  const t = String(raw?.type || '').toLowerCase();
  return t === 'group' || t === 'activeselection';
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

/** 单位矩阵 */
const IDENTITY: AffineMatrix = [1, 0, 0, 1, 0, 0];

/**
 * 用合成仿射矩阵生成 CSS（已减工作区原点）
 * 2026-09-15 chenweihua：Group 子项相对坐标经矩阵乘到画布系
 */
function styleFromMatrix(
  raw: any,
  world: AffineMatrix,
  workSpaceLeft: number,
  workSpaceTop: number,
  pointerEvents: 'auto' | 'none' = 'auto'
): Record<string, string> {
  const width = Math.abs(Number(raw.width) || 0);
  const height = Math.abs(Number(raw.height) || 0);
  const [a, b, c, d, e, f] = world;
  const style: Record<string, string> = {
    position: 'absolute',
    left: '0px',
    top: '0px',
    width: `${width}px`,
    height: `${height}px`,
    transformOrigin: '0 0',
    transform: `matrix(${a}, ${b}, ${c}, ${d}, ${e - workSpaceLeft}, ${f - workSpaceTop})`,
    pointerEvents,
    boxSizing: 'border-box'
  };
  if (raw.opacity != null && Number(raw.opacity) !== 1) {
    style.opacity = String(raw.opacity);
  }
  return style;
}

function pushPrimitiveFromRaw(
  raw: any,
  kind: DomPrimitiveKind,
  style: Record<string, string>,
  id: string,
  zIndex: number,
  items: DomPrimitiveItem[]
) {
  const width = Math.abs(Number(raw.width) || 0);
  const height = Math.abs(Number(raw.height) || 0);
  const fill = raw.fill && typeof raw.fill === 'string' ? raw.fill : undefined;
  const stroke = raw.stroke && typeof raw.stroke === 'string' ? raw.stroke : undefined;
  const strokeWidth = Number(raw.strokeWidth) || 0;

  const base: DomPrimitiveItem = {
    id,
    kind,
    style: { ...style, zIndex: String(zIndex) },
    fill,
    stroke,
    strokeWidth,
    strokeDashArray: dashArrayToCss(raw.strokeDashArray),
    zIndex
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
    return;
  }
  if (kind === 'image') {
    items.push({ ...base, src: String(raw.src || raw.originSrc || '') });
    return;
  }
  if (kind === 'rect') {
    const rx = Number(raw.rx) || 0;
    items.push({ ...base, borderRadius: rx > 0 ? `${rx}px` : undefined });
    return;
  }
  if (kind === 'circle') {
    items.push({ ...base, borderRadius: '50%' });
    return;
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
    return;
  }
  if (kind === 'line') {
    items.push({
      ...base,
      svgPoints: polylinePointsToSvg(raw.points, raw.pathOffset, width, height),
      fill: 'none'
    });
  }
}

/**
 * 递归展开：Group 乘父矩阵；叶子生成 Primitive
 * parentWorld：父级已合成到画布的矩阵（顶层为 I）
 */
function expandDecorative(
  raw: any,
  parentWorld: AffineMatrix,
  workSpaceLeft: number,
  workSpaceTop: number,
  items: DomPrimitiveItem[],
  idPrefix: string,
  zBase: number
): number {
  if (!raw || raw.visible === false) return zBase;
  if (raw.id && WorkSpaceCommonType.includes(raw.id)) return zBase;
  // 2026-09-16 chenweihua：参考线 / 误入库网格不进 DOM 装饰
  if (String(raw.type || '').toLowerCase() === 'referenceline') return zBase;
  if (isPersistedGridLine(raw)) return zBase;
  // 业务容器不进 Primitive（由 Overlay 路径处理；组内 BC 仍可能逼混合，见 filter）
  if (isBusinessContainer(raw.type, raw.name)) return zBase;

  const selfLocal = localAffineMatrix(raw);
  const world = multiplyAffine(parentWorld, selfLocal);

  if (isGroupType(raw)) {
    const children = Array.isArray(raw.objects) ? raw.objects : [];
    let z = zBase;
    children.forEach((child: any, i: number) => {
      z = expandDecorative(child, world, workSpaceLeft, workSpaceTop, items, `${idPrefix}_g${i}`, z);
    });
    return z;
  }

  const kind = classify(raw);
  if (kind === 'unknown') return zBase;

  const z = zBase + 1;
  // 统一 matrix，与 computePrimitiveStyle 等价，组内可叠父变换
  const finalStyle = styleFromMatrix(raw, world, workSpaceLeft, workSpaceTop, 'auto');
  const id = String(raw.id || `${idPrefix}_${z}`);
  pushPrimitiveFromRaw(raw, kind, finalStyle, id, z, items);
  return z;
}

/**
 * 从页面 objects 构建装饰 Primitive 列表（已减工作区原点；Group 已展开）
 */
export function buildPrimitivesFromTemplateObjects(
  objects: any[] | undefined,
  workSpaceLeft = 0,
  workSpaceTop = 0
): DomPrimitiveItem[] {
  if (!Array.isArray(objects) || objects.length === 0) return [];

  const items: DomPrimitiveItem[] = [];
  let z = 0;
  objects.forEach((raw, i) => {
    z = expandDecorative(raw, IDENTITY, workSpaceLeft, workSpaceTop, items, `top${i}`, z);
  });
  return items;
}

/**
 * 单个顶层装饰对象 → 0..N 个 Primitive（Group 展开多条）
 * 供场景按 objects 顺序挂节点
 */
export function buildPrimitivesFromOneObject(
  raw: any,
  workSpaceLeft = 0,
  workSpaceTop = 0,
  orderHint = 0
): DomPrimitiveItem[] {
  const items: DomPrimitiveItem[] = [];
  expandDecorative(raw, IDENTITY, workSpaceLeft, workSpaceTop, items, `ord${orderHint}`, orderHint);
  return items;
}

/** 叶子装饰是否无法 DOM（组内遇 BC 也算未适配装饰路径） */
function decorativeLeafUnsupported(raw: any): boolean {
  if (!raw || raw.visible === false) return false;
  if (raw.id && WorkSpaceCommonType.includes(raw.id)) return false;
  if (isBusinessContainer(raw.type, raw.name)) return true;
  if (isGroupType(raw)) {
    const children = Array.isArray(raw.objects) ? raw.objects : [];
    return children.some((c: any) => decorativeLeafUnsupported(c));
  }
  return classify(raw) === 'unknown';
}

/** 筛出无法 DOM 化、需 Fabric 兜底的装饰对象 */
export function filterUnsupportedDecorativeObjects(objects: any[] | undefined): any[] {
  if (!Array.isArray(objects) || objects.length === 0) return [];
  const out: any[] = [];
  for (const raw of objects) {
    if (!raw || raw.visible === false) continue;
    if (raw.id && WorkSpaceCommonType.includes(raw.id)) continue;
    if (isBusinessContainer(raw.type, raw.name)) continue;
    if (isGroupType(raw)) {
      if (decorativeLeafUnsupported(raw)) out.push(raw);
      continue;
    }
    if (classify(raw) === 'unknown') out.push(raw);
  }
  return out;
}

export function listUnsupportedDecorativeTypes(objects: any[] | undefined): string[] {
  return filterUnsupportedDecorativeObjects(objects).map(raw => String(raw.type || raw.name || 'unknown'));
}

export function canUseFullDomPreview(objects: any[] | undefined): boolean {
  return filterUnsupportedDecorativeObjects(objects).length === 0;
}

export { safeClone, isGroupType, classify };
