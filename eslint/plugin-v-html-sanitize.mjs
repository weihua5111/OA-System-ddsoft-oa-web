/**
 * 项目本地 ESLint 规则插件 —— v-html 必须经消毒器输出
 *
 * 背景（见 docs/20261016-前端安全审计报告.md 问题 2 / 3）：
 *   v-html 是本项目最大的 XSS 汇点。2026-10-16 那一轮已把富文本输出统一收敛到
 *   sanitizeRichTextHtml（DOMPurify 白名单），但**收敛结果需要门禁来维持**——
 *   否则新增代码随时会把裸 v-html 写回去，审计报告当天即失效。
 *
 * 为什么不用内置的 `vue/no-v-html`：
 *   它只要见到 v-html 就报错，无法区分「已消毒」与「裸输出」。本项目的存量里
 *   绝大多数已经过消毒器，一刀切会淹没真正的风险点。
 *
 * 为什么必须走 defineTemplateBodyVisitor：
 *   同 eslint/plugin-auth-perms.mjs —— vue-eslint-parser 下模板节点不进入
 *   esquery 遍历链，VAttribute 选择器恒不命中。
 */

import { defineTemplateBodyVisitor } from 'eslint-plugin-vue/lib/utils/index.js';

/**
 * 认可的「已消毒」标记：表达式源码里出现任一即视为安全
 * - sanitizeRichTextHtml：主消毒器（DOMPurify 白名单）
 * - escapeHtml：纯文本转义（用于必须保留尖括号语义的场景）
 * - DOMPurify.sanitize：显式调用
 */
const SAFE_RE = /(?:sanitizeRichTextHtml|escapeHtml|sanitizeHtml|DOMPurify\s*\.\s*sanitize)\s*\(/;

const requireSanitizedVHtmlRule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'v-html 的内容必须经消毒器输出，禁止裸渲染不可信 HTML',
      url: 'https://internal/docs/20261016-前端安全审计报告.md'
    },
    schema: [],
    messages: {
      unsafe:
        'v-html 直接渲染了未消毒的内容（{{expr}}）。请包一层 sanitizeRichTextHtml()，' +
        '或改用纯文本插值 {{ }}；确属受控内容（如 WYSIWYG 编辑界面）请加 ' +
        'eslint-disable-next-line 并写明理由。见 docs/20261016-前端安全审计报告.md'
    }
  },
  create(context) {
    const sourceCode = context.sourceCode ?? context.getSourceCode();

    return defineTemplateBodyVisitor(context, {
      VAttribute(node) {
        if (!node.directive) return;
        if (node.key?.name?.name !== 'html') return; // 只管 v-html

        // 无值（v-html 单独出现）或有值但无表达式，跳过
        const valueNode = node.value;
        if (!valueNode) return;

        const exprSource = sourceCode.getText(valueNode);
        if (SAFE_RE.test(exprSource)) return;

        // 取内部表达式，缩短报错信息
        const inner = valueNode.expression ? sourceCode.getText(valueNode.expression) : exprSource;

        context.report({
          node,
          messageId: 'unsafe',
          data: { expr: inner.length > 60 ? `${inner.slice(0, 60)}…` : inner }
        });
      }
    });
  }
};

export default {
  rules: {
    'require-sanitized-v-html': requireSanitizedVHtmlRule
  }
};
