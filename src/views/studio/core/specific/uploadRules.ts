/**
 * 上传附件限制规则（纯 TS，零 Vue 依赖）。
 * 20261028-chenweihua
 *
 * 依赖：core/specific/read.ts（UploadFormat 与属性读取口径）
 * 被依赖：engine/dom/DomNode.vue（预览态 <input type=file> 的 accept 与选中校验）
 *
 * 为什么单独成模块：
 *   1. 「哪些后缀算可执行文件」是安全口径，不是渲染细节。写进组件里就没法单测，
 *      而这类清单一旦出错是静默失效 —— 浏览器 accept 被绕过（用户手动切「所有文件」）
 *      后没人会发现。放在这里可以穷举断言。
 *   2. accept 属性只是「选择器里的默认过滤」，**不是安全边界**：它可以被用户在文件
 *      对话框里改掉。所以限制必须在 change 之后用文件对象再校验一遍，这里就是这个
 *      「第二遍」。两处共用同一份 EXT 清单，避免 accept 放行了校验器不认（或反之）。
 */

import { UPLOAD_FORMATS, type UploadFormat } from './read';

/** MB 的字节数。界面上写的「50M」按 1024 进制算，与操作系统文件属性一致。 */
const MB = 1024 * 1024;

/**
 * 可执行 / 脚本 / 系统组件后缀黑名单。
 *
 * 覆盖 Windows 全部可执行入口（exe/msi/com/bat/cmd/scr/pif/vbs/js/wsf/… ）、
 * PowerShell、Linux/macOS 脚本与安装包、Java 字节码。
 * **这些后缀在任何预设下都不允许上传**，包括「不限格式」——用户的要求是
 * 「不预设格式时为所有格式，但排除所有可执行文件格式」，所以黑名单优先级高于白名单：
 * 就算某天某个预设的扩展名里混进了 exe，判定也必须先被这里拦掉。
 */
const EXECUTABLE_EXTS = new Set([
  // Windows 可执行与安装
  'exe',
  'msi',
  'msp',
  'msm',
  'com',
  'bat',
  'cmd',
  'scr',
  'pif',
  'lnk',
  'cpl',
  'drv',
  'sys',
  'reg',
  'msu',
  'wim',
  'appx',
  'msix',
  'iso',
  // 脚本
  'vbs',
  'vbe',
  'js',
  'jse',
  'ws',
  'wsf',
  'wsh',
  'ps1',
  'psm1',
  'psd1',
  'ahk',
  'luac',
  'scpt',
  'applescript',
  // POSIX 脚本与可执行
  'sh',
  'bash',
  'zsh',
  'ksh',
  'csh',
  'command',
  'tool',
  'elf',
  // 跨平台字节码 / 移动包
  'jar',
  'war',
  'ear',
  'apk',
  'aab',
  'dex',
  'swf'
]);

/** 格式预设对应的扩展名白名单。'' 不在这里 —— 它表示「除黑名单外全放行」。 */
const FORMAT_EXTS: Record<Exclude<UploadFormat, ''>, readonly string[]> = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'tif', 'tiff', 'heic', 'ico'],
  document: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md', 'csv', 'rtf', 'odt', 'pages'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz', 'zst'],
  video: ['mp4', 'mov', 'avi', 'mkv', 'webm', 'wmv', 'flv', 'm4v', 'mpg', 'mpeg', '3gp'],
  audio: ['mp3', 'wav', 'ogg', 'oga', 'm4a', 'aac', 'flac', 'wma', 'aiff', 'amr']
};

/** 取小写扩展名（不含点）。没有后缀返回空串。 */
export function fileExt(name: string): string {
  const dot = name.lastIndexOf('.');
  // dot<=0 覆盖两种情况：无后缀、以及 `.gitignore` 这类「只有点开头」的隐藏文件 ——
  // 它们的整名就是后缀，不该被当成扩展名匹配黑名单。
  if (dot <= 0 || dot === name.length - 1) return '';
  return name.slice(dot + 1).toLowerCase();
}

/** 是否可执行文件。黑名单优先于一切预设。 */
export function isExecutableName(name: string): boolean {
  return EXECUTABLE_EXTS.has(fileExt(name));
}

/**
 * `<input type=file>` 的 accept 属性值。
 * 不限格式时返回空串（不写 accept），让系统文件框默认展示全部文件；
 * 可执行文件不靠 accept 排除（浏览器允许用户改成「所有文件」），靠校验器排除。
 */
export function uploadAcceptAttr(format: UploadFormat): string {
  const exts = format ? FORMAT_EXTS[format] : undefined;
  return exts ? exts.map(e => `.${e}`).join(',') : '';
}

/** 参与校验的文件最小面（File 与单测里的普通对象都满足）。 */
export interface UploadFileLike {
  name: string;
  size: number;
}

/** 一次校验需要的全部限制。 */
export interface UploadLimits {
  /** 单文件大小上限（MB），来自 readUploadMaxSize。 */
  maxSizeMB: number;
  /** 附件总数上限，0 = 不限，来自 readUploadMaxCount。 */
  maxCount: number;
  /** 本次之前已选的附件数（用于「总数」限制）。 */
  already: number;
  /** 格式预设，来自 readUploadFormat。 */
  format: UploadFormat;
}

export interface UploadCheckResult {
  /** 通过校验的文件名，顺序与入参一致。 */
  names: string[];
  /**
   * 通过校验的文件在**入参数组**里的下标，与 names 一一对应。
   *
   * 20261029-chenweihua：调用方（预览态上传）除了文件名还要拿到原始 File 对象 ——
   * 「点附件下载到本地」必须有 blob 才能造 objectURL。这里只回名字的话，调用方就得
   * 拿名字再去猜哪些文件过了校验：同名文件、以及「同名不同后缀被拒」都会猜错。
   * 由校验器顺手带回下标，两边口径天然一致，也不用把 File 塞进这一层（这里只认
   * UploadFileLike 最小面，保持可单测）。
   */
  indexes: number[];
  /** 首个被拒绝的原因；全通过时为空串。 */
  error: string;
}

/**
 * 校验本次新选中的文件，返回可接纳的文件名与第一条拒绝原因。
 *
 * 判定顺序（每条都是「先命中先报错」）：
 *   ① 可执行文件 —— 安全红线，优先级最高，不受格式预设影响；
 *   ② 格式预设不匹配；
 *   ③ 单文件超过 maxSizeMB；
 *   ④ 总数超过 maxCount（超出部分直接丢弃并报错，不做「部分接受」的静默截断）。
 *
 * 报错只回一条而不是逐条拼接：上传区高度有限，长文案会把控件撑破；
 * 用户按顺序改就能通过，且第四条天然包含后续文件的问题。
 */
export function checkUploadFiles(files: readonly UploadFileLike[], limits: UploadLimits): UploadCheckResult {
  const names: string[] = [];
  const indexes: number[] = [];
  let error = '';
  // 数量上限是「已有 + 本次接纳」，所以要在循环里累加，而不是循环外一刀切：
  // 前面不合格的文件不该占掉名额。
  let count = limits.already;
  // 预设白名单在循环外取一次：n 个文件不必重复查表。
  const allow = limits.format ? FORMAT_EXTS[limits.format] : undefined;
  // if/else-if 链即优先级顺序：命中即报错并跳过这个文件，不再往下看后面的规则
  // （一个 300MB 的 exe 只报「可执行文件」，不报「超限」）。
  for (const [index, file] of files.entries()) {
    const ext = fileExt(file.name);
    if (EXECUTABLE_EXTS.has(ext)) error ||= `「${file.name}」是可执行文件，禁止上传`;
    else if (allow && !allow.includes(ext)) error ||= `「${file.name}」不属于${formatName(limits.format)}格式`;
    else if (file.size > limits.maxSizeMB * MB) error ||= `「${file.name}」超过单文件上限 ${limits.maxSizeMB}MB`;
    else if (limits.maxCount > 0 && count >= limits.maxCount) error ||= `最多上传 ${limits.maxCount} 个附件`;
    else {
      // 名额只由「已接纳」的文件占用：被拒的文件不能把后面的文件挤掉。
      count += 1;
      names.push(file.name);
      indexes.push(index);
    }
  }
  return { names, indexes, error };
}

/** 预设 id → 中文名，直接取面板下拉那份清单，避免两处叫法不一致。 */
function formatName(format: UploadFormat): string {
  return UPLOAD_FORMATS.find(item => item.value === format)?.label ?? format;
}
