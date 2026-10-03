/**
 * 富文本 HTML 消毒（供所有 v-html 汇点统一使用）。
 *
 * 背景：Wiki、会议、招标、工作流评论等内容由用户提交、后端原样返回，
 * 直接 v-html 渲染等同于把站点脚本执行权交给提交者，属存储型 XSS。
 * 这里做两层防护：先屏蔽可承载脚本的标签，再清掉事件属性与危险协议。
 *
 * 注意：为与既有行为保持一致，`<style>` 仍会被剥离。
 * 若某处（如 Word 预览）确实需要保留样式表，需单独评估后再放开。
 */

const BLOCKED_TAGS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'style',
  'base',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  // SVG 内可内嵌任意 HTML 片段，等同于绕过标签黑名单
  'foreignobject'
]);

/** 允许出现的 URL 协议白名单之外的危险协议 */
const DANGEROUS_PROTOCOL = /^(javascript|vbscript|data|file)\s*:/i;

/**
 * HTML 文本转义（拼接 HTML 字符串时使用）。
 *
 * 与 sanitizeRichTextHtml 的分工：本函数用于「先转义再拼接」的场景
 * （如把后端字段拼进模板串再 v-html），消毒则用于「整段 HTML 来自外部」的场景。
 * 只转义五个字符即可阻断标签与属性注入，引号必须转义否则可闭合属性。
 */
export function escapeHtml(input?: string | null): string {
  const raw = typeof input === 'string' ? input : '';
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** 无 DOM 环境回退：剥脚本与事件属性 */
function sanitizeRichTextHtmlFallback(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?(iframe|object|embed|link|meta|style|base|foreignobject)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|xlink:href)\s*=\s*(['"])\s*(javascript|vbscript|data|file)\s*:[^'"]*\2/gi, '$1=$2#$2');
}

/** 清掉事件属性与危险协议，其余属性原样保留 */
function stripUnsafeAttributes(el: Element): void {
  for (const attr of Array.from(el.attributes)) {
    const name = attr.name.toLowerCase();
    const value = attr.value.trim();
    // 事件属性与 srcdoc 可直接承载脚本；href/src 还要挡 data:、vbscript: 等协议
    if (name.startsWith('on') || name === 'srcdoc') {
      el.removeAttribute(attr.name);
    } else if ((name === 'href' || name === 'src' || name === 'xlink:href') && DANGEROUS_PROTOCOL.test(value)) {
      el.removeAttribute(attr.name);
    }
  }
}

/**
 * 消毒后可安全 v-html。空串回空。
 */
export function sanitizeRichTextHtml(html?: string | null): string {
  // 调用点常传入可选链结果（如 x?.content），这里一并收下，避免到处加兜底
  const raw = typeof html === 'string' ? html : '';
  if (!raw.trim()) return '';
  if (typeof window === 'undefined' || typeof window.document === 'undefined') {
    return sanitizeRichTextHtmlFallback(raw);
  }
  const tpl = window.document.createElement('template');
  tpl.innerHTML = raw;
  const walk = (root: ParentNode) => {
    for (const node of Array.from(root.childNodes)) {
      // 只处理元素节点，文本与注释原样保留
      if (node.nodeType === 1) {
        const el = node as Element;
        const tag = el.tagName.toLowerCase();
        if (BLOCKED_TAGS.has(tag)) {
          el.remove();
        } else {
          stripUnsafeAttributes(el);
          walk(el);
        }
      }
    }
  };
  walk(tpl.content);
  return tpl.innerHTML;
}
