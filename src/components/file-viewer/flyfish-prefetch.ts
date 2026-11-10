/**
 * URL→File 预取池：打开预览弹窗/入口时抢先拉取目标文件，
 * open-file-viewer 最优先消费实现零等待渲染，其失败后 Flyfish 复用同一缓存；
 * 关闭或全部降级到 kk 时 abort 丢弃。
 */
import { getToken } from '@/store/modules/auth/shared';
import { resolvePreviewFileUrl } from './resolve-file-url';

interface PrefetchEntry {
  key: string;
  promise: Promise<File>;
  file?: File;
  abort: AbortController;
  createdAt: number;
}

const MAX_CACHE = 4;
const TTL_MS = 90_000;
/** 预取下载超时：网络挂起时主动放弃，避免占用通道拖慢降级链 */
const FETCH_TIMEOUT_MS = 15_000;
const cache = new Map<string, PrefetchEntry>();

function authHeaders(): HeadersInit {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const clientId = import.meta.env.VITE_APP_CLIENT_ID;
  if (clientId) headers.clientid = String(clientId);
  return headers;
}

function cacheKey(url: string, fileName: string): string {
  return `${resolvePreviewFileUrl(url)}::${fileName}`;
}

/**
 * 20261110-chenweihua：这份预取目标是不是 PDF（名字或地址任一头命中即算）。
 *
 * <p>判定要放宽到地址：少数业务只传 fileId + 相对路径， fileName 可能是后端给的无后缀名，
 * 但地址末段仍带 .pdf，此时同样该按 PDF 处理。</p>
 */
function isPdfTarget(fileName: string, href: string): boolean {
  return /\.pdf$/i.test(fileName) || /\.pdf(\?|#|$)/i.test(href);
}

/**
 * 20261110-chenweihua：校验这份字节真的是 PDF（文件头必须是 %PDF）。
 *
 * <p><b>为什么要在校验不过时直接抛错</b>：登录态失效、权限不足或代理回退时，后端常回一个
 * HTTP 200 + HTML 页面。原来只按「content-type 是 html 且体积小于 4k」判失败，大一点的
 * HTML 就漏过去了，于是 NativePdfView 拿到一份根本不是 PDF 的字节，浏览器内建阅读器
 * 什么都不画 —— 用户看到的是「一片空白」，既不知道是登录问题也不知道是没权限。
 * 抛错后 takeFlyfishPrefetch 返回 null，组件走「载入失败 + 重新载入 / 下载」提示。</p>
 *
 * <p>只读前 5 个字节（%PDF-），几百 KB 还是几百 MB 的扫描件代价都一样。</p>
 */
async function assertPdfMagic(blob: Blob): Promise<void> {
  const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
  if (head.length >= 5 && head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return;
  throw new Error('内容不是有效的 PDF（可能被重定向到登录页或无权限）');
}

function prune(): void {
  const now = Date.now();
  for (const [k, e] of cache) {
    if (now - e.createdAt > TTL_MS) {
      e.abort.abort();
      cache.delete(k);
    }
  }
  while (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value;
    // 20261001-chenweihua: 空 Map 时 keys().next().value 为 undefined，改用 === 通过 no-eq-null/eqeqeq
    if (oldest === undefined) break;
    const e = cache.get(oldest);
    e?.abort.abort();
    cache.delete(oldest);
  }
}

export function startFlyfishPrefetch(url: string, fileName: string): void {
  if (typeof window === 'undefined') return;
  const href = resolvePreviewFileUrl(url);
  if (!href || !fileName) return;

  prune();
  const key = cacheKey(url, fileName);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.createdAt < TTL_MS) return;

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
  const promise = (async () => {
    try {
      const res = await fetch(href, {
        method: 'GET',
        headers: authHeaders(),
        credentials: 'include',
        signal: abort.signal
      });
      if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`);
      const blob = await res.blob();
      const contentType = (res.headers.get('content-type') || blob.type || '').toLowerCase();
      if (contentType.includes('text/html') && blob.size < 4096) {
        throw new Error('文件下载失败（可能未登录或无权限）');
      }
      // 20261110-chenweihua：PDF 在这里做两件事，顺序不能颠倒，二者都是「预览一片空白」的直接原因：
      // 1) 验真身：登录态失效 / 无权限时接口常回 HTTP 200 + 一整页 HTML，上面那个 4k 阈值拦不住
      //    体积较大的页面，于是阅读器收到一份根本不是 PDF 的字节，什么都不画 —— 用户只看到空白。
      //    改成校验文件头 %PDF- 不过就抛错，takeFlyfishPrefetch 返回 null，组件明确提示「载入失败」。
      // 2) 纠正 MIME：文件下载接口大量回 application/octet-stream，而浏览器内建 PDF 查看器只对
      //    blob: 地址上声明为 application/pdf 的资源启动（不嗅探字节内容，直接按附件处理），
      //    iframe 因此空白。类型在这里就贴对，组件侧不再 new Blob 重包，大文件不会多占一份内存。
      const isPdf = isPdfTarget(fileName, href);
      if (isPdf) await assertPdfMagic(blob);
      if (blob.size === 0) throw new Error('下载内容为空');
      const file = new File([blob], fileName || 'preview.bin', {
        type: isPdf ? 'application/pdf' : contentType || 'application/octet-stream'
      });
      const cur = cache.get(key);
      if (cur) cur.file = file;
      return file;
    } finally {
      clearTimeout(timer);
    }
  })().catch(err => {
    cache.delete(key);
    throw err;
  });
  // 20261110-chenweihua：预取是后台动作，用户切走/直接关弹层时没人来取这份结果，
  // 失败就会挂成 Uncaught (in promise) 报错。这里挂一个空处理把告警吃掉，
  // 真正的失败原因仍由 takeFlyfishPrefetch 的 catch 打日志，不影响排错。
  promise.catch(() => {});

  cache.set(key, { key, promise, abort, createdAt: Date.now() });
}

/** 取预取结果（进行中则 await）；无则 null。命中即消费并删除缓存条目 */
export async function takeFlyfishPrefetch(url: string, fileName: string): Promise<File | null> {
  const key = cacheKey(url, fileName);
  const hit = cache.get(key);
  if (!hit) return null;
  try {
    const file = hit.file || (await hit.promise);
    cache.delete(key);
    return file;
  } catch (err) {
    // 20261110-chenweihua：这里失败后界面只剩一句笼统的「载入失败」，排查时分不清是登录态失效、
    // 没权限、还是拿到的内容根本不是 PDF。把真实原因连同地址落到控制台，定位不用再靠猜。
    // eslint-disable-next-line no-console
    console.warn('[file-viewer] 预取文件失败:', resolvePreviewFileUrl(url), err);
    cache.delete(key);
    return null;
  }
}

/** 关闭/切换（open-file-viewer 与 Flyfish 均不再展示）时取消预取下载，省带宽 */
export function cancelFlyfishPrefetch(url?: string, fileName?: string): void {
  if (url && fileName) {
    const key = cacheKey(url, fileName);
    const hit = cache.get(key);
    if (hit) {
      hit.abort.abort();
      cache.delete(key);
    }
    return;
  }
  for (const e of cache.values()) e.abort.abort();
  cache.clear();
}
