/**
 * 20261227：AUDIT AI-NATIVE 4.0 W1 语义层 —— 轻量 JSON Schema 校验与构造工具。
 *
 * 边界（§2.2）：纯 TS，不依赖 Vue / router / store / DOM。
 * 仅实现能力入参校验与对象 Schema 构造所需的最小 JSON Schema 子集：
 * type（object/array/string/number/boolean，兼容 type 数组）、properties、required、
 * enum、items、additionalProperties=false；schema 中的 default 仅作元数据，不参与校验、不注入值。
 */
import { AUDIT_OBJECT_DEFS, type AuditObjectType } from './objects';

export interface SchemaValidationResult {
  ok: boolean;
  errors: string[];
}

type JsonSchema = Record<string, unknown>;

interface ValidateContext {
  path: string;
  errors: string[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function describeValue(value: unknown): string {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
}

function matchesJsonType(expected: string, value: unknown): boolean {
  switch (expected) {
    case 'object':
      return isPlainObject(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return value === null;
    default:
      // 未识别的类型关键字不阻塞，避免 schema 扩展字段导致误杀
      return true;
  }
}

function validateType(schema: JsonSchema, value: unknown, ctx: ValidateContext): boolean {
  const typeSpec = schema.type;
  if (typeof typeSpec === 'string') {
    if (!matchesJsonType(typeSpec, value)) {
      ctx.errors.push(`${ctx.path} 期望类型 ${typeSpec}，实际为 ${describeValue(value)}`);
      return false;
    }
    return true;
  }
  if (Array.isArray(typeSpec) && typeSpec.length > 0) {
    const matched = typeSpec.some(t => typeof t === 'string' && matchesJsonType(t, value));
    if (!matched) {
      ctx.errors.push(`${ctx.path} 期望类型为 ${typeSpec.join(' | ')}，实际为 ${describeValue(value)}`);
      return false;
    }
  }
  return true;
}

function validateEnum(schema: JsonSchema, value: unknown, ctx: ValidateContext): void {
  if (Array.isArray(schema.enum) && !schema.enum.some(item => Object.is(item, value))) {
    ctx.errors.push(`${ctx.path} 的值不在允许枚举范围内：${JSON.stringify(value)}`);
  }
}

function validateObject(schema: JsonSchema, value: unknown, ctx: ValidateContext): void {
  if (!isPlainObject(value)) return;
  const properties = isPlainObject(schema.properties) ? schema.properties : {};

  if (Array.isArray(schema.required)) {
    for (const key of schema.required) {
      if (typeof key === 'string' && !(key in value)) {
        ctx.errors.push(`${ctx.path}.${key} 为必填字段，但缺失`);
      }
    }
  }

  for (const [key, childSchema] of Object.entries(properties)) {
    if (key in value && isPlainObject(childSchema)) {
      validateNode(childSchema, value[key], { path: `${ctx.path}.${key}`, errors: ctx.errors });
    }
  }

  if (schema.additionalProperties === false) {
    const known = new Set(Object.keys(properties));
    for (const key of Object.keys(value)) {
      if (!known.has(key)) {
        ctx.errors.push(`${ctx.path}.${key} 是未声明字段（additionalProperties=false）`);
      }
    }
  }
}

function validateArray(schema: JsonSchema, value: unknown, ctx: ValidateContext): void {
  if (!Array.isArray(value)) return;
  const itemsSchema = schema.items;
  if (isPlainObject(itemsSchema)) {
    value.forEach((item, index) => {
      validateNode(itemsSchema, item, { path: `${ctx.path}[${index}]`, errors: ctx.errors });
    });
    return;
  }
  if (Array.isArray(itemsSchema) && isPlainObject(itemsSchema[0])) {
    value.forEach((item, index) => {
      validateNode(itemsSchema[0] as JsonSchema, item, { path: `${ctx.path}[${index}]`, errors: ctx.errors });
    });
  }
}

function validateNode(schema: JsonSchema, value: unknown, ctx: ValidateContext): void {
  // type 不匹配时后续结构校验无意义，直接返回（错误已记录）
  if (!validateType(schema, value, ctx)) return;
  validateEnum(schema, value, ctx);

  const isObjectSchema = schema.type === 'object' || (schema.type === undefined && schema.properties !== undefined);
  if (isObjectSchema) validateObject(schema, value, ctx);
  if (schema.type === 'array') validateArray(schema, value, ctx);
}

/**
 * 按轻量 JSON Schema 校验任意值。
 * @returns ok=true 时 errors 为空；ok=false 时 errors 为带字段路径的中文错误列表。
 */
export function validateAgainstSchema(schema: Record<string, unknown>, value: unknown): SchemaValidationResult {
  const errors: string[] = [];
  validateNode(schema, value, { path: '$', errors });
  return { ok: errors.length === 0, errors };
}

/** 能力入参属性定义（与 capabilities/types.ts 的 inputSchema 对齐） */
export interface CapabilityInputProperty {
  type: string;
  description?: string;
  enum?: unknown[];
  default?: unknown;
  items?: Record<string, unknown>;
}

/**
 * 构造统一的能力 inputSchema：object + properties + required + additionalProperties=false。
 * default 会写入 schema 元数据供表单/Planner 参考，但校验器不据此注入或豁免。
 */
export function capabilityInputSchema(
  properties: Record<string, CapabilityInputProperty>,
  required: string[] = []
): Record<string, unknown> {
  const props: Record<string, unknown> = {};
  for (const [key, def] of Object.entries(properties)) {
    const node: Record<string, unknown> = { type: def.type };
    if (def.description !== undefined) node.description = def.description;
    if (def.enum !== undefined) node.enum = def.enum;
    if (def.default !== undefined) node.default = def.default;
    if (def.items !== undefined) node.items = def.items;
    props[key] = node;
  }
  return {
    type: 'object',
    properties: props,
    required: [...required],
    additionalProperties: false
  };
}

/**
 * 由 AUDIT_OBJECT_DEFS 派生对象 JSON Schema（供能力输出、块协议与校验复用）。
 * 字段类型映射：enum→string+enum，number→number，date→string(format=date)，
 * ref→string(x-object-type)，refs→array<string>。
 */
export function objectSchema(type: AuditObjectType): Record<string, unknown> {
  const def = AUDIT_OBJECT_DEFS[type];
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const field of def.fields) {
    let node: Record<string, unknown>;
    switch (field.type) {
      case 'number':
        node = { type: 'number' };
        break;
      case 'boolean':
        node = { type: 'boolean' };
        break;
      case 'date':
        node = { type: 'string', format: 'date' };
        break;
      case 'enum':
        node = { type: 'string', enum: field.options ?? [] };
        break;
      case 'ref':
        node = { type: 'string' };
        if (field.objectType) node['x-object-type'] = field.objectType;
        break;
      case 'refs':
        node = { type: 'array', items: { type: 'string' } };
        if (field.objectType) node['x-object-type'] = field.objectType;
        break;
      case 'string':
      default:
        node = { type: 'string' };
        break;
    }
    node.title = field.label;
    if (field.unit) node.unit = field.unit;
    if (field.required) required.push(field.key);
    properties[field.key] = node;
  }

  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: def.title,
    description: def.description,
    type: 'object',
    'x-audit-object-type': type,
    'x-id-prefix': def.idPrefix,
    properties,
    required,
    additionalProperties: true
  };
}
