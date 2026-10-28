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
/** 进度形态。line=横条；circle=整环；dashboard=缺角仪表盘。20260922-chenweihua */
export type ProgressType = 'line' | 'circle' | 'dashboard';
export type ImageFit = 'cover' | 'contain' | 'fill';
export type AvatarStatus = 'none' | 'online' | 'busy' | 'offline';
/** 头像外形。circle 隐藏外观圆角；square 显示。20260922-chenweihua */
export type AvatarShape = 'circle' | 'square';
export type AvatarSize = ControlSize;

const HIDE_RADIUS = new Set(['line', 'divider', 'pen', 'connector', 'ellipse', 'avatar', 'switch', 'text']);
const HIDE_FILL = new Set(['line', 'divider', 'pen', 'connector', 'text', 'checkbox', 'radio', 'switch', 'icon']);

/** 右栏圆角行。流程图形状除圆角矩形外都不显示；头像仅圆形隐藏。20260922-chenweihua */
export function hidesRadius(type: string, props?: Record<string, unknown> | null): boolean {
  if (type === 'avatar') return readAvatarShape(props?.shape) === 'circle';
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

/** 分割线朴素样式：文字无底、断缝更干净。20260922-chenweihua */
export function readDividerPlain(value: unknown): boolean {
  return readBool(value, false);
}

/**
 * 分割线文字左右留白比例 0–0.5。
 * 相对节点主轴长度；0 时用默认 8px 间隙。20260922-chenweihua
 */
export function readDividerOrientationMargin(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(0.5, Math.max(0, Math.round(n * 100) / 100));
}

/** 多边形首顶点旋转角 0–360（度）。20260922-chenweihua */
export function readPolygonRotate(value: unknown): number {
  return clampInt(value, 0, 0, 360);
}

/** 画框名条。仅编辑态。20260922-chenweihua */
export function readFrameShowLabel(value: unknown): boolean {
  return readBool(value, false);
}

/** 便签/评论作者一行。空不画。20260922-chenweihua */
export function readAuthor(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 64);
}

/** 流程图箭头方向。缺省右。20260922-chenweihua */
export type ArrowDirection = 'right' | 'left' | 'up' | 'down';

export function readArrowDirection(value: unknown): ArrowDirection {
  if (value === 'left' || value === 'up' || value === 'down') return value;
  return 'right';
}

/** 图片焦点 0–100%。仅 fit=填充时写入 object-position。20260922-chenweihua */
export function readImagePositionAxis(value: unknown, fallback = 50): number {
  return clampInt(value, fallback, 0, 100);
}

export function imageObjectPosition(x: number, y: number): string {
  return `${x}% ${y}%`;
}

/** 直线描边宽快捷档。20260922-chenweihua */
export const LINE_STROKE_PRESETS = [1, 2, 4] as const;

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

/** 椭圆扇形内径比 0–0.95；缺省 0=实心扇。20260924-chenweihua（D3.15） */
export function readEllipseInnerRatio(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(0.95, Math.max(0, Math.round(n * 100) / 100));
}

/** 椭圆弧角度 0–360。20260924-chenweihua（D3.15） */
export function readEllipseAngle(value: unknown, fallback = 0): number {
  return clampInt(value, fallback, 0, 360);
}

/**
 * 椭圆/圆形弧参数。未写过角/内径 → legacy 整椭圆。
 * 20260924-chenweihua（D3.15）
 */
export function readEllipseArc(props: Record<string, unknown> | undefined): {
  legacy: boolean;
  startAngle: number;
  endAngle: number;
  innerRatio: number;
} {
  const hasStart = props != null && Object.hasOwn(props, 'startAngle');
  const hasEnd = props != null && Object.hasOwn(props, 'endAngle');
  const hasInner = props != null && Object.hasOwn(props, 'innerRatio');
  if (!hasStart && !hasEnd && !hasInner) {
    return { legacy: true, startAngle: 0, endAngle: 360, innerRatio: 0 };
  }
  return {
    legacy: false,
    startAngle: readEllipseAngle(hasStart ? props?.startAngle : 0, 0),
    endAngle: readEllipseAngle(hasEnd ? props?.endAngle : 360, 360),
    innerRatio: readEllipseInnerRatio(hasInner ? props?.innerRatio : 0)
  };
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

/** 进度形态。缺省线；非法回 line。20260922-chenweihua */
export function readProgressType(value: unknown): ProgressType {
  if (value === 'circle' || value === 'dashboard') return value;
  return 'line';
}

/** 进度条/环描边宽。缺省 8，钳 2–24。20260922-chenweihua */
export function readProgressStrokeWidth(value: unknown): number {
  return clampInt(value, 8, 2, 24);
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

/** 表单前缀/后缀示意文案或图标名。空不占位。20260922-chenweihua */
export function readFormAffix(value: unknown): string {
  return readSingleLine(value, '', 200);
}

/** 多选回显最多 N 项，其余 +k；0=不限制。20260922-chenweihua */
export function readMaxTagCount(value: unknown): number {
  return clampInt(value, 0, 0, 20);
}

/** 单选外观：默认圆点 / 按钮组。20260922-chenweihua */
export type RadioOptionType = 'default' | 'button';
export function readRadioOptionType(value: unknown): RadioOptionType {
  return value === 'button' ? 'button' : 'default';
}

/** 单选/复选控件尺寸。20260922-chenweihua */
export type CheckControlSize = 'sm' | 'md';
export function readCheckControlSize(value: unknown): CheckControlSize {
  return value === 'sm' ? 'sm' : 'md';
}

export const CHECK_CONTROL_SIZE: Record<CheckControlSize, { mark: number; font: number }> = {
  sm: { mark: 14, font: 12 },
  md: { mark: 16, font: 14 }
};

/** 扁平选项上限（下拉叶子 / 单选复选共用 / 自定义树）。 */
export const SELECT_OPTION_MAX = 20;
/** 菜单/接口导入节点上限。 */
export const OPTION_TREE_IMPORT_MAX = 100;
/** 下拉嵌套最大深度（根为第 1 层）。 */
export const SELECT_OPTION_MAX_DEPTH = 3;

/** 选项树节点。icon 为 URL / FA class / iconify 等原样。20260922-chenweihua */
export interface SelectOptionItem {
  text: string;
  icon?: string;
  children?: SelectOptionItem[];
}

/** 选项来源。custom=手写；menu=菜单管理套件；api=接口。 */
export type OptionSourceKind = 'custom' | 'menu' | 'api';

export function readOptionSource(value: unknown): OptionSourceKind {
  if (value === 'menu' || value === 'api') return value;
  return 'custom';
}

export function readMenuTypeId(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 64);
}

export function readOptionApiUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 2000);
}

export function readOptionApiMethod(value: unknown): 'GET' | 'POST' {
  return value === 'POST' ? 'POST' : 'GET';
}

function readOptionIcon(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim().slice(0, 500);
  return text || undefined;
}

function withIcon(node: SelectOptionItem, icon?: string): SelectOptionItem {
  return icon ? { ...node, icon } : node;
}

/** 下拉选项外观配色（列表未展开时画布只用字色）。20260922-chenweihua */
export interface SelectOptionAppearance {
  listBg: string;
  hoverBg: string;
  color: string;
  activeColor: string;
}

export const DEFAULT_OPTION_APPEARANCE: SelectOptionAppearance = {
  listBg: '#FFFFFF',
  hoverBg: '#F5F5F5',
  color: '#1F292E',
  activeColor: '#1684FC'
};

/** 扁平选项：去空、截断、最多 20 项。兼容旧稿 string[]。 */
export function readOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return ['选项一', '选项二'];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item === 'string') {
      const text = item.trim().slice(0, 200);
      if (!text) continue;
      next.push(text);
    } else if (item && typeof item === 'object' && typeof (item as SelectOptionItem).text === 'string') {
      const text = (item as SelectOptionItem).text.trim().slice(0, 200);
      if (text) next.push(text);
    }
    if (next.length >= SELECT_OPTION_MAX) break;
  }
  return next;
}

/** 写入前校验：第 21 项拒绝。返回 null 表示拒绝。 */
export function clampOptionsWrite(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > SELECT_OPTION_MAX) return null;
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const text = item.trim().slice(0, 200);
    if (!text) return null;
    next.push(text);
  }
  return next;
}

/**
 * 读选项树。string[] 升成叶子；对象带 children/icon 保留。
 * fallback 缺省为下拉两项。20260922-chenweihua
 */
export function readSelectOptionTree(
  value: unknown,
  fallback: SelectOptionItem[] = [{ text: '选项一' }, { text: '选项二' }],
  maxNodes = SELECT_OPTION_MAX
): SelectOptionItem[] {
  if (!Array.isArray(value) || value.length === 0) return fallback.map(item => ({ ...item }));
  let remain = maxNodes;
  const walk = (raw: unknown, depth: number): SelectOptionItem | null => {
    if (remain <= 0 || depth > SELECT_OPTION_MAX_DEPTH) return null;
    if (typeof raw === 'string') {
      const text = raw.trim().slice(0, 200);
      if (!text) return null;
      remain -= 1;
      return { text };
    }
    if (!raw || typeof raw !== 'object') return null;
    const record = raw as Record<string, unknown>;
    const text =
      typeof record.text === 'string' && record.text.trim()
        ? record.text.trim().slice(0, 200)
        : typeof record.label === 'string' && record.label.trim()
          ? record.label.trim().slice(0, 200)
          : typeof record.name === 'string' && record.name.trim()
            ? record.name.trim().slice(0, 200)
            : '';
    if (!text) return null;
    remain -= 1;
    const icon = readOptionIcon(record.icon);
    const kidsRaw = record.children;
    if (!Array.isArray(kidsRaw) || kidsRaw.length === 0 || depth >= SELECT_OPTION_MAX_DEPTH) {
      return withIcon({ text }, icon);
    }
    const children: SelectOptionItem[] = [];
    for (const child of kidsRaw) {
      const next = walk(child, depth + 1);
      if (next) children.push(next);
      if (remain <= 0) break;
    }
    return withIcon(children.length > 0 ? { text, children } : { text }, icon);
  };
  const tree: SelectOptionItem[] = [];
  for (const item of value) {
    const node = walk(item, 1);
    if (node) tree.push(node);
    if (remain <= 0) break;
  }
  return tree.length > 0 ? tree : fallback.map(item => ({ ...item }));
}

/** 导航/页签 items 树；兼容旧 string[]。 */
export function readListItemTree(value: unknown, fallback: SelectOptionItem[]): SelectOptionItem[] {
  return readSelectOptionTree(value, fallback, SELECT_OPTION_MAX);
}

/** 统计树节点数（含分组）。 */
export function countSelectOptionNodes(tree: SelectOptionItem[]): number {
  let total = 0;
  const walk = (nodes: SelectOptionItem[]) => {
    for (const node of nodes) {
      total += 1;
      if (node.children?.length) walk(node.children);
    }
  };
  walk(tree);
  return total;
}

/** 叶子列表（可被选中的项）与路径。分组节点不进列表。 */
export function flattenSelectLeaves(tree: SelectOptionItem[]): { text: string; path: number[] }[] {
  const leaves: { text: string; path: number[] }[] = [];
  const walk = (nodes: SelectOptionItem[], path: number[]) => {
    nodes.forEach((node, index) => {
      const next = [...path, index];
      if (node.children?.length) walk(node.children, next);
      else leaves.push({ text: node.text, path: next });
    });
  };
  walk(tree, []);
  return leaves;
}

/**
 * 写入选项树。maxNodes 默认 20；菜单导入可传更大。
 * 20260922-chenweihua
 */
export function clampSelectOptionTreeWrite(value: unknown, maxNodes = SELECT_OPTION_MAX): SelectOptionItem[] | null {
  if (!Array.isArray(value)) return null;
  let remain = maxNodes;
  const walk = (raw: unknown, depth: number): SelectOptionItem | null => {
    if (remain <= 0 || depth > SELECT_OPTION_MAX_DEPTH) return null;
    if (typeof raw === 'string') {
      const text = raw.trim().slice(0, 200);
      if (!text) return null;
      remain -= 1;
      return { text };
    }
    if (!raw || typeof raw !== 'object') return null;
    const record = raw as Record<string, unknown>;
    const text =
      typeof record.text === 'string'
        ? record.text.trim().slice(0, 200)
        : typeof record.name === 'string'
          ? record.name.trim().slice(0, 200)
          : '';
    if (!text) return null;
    remain -= 1;
    const icon = readOptionIcon(record.icon);
    const kidsRaw = record.children;
    if (!Array.isArray(kidsRaw) || kidsRaw.length === 0 || depth >= SELECT_OPTION_MAX_DEPTH) {
      return withIcon({ text }, icon);
    }
    const children: SelectOptionItem[] = [];
    for (const child of kidsRaw) {
      const next = walk(child, depth + 1);
      if (!next) return null;
      children.push(next);
    }
    return withIcon(children.length > 0 ? { text, children } : { text }, icon);
  };
  const tree: SelectOptionItem[] = [];
  for (const item of value) {
    const node = walk(item, 1);
    if (!node) return null;
    tree.push(node);
  }
  if (tree.length === 0) return null;
  return tree;
}

/** 菜单管理树 → 选项树。仅取 name/title + icon + children。 */
export function menuNodesToOptionTree(
  nodes: ReadonlyArray<{ name?: string; title?: string; icon?: string; children?: unknown[] }>,
  maxNodes = OPTION_TREE_IMPORT_MAX
): SelectOptionItem[] {
  let remain = maxNodes;
  const walk = (
    list: ReadonlyArray<{ name?: string; title?: string; icon?: string; children?: unknown[] }>,
    depth: number
  ): SelectOptionItem[] => {
    const out: SelectOptionItem[] = [];
    for (const node of list) {
      if (remain <= 0 || depth > SELECT_OPTION_MAX_DEPTH) break;
      const text = String(node.name || node.title || '')
        .trim()
        .slice(0, 200);
      if (!text) continue;
      remain -= 1;
      const icon = readOptionIcon(node.icon);
      const rawKids = Array.isArray(node.children) ? node.children : [];
      const children =
        rawKids.length && depth < SELECT_OPTION_MAX_DEPTH ? walk(rawKids as typeof list, depth + 1) : undefined;
      out.push(withIcon(children?.length ? { text, children } : { text }, icon));
    }
    return out;
  };
  return walk(nodes, 1);
}

/** 接口载荷规范成选项树。 */
export function normalizeOptionPayload(payload: unknown, maxNodes = OPTION_TREE_IMPORT_MAX): SelectOptionItem[] {
  let raw: unknown = payload;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const rec = raw as Record<string, unknown>;
    if (Array.isArray(rec.list)) raw = rec.list;
    else if (Array.isArray(rec.items)) raw = rec.items;
    else if (Array.isArray(rec.options)) raw = rec.options;
    else if (Array.isArray(rec.menuList)) raw = rec.menuList;
    else if (Array.isArray(rec.data)) raw = rec.data;
  }
  const tree = readSelectOptionTree(raw, [], maxNodes);
  return tree;
}

/**
 * 图标渲染形态的返回类型。冻结为只读，缓存里复用同一实例也不会被调用方改写。
 * 20261006-chenweihua
 */
export type OptionIconRender = { kind: 'none' } | { kind: 'img'; src: string } | { kind: 'class'; className: string };

const ICON_NONE: OptionIconRender = Object.freeze({ kind: 'none' });

/**
 * 图标形态查表缓存。
 *
 * 为什么需要：列表类节点在画布里按条目逐个求形态，同一条目模板内还会问4 次
 * （v-if / :src / v-else-if / :class）。不缓存时每次都新建一个对象字面量，
 * 50 项列表一次重渲染就是 200 次调用 + 200 个短命对象，300 个列表节点可见时
 * 放大到 3 万次分配。返回同一实例后 Vue 的静态比较也能直接命中。
 *
 * 为什么要有界：入参是图标字符串，理论上可被动态构造（远程图标地址带随机参数等），
 * 无界缓存会变成内存泄漏。故设上限，超限后整体丢弃重建 —— 图标形态集合在一次
 * 会话里是稳定的，丢弃后马上会被同一批热门图标填回来，抖动可以忽略。
 * 20261006-chenweihua
 */
const ICON_RENDER_CACHE = new Map<string, OptionIconRender>();
const ICON_RENDER_CACHE_MAX = 512;

/** 图标渲染形态：画布用 img 或 class，避免重组件。 */
export function optionIconRender(icon: string | undefined): OptionIconRender {
  const s = icon?.trim();
  if (!s) return ICON_NONE;
  const cached = ICON_RENDER_CACHE.get(s);
  if (cached) return cached;
  const result: OptionIconRender = /^(https?:|data:|blob:)/i.test(s)
    ? Object.freeze({ kind: 'img', src: s })
    : Object.freeze({ kind: 'class', className: s });
  if (ICON_RENDER_CACHE.size >= ICON_RENDER_CACHE_MAX) ICON_RENDER_CACHE.clear();
  ICON_RENDER_CACHE.set(s, result);
  return result;
}

/** 按路径取节点。 */
export function getSelectOptionAt(tree: SelectOptionItem[], path: number[]): SelectOptionItem | null {
  let nodes = tree;
  let cur: SelectOptionItem | null = null;
  for (const index of path) {
    cur = nodes[index] ?? null;
    if (!cur) return null;
    nodes = cur.children ?? [];
  }
  return cur;
}

/** 不可变更新路径上的节点；mapper 返回 null 表示删除该项。 */
export function mapSelectOptionAt(
  tree: SelectOptionItem[],
  path: number[],
  mapper: (node: SelectOptionItem) => SelectOptionItem | null
): SelectOptionItem[] {
  if (path.length === 0) return tree;
  const [head, ...rest] = path;
  const next: SelectOptionItem[] = [];
  tree.forEach((node, index) => {
    if (index !== head) {
      next.push(node);
      return;
    }
    if (rest.length === 0) {
      const mapped = mapper(node);
      if (mapped) next.push(mapped);
      return;
    }
    const children = mapSelectOptionAt(node.children ?? [], rest, mapper);
    next.push(children.length > 0 ? { ...node, children } : { text: node.text });
  });
  return next;
}

export function readSelectIndex(value: unknown, length: number): number {
  if (length <= 0) return -1;
  if (value === -1) return -1;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(length - 1, Math.max(0, Math.round(n)));
}

/** 多选叶子下标。去重、排序、钳到合法范围。20260922-chenweihua */
export function readSelectIndices(value: unknown, length: number): number[] {
  if (length <= 0) return [];
  if (!Array.isArray(value)) return [];
  const seen = new Set<number>();
  const next: number[] = [];
  for (const item of value) {
    const n = typeof item === 'number' ? item : Number(item);
    if (!Number.isFinite(n)) continue;
    const index = Math.min(length - 1, Math.max(0, Math.round(n)));
    if (seen.has(index)) continue;
    seen.add(index);
    next.push(index);
  }
  return next.sort((a, b) => a - b);
}

export function clampSelectIndicesWrite(value: unknown, length: number): number[] | null {
  if (!Array.isArray(value) || length <= 0) return null;
  const next = readSelectIndices(value, length);
  return next;
}

export function selectDisplayText(
  options: string[],
  index: number,
  placeholder: string
): { text: string; placeholder: boolean } {
  if (options.length === 0 || index < 0) return { text: placeholder || '请选择', placeholder: true };
  return { text: options[index] ?? (placeholder || '请选择'), placeholder: false };
}

/** 下拉回显文案。多选时用顿号拼接已选叶子。20260922-chenweihua */
export function selectDisplayFromProps(
  props: Record<string, unknown> | undefined,
  placeholder: string
): { text: string; placeholder: boolean; color: string } {
  const tree = readSelectOptionTree(props?.options);
  const leaves = flattenSelectLeaves(tree);
  const labels = leaves.map(item => item.text);
  const appearance = readSelectOptionAppearance(props);
  const multiple = readBool(props?.multiple, false);
  if (multiple) {
    const indices = readSelectIndices(props?.indices, labels.length);
    if (indices.length === 0) {
      return { text: placeholder || '请选择', placeholder: true, color: appearance.color };
    }
    const texts = indices.map(i => labels[i]).filter(Boolean) as string[];
    const maxTag = readMaxTagCount(props?.maxTagCount);
    let text = texts.join('、');
    if (maxTag > 0 && texts.length > maxTag) {
      text = `${texts.slice(0, maxTag).join('、')}+${texts.length - maxTag}`;
    }
    return {
      text,
      placeholder: false,
      color: appearance.activeColor
    };
  }
  const index = readSelectIndex(props?.index, labels.length);
  const shown = selectDisplayText(labels, index, placeholder);
  return {
    text: shown.text,
    placeholder: shown.placeholder,
    color: shown.placeholder ? appearance.color : appearance.activeColor
  };
}

/** 读选项外观四色。非法色回默认。20260922-chenweihua */
export function readSelectOptionAppearance(props: Record<string, unknown> | undefined): SelectOptionAppearance {
  return {
    listBg: readCssColor(props?.optionListBg, DEFAULT_OPTION_APPEARANCE.listBg),
    hoverBg: readCssColor(props?.optionHoverBg, DEFAULT_OPTION_APPEARANCE.hoverBg),
    color: readCssColor(props?.optionColor, DEFAULT_OPTION_APPEARANCE.color),
    activeColor: readCssColor(props?.optionActiveColor, DEFAULT_OPTION_APPEARANCE.activeColor)
  };
}

function readCssColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const text = value.trim();
  if (!text || text.length > 64) return fallback;
  return text;
}

/** 单选/复选排列。20260922-chenweihua */
export type CheckDirection = 'h' | 'v';

export function readCheckDirection(value: unknown): CheckDirection {
  return value === 'v' ? 'v' : 'h';
}

/** 选项间距（世界像素）。缺省 16，上限 200。 */
export function readCheckGap(value: unknown): number {
  return clampInt(value, 16, 0, 200);
}

/** 勾选项行高（勾 16 + 字行）。 */
const CHECK_ITEM_H = 22;
const CHECK_PAD_V = 4;
const CHECK_PAD_H = 8;
/** 估算单项宽：勾 + 间距 + 约三字文案。 */
const CHECK_ITEM_W_EST = 72;

/**
 * 按选项数与排列估算包围盒，避免纵排被节点矮框裁切。
 * 横排优先单行；当前宽不够则按换行算高。20260922-chenweihua
 */
export function measureCheckGroupBox(
  count: number,
  direction: CheckDirection,
  gap: number,
  currentWidth: number
): { width: number; height: number } {
  const n = Math.max(1, Math.round(count));
  const g = Math.max(0, gap);
  if (direction === 'v') {
    return {
      width: Math.max(80, Math.round(currentWidth)),
      height: CHECK_PAD_V + n * CHECK_ITEM_H + (n - 1) * g
    };
  }
  const width = Math.max(80, Math.round(currentWidth));
  const inner = Math.max(1, width - CHECK_PAD_H);
  const stride = CHECK_ITEM_W_EST + g;
  const perRow = Math.max(1, Math.floor((inner + g) / stride));
  const rows = Math.ceil(n / perRow);
  return {
    width,
    height: CHECK_PAD_V + rows * CHECK_ITEM_H + (rows - 1) * Math.min(g, 8)
  };
}

/**
 * 单选/复选选项列表。
 * 有 options 用列表；旧稿只有 text 时回退成一项，打开旧文档不强制回写。
 * 20260922-chenweihua
 */
export function readCheckOptions(props: Record<string, unknown> | undefined): string[] {
  if (Array.isArray(props?.options)) {
    const next = readOptions(props.options);
    if (next.length > 0) return next;
  }
  const raw = props?.text;
  const text = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 200) : '选项';
  return [text];
}

/** 单选当前项。有 options/index 用 index；旧稿用 checked 布尔。 */
export function readRadioIndex(props: Record<string, unknown> | undefined, length: number): number {
  if (length <= 0) return -1;
  if (Array.isArray(props?.options) || 'index' in (props ?? {})) {
    return readSelectIndex(props?.index, length);
  }
  return readBool(props?.checked, false) ? 0 : -1;
}

/**
 * 复选各选项勾选态，长度与 options 对齐。
 * checked 为数组时按项读；旧稿布尔只作用在第 0 项。
 */
export function readCheckboxFlags(props: Record<string, unknown> | undefined, length: number): boolean[] {
  const flags = Array.from({ length }, () => false);
  if (length <= 0) return flags;
  if (Array.isArray(props?.checked)) {
    for (let i = 0; i < length; i += 1) flags[i] = props.checked[i] === true;
    return flags;
  }
  flags[0] = readBool(props?.checked, false);
  return flags;
}

/** 写入复选勾选列表；长度必须与选项一致。 */
export function clampCheckboxFlagsWrite(value: unknown, length: number): boolean[] | null {
  if (length <= 0 || length > 20) return null;
  if (!Array.isArray(value) || value.length !== length) return null;
  return value.map(item => item === true);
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
 * 后端统一附件相对路径（与 im/media-url STATIC_MODULES 对齐的核心子集）。
 * Studio 只认这些前缀，拒绝任意相对路径以免 XSS/错链。20260922-chenweihua
 */
const STUDIO_MEDIA_ROOTS = [
  'filemanager',
  'im',
  'files',
  'upload',
  'avatar',
  'common',
  'carousel',
  'form',
  'onlineform'
] as const;

function isStudioMediaPath(pathname: string): boolean {
  const path = pathname.split('?')[0] ?? '';
  return STUDIO_MEDIA_ROOTS.some(root => path === `/${root}` || path.startsWith(`/${root}/`));
}

/**
 * 图片地址：http(s) / 统一附件相对路径 / 历史 data:image。
 * 非法/超长当空。头像不走这里。
 * 20260920-chenweihua；20260922：接统一附件上传（common / filemanager 等，P1-T26-15）。
 */
export function readImageSrc(value: unknown): string {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  if (!text) return '';
  if (/^https?:\/\//i.test(text)) return text.length <= 2000 ? text : '';
  if (/^data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,/i.test(text) && text.length <= IMAGE_DATA_URL_MAX) {
    return text;
  }
  // /dev-api/filemanager/... 或 /filemanager/...
  const bare = text.replace(/^\/(dev-api|prod-api|test-api|api)(?=\/)/, '').slice(0, 2000);
  if (bare.startsWith('/') && isStudioMediaPath(bare) && text.length <= 2000) {
    return text.length <= 2000 ? text : '';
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

/** 头像外形。缺省圆。20260922-chenweihua */
export function readAvatarShape(value: unknown): AvatarShape {
  return value === 'square' ? 'square' : 'circle';
}

/** 头像尺寸档。边长见 AVATAR_SIZE。20260922-chenweihua */
export function readAvatarSize(value: unknown): AvatarSize {
  if (value === 'sm' || value === 'lg') return value;
  return 'md';
}

/** 头像尺寸档 → 默认边长（世界 px）。20260922-chenweihua */
export const AVATAR_SIZE: Record<AvatarSize, number> = {
  sm: 24,
  md: 40,
  lg: 64
};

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

export type ButtonTone = 'primary' | 'secondary' | 'dashed' | 'text' | 'danger';
/** 按钮外形。round=高度一半圆角；circle=正圆。20260922-chenweihua */
export type ButtonShape = 'default' | 'round' | 'circle';
export type ButtonIconPlacement = 'left' | 'right';
export type BadgeVariant = 'text' | 'count' | 'dot';
/** 徽章数据来源。sql 只绑后端命名数据集，浏览器不写裸 SQL。20260920-chenweihua */
export type BadgeDataKind = 'manual' | 'api' | 'sql';
export type BadgeApiMethod = 'GET' | 'POST';
/** 徽章/标签色档。点选套色，其后手改外观组以手改为准。20260922-chenweihua */
export type StatusPreset = 'default' | 'success' | 'warning' | 'error' | 'processing';
export type TagMode = 'normal' | 'segmented' | 'tabs';
/** 标签尺寸。缺省中。20260922-chenweihua */
export type TagSize = 'sm' | 'md';

export interface TagItem {
  text: string;
  closable: boolean;
}

/** 标签字号与水平内边距。20260922-chenweihua */
export const TAG_SIZE: Record<TagSize, { fontSize: number; padH: number }> = {
  sm: { fontSize: 12, padH: 6 },
  md: { fontSize: 14, padH: 8 }
};

/**
 * 色档出厂配色（徽章偏实心；标签也复用这套 fill/color）。
 * 20260922-chenweihua
 */
export function statusPresetChrome(preset: StatusPreset): {
  fill: { type: 'solid'; color: string; opacity: number };
  color: string;
} {
  if (preset === 'success') {
    return { fill: { type: 'solid', color: '#16a34a', opacity: 1 }, color: '#ffffff' };
  }
  if (preset === 'warning') {
    return { fill: { type: 'solid', color: '#d97706', opacity: 1 }, color: '#ffffff' };
  }
  if (preset === 'error') {
    return { fill: { type: 'solid', color: '#dc2626', opacity: 1 }, color: '#ffffff' };
  }
  if (preset === 'processing') {
    return { fill: { type: 'solid', color: '#2563eb', opacity: 1 }, color: '#ffffff' };
  }
  return { fill: { type: 'solid', color: '#ef4444', opacity: 1 }, color: '#ffffff' };
}

/** 标签预设：默认保持一期浅蓝底深蓝字；其它档同徽章色。20260922-chenweihua */
export function tagPresetChrome(preset: StatusPreset): {
  fill: { type: 'solid'; color: string; opacity: number };
  color: string;
} {
  if (preset === 'default') {
    return { fill: { type: 'solid', color: '#dbeafe', opacity: 1 }, color: '#1d4ed8' };
  }
  return statusPresetChrome(preset);
}

export function readStatusPreset(value: unknown): StatusPreset {
  if (value === 'success' || value === 'warning' || value === 'error' || value === 'processing') return value;
  return 'default';
}

/** 徽章相对中心偏移，-40–40。20260922-chenweihua */
export function readBadgeOffset(value: unknown): number {
  return clampInt(value, 0, -40, 40);
}

/** 图标描边粗细 1–3，缺省 2。20260922-chenweihua */
export function readIconStrokeWidth(value: unknown): number {
  return clampInt(value, 2, 1, 3);
}

/** 标签尺寸。20260922-chenweihua */
export function readTagSize(value: unknown): TagSize {
  return value === 'sm' ? 'sm' : 'md';
}

/** 标签描边样式。开：透明底 + 描边。20260922-chenweihua */
export function readTagBordered(value: unknown): boolean {
  return readBool(value, false);
}

/** 连线中点标签。空不画。20260922-chenweihua */
export function readConnectorLabel(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, 200);
}

export function readButtonTone(value: unknown): ButtonTone {
  if (value === 'secondary' || value === 'dashed' || value === 'text' || value === 'danger') return value;
  return 'primary';
}

export function readButtonShape(value: unknown): ButtonShape {
  if (value === 'round' || value === 'circle') return value;
  return 'default';
}

export function readButtonIconPlacement(value: unknown): ButtonIconPlacement {
  return value === 'right' ? 'right' : 'left';
}

/** 按钮图标。空或清单外都当无。 */
export function readButtonIcon(value: unknown): string {
  if (typeof value !== 'string' || !value || value === 'none') return '';
  return findIcon(value) ? value : '';
}

/** 开关轨道内文案，最多 4 字。空不画。20260922-chenweihua */
export function readSwitchLabel(value: unknown): string {
  if (typeof value !== 'string') return '';
  return [...value.trim()].slice(0, 4).join('');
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
 * ghost 由调用方在套色后再叠加透明底。20260922-chenweihua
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
  if (tone === 'dashed') {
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

/**
 * 幽灵按钮：透明底 + 描边/字色取 tone 主色。
 * 在 buttonToneChrome 之上套用；text tone 无描边则只用字色。20260922-chenweihua
 */
export function buttonGhostChrome(tone: ButtonTone): {
  fill: { type: 'none' };
  color: string;
  stroke: { color: string; width: number } | null;
} {
  const base = buttonToneChrome(tone);
  const accent = tone === 'danger' ? '#dc2626' : tone === 'text' || tone === 'primary' ? '#2563eb' : '#9ca3af';
  return {
    fill: { type: 'none' },
    color: accent,
    stroke: tone === 'text' ? null : { color: accent, width: 1 }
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
export type TabsVariant = 'line' | 'card' | 'pill' | 'segment' | 'text';
/** 页签条位置。20260922-chenweihua */
export type TabsPosition = 'top' | 'left';
/** 页签尺寸档。20260922-chenweihua */
export type TabsSize = 'sm' | 'md' | 'lg';
/** 导航排布。20260922-chenweihua */
export type NavMode = 'horizontal' | 'vertical';
/** 导航深浅色。20260922-chenweihua */
export type NavTheme = 'light' | 'dark';
/** 弹窗宽度预设。自定义不改节点宽。20260922-chenweihua */
export type ModalWidthPreset = 'sm' | 'md' | 'lg' | 'custom';

/** 页签字号/内边距。20260922-chenweihua */
export const TABS_SIZE: Record<TabsSize, { fontSize: number; padH: number }> = {
  sm: { fontSize: 12, padH: 10 },
  md: { fontSize: 14, padH: 14 },
  lg: { fontSize: 16, padH: 18 }
};

/** 弹窗宽度档（世界 px）。20260922-chenweihua */
export const MODAL_WIDTH: Record<'sm' | 'md' | 'lg', number> = {
  sm: 360,
  md: 520,
  lg: 720
};

/** 卡片封面默认高度。20260922-chenweihua */
export const CARD_COVER_HEIGHT = 120;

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
  if (value === 'card' || value === 'pill' || value === 'segment' || value === 'text') return value;
  return 'line';
}

/** 页签位置：上 / 左。缺省=上。20260922-chenweihua */
export function readTabsPosition(value: unknown): TabsPosition {
  return value === 'left' ? 'left' : 'top';
}

/** 页签尺寸。缺省=中。20260922-chenweihua */
export function readTabsSize(value: unknown): TabsSize {
  if (value === 'sm' || value === 'lg') return value;
  return 'md';
}

/** 页签项居中（仅顶部条）。20260922-chenweihua */
export function readTabsCentered(value: unknown): boolean {
  return readBool(value, false);
}

/** 导航项固定宽度（世界 px）。拉大节点不跟着均分。20260922-chenweihua */
export function readNavItemWidth(value: unknown): number {
  return clampInt(value, 96, 40, 400);
}

/** 导航横向/纵向。缺省=横向。20260922-chenweihua */
export function readNavMode(value: unknown): NavMode {
  return value === 'vertical' ? 'vertical' : 'horizontal';
}

/** 导航浅/深。缺省=浅。20260922-chenweihua */
export function readNavTheme(value: unknown): NavTheme {
  return value === 'dark' ? 'dark' : 'light';
}

/** 导航折叠示意。开：只画图标或首字，宽 48。20260922-chenweihua */
export function readNavCollapsed(value: unknown): boolean {
  return readBool(value, false);
}

export function readModalTitle(value: unknown): string {
  if (typeof value !== 'string') return '弹窗标题';
  return value.trim().slice(0, 200);
}

/** 弹窗底栏开关。缺省关，旧稿无底栏。20260922-chenweihua */
export function readModalShowFooter(value: unknown): boolean {
  return readBool(value, false);
}

/** 取消按钮文案。空回退「取消」。20260922-chenweihua */
export function readModalCancelText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '取消';
  return value.trim().slice(0, 200);
}

/** 确定按钮文案。空回退「确定」。20260922-chenweihua */
export function readModalOkText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '确定';
  return value.trim().slice(0, 200);
}

/** 弹窗垂直居中意图。真正改 top 在面板一次写入。20260922-chenweihua */
export function readModalCentered(value: unknown): boolean {
  return readBool(value, false);
}

/** 弹窗宽度预设。缺省=自定义（不改宽）。20260922-chenweihua */
export function readModalWidthPreset(value: unknown): ModalWidthPreset {
  if (value === 'sm' || value === 'md' || value === 'lg') return value;
  return 'custom';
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

/** 卡片封面 URL。非法当空。20260922-chenweihua */
export function readCardCover(value: unknown): string {
  return readImageSrc(value);
}

/** 卡片描边。缺省开。20260922-chenweihua */
export function readCardBordered(value: unknown): boolean {
  return readBool(value, true);
}

/** 卡片悬停阴影档（静态升一档，非真悬停）。20260922-chenweihua */
export function readCardHoverable(value: unknown): boolean {
  return readBool(value, false);
}

/** 卡片底栏操作文案。最多 4；空合法。20260922-chenweihua */
export function readCardActions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = item.trim().slice(0, 200);
    if (!text) continue;
    next.push(text);
    if (next.length >= 4) break;
  }
  return next;
}

/** 写入操作栏。空列表合法；超 4 拒绝。20260922-chenweihua */
export function clampCardActionsWrite(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  if (value.length > 4) return null;
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const text = item.trim().slice(0, 200);
    if (!text) continue;
    next.push(text);
  }
  return next;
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

// —— P2-T33-02 低代码物料读取 ——

/** 滑块值。20260923-chenweihua */
export function readSliderValue(value: unknown, min = 0, max = 100): number {
  return clampInt(value, Math.round((min + max) / 2), min, max);
}

export function readSliderMin(value: unknown): number {
  return clampInt(value, 0, -1e6, 1e6);
}

export function readSliderMax(value: unknown): number {
  return clampInt(value, 100, -1e6, 1e6);
}

/** 评分 0..count。20260923-chenweihua */
export function readRateValue(value: unknown, count = 5): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(count, Math.max(0, n));
}

export function readRateCount(value: unknown): number {
  return clampInt(value, 5, 1, 10);
}

/** 步骤条。20260923-chenweihua */
export function readStepsItems(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0) return ['步骤一', '步骤二', '步骤三'];
  return value
    .map(v => (typeof v === 'string' ? v : String(v ?? '')))
    .filter(Boolean)
    .slice(0, 20);
}

export function readStepsCurrent(value: unknown, len: number): number {
  return clampInt(value, 0, 0, Math.max(0, len - 1));
}

/** 抽屉 placement。20260923-chenweihua */
export function readDrawerPlacement(value: unknown): 'left' | 'right' | 'top' | 'bottom' {
  if (value === 'left' || value === 'top' || value === 'bottom') return value;
  return 'right';
}

/** 折叠项。20260923-chenweihua */
export function readCollapseItems(value: unknown): { title: string; content: string }[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [
      { title: '面板一', content: '内容一' },
      { title: '面板二', content: '内容二' }
    ];
  }
  return value.slice(0, 20).map((row, i) => {
    if (row && typeof row === 'object') {
      const o = row as { title?: unknown; content?: unknown };
      return {
        title: typeof o.title === 'string' ? o.title : `面板${i + 1}`,
        content: typeof o.content === 'string' ? o.content : ''
      };
    }
    return { title: String(row ?? `面板${i + 1}`), content: '' };
  });
}

export function readCollapseActive(value: unknown): number[] {
  if (!Array.isArray(value)) return [0];
  return value.map(v => (typeof v === 'number' ? v : Number(v))).filter(n => Number.isInteger(n) && n >= 0);
}

/** 通知类型色。20260923-chenweihua */
export function readNotifyType(value: unknown): 'info' | 'success' | 'warning' | 'error' {
  if (value === 'success' || value === 'warning' || value === 'error') return value;
  return 'info';
}

/** 树/级联节点。20260923-chenweihua */
export interface TreeLabelNode {
  label: string;
  children?: TreeLabelNode[];
}

export function readTreeLabelNodes(value: unknown): TreeLabelNode[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [{ label: '节点', children: [{ label: '子节点' }] }];
  }
  const walk = (row: unknown): TreeLabelNode | null => {
    if (typeof row === 'string') return { label: row };
    if (!row || typeof row !== 'object') return null;
    const o = row as { label?: unknown; children?: unknown };
    const label = typeof o.label === 'string' ? o.label : String(o.label ?? '节点');
    const children = Array.isArray(o.children)
      ? o.children
          .map(walk)
          .filter((n): n is TreeLabelNode => Boolean(n))
          .slice(0, 20)
      : undefined;
    return { label, ...(children?.length ? { children } : {}) };
  };
  return value
    .map(walk)
    .filter((n): n is TreeLabelNode => Boolean(n))
    .slice(0, 40);
}

/** 级联/树选显示值。20260923-chenweihua */
export function readPathLabels(value: unknown): string {
  if (Array.isArray(value))
    return value
      .map(v => String(v ?? ''))
      .filter(Boolean)
      .join(' / ');
  if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

/**
 * 日期组件的六种类型。20261028-chenweihua
 *
 * 单值型的 id 直接就是原生 `<input type>` 的取值（date/time/week），区间型加 `range` 后缀。
 * 这样预览态可以少一层映射表 —— 每多一层映射就多一处「面板改了类型、控件没跟着改」的隐患。
 */
export type DateType = 'date' | 'time' | 'week' | 'daterange' | 'timerange' | 'datetimerange';

/** 类型清单：面板下拉与读取器共用一份，顺序即下拉顺序。 */
export const DATE_TYPES: ReadonlyArray<{ value: DateType; label: string }> = [
  { value: 'date', label: '选择日期' },
  { value: 'time', label: '选择时间' },
  { value: 'week', label: '选择星期' },
  { value: 'daterange', label: '日期区间' },
  { value: 'timerange', label: '时间区间' },
  { value: 'datetimerange', label: '日期时间区间' }
];

/** 日期类型。缺字段与非法值一律按「选择日期」，与存量文档零迁移。 */
export function readDateType(value: unknown): DateType {
  return DATE_TYPES.some(item => item.value === value) ? (value as DateType) : 'date';
}

/**
 * 是否区间型（要渲染起止两个控件）。
 * 用后缀判定而不是枚举三个值：新增区间类型时这里不会漏改。
 */
export function isDateRangeType(type: DateType): boolean {
  return type.endsWith('range');
}

/**
 * 区间型日期在 override.text / props.value 里的存储口径：`开始,结束`。
 * date / time / week / datetime-local 的原生取值只含数字、`:` 和 `-`，绝不含逗号，
 * 所以逗号分隔是无歧义的；空段表示该侧未选。
 */
export function readDateRangeParts(value: unknown): [string, string] {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return ['', ''];
  const at = raw.indexOf(',');
  if (at < 0) return [raw, ''];
  return [raw.slice(0, at).trim(), raw.slice(at + 1).trim()];
}

/**
 * 上传格式预设 id。'' = 不限格式。
 *
 * 只存预设 id、不存扩展名串：用户不必关心具体后缀，后端也不会因为文档里写死一堆后缀、
 * 而在上限清单更新后失配。真正的「允许哪些扩展名」在 core/specific/uploadRules.ts 里统一解析。
 */
export type UploadFormat = '' | 'image' | 'document' | 'archive' | 'video' | 'audio';

/** 格式预设清单：面板下拉与读取器共用。 */
export const UPLOAD_FORMATS: ReadonlyArray<{ value: UploadFormat; label: string }> = [
  { value: '', label: '不限格式' },
  { value: 'image', label: '图片' },
  { value: 'document', label: '文档' },
  { value: 'archive', label: '压缩包' },
  { value: 'video', label: '视频' },
  { value: 'audio', label: '音频' }
];

/** 上传格式预设。缺字段与非法值按「不限格式」，即全部格式（仍排除可执行文件）。 */
export function readUploadFormat(value: unknown): UploadFormat {
  return UPLOAD_FORMATS.some(item => item.value === value) ? (value as UploadFormat) : '';
}

/** 单个附件大小上限（MB）。默认 50，钳 1–1024。20261028-chenweihua */
export function readUploadMaxSize(value: unknown): number {
  return clampInt(value, 50, 1, 1024);
}

/** 附件总数上限。0 = 不限，钳 0–100。20261028-chenweihua */
export function readUploadMaxCount(value: unknown): number {
  return clampInt(value, 0, 0, 100);
}

/** 时间轴项。20260923-chenweihua */
export function readTimelineItems(value: unknown): { title: string; time: string }[] {
  if (!Array.isArray(value) || value.length === 0) {
    return [
      { title: '事件一', time: '09:00' },
      { title: '事件二', time: '12:00' }
    ];
  }
  return value.slice(0, 30).map((row, i) => {
    if (row && typeof row === 'object') {
      const o = row as { title?: unknown; time?: unknown };
      return {
        title: typeof o.title === 'string' ? o.title : `事件${i + 1}`,
        time: typeof o.time === 'string' ? o.time : ''
      };
    }
    return { title: String(row ?? `事件${i + 1}`), time: '' };
  });
}

/** 气泡 placement。20260923-chenweihua */
export function readPopoverPlacement(value: unknown): 'top' | 'bottom' | 'left' | 'right' {
  if (value === 'bottom' || value === 'left' || value === 'right') return value;
  return 'top';
}
