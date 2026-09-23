/**
 * 富文本静态稿消毒（P2-T33-02 / 审计修复）。
 * 去掉 script/iframe 等与事件属性；不引入第三方依赖。
 * 20260923-chenweihua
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
  'select'
]);

/** 无 DOM 环境回退：剥脚本与事件属性 */
function sanitizeRichTextHtmlFallback(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<\/?(iframe|object|embed|link|meta|style|base)[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src|xlink:href)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1=$2#$2');
}

/**
 * 消毒后可安全 v-html。空串回空。
 * 20260923-chenweihua
 */
export function sanitizeRichTextHtml(html: string): string {
  const raw = typeof html === 'string' ? html : '';
  if (!raw.trim()) return '';
  if (typeof window === 'undefined' || typeof window.document === 'undefined') {
    return sanitizeRichTextHtmlFallback(raw);
  }
  const tpl = window.document.createElement('template');
  tpl.innerHTML = raw;
  const walk = (root: ParentNode) => {
    const children = Array.from(root.childNodes);
    for (const node of children) {
      if (node.nodeType !== 1) continue;
      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      if (BLOCKED_TAGS.has(tag)) {
        el.remove();
        continue;
      }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim();
        if (name.startsWith('on') || name === 'srcdoc') {
          el.removeAttribute(attr.name);
          continue;
        }
        if (
          (name === 'href' || name === 'src' || name === 'xlink:href') &&
          /^javascript:/i.test(value)
        ) {
          el.removeAttribute(attr.name);
        }
      }
      walk(el);
    }
  };
  walk(tpl.content);
  return tpl.innerHTML;
}
