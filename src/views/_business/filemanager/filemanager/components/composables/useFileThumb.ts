import { reactive } from 'vue';
import { fileThumbnailBlob } from '@/service/api/filemanager';

/**
 * 20261110-chenweihua：文件缩略图的统一取图入口（网格视图与画廊视图共用）。
 *
 * <p><b>要解决的病根</b>：接口给的缩略图地址是裸的 <code>/fe/file-manager/thumbnail/{id}</code>，
 * 而这张图要能画出来，得同时满足两件事 —— 走 <code>/dev-api</code> 前缀（dev 下 Vite 只代理该前缀，
 * 裸路径被 SPA fallback 兜成 index.html）、带 <code>Authorization</code> 头（端点与下载同样受
 * canDownload 鉴权）。<code>&lt;img src&gt;</code> 两样都做不到，于是缩略图在 dev 从来没成功过一次，
 * 网格/画廊永远停在「加载失败 → 回退类型图标」。</p>
 *
 * <p><b>做法</b>：用统一请求层把字节拿成 Blob，再 <code>URL.createObjectURL</code> 交给 img。
 * 模块级缓存 + 在途去重，切换视图、列表重渲染都不会重复发请求；缓存设条数上限，
 * 淘汰时释放对应的 blob 地址并放开该 id 重新可取，保证「被淘汰」只表现为退回类型图标，不出裂图。</p>
 */

/** 同时持有的缩略图地址上限（单张 JPEG 约几十 KB，封顶约 10MB），超出按最早写入淘汰 */
const URL_LIMIT = 300;

/** 与后端 isImageSuffix 清单保持一致：只有这些后缀后端才会出缩略图 */
const IMAGE_EXT_RE = /\.(png|jpe?g|gif|bmp|webp|svg|ico)$/i;

/** fileId → 已就绪的 blob: 地址。用 reactive 是为了图到位后模板自动重渲染，不需要额外的 loading 状态 */
const thumbUrls = reactive(new Map<string, string>());

/** 已发起过取图的 fileId，避免同一张图在多次渲染里重复请求 */
const requesting = new Set<string>();

/**
 * 取不到图的 fileId（404 多为「非图片类型后端不出图」、403 为无下载权），本会话内不再重试。
 * 必须用 reactive：@error 里 add 之后要让 <img> 的 v-if 立刻不成立，模板才会换成类型图标；
 * 用普通 Set 的话失败标记不会触发重渲染，卡片就一直挂着裂图。
 */
const thumbFailed = reactive(new Set<string>());

function isImageFile(file: any): boolean {
  return file?.fileType === 'image' || IMAGE_EXT_RE.test(String(file?.fileName ?? ''));
}

/** 发起一次取图：在途/已失败的都不重复发起，成功后写入 thumbUrls 触发使用方重渲染 */
function loadThumb(id: string): void {
  if (requesting.has(id)) return;
  requesting.add(id);

  fileThumbnailBlob(id)
    .then(res => {
      const blob = res?.data;
      if (!blob || blob.size === 0) {
        thumbFailed.add(id);
        return;
      }
      if (thumbUrls.size >= URL_LIMIT) {
        const oldest = thumbUrls.keys().next().value;
        if (oldest !== undefined) {
          URL.revokeObjectURL(thumbUrls.get(oldest) as string);
          thumbUrls.delete(oldest);
          // 放开在途标记：这张图再次出现在视图里时可以重新取
          requesting.delete(oldest);
        }
      }
      thumbUrls.set(id, URL.createObjectURL(blob));
    })
    .catch(() => {
      thumbFailed.add(id);
    });
}

export function useFileThumb() {
  /**
   * 该文件的缩略图地址；返回空串表示「此刻没有图可用」，调用方据此渲染类型图标。
   *
   * <p>只有图片类型才取图：旧写法给 docx/pdf 也挂 <code>&lt;img :src="fileHref"&gt;</code>，
   * 每张卡片都白下一份原文件字节再触发 error，既拖慢列表也必然失败。
   * 异步取图期间先返回空串，图到位后同一条目自动换成缩略图。</p>
   */
  function thumbSrc(file: any): string {
    const id = file?.id;
    if (id === null || id === undefined || !isImageFile(file)) return '';

    const key = String(id);
    if (thumbFailed.has(key)) return '';

    const url = thumbUrls.get(key);
    if (url) return url;

    loadThumb(key);
    return '';
  }

  /**
   * 图片加载失败（blob 内容不是合法图像、地址被淘汰等）：退回类型图标，本会话不再重试。
   *
   * <p>这里必须是「删除 + 标记」两步：只标记不删除的话，thumbSrc 仍优先返回那个坏地址，
   * <img> 的 v-if 一直成立，卡片就永远停在裂图上。删除会触发重渲染，thumbSrc 随即因
   * thumbFailed 命中而返回空串，模板换回类型图标。</p>
   *
   * <p>先判断地址是否还在缓存里：若已被淘汰，说明本次 error 不是文件取不到图，
   * 忽略即可（条目此刻已因缓存未命中退回类型图标，下次出现还能重新取），
   * 不能误标失败，否则这张图在这个会话里再也不出来。</p>
   */
  function onThumbError(file: any): void {
    const id = file?.id;
    if (id === null || id === undefined) return;

    const key = String(id);
    const url = thumbUrls.get(key);
    if (!url) return;

    URL.revokeObjectURL(url);
    thumbUrls.delete(key);
    thumbFailed.add(key);
  }

  return { thumbSrc, onThumbError };
}
