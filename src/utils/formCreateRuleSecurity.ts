/**
 * 依赖：无
 * 被依赖：workflow/FormCreateRenderer.vue、FormCreate/form-create-src/components/ai/MarkdownRenderer.vue
 * 约束：必须在规则交给 form-create（parseJson / <form-create :rule>）之前调用；
 *       只剥离函数字符串，不改其它字段。
 *
 * 20261112-chenweihua：form-create 的 parseFn 会把特定前缀的字符串用 new Function 复活执行
 * （@form-create/utils/lib/json.js makeFn）。表单内容作者由此可在**所有查看者**浏览器执行
 * 任意 JS（存储型 XSS，审计 C1）。渲染侧不需要作者动态函数——存量表单库实测零命中
 * （fe_wf_form_design / fe_wf_form_version 全表扫描 $FN/$EXEC/$FNX 为 0），剥离不破坏现有表单。
 * 前缀清单与 parseFn 逐一对齐；$GLOBAL: 不直接执行代码（只查 options 注册的_global_事件，
 * 事件体若是函数字符串同样会被本守卫剥离），不在剥离范围。
 */

const FN_STRING_RE = /^\s*(\[\[FORM-CREATE-PREFIX-|\$(FN|EXEC|FNX):|function[\s(])/;

/** 递归剥离规则/配置树中会被 form-create 复活执行的函数字符串 */
export function stripFormCreateFunctions<T>(node: T): T {
  if (typeof node === 'string') {
    return (FN_STRING_RE.test(node) ? '' : node) as T;
  }
  if (Array.isArray(node)) {
    return node.map(item => stripFormCreateFunctions(item)) as T;
  }
  if (node && typeof node === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(node)) {
      out[key] = stripFormCreateFunctions(value);
    }
    return out as T;
  }
  return node;
}
