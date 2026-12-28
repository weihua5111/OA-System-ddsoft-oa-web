/**
 * 20260917-chenweihua
 * 颜色与背景的 CSS 转换内核：组件外观、画布背景 → 行内样式的唯一出处。
 *
 * 依赖：types/paint.ts、types/schema.ts（均为类型导入）
 * 被依赖：engine/dom/DomNode.vue、engine/dom/CanvasBackground.vue、
 *         components/commons/{ColorPicker,GradientEditor}.vue、components/panels/*
 * 约束：
 *   1. 纯函数，不引用 vue / store / DOM。放在 core/ 下是为了能被单测直接驱动，
 *      也避免 DomNode 与 CanvasBackground 各写一份渐变拼接逻辑 ——
 *      两处不一致时表现为「同一个渐变在组件上和画布上颜色不同」，极难定位。
 *   2. 颜色一律存 CSS 可解析字符串，透明度走独立字段（见 types/paint.ts）。
 *      这里只负责拼字符串，不做调色板归一化 —— 归一化会把用户输入的颜色
 *      悄悄改写成另一个值，取色器下次回显时和上次填的不一样。
 *   3. 解析失败的颜色原样返回，不抛错也不替换成黑色：
 *      用户可能粘贴了 color-mix() / oklch() 这类新语法，
 *      替换成黑色等于毁掉他的输入，而原样输出至少还能被浏览器理解。
 */

import type { CanvasBackground, ComponentStyle, GradientStop, Paint, ShadowLayer, StrokeStyle } from '../types/paint';
import { cssFontFamily } from './text/fontStack';

/** 颜色解析结果，分量均为 0~255，a 为 0~1 */
export interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/**
 * 基础色板。
 * 分三段：中性色（对齐 UI 骨架）、品牌与语义色、白板便签色。
 * 白板便签色单独一段是因为白板场景下用户几乎只用这几个，
 * 混排会让「找一个便签黄」变成在所有颜色里翻。
 */
export const COLOR_SWATCHES: string[] = [
  '#ffffff',
  '#f5f5f5',
  '#e5e5e5',
  '#d9d9d9',
  '#b3b3b3',
  '#757575',
  '#1e1e1e',
  '#000000',
  '#0d99ff',
  '#1abcfe',
  '#0fa958',
  '#ffcd29',
  '#f24822',
  '#ff8a65',
  '#c4b5fd',
  '#7c4dff',
  '#ffe8a3',
  '#ffd8a8',
  '#ffc9c9',
  '#b2f2bb',
  '#a5d8ff',
  '#e5dbff'
];

/** 最近使用颜色的保留条数。超过则淘汰最旧的，与 Figma 的观感一致 */
export const RECENT_COLOR_LIMIT = 12;

/** 最近使用颜色的兜底值。文档尚未提供色板接口，先用一套中性色 */
export const SWATCH_FALLBACK = '#0d99ff';

/**
 * 解析 CSS 颜色字符串。
 *
 * 只支持三种最常见形态：`#rgb` / `#rrggbb` / `#rrggbbaa` 与 `rgb()` / `rgba()`。
 * 刻意不做完整的 CSS 颜色解析 —— 颜色的真源是浏览器，
 * 我们只需要能算出「带透明度的那份」，算不出来时原样交给浏览器即可。
 */
export function parseColor(input: string): Rgba | null {
  const value = input.trim().toLowerCase();
  if (value.startsWith('#')) return parseHex(value);
  return parseFunctional(value);
}

function parseHex(value: string): Rgba | null {
  const body = value.slice(1);
  // #rgb → #rrggbb；#rgba → #rrggbbaa。短写法每位重复一次即为标准写法
  const full =
    body.length === 3 || body.length === 4
      ? body
          .split('')
          .map(char => char + char)
          .join('')
      : body;
  if (full.length !== 6 && full.length !== 8) return null;
  if (!/^[0-9a-f]+$/.test(full)) return null;

  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const a = full.length === 8 ? Number.parseInt(full.slice(6, 8), 16) / 255 : 1;
  return { r, g, b, a };
}

function parseFunctional(value: string): Rgba | null {
  const matched = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!matched) return null;
  const parts = matched[1].split(/[,/\s]+/).filter(Boolean);
  if (parts.length < 3) return null;

  const channels = parts.slice(0, 3).map(readChannel);
  // includes(null) 而不是 some(channel => channel === null)：用内置的存在性判断，
  // 少一层闭包，也让「有一个通道解析失败就整体判非法」的意图更直白
  if (channels.includes(null)) return null;
  const alpha = parts.length > 3 ? readAlpha(parts[3]) : 1;

  return {
    r: channels[0] as number,
    g: channels[1] as number,
    b: channels[2] as number,
    a: alpha
  };
}

/** 透明度通道。支持 `0.5` 与 `50%` 两种写法 */
function readAlpha(raw: string): number {
  const value = raw.endsWith('%') ? Number(raw.slice(0, -1)) / 100 : Number(raw);
  return Number.isFinite(value) ? clamp01(value) : 1;
}

/** 单个通道。支持 `255` 与 `50%` 两种写法，带单位的（如 `100px`）判为非法 */
function readChannel(raw: string): number | null {
  if (raw.endsWith('%')) {
    const percent = Number(raw.slice(0, -1));
    return Number.isFinite(percent) ? Math.round((percent / 100) * 255) : null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? Math.round(value) : null;
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/**
 * 把颜色与透明度合成一个 CSS 值。
 *
 * opacity 为 1 或非有限值时直接返回原串 —— 无谓地写成 rgba() 会让
 * 「用户输入 #ff0000、取色器下次显示 rgba(255,0,0,1)」这种不一致出现。
 */
export function toRgba(color: string, opacity: number): string {
  if (!Number.isFinite(opacity) || opacity >= 1) return color;
  const parsed = parseColor(color);
  if (!parsed) return color;
  const alpha = clamp01(parsed.a * clamp01(opacity));
  return `rgba(${parsed.r}, ${parsed.g}, ${parsed.b}, ${round(alpha)})`;
}

/** 透明度保留三位小数：再多的位数在 8bit 通道上没有差别，只会让样式的字符串变长 */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** Rgba → `#rrggbb`。透明度不进 hex：它由独立字段承载（见文件头约束 2） */
export function toHex(color: Rgba): string {
  const channel = (value: number) => value.toString(16).padStart(2, '0');
  return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

/**
 * Rgba → `#rrggbb` 或 `#rrggbbaa`。
 * 无独立透明度字段时（画板底色 / 工作区色）用 8 位 hex 把 alpha 写进色串。20260923-chenweihua
 */
export function formatCssColor(color: Rgba): string {
  const base = toHex(color);
  if (color.a >= 1 - 1e-6) return base;
  const aa = Math.round(clamp01(color.a) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${base}${aa}`;
}

/**
 * 归一化用户手输的颜色：`ff0000` / `#F00` / `#ff0000` / `#rrggbbaa` 都能接受。
 * 返回 null 表示无法识别，调用方应当保留用户原来的输入而不是回写一个空值。
 */
export function normalizeHex(input: string): string | null {
  const value = input.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{3,8}$/.test(value)) return null;
  const parsed = parseHex(`#${value.toLowerCase()}`);
  if (!parsed) return null;
  return formatCssColor(parsed);
}

/**
 * 取渐变在某个位置的颜色，用于「在预览条中间点一下新增色标」。
 *
 * 在 sRGB 空间按分量线性插值：这与 CSS 对 `linear-gradient` 的默认插值方式一致，
 * 因此新增的色标不会让渐变出现可见的突变。若改成 Lab 空间插值，
 * 插出来的颜色会比浏览器实际渲染的更「好看」 —— 那反而是一种失真。
 */
export function sampleGradient(stops: GradientStop[], pos: number): string {
  if (stops.length === 0) return SWATCH_FALLBACK;
  const sorted = [...stops].sort((a, b) => a.pos - b.pos);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (pos <= first.pos) return first.color;
  if (pos >= last.pos) return last.color;

  let index = 0;
  while (index < sorted.length - 2 && sorted[index + 1].pos < pos) index += 1;
  const left = sorted[index];
  const right = sorted[index + 1];
  const span = right.pos - left.pos;
  const ratio = span === 0 ? 0 : (pos - left.pos) / span;

  const from = parseColor(left.color);
  const to = parseColor(right.color);
  // 任一端不是可解析的单色（比如它自己就是渐变关键字）时退回左端，不做猜测
  if (!from || !to) return left.color;

  return toHex({
    r: Math.round(from.r + (to.r - from.r) * ratio),
    g: Math.round(from.g + (to.g - from.g) * ratio),
    b: Math.round(from.b + (to.b - from.b) * ratio),
    a: 1
  });
}

/** 取色器回显用：颜色转 `#rrggbb`，非 hex 输入（如 oklch）返回原串 */
export function colorToHex(color: string): string {
  const parsed = parseColor(color);
  return parsed ? toHex(parsed) : color;
}

/** 取色器输入框回显：保留 alpha（`#rrggbbaa`）。20260923-chenweihua */
export function colorToDisplayHex(color: string): string {
  const parsed = parseColor(color);
  return parsed ? formatCssColor(parsed) : color;
}

// 渐变与阴影

/**
 * 色标 → CSS 颜色停靠点。
 *
 * 先按 pos 升序再拼接：用户在编辑器里从中间加一个色标时，数组顺序并不等于位置顺序，
 * 而 CSS 要求停靠点非递减 —— 乱序的停靠点会被浏览器自行修正，
 * 表现为「拖了色标但渐变没跟着变」。
 */
export function stopsToCss(stops: GradientStop[]): string {
  return [...stops]
    .sort((a, b) => a.pos - b.pos)
    .map(stop => {
      const color = stop.opacity === undefined ? stop.color : toRgba(stop.color, stop.opacity);
      return `${color} ${round(stop.pos * 100)}%`;
    })
    .join(', ');
}

export function gradientCss(paint: Extract<Paint, { type: 'linear' | 'radial' }>): string {
  const stops = stopsToCss(paint.stops);
  if (paint.type === 'linear') return `linear-gradient(${round(paint.angle)}deg, ${stops})`;
  const center = paint.center;
  if (!center) return `radial-gradient(circle, ${stops})`;
  return `radial-gradient(circle at ${round(center.x * 100)}% ${round(center.y * 100)}%, ${stops})`;
}

/**
 * 图片填充 → CSS background 图层（位置 / 尺寸 / 重复）。
 *
 * 平铺态不能写成 `center / tile no-repeat`：background-size 没有 tile 关键字，
 * 整条 background 声明会被浏览器丢弃（表现为选了平铺后图片填充整块不显示）。
 * 平铺改用 auto 保持图案原始尺寸，重复方向交给 repeat（缺省四向）。
 * A4，20261005-chenweihua
 */
export function imagePaintLayer(paint: Extract<Paint, { type: 'image' }>): string {
  if (paint.fit === 'tile') return `url(${paint.url}) center / auto ${paint.repeat ?? 'repeat'}`;
  return `url(${paint.url}) center / ${paint.fit === 'none' ? 'auto' : paint.fit} no-repeat`;
}

/**
 * 填充 → CSS `background`。
 *
 * 图片填充用 cover/contain 等关键字；`none` 由调用方决定是否保留底图，
 * 这里统一返回 `transparent`，即「不画」。
 */
export function paintToCss(paint: Paint | string | undefined | null): string {
  // 20261227-chenweihua：兼容裸 CSS 颜色字符串（AI 生成节点/历史草稿的 style.fill 可能直接写 "#bbf7d0"）。
  // 未归一成 Paint 结构时，下面按 paint.type 分支会落到 transparent，导致节点存在却整块透明不可见。
  if (typeof paint === 'string') {
    const color = paint.trim();
    if (!color || color === 'none' || color === 'transparent') return 'transparent';
    return color;
  }
  if (!paint) return 'transparent';
  if (paint.type === 'solid') return toRgba(paint.color, paint.opacity ?? 1);
  if (paint.type === 'linear' || paint.type === 'radial') return gradientCss(paint);
  if (paint.type === 'image') return imagePaintLayer(paint);
  return 'transparent';
}

/** 多层阴影 → CSS box-shadow。空数组返回空串，调用方据此决定是否写该属性 */
export function shadowToCss(layers: ShadowLayer[] | undefined): string {
  if (!layers || layers.length === 0) return '';
  return layers.map(layer => `${layer.x}px ${layer.y}px ${layer.blur}px ${layer.spread}px ${layer.color}`).join(', ');
}

/**
 * 描边 → CSS border 相关属性。
 *
 * dash 走 `border-style: dashed` 而不是 `border-image`：后者在圆角元素上会退化，
 * 圆角与虚线同时存在时只有 dashed 能两者兼顾。真正的自定义间隔留给 M9 的矢量描边。
 */
export function strokeToBorder(stroke: StrokeStyle): Record<string, string> {
  return {
    borderWidth: `${stroke.width}px`,
    borderStyle: stroke.dash && stroke.dash.length > 0 ? 'dashed' : 'solid',
    borderColor: stroke.color
  };
}

/**
 * 渐变描边能否绘制。虚线是唯一硬降级项：border-image 会吃掉 border-style，
 * 双层 background 又无法跟随 dash，所以虚线保持 stroke.color 纯色。
 * 圆角走双层 background（见 gradientStrokeStyle），不需要再降级。
 * 20261004-chenweihua（方案 B）
 */
export function strokeGradientDrawable(stroke: StrokeStyle): boolean {
  if (!stroke.paint) return false;
  if (stroke.dash && stroke.dash.length > 0) return false;
  return stroke.width > 0;
}

/**
 * 填充 → background 分层中的一层（不带 box 关键字，永不返空串）。
 *
 * 纯色必须写成 `linear-gradient(c, c)`：background 简写里的 <color> 只能作为全局
 * 最后层且不能携带 padding-box，写成 `rgba(...) padding-box` 整条声明会被丢弃，
 * 表现为「加了渐变描边后填充背景整体消失」。
 * 无填充时用 `transparent` 渐变占位：它作为 padding-box 遮罩层，
 * 把外层渐变限制在边框圈内，不会整块形状漏出渐变。
 */
function fillLayerCss(paint: Paint | string | undefined): string {
  if (typeof paint === 'string') {
    const color = paintToCss(paint);
    return color === 'transparent' ? 'linear-gradient(transparent, transparent)' : `linear-gradient(${color}, ${color})`;
  }
  if (!paint || paint.type === 'none') return 'linear-gradient(transparent, transparent)';
  if (paint.type === 'solid') {
    const color = toRgba(paint.color, paint.opacity ?? 1);
    return `linear-gradient(${color}, ${color})`;
  }
  return paintToCss(paint);
}

/**
 * 渐变描边的 background 写法：内层按 padding-box 裁切，外层渐变按 border-box 铺满，
 * 边框本身透明 —— 于是渐变只从边框那圈露出来。
 *
 * 不用 border-image：它在圆角元素上会被直接忽略（浏览器限制），而渐变描边的
 * 刚需场景就是圆角卡片/按钮。双层 background 同时兼容圆角与渐变。
 * 20261004-chenweihua（方案 B）
 */
export function gradientStrokeStyle(
  stroke: StrokeStyle,
  fill: Paint | string | undefined
): Record<string, string> | null {
  if (!strokeGradientDrawable(stroke)) return null;
  const grad = gradientCss(stroke.paint as Extract<Paint, { type: 'linear' | 'radial' }>);
  const result: Record<string, string> = {
    borderWidth: `${stroke.width}px`,
    borderStyle: 'solid',
    borderColor: 'transparent',
    background: `${fillLayerCss(fill)} padding-box, ${grad} border-box`
  };
  // 图片填充：url 单独叠在遮罩层与边框渐变之间（padding-box 裁切，不污染边框圈）
  if (fill && typeof fill !== 'string' && fill.type === 'image' && fill.url) {
    result.background = `${imagePaintLayer(fill)} padding-box, ${fillLayerCss(fill)} padding-box, ${grad} border-box`;
  }
  return result;
}

/**
 * Paint → CanvasGradient / 纯色串。供 canvas2d 渲染层使用。
 *
 * 线性角度换算：CSS 的 0deg 朝上、90deg 朝右；canvas createLinearGradient 用坐标。
 * 这里按包围盒 (w,h) 把角度换算成起止点，与 DOM 的 linear-gradient 视觉对齐。
 * 径向用最小边为半径、默认居中。20261004-chenweihua（方案 B）
 */
export function paintToCanvas(
  ctx: CanvasRenderingContext2D,
  paint: Paint | string | undefined | null,
  w: number,
  h: number
): string | CanvasGradient | null {
  // 20261227-chenweihua：同 paintToCss，裸颜色字符串按纯色处理，避免后续读 paint.stops 直接抛错
  if (typeof paint === 'string') {
    const color = paint.trim();
    return color && color !== 'none' && color !== 'transparent' ? color : null;
  }
  if (!paint || paint.type === 'none') return null;
  if (paint.type === 'solid') return toRgba(paint.color, paint.opacity ?? 1);
  if (paint.type === 'image') return null; // canvas 图片填充由调用方处理，这里不接管
  const stops = [...paint.stops].sort((a, b) => a.pos - b.pos);
  if (stops.length === 0) return null;
  if (paint.type === 'radial') {
    const cx = (paint.center?.x ?? 0.5) * w;
    const cy = (paint.center?.y ?? 0.5) * h;
    const r = Math.max(w, h) / 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    for (const stop of stops) {
      grad.addColorStop(
        Math.min(1, Math.max(0, stop.pos)),
        stop.opacity === undefined ? stop.color : toRgba(stop.color, stop.opacity)
      );
    }
    return grad;
  }
  // linear：CSS 角度转 canvas 向量。中心为原点，方向向量 (sin a, -cos a)
  const angle = (paint.angle * Math.PI) / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const cx = w / 2;
  const cy = h / 2;
  const grad = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  for (const stop of stops) {
    grad.addColorStop(
      Math.min(1, Math.max(0, stop.pos)),
      stop.opacity === undefined ? stop.color : toRgba(stop.color, stop.opacity)
    );
  }
  return grad;
}

/**
 * 渐变文字样式（方案 B，20261004-chenweihua）。
 *
 * 作用在文字所在的内联 span 上而不是节点根：根元素同时挂填充 background，
 * `background-clip: text` 会把整块填充裁成字形轮廓，填充直接消失。
 * 降级底色由调用方双写的 style.color 提供，浏览器不支持 clip 时自然回退纯色。
 */
export function textGradientStyle(
  paint: Extract<Paint, { type: 'linear' | 'radial' }> | undefined | null
): Record<string, string> {
  if (!paint) return {};
  const css = gradientCss(paint);
  return {
    backgroundImage: css,
    WebkitBackgroundClip: 'text',
    backgroundClip: 'text',
    color: 'transparent'
  };
}

/** 圆角：number 为四角统一；数组顺序 [左上, 右上, 右下, 左下]，与 CSS 一致 */
export function radiusToCss(radius: number | [number, number, number, number]): string {
  if (Array.isArray(radius)) return radius.map(value => `${value}px`).join(' ');
  return `${radius}px`;
}

// 节点外观 → 行内样式

/** 生成行内样式所需的最小输入。刻意不收整份节点，避免 core 层依赖完整数据模型 */
export interface NodeVisualInput {
  style?: ComponentStyle;
  radius: number | [number, number, number, number];
  opacity: number;
}

/**
 * 节点外观 → 行内样式对象。
 *
 * 只映射渲染真正用到的字段：把整个 style 对象铺进 DOM 会让每个节点多挂十几个
 * 无意义的属性，2000 节点下光属性字符串拼接就要花掉可观的时间。
 */
export function nodeVisualStyle(node: NodeVisualInput): Record<string, string> {
  const style: ComponentStyle = node.style ?? {};
  const result: Record<string, string> = {
    background: paintToCss(style.fill),
    borderRadius: radiusToCss(node.radius),
    opacity: String(node.opacity ?? 1)
  };

  if (style.stroke && style.stroke.width > 0) {
    Object.assign(result, strokeToBorder(style.stroke));
    // 渐变描边：覆盖上行的纯色 border 与 background。20261004-chenweihua
    const gradStroke = gradientStrokeStyle(style.stroke, style.fill);
    if (gradStroke) Object.assign(result, gradStroke);
  }
  if (style.color) result.color = style.color;
  // 主字体叠回退链，缺字不静默串台（P1-T26-10）。20260922-chenweihua
  if (style.fontFamily) result.fontFamily = cssFontFamily(style.fontFamily);
  if (style.fontSize) result.fontSize = `${style.fontSize}px`;
  if (style.fontWeight) result.fontWeight = String(style.fontWeight);
  if (style.fontStyle) result.fontStyle = style.fontStyle;
  if (style.lineHeight) result.lineHeight = String(style.lineHeight);
  if (style.letterSpacing) result.letterSpacing = `${style.letterSpacing}px`;
  if (style.textAlign) result.textAlign = style.textAlign;
  if (style.textAlign === 'left') result.justifyContent = 'flex-start';
  else if (style.textAlign === 'center') result.justifyContent = 'center';
  else if (style.textAlign === 'right') result.justifyContent = 'flex-end';
  else if (style.textAlign === 'justify') result.justifyContent = 'stretch';
  if (style.vAlign === 'top') result.alignItems = 'flex-start';
  else if (style.vAlign === 'middle') result.alignItems = 'center';
  else if (style.vAlign === 'bottom') result.alignItems = 'flex-end';
  if (style.textCase === 'upper') result.textTransform = 'uppercase';
  else if (style.textCase === 'lower') result.textTransform = 'lowercase';
  else if (style.textCase === 'title') result.textTransform = 'capitalize';
  if (style.textDecoration) result.textDecoration = style.textDecoration;
  if (style.blendMode) result.mixBlendMode = style.blendMode;
  if (style.backdropBlur) result.backdropFilter = `blur(${style.backdropBlur}px)`;

  const shadow = shadowToCss(style.shadow);
  if (shadow) result.boxShadow = shadow;
  // 内阴影用 inset 前缀复用同一套映射，不需要在数据模型里再开一种结构
  const innerShadow = shadowToCss(style.innerShadow);
  if (innerShadow) {
    const inset = innerShadow
      .split(', ')
      .map(layer => `inset ${layer}`)
      .join(', ');
    result.boxShadow = result.boxShadow ? `${result.boxShadow}, ${inset}` : inset;
  }
  return result;
}

// 画布背景 → 分层样式

/**
 * 背景拆成「底层 + 图片层」两片。
 *
 * 为什么不合成一个元素：图片背景带独立透明度，而元素上的 `opacity` 会连底色一起变透明，
 * 用户设定的「图片透明区域露出的底色」就永远看不到。分成两层后
 * 底层画底色/网格/渐变，图片层单独控制透明度，互不干扰。
 */
export interface BackgroundLayers {
  /** 底层样式 */
  base: Record<string, string>;
  /** 图片层；仅背景图为图片时非空 */
  image: { url: string; opacity: number; style: Record<string, string> } | null;
}

/** 网格线宽（世界坐标）。压到 1 屏幕像素：网格线跟着缩放变粗会让 400% 下满屏粗线 */
function gridLineWidth(zoom: number): number {
  if (!Number.isFinite(zoom) || zoom <= 0) return 1;
  return round(1 / zoom);
}

/**
 * 画布背景 → 分层样式。
 *
 * `zoom` 只影响网格线宽，其余类型与缩放无关 —— 渐变与背景图本就应当随画布一起缩放，
 * 那是「画布内容」而不是「界面装饰」。
 */
export function backgroundLayers(background: CanvasBackground, zoom: number): BackgroundLayers {
  if (background.type === 'solid') {
    return { base: { backgroundColor: background.color }, image: null };
  }

  if (background.type === 'grid') {
    const size = Math.max(1, background.size);
    const width = gridLineWidth(zoom);
    const image =
      background.style === 'dot'
        ? `radial-gradient(${background.color} ${round(width * 1.5)}px, transparent ${round(width * 1.5)}px)`
        : [
            `repeating-linear-gradient(to right, ${background.color} 0 ${width}px, transparent ${width}px ${size}px)`,
            `repeating-linear-gradient(to bottom, ${background.color} 0 ${width}px, transparent ${width}px ${size}px)`
          ].join(', ');
    return {
      base: {
        backgroundColor: background.bg,
        backgroundImage: image,
        backgroundSize: `${size}px ${size}px`
      },
      image: null
    };
  }

  if (background.type === 'linear' || background.type === 'radial') {
    const stops = stopsToCss(background.stops);
    let gradient: string;
    if (background.type === 'linear') {
      gradient = `linear-gradient(${round(background.angle)}deg, ${stops})`;
    } else if (background.center) {
      const x = round(background.center.x * 100);
      const y = round(background.center.y * 100);
      gradient = `radial-gradient(circle at ${x}% ${y}%, ${stops})`;
    } else {
      // 未指定中心点时用 CSS 默认中心，与显式写 50% 50% 等价
      gradient = `radial-gradient(circle, ${stops})`;
    }
    return { base: { backgroundColor: 'transparent', backgroundImage: gradient }, image: null };
  }

  if (background.type === 'image') {
    return {
      base: { backgroundColor: background.bg ?? '#ffffff' },
      image: {
        url: background.url,
        opacity: background.opacity,
        style: imageFitStyle(background.fit, background.tileScale)
      }
    };
  }

  return { base: { backgroundColor: 'transparent' }, image: null };
}

/**
 * 背景图铺放方式 → CSS。
 *
 * tile 的缩放语义是「相对画布宽度的百分比」而不是「原图尺寸的倍数」：
 * CSS 的 background-size 只接受长度或容器百分比，拿不到原图尺寸，
 * 硬做「倍数」需要先加载图片读 naturalWidth，为一处次要参数付这个代价不值得。
 */
export function imageFitStyle(
  fit: Extract<CanvasBackground, { type: 'image' }>['fit'],
  tileScale = 1
): Record<string, string> {
  const scale = Number.isFinite(tileScale) && tileScale > 0 ? tileScale : 1;
  if (fit === 'tile') {
    return { backgroundRepeat: 'repeat', backgroundSize: `${round(scale * 100)}%` };
  }
  if (fit === 'fill') return { backgroundRepeat: 'no-repeat', backgroundSize: '100% 100%' };
  return { backgroundRepeat: 'no-repeat', backgroundSize: fit, backgroundPosition: 'center' };
}
