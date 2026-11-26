<script setup lang="ts">
/**
 * 统一文件预览弹窗：图片原生 → OnlyOffice → open-file-viewer(@open-file-viewer/*) → Flyfish(@file-viewer/vue3) → kkFileView → 下载
 *
 * - OnlyOffice 为最优先通道：后台说它启用且可用、且文件类型归它管时，查看与编辑统一走它
 * - open-file-viewer 为次优先在线预览（纯前端，覆盖 office/pdf/文本/媒体/压缩包/邮件等宽泛类型）
 * - Flyfish 为第三通道（office preset），open-file-viewer 失败/关闭时接管
 * - 三者均失败：若 kk 可用则降级 kkFileView；kk 失败/不可用则仅下载
 * - kk 是否可用以后台 /file/preview/status/kk 为准（不前端狂探）
 *
 * 20261025-chenweihua：插入 OnlyOffice 通道。
 * 【为什么插在最前面】全站 35 处业务预览入口都汇到 openFilePreview() → 本弹窗，
 *   所以这里是「全局切换」唯一的必改点 —— 改这里，所有模块一次性接管，业务侧零改动。
 * 【为什么仍保留后面的通道】后台没启用 OnlyOffice、或 DS 不可用、或该文件类型
 *   不归 OnlyOffice 管时，必须原样回落到原来的链路，不能把功能改没了。
 *
 * 20261111-chenweihua：首位插入 oa-office 通道，判定同样来自后端路由答复。
 */
import { computed, defineAsyncComponent, h, nextTick, ref, watch } from 'vue';
import { NButton, NIcon, NImage, NInput, NModal, NSpin, NTag } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';
// 20261026-陈伟华：双击文件名改名直接复用文件管理的重命名接口，
// 【为什么不在宿主页面转发】预览弹窗是全站自动拦截打开的（见 file-preview-auto.ts），
// 点开时页面并不知道自己被打开了，没有可回传改名的上下文；这里就地调用最省一条链路。
import { renameFile } from '@/service/api/filemanager';
import { fetchOfficeRoute } from '@/service/api/office/mini';
import type { OfficeRouteResult } from '@/service/api/office/mini';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { isKkLikelyAvailable, syncKkStatusFromBackend } from './kk-availability';
import {
  fetchOfficePermission,
  getOnlyOfficeUnavailableReason,
  isOnlyOfficeEditable,
  isOnlyOfficeLikelyAvailable,
  isOnlyOfficePreviewable,
  syncOnlyOfficeStatusFromBackend
} from './onlyoffice-availability';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import {
  hasBrowserPdfViewer,
  isBrowserNativePdf,
  isFlyfishPreviewable,
  isMindMapFile,
  isOpenFileViewerEnabled,
  isOpenFileViewerPreviewable
} from './resolve-file-url';
// 20261110-陈伟华：PDF 的兜底档（浏览器自带阅读器）—— 取字节 + blob + 载入/失败态抽成
// NativePdfView 这一份实现，流程表单里内嵌 PDF 的页面也用它，全站不再各写各的 iframe。
// 首选通道是 Flyfish 的 pdf.js（见 DeptFileViewer），本组件只在它接不了时兜底。
import NativePdfView from './NativePdfView.vue';
// 20261115-chenweihua：P2-02 预览动态水印
import PreviewWatermark from './PreviewWatermark.vue';

const props = withDefaults(
  defineProps<{
    show: boolean;
    fileName?: string;
    fileHref?: string;
    viewerUrl?: string;
    fileId?: string | number | null;
    /**
     * 20261025-chenweihua：打开模式。
     *
     * <p>view = 只读查看；edit = 可编辑。
     * 业务侧显式要求编辑时传 edit。</p>
     */
    mode?: 'edit' | 'view';
    /** 前端已知过大：直接下载提示 */
    skipOnline?: boolean;
    skipReason?: string;
    /**
     * 20261111-chenweihua：新建场景由 /mini/create 带回的引擎意图。
     * 只在路由查询没答复时兜底，避免新建好的空白文档被直接甩给 OnlyOffice；
     * 引擎权威仍是后端配置，静态产物可用性另由 OaOfficePreview 预检判定。
     */
    engineHint?: string | null;
    /**
     * 20261106-chenweihua：独立窗口模式。
     *
     * <p>20261110-chenweihua：业务侧点文件已统一改为站内弹层，只有 /file-preview 直链
     * （外链、历史书签）会落到独立窗口页 FilePreviewStandalonePage，那个窗口里只有预览本身，
     * 不需要文件名/通道标签那条标题栏，也没有「关掉弹框」的对象 —— 关闭交给用户关浏览器标签页。</p>
     *
     * <p>传 true 时：不渲染头部标题块、不显示关闭按钮、点遮罩与 ESC 都不关闭；
     * 通道判定、引擎级联、过大文件的兜底提示全部与弹窗模式一致。</p>
     */
    standalone?: boolean;
  }>(),
  {
    fileName: 'file',
    fileHref: '',
    viewerUrl: '',
    fileId: null,
    mode: 'view',
    skipOnline: false,
    skipReason: '',
    engineHint: null,
    standalone: false
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'download'): void;
  /** 20261114-chenweihua：脑图编辑保存，blob 为与原文件同格式的字节 */
  (e: 'save-mindmap', blob: Blob): void;
  /** 20261114-chenweihua：脑图另存为副本 */
  (e: 'save-mindmap-as', blob: Blob): void;
}>();

const AsyncEngineLoading = {
  name: 'AsyncEngineLoading',
  setup() {
    return () => h('div', { class: 'cascade-preview__loading' }, [h(NSpin, { size: 'large' })]);
  }
};

const KkFileViewPreview = defineAsyncComponent({
  loader: () => import('./KkFileViewPreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
const DeptFileViewer = defineAsyncComponent({
  loader: () => import('./DeptFileViewer.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
const OpenFileViewerAdapter = defineAsyncComponent({
  loader: () => import('./OpenFileViewerAdapter.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
/**
 * 20261025-chenweihua：OnlyOffice 通道。
 *
 * <p>用 async 组件而不是静态 import：这个组件会带上 OnlyOffice SDK 的加载逻辑，
 * 静态引入会让它在每个页面首屏都进依赖图 —— 而绝大多数页面并没有文件可看。</p>
 */
const OnlyOfficePreview = defineAsyncComponent({
  loader: () => import('./OnlyOfficePreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

/**
 * 20261111-chenweihua：oa-office 首通道（同源 iframe）。
 * 【为什么用异步组件】编辑器只在真正打开 office 文件时才需要，静态引入会让
 * 每个页面首屏都背上这段 chunk。
 */
const OaOfficePreview = defineAsyncComponent({
  loader: () => import('./OaOfficePreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

/**
 * 20261026-chenweihua：mini-office 通道（iframe 嵌入，双引擎路由的另一端）。
 */
const MiniOfficePreview = defineAsyncComponent({
  loader: () => import('./MiniOfficePreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

/**
 * 20261114-chenweihua：思维导图（.xmind / .mind）纯前端渲染通道。
 *
 * <p>用异步组件：simple-mind-map 内核（svg.js + jszip）体积不小，
 * 只有真打开脑图文件时才下载这段 chunk；组件内部还会二次动态 import 内核本体，
 * 首屏与其它文件预览零负担。</p>
 */
const MindMapPreview = defineAsyncComponent({
  loader: () => import('./MindMapPreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

defineOptions({ name: 'CascadeFilePreviewModal' });

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg']);

const kkFailed = ref(false);
const flyfishFailed = ref(false);
const openFileViewerFailed = ref(false);
/** 20261025-chenweihua：OnlyOffice 通道失败标记 */
const onlyOfficeFailed = ref(false);
/** 20261114-chenweihua：思维导图通道失败标记，置位后回落级联链 */
const mindMapFailed = ref(false);
const engineReady = ref(false);
/** 后端/前端判定过大或 download-only */
const downloadOnly = ref(false);
const downloadOnlyReason = ref('');
/**
 * 20261025-chenweihua：当前用户对这份文件的权限（可查看 / 可编辑）。
 *
 * <p>为 null 表示「还没查到」—— 此时不给编辑入口。
 * 这是刻意的保守取向：权限没拿到就先别给入口，
 * 等查到了再显示，用户最多晚看半秒按钮，不会拿到一个点了打不开的入口。</p>
 */
const filePermission = ref<{ canView?: boolean; canEdit?: boolean } | null>(null);

/**
 * 20261026-chenweihua：双引擎路由结果（后端 /fe/file/office/route 的答复）。
 *
 * <p>null = 还没问到 / 问不到（非 office 类型、fileId 缺失、接口异常）。
 * 引擎选择以它为准 —— 「这个文件该用 OnlyOffice 还是 mini-office」的权威在
 * 后端配置（flowengine.office.engine），前端不写死清单；
 * 拿不到路由时按旧行为走 OnlyOffice 优先的级联链，不能因为路由接口挂了就没法预览。</p>
 */
const officeRoute = ref<OfficeRouteResult | null>(null);
/** mini-office 通道失败标记（iframe 打不开 / 未授权），失败后回落级联链 */
const miniOfficeFailed = ref(false);
/** 20261111-chenweihua：oa-office 通道失败标记，置位后由既有级联链接管 */
const oaOfficeFailed = ref(false);

/** mini-office 能接的类型（与后端空白模板/解析器支持面一致）；其余类型不发起路由查询 */
const MINI_ROUTABLE_EXTS = new Set(['docx', 'xlsx', 'pptx']);

const displayName = computed(() => props.fileName || 'file');

/** 取扩展名（小写、不含点）。改名时用它兜住「用户漏写扩展名」与「想改扩展名」两种情况 */
function extOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

const ext = computed(() => extOf(displayName.value));

/**
 * 20261026-陈伟华：双击改名后头部显示新名字，但不能写回 displayName。
 *
 * <p><b>为什么单独存一份</b>：engineKey 里带了 displayName（见下方 engineKey），
 * 一旦它变了，OnlyOffice / mini-office 组件会按新 key 整体重建 ——
 * 用户正在编辑的内容会连同会话一起丢失。头部只读 headerName，
 * 引擎继续用 displayName，改名对「正在打开的文档」零影响。</p>
 */
const renamedName = ref('');
const headerName = computed(() => renamedName.value || displayName.value);

/** 行内改名态：false = 文件名文本，true = 输入框 */
const renaming = ref(false);
const renameValue = ref('');
const renameInputRef = ref<InstanceType<typeof NInput> | null>(null);

/** 只有拿到文件 ID 的文件才能改名：裸 URL 预览在后端没有可改的记录 */
const canRename = computed(() => {
  const id = props.fileId;
  return id !== null && id !== undefined && id !== '' && Number.isFinite(Number(id));
});

const isImage = computed(() => IMAGE_EXTS.has(ext.value));
/** 20261114-chenweihua：当前文件是不是思维导图（.xmind / .mind / .mm） */
const isMindMap = computed(() => isMindMapFile(displayName.value));
/** 当前文件是否归双引擎（mini-office 侧）管辖的类型 —— 决定要不要发路由查询 */
const isOfficeType = computed(() => MINI_ROUTABLE_EXTS.has(ext.value));
const imageSrc = computed(() => props.viewerUrl || props.fileHref || '');
const fetchUrl = computed(() => props.viewerUrl || props.fileHref || '');

/** 这份文件是不是 PDF —— PDF 的通道选择（pdf.js 优先、浏览器兜底）全部以此为准 */
const isPdf = computed(() => isBrowserNativePdf(displayName.value));

/** 在线预览还有没有得谈：文件没被判过大、业务侧没强制跳过在线 */
const onlinePossible = computed(() => !downloadOnly.value && !props.skipOnline);

/** Flyfish 引擎通道能否接这个类型（只看配置与扩展名，运行期失败另算） */
const canFlyfish = computed(() => onlinePossible.value && isFlyfishPreviewable(displayName.value));

/**
 * 20261110-chenweihua：PDF 的首选通道 —— 系统自带的 pdf.js 插件（Flyfish preset-office）。
 *
 * <p><b>为什么不用浏览器自带阅读器打头</b>：iframe 吃 blob 地址这条路完全依赖宿主的 PDF 插件，
 * 嵌入式 webview（IDE 内置浏览器等）不带该插件时不报错、不下载、什么都不画，
 * 而 pdfViewerEnabled 字段缺失时只能按「能用」处理 —— 用户于是反复看到「一片空白」。
 * pdf.js 自己解析字节，宿主给不给插件都能出画面，各浏览器表现一致。</p>
 *
 * <p><b>为什么 flyfishFailed 参与判定</b>：pdf.js 在运行时真失败（超大扫描件、worker 起不来）
 * 时要能让下一档接管；canFlyfish 只看配置与类型、不带失败标记，直接用它的话
 * 「首选通道失败」会永远堵在这一档，后面的兜底档根本换不进来。</p>
 */
const pdfByFlyfish = computed(() => isPdf.value && canFlyfish.value && !flyfishFailed.value);

/**
 * 20261110-chenweihua：浏览器自带阅读器只作兜底。
 *
 * <p>pdf.js 接不了（通道被关 / 类型不在册）或它渲染失败时才轮到它，且要求宿主真有 PDF 插件：
 * 没有插件时 iframe 是「静默空白」，比不显示更误导人。</p>
 *
 * <p><b>为什么要求拿得到地址</b>：浏览器阅读器靠的就是那个地址。只有 fileId、地址为空时
 * （少数业务只传 ID）iframe 无从下手，此时让级联链照常工作，不能把「至少还能用 kk」堵死。</p>
 */
const nativePdf = computed(
  () => onlinePossible.value && isPdf.value && !pdfByFlyfish.value && hasBrowserPdfViewer() && Boolean(fetchUrl.value)
);

const canOpenFileViewer = computed(
  () =>
    onlinePossible.value &&
    isOpenFileViewerEnabled() &&
    isOpenFileViewerPreviewable(displayName.value) &&
    // 20261110-chenweihua：PDF 不进 open-file-viewer —— 同为 pdf.js 全量解析，却排在 Flyfish 前面，
    // 会把首选通道抢走；扫描件、中文文件名时它失败率更高，失败后还得把字节重下一遍。
    !isPdf.value
);

/**
 * 20261025-chenweihua：OnlyOffice 通道是否可用。
 *
 * <p>几个条件缺一不可：
 * <ol>
 *   <li>后台说 OnlyOffice 已启用且 DS 当前可用；</li>
 *   <li>文件类型归 OnlyOffice 管（扩展名清单来自后台配置）；
 *       编辑模式还要求该类型在「可编辑」清单里 —— pdf 只能看不能改，
 *       给一个点进去改不了的入口比不给更糟；</li>
 *   <li>有 fileId —— 没有 ID 就拿不到文档标识，也没法做权限判定。</li>
 * </ol>
 * 图片走原生预览，不进这条通道。</p>
 */
/**
 * 20261025-chenweihua：真正交给 OnlyOffice 的打开模式。
 *
 * <p><b>为什么要在这里降级</b>：外部传进来的 mode 可能是 'edit'，
 * 但当前用户对这个文件只有只读权。此时若照传 edit，
 * 表现是「编辑器转圈 → 后端 403 → 用户看到一句『文档打开失败』」，
 * 而正确表现是「安静地以只读打开」—— 用户没点编辑，自然也不该被拦。</p>
 *
 * <p>注意这只是<b>前端</b>的降级；后端在 {@code /fe/file/office/open} 里还会再判一次权限，
 * 并把最终结论写进 {@code document.permissions.edit} 交给 DS 落死。</p>
 */
const effectiveMode = computed<'edit' | 'view'>(() => {
  if (props.mode === 'edit' && filePermission.value && filePermission.value.canEdit === false) {
    return 'view';
  }
  return props.mode;
});

/**
 * 20261111-chenweihua：oa-office 首通道。
 *
 * <p>【为什么以路由答复为准】引擎选择的权威是后端 flowengine.office.engine，
 * 前端不写死「哪类文件用哪个编辑器」，只认 engine 与 available；拿不到路由时
 * 不抢通道，原有级联链照旧工作。</p>
 */
const showOaOffice = computed(() => {
  if (downloadOnly.value || props.skipOnline || isImage.value || isPdf.value) return false;
  if (props.fileId === null || props.fileId === undefined || props.fileId === '') return false;
  if (oaOfficeFailed.value) return false;
  const route = officeRoute.value;
  // 20261111-chenweihua：新建时 /mini/create 已经把引擎意图带回来了；路由接口偶发
  // 失败不能让刚建好的空白文档落到别的引擎。路由有答复时一律以答复为准。
  const hintedOaOffice = !route && props.engineHint === 'oa-office';
  if (!hintedOaOffice) {
    if (!route || route.engine !== 'oa-office' || !route.available) return false;
  }
  if (filePermission.value && filePermission.value.canView === false) return false;
  // 后端只把 docx/xlsx/pptx 纳入该引擎；其余类型一律留给既有通道
  return MINI_ROUTABLE_EXTS.has(ext.value);
});

const canOnlyOffice = computed(() => {
  if (downloadOnly.value || props.skipOnline || isImage.value) return false;
  // 20261110-chenweihua：PDF 一律交给系统里的 pdf.js 插件，DS 不再参与 PDF 的预览通道
  if (isPdf.value) return false;
  if (props.fileId === null || props.fileId === undefined || props.fileId === '') return false;
  // 20261111-chenweihua：首通道接管时后面的引擎不并行占界面
  if (showOaOffice.value) return false;
  // 20261026：后端路由明确说这该给 mini-office 时，OnlyOffice 不抢通道；
  // 路由缺席（非 office 类型/接口未返回）时保持旧行为
  if (officeRoute.value?.engine === 'mini-office' && !miniOfficeFailed.value) return false;
  if (!isOnlyOfficeLikelyAvailable()) return false;
  // 20261025-chenweihua：用降级后的模式判断 —— 只读用户被降级成 view 后，
  // 即便该类型本来只读不可编辑（pdf），也应允许以只读方式预览。
  if (effectiveMode.value === 'edit') return isOnlyOfficeEditable(displayName.value);
  return isOnlyOfficePreviewable(displayName.value);
});

/**
 * 20261026-chenweihua：mini-office 通道（双引擎的另一端）。
 *
 * <p>成立条件全部来自后端路由答复：引擎=mini-office、可用、类型确实归它管、
 * 且当前用户至少可查看。iframe 自身失败（未部署/未授权）置 miniOfficeFailed
 * 后本通道让位，由级联链回落旧通道 —— 与 OnlyOffice 失败的降级哲学一致。</p>
 */
const showMiniOffice = computed(() => {
  if (downloadOnly.value || props.skipOnline || isImage.value) return false;
  // 20261110-chenweihua：PDF 不走 mini-office（它只接 docx/xlsx/pptx），留给 pdf.js
  if (isPdf.value) return false;
  if (props.fileId === null || props.fileId === undefined || props.fileId === '') return false;
  if (miniOfficeFailed.value) return false;
  if (showOaOffice.value) return false;
  const route = officeRoute.value;
  if (!route || route.engine !== 'mini-office' || !route.available) return false;
  // 权限兜底：查得到权限且明确不可查看时不打开（与 OnlyOffice 的保守口径一致）
  if (filePermission.value && filePermission.value.canView === false) return false;
  return true;
});

const showOnlyOffice = computed(() => canOnlyOffice.value && !onlyOfficeFailed.value);

/**
 * 20261025-chenweihua：当前用的到底是不是 OnlyOffice，在界面上说清楚。
 *
 * <p><b>为什么要显式告诉用户</b>：OnlyOffice 不可用时会静默回落到旧的预览链，
 * 用户看到的界面几乎一样，但功能差别很大（没有协同编辑、没有强制审阅）。
 * 不说的话，用户会以为「这系统就这样」，
 * 而实际上是 DS 没起来 —— 该找运维的事却没人知道。</p>
 *
 * <p>三种状态：
 * <ul>
 *   <li>OnlyOffice —— 正在用 DS 打开；</li>
 *   <li>兼容预览 —— DS 不可用，已回落到原有方案（带上原因，便于反馈）；</li>
 *   <li>不显示 —— 这个文件类型本来就不归 OnlyOffice 管，用哪条通道都正常。</li>
 * </ul>
 */
const engineTag = computed(() => {
  // 20261110-chenweihua：PDF 由 pdf.js 插件 / 浏览器自带阅读器 / kk 接管，与 OnlyOffice 无关，
  // 不该挂「兼容预览（DS 不可用）」的告警
  if (isPdf.value) {
    if (pdfByFlyfish.value) {
      return { text: 'pdf.js', type: 'info' as const, tip: 'PDF 由系统预览插件（pdf.js）渲染' };
    }
    if (nativePdf.value) {
      return { text: '浏览器', type: 'info' as const, tip: 'pdf.js 不可用，改用浏览器自带阅读器' };
    }
    return null;
  }
  // 20261114-chenweihua：脑图由 simple-mind-map 纯前端渲染，不依赖任何转换服务
  if (showMindMap.value) {
    return {
      text: '脑图',
      type: 'info' as const,
      tip: effectiveMode.value === 'edit' ? 'simple-mind-map 在线编辑' : 'simple-mind-map 只读渲染，可缩放拖拽'
    };
  }
  if (showOaOffice.value) {
    return { text: 'oa-office', type: 'info' as const, tip: '' };
  }
  if (showMiniOffice.value) {
    return { text: 'mini-office', type: 'info' as const, tip: '' };
  }
  if (showOnlyOffice.value) {
    return { text: 'OnlyOffice', type: 'success' as const, tip: '' };
  }
  // 20261026：路由说该用 mini-office 但 iframe 失败回落了，如实说明
  if (officeRoute.value?.engine === 'mini-office' && miniOfficeFailed.value && isOfficeType.value) {
    return { text: '兼容预览', type: 'warning' as const, tip: 'mini-office 通道不可用，已回落到兼容预览' };
  }
  // 20261025-chenweihua：OnlyOffice 整体不可用才提示；
  // 「这个类型不归它管」是正常情况（比如图片），不该让用户以为出问题了。
  if (!isOnlyOfficeLikelyAvailable()) {
    const reason = getOnlyOfficeUnavailableReason();
    return {
      text: '兼容预览',
      type: 'warning' as const,
      tip: reason ? `OnlyOffice 当前不可用（${reason}），已使用兼容预览` : 'OnlyOffice 当前不可用，已使用兼容预览'
    };
  }
  return null;
});

/**
 * 20261114-chenweihua：思维导图通道（.xmind / .mind）。
 *
 * <p>纯前端渲染，不需要 fileId、不问后端路由、不依赖 OnlyOffice / kk。
 * 放在级联最前（图片之后）：这类文件交给 office 通道必然失败，不如专用通道一次到位；
 * 渲染失败（非 xmind 标准结构 / 字节取不到）置 mindMapFailed 后，由既有级联链回落下载。</p>
 */
const showMindMap = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  if (!isMindMap.value) return false;
  if (mindMapFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showOpenFileViewer = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  // 20261114-chenweihua：思维导图走专用纯前端通道，不进 office 预览链
  if (showMindMap.value) return false;
  // 20261025-chenweihua：OnlyOffice 在最前面，它接管时后面的通道不并行占界面
  if (showOnlyOffice.value) return false;
  // 20261026：mini-office 按后端路由接管时同样让位
  if (showMiniOffice.value) return false;
  if (showOaOffice.value) return false;
  if (!canOpenFileViewer.value) return false;
  if (openFileViewerFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showFlyfish = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  // open-file-viewer 是次优先：它可用时 Flyfish 不并行占据界面
  if (showOpenFileViewer.value) return false;
  // 20261025-chenweihua：OnlyOffice 接管时 Flyfish 让位
  if (showOnlyOffice.value) return false;
  // 20261026：mini-office 按后端路由接管时让位
  if (showMiniOffice.value) return false;
  if (showOaOffice.value) return false;
  // Flyfish 不支持的类型（非 office preset 范围）直接跳过，交给 kk
  if (!canFlyfish.value) return false;
  if (flyfishFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showKk = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  // 20261110-chenweihua：kk 排在浏览器自带阅读器之前 —— 浏览器档只在 pdf.js 失败/不可用后才接管，
  // 而它能不能画取决于宿主带不带 PDF 插件（嵌入式 webview 常常没有，表现是「静默空白」），
  // 服务端转图的 kk 更可靠；kk 不可用或已失败时，才由模板末尾的浏览器档再兜一道。
  if (kkFailed.value) return false;
  // open-file-viewer / Flyfish 前置通道可用时 kk 只作后备，不并行占据界面
  if (showFlyfish.value) return false;
  // 20261025-chenweihua：OnlyOffice 接管时 kk 让位
  if (showOnlyOffice.value) return false;
  // 20261026：mini-office 按后端路由接管时 kk 让位
  if (showMiniOffice.value) return false;
  if (showOaOffice.value) return false;
  if (!isKkLikelyAvailable()) return false;
  return Boolean(props.fileId != null && props.fileId !== '') || Boolean(props.fileHref || props.viewerUrl);
});

/**
 * 20261025-chenweihua：把「这次到底走了哪条通道、为什么」打到控制台。
 *
 * <p><b>为什么要加这一行</b>：OnlyOffice 不可用时会静默回落到旧预览链，
 * 界面看起来几乎一样，用户只能凭「这次好像不是 OnlyOffice」来描述，
 * 而排查的人拿不到任何证据 —— 「到底走了哪条通道、为什么没走 OnlyOffice」
 * 全靠猜。这里每次打开都打一份结论，包含通道、文件、OnlyOffice 的三个判定条件
 * （是否可用 / 该类型是否归它管 / 不可用的原因）。</p>
 *
 * <p>【位置】必须放在 showKk 之后：watch 的 getter 在 immediate 模式下会立即执行，
 * 而它要读的 showOpenFileViewer / showFlyfish / showKk 都是后面才声明的 const ——
 * 放在前面就是 TDZ 报错。</p>
 */
watch(
  () =>
    [
      engineReady.value,
      showOaOffice.value,
      showOnlyOffice.value,
      showMiniOffice.value,
      showOpenFileViewer.value,
      showFlyfish.value,
      showKk.value,
      nativePdf.value
    ] as const,
  () => {
    if (!engineReady.value) return;
    // 20261111-chenweihua：平铺判定而非嵌套三元 —— 首通道加入后嵌套层数会超过规则上限。
    // 顺序与模板 v-else-if 逐条对齐：PDF 首选 Flyfish(pdf.js)，浏览器自带阅读器排在 kk 之后。
    let channel = '仅下载/不支持在线预览';
    if (showOaOffice.value) channel = 'oa-office';
    else if (showMiniOffice.value) channel = 'mini-office';
    else if (showOnlyOffice.value) channel = 'OnlyOffice';
    else if (showOpenFileViewer.value) channel = 'open-file-viewer';
    else if (showFlyfish.value) channel = 'Flyfish(pdf.js)';
    else if (showKk.value) channel = 'kkFileView';
    else if (nativePdf.value) channel = '浏览器自带阅读器';
    // eslint-disable-next-line no-console
    console.info('[文件预览·通道]', {
      文件: displayName.value,
      fileId: props.fileId,
      通道: channel,
      双引擎路由: officeRoute.value
        ? {
            engine: officeRoute.value.engine,
            配置: officeRoute.value.configuredEngine,
            可用: officeRoute.value.available
          }
        : '(非office类型或未查)',
      OnlyOffice: {
        可用: isOnlyOfficeLikelyAvailable(),
        该类型归它管: isOnlyOfficePreviewable(displayName.value),
        不可用原因: getOnlyOfficeUnavailableReason() || '(无)'
      }
    });
  },
  { immediate: true }
);

const unsupportedText = computed(() => {
  if (props.skipOnline || downloadOnly.value) {
    return props.skipReason || downloadOnlyReason.value || '文件过大，请下载后查看';
  }
  if (isImage.value && !imageSrc.value) return '图片地址无效';
  return '该文件类型暂不支持在线预览';
});

/**
 * 20261026-chenweihua：预览区高度改为撑满「卡片内容区」（第 1 项）。
 *
 * <p><b>为什么不再用 calc(100vh - 120px)</b>：原来给内容区写死一个基于视口的高度，
 * 而卡片头部、底部操作栏也各占一块 —— 三者相加必然超过 100vh，
 * 底部操作栏就被挤出屏幕，「编辑/下载/关闭」看不全。
 * 改为 100% 后由卡片自身分配剩余空间（见模板 style/footer-style），
 * 无论窗口多高、标题多长，操作栏都固定在卡片底部可见。</p>
 */
const contentHeight = '100%';

/**
 * 20261106-chenweihua：卡片内容区样式。
 *
 * <p><b>为什么把左右外边距定死为 0</b>：Naive UI 主题给 .n-card-content 左右各留 16px，
 * 全屏预览时这两条空白会在画面两侧露出来，预览内容铺不满。这里走 content-style
 * 行内样式覆盖，只作用于本弹窗；不改全局 .n-card-content，避免其他卡片间距被连带影响。</p>
 *
 * <p>flex:1 + min-height:0 + overflow:hidden 沿用原有设定：
 * 内容区吃掉头部剩下的高度，引擎内部再高的内容也不会把头部操作栏顶出视口。</p>
 */
const contentStyle = {
  flex: 1,
  minHeight: '0',
  overflow: 'hidden',
  padding: '0',
  marginLeft: '0',
  marginRight: '0'
} as const;

/**
 * 20261110-chenweihua：头部（标题栏）高度砍掉一半。
 *
 * <p>.n-card-header 自身是 `display:flex; align-items:center`，高度 = 上边距 + 内容高
 * + 下边距，而上下边距取自主题的 Card.paddingMedium（naive 默认 '19px 24px 20px'，
 * 主题预设里是 '16px' 或 '24px'，用户可在主题抽屉里换，所以不能按某个固定值算）。
 * 内容高由那颗 medium 的「下载」按钮撑到 32px，于是整条头部实测 64~80px，
 * 全屏预览时白吃掉两行正文。</p>
 *
 * <p>这里用 header-style 行内样式覆盖 padding（行内优先级高于 class，且只作用于本弹窗，
 * 不改主题、不影响其它卡片），配合按钮改 size="small"（28px），
 * 最终高度 = 4 + 28 + 4 = 36px，约为原来的一半。paddingHorizontal 保持 16px
 * 与内容区左右贴边的观感一致。</p>
 *
 * <p>flexShrink:0 沿用原设定：卡片是纵向 flex，头部不许被内容区压缩，
 * 否则窗口变矮时标题栏会先被挤没。</p>
 */
const headerStyle = {
  flexShrink: 0,
  padding: '4px 16px'
} as const;

/**
 * 20261126-chenweihua：外壳按 standalone 切换 —— 独立预览页（新标签页）用普通全屏 div，
 * 站内弹层仍用 NModal。
 *
 * <p><b>为什么</b>：独立页原先也套 NModal（遮罩 + 卡片缩放入场），用户在新标签页里
 * 看到的还是「弹了一个框」，与「文件已在浏览器标签页打开」叠在一起就是二次打开的观感。
 * 换成普通 div 后预览就是页面本身：无遮罩、无弹框动画。两种外壳共用同一份内容模板
 * （动态组件 :is），级联引擎逻辑不复制第二份。</p>
 */
const wrapperIs = computed(() => (props.standalone ? 'div' : NModal));
const wrapperProps = computed(() =>
  props.standalone
    ? { class: 'cascade-preview-page' }
    : {
        show: props.show,
        preset: 'card',
        displayDirective: 'if',
        style: {
          width: '100vw',
          height: '100vh',
          top: '0',
          left: '0',
          margin: '0',
          borderRadius: '0',
          maxWidth: '100vw',
          maxHeight: '100vh',
          // 20261026-chenweihua：卡片改为纵向 flex —— 头部/内容两段各占所需，
          // 内容区 flex:1 吃掉剩余空间，头部（含操作栏）永远固定在顶部可见
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        },
        contentStyle,
        headerStyle,
        bordered: false,
        segmented: { content: 'soft' },
        closable: true,
        maskClosable: true,
        // 20261114-chenweihua：Esc 一律不关（脑图编辑里 Esc 是退出节点编辑，不能顺手关弹层）
        closeOnEsc: false,
        autoFocus: false,
        transformOrigin: 'center'
      }
);

const engineKey = computed(
  () => `${props.fileId ?? ''}::${props.fileHref || ''}::${props.viewerUrl || ''}::${displayName.value}`
);

/** kk 是最后一道在线预览通道（open-file-viewer/Flyfish 已失败或类型不支持），超时给足 */
const kkTimeoutMs = 7000;

/** 打开世代号：避免 await 后写到已关闭/已换文件的状态 */
let openGen = 0;

function beginSpeculativePrefetch() {
  if (props.skipOnline || downloadOnly.value) return;
  // 预取池（URL→File）由 open-file-viewer 最优先消费，Flyfish 失败后复用
  if ((!canOpenFileViewer.value && !canFlyfish.value) || !fetchUrl.value) return;
  startFlyfishPrefetch(fetchUrl.value, displayName.value);
}

watch(
  () => [props.show, engineKey.value, props.skipOnline] as const,
  async ([show]) => {
    const gen = ++openGen;
    if (show) {
      // 20261026-陈伟华：每次打开都按 props 重新取文件名，
      // 否则上一个文件改过的名字会串到这次打开的文件上
      renamedName.value = '';
      renaming.value = false;
      downloadOnly.value = Boolean(props.skipOnline);
      downloadOnlyReason.value = props.skipReason || '';

      // 20261110-chenweihua：这次打开一律从「没有通道失败过」开始判。
      // 【为什么必须清】弹窗是常驻组件（FilePreviewHost 不 v-if 重建），上一份文件
      // 的失败标记会留到这里；而 PDF 的首选档 pdfByFlyfish 正读了 flyfishFailed ——
      // 不清的话「上一个 PDF 的 pdf.js 失败」会把这一个本该走 pdf.js 的 PDF
      // 直接推去浏览器兜底档，而兜底档恰恰是看不见的。
      // kk 的可用性下面按后端状态重算，这里先给中性值。
      kkFailed.value = false;
      flyfishFailed.value = false;
      openFileViewerFailed.value = false;
      onlyOfficeFailed.value = false;
      oaOfficeFailed.value = false;
      mindMapFailed.value = false;

      if (props.skipOnline) {
        kkFailed.value = true;
        flyfishFailed.value = true;
        openFileViewerFailed.value = true;
        onlyOfficeFailed.value = true;
        mindMapFailed.value = true;
        engineReady.value = true;
        cancelFlyfishPrefetch();
        return;
      }

      // 20261110-chenweihua：兜底档 —— pdf.js 通道接不了（后台关掉 Flyfish）时，PDF 直出浏览器
      // 自带阅读器 —— 引擎 chunk 预热、双引擎路由、权限查询、kk/OnlyOffice 状态同步这一堆后台请求全部跳过。
      // 【为什么能跳】这些结果只服务于在线预览引擎，而这份文件必然由浏览器渲染，
      //   等三个请求回来才显示一个 iframe，纯粹是把首屏拖慢几百毫秒。
      // 【pdf.js 可用时不走这里】PDF 的首选通道是 pdf.js：它要预热引擎、也要按级联判失败，
      //   因此 nativePdf 已改成「pdf.js 接不了或已失败」才为真（见上方两处判定）。
      // 【为什么仍要置那几个 failed 标志】它们参与「全部失败→下载兜底」的判定，
      //   这里不是失败回落，而是通道压根不参与，置 true 让那些 computed 保持安静。
      // 【唯一要做的取数】字节由 NativePdfView 自己取（它吃 blob 地址）：这里连它都不用等，
      //   引擎脚本与三条后台状态查询一概不碰。
      if (nativePdf.value) {
        kkFailed.value = true;
        flyfishFailed.value = true;
        openFileViewerFailed.value = true;
        onlyOfficeFailed.value = true;
        mindMapFailed.value = true;
        miniOfficeFailed.value = false;
        oaOfficeFailed.value = false;
        officeRoute.value = null;
        filePermission.value = null;
        engineReady.value = true;
        return;
      }

      prefetchFilePreviewEngines({ urgent: true });
      // 20261025-chenweihua：先同步 OnlyOffice 状态，再决定用哪条通道。
      // 【为什么必须 await】引擎状态是「OnlyOffice 能不能用」的前提，
      //   不同步就渲染的话，第一次打开会先落到 open-file-viewer，
      //   等状态回来再切到 OnlyOffice —— 用户看到的是「界面跳了一下」，比等待更难受。
      // 20261026：双引擎路由查询与状态同步并行发起，同样必须在通道判定前落定。
      officeRoute.value = null;
      miniOfficeFailed.value = false;
      const [routeResult] = await Promise.all([
        isOfficeType.value && props.fileId != null && props.fileId !== ''
          ? fetchOfficeRoute({ fileId: props.fileId, mode: props.mode })
          : Promise.resolve({ data: null as OfficeRouteResult | null }),
        syncKkStatusFromBackend(),
        syncOnlyOfficeStatusFromBackend()
      ]);
      if (gen !== openGen || !props.show) return;
      officeRoute.value = routeResult.data;

      // 20261025-chenweihua：查当前用户对这份文件的权限。
      // 【为什么必须查】文件有只读/编辑之分，只读的用户不该拿到「编辑」入口，
      //   也不该被以外部传进来的 edit 模式打开。
      // 【为什么放在引擎状态之后】权限查不到就不给编辑入口，不影响预览本身，
      //   与引擎可用性是两条独立的判断。
      filePermission.value =
        props.fileId === null || props.fileId === undefined || props.fileId === ''
          ? null
          : await fetchOfficePermission(props.fileId);
      if (gen !== openGen || !props.show) return;

      const skipKk = !isKkLikelyAvailable();
      kkFailed.value = skipKk;
      flyfishFailed.value = false;
      openFileViewerFailed.value = false;
      onlyOfficeFailed.value = false;
      miniOfficeFailed.value = false;
      oaOfficeFailed.value = false;
      mindMapFailed.value = false;
      engineReady.value = true;
      // 20261111-chenweihua：首通道接管时不再额外排除预取 —— 预取只是为降级链备字节池，
      // 首通道成功也无害；再叠一个 && 会把本 watch 回调的圈复杂度推过上限
      if (
        (canFlyfish.value || canOpenFileViewer.value) &&
        !isImage.value &&
        !canOnlyOffice.value &&
        !showMiniOffice.value
      ) {
        beginSpeculativePrefetch();
      }
    } else {
      engineReady.value = false;
      downloadOnly.value = false;
      downloadOnlyReason.value = '';
      // 20261025-chenweihua：关掉时清掉权限，避免下次打开先渲染出上一个文件的权限
      filePermission.value = null;
      // 20261026：同理清掉路由结论，避免下一个文件先渲染出上一个引擎的通道
      officeRoute.value = null;
      // 20261110-chenweihua：PDF 的 blob 由 NativePdfView 卸载时释放（这块 v-else-if 一起消失）
      cancelFlyfishPrefetch();
    }
  },
  { immediate: true }
);

/**
 * kk 失败：kk 已是最后在线通道（open-file-viewer/Flyfish 前置已失败或类型不支持），
 * 失败后无再下一档 → 落下载提示。
 */
function handleKkFallback(_reason?: 'download' | 'client' | 'error') {
  kkFailed.value = true;
  downloadOnly.value = true;
  downloadOnlyReason.value = '文件过大或不支持在线预览，请下载后查看';
  flyfishFailed.value = true;
  cancelFlyfishPrefetch();
}

function handleKkLoad() {
  // kk（后备通道）成功：清理可能残留的 Flyfish 预取，省带宽（保留兼容）
  cancelFlyfishPrefetch(fetchUrl.value, displayName.value);
}

/** Flyfish 失败：置失败标记，由 showKk computed 自动接管 kk 通道 */
function handleFlyfishFallback() {
  flyfishFailed.value = true;
}

/** open-file-viewer 失败/不支持：置失败标记，由 showFlyfish computed 自动接管 Flyfish */
function handleOpenFileViewerFallback() {
  openFileViewerFailed.value = true;
}

/**
 * 20261025-chenweihua：OnlyOffice 失败：置失败标记，由级联链自动接管后面的引擎。
 *
 * <p>不直接给用户报错弹窗 —— OnlyOffice 只是这条链上的一道，
 * 它挂了还有 open-file-viewer / Flyfish / kk / 下载可以走。
 * 只有所有通道都不可用时，才由底部的「不支持在线预览」提示接手。</p>
 */
function handleOnlyOfficeFallback(_reason?: string) {
  onlyOfficeFailed.value = true;
}

/**
 * 20261026-chenweihua：mini-office 通道失败（未部署/未授权/iframe 异常）：
 * 置失败标记，级联链自动回落 open-file-viewer / Flyfish / kk / 下载。
 */
function handleMiniOfficeFallback(_reason?: string) {
  miniOfficeFailed.value = true;
}

/**
 * 20261111-chenweihua：oa-office 通道失败（静态资源预检未过 / 产物未部署 /
 * 未授权 / 就绪超时）：置失败标记，由既有级联链自动接管。
 *
 * <p>【为什么留一条日志】后端 available=true 只代表配置开着，静态产物在不在
 * 只有前端探活知道；不打出来容易把「没启动静态服务」误判成编辑器代码问题。</p>
 */
function handleOaOfficeFallback(reason?: string) {
  oaOfficeFailed.value = true;
  // eslint-disable-next-line no-console
  console.info('[文件预览·通道] oa-office 让位：', reason || '(未说明原因)');
}

/** 20261114-chenweihua：思维导图解析失败（非标准 xmind 结构 / 字节取不到），回落级联链 */
function handleMindMapFallback(reason?: string) {
  mindMapFailed.value = true;
  // eslint-disable-next-line no-console
  console.info('[文件预览·通道] 思维导图让位：', reason || '(未说明原因)');
}

function handleDownload() {
  emit('download');
}

/**
 * 20261026-陈伟华：双击文件名进入行内改名。
 *
 * <p><b>为什么在预览里改名</b>：用户此刻正停在「这份文件」上，
 * 发现名字不对要退回列表再找右键菜单，比就地双击多两步。
 * 只允许有 fileId 的文件改名 —— 裸 URL 预览在后端没有记录可改。</p>
 */
async function startRename() {
  if (!canRename.value || renaming.value) return;
  renameValue.value = headerName.value;
  renaming.value = true;
  await nextTick();
  const input = (renameInputRef.value as any)?.$el?.querySelector?.('input') as HTMLInputElement | null;
  input?.focus();
  // 只选中「主名」，扩展名留在选区外：用户直接输入新名字也不会顺手把类型改掉
  const dot = renameValue.value.lastIndexOf('.');
  input?.setSelectionRange(0, dot > 0 ? dot : renameValue.value.length);
}

/** 放弃本次改名。输入框收起时触发的 blur 会因 renaming 已为 false 直接返回，不会误提交 */
function cancelRename() {
  renaming.value = false;
}

/**
 * 20261026-陈伟华：提交改名。
 *
 * <p>Enter 与失焦都会调到这里，所以先把输入框收掉（renaming = false），
 * 第二次调用会立刻返回 —— 否则一次改名会被提交两次。</p>
 */
async function commitRename() {
  if (!renaming.value) return;
  renaming.value = false;

  const current = displayName.value;
  const next = renameValue.value.trim();
  // 空名或没改动：等同取消，不打扰后端
  if (!next || next === current) return;

  const oldExt = extOf(current);
  const newExt = extOf(next);
  let finalName = next;
  if (!newExt) {
    // 漏写扩展名：补回原扩展名，否则预览引擎按无后缀文件处理，可能直接打不开
    finalName = oldExt ? `${next}.${oldExt}` : next;
  } else if (oldExt && newExt !== oldExt) {
    // 改扩展名等于换文件类型（docx → xlsx），内容与引擎都对不上，直接拒绝
    window.$message?.warning('不能修改文件扩展名');
    return;
  }
  if (finalName === current) return;

  try {
    const { error } = await renameFile(Number(props.fileId), finalName);
    if (error) throw error;
    // 只改头部显示：displayName 不变，正在打开的编辑器不会因 key 变化而重建
    renamedName.value = finalName;
    window.$message?.success('文件名已修改');
    // 通知页面把列表里的旧名字就地换掉（不然要刷新页面才看得到）
    window.dispatchEvent(
      new CustomEvent('file-preview:renamed', {
        detail: { fileId: props.fileId, fileName: finalName }
      })
    );
  } catch (err: any) {
    window.$message?.error(err?.message || '重命名失败');
  }
}
</script>

<template>
  <!--
    20261114-chenweihua：Esc 一律不关这个弹层（close-on-esc 固定 false）。
    脑图编辑时按 Esc 本意是「退出节点文字编辑」，内核处理完 Esc 后事件继续上抛，
    弹层顺手把自己关掉，用户正在改的内容直接丢了；只保留右上角关闭按钮。
  -->
  <!--
    20261126-chenweihua：外壳 = standalone ? 普通全屏 div : NModal（见 wrapperProps）。
    原生元素只渲染默认插槽，#header 在独立页分支自动忽略，正好不需要标题栏。
  -->
  <component :is="wrapperIs" v-bind="wrapperProps" @update:show="emit('update:show', $event)">
    <!--
      20261026-陈伟华：操作栏并入头部标题右侧，底部整行去掉。
      【为什么】底部那行原本只有「文件名 + 操作按钮」，内容区下方白白占掉一整行；
      移到头部后，纵向空间全部还给预览内容，同时文件名不会因删除底栏而丢失。
      20261106-chenweihua：standalone（新窗口预览）时整块不渲染 —— 用户明确不要这条标题栏。
    -->
    <template v-if="!standalone" #header>
      <div class="cascade-preview__header">
        <!--
          20261026-陈伟华：头部只放文件名，它就是这份预览的标题（固定文字「文件预览」去掉）。
          双击文件名就地改名：用户此刻正停在这份文件上，比退回列表走右键菜单少两步。
        -->
        <NInput
          v-if="renaming"
          ref="renameInputRef"
          v-model:value="renameValue"
          size="small"
          class="cascade-preview__rename"
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent.stop="cancelRename"
          @blur="commitRename"
        />
        <span
          v-else
          class="cascade-preview__name"
          :class="{ 'cascade-preview__name--editable': canRename }"
          :title="canRename ? `${headerName}（双击重命名）` : headerName"
          @dblclick="startRename"
        >
          {{ headerName }}
        </span>
        <div class="cascade-preview__actions">
          <!--
            20261025-chenweihua：告诉用户当前走的是哪条通道。
            OnlyOffice 不可用时会静默回落，界面却几乎一样 ——
            不标出来，用户根本不知道协同编辑/强制审阅为什么「没有」。
          -->
          <NTag v-if="engineTag" :type="engineTag.type" size="small" :title="engineTag.tip" round>
            {{ engineTag.text }}
          </NTag>
          <!--
            20261110-chenweihua：size 改 small（28px），头部高度减半的关键一半：
            padding 已经压到 4px，若按钮仍是 medium 的 32px，整条头部只降到 40px；
            这里降到 28px 才够到 36px。
          -->
          <NButton size="small" data-no-file-preview @click="handleDownload">下载</NButton>
        </div>
      </div>
    </template>
    <div class="cascade-preview">
      <!-- 20261115-chenweihua：P2-02 预览动态水印（用户+日期平铺，泄露溯源） -->
      <PreviewWatermark />
      <template v-if="engineReady">
        <template v-if="!skipOnline && !downloadOnly && isImage && imageSrc">
          <NImage :src="imageSrc" fit="contain" class="cascade-preview__image" />
        </template>

        <!-- 20261114-chenweihua：思维导图专用通道（.xmind / .mind），纯前端 simple-mind-map 渲染 -->
        <MindMapPreview
          v-else-if="showMindMap"
          :key="`mm-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          :mode="effectiveMode"
          @error="handleMindMapFallback"
          @save="(blob: Blob) => emit('save-mindmap', blob)"
          @save-as="(blob: Blob) => emit('save-mindmap-as', blob)"
        />

        <!-- 20261111-chenweihua：后端路由判定为 oa-office 时优先走它，失败即让位给下一档 -->
        <OaOfficePreview
          v-else-if="showOaOffice"
          :key="`ao-${engineKey}-${effectiveMode}`"
          :file-id="fileId as string | number"
          :file-name="displayName"
          :mode="effectiveMode"
          :height="contentHeight"
          @error="handleOaOfficeFallback"
        />

        <!-- 20261026：双引擎路由判定为 mini-office 时优先走它（后端配置权威） -->
        <MiniOfficePreview
          v-else-if="showMiniOffice"
          :key="`mo-${engineKey}-${effectiveMode}`"
          :file-id="fileId as string | number"
          :file-name="displayName"
          :mode="effectiveMode"
          :height="contentHeight"
          @error="handleMiniOfficeFallback"
        />

        <OnlyOfficePreview
          v-else-if="showOnlyOffice"
          :key="`oo-${engineKey}-${effectiveMode}`"
          :file-id="fileId as string | number"
          :file-name="displayName"
          :mode="effectiveMode"
          :height="contentHeight"
          @error="handleOnlyOfficeFallback"
        />

        <OpenFileViewerAdapter
          v-else-if="showOpenFileViewer"
          :key="`ofv-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleOpenFileViewerFallback"
          @unsupported="handleOpenFileViewerFallback"
        />

        <!--
          20261110-chenweihua：PDF 的首选通道 —— Flyfish preset-office 里的 renderer-pdf（pdf.js 内核）。
          纯 JS 解析字节，宿主带不带 PDF 插件都能出画面，各浏览器表现一致；
          OnlyOffice / mini-office / open-file-viewer 三档已对 PDF 让位（见各自的 isPdf 判断）。
          office 等其余类型它仍按原顺序作接管通道。
        -->
        <DeptFileViewer
          v-else-if="showFlyfish"
          :key="`ff-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleFlyfishFallback"
          @unsupported="handleFlyfishFallback"
        />

        <KkFileViewPreview
          v-else-if="showKk"
          :key="`kk-${engineKey}`"
          :file-id="fileId"
          :source-url="fileHref || viewerUrl"
          :file-info="{
            fileShowName: displayName,
            fileName: displayName,
            fileHref: fileHref || viewerUrl
          }"
          :height="contentHeight"
          :load-timeout-ms="kkTimeoutMs"
          :settle-ms="0"
          @fallback="handleKkFallback"
          @load="handleKkLoad"
        />

        <!--
          20261110-chenweihua：PDF 的最后一档 —— 浏览器自带阅读器（NativePdfView，iframe 吃 blob 地址）。
          排在 pdf.js 与 kkFileView 之后：它支持翻页/缩放/搜索/打印，但完全依赖宿主的 PDF 插件，
          没有插件时 iframe 不报错、不下载、什么都不画（比不显示更误导人），所以只在
          pdf.js 通道不可用（后台关掉 Flyfish）或渲染失败、kk 也没接住时才由它兜底。
          【为什么地址必须是 blob】后端响应带 X-Frame-Options: DENY，iframe 直接嵌文件地址
          会被判为拒绝嵌入（net::ERR_BLOCKED_BY_RESPONSE），取字节转 blob 后同源自有、不受约束。
          【失败兜底】走到这一档说明在线通道都已让位，字节取不到就是真取不到，这里直接给下载入口。
        -->
        <NativePdfView v-else-if="nativePdf" :src="fetchUrl" :file-name="displayName" :engine-fallback="!flyfishFailed">
          <p>PDF 载入失败</p>
          <p class="cascade-preview__tip">可能是登录态失效或网络中断，可下载后在本地打开</p>
          <NButton type="primary" @click="handleDownload">
            <template #icon>
              <NIcon><DownloadOutline /></NIcon>
            </template>
            下载文件
          </NButton>
        </NativePdfView>

        <div v-else class="cascade-preview__unsupported">
          <p>{{ unsupportedText }}</p>
          <p class="cascade-preview__tip">可下载后在本地打开</p>
          <NButton type="primary" @click="handleDownload">
            <template #icon>
              <NIcon><DownloadOutline /></NIcon>
            </template>
            下载文件
          </NButton>
        </div>
      </template>
      <div v-else class="cascade-preview__loading">
        <NSpin size="large" />
      </div>
    </div>
  </component>
</template>

<style scoped>
/*
 * 20261126-chenweihua：独立预览页（standalone）外壳 —— 普通全屏容器，不是弹框：
 * 无遮罩、无卡片动画，预览内容就是页面本身。100vh 不依赖父级高度链，
 * 背景取全站布局底色变量（暗色模式自动跟随），未注入时兜底白底。
 */
.cascade-preview-page {
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: rgb(var(--layout-bg-color, 255 255 255));
}

.cascade-preview-page > .cascade-preview {
  flex: 1;
  min-height: 0;
}

.cascade-preview {
  width: 100%;
  height: 100%;
  /* 20261026-chenweihua：父级（卡片内容区）已给 flex:1 + min-height:0，
     这里再兜一层 min-height:0，避免引擎内部超长内容把底部操作栏顶出视口 */
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  /* 20261115-chenweihua：P2-02 水印 absolute 定位的参照系 */
  position: relative;
}

.cascade-preview__image {
  max-width: 100%;
  max-height: 100%;
}

.cascade-preview__unsupported {
  text-align: center;
  color: var(--n-text-color-3);
}

.cascade-preview__tip {
  margin: 8px 0 16px;
  font-size: 13px;
}

.cascade-preview__loading {
  display: flex;
  align-items: center;
  justify-content: center;
}

/*
 * 20261026-陈伟华：头部一行 = 文件名 + 操作栏。
 * 【为什么】固定标题「文件预览」已去掉，文件名本身就是标题；
 * 不显式设 flex，span/div 会按行内流排成多行，按钮就会掉到文件名下面。
 * 文件名用 flex:1 + 省略号吃掉中间空档，把操作栏顶到最右边，
 * 文件名再长也只截断自己，不会把按钮挤到下一行（actions 已 flex-shrink:0）。
 */
.cascade-preview__header {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-width: 0;
}

/*
 * 文件名 = 标题。
 * line-height 对齐 OnlyOffice 标签的 22px 高：配合父级 align-items: center，
 * 文字、标签、28px 高的按钮才落在同一条水平中线上（之前标签贴在按钮行顶部，看着偏高）。
 */
.cascade-preview__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  /* 颜色/字重沿用卡片头部标题的设定，不再自带次要色（它现在就是标题） */
  font-weight: 600;
  font-size: 16px;
  line-height: 22px;
}

/* 可改名的文件名给出手型 + 虚下划线提示，否则用户不会想到双击 */
.cascade-preview__name--editable {
  cursor: pointer;
}

.cascade-preview__name--editable:hover {
  text-decoration-line: underline;
  text-decoration-style: dashed;
  text-underline-offset: 4px;
}

/* 改名输入框与文件名占同一块空间，切换时不跳动 */
.cascade-preview__rename {
  flex: 1 1 auto;
  min-width: 0;
}

.cascade-preview__actions {
  display: flex;
  /* 关键：不设 center 时 22px 高的标签会贴在 28px 按钮行的顶部，与文字不在一条中线 */
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
</style>
