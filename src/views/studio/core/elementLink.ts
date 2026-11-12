/**
 * 元素超链接的读写与解析（纯函数，无 Vue / 无 store 依赖）。
 *
 * 为什么要单独一层：面板、预览端、渲染端三个地方都要判断「这个节点有没有链接」，
 * 判定与补协议、尺寸档位换算必须只有一份实现，否则三处口径迟早漂移。
 * 20261005-chenweihua
 */

import type { ElementLink, ElementLinkOpenType, ElementLinkUnit, ElementLinkWindowSize } from '../types/link';

/** 新建链接的初值。与 design 面板默认一致：模态弹窗 + 自填 800×600 */
export const ELEMENT_LINK_DEFAULT: Readonly<ElementLink> = {
  url: '',
  openType: 'modal',
  windowSizeType: 'custom',
  windowWidth: 800,
  windowHeight: 600,
  widthUnit: 'px',
  heightUnit: 'px'
};

/** 自填宽高的取值范围，超出即夹取（design 的 ElInputNumber min/max 同口径） */
export const LINK_SIZE_MIN = 100;
export const LINK_SIZE_MAX = 2000;

/** 固定档位尺寸（px）。fullscreen 与 custom 不走本表，见 resolveLinkTarget */
const LINK_MODAL_PRESETS: Readonly<Partial<Record<ElementLinkWindowSize, { width: number; height: number }>>> = {
  small: { width: 400, height: 300 },
  medium: { width: 600, height: 450 },
  large: { width: 800, height: 600 }
};

const OPEN_TYPES: ReadonlySet<ElementLinkOpenType> = new Set(['modal', 'blank']);
const SIZE_TYPES: ReadonlySet<ElementLinkWindowSize> = new Set(['custom', 'fullscreen', 'small', 'medium', 'large']);
const UNITS: ReadonlySet<ElementLinkUnit> = new Set(['px', '%']);

/** 协议前缀：形如 `https:`、`mailto:`、`tel:`。有协议就不再补 https:// */
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

function readEnum<T extends string>(raw: unknown, allowed: ReadonlySet<T>, fallback: T): T {
  return typeof raw === 'string' && allowed.has(raw as T) ? (raw as T) : fallback;
}

/** 只接受数字与非空数字字符串，其余（null / 空串 / 布尔 / 对象）算「没填」 */
function toLinkSize(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw);
  return Number.NaN;
}

/**
 * 自填宽高的夹取。
 * 不能把原始值直接交给 Number() —— Number(null) 与 Number('') 都是 0，会被夹成下限 100，
 * 于是一个缺字段的旧数据会显示成 100px 而不是默认的 800px。
 */
export function clampLinkSize(raw: unknown, fallback: number): number {
  const value = toLinkSize(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(LINK_SIZE_MAX, Math.max(LINK_SIZE_MIN, Math.round(value)));
}

/**
 * 补全目标地址。
 * 只补「完全没写协议」的情况，因此 `www.a.com` → `https://www.a.com`，
 * 而 `https://a.com`、`mailto:a@b.com`、站内相对地址 `/home` 都原样保留。
 * （design 只用 /^https?:\\/\\// 判定，会把 mailto: 和相对地址也接上 https://，
 * 那种写法打不开页面，这里不复刻。20261005-chenweihua）
 *
 * 20261112-chenweihua：协议白名单收紧（审计 C2）。原实现对任意已带协议的 URL 原样放行，
 * 页面作者配 javascript: 链接后，查看者点击/模态 iframe 加载即在 OA 源执行脚本。
 * 只保留 http(s)/mailto/tel 与站内相对路径，其余协议一律当空。
 */
export function normalizeLinkUrl(raw: unknown): string {
  const url = typeof raw === 'string' ? raw.trim() : '';
  if (!url) return '';
  if (url.startsWith('/')) return url;
  if (/^(https?:|mailto:|tel:)/i.test(url)) return url;
  if (SCHEME_RE.test(url)) return '';
  return `https://${url}`;
}

/**
 * 读取节点上的链接配置。
 * 逐字段兜底：落库数据可能是旧版本或被手工改坏，任何一项非法都退回默认值，
 * 而不是让一个坏字段把整条链接变成打不开的空地址。
 * url 为空（或全空白）视为没有链接，返回 null。
 */
export function readElementLink(raw: unknown): ElementLink | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Record<string, unknown>;
  const url = typeof source.url === 'string' ? source.url.trim() : '';
  if (!url) return null;
  return {
    url,
    openType: readEnum(source.openType, OPEN_TYPES, ELEMENT_LINK_DEFAULT.openType),
    windowSizeType: readEnum(source.windowSizeType, SIZE_TYPES, ELEMENT_LINK_DEFAULT.windowSizeType),
    windowWidth: clampLinkSize(source.windowWidth, ELEMENT_LINK_DEFAULT.windowWidth),
    windowHeight: clampLinkSize(source.windowHeight, ELEMENT_LINK_DEFAULT.windowHeight),
    widthUnit: readEnum(source.widthUnit, UNITS, ELEMENT_LINK_DEFAULT.widthUnit),
    heightUnit: readEnum(source.heightUnit, UNITS, ELEMENT_LINK_DEFAULT.heightUnit)
  };
}

/**
 * 是否挂了可用链接。
 * 与 readElementLink 分开是因为它在渲染热路径上（每个节点判一次光标），
 * 这里只做一次取值与判空，不构造对象。
 */
export function hasElementLink(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const url = (raw as { url?: unknown }).url;
  return typeof url === 'string' && url.trim().length > 0;
}

/**
 * 两份链接配置是否等价（读侧已归一化，这里逐字段比即可）。
 * 面板在每次控件变更时调用，用它挡掉「值没变也写一次」的空提交，
 * 否则 URL 输入框失焦一次就多一条无意义的撤销记录。
 */
export function sameElementLink(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const x = a as ElementLink;
  const y = b as ElementLink;
  return (
    x.url === y.url &&
    x.openType === y.openType &&
    x.windowSizeType === y.windowSizeType &&
    x.windowWidth === y.windowWidth &&
    x.windowHeight === y.windowHeight &&
    x.widthUnit === y.widthUnit &&
    x.heightUnit === y.heightUnit
  );
}

/** 链接的最终打开方式：新窗口，或带尺寸的模态弹窗 */
export type LinkTarget = { mode: 'blank'; url: string } | { mode: 'modal'; url: string; width: string; height: string };

/** 档位/自填 → 实际弹窗尺寸（CSS 字面量） */
export function resolveLinkTarget(link: ElementLink): LinkTarget {
  const url = normalizeLinkUrl(link.url);
  if (link.openType === 'blank') return { mode: 'blank', url };
  if (link.windowSizeType === 'fullscreen') return { mode: 'modal', url, width: '100%', height: '100%' };
  const preset = LINK_MODAL_PRESETS[link.windowSizeType];
  if (preset) return { mode: 'modal', url, width: `${preset.width}px`, height: `${preset.height}px` };
  const width = clampLinkSize(link.windowWidth, ELEMENT_LINK_DEFAULT.windowWidth);
  const height = clampLinkSize(link.windowHeight, ELEMENT_LINK_DEFAULT.windowHeight);
  return {
    mode: 'modal',
    url,
    width: `${width}${readEnum(link.widthUnit, UNITS, 'px')}`,
    height: `${height}${readEnum(link.heightUnit, UNITS, 'px')}`
  };
}
