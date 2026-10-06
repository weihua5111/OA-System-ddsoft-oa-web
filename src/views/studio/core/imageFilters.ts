/**
 * 图片滤镜管线（A3，20261005-chenweihua）。
 *
 * 职责：把 props.filters 变成一张处理后的位图，DOM 与 Canvas2D 两个引擎共用同一份结果。
 *
 * 为什么走位图而不是 CSS filter：design 面板里的锐化/浮雕/噪点/像素化/鲜艳以及
 * 6 种胶片色调是逐像素运算（卷积与颜色矩阵），CSS filter 没有对应函数。
 * 只做 CSS 能表达的那半套会出现「同一组参数在 design 与 studio 效果不同」，
 * 所以这里直接复用 fabric 的滤镜实现（与 design 是同一套算法与同一份参数），
 * 对齐是算出来的，不是调出来的。
 *
 * 约束：
 *   1. fabric 用动态 import：studio 其余部分不依赖 fabric，没有滤镜的文档不会加载它。
 *   2. 结果按「图片地址 + 参数签名」缓存，同一张图多处引用只算一次；
 *      缓存溢出按最久未用淘汰。产物给 dataURL 而不是 objectURL：字符串由使用方
 *      自持有，缓存淘汰不会把正在显示的那张图变成裂图，也就不必引入引用计数。
 *   3. 跨域图片读像素会抛 SecurityError（画布被污染），此时返回失败，
 *      由调用方回落到 imageFilterFallbackCss —— 不生成假图，也不把异常抛给用户。
 * 被依赖：engine/dom/DomNode.vue、components/panels/SpecificPanel.vue
 * 20261006-chenweihua：原列engine/canvas2d/draw.ts 与 Canvas2D.vue，引擎删除后移除。
 */

import type { ImageFilters, ImageGrayscaleMode } from '../types/imageFilters';

/** 锐化 / 浮雕卷积矩阵，与 design configs/key.ts 完全一致（A3） */
export const SHARPEN_MATRIX = [0, -1, 0, -1, 5, -1, 0, -1, 0];
export const EMBOSS_MATRIX = [1, 1, 1, 1, 0.7, -1, -1, -1, -1];

/**
 * 处理边长上限：超过按比例缩小。卷积与模糊都是逐像素运算（模糊每像素采样 30 次），
 * 不设上限时一张大图会把主线程按住数秒；模糊本身又是「按图宽取比例」的参数，
 * 缩放后视觉一致，所以压边而不压比例。面板滑杆改为松手才写库，一次调整只结算一次。
 */
const MAX_EDGE = 2048;
/** 结果缓存条数上限（每条含一张位图），超出淘汰最久未使用项。 */
const CACHE_LIMIT = 8;

/** fabric 滤镜在 2D 管线上的最小接口。不把 fabric 的类型带进 studio 的类型面 */
interface PixelFilter {
  applyTo2d(options: { imageData: ImageData }): void;
}

export interface FilteredImage {
  /** 处理后的位图，Canvas2D 直接 drawImage 用 */
  canvas: HTMLCanvasElement;
  /** 同一张位图的 dataURL，DOM 引擎用作 img.src（自持有，不受缓存淘汰影响） */
  dataUrl: string;
}

// ============================================================
// 参数读取与判定
// ============================================================

function readRange(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, value));
}

function readFlag(value: unknown): boolean | undefined {
  return value === true ? true : undefined;
}

const GRAYSCALE_MODES = new Set<string>(['average', 'luminosity', 'lightness']);

/**
 * props.filters → 类型化参数。
 * 非法值一律当未设置：数据可能来自旧版本或手改的文档，渲染层不该被脏数据带崩。
 */
export function readImageFilters(props: Record<string, unknown> | undefined): ImageFilters {
  const raw = props?.filters;
  if (!raw || typeof raw !== 'object') return {};
  const source = raw as Record<string, unknown>;
  const out: ImageFilters = {};
  const blur = readRange(source.blur, 0, 1);
  if (blur !== undefined) out.blur = blur;
  const brightness = readRange(source.brightness, -1, 1);
  if (brightness !== undefined) out.brightness = brightness;
  const contrast = readRange(source.contrast, -1, 1);
  if (contrast !== undefined) out.contrast = contrast;
  const saturation = readRange(source.saturation, -1, 1);
  if (saturation !== undefined) out.saturation = saturation;
  const vibrance = readRange(source.vibrance, -1, 1);
  if (vibrance !== undefined) out.vibrance = vibrance;
  const hue = readRange(source.hue, -2, 2);
  if (hue !== undefined) out.hue = hue;
  const noise = readRange(source.noise, 0, 1000);
  if (noise !== undefined) out.noise = noise;
  const pixelate = readRange(source.pixelate, 0, 20);
  if (pixelate !== undefined) out.pixelate = pixelate;
  if (typeof source.grayscaleMode === 'string' && GRAYSCALE_MODES.has(source.grayscaleMode)) {
    out.grayscaleMode = source.grayscaleMode as ImageGrayscaleMode;
  }
  // as const 让 key 落到具体字面量上：写成 keyof ImageFilters 时 out[key] 的写入类型
  // 会退化成 never，tsc 会报「true 不能赋给 undefined」
  const flags = [
    'invert',
    'sharpen',
    'emboss',
    'sepia',
    'blackWhite',
    'brownie',
    'vintage',
    'technicolor',
    'kodachrome',
    'polaroid'
  ] as const;
  for (const key of flags) {
    if (readFlag(source[key])) out[key] = true;
  }
  return out;
}

/** 是否真的会改变像素。全部中性时调用方走原图路径，渲染与加滤镜前逐像素一致 */
export function hasActiveImageFilters(f: ImageFilters): boolean {
  return (
    (f.blur ?? 0) > 0 ||
    (f.brightness ?? 0) !== 0 ||
    (f.contrast ?? 0) !== 0 ||
    (f.saturation ?? 0) !== 0 ||
    (f.vibrance ?? 0) !== 0 ||
    (f.hue ?? 0) !== 0 ||
    (f.noise ?? 0) > 0 ||
    (f.pixelate ?? 0) > 1 ||
    f.grayscaleMode !== undefined ||
    f.invert === true ||
    f.sharpen === true ||
    f.emboss === true ||
    f.sepia === true ||
    f.blackWhite === true ||
    f.brownie === true ||
    f.vintage === true ||
    f.technicolor === true ||
    f.kodachrome === true ||
    f.polaroid === true
  );
}

/** 参数签名：固定键序拼接，用于缓存去重与「参数是否变化」比较 */
export function imageFilterKey(src: string, f: ImageFilters): string {
  return [
    src,
    f.blur ?? 0,
    f.brightness ?? 0,
    f.contrast ?? 0,
    f.saturation ?? 0,
    f.vibrance ?? 0,
    f.hue ?? 0,
    f.noise ?? 0,
    f.pixelate ?? 0,
    f.grayscaleMode ?? '',
    f.invert ? 1 : 0,
    f.sharpen ? 1 : 0,
    f.emboss ? 1 : 0,
    f.sepia ? 1 : 0,
    f.blackWhite ? 1 : 0,
    f.brownie ? 1 : 0,
    f.vintage ? 1 : 0,
    f.technicolor ? 1 : 0,
    f.kodachrome ? 1 : 0,
    f.polaroid ? 1 : 0
  ].join('|');
}

/**
 * 光栅化失败（跨域污染、解码失败、画布不可用）时的降级外观。
 *
 * 只保留 CSS filter 能表达的那部分，且按「与 fabric 同向」的近似换算：
 * 亮度/对比度/饱和度按乘性折 1+x，灰度取全量，色相按 fabric 的 rotation*180 度。
 * 卷积与胶片色调读不到像素就没法还原，这里如实不生效 —— 降级只发生在
 * 位图管线走不通的少数图片上，正常同源图一律走精确路径。
 */
export function imageFilterFallbackCss(f: ImageFilters): string {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  const parts: string[] = [];
  if ((f.blur ?? 0) > 0) parts.push(`blur(${round(f.blur ?? 0)}px)`);
  if ((f.brightness ?? 0) !== 0) parts.push(`brightness(${round(Math.max(0, 1 + (f.brightness ?? 0)))})`);
  if ((f.contrast ?? 0) !== 0) parts.push(`contrast(${round(Math.max(0, 1 + (f.contrast ?? 0)))})`);
  if ((f.saturation ?? 0) !== 0) parts.push(`saturate(${round(Math.max(0, 1 + (f.saturation ?? 0)))})`);
  if ((f.hue ?? 0) !== 0) parts.push(`hue-rotate(${round((f.hue ?? 0) * 180)}deg)`);
  if (f.grayscaleMode !== undefined) parts.push('grayscale(1)');
  if (f.sepia === true) parts.push('sepia(1)');
  if (f.invert === true) parts.push('invert(1)');
  return parts.join(' ');
}

// ============================================================
// 位图构建与缓存
// ============================================================

const readyCache = new Map<string, FilteredImage>();
const failedKeys = new Set<string>();
const pendingTasks = new Map<string, Promise<void>>();
const elementCache = new Map<string, Promise<HTMLImageElement | null>>();

/** 已构建好的滤镜位图；未就绪或参数中性时返回 null（调用方走原图） */
export function peekFilteredImage(src: string, f: ImageFilters): FilteredImage | null {
  if (!src || !hasActiveImageFilters(f)) return null;
  const key = imageFilterKey(src, f);
  const hit = readyCache.get(key);
  if (!hit) return null;
  // Map 保持插入序：删了再塞回即「最近使用」，供淘汰时取队首
  readyCache.delete(key);
  readyCache.set(key, hit);
  return hit;
}

/**
 * 准备（必要时构建）滤镜位图。返回 true 表示构建成功、随后 peek 能取到结果。
 * 同一签名并发调用只跑一次运算；失败会记住，避免在渲染循环里反复重算。
 */
export function prepareFilteredImage(src: string, f: ImageFilters): Promise<boolean> {
  if (!src || !hasActiveImageFilters(f)) return Promise.resolve(false);
  const key = imageFilterKey(src, f);
  if (readyCache.has(key)) return Promise.resolve(true);
  if (failedKeys.has(key)) return Promise.resolve(false);
  const running = pendingTasks.get(key);
  if (running) return running.then(() => readyCache.has(key));
  const task = buildFilteredImage(src, f)
    .then(result => {
      if (!result) {
        failedKeys.add(key);
        return;
      }
      store(key, result);
    })
    .catch(() => {
      // 构建失败（跨域 / 解码 / 画布异常）统一记为不可用，调用方据此降级
      failedKeys.add(key);
    })
    .finally(() => {
      pendingTasks.delete(key);
    });
  pendingTasks.set(key, task);
  return task.then(() => readyCache.has(key));
}

function store(key: string, value: FilteredImage) {
  readyCache.set(key, value);
  while (readyCache.size > CACHE_LIMIT) {
    const oldest = readyCache.keys().next();
    if (oldest.done) break;
    readyCache.delete(oldest.value);
  }
}

async function buildFilteredImage(src: string, f: ImageFilters): Promise<FilteredImage | null> {
  const image = await loadElement(src);
  if (!image) return null;
  const natural = Math.max(image.naturalWidth, image.naturalHeight);
  if (natural <= 0) return null;
  const scale = Math.min(1, MAX_EDGE / natural);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, width, height);
  // 跨域图片会在这里抛 SecurityError：让异常冒到 prepare 的 catch，走降级而不是输出全黑图
  const imageData = ctx.getImageData(0, 0, width, height);
  for (const filter of await createPixelFilters(f)) filter.applyTo2d({ imageData });
  ctx.putImageData(imageData, 0, 0);
  // 已成图，编码不会再失败（画布未被污染时 getImageData 已先通过）
  return { canvas, dataUrl: canvas.toDataURL('image/webp', 0.92) };
}

function loadElement(src: string): Promise<HTMLImageElement | null> {
  const hit = elementCache.get(src);
  if (hit) return hit;
  const task = new Promise<HTMLImageElement | null>(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
  if (elementCache.size >= CACHE_LIMIT) {
    const oldest = elementCache.keys().next();
    if (!oldest.done) elementCache.delete(oldest.value);
  }
  elementCache.set(src, task);
  return task;
}

/**
 * 参数 → fabric 滤镜实例。顺序固定（不是用户在面板上的点击顺序），
 * 保证同一组参数在任何机器、任何一次渲染上结果一致。
 * 参数值原样透传，与 design 传入的完全相同。
 */
async function createPixelFilters(f: ImageFilters): Promise<PixelFilter[]> {
  const { filters } = await import('fabric');
  const list: PixelFilter[] = [];
  const push = (filter: unknown) => list.push(filter as PixelFilter);
  const blur = f.blur ?? 0;
  if (blur > 0) push(new filters.Blur({ blur }));
  const brightness = f.brightness ?? 0;
  if (brightness !== 0) push(new filters.Brightness({ brightness }));
  const contrast = f.contrast ?? 0;
  if (contrast !== 0) push(new filters.Contrast({ contrast }));
  const saturation = f.saturation ?? 0;
  if (saturation !== 0) push(new filters.Saturation({ saturation }));
  const vibrance = f.vibrance ?? 0;
  if (vibrance !== 0) push(new filters.Vibrance({ vibrance }));
  const hue = f.hue ?? 0;
  if (hue !== 0) push(new filters.HueRotation({ rotation: hue }));
  if (f.grayscaleMode) push(new filters.Grayscale({ mode: f.grayscaleMode }));
  const noise = f.noise ?? 0;
  if (noise > 0) push(new filters.Noise({ noise }));
  const pixelate = f.pixelate ?? 0;
  if (pixelate > 0) push(new filters.Pixelate({ blocksize: pixelate }));
  if (f.invert === true) push(new filters.Invert());
  if (f.sepia === true) push(new filters.Sepia());
  if (f.sharpen === true) push(new filters.Convolute({ matrix: SHARPEN_MATRIX }));
  if (f.emboss === true) push(new filters.Convolute({ matrix: EMBOSS_MATRIX }));
  if (f.blackWhite === true) push(new filters.BlackWhite());
  if (f.brownie === true) push(new filters.Brownie());
  if (f.vintage === true) push(new filters.Vintage());
  if (f.technicolor === true) push(new filters.Technicolor());
  if (f.kodachrome === true) push(new filters.Kodachrome());
  if (f.polaroid === true) push(new filters.Polaroid());
  return list;
}
