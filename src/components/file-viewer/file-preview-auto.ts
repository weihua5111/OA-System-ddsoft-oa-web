import { fileNameFromPath, isFlyfishOfficePreviewable } from './resolve-file-url';
import { isFilePreviewHostMounted, requestFilePreviewHost, waitForFilePreviewHost } from './host-bootstrap';
import { openFilePreview, tryOpenFilePreviewWindow } from './open-file-preview';
import { warmPreviewOnIntent } from './prefetch-engines';
import { startFlyfishPrefetch } from './flyfish-prefetch';
import { isFileTooLargeForOnlinePreview } from './preview-limits';

/**
 * 全站自动文件预览（捕获阶段单击 + 轻量 window.open 补丁）
 *
 * 性能要点：
 * - 单 listener，快速失败（非 Element / 非可信点击直接 return）
 * - 扩展名只看路径末段，避免 query 误判
 * - 不拦截程序化 click，保证下载链路
 */

const AUTO_PREVIEW_EXT_RE =
  /\.(pdf|docx?|xlsx?|pptx?|csv|txt|md|rtf|odt|ods|odp|wps|et|dps|pages|numbers|key|jpe?g|png|gif|bmp|webp|svg)$/i;

const DANGEROUS_EXT_RE = /\.(exe|msi|bat|cmd|ps1|sh|dll|vbs|jar|apk|com|scr)$/i;

/** 可信文件名：以合法扩展名结尾。整行文本（含大小/时间）不满足，不能拿去选预览引擎 */
const FILE_NAME_RE = /\.[a-z0-9]{1,8}$/i;

const SKIP_ATTR = 'data-no-file-preview';
const DOWNLOAD_ONLY_ATTR = 'data-download-only';
const PREVIEW_ROOT_SELECTOR = '.cascade-preview, .kkfileview-preview-container, .dept-file-viewer';

/** 显式文件标记（优先于普通 a） */
const MARK_SELECTOR = '[data-file-preview],[data-file-href],[data-file-url],[data-file-path],[data-file-id]';

let installed = false;
let prevOpen: typeof window.open | null = null;
let opening = false;

function lastPathSegment(pathname: string): string {
  const clean = pathname.split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(clean);
  } catch {
    return clean;
  }
}

function fileExtFromUrl(raw: string): string {
  if (!raw) return '';
  let pathname = '';
  try {
    if (/^https?:\/\//i.test(raw)) {
      pathname = new URL(raw).pathname;
    } else if (/^(blob:|data:|javascript:)/i.test(raw)) {
      return '';
    } else {
      pathname = raw.split('?')[0].split('#')[0];
      if (!pathname.startsWith('/')) pathname = `/${pathname}`;
    }
  } catch {
    pathname = raw.split('?')[0].split('#')[0];
  }

  pathname = pathname.replace(/^\/(api|dev-api|prod-api|test-api)(?=\/)/, '');
  const seg = lastPathSegment(pathname);
  const m = seg.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : '';
}

export function looksLikeAutoPreviewUrl(raw: string): boolean {
  if (!raw || raw === '#' || /^(javascript:|mailto:|data:|blob:)/i.test(raw)) {
    return false;
  }
  const ext = fileExtFromUrl(raw);
  if (!ext) return false;
  if (DANGEROUS_EXT_RE.test(`.${ext}`)) return false;
  return AUTO_PREVIEW_EXT_RE.test(`.${ext}`);
}

function extractFileId(el: Element): string | number | null {
  const raw =
    el.getAttribute('data-file-id') ||
    el.getAttribute('data-fileid') ||
    el.closest('[data-file-id]')?.getAttribute('data-file-id') ||
    null;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && String(n) === String(raw) ? n : raw;
}

/**
 * 解析点击目标：先标记节点，再 a[download]/文件 a。
 * 避免对「页面里任意祖先 a」做无意义扩展名解析以外的工作——仍需 closest，但判定极轻。
 */
function resolveClickTarget(start: EventTarget | null): HTMLElement | null {
  if (!(start instanceof Element)) return null;

  const marked = start.closest(MARK_SELECTOR);
  if (marked instanceof HTMLElement) return marked;

  const a = start.closest('a');
  if (!(a instanceof HTMLAnchorElement)) return null;
  // download 链路由 shouldSkip 放行；此处不再当作预览目标
  if (a.hasAttribute('download')) return null;

  const href = (a.getAttribute('href') || '').trim();
  if (!href || href === '#' || /^javascript:/i.test(href)) return null;
  // 快速否定：无点号多半不是文件
  if (!href.includes('.') && !/^https?:/i.test(href)) return null;
  return a;
}

function shouldSkip(el: HTMLElement, event: MouseEvent): boolean {
  if (event.defaultPrevented) return true;
  if (event.button !== 0) return true;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return true;
  if (el.closest(`[${SKIP_ATTR}], [${DOWNLOAD_ONLY_ATTR}]`)) return true;
  if (el.closest('.file-download-only, [data-action="download"]')) return true;
  if (el.closest(PREVIEW_ROOT_SELECTOR)) return true;
  // 带 download 属性的链接：用户意图是下载，不抢预览
  const a = el.closest('a');
  if (a instanceof HTMLAnchorElement && a.hasAttribute('download')) return true;
  return false;
}

function hrefFromElement(el: HTMLElement): string {
  const data =
    el.getAttribute('data-file-href') || el.getAttribute('data-file-url') || el.getAttribute('data-file-path') || '';
  if (data.trim()) return data.trim();

  const previewFlag = el.getAttribute('data-file-preview');
  if (previewFlag && previewFlag !== 'true' && previewFlag !== '1' && previewFlag !== '') {
    return previewFlag.trim();
  }

  if (el instanceof HTMLAnchorElement) {
    const attrHref = (el.getAttribute('href') || '').trim();
    if (attrHref && attrHref !== '#' && !/^javascript:/i.test(attrHref)) {
      if (attrHref.startsWith('/') || /^(https?:|blob:)/i.test(attrHref)) {
        return attrHref;
      }
      try {
        return new URL(attrHref, window.location.href).href;
      } catch {
        return el.href || attrHref;
      }
    }
  }
  return '';
}

function fileNameFromElement(el: HTMLElement, href: string): string {
  const fromPath = fileNameFromPath(href);
  const named =
    el.getAttribute('data-file-name') ||
    (el.getAttribute('download') && el.getAttribute('download') !== '' ? el.getAttribute('download') : '') ||
    (el instanceof HTMLAnchorElement && el.download ? el.download : '');

  if (named && named.trim()) return named.trim();
  if (fromPath && /\.[a-z0-9]+$/i.test(fromPath)) return fromPath;

  const title = el.getAttribute('title')?.trim();
  if (title && /\.[a-z0-9]+$/i.test(title)) return title;

  if (fromPath) return fromPath;
  return title || el.textContent?.trim()?.slice(0, 80) || '文件';
}

function canOpen(el: HTMLElement): { href: string; fileId: string | number | null } | null {
  const href = hrefFromElement(el);
  const fileId = extractFileId(el);

  if (fileId != null) return { href, fileId };
  if (href && looksLikeAutoPreviewUrl(href)) return { href, fileId: null };
  return null;
}

function openGuarded(opts: Parameters<typeof openFilePreview>[0]): void {
  if (opening) return;
  opening = true;
  try {
    openFilePreview(opts);
  } finally {
    queueMicrotask(() => {
      opening = false;
    });
  }
}

/**
 * 宿主按需加载后的开预览入口。
 *
 * 20261012-chenweihua：宿主弹层不再随 App 常驻，因此「改 state」与「有人渲染 state」
 * 之间出现了时间差。必须等宿主挂载后再 openFilePreview，否则用户第一次点文件
 * 会毫无反应（state.show 已是 true，但屏幕上没有弹层）。
 * 等待有超时兜底，最坏情况也只是多等一个 chunk，不会永远卡住。
 */
function openAfterHost(opts: Parameters<typeof openFilePreview>[0]): void {
  if (isFilePreviewHostMounted()) {
    openGuarded(opts);
    return;
  }
  waitForFilePreviewHost()
    .then(() => openGuarded(opts))
    .catch(() => openGuarded(opts));
}

function onDocumentClick(event: MouseEvent) {
  if (!event.isTrusted) return;

  const el = resolveClickTarget(event.target);
  if (!el) return;
  if (shouldSkip(el, event)) return;

  const target = canOpen(el);
  if (!target) return;

  const name = fileNameFromElement(el, target.href);
  const hrefPreviewable = looksLikeAutoPreviewUrl(target.href);
  // 只有文件 ID、名字不是合法文件名（自动解析常把整行的类型/大小/时间拼进来）、
  // URL 也推断不出类型时，拦截只会用脏名字打开一个「暂不支持在线预览」的弹窗。
  // 这类页面多半已自己接入 openFilePreview，放行让业务侧传干净参数。
  if (target.fileId != null && !FILE_NAME_RE.test(name) && !hrefPreviewable) {
    return;
  }
  if (target.fileId == null && !hrefPreviewable && !isFlyfishOfficePreviewable(name)) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  const opts = {
    fileHref: target.href,
    fileName: name,
    fileId: target.fileId,
    fileSize: extractFileSize(el)
  };

  // 20261106-chenweihua：点击链路先同步开新窗口。这里绝不能等宿主 chunk ——
  // await 一出现就丢了用户手势，window.open 会被浏览器当成弹窗拦截，
  // 预览又会退回站内弹层（这正是各页面还在弹框的原因）。
  // 只有新窗口开不出来（弹窗被拦 / blob 地址）才走下面「等宿主 → 弹层」的老路径。
  if (tryOpenFilePreviewWindow(opts)) return;

  openAfterHost(opts);
}

function extractFileSize(el: Element): number | null {
  const raw =
    el.getAttribute('data-file-size') || el.closest('[data-file-size]')?.getAttribute('data-file-size') || null;
  if (raw == null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** 悬停即预热引擎；可预览文件再投机拉 blob */
function onPointerOver(event: PointerEvent) {
  if (!event.isTrusted) return;
  const el = resolveClickTarget(event.target);
  if (!el) return;
  if (el.closest(`[${SKIP_ATTR}], [${DOWNLOAD_ONLY_ATTR}]`)) return;
  if (el.closest(PREVIEW_ROOT_SELECTOR)) return;
  const a = el.closest('a');
  if (a instanceof HTMLAnchorElement && a.hasAttribute('download')) return;

  const target = canOpen(el);
  if (!target) return;
  // 悬停就把宿主挂上：用户真正的点击必然在悬停之后，
  // 这段提前量足以让 host chunk 就位，点击时几乎无感
  requestFilePreviewHost();
  warmPreviewOnIntent();
  const name = fileNameFromElement(el, target.href);
  const size = extractFileSize(el);
  if (isFileTooLargeForOnlinePreview(size)) return;
  if (target.href && isFlyfishOfficePreviewable(name)) {
    startFlyfishPrefetch(target.href, name);
  }
}

function patchWindowOpen() {
  if (prevOpen) return;
  prevOpen = window.open.bind(window);
  window.open = ((url?: string | URL, target?: string, features?: string) => {
    const raw = url == null ? '' : String(url);
    if (raw && looksLikeAutoPreviewUrl(raw)) {
      openAfterHost({
        fileHref: raw,
        fileName: fileNameFromPath(raw) || '文件'
      });
      return null;
    }
    return prevOpen!(url as any, target, features);
  }) as typeof window.open;
}

function unpatchWindowOpen() {
  if (prevOpen) {
    window.open = prevOpen;
    prevOpen = null;
  }
}

export function installFilePreviewAutoOpen(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('click', onDocumentClick, { capture: true, passive: false });
  document.addEventListener('pointerover', onPointerOver, { capture: true, passive: true });
  patchWindowOpen();
}

export function uninstallFilePreviewAutoOpen(): void {
  if (!installed) return;
  installed = false;
  document.removeEventListener('click', onDocumentClick, true);
  document.removeEventListener('pointerover', onPointerOver, true);
  unpatchWindowOpen();
  opening = false;
}

export function isFilePreviewAutoOpenInstalled(): boolean {
  return installed;
}

export const __filePreviewAutoTestUtils = {
  looksLikeAutoPreviewUrl,
  fileExtFromUrl,
  hrefFromElement,
  fileNameFromElement
};
