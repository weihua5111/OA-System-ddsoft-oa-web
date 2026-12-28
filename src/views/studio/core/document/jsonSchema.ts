/**
 * STUDIO-AI-03-WP1：轻量 JSON Schema（draft 2020-12 子集）解释器。
 *
 * 用途：以入库契约 `spec/studio/ui-document-v2.schema.json` 为唯一输入驱动校验，
 * 避免在前端手写一套与 Schema 脱节的字段规则。
 *
 * 支持关键字（与 ui-document-v2.schema.json 实际使用集合一致）：
 *   $ref（仅本文件内 `#/$defs/...` 指针）、$defs、type（含类型数组与 integer）、
 *   enum、const、required、properties、additionalProperties（布尔或 Schema）、
 *   items、minItems、maxItems、uniqueItems、minLength、maxLength、pattern、
 *   minimum、maximum、exclusiveMinimum、exclusiveMaximum、minProperties、maxProperties、
 *   oneOf、anyOf、allOf、not。
 * 布尔 Schema（true/false）同样支持。description/title/default 为注解、不参与校验。
 *
 * 不支持的草稿关键字（如 if/then/else、prefixItems、patternProperties、$dynamicRef）未在契约中使用；
 * 若后续 Schema 引入需先扩展本解释器，否则会被静默忽略（schema 里不要写它们）。
 *
 * 20261227-chenweihua
 */

export type JsonSchema = boolean | JsonSchemaObject;

export interface JsonSchemaObject {
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  required?: string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minProperties?: number;
  maxProperties?: number;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  allOf?: JsonSchema[];
  not?: JsonSchema;
  default?: unknown;
  description?: string;
  title?: string;
  [key: string]: unknown;
}

export interface JsonSchemaIssue {
  path: string;
  keyword: string;
  message: string;
}

export interface JsonSchemaValidateOptions {
  /** 最多返回的问题条数，默认 200，防止超大脏文档产生无界输出 */
  maxIssues?: number;
}

interface ValidateContext {
  root: JsonSchema;
  out: JsonSchemaIssue[];
  maxIssues: number;
  activeRefs: Set<string>;
  patterns: Map<string, RegExp>;
}

const DEFAULT_MAX_ISSUES = 200;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.hasOwn(obj, key);
}

/** JSON 值深比较（对象键序无关） */
export function jsonEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => jsonEquals(item, b[index]));
  }
  if (isPlainRecord(a) && isPlainRecord(b)) {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every(key => hasOwn(b, key) && jsonEquals(a[key], b[key]));
  }
  return false;
}

function typeName(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && !Number.isFinite(value)) return 'non-finite number';
  return typeof value;
}

function matchesType(value: unknown, expected: string): boolean {
  switch (expected) {
    case 'null':
      return value === null;
    case 'boolean':
      return typeof value === 'boolean';
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return typeof value === 'number' && Number.isInteger(value);
    case 'array':
      return Array.isArray(value);
    case 'object':
      return isPlainRecord(value);
    default:
      throw new Error(`JSON Schema 不支持的 type 取值: ${expected}`);
  }
}

/** 对象键拼接路径：标识符用 `.key`，其余用 `["key"]` */
export function childPath(base: string, key: string): string {
  if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) return `${base}.${key}`;
  return `${base}[${JSON.stringify(key)}]`;
}

/** 解析本文件内 `#/...` JSON Pointer */
function resolveRef(root: JsonSchema, ref: string): JsonSchema {
  if (ref === '#') return root;
  if (!ref.startsWith('#/')) {
    throw new Error(`JSON Schema $ref 仅支持本文件内指针（#/...）: ${ref}`);
  }
  const tokens = ref
    .slice(2)
    .split('/')
    .map(raw => {
      let token = raw;
      try {
        token = decodeURIComponent(raw);
      } catch {
        // 非法百分号编码按原样处理，交给后续查找报错
      }
      return token.replace(/~1/g, '/').replace(/~0/g, '~');
    });
  let cursor: unknown = root;
  for (const token of tokens) {
    if (Array.isArray(cursor)) {
      cursor = cursor[Number(token)];
    } else if (isPlainRecord(cursor)) {
      cursor = cursor[token];
    } else {
      cursor = undefined;
    }
    if (cursor === undefined) {
      throw new Error(`JSON Schema $ref 指针无法解析: ${ref}`);
    }
  }
  if (typeof cursor !== 'boolean' && !isPlainRecord(cursor)) {
    throw new Error(`JSON Schema $ref 指向的不是 Schema 对象: ${ref}`);
  }
  return cursor as JsonSchema;
}

function pushIssue(ctx: ValidateContext, path: string, keyword: string, message: string): void {
  if (ctx.out.length >= ctx.maxIssues) return;
  ctx.out.push({ path, keyword, message });
}

function getPattern(ctx: ValidateContext, pattern: string): RegExp {
  const cached = ctx.patterns.get(pattern);
  if (cached) return cached;
  const compiled = new RegExp(pattern);
  ctx.patterns.set(pattern, compiled);
  return compiled;
}

/** 在独立输出缓冲上跑一遍子 Schema，返回其问题列表（用于 oneOf/anyOf/not 探测） */
function probeBranch(instance: unknown, schema: JsonSchema, path: string, ctx: ValidateContext): JsonSchemaIssue[] {
  const branchCtx: ValidateContext = {
    root: ctx.root,
    out: [],
    maxIssues: ctx.maxIssues,
    activeRefs: ctx.activeRefs,
    patterns: ctx.patterns
  };
  validateNode(instance, schema, path, branchCtx);
  return branchCtx.out;
}

function describeFirstIssue(issues: JsonSchemaIssue[]): string {
  if (issues.length === 0) return '';
  const first = issues[0];
  return `；首个分支问题：${first.path} ${first.message}`;
}

function validateString(instance: string, schema: JsonSchemaObject, path: string, ctx: ValidateContext): void {
  const length = [...instance].length;
  if (typeof schema.minLength === 'number' && length < schema.minLength) {
    pushIssue(ctx, path, 'minLength', `字符串长度不得小于 ${schema.minLength}（实际 ${length}）`);
  }
  if (typeof schema.maxLength === 'number' && length > schema.maxLength) {
    pushIssue(ctx, path, 'maxLength', `字符串长度不得大于 ${schema.maxLength}（实际 ${length}）`);
  }
  if (typeof schema.pattern === 'string' && !getPattern(ctx, schema.pattern).test(instance)) {
    pushIssue(ctx, path, 'pattern', `字符串不匹配模式 ${schema.pattern}`);
  }
}

function validateNumber(instance: number, schema: JsonSchemaObject, path: string, ctx: ValidateContext): void {
  if (typeof schema.minimum === 'number' && instance < schema.minimum) {
    pushIssue(ctx, path, 'minimum', `数值不得小于 ${schema.minimum}（实际 ${instance}）`);
  }
  if (typeof schema.maximum === 'number' && instance > schema.maximum) {
    pushIssue(ctx, path, 'maximum', `数值不得大于 ${schema.maximum}（实际 ${instance}）`);
  }
  if (typeof schema.exclusiveMinimum === 'number' && instance <= schema.exclusiveMinimum) {
    pushIssue(ctx, path, 'exclusiveMinimum', `数值必须大于 ${schema.exclusiveMinimum}（实际 ${instance}）`);
  }
  if (typeof schema.exclusiveMaximum === 'number' && instance >= schema.exclusiveMaximum) {
    pushIssue(ctx, path, 'exclusiveMaximum', `数值必须小于 ${schema.exclusiveMaximum}（实际 ${instance}）`);
  }
}

function validateArray(instance: unknown[], schema: JsonSchemaObject, path: string, ctx: ValidateContext): void {
  if (typeof schema.minItems === 'number' && instance.length < schema.minItems) {
    pushIssue(ctx, path, 'minItems', `数组元素不得少于 ${schema.minItems}（实际 ${instance.length}）`);
  }
  if (typeof schema.maxItems === 'number' && instance.length > schema.maxItems) {
    pushIssue(ctx, path, 'maxItems', `数组元素不得多于 ${schema.maxItems}（实际 ${instance.length}）`);
  }
  if (schema.uniqueItems === true) {
    for (let i = 0; i < instance.length; i += 1) {
      for (let j = i + 1; j < instance.length; j += 1) {
        if (jsonEquals(instance[i], instance[j])) {
          pushIssue(ctx, `${path}[${j}]`, 'uniqueItems', `数组元素重复（与下标 ${i} 相同）`);
          break;
        }
      }
    }
  }
  if (schema.items !== undefined) {
    for (let i = 0; i < instance.length; i += 1) {
      validateNode(instance[i], schema.items, `${path}[${i}]`, ctx);
    }
  }
}

function validateObject(
  instance: Record<string, unknown>,
  schema: JsonSchemaObject,
  path: string,
  ctx: ValidateContext
): void {
  const keys = Object.keys(instance);
  if (typeof schema.minProperties === 'number' && keys.length < schema.minProperties) {
    pushIssue(ctx, path, 'minProperties', `对象属性不得少于 ${schema.minProperties}（实际 ${keys.length}）`);
  }
  if (typeof schema.maxProperties === 'number' && keys.length > schema.maxProperties) {
    pushIssue(ctx, path, 'maxProperties', `对象属性不得多于 ${schema.maxProperties}（实际 ${keys.length}）`);
  }
  if (Array.isArray(schema.required)) {
    for (const name of schema.required) {
      if (!hasOwn(instance, name)) {
        pushIssue(ctx, childPath(path, name), 'required', `缺少必填属性 ${name}`);
      }
    }
  }
  const props = isPlainRecord(schema.properties) ? schema.properties : {};
  for (const [key, propSchema] of Object.entries(props)) {
    if (!hasOwn(instance, key)) continue;
    // 值为 undefined 的 JS 属性视同缺失之外的非法类型：继续交给类型校验拒绝
    validateNode(instance[key], propSchema, childPath(path, key), ctx);
  }
  const additional = schema.additionalProperties;
  if (additional !== undefined) {
    for (const key of keys) {
      if (hasOwn(props, key)) continue;
      const valuePath = childPath(path, key);
      if (additional === false) {
        pushIssue(ctx, valuePath, 'additionalProperties', `不允许未知属性 ${key}`);
      } else {
        validateNode(instance[key], additional, valuePath, ctx);
      }
    }
  }
}

function validateNode(instance: unknown, schema: JsonSchema, path: string, ctx: ValidateContext): void {
  if (ctx.out.length >= ctx.maxIssues) return;
  if (schema === true) return;
  if (schema === false) {
    pushIssue(ctx, path, 'false', '该位置不允许出现任何值');
    return;
  }
  if (!isPlainRecord(schema)) return;

  if (typeof schema.$ref === 'string') {
    const refKey = `${path}|${schema.$ref}`;
    if (!ctx.activeRefs.has(refKey)) {
      const target = resolveRef(ctx.root, schema.$ref);
      ctx.activeRefs.add(refKey);
      validateNode(instance, target, path, ctx);
      ctx.activeRefs.delete(refKey);
    }
  }

  if (hasOwn(schema, 'const') && !jsonEquals(instance, schema.const)) {
    pushIssue(ctx, path, 'const', `值必须等于 ${JSON.stringify(schema.const)}（实际 ${JSON.stringify(instance)}）`);
  }
  if (Array.isArray(schema.enum) && !schema.enum.some(candidate => jsonEquals(instance, candidate))) {
    pushIssue(ctx, path, 'enum', `取值不在允许集合内（实际 ${JSON.stringify(instance)}）`);
  }

  if (schema.type !== undefined) {
    const expected = Array.isArray(schema.type) ? schema.type : [schema.type];
    const matched = expected.some(item => matchesType(instance, item));
    if (!matched) {
      pushIssue(ctx, path, 'type', `类型应为 ${expected.join(' | ')}（实际 ${typeName(instance)}）`);
      return;
    }
  }

  if (typeof instance === 'string') validateString(instance, schema, path, ctx);
  else if (typeof instance === 'number' && Number.isFinite(instance)) validateNumber(instance, schema, path, ctx);
  else if (Array.isArray(instance)) validateArray(instance, schema, path, ctx);
  else if (isPlainRecord(instance)) validateObject(instance, schema, path, ctx);

  if (Array.isArray(schema.allOf)) {
    for (const sub of schema.allOf) validateNode(instance, sub, path, ctx);
  }
  if (Array.isArray(schema.anyOf)) {
    const branchIssues = schema.anyOf.map(sub => probeBranch(instance, sub, path, ctx));
    if (!branchIssues.some(issues => issues.length === 0)) {
      const detail = describeFirstIssue(branchIssues[0] ?? []);
      pushIssue(ctx, path, 'anyOf', `不满足任一允许的结构（共 ${schema.anyOf.length} 种）${detail}`);
    }
  }
  if (Array.isArray(schema.oneOf)) {
    const branchIssues = schema.oneOf.map(sub => probeBranch(instance, sub, path, ctx));
    const matchedCount = branchIssues.filter(issues => issues.length === 0).length;
    if (matchedCount !== 1) {
      const detail = matchedCount === 0 ? describeFirstIssue(branchIssues[0] ?? []) : '';
      pushIssue(
        ctx,
        path,
        'oneOf',
        `应恰好匹配 1 种允许的结构（共 ${schema.oneOf.length} 种，实际匹配 ${matchedCount} 种）${detail}`
      );
    }
  }
  if (schema.not !== undefined) {
    const issues = probeBranch(instance, schema.not, path, ctx);
    if (issues.length === 0) pushIssue(ctx, path, 'not', '命中了被禁止的结构');
  }
}

/**
 * 以给定 Schema 校验任意 JSON 值。
 * 返回扁平问题列表（path 为 `$` 起头的 JSON 路径，keyword 为触发的关键字）。
 */
export function validateJsonSchema(
  instance: unknown,
  schema: JsonSchema,
  options?: JsonSchemaValidateOptions
): JsonSchemaIssue[] {
  if (typeof schema !== 'boolean' && !isPlainRecord(schema)) {
    throw new Error('JSON Schema 根必须是对象或布尔值');
  }
  const maxIssues = options?.maxIssues ?? DEFAULT_MAX_ISSUES;
  const ctx: ValidateContext = {
    root: schema,
    out: [],
    maxIssues: Math.max(1, maxIssues),
    activeRefs: new Set<string>(),
    patterns: new Map<string, RegExp>()
  };
  validateNode(instance, schema, '$', ctx);
  return ctx.out;
}
