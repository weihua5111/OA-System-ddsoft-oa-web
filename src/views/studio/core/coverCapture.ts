/**
 * 项目封面：把画布内容渲染成一张缩略图 PNG 文件。
 *
 * 背景：列表页卡片一直显示的是按项目 id 生成的确定性占位图（core/coverArt.ts），
 * 因为 studio_project.cover_url 这一列虽然从仓储到后端都已打通，却**没有任何地方写过它**
 * ——「保存时把首页渲染成图」这条链路此前不存在（见 index.vue 卡片处的注释）。
 * 本模块补上这条链路的前半段：DOM → PNG 文件；后半段（上传取 URL + updateProject）在
 * composables/useDocumentSession.ts 的 persistProjectCover。
 *
 * 存储口径：cover_url 是 varchar(500)，装不下 dataURL，所以必须走附件上传换成 URL，
 * 与 core/constants.ts 里 THUMBNAIL_WIDTH 的注释（「等比缩放后存 dataURL」）不同 ——
 * 那是本地缓存口径，落库口径以列宽为准。
 *
 * 约束：
 *   1. **一律 best-effort**：任何一步失败（库加载不到、图拉不到、超时）都返回 null，
 *      由调用方保留原封面。封面是派生数据，绝不能因为它失败而影响保存或编辑。
 *   2. html-to-image 体积不小（约 40KB gzip），按仓库既有约定**动态 import** ——
 *      只在真正要截封面时才下载，不进编辑器首屏依赖图。
 *   3. 必须还原「原始画布坐标」：传进来的根元素是 `.studio-world`，它带视口变换
 *      `translate(view.x, view.y) scale(view.zoom)`。不中和掉这个 transform，
 *      截出来的是「当前视口那一块被缩放平移后的样子」，而不是整张画布。
 *   4. 输出尺寸用 canvasWidth/canvasHeight 精确指定，**不要用 pixelRatio 反推**：
 *      html-to-image 里 `canvas.width = canvasWidth * pixelRatio`，而 pixelRatio 一旦
 *      为了防「超大画布算出接近 0 的比例」去加下限，超大画布反而会产出几千像素宽的巨图。
 *      指定 canvasWidth 后乘数恒为 1，任何画布尺寸都精确落到目标宽度。
 * 20261006-chenweihua
 */

import { THUMBNAIL_WIDTH } from './constants';

/**
 * 单次截图的时间上限（毫秒）。
 *
 * html-to-image 会克隆整棵子树并逐元素内联计算样式，节点多的大页面可能到秒级。
 * 超时即放弃本次封面（保留原图），不让一个挂着的 Promise 长期占内存 ——
 * 封面本来就允许「这次没截上，下次再说」。
 */
const COVER_CAPTURE_TIMEOUT_MS = 8_000;

/**
 * 图片拉取失败时的占位图（1×1 透明 GIF）。
 *
 * 不给占位时 html-to-image 会把失败图片的 `src` 置成空串，而空串在浏览器里会解析成
 * **当前文档地址**，于是浏览器拿 HTML 当图片加载 → 触发 error → html-to-image 的
 * `embedImageNode` 内部 `reject` → 经 Promise.all 冒泡 → **整次截图失败**。
 * 页面上只要有一张跨域无 CORS 的图，封面就永远生成不出来。
 * 给一个合法的透明 data URI 即可让这一步不再出错（视觉上等同于留白）。
 */
const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/** 给 Promise 套一层超时；超时返回 null 而不是 reject，调用方无需再判错误类型 */
function withTimeout<T>(task: Promise<T>, ms: number): Promise<T | null> {
  return new Promise<T | null>(resolve => {
    const timer = setTimeout(() => resolve(null), ms);
    task.then(
      value => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      }
    );
  });
}

/**
 * 截图入参。用对象而不是位置参数：仓库 ESLint 限 max-params=3，
 * 且 width/height/targetWidth 三者语义相关，成组传更不易传错位。
 */
export interface CoverCaptureInput {
  /** 画布世界层元素（CanvasDom 的 getWorldEl()），只含背景层与节点 */
  el: HTMLElement | null;
  /** 画布逻辑宽度（doc.width） */
  width: number;
  /** 画布逻辑高度（doc.height） */
  height: number;
  /** 输出目标宽度（px），缺省取列表缩略图宽度 */
  targetWidth?: number;
}

/**
 * 把画布世界层渲染成一张 PNG 文件。
 *
 * @returns PNG File；任何失败都返回 null
 */
export async function captureCoverFile(input: CoverCaptureInput): Promise<File | null> {
  const { el, width, height, targetWidth = THUMBNAIL_WIDTH } = input;
  if (!el || width <= 0 || height <= 0 || targetWidth <= 0) return null;
  if (typeof document === 'undefined') return null;

  // 输出尺寸：宽度取「目标宽」与「画布原生宽」的较小值（不放大，避免糊 + 白耗带宽），
  // 高度按同一比例换算，保证长宽比与画布一致。
  const outWidth = Math.max(1, Math.round(Math.min(targetWidth, width)));
  const outHeight = Math.max(1, Math.round((height / width) * outWidth));

  try {
    const { toBlob } = await import('html-to-image');
    const blob = await withTimeout(
      toBlob(el, {
        // width/height = 渲染视口（按画布逻辑尺寸定框，超出的节点被裁掉）
        width,
        height,
        // canvasWidth/canvasHeight = 输出光栅尺寸；pixelRatio 固定 1 才是精确值（见文件头约束 4）
        canvasWidth: outWidth,
        canvasHeight: outHeight,
        pixelRatio: 1,
        // 中和视口变换：见文件头约束 3
        style: { transform: 'none', transformOrigin: '0 0' },
        // 兜底排除显式标记为「不参与截图」的元素（如后续新增的编辑器辅助层）。
        // 注意 html-to-image 遍历的是 childNodes，**文本节点也会进 filter**，
        // 所以必须先判元素再读 dataset，否则 TypeError 会让整次截图失败。
        filter: (node: Node) => !(node instanceof HTMLElement) || node.dataset.studioNoCapture !== '1',
        // 图片拉取失败不让整次截图失败：见 TRANSPARENT_PIXEL 说明
        imagePlaceholder: TRANSPARENT_PIXEL,
        onImageErrorHandler: () => undefined
      }),
      COVER_CAPTURE_TIMEOUT_MS
    );
    if (!blob || blob.size === 0) return null;
    return new File([blob], `studio-cover-${Date.now()}.png`, { type: 'image/png' });
  } catch {
    return null;
  }
}
