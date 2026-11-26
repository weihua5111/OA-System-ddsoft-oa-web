/**
 * 20261113-chenweihua：把「打开一份 Office 文档」统一收口到编辑主区页。
 *
 * <p><b>为什么不直接在 openFilePreview 里改判</b>：openFilePreview 是 35+ 处业务入口
 * （附件、聊天、合同、门户…）共用的「看一眼」通道，把整条通道都改成跳页，
 * 等于让所有地方的「点附件看一眼」都变成开一个页签，多数场景并不需要。
 * 所以这里单独给一个入口，只由「文件管理/文件库」这类真正在工作区里打开文档的地方调用：
 * 打开意图明确、文件有 ID、后续还要保存，才值得占一个浏览器标签页
 * （20261126-chenweihua：用户要求编辑不盖住当前页，改为 window.open 新标签页）。</p>
 *
 * <p><b>为什么入口只按扩展名判、不在这里问后端</b>：一次点击里再插一个网络往返，
 * 点击会明显变慢；而引擎到底用哪个（oa-office / mini-office / OnlyOffice）是后端配置，
 * 由编辑页自己问一次 {@code /fe/file/office/route} 决定 —— 那里已经拿着 fileId，
 * 问不出答案也能立刻退回兼容预览，用户不会看到空白页。</p>
 */
import { getVueRouter } from '@/router';

/** 能进编辑页的类型：与 oa-office 内核支持的格式一致（老 .doc/.xls 走各自的转换通道） */
const EDITOR_EXTS = new Set(['docx', 'xlsx', 'pptx']);

function extOf(name?: string): string {
  const value = String(name || '').trim();
  const dot = value.lastIndexOf('.');
  return dot >= 0 ? value.slice(dot + 1).toLowerCase() : '';
}

/** 这份文件能不能进编辑主区页（类型支持 + 有库表 ID） */
export function canOpenInEditor(fileName?: string, fileId?: string | number | null): boolean {
  if (fileId === null || fileId === undefined || fileId === '') return false;
  return EDITOR_EXTS.has(extOf(fileName));
}

/**
 * 打开文档编辑页；返回 false 表示「这份文件不该进编辑页」，调用方应继续走原来的预览通道。
 *
 * <p>调用方拿到 false 必须原样降级，不能当成失败 —— 图片、PDF、无 ID 的裸地址
 * 都走这条分支，它们本来就不归编辑器管。</p>
 */
export function openOfficeDocument(opts: {
  fileId: string | number | null | undefined;
  fileName?: string;
  mode?: 'edit' | 'view';
}): boolean {
  if (!canOpenInEditor(opts.fileName, opts.fileId)) return false;

  const router = getVueRouter();
  const query: Record<string, string> = {};
  // 文件名是页签标题与桥接层保存名的来源，必须带上；空值不拼，免得地址里出现 fileName=
  if (opts.fileName) query.fileName = opts.fileName;
  if (opts.mode === 'edit') query.mode = 'edit';

  // 20261126-chenweihua：改为新浏览器标签页打开（用户要求：编辑不盖住当前页面）。
  // 用 router.resolve 拿完整 href（含部署子路径），不手拼地址；路由 meta.standalone
  // 让编辑页在新标签里整屏铺满。这里必须保持在点击手势的同步调用栈里调用，
  // 调用方任何 await 之后再进来都会被浏览器弹窗拦截。
  const { href } = router.resolve({
    name: 'file-editor',
    params: { fileId: String(opts.fileId) },
    query
  });
  // 20261126-chenweihua：只允许新浏览器标签页打开，绝不再覆盖当前窗口。
  // 原先 window.open 返回 null（弹窗被拦截/被全站自动预览补丁接管）时会 router.push
  // 站内跳转，把文件管理器当前页盖掉，同时补丁又开了一个新标签 ⇒ 用户看到「开两次」。
  // 现在开不出来就返回 false，交回调用方走它自己的降级通道（独立预览页/站内弹层），
  // 当前窗口始终保持不动。
  const win = window.open(href, '_blank');
  if (!win) return false;
  return true;
}
