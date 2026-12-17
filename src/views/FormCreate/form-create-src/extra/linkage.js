/**
 * 20261215-chenweihua：组件联动 —— 数据驱动的条件（可序列化），运行时按表单值实时生效。
 *
 * 规则里只存数据（stripFormCreateFunctions 会剥掉函数字符串，所以不能用 JS 表达式）：
 *   rule.props.linkage = [
 *     {
 *       logic: 'and' | 'or',           // 条件之间是「且」还是「或」
 *       conditions: [{ field, operator, value }],
 *       effect: 'show' | 'hide' | 'require' | 'optional' | 'disable' | 'enable'
 *     }
 *   ]
 *
 * 同一字段配多组时按「效果族」合并，而不是后一组覆盖前一组：
 *   - 显示族：任一 show 组未命中、或任一 hide 组命中 ⇒ 隐藏
 *   - 禁用族：任一 disable 组命中、或任一 enable 组未命中 ⇒ 禁用
 *   - 必填族：任一 require 组命中、或任一 optional 组未命中 ⇒ 必填
 * 没配条件的联动组不做任何事（否则「显示」类效果会把字段永久藏起来）。
 *
 * 边界：只对「同一个 form 实例」里的字段生效。子表单/分组（type 为 group / subForm）
 * 是独立的嵌套实例，字段值与 ctx 都不在顶层 api 上，这里不收集它们的内层规则。
 *
 * 安装方：设计器预览（FcDesigner）与流程详情页（FormCreateRenderer），两者都要在卸载时调用返回的停止函数。
 */
import { watchEffect } from 'vue';

const isBlank = v => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

const toList = v => (Array.isArray(v) ? v : String(v ?? '').split(',')).map(item => String(item).trim());

/** 字段值统一拍平成字符串数组：多选/数组值按成员判断，而不是 String(数组) 拼成一坨 */
const listOf = v => (Array.isArray(v) ? v.map(item => String(item ?? '')) : [String(v ?? '')]);

/** 数组值与配置值「成员完全一致」才算相等 */
function sameSet(a, b) {
  const left = listOf(a).slice().sort();
  const right = toList(b).slice().sort();
  return left.length === right.length && left.every((item, i) => item === right[i]);
}

const OPERATORS = {
  eq: (a, b) => (Array.isArray(a) ? sameSet(a, b) : String(a ?? '') === String(b ?? '')),
  ne: (a, b) => (Array.isArray(a) ? !sameSet(a, b) : String(a ?? '') !== String(b ?? '')),
  gt: (a, b) => Number(a) > Number(b),
  gte: (a, b) => Number(a) >= Number(b),
  lt: (a, b) => Number(a) < Number(b),
  lte: (a, b) => Number(a) <= Number(b),
  in: (a, b) => listOf(a).some(item => toList(b).includes(item)),
  nin: (a, b) => !listOf(a).some(item => toList(b).includes(item)),
  contains: (a, b) => listOf(a).some(item => item.includes(String(b ?? ''))),
  empty: a => isBlank(a),
  notEmpty: a => !isBlank(a)
};

/** 独立的嵌套表单实例：内层字段不在顶层 api 上，不能收集 */
const SUB_FORM_TYPES = new Set(['group', 'subForm']);

/** 收集带联动配置的规则（容器内层走 children / props.rule） */
function collect(rules, out = [], depth = 0) {
  if (depth > 8 || !rules || typeof rules !== 'object') return out;
  (Array.isArray(rules) ? rules : [rules]).forEach(rule => {
    if (!rule || typeof rule !== 'object') return;
    if (SUB_FORM_TYPES.has(rule.type)) return;
    if (rule.field && Array.isArray(rule.props?.linkage) && rule.props.linkage.length) {
      out.push({ rule, field: rule.field, linkage: rule.props.linkage });
    }
    collect(rule.children, out, depth + 1);
    collect(rule.props?.rule, out, depth + 1);
  });
  return out;
}

function matched(group, form) {
  const list = Array.isArray(group?.conditions) ? group.conditions : [];
  if (!list.length) return false;
  const test = condition => {
    const fn = OPERATORS[condition?.operator] || OPERATORS.eq;
    return fn(form?.[condition?.field], condition?.value);
  };
  return group.logic === 'or' ? list.some(test) : list.every(test);
}

/** 按效果族合并后一次性写入，避免「后一组未命中把前一组的结果抹掉」 */
function apply(api, item, form) {
  const groups = item.linkage.filter(group => Array.isArray(group?.conditions) && group.conditions.length);
  if (!groups.length) return;
  const hits = groups.map(group => matched(group, form));
  const has = (...effects) => groups.some(group => effects.includes(group.effect));
  const any = (...effects) =>
    groups.some((group, i) => {
      if (group.effect === effects[0]) return hits[i];
      if (group.effect === effects[1]) return !hits[i];
      return false;
    });

  if (has('show', 'hide') && typeof api.hidden === 'function') api.hidden(any('hide', 'show'), item.field);
  if (has('disable', 'enable') && typeof api.disabled === 'function')
    api.disabled(any('disable', 'enable'), item.field);
  if (has('require', 'optional')) {
    item.rule.$required = any('require', 'optional');
    api.refreshValidate?.();
  }
}

/**
 * 给一个 form-create api 装上联动。返回停止函数；没有联动规则时返回空函数。
 * 依赖读取 api.form（响应式对象），表单值一变就重新求值。
 */
export function installLinkage(api) {
  if (!api || !api.form) return () => {};
  const items = collect(api.rule || []);
  if (!items.length) return () => {};

  return watchEffect(() => {
    const form = api.form;
    items.forEach(item => apply(api, item, form));
  });
}
