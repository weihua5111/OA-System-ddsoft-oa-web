/**
 * 项目本地 ESLint 规则插件 —— 见 docs/20261015-按钮权限开发规范.md
 *
 * 为什么不用 eslint 内置的 `no-restricted-syntax`：
 *   该规则基于 esquery 遍历，而 eslint 9 对 .vue 文件只会把 `Program` 交给规则访问器，
 *   模板里的 VAttribute / VExpressionContainer 节点不进入遍历链（实测 VAttribute 选择器恒不命中）。
 *   模板节点必须通过 eslint-plugin-vue 的 defineTemplateBodyVisitor 才能访问到。
 *   因此这里用自定义规则实现「v-auth 禁止硬编码权限码」。
 *
 * 另一个坑：vue-eslint-parser 的指令节点用 `directive: true` 标记（会与 esquery 惯用的
 *   `[directive=true]` 语法混淆，但在节点上是布尔字段而非字符串），且 key 是 VDirectiveKey、
 *   其 name 是 VIdentifier，取指令名要读 `node.key.name.name`。
 */

import { defineTemplateBodyVisitor } from 'eslint-plugin-vue/lib/utils/index.js';

/** 合法权限码：模块:页面:动作（允许第四段子资源） */
const PERM_CODE_RE = /^[\w-]+(:[\w.-]+){2,3}$/;

/** 从 VAttribute 的 value 上取静态字面量字符串（只认 Literal，变量/模板串返回 null） */
function getStaticString(attr) {
  const expr = attr?.value?.expression;
  if (expr && expr.type === 'Literal' && typeof expr.value === 'string') return expr.value;
  return null;
}

const noLiteralPermRule = {
  meta: {
    type: 'problem',
    docs: {
      description: '禁止在 v-auth 中硬编码权限码字面量，须引用页面 perms.ts 的常量',
      url: 'https://internal/docs/20261015-按钮权限开发规范.md'
    },
    schema: [],
    messages: {
      literal:
        'v-auth 禁止硬编码权限码字面量（{{code}}）。请在页面目录的 perms.ts 声明常量后引用，如 v-auth="USER_PERMS.add.code"。见 docs/20261015-按钮权限开发规范.md'
    }
  },
  create(context) {
    return defineTemplateBodyVisitor(context, {
      VAttribute(node) {
        if (!node.directive) return; // 静态属性，不是指令
        const name = node.key?.name?.name;
        if (name !== 'auth') return;
        const code = getStaticString(node);
        if (code && PERM_CODE_RE.test(code)) {
          context.report({ node, messageId: 'literal', data: { code } });
        }
      }
    });
  }
};

export default {
  rules: {
    'no-literal-perm-in-v-auth': noLiteralPermRule
  }
};
