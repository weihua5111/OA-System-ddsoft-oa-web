/**
 * 素材专属字段的缺省与钳制。面板回显和画布绘制都走这里，避免各写一份。
 *
 * 缺字段不回写文档。非法枚举按默认，数字越界钳制。
 * 20260920-chenweihua
 */

import { findIcon } from './icons';

export type LineCap = 'none' | 'arrow';
export type LineDash = 'solid' | 'dashed';
export type DividerDirection = 'horizontal' | 'vertical';
export type ControlSize = 'sm' | 'md' | 'lg';
export type SwitchSize = 'sm' | 'md';
export type FormStatus = 'default' | 'error';
export type ProgressStatus = 'normal' | 'success' | 'exception';
export type ImageFit = 'cover' | 'contain' | 'fill';
export type AvatarStatus = 'none' | 'online' | 'busy' | 'offline';

const HIDE_RADIUS = new Set(['line', 'divider', 'pen', 'connector', 'ellipse', 'avatar', 'switch', 'text']);
const HIDE_FILL = new Set(['line', 'divider', 'pen', 'connector', 'text', 'checkbox', 'radio', 'switch', 'icon']);

/** 右栏圆角行。流程图形状除圆角矩形外都不显示。 */
export function hidesRadius(type: string): boolean {
  if (HIDE_RADIUS.has(type)) return true;
  return type.startsWith('shape') && type !== 'shapeRound';
}

/** 右栏填充组。直线类、文本、勾选类不显示。 */
export function hidesFill(type: string): boolean {
  return HIDE_FILL.has(type);
}

export function readLineCap(value: unknown, fallback: LineCap): LineCap {
  return value === 'none' || value === 'arrow' ? value : fallback;
}

export function readDash(value: unknown): LineDash {
  return value === 'dashed' ? 'dashed' : 'solid';
}

export function readDividerDirection(value: unknown): DividerDirection {
  return value === 'vertical' ? 'vertical' : 'horizontal';
}

/** 分割线中间的字。空字符串表示不断开。超长不画进画布。 */
export function readDividerText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.slice(0, 200);
}

export function readSides(value: unknown): number {
  return clampInt(value, 5, 3, 12);
}

export function readPoints(value: unknown): number {
  return clampInt(value, 5, 3, 12);
}

export function readInnerRatio(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0.4;
  return Math.min(0.9, Math.max(0.1, n));
}

/**
 * 白板星形：两个字段都没写过时保持旧路径（内径 0.42）。
 * 写过任意一个就按新参数画，缺的那个用默认。
 */
export function readShapeStar(props: Record<string, unknown> | undefined): {
  legacy: boolean;
  points: number;
  innerRatio: number;
} {
  const hasPoints = props != null && Object.hasOwn(props, 'points');
  const hasRatio = props != null && Object.hasOwn(props, 'innerRatio');
  if (!hasPoints && !hasRatio) return { legacy: true, points: 5, innerRatio: 0.42 };
  return {
    legacy: false,
    points: readPoints(hasPoints ? props?.points : 5),
    innerRatio: readInnerRatio(hasRatio ? props?.innerRatio : 0.4)
  };
}

export function readProgressValue(value: unknown): number {
  return clampInt(value, 60, 0, 100);
}

export function readProgressStatus(value: unknown): ProgressStatus {
  if (value === 'success' || value === 'exception') return value;
  return 'normal';
}

export function readProgressColor(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, 64) : '#2563eb';
}

export function readShowInfo(value: unknown): boolean {
  return value !== false;
}

/** 进度色：成功/异常覆盖自定义色。 */
export function progressBarColor(status: ProgressStatus, color: string): string {
  if (status === 'success') return '#16a34a';
  if (status === 'exception') return '#dc2626';
  return color;
}

export const CONTROL_SIZE: Record<ControlSize, { fontSize: number; padV: number; padH: number; height: number }> = {
  sm: { fontSize: 12, padV: 4, padH: 8, height: 24 },
  md: { fontSize: 14, padV: 6, padH: 12, height: 32 },
  lg: { fontSize: 16, padV: 8, padH: 16, height: 40 }
};

export const SWITCH_SIZE: Record<SwitchSize, { height: number; width: number }> = {
  sm: { height: 18, width: Math.round(18 * 1.8) },
  md: { height: 26, width: Math.round(26 * 1.8) }
};

export function readControlSize(value: unknown): ControlSize {
  return value === 'sm' || value === 'lg' ? value : 'md';
}

export function readSwitchSize(value: unknown): SwitchSize {
  return value === 'sm' ? 'sm' : 'md';
}

export function readFormStatus(value: unknown): FormStatus {
  return value === 'error' ? 'error' : 'default';
}

export function readBool(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function readSingleLine(value: unknown, fallback = '', max = 200): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, max);
}

export function readMultiLine(value: unknown, fallback = '', max = 2000): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, max);
}

export function readMaxLength(value: unknown): number {
  return clampInt(value, 0, 0, 2000);
}

/** 下拉选项：去空、截断、最多 20 项。 */
export function readOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return ['选项一', '选项二'];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = item.trim().slice(0, 200);
    if (!text) continue;
    next.push(text);
    if (next.length >= 20) break;
  }
  return next;
}

/** 写入前校验：第 21 项拒绝。返回 null 表示拒绝。 */
export function clampOptionsWrite(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > 20) return null;
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const text = item.trim().slice(0, 200);
    if (!text) return null;
    next.push(text);
  }
  return next;
}

export function readSelectIndex(value: unknown, length: number): number {
  if (length <= 0) return -1;
  if (value === -1) return -1;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(n)));
}

export function selectDisplayText(
  options: string[],
  index: number,
  placeholder: string
): { text: string; placeholder: boolean } {
  if (options.length === 0 || index < 0) return { text: placeholder || '请选择', placeholder: true };
  return { text: options[index] ?? (placeholder || '请选择'), placeholder: false };
}

/** 只接受 http(s)。其它（含 data:、空）当空，画占位。头像等仍走这个。 */
export function readHttpUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim().slice(0, 2000);
  if (!/^https?:\/\//i.test(text)) return '';
  return text;
}

/** 单张图最多 12 张；本地 data URL 上限约 1.2MB，防文档撑爆。20260920-chenweihua */
export const IMAGE_SLIDE_MAX = 12;
export const IMAGE_DATA_URL_MAX = 1_200_000;

/**
 * 图片地址：http(s) 或本地上传的 data:image。
 * 非法/超长当空。头像不走这里。
 * 20260920-chenweihua
 */
export function readImageSrc(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text)) return text.length <= 2000 ? text : '';
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(text) && text.length <= IMAGE_DATA_URL_MAX) {
    return text;
  }
  return '';
}

/**
 * 图片源列表。有 sources 用列表；否则回退 props.src。最多 12 张。
 * 20260920-chenweihua
 */
export function readImageSources(props: Record<string, unknown> | undefined): string[] {
  const raw = props?.sources;
  const out: string[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const src = readImageSrc(item);
      if (!src) continue;
      out.push(src);
      if (out.length >= IMAGE_SLIDE_MAX) break;
    }
  }
  if (out.length > 0) return out;
  const single = readImageSrc(props?.src);
  return single ? [single] : [];
}

/** 写入前校验。空列表合法（占位）；非法项丢弃；超 12 拒绝整批。 */
export function clampImageSourcesWrite(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > IMAGE_SLIDE_MAX) return null;
  const next: string[] = [];
  for (const item of value) {
    const src = readImageSrc(item);
    if (!src) continue;
    next.push(src);
  }
  return next;
}

export function readCarouselInterval(value: unknown): number {
  return clampInt(value, 3000, 1000, 10000);
}

export function readCarouselActive(value: unknown, length: number): number {
  if (length <= 0) return 0;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(n)));
}

export function readImageFit(value: unknown): ImageFit {
  if (value === 'contain' || value === 'fill') return value;
  return 'cover';
}

export function readAvatarText(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) return '用';
  return [...text].slice(0, 2).join('');
}

export function readAvatarStatus(value: unknown): AvatarStatus {
  if (value === 'online' || value === 'busy' || value === 'offline') return value;
  return 'none';
}

export function avatarStatusColor(status: AvatarStatus): string {
  if (status === 'online') return '#16a34a';
  if (status === 'busy') return '#d97706';
  if (status === 'offline') return '#9ca3af';
  return '';
}

/** 图标 id。不在清单时返回空，画布画问号。 */
export function readIconId(value: unknown): string {
  if (typeof value !== 'string' || !value) return 'smile';
  return value;
}

export function readIconLabel(value: unknown, iconId: string): string {
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 200);
  return findIcon(iconId)?.label ?? '图标';
}

export type ButtonTone = 'primary' | 'secondary' | 'text' | 'danger';
export type BadgeVariant = 'text' | 'count' | 'dot';
/** 徽章数据来源。sql 只绑后端命名数据集，浏览器不写裸 SQL。20260920-chenweihua */
export type BadgeDataKind = 'manual' | 'api' | 'sql';
export type BadgeApiMethod = 'GET' | 'POST';
export type TagMode = 'normal' | 'segmented' | 'tabs';

export interface TagItem {
  text: string;
  closable: boolean;
}

export function readButtonTone(value: unknown): ButtonTone {
  if (value === 'secondary' || value === 'text' || value === 'danger') return value;
  return 'primary';
}

/** 按钮图标。空或清单外都当无。 */
export function readButtonIcon(value: unknown): string {
  if (typeof value !== 'string' || !value || value === 'none') return '';
  return findIcon(value) ? value : '';
}

export function readBadgeVariant(value: unknown): BadgeVariant {
  if (value === 'count' || value === 'dot') return value;
  return 'text';
}

export function readBadgeCount(value: unknown): number {
  return clampInt(value, 1, 0, 9999);
}

export function readBadgeOverflow(value: unknown): number {
  return clampInt(value, 99, 1, 999);
}

/** 数字形态文案。0 返回空（不画）。 */
export function badgeCountText(count: number, overflow: number): string {
  if (count <= 0) return '';
  if (count > overflow) return `${overflow}+`;
  return String(count);
}

export function readBadgeDataKind(value: unknown): BadgeDataKind {
  if (value === 'api' || value === 'sql') return value;
  return 'manual';
}

export function readBadgeApiMethod(value: unknown): BadgeApiMethod {
  return value === 'POST' ? 'POST' : 'GET';
}

/** 后端命名数据集 id。字母数字下划线短横，最长 64。 */
export function readSqlDatasetId(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim().slice(0, 64);
  if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(text)) return '';
  return text;
}

/**
 * JSON 字段路径，如 data.count。只允许点分标识，防原型链注入。
 * 20260920-chenweihua
 */
export function readFieldPath(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim().slice(0, 200);
  if (!text) return '';
  if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(text)) return '';
  // 阻断原型链键，避免 pickJsonPath 被注入。20260920-chenweihua
  for (const key of text.split('.')) {
    if (key === '__proto__' || key === 'prototype' || key === 'constructor') return '';
  }
  return text;
}

/** 按点分路径取值。路径非法或中途非对象则 undefined。 */
export function pickJsonPath(root: unknown, path: string): unknown {
  const clean = readFieldPath(path);
  if (!clean) return undefined;
  let cur: unknown = root;
  for (const key of clean.split('.')) {
    if (cur == null || typeof cur !== 'object' || Array.isArray(cur)) return undefined;
    if (!Object.hasOwn(cur, key)) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

/**
 * 命名数据集一行 → 画布缓存。只按已校验字段名取，不执行 SQL。
 * 20260921-chenweihua
 */
export function badgeDatasetPatch(
  row: unknown,
  countField: string,
  textField: string
): { count?: number; text?: string } | null {
  if (!row || typeof row !== 'object') return null;
  const patch: { count?: number; text?: string } = {};
  const count = coerceBadgeCount(pickJsonPath(row, countField || 'cnt'));
  if (count !== null) patch.count = count;
  if (textField) {
    const text = coerceBadgeText(pickJsonPath(row, textField));
    if (text !== null) patch.text = text || 'New';
  }
  return Object.keys(patch).length > 0 ? patch : null;
}

/** 接口/SQL 回写数字。解析失败返回 null，调用方不覆盖原 count。 */
export function coerceBadgeCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return readBadgeCount(value);
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value.trim());
    if (Number.isFinite(n)) return readBadgeCount(n);
  }
  return null;
}

/** 接口/SQL 回写文案。空串也合法，返回 ''。非字符串返回 null。 */
export function coerceBadgeText(value: unknown): string | null {
  if (typeof value === 'string') return value.trim().slice(0, 200);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value).slice(0, 200);
  return null;
}

/**
 * 标签项列表。没有 items 时用旧的 text + closable 拼成一项，兼容旧文档。
 * 最多 20 项；文案空的丢掉。
 * 20260920-chenweihua
 */
export function readTagItems(props: Record<string, unknown> | undefined): TagItem[] {
  const raw = props?.items;
  if (Array.isArray(raw)) {
    const next: TagItem[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const row = item as Record<string, unknown>;
      const text = typeof row.text === 'string' ? row.text.trim().slice(0, 200) : '';
      if (!text) continue;
      next.push({ text, closable: readBool(row.closable, false) });
      if (next.length >= 20) break;
    }
    if (next.length > 0) return next;
  }
  const text = readSingleLine(props?.text, '标签');
  return [{ text: text || '标签', closable: readBool(props?.closable, false) }];
}

/** 写入前校验。空文案或超过 20 项拒绝。 */
export function clampTagItemsWrite(value: unknown): TagItem[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length === 0 || value.length > 20) return null;
  const next: TagItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    if (typeof row.text !== 'string') return null;
    const text = row.text.trim().slice(0, 200);
    if (!text) return null;
    next.push({ text, closable: readBool(row.closable, false) });
  }
  return next;
}

export function readTagMode(value: unknown): TagMode {
  if (value === 'segmented' || value === 'tabs') return value;
  return 'normal';
}

export function readTagActive(value: unknown, length: number): number {
  if (length <= 0) return 0;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(n)));
}

/**
 * 按钮 tone 出厂配色。属性面板点「类型」强制套这套；要保留手改色请改填充，别再点类型。
 * 20260920-chenweihua
 */
export function buttonToneChrome(tone: ButtonTone): {
  fill: { type: 'solid'; color: string; opacity: number } | null;
  color: string;
  stroke: { color: string; width: number } | null;
} {
  if (tone === 'secondary') {
    return {
      fill: { type: 'solid', color: '#ffffff', opacity: 1 },
      color: '#111827',
      stroke: { color: '#9ca3af', width: 1 }
    };
  }
  if (tone === 'text') {
    return { fill: null, color: '#2563eb', stroke: null };
  }
  if (tone === 'danger') {
    return {
      fill: { type: 'solid', color: '#dc2626', opacity: 1 },
      color: '#ffffff',
      stroke: null
    };
  }
  return {
    fill: { type: 'solid', color: '#2563eb', opacity: 1 },
    color: '#ffffff',
    stroke: null
  };
}

/** 当前外观是否仍等于某个 tone 的出厂配色（未手改过）。 */
export function styleMatchesTone(
  style:
    | { fill?: { type: string; color?: string }; color?: string; stroke?: { color?: string; width?: number } }
    | undefined,
  tone: ButtonTone
): boolean {
  const expected = buttonToneChrome(tone);
  const fill = style?.fill;
  if (expected.fill == null) {
    if (fill && fill.type !== 'none') return false;
  } else if (!fill || fill.type !== 'solid' || fill.color !== expected.fill.color) {
    return false;
  }
  if ((style?.color ?? '') !== expected.color) return false;
  const stroke = style?.stroke;
  if (expected.stroke == null) {
    if (stroke && (stroke.width ?? 0) > 0) return false;
  } else if (!stroke || (stroke.width ?? 0) <= 0 || stroke.color !== expected.stroke.color) return false;
  return true;
}

export type ScrollOverflow = 'visible' | 'hidden' | 'scroll';
export type TabsVariant = 'line' | 'card';

export function readFrameClip(value: unknown): boolean {
  return readBool(value, true);
}

export function readScrollOverflow(value: unknown): ScrollOverflow {
  if (value === 'hidden' || value === 'scroll') return value;
  return 'visible';
}

/** 页签/导航列表。空或非法回退默认项。20260920-chenweihua */
export function readStringList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = item.trim().slice(0, 200);
    if (!text) continue;
    next.push(text);
    if (next.length >= 20) break;
  }
  return next.length > 0 ? next : [...fallback];
}

/** 写入 1–20 项；空列表拒绝。 */
export function clampStringListWrite(value: unknown): string[] | null {
  const next = clampOptionsWrite(value);
  if (next === null || next.length === 0) return null;
  return next;
}

export function readListActive(value: unknown, length: number): number {
  if (length <= 0) return 0;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(n)));
}

export function readTabsVariant(value: unknown): TabsVariant {
  return value === 'card' ? 'card' : 'line';
}

export function readModalTitle(value: unknown): string {
  if (typeof value !== 'string') return '弹窗标题';
  return value.trim().slice(0, 200);
}

export function readCardTitle(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 200);
}

export function readCardExtra(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 200);
}

export function readCardDesc(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 2000);
}

/**
 * 子节点相对裁切祖先的 clip-path。扁平画布用 inset，不嵌套 DOM。
 * 20260920-chenweihua
 */
export function ancestorClipPath(
  child: { left: number; top: number; width: number; height: number },
  ancestors: ReadonlyArray<{ left: number; top: number; width: number; height: number }>
): string {
  if (ancestors.length === 0) return '';
  let top = 0;
  let right = 0;
  let bottom = 0;
  let left = 0;
  for (const parent of ancestors) {
    top = Math.max(top, Math.max(0, parent.top - child.top));
    left = Math.max(left, Math.max(0, parent.left - child.left));
    right = Math.max(right, Math.max(0, child.left + child.width - (parent.left + parent.width)));
    bottom = Math.max(bottom, Math.max(0, child.top + child.height - (parent.top + parent.height)));
  }
  if (top === 0 && right === 0 && bottom === 0 && left === 0) return '';
  return `inset(${top}px ${right}px ${bottom}px ${left}px)`;
}

/** 该父节点是否应对子节点裁切。scroll 的「滚动」编辑态也按隐藏裁。 */
export function parentClipsChildren(type: string, props: Record<string, unknown> | undefined): boolean {
  if (type === 'frame') return readFrameClip(props?.clip);
  if (type === 'scroll') {
    const overflow = readScrollOverflow(props?.overflow);
    return overflow === 'hidden' || overflow === 'scroll';
  }
  return false;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}
