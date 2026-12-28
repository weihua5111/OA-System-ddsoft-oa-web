/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * codeBlock / markdown 的渲染工具：复用已有 highlight.js 与 markdown-it，不重写库。
 *
 * 安全约束：
 *   1. markdown-it 关闭原生 HTML（html: false），链接协议由 sanitizeRichTextHtml 二次消毒；
 *   2. highlight.js 仅注册常用语言（按需子集），未知语言回落转义纯文本；
 *   3. 所有输出 HTML 必须经 escapeHtml / sanitizeRichTextHtml，禁止直接拼入未转义内容。
 */
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import MarkdownIt from 'markdown-it';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('json', json);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('python', python);
hljs.registerLanguage('java', java);

const LANGUAGE_ALIASES: Readonly<Record<string, string>> = {
  js: 'javascript',
  jsx: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  html: 'xml',
  vue: 'xml',
  sh: 'bash',
  shell: 'bash',
  py: 'python'
};

export interface HighlightResult {
  /** 消毒后的高亮 HTML（仅 inline span，由调用方包 pre/code） */
  html: string;
  language: string;
}

/** highlight.js 高亮；未知语言回落转义纯文本（永不返回原始未转义输入） */
export function highlightCodeHtml(code: string, language?: string): HighlightResult {
  const raw = typeof code === 'string' ? code : '';
  const requested = (typeof language === 'string' ? language : '').trim().toLowerCase();
  const resolved = LANGUAGE_ALIASES[requested] ?? requested;
  if (resolved && hljs.getLanguage(resolved)) {
    try {
      const highlighted = hljs.highlight(raw, { language: resolved, ignoreIllegals: true }).value;
      return { html: sanitizeRichTextHtml(highlighted), language: resolved };
    } catch {
      /* 高亮失败回落纯文本 */
    }
  }
  return { html: escapeHtml(raw), language: requested || 'text' };
}

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  highlight(code: string, language: string): string {
    return highlightCodeHtml(code, language).html;
  }
});

/** markdown-it 渲染 + DOMPurify 白名单消毒；空串返回空串 */
export function renderMarkdownHtml(source: string): string {
  const text = typeof source === 'string' ? source : '';
  if (!text.trim()) return '';
  return sanitizeRichTextHtml(markdown.render(text));
}
