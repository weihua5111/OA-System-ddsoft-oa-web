/**
 * 部门统一文件预览 — URL 归一化
 *
 * 静态模块（/im、/filemanager…）走 Vite 直代到后端 ResourceHandler，禁止再拼 /api
 *（/api/im/... 会被后端当成 api/im 静态路径导致 404）。
 */
const STATIC_FILE_MODULES = [
  'userfiles',
  'filemanager',
  'im',
  'library',
  'personnel',
  'workflow',
  'avatar',
  'pdf',
  'cms',
  'common',
  'files',
  'upload',
  'carousel',
  'form',
  'onlineform',
  'community',
  'app',
  'wiki',
  'meeting',
  'oaproject',
  'ebook',
  'newscollect',
  'questionnaire',
  'vote',
  'home',
  'panel',
  'report',
  'attendance',
  'note'
] as const;

function isStaticModulePath(pathname: string): boolean {
  return STATIC_FILE_MODULES.some(m => pathname === `/${m}` || pathname.startsWith(`/${m}/`));
}

function stripMistakenApiPrefix(pathname: string): string {
  const m = pathname.match(/^\/(api|dev-api|prod-api|test-api)(\/.*)$/);
  if (!m) return pathname;
  const rest = m[2];
  return isStaticModulePath(rest) ? rest : pathname;
}

/**
 * 浏览器拉取用 URL（open-file-viewer / Flyfish / 图片 / 下载）。
 * 静态模块保持 `/im/...` 等形式，交由 Vite 模块代理。
 */
export function resolvePreviewFileUrl(fileHref: string | undefined | null): string {
  if (!fileHref) return '';
  let raw = String(fileHref).trim();
  if (!raw) return '';

  if (/^(https?:|blob:|data:)/i.test(raw)) {
    return raw;
  }

  raw = stripMistakenApiPrefix(raw.startsWith('/') ? raw : `/${raw}`);
  if (raw.startsWith('/api/') || raw.startsWith('/dev-api/') || raw.startsWith('/prod-api/')) {
    return raw;
  }

  if (isStaticModulePath(raw)) {
    return raw;
  }

  return raw.startsWith('/') ? raw : `/${raw}`;
}

/** @deprecated 使用 resolvePreviewFileUrl；保留别名兼容旧调用 */
export const resolveViewerFetchUrl = resolvePreviewFileUrl;

/** Office / PDF 等适合 Flyfish preset-office 的扩展名 */
const FLYFISH_OFFICE_EXTS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.et',
  '.ppt',
  '.pptx',
  '.txt',
  '.md',
  '.csv',
  '.rtf',
  // 20261017：随 OFV 隔离补入 —— 这些格式原由 open-file-viewer 渲染，
  // 因其内部走 SheetJS 被切到本通道；取值与 @file-viewer/core 的
  // formats.generated（office 类）对齐，未在册的（wps/dps/pps）不补，
  // 让它们自然落到 kk / 下载，避免给一个必然失败的渲染承诺。
  '.docm',
  '.dotx',
  '.dotm',
  '.dot',
  '.pot',
  '.potx',
  '.potm',
  '.ppsx',
  '.ppsm',
  '.odt',
  '.odp',
  '.xltx',
  '.xlsm',
  '.xlsb',
  '.xlt',
  '.xla',
  '.xlam',
  '.xltm',
  '.tsv',
  '.ods',
  '.fods',
  '.pages',
  '.numbers',
  '.key',
  '.hwp',
  '.hwpx'
]);

export function isFlyfishOfficePreviewable(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  return FLYFISH_OFFICE_EXTS.has(fileName.slice(idx).toLowerCase());
}

/** 图片由 NImage 原生预览，不进入 open-file-viewer */
const NATIVE_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg', '.heic', '.avif']);

/**
 * 20261017-安全隔离：open-file-viewer（@open-file-viewer/core 0.1.40）的 office
 * 插件会 `await import('xlsx')` 用 SheetJS 0.18.5 解析以下格式，而该版本带
 * CVE-2023-30533（原型污染）与 CVE-2024-22363（ReDoS）且官方无修复版 ——
 * 等于每个上传文件预览都在跑有漏洞的解析器。
 *
 * 命中清单（按其源码 render 分发逐条核对，非猜测）：
 *   - sheetExtensions：xlsx/xls/xlsm/xlsb/xlt/xltx/xltm/csv/tsv/ods/fods/numbers/et
 *     → renderSheet 直接 `xlsx.read`；
 *   - isLegacyOfficeBinary：doc/dot/wps/xls/xlt/xlsb/et/ppt/pps/key/dps
 *     → 旧版 OLE 分支走 `xlsx.CFB.read`；其中 wps/et/dps 先是自研打包解析器，
 *       解析失败也会回落到上面的 CFB 路径，故一并隔离。
 * 这些格式改走 Flyfish（自研渲染器，不依赖 SheetJS）→ kk → 下载；
 * Flyfish 不覆盖的 wps/dps/pps 会继续降级，见 FLYFISH_OFFICE_EXTS 注释。
 */
const SHEETJS_RISK_EXTS = new Set([
  '.xlsx',
  '.xls',
  '.xlsm',
  '.xlsb',
  '.xlt',
  '.xltx',
  '.xltm',
  '.csv',
  '.tsv',
  '.ods',
  '.fods',
  '.numbers',
  '.et',
  '.doc',
  '.dot',
  '.wps',
  '.ppt',
  '.pps',
  '.key',
  '.dps'
]);

/**
 * 与 SHEETJS_RISK_EXTS 对应的 Content-Type 黑名单。
 * open-file-viewer 的 match 除扩展名外还认 MIME（其 officeMimeFormatMap 会把
 * 这些类型解析成上面的风险格式），因此扩展名之外的入口也要拦：下载后按响应头
 * 判定，命中即不上送 OFV。取值取自该包的 officeMimeFormatMap 中映射到风险格式的项。
 */
const SHEETJS_RISK_MIME_TYPES = new Set([
  'application/msword',
  'application/vnd.ms-works',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.template',
  'application/vnd.ms-excel.sheet.macroenabled.12',
  'application/vnd.ms-excel.sheet.binary.macroenabled.12',
  'application/vnd.ms-excel.template.macroenabled.12',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.oasis.opendocument.spreadsheet-flat-xml',
  'application/vnd.apple.numbers',
  'application/vnd.ms-powerpoint',
  'application/vnd.apple.keynote'
]);

/** Content-Type（可带参数）是否指向会被 SheetJS 解析的格式 */
export function isSheetJsRiskMimeType(contentType: string | undefined | null): boolean {
  if (!contentType) return false;
  const mime = contentType.split(';')[0].trim().toLowerCase();
  return SHEETJS_RISK_MIME_TYPES.has(mime);
}

/**
 * open-file-viewer（@open-file-viewer/*）覆盖 office/pdf/文本/媒体/压缩包/
 * 邮件/drawing 等宽泛格式，且渲染前有 isPreviewSupported 精确判定；此处只做
 * 粗 gate：排除图片（原生 NImage）、无扩展名文件，以及会触发其内置 SheetJS
 * 的表格/旧版 Office 格式（见 SHEETJS_RISK_EXTS），其余交由引擎自判。
 */
export function isOpenFileViewerPreviewable(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const idx = fileName.lastIndexOf('.');
  if (idx < 0) return false;
  const ext = fileName.slice(idx).toLowerCase();
  return !NATIVE_IMAGE_EXTS.has(ext) && !SHEETJS_RISK_EXTS.has(ext);
}

/**
 * 20261110-chenweihua：PDF 的渲染器选择策略 —— 首选系统自带的 pdf.js 插件（Flyfish preset-office），
 * 浏览器自带阅读器只在它接不了时兜底。
 *
 * <p><b>为什么不再首选浏览器自带阅读器</b>：iframe 吃 blob 地址那条路把话说死了 —— 宿主必须真带
 * PDF 插件。Chromium 系嵌入式 webview（IDE 内置浏览器等）不带该插件时，iframe 拿到 blob 地址
 * 不报错、不下载、什么都不画；而 pdfViewerEnabled 也未必报得准（字段缺失只能按「能用」处理），
 * 结果就是用户反复看到「DevTools 里 blob 明明有内容，预览区一片空白」。pdf.js 是纯 JS 解析，
 * 字节到位就必然出画面，换任何宿主表现一致，代价只是多一道 worker 解析。</p>
 *
 * <p><b>office / 压缩包 / 邮件</b>这些类型浏览器与 pdf.js 都渲染不了，继续走原有预览插件；
 * 承载方式见 CascadeFilePreviewModal：后端响应带 X-Frame-Options: DENY，兜底的 iframe 只能吃 blob 地址。</p>
 *
 * <p>只认扩展名：预览入参里只有文件名与地址，没有可靠的 MIME。</p>
 */
export function isBrowserNativePdf(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 && fileName.slice(idx + 1).toLowerCase() === 'pdf';
}

/**
 * 20261110-chenweihua：当前浏览器到底有没有可用的内建 PDF 阅读器。
 *
 * <p><b>为什么必须判这一步</b>：PDF 走「取字节 → blob 地址 → iframe 交给浏览器内建阅读器」，
 * 这条路完全依赖宿主带 PDF 插件。Chromium 系的嵌入式 webview（例如 IDE 内置浏览器、
 * 部分国产浏览器内核）不带该插件，此时 iframe 拿到 blob 地址<b>不报错、不下载、什么都不画</b>，
 * 用户看到的就是一片空白 —— 而 blob 地址在 DevTools 里看是「有内容」的，极易误判成前端 bug。</p>
 *
 * <p><b>用 pdfViewerEnabled</b>：这是规范字段（Chrome 81+ / Edge / Firefox 实现），
 * 插件被禁用或不存在时明确回 false。字段缺失（老 Safari 等）一律视为「能用」，
 * 保持原有行为不回退，避免把本来正常的浏览器推进 pdf.js 慢通道。</p>
 */
export function hasBrowserPdfViewer(): boolean {
  if (typeof navigator === 'undefined') return false;
  const flag = (navigator as Navigator & { pdfViewerEnabled?: boolean }).pdfViewerEnabled;
  return flag !== false;
}

/**
 * 20261110-chenweihua：Flyfish 引擎通道能不能接这份文件（配置开着 + 类型在册）。
 *
 * <p>两个前提：Flyfish 通道没被环境变量关掉（VITE_FILE_VIEWER_ENABLED），
 * 且扩展名在 preset-office 的清单里（.pdf 在册，见 FLYFISH_OFFICE_EXTS）。
 * 这里的结论只到「配置与类型」层面，运行时真渲染失败由弹窗侧的失败标记接管兜底通道。</p>
 */
export function isFlyfishPreviewable(fileName: string | undefined | null): boolean {
  return isFileViewerEnabled() && isFlyfishOfficePreviewable(fileName);
}

/**
 * 20261110-chenweihua：这份文件是否该交给浏览器内建阅读器（唯一的判定入口）。
 *
 * <p>PDF 的首选通道是 pdf.js，只有它接不了（通道被关 / 类型不在册）且宿主真有 PDF 插件时，
 * 才让浏览器自带阅读器上。判定集中在这一个函数，弹窗与点击预热两处共用，
 * 免得两边条件写歪导致「预热了引擎却没用到」或反之。</p>
 */
export function useNativePdfViewer(fileName: string | undefined | null): boolean {
  if (!isBrowserNativePdf(fileName)) return false;
  if (isFlyfishPreviewable(fileName)) return false;
  return hasBrowserPdfViewer();
}

/** 是否启用 open-file-viewer 最优先预览通道（默认启用。设 N/false 关闭则直走 Flyfish/kk/下载） */
export function isOpenFileViewerEnabled(): boolean {
  const flag = import.meta.env.VITE_OPEN_FILE_VIEWER_ENABLED;
  return flag !== 'N' && flag !== 'false';
}

/** 是否启用 Flyfish 前端预览（@file-viewer/vue3，open-file-viewer 失败/关闭时的第二通道；设 N 关闭则直走 kk/下载） */
export function isFileViewerEnabled(): boolean {
  const flag = import.meta.env.VITE_FILE_VIEWER_ENABLED;
  return flag !== 'N' && flag !== 'false';
}

/**
 * 20261114-chenweihua：思维导图（脑图）文件判断。
 *
 * <p>这类文件交给独立的 MindMapPreview 引擎（simple-mind-map 内核）渲染，
 * 不走 OnlyOffice / Flyfish / kk 任何一条 office 通道。</p>
 *
 * <p>支持：.xmind（XMind 原生，zip 包）、.smm（simple-mind-map 官方应用的保存格式）、
 * .mind / .mind.json（simple-mind-map 原生导出）、.mm（FreeMind）。.mind.json 是双扩展名，单独判尾。</p>
 */
const MINDMAP_EXTS = new Set(['.xmind', '.smm', '.mind', '.mm']);

export function isMindMapFile(fileName: string | undefined | null): boolean {
  if (!fileName) return false;
  const name = String(fileName).toLowerCase();
  if (name.endsWith('.mind.json')) return true;
  const idx = name.lastIndexOf('.');
  if (idx < 0) return false;
  return MINDMAP_EXTS.has(name.slice(idx));
}

/** 从路径推断文件名 */
export function fileNameFromPath(path: string | undefined | null): string {
  if (!path) return '';
  try {
    const clean = String(path).split('?')[0].split('#')[0];
    const seg = clean.split('/').pop() || '';
    return decodeURIComponent(seg);
  } catch {
    const seg = String(path).split('/').pop() || '';
    return seg;
  }
}
