/**
 * 20261106-chenweihua：IM 浏览器侧提醒（任务书 T5）
 *
 * 三条互不干扰的口径：
 *   1. 系统通知：只在「页面不可见」且「该会话没开免打扰」时发。权限只在首次收到消息时申请一次，
 *      进站就弹浏览器权限横幅会骚扰所有不关心 IM 的用户；拒绝也不影响应用内弹窗。
 *   2. 提示音：与系统通知同一触发条件。用 WebAudio 现场合成 —— 仓内没有音频资源文件，
 *      为一个提示音引入 mp3 只会多一次网络请求与首帧延迟。
 *   3. 标题 / favicon 数字徽标：跟随 store.totalUnread。免打扰会话「不打扰但仍计未读」（D 口径），
 *      所以徽标不因免打扰而减少。
 */
import { watch } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { openImChatPage } from './im-open-chat';

/** 角标数字上限，超过显示 99+ */
export const BADGE_MAX_DISPLAY = 99;

/** 我们自己写进去的标题前缀，用于从当前标题反推「基础标题」 */
const TITLE_PREFIX_RE = /^\([\d+]+\)\s*/;

/** favicon 画布边长；64 足够覆盖 16/32px 的标签页显示 */
const ICON_SIZE = 64;

const NOTIFICATION_TAG_PREFIX = 'im-';

let permissionRequested = false;
let audioCtx: AudioContext | null = null;
let baseFaviconHref = '';
let baseIconDataUrl: Promise<string> | null = null;
let stopBadgeWatch: (() => void) | null = null;
let titleObserver: MutationObserver | null = null;
/** 徽标绘制是异步的，用 token 保证「后到的数字」覆盖先到的 */
let currentFaviconToken: symbol | null = null;
const badgeIconCache = new Map<number, string>();

function getFaviconLink(): HTMLLinkElement | null {
  if (typeof document === 'undefined') return null;
  return document.querySelector<HTMLLinkElement>("link[rel~='icon']");
}

/** 页面当前标题去掉我们加的 (n) 前缀 */
export function baseTitleOf(title: string): string {
  return String(title || '').replace(TITLE_PREFIX_RE, '');
}

/** 未读数 → 标题前缀文案：0 无前缀，>99 显示 99+ */
export function badgeLabelOf(count: number): string {
  if (!(count > 0)) return '';
  return count > BADGE_MAX_DISPLAY ? `${BADGE_MAX_DISPLAY}+` : String(count);
}

export function buildTitle(baseTitle: string, count: number): string {
  const label = badgeLabelOf(count);
  return label ? `(${label}) ${baseTitle}` : baseTitle;
}

/** 系统通知权限：已授权才返回 true（default 时不发通知，只负责把申请挂上去） */
export function isNotificationGranted(): boolean {
  return typeof Notification !== 'undefined' && Notification.permission === 'granted';
}

/** 收到消息时调用；权限处于 default 才申请，且整个页面生命周期只申请一次 */
function requestPermissionOnce() {
  if (permissionRequested) return;
  if (typeof Notification === 'undefined') return;
  if (Notification.permission !== 'default') return;
  permissionRequested = true;
  try {
    const result = Notification.requestPermission();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        /* 用户直接关掉横幅：下次收到消息不再打扰 */
      });
    }
  } catch {
    /* 非安全上下文（http）下调用会抛错 */
  }
}

/** 短促双音。浏览器自动播放策略可能拒绝，失败时静默（不打断收消息） */
function playMessageSound() {
  try {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!audioCtx) audioCtx = new Ctor();
    const ctx = audioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const startAt = ctx.currentTime;
    // 880Hz → 1174.66Hz（A5 → D6），两个音比单音更像「来消息」且不聒噪
    [880, 1174.66].forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const from = startAt + index * 0.12;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, from);
      gain.gain.exponentialRampToValueAtTime(0.12, from + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(from);
      osc.stop(from + 0.15);
    });
  } catch {
    /* ignore：无音频设备 / 自动播放被拒 */
  }
}

/**
 * 20261204-chenweihua：页面可见时只有应用内弹窗、没有声音，用户会觉得「来消息没提醒」。
 * 导出给查收链路复用；系统通知那条路径只在页面隐藏时执行，两边不会同时响。
 */
export function playImIncomingSound() {
  playMessageSound();
}

export interface ImBrowserNotifyOptions {
  sessionId: string;
  chatType: 'friend' | 'group' | string;
  fromName: string;
  preview: string;
  /** 该会话开了免打扰：不通知、不响铃，未读照常计 */
  muted: boolean;
  /** 本条是否 @ 到我（通知正文加前缀，免打扰下也能识别重要性由用户自己决定） */
  mention?: boolean;
}

/**
 * 收到一条不属于当前查看会话的消息时调用。
 * 页面可见时不发系统通知 —— 那时已有应用内弹窗（im-notification-popup），会重复提醒。
 */
export function notifyIncomingMessage(options: ImBrowserNotifyOptions) {
  if (options.muted) return;
  requestPermissionOnce();
  if (typeof document !== 'undefined' && !document.hidden) return;
  if (!isNotificationGranted()) return;

  const body = options.mention ? `[有人@我] ${options.preview}` : options.preview;
  try {
    const notification = new Notification(options.fromName || '新消息', {
      body: body || '[新消息]',
      tag: `${NOTIFICATION_TAG_PREFIX}${options.sessionId}`,
      icon: baseFaviconHref || undefined
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        /* 浏览器可能拒绝 focus() */
      }
      openImChatPage(options.sessionId, options.chatType);
      notification.close();
    };
  } catch {
    /* 非安全上下文或平台不支持构造函数式 Notification */
  }

  playMessageSound();
}

/** 读取（并记住）页面原始 favicon，之后所有徽标都画在它上面 */
function ensureBaseFavicon(): string {
  if (baseFaviconHref) return baseFaviconHref;
  const link = getFaviconLink();
  if (link?.href) baseFaviconHref = link.href;
  return baseFaviconHref;
}

/**
 * SVG 只有 viewBox 而没有 width/height 时，浏览器不保证能画进 canvas（Firefox 直接画不出来）。
 * 这里补上固有尺寸再转 data URL，只做一次并复用。
 */
async function loadBaseIconDataUrl(): Promise<string> {
  const href = ensureBaseFavicon();
  if (!href || !/^https?:/.test(href)) return '';
  try {
    const resp = await fetch(href);
    if (!resp.ok) return '';
    const svg = await resp.text();
    if (!svg.includes('<svg')) return '';
    const sized = svg.replace(/<svg\b([^>]*)>/i, (match, attrs: string) => {
      if (/\bwidth=/.test(attrs) && /\bheight=/.test(attrs)) return match;
      const patched = `${/\bwidth=/.test(attrs) ? '' : ' width="512"'}${/\bheight=/.test(attrs) ? '' : ' height="512"'}`;
      return `<svg${attrs}${patched}>`;
    });
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
  } catch {
    return '';
  }
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** 画「原图标 + 右下角红色数字角标」；任何一步失败都退回不画徽标，不会把图标弄成空白 */
async function drawBadgeIcon(count: number): Promise<string> {
  const label = badgeLabelOf(count);
  if (!label) return ensureBaseFavicon();
  const cached = badgeIconCache.get(count);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return ensureBaseFavicon();

  const baseDataUrl = baseIconDataUrl ? await baseIconDataUrl : '';
  const baseImg = await loadImage(baseDataUrl);
  if (baseImg) {
    ctx.drawImage(baseImg, 0, 0, ICON_SIZE, ICON_SIZE);
  } else {
    // 原图标拿不到（离线包/跨域/CSP）时先铺一层与原 favicon 同色的圆角底，
    // 至少角标是完整可辨的，而不是浮在透明底上的一小块红
    ctx.fillStyle = '#0066FF';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(0, 0, ICON_SIZE, ICON_SIZE, 14);
    } else {
      ctx.rect(0, 0, ICON_SIZE, ICON_SIZE);
    }
    ctx.fill();
  }

  const radius = label.length > 1 ? 15 : 12;
  const cx = ICON_SIZE - radius - 2;
  const cy = ICON_SIZE - radius - 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#ff4d4f';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${label.length > 1 ? 13 : 15}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);

  const dataUrl = canvas.toDataURL('image/png');
  badgeIconCache.set(count, dataUrl);
  return dataUrl;
}

function applyFavicon(count: number) {
  const link = getFaviconLink();
  if (!link) return;
  if (!(count > 0)) {
    if (baseFaviconHref) link.href = baseFaviconHref;
    return;
  }
  const token = Symbol('favicon');
  currentFaviconToken = token;
  drawBadgeIcon(count).then(dataUrl => {
    if (currentFaviconToken !== token) return;
    if (dataUrl) link.href = dataUrl;
  });
}

function applyUnreadCount(count: number) {
  if (typeof document === 'undefined') return;
  const next = buildTitle(baseTitleOf(document.title), count);
  // 值没变就不写：MutationObserver 的回调是异步派发的，挡不住「我们自己改标题」触发的变更，
  // 若此处不比对就会写成 改标题 → 观察回调 → 再改标题 的无限回环。
  if (document.title !== next) document.title = next;
  applyFavicon(count);
}

/**
 * 路由切页会把 document.title 改回基础标题，徽标会因此消失。
 * 观察 <title> 文本变化，别人改完我们再把前缀补回来（自己那次因值相同不会重入）。
 */
function observeTitle() {
  if (typeof MutationObserver === 'undefined' || titleObserver) return;
  const titleEl = document.querySelector('title');
  if (!titleEl) return;
  titleObserver = new MutationObserver(() => {
    const store = useSystemDesignStore();
    applyUnreadCount(Number(store.totalUnread) || 0);
  });
  titleObserver.observe(titleEl, { childList: true, characterData: true, subtree: true });
}

/**
 * 启动「未读徽标」跟随。幂等：重复调用只保留一个 watch。
 * 需要在 pinia 激活后调用（useImBootstrap 里）。
 */
export function startImUnreadBadge(): void {
  if (stopBadgeWatch) return;
  ensureBaseFavicon();
  if (!baseIconDataUrl) baseIconDataUrl = loadBaseIconDataUrl();
  const store = useSystemDesignStore();
  const stop = watch(
    () => Number(store.totalUnread) || 0,
    count => applyUnreadCount(count),
    { immediate: true }
  );
  observeTitle();
  stopBadgeWatch = () => {
    stop();
    stopBadgeWatch = null;
  };
}

export function stopImUnreadBadge(): void {
  stopBadgeWatch?.();
  stopBadgeWatch = null;
  titleObserver?.disconnect();
  titleObserver = null;
  applyUnreadCount(0);
}

/** 单测用：清掉模块级缓存与徽标数据，避免用例互相污染 */
export function resetImBrowserNotificationForTest(): void {
  permissionRequested = false;
  badgeIconCache.clear();
  baseFaviconHref = '';
  baseIconDataUrl = null;
  currentFaviconToken = null;
  stopImUnreadBadge();
}
