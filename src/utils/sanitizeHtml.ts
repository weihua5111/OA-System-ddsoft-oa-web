/**
 * 富文本 HTML 消毒（供所有 v-html 汇点统一使用）。
 *
 * 背景：Wiki、会议、招标、工作流评论、问卷、社区等内容由用户提交、后端原样返回，
 * 直接 v-html 渲染等同于把站点脚本执行权交给提交者，属存储型 XSS。
 *
 * 20261016-chenweihua：自研黑名单实现 → DOMPurify 白名单架构。
 * 原实现（BLOCKED_TAGS 黑名单 + 危险协议正则）存在两处结构性缺陷：
 *   1. 协议换行绕过：HTML 属性值允许内含换行，浏览器解析 URL 时会剥离 \t\n\r，
 *      `href="java&#10;script:alert(1)"` 解析后 scheme 即 `javascript:`，
 *      而原正则只允许 scheme 与冒号之间有空白，scheme 中间插 \n 即绕过检测；
 *   2. 黑名单架构：只列危险标签，未列的一律放行（svg/math 的 mXSS 变体、
 *      noscript 上下文混淆等利用面随浏览器演进而变化）。
 * DOMPurify 为业界持续维护的白名单消毒器，默认放行 HTML+SVG+MathML 白名单标签
 * （保留图标 / 图表场景），并阻断 script 等承载标签、on* 事件属性与
 * javascript:/vbscript:/data: 等危险协议。
 *
 * 注意：为与既有行为保持一致，`<style>` 标签仍会被剥离（FORM 控件同理）；
 * 若某处（如 Word 预览）确实需要保留样式表，需单独评估后再调整 FORBID_TAGS。
 */

import DOMPurify from 'dompurify';

/**
 * 需要显式移除的标签。
 * DOMPurify 默认已阻断 script 等承载标签，此处列出两类「默认仍放行、
 * 但本项目既有行为要求剥离」的标签，保持升级前后渲染结果一致：
 *   1. 表单控件（form/input/button/textarea/select）——富文本展示场景无交互需求；
 *   2. style 标签与 link/meta/base 等可改变文档上下文或外链资源的元素。
 */
const FORBID_TAGS = [
  'style',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'param',
  'link',
  'meta',
  'base',
  'foreignobject',
  'noscript'
];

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

/** 无 DOM 环境（SSR / 单测）回退：剥脚本、表单控件、事件属性与危险协议 */
function sanitizeRichTextHtmlFallback(html: string): string {
  // scheme 中允许插入任意空白（浏览器解析 URL 时会剥离），故按字符逐一匹配
  const scheme = (word: string) =>
    word
      .split('')
      .map(c => `${c}[\\s]*`)
      .join('');
  const dangerousScheme = `(?:${['javascript', 'vbscript', 'data', 'file'].map(scheme).join('|')})[\\s]*:`;
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(
      /<\/?(iframe|object|embed|link|meta|style|base|foreignobject|form|input|button|textarea|select)[^>]*>/gi,
      ''
    )
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(new RegExp(`(href|src|xlink:href)\\s*=\\s*(['"])\\s*${dangerousScheme}[^'"]*\\2`, 'gi'), '$1=$2#$2');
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
  return DOMPurify.sanitize(raw, {
    FORBID_TAGS,
    FORBID_ATTR: ['srcdoc']
  });
}
