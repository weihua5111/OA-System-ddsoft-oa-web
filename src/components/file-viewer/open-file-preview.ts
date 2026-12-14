import { reactive } from 'vue';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { isFilePreviewHostMounted, requestFilePreviewHost, waitForFilePreviewHost } from './host-bootstrap';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import { isFileTooLargeForOnlinePreview, tooLargePreviewMessage } from './preview-limits';
import {
  fileNameFromPath,
  isFileViewerEnabled,
  isFlyfishOfficePreviewable,
  isOpenFileViewerEnabled,
  isOpenFileViewerPreviewable,
  resolvePreviewFileUrl,
  useNativePdfViewer
} from './resolve-file-url';

/**
 * 全站统一文件预览入口参数。
 * 业务侧只需调用 openFilePreview({ ... })，无需各自对接各预览引擎。
 */
export interface OpenFilePreviewOptions {
  /** 展示名（含扩展名，用于选渲染器） */
  fileName?: string;
  /**
   * 存储相对路径或可访问 URL
   * 例：`/im/2026-09/a.docx`、`/filemanager/...`、完整 http(s)
   */
  fileHref?: string;
  /** 与 fileHref 同义，便于各业务字段兼容 */
  url?: string;
  fileUrl?: string;
  path?: string;
  /** filemanager 等有库表 ID 时传入，优先走后端 /file/preview/{id} */
  fileId?: string | number | null;
  /**
   * 浏览器鉴权拉取地址；一般可不传，由 fileHref 自动归一化。
   * IM 若已用 resolveImStaticUrl，也可直接传入。
   */
  viewerUrl?: string;
  title?: string;
  /** 文件字节数；超过配置上限则只提供下载，不在线预览 */
  fileSize?: number | null;
  /**
   * 20261025-chenweihua：打开模式。
   *
   * <p>view（默认）= 只读查看；edit = 可编辑。
   * 传 edit 时，弹窗会直接以可编辑模式打开（前提是 OnlyOffice 可用且该类型可编辑）。</p>
   */
  mode?: 'edit' | 'view';
  /**
   * 20261111-chenweihua：新建场景由后端 /mini/create 带回的引擎意图。
   * 仅作为 /office/route 无答复时的兜底，不改变「引擎以后端为准」的原则。
   */
  engineHint?: string | null;
  /**
   * 20261114-chenweihua：脑图编辑后的保存动作。
   *
   * <p>导图编辑器（simple-mind-map）纯前端改数据，落盘方式由调用方决定 ——
   * 文件管理器传自己的实现（按 fileId 覆盖写回原文件），其它业务不传则只保留导出下载。
   * 由 blob 抛出的字节已按原文件格式序列化（.xmind 是 zip，其余是 JSON）。</p>
   */
  onSaveMindMap?: (blob: Blob) => void | Promise<void>;
  /**
   * 20261114-chenweihua：脑图「另存为」动作 —— 以当前内容新建一个文件副本。
   * 不传时工具栏的另存为按钮不做任何落盘（用户仍可用导出下载）。
   */
  onSaveMindMapAs?: (blob: Blob) => void | Promise<void>;
  /**
   * 20261126-chenweihua：新标签页里按 fileId 取真实字节（/fe/file-manager/download/byId）。
   *
   * <p>文件管理器的 fileHref 历史数据口径不一（切片上传写的下载地址后端没有路由、
   * 拷贝/模板文件落在 /tmp），新标签页直拉 fileHref 必然 404。传 true 时独立预览页
   * 会先按 ID 走带鉴权的下载接口取 Blob，再交给预览引擎；取不到再退回 fileHref。
   * 只有 fileId 确实指向文件管理库表的业务才应传 true，其它业务的 ID 不是这张表的。</p>
   */
  contentById?: boolean;
}

interface FilePreviewState {
  show: boolean;
  fileName: string;
  fileHref: string;
  viewerUrl: string;
  fileId: string | number | null;
  title: string;
  fileSize: number | null;
  /** 过大：弹层只展示下载提示，不挂载预览引擎 */
  skipOnline: boolean;
  skipReason: string;
  /** 20261025-chenweihua：打开模式 */
  mode: 'edit' | 'view';
  /** 20261111-chenweihua：新建场景的引擎意图，非新建恒为 null */
  engineHint: string | null;
  /** 20261114-chenweihua：脑图保存回调，仅调用方注入时存在 */
  onSaveMindMap: ((blob: Blob) => void | Promise<void>) | null;
  /** 20261114-chenweihua：脑图另存为回调，仅调用方注入时存在 */
  onSaveMindMapAs: ((blob: Blob) => void | Promise<void>) | null;
}

/**
 * 20261114-chenweihua：预览状态必须是<b>整页唯一</b>的，不能只做成模块单例。
 *
 * <p>踩过的坑：Vite 热更新会重新执行本模块，产生第二份 `state` ——
 * 业务页面（刚被 HMR 重新求值的 import 链）往新 state 写 `show=true`，
 * 而早已挂载的 FilePreviewHost 还绑着旧 state，没人渲染
 * ⇒ 表现正是「点文件没反应，刷新整个浏览器又好了」。</p>
 *
 * <p>把状态挂到 window 上：无论模块被求值几次，拿到的都是同一个 reactive 对象；
 * 生产环境行为不变（本来也只执行一次）。</p>
 */
const PREVIEW_STATE_KEY = '__oaFilePreviewState';

function createPreviewState(): FilePreviewState {
  return reactive<FilePreviewState>({
    show: false,
    fileName: 'file',
    fileHref: '',
    viewerUrl: '',
    fileId: null,
    title: '文件预览',
    fileSize: null,
    skipOnline: false,
    skipReason: '',
    mode: 'view',
    engineHint: null,
    onSaveMindMap: null,
    onSaveMindMapAs: null
  });
}

function getSharedPreviewState(): FilePreviewState {
  if (typeof window === 'undefined') return createPreviewState();
  const win = window as unknown as Record<string, unknown>;
  if (!win[PREVIEW_STATE_KEY]) win[PREVIEW_STATE_KEY] = createPreviewState();
  return win[PREVIEW_STATE_KEY] as FilePreviewState;
}

/** 全站唯一预览状态（跨 HMR 模块实例共享） */
const state = getSharedPreviewState();

function pickRawHref(opts: OpenFilePreviewOptions): string {
  return String(opts.fileHref || opts.url || opts.fileUrl || opts.path || '').trim();
}

const FILE_NAME_EXT_RE = /\.[a-z0-9]{1,8}$/i;

/**
 * 展示名必须是以合法扩展名结尾的文件名：所有预览引擎都靠它选通道。
 * 业务侧偶尔会把整行文本或无扩展名的标签传进来，此时退回从 URL 路径推断，
 * 避免所有引擎都判不出类型、最后只剩「暂不支持在线预览」。
 */
function resolvePreviewName(opts: OpenFilePreviewOptions, raw: string, viewer: string): string {
  const explicit = (opts.fileName && String(opts.fileName).trim()) || '';
  if (explicit && FILE_NAME_EXT_RE.test(explicit)) return explicit;
  const fromPath = fileNameFromPath(raw) || fileNameFromPath(viewer) || '';
  if (fromPath && FILE_NAME_EXT_RE.test(fromPath)) return fromPath;
  return explicit || fromPath || '文件';
}

/** 20261106-chenweihua：预览入参归一，新窗口与站内弹层两条路径共用，避免两处算法漂移 */
function buildPreviewPayload(opts: OpenFilePreviewOptions) {
  const raw = pickRawHref(opts);
  const viewer = (opts.viewerUrl && String(opts.viewerUrl).trim()) || resolvePreviewFileUrl(raw);
  const name = resolvePreviewName(opts, raw, viewer);
  const hasFileId = opts.fileId !== null && opts.fileId !== undefined && opts.fileId !== '';
  const size = opts.fileSize != null && Number.isFinite(Number(opts.fileSize)) ? Number(opts.fileSize) : null;
  const mode: 'edit' | 'view' = opts.mode === 'edit' ? 'edit' : 'view';
  return { raw, viewer, name, hasFileId, size, mode };
}

/**
 * 20261126-chenweihua：全站统一预览页路径（页面实现见 FilePreviewStandalonePage.vue）。
 * 必须与 router/routes/builtin.ts 的 FILE_PREVIEW_ROUTE.path 一致，只此一份定义。
 */
export const FILE_PREVIEW_PAGE_PATH = '/file-preview';

/**
 * 20261126-chenweihua：把预览所需字段拼成新标签页的 query。
 *
 * <p>新标签页是独立页面，拿不到调用方的内存态，文件 ID / 名称 / 地址 / 大小 / 模式
 * 只能通过 URL 带过去；用 URLSearchParams 保证中文名与 `&` 等字符正确转义。</p>
 */
function buildStandalonePreviewUrl(
  opts: OpenFilePreviewOptions,
  payload: ReturnType<typeof buildPreviewPayload>
): string {
  // 部署在子路径时 BASE_URL 不是 '/'，去掉尾部斜杠再拼，避免出现 //file-preview
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  const query = new URLSearchParams();
  query.set('mode', payload.mode);
  if (payload.hasFileId) query.set('fileId', String(opts.fileId));
  if (payload.name) query.set('fileName', payload.name);
  if (payload.raw) query.set('fileHref', payload.raw);
  if (payload.viewer) query.set('viewerUrl', payload.viewer);
  if (payload.size !== null) query.set('fileSize', String(payload.size));
  // 新建场景的引擎意图与「按 ID 取字节」标记一并带过去，独立页据此走与弹层相同的判定
  if (opts.engineHint) query.set('engineHint', opts.engineHint);
  if (opts.contentById) query.set('byId', '1');
  return `${base}${FILE_PREVIEW_PAGE_PATH}?${query.toString()}`;
}

/** 20261126-chenweihua：blob:/data: 只在创建它的文档里有效，新标签页拿不到，只能留在站内弹层 */
function isDocumentOnlyUrl(url: string): boolean {
  return /^(blob|data):/i.test(url.trim());
}

/**
 * 20261126-chenweihua：只有 Office 文档才开新浏览器标签页（用户要求按类型区分）：
 * 图片、PDF 等其它类型一律留在当前页的站内弹层里打开，不另开标签页。
 * 与编辑页支持的格式口径一致（docx/xlsx/pptx），老 .doc/.xls/.ppt 也归 Office 家族。
 */
const OFFICE_WINDOW_EXTS = new Set(['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']);

/** 按展示名末尾扩展名判断是否 Office 文档（展示名已由 resolvePreviewName 归一） */
function isOfficeFileName(name: string): boolean {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name.trim());
  return m ? OFFICE_WINDOW_EXTS.has(m[1].toLowerCase()) : false;
}

/**
 * 20261204-chenweihua：记录「刚刚在新浏览器窗口里打开过哪份文件」。
 *
 * <p>必须挂在 window 上，不能用模块变量：开发环境 HMR 会重新求值本模块，
 * 全局拦截器与业务入口可能引用不同模块实例，模块级变量互相看不见，守卫就形同虚设。</p>
 *
 * <p>判等不用地址 —— 同一文件在不同入口会拿到 `/im/x.docx`、`/api/file/...` 等不同写法。
 * 这里用「归一文件名去掉扩展名」比较；另外把「名字里判不出类型」的脏调用也当作同一份文件，
 * 否则业务入口传个没扩展名的名字（展示名退化成“文件”）就会绕过守卫，再弹一次框。</p>
 */
const WINDOW_OPEN_MEMORY_MS = 3000;
const WINDOW_OPEN_MEMO_KEY = '__oaFilePreviewWindowOpenMemo';

/**
 * 20261215-chenweihua：判定「属于同一次点击」的兜底时间上限。
 *
 * <p>主判据是下面的手势序号；这个值只用来兜「没有手势事件参与」的纯程序调用
 * （几个入口连着同步调预览，中间隔着 await）。一次点击派生的补调用间隔是毫秒级，
 * 人手再点另一个文件光是移动鼠标就远超过这个值，所以落在窗口内一律当作重复入口。</p>
 */
const SAME_CLICK_MEMORY_MS = 400;

/**
 * 20261215-chenweihua：手势序号的有效期上限 —— 防止某个流程长时间不再产生手势事件，
 * 把之后的预览请求一直误当成「那次点击的补调用」给吞掉。
 */
const GESTURE_MEMORY_MS = 10000;

/**
 * 20261215-chenweihua：同一次用户手势的序号，用 pointerdown / keydown 当事件边界。
 *
 * <p><b>为什么光靠时间差不够</b>：第二个入口可能夹着 await（先取字节、先问后端路由），
 * 几百毫秒甚至几秒后才回来；而「用户又点了一次」必然先触发 pointerdown / keydown。
 * 于是每次手势自增序号，开预览时把当时的序号记进 memo：序号没变 = 还是那一次点击，
 * 无论中间隔了多久都不允许再走第二条通道（弹框 / 新浏览器窗口只能出一个）。</p>
 *
 * <p>和预览状态一样挂 window：HMR 重新求值本模块要共用同一份计数，且监听器只绑一次。</p>
 */
const GESTURE_SEQ_KEY = '__oaFilePreviewGestureSeq';
const GESTURE_BOUND_KEY = '__oaFilePreviewGestureBound';

/** 当前手势序号；没有 window（SSR / 单测环境未就绪）时恒为 0，退化成只按时间判 */
function currentGestureSeq(): number {
  if (typeof window === 'undefined') return 0;
  return Number((window as unknown as Record<string, unknown>)[GESTURE_SEQ_KEY]) || 0;
}

/** 绑定手势边界监听（捕获阶段，先于业务自己的监听器看到这次点击/按键） */
function bindGestureTracker(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const win = window as unknown as Record<string, unknown>;
  if (win[GESTURE_BOUND_KEY]) return;
  win[GESTURE_BOUND_KEY] = true;
  const onGesture = () => {
    win[GESTURE_SEQ_KEY] = currentGestureSeq() + 1;
  };
  document.addEventListener('pointerdown', onGesture, true);
  document.addEventListener('keydown', onGesture, true);
}

bindGestureTracker();

/** 最近一次开窗记录：时间 + 展示名 + 去扩展名的主干 + 当时的手势序号 */
interface WindowOpenMemo {
  at: number;
  name: string;
  stem: string;
  seq: number;
}

/** 文件名主干（去扩展名、小写）：跨入口判同一份文件最稳的维度 */
function stemOf(name: string): string {
  return String(name || '')
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .trim()
    .toLowerCase();
}

function markWindowOpened(name: string): void {
  if (typeof window === 'undefined') return;
  (window as unknown as Record<string, unknown>)[WINDOW_OPEN_MEMO_KEY] = {
    at: Date.now(),
    name: String(name || ''),
    stem: stemOf(name),
    seq: currentGestureSeq()
  } as WindowOpenMemo;
}

/**
 * 20261215-chenweihua：这次预览请求是不是「刚已经被新窗口那一条通道接走了」。
 *
 * <p>判据由强到弱：同一次手势（不看文件名，中间有 await 也认）→ 400ms 内的补调用 →
 * 名字判不出类型 → 3 秒内同名（双击同一个文件不重复开）。命中任何一条都不再走站内弹层，
 * 保证一次点击只出现一种打开方式。</p>
 */
function openedInWindowRecently(name: string): boolean {
  const memo =
    (typeof window === 'undefined'
      ? null
      : ((window as unknown as Record<string, unknown>)[WINDOW_OPEN_MEMO_KEY] as WindowOpenMemo | undefined)) || null;
  if (!memo || !memo.at) return false;
  const elapsed = Date.now() - memo.at;
  // 同一次用户手势内的重复入口：哪怕两边名字对不上（一路拿库表原始名、一路拿下载地址末段名）、
  // 哪怕中间夹了几百毫秒的 await，也只认已经开出的那个新窗口
  if (elapsed < GESTURE_MEMORY_MS && memo.seq === currentGestureSeq()) return true;
  if (elapsed >= WINDOW_OPEN_MEMORY_MS) return false;
  if (elapsed < SAME_CLICK_MEMORY_MS) return true;
  // 名字里没有合法扩展名 = 判不出类型，多半是同一次点击的另一个入口
  if (!FILE_NAME_EXT_RE.test(String(name || ''))) return true;
  const stem = stemOf(name);
  return Boolean(stem) && stem === memo.stem;
}

/**
 * 20261126-chenweihua：只尝试新标签页打开，不碰站内弹层状态；返回 false 表示本次不该/开不出来。
 *
 * <p><b>为什么要单独暴露</b>：window.open 必须发生在用户手势的同步调用栈里，
 * 任何 await 之后再开都会被 Chrome 判为弹窗拦截。文件管理器等调用方需要先同步走这里，
 * 返回 false（非 Office 类型、地址是 blob:/data:、站内弹层已开着、或弹窗被拦截）再走站内弹层通道。</p>
 *
 * <p>20261215-chenweihua：返回值只看「这份文件归哪条通道」，不等于「本次真的新建了标签页」——
 * 同一次点击已经开出过窗口时这里同样返回 true，调用方照常收尾，不要再回退弹层。</p>
 */
export function tryOpenFilePreviewWindow(opts: OpenFilePreviewOptions): boolean {
  const payload = buildPreviewPayload(opts);
  if (!payload.raw && !payload.viewer && !payload.hasFileId) return false;
  // 20261126-chenweihua：非 Office（图片/PDF 等）直接返回 false，调用方回退站内弹层 ——
  // 类型判定收口在这一个函数里，openFilePreview 与文件管理器两条入口共用，不会各判各的
  if (!isOfficeFileName(payload.name)) return false;
  if (isDocumentOnlyUrl(payload.raw) || isDocumentOnlyUrl(payload.viewer)) return false;
  // 20261215-chenweihua：同一次点击已经开出新窗口的（多个入口各调一次本函数），不再开第二个标签页。
  // 返回 true 而不是 false —— 语义是「这份文件已经由新窗口那条通道接管」，调用方据此收尾，
  // 不能回退到站内弹层，否则又变成「弹框 + 新窗口」两份。
  // 会重复调到这里的实际链路：
  // ① 业务自己调 openFilePreview 之外，同一次点击还可能有代码直接 window.open(文档地址)，
  //    被 patchWindowOpen 认成「这是要预览文件」再转一道 openFilePreview，两边各进一次这里；
  // ② 业务自己的 @click 之外，同一次点击还可能冒泡到节点跳转 / 链接动作，两边各调一次，
  //    且两边拿到的展示名未必一致（一路是库表里的原始文件名，一路是从下载地址末段推出来的），
  //    所以这里靠「同一次手势 / 同一次点击」判定挡掉，光比文件名会漏。
  if (openedInWindowRecently(payload.name)) return true;
  // 20261215-chenweihua：站内弹层这条通道已经占用（页面上有预览弹层，或本次刚把弹层置开还没挂载）
  // 时，不再另开浏览器标签页 —— 一次点击只允许一种打开方式。这里返回 false 让调用方把这份文件
  // 直接换进现有弹层（openInPagePreview 会重算标题/地址/模式），整屏始终只有一份预览。
  // 弹层挂载失败导致 show 悬空的情况，由 openInPagePreview 里那句 closeFilePreview 兜掉。
  if (state.show) return false;
  const win = window.open(buildStandalonePreviewUrl(opts, payload), '_blank');
  if (win === null) return false;
  // 记住这次确实开出了新窗口：同一份文件的其它入口在记忆窗口内不再往本窗口弹框，
  // 同一次点击内的重复入口也不再开第二个标签页（判定见 openedInWindowRecently）
  markWindowOpened(payload.name);
  return true;
}

/**
 * 打开全站统一文件预览 —— 系统里唯一的一个预览阅读器，任何业务都只从这里进：
 * 图片直接显示 → PDF 走系统里的 pdf.js 插件（失败再落 kkFileView / 浏览器自带阅读器）
 * → open-file-viewer → Flyfish → kkFileView → 下载兜底。
 *
 * <p><b>业务侧接入只有一条</b>：`import { openFilePreview } from '@/components/file-viewer'`，
 * 传 `{ fileName, fileHref }`（有库表 ID 就带 `fileId`，知道大小就带 `fileSize`）。
 * 不要自己拼 URL 去 window.open / iframe：后端响应带 X-Frame-Options: DENY，
 * 直接嵌地址必然白屏，降级顺序也在 CascadeFilePreviewModal 里统一管着。</p>
 *
 * <p>20261126-chenweihua：按文件类型区分打开方式（用户要求，且同一份文件只打开一次）：
 * Office 文档（doc/docx/xls/xlsx/ppt/pptx）window.open 到 /file-preview 独立页，
 * 当前页完全不动；图片、PDF 等其它类型一律走当前页的站内弹层，不另开标签页。
 * Office 但地址是 blob:/data:（跨标签页取不到）或 window.open 被浏览器拦截
 * （典型是 await 之后调用，已丢失用户手势）时，也回退站内弹层，保证「点了有反应」。
 * 20261204-chenweihua：一句话口径 —— 只要新浏览器窗口成功打开了，本窗口就不弹框。
 * 20261215-chenweihua：反向同理，且合起来是一条硬规矩 —— 一次点击只允许一种打开方式：
 * 弹层已占用就不再开新标签页（把文件换进现有弹层），新窗口已开出就不再弹层。</p>
 */
export function openFilePreview(opts: OpenFilePreviewOptions): void {
  const payload = buildPreviewPayload(opts);

  // 20261126-chenweihua：Office 新标签页开成功就直接返回 —— 引擎预热/字节预拉都发生在
  // 新标签页自己的窗口里，这里再预热纯属白占当前页带宽；非 Office 恒走下面的站内弹层
  if (tryOpenFilePreviewWindow(opts)) {
    // 走到这里还带着 show，只剩一种组合：同一次点击里先弹了层、后又命中「已开过新窗口」的判定。
    // 以已经开出的新窗口为准，把本窗口这份弹层关掉，仍然只留一种打开方式
    if (state.show) closeFilePreview();
    return;
  }

  // 这份文件刚刚已经在新窗口里打开了（同一次点击的另一个入口 / 业务 await 后的补调用）：
  // 本窗口不再弹框，否则就是「新窗口 + 弹框」两份同时出现
  if (openedInWindowRecently(payload.name)) return;

  openInPagePreview(opts);
}

/**
 * 20261126-chenweihua：站内弹层（原 20261110 起的唯一通道，逻辑原样保留）。
 * 图片/PDF 等非 Office 类型恒走这里；Office 仅在 blob:/data: 地址（跨标签页无效）
 * 或 window.open 被浏览器拦截时回退到这里。
 */
function openInPagePreview(opts: OpenFilePreviewOptions): void {
  const { raw, viewer, name, hasFileId, size, mode } = buildPreviewPayload(opts);

  if (!raw && !viewer && !hasFileId) {
    window.$message?.warning('文件地址不存在');
    return;
  }

  const tooLarge = isFileTooLargeForOnlinePreview(size);

  state.fileName = name;
  state.fileHref = raw || viewer;
  state.viewerUrl = viewer || resolvePreviewFileUrl(raw);
  state.fileId = opts.fileId ?? null;
  state.title = opts.title || '文件预览';
  state.fileSize = size;
  state.skipOnline = tooLarge;
  state.skipReason = tooLarge ? tooLargePreviewMessage(size) : '';
  // 20261025-chenweihua：打开模式。默认只读，业务显式要编辑时才进 edit。
  state.mode = mode;
  state.engineHint = opts.engineHint ?? null;
  // 20261114-chenweihua：脑图保存回调随本次打开一起带入，关闭/换文件时清空
  state.onSaveMindMap = opts.onSaveMindMap ?? null;
  state.onSaveMindMapAs = opts.onSaveMindMapAs ?? null;
  // 20261110-chenweihua：预览层由宿主 FilePreviewHost 渲染。白名单外的页面（或本会话
  // 第一次点文件）宿主还没挂载，这里顺手请求挂载即可 —— state 是本模块的响应式单例，
  // 宿主 chunk 到位后读同一份 state 立刻出弹层，调用方不必 await，也就不引入点击延迟。
  requestFilePreviewHost();
  state.show = true;
  // 20261114-chenweihua：宿主 chunk 没拉下来时（弱网 / 热更新换了模块实例），
  // state 改了却没人渲染，用户看到的就是「点了文件没反应」。等一轮，仍挂不上就明说，
  // 不要静默 —— 静默正是「偶发不预览、刷新才好」最大的迷惑来源。
  if (!isFilePreviewHostMounted()) {
    void waitForFilePreviewHost().then(() => {
      if (!isFilePreviewHostMounted() && state.show) {
        // 20261215-chenweihua：弹层既然渲染不出来，就把这份 show 一起收掉 ——
        // openFilePreview 现在以 state.show 为准判断「站内弹层这条通道已经占用」，
        // 留着它会让之后的 Office 文档永远不再开新窗口，退化成点了没反应。
        closeFilePreview();
        window.$message?.warning('预览组件加载失败，请刷新页面后重试');
      }
    });
  }

  if (tooLarge) {
    // 过大：不预热、不预拉
    cancelFlyfishPrefetch();
    window.$message?.warning(state.skipReason);
    return;
  }

  // 打开瞬间：引擎紧急预热 + 目标文件预拉（URL→File 预取池，pdf.js / open-file-viewer 消费）
  // 20261110-chenweihua：PDF 的首选通道就是系统里的 pdf.js 插件，所以 PDF 也照常预热引擎脚本
  // （Flyfish preset-office 会按 fileType 只挂 pdf 渲染器）+ 在这一瞬间就把字节拉起来。
  // 只有一种情况能跳过预热：useNativePdfViewer 为真 —— pdf.js 通道接不了这份文件
  // （后台关掉 Flyfish / 类型不在册）且宿主真带 PDF 插件，此时弹窗走 iframe 吃 blob 地址，
  // 3MB 多的引擎脚本纯属白加载。
  const href = state.viewerUrl || state.fileHref;
  if (!useNativePdfViewer(name)) prefetchFilePreviewEngines({ urgent: true });
  if (href && canPrefetchPool(name)) startFlyfishPrefetch(href, name);
}

/** 文件是否值得走 URL→File 预取池（open-file-viewer 或 Flyfish 任一引擎可能消费） */
function canPrefetchPool(name: string): boolean {
  return (
    (isOpenFileViewerEnabled() && isOpenFileViewerPreviewable(name)) ||
    (isFileViewerEnabled() && isFlyfishOfficePreviewable(name))
  );
}

export function closeFilePreview(): void {
  state.show = false;
  cancelFlyfishPrefetch();
  // 关闭动画后清空，便于引擎卸载与 GC
  window.setTimeout(() => {
    if (state.show) return;
    state.fileName = 'file';
    state.fileHref = '';
    state.viewerUrl = '';
    state.fileId = null;
    state.title = '文件预览';
    state.fileSize = null;
    state.skipOnline = false;
    state.skipReason = '';
    state.mode = 'view';
    state.engineHint = null;
    state.onSaveMindMap = null;
    state.onSaveMindMapAs = null;
  }, 320);
}

/** 供 FilePreviewHost 绑定 */
export function useFilePreviewState() {
  return state;
}

export function downloadCurrentPreviewFile(): void {
  const url = state.viewerUrl || resolvePreviewFileUrl(state.fileHref);
  if (!url) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = state.fileName || 'file';
  link.target = '_blank';
  link.rel = 'noopener';
  // 即使将来 isTrusted 语义变化，也不要被自动预览再次拦截
  link.setAttribute('data-no-file-preview', '');
  link.setAttribute('data-download-only', '');
  link.click();
}
