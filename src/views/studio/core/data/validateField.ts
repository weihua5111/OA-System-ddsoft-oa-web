/**
 * 表单字段校验（文档 10 §8.6 / P2-T33-01）。
 * 纯函数；仅预览 validateForm 调用；编辑器只配置规则。
 * 与文档 33「素材面板必填仅外观」分离：本引擎只管运行时。
 * 20260923-chenweihua
 */

import type { FieldValidation } from '../../types/datasource';

export interface ValidateFieldResult {
  ok: boolean;
  message: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^1\d{10}$/;
const URL_RE = /^https?:\/\/.+/i;

const DEFAULT_MSG: Record<string, string> = {
  required: '必填项不能为空',
  email: '请输入有效邮箱',
  phone: '请输入有效手机号',
  number: '请输入数字',
  url: '请输入有效 URL（http/https）',
  regex: '格式不正确',
  length: '长度不符合要求'
};

/** 从节点 props 读取校验配置。20260923-chenweihua */
export function readFieldValidation(props: Record<string, unknown> | undefined): FieldValidation | null {
  const raw = props?.validation;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const v = raw as Partial<FieldValidation>;
  return {
    required: Boolean(v.required),
    rules: Array.isArray(v.rules) ? (v.rules as FieldValidation['rules']) : [],
    pattern: typeof v.pattern === 'string' ? v.pattern : undefined,
    min: typeof v.min === 'number' ? v.min : undefined,
    max: typeof v.max === 'number' ? v.max : undefined,
    message: typeof v.message === 'string' ? v.message : undefined
  };
}

function isEmpty(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (typeof value === 'boolean') return false;
  if (typeof value === 'number') return false;
  return false;
}

/**
 * 校验单字段值。通过返回 ok；失败带文案。
 * 20260923-chenweihua
 */
export function validateField(value: unknown, rules: FieldValidation | null | undefined): ValidateFieldResult {
  if (!rules) return { ok: true, message: '' };
  const custom = rules.message?.trim();

  if (rules.required && isEmpty(value)) {
    return { ok: false, message: custom || DEFAULT_MSG.required };
  }
  if (isEmpty(value) && !rules.required) return { ok: true, message: '' };

  const str = value == null ? '' : String(value);

  for (const rule of rules.rules) {
    switch (rule) {
      case 'email':
        if (!EMAIL_RE.test(str)) return { ok: false, message: custom || DEFAULT_MSG.email };
        break;
      case 'phone':
        if (!PHONE_RE.test(str)) return { ok: false, message: custom || DEFAULT_MSG.phone };
        break;
      case 'number':
        if (!Number.isFinite(Number(str)) || str.trim() === '') {
          return { ok: false, message: custom || DEFAULT_MSG.number };
        }
        break;
      case 'url':
        if (!URL_RE.test(str)) return { ok: false, message: custom || DEFAULT_MSG.url };
        break;
      case 'regex': {
        if (!rules.pattern) break;
        try {
          if (!new RegExp(rules.pattern).test(str)) {
            return { ok: false, message: custom || DEFAULT_MSG.regex };
          }
        } catch {
          return { ok: false, message: '正则无效' };
        }
        break;
      }
      case 'length': {
        const len = str.length;
        if (rules.min != null && len < rules.min) {
          return { ok: false, message: custom || DEFAULT_MSG.length };
        }
        if (rules.max != null && len > rules.max) {
          return { ok: false, message: custom || DEFAULT_MSG.length };
        }
        break;
      }
      default:
        break;
    }
  }

  // number 规则之外的 min/max 数字范围
  if (rules.rules.includes('number') || (rules.min != null || rules.max != null)) {
    const n = Number(str);
    if (Number.isFinite(n)) {
      if (rules.min != null && n < rules.min) return { ok: false, message: custom || DEFAULT_MSG.number };
      if (rules.max != null && n > rules.max) return { ok: false, message: custom || DEFAULT_MSG.number };
    }
  }

  return { ok: true, message: '' };
}

/**
 * 校验容器子树内所有带 validation 的表单控件。
 * 取值：runtime text 覆写 > props.value > props.text。
 * 20260923-chenweihua
 */
export function validateFormTree(
  nodes: readonly { id: string; parentId: string | null; props: Record<string, unknown>; type: string }[],
  rootId: string,
  getRuntimeText?: (id: string) => string | undefined
): { ok: boolean; failures: { nodeId: string; message: string }[] } {
  const children = new Map<string | null, string[]>();
  for (const n of nodes) {
    const p = n.parentId ?? null;
    const list = children.get(p) ?? [];
    list.push(n.id);
    children.set(p, list);
  }
  const byId = new Map(nodes.map(n => [n.id, n]));
  const stack = [rootId];
  const failures: { nodeId: string; message: string }[] = [];
  const seen = new Set<string>();

  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const node = byId.get(id);
    if (!node) continue;
    const kids = children.get(id);
    if (kids) for (let i = kids.length - 1; i >= 0; i -= 1) stack.push(kids[i]!);

    const rules = readFieldValidation(node.props);
    if (!rules) continue;
    const runtime = getRuntimeText?.(id);
    const value =
      runtime !== undefined
        ? runtime
        : node.props.value !== undefined
          ? node.props.value
          : node.props.text;
    const r = validateField(value, rules);
    if (!r.ok) failures.push({ nodeId: id, message: r.message });
  }

  return { ok: failures.length === 0, failures };
}
