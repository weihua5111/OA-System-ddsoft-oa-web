/**
 * 20261014-chenweihua: JSONB 单元格读写 单测（F3.4 前端侧）
 *
 * <p>锁的是清单 F3.4 的三条要求：编辑时展示格式化 JSON、保存时校验合法性并明确报错、
 * 禁止对 JSONB 做字符串截断。其中「禁止截断」由组件侧保证（不在本文件），
 * 本文件负责「取出来的文本本身是完整的」。</p>
 */
import { describe, expect, it } from 'vitest';
import { formatJsonText, isJsonColumn, jsonbToText, parseJsonCell, validateJsonText } from '../jsonbCell';

describe('isJsonColumn', () => {
  it('识别 PG jsonb / json 与 MySQL json', () => {
    expect(isJsonColumn('jsonb')).toBe(true);
    expect(isJsonColumn('json')).toBe(true);
    expect(isJsonColumn('JSONB')).toBe(true);
  });

  it('非 JSON 类型不误判', () => {
    expect(isJsonColumn('int4')).toBe(false);
    expect(isJsonColumn('text')).toBe(false);
    expect(isJsonColumn('character varying')).toBe(false);
    expect(isJsonColumn(undefined)).toBe(false);
    expect(isJsonColumn(null)).toBe(false);
  });
});

describe('jsonbToText', () => {
  it('已经是 JSON 文本时原样返回', () => {
    expect(jsonbToText('{"k":1}', 'jsonb')).toBe('{"k":1}');
  });

  it('🔴 解包 PGobject 包裹对象 {null,type,value}（后端读侧未归一化时的真实形态）', () => {
    expect(jsonbToText({ null: false, type: 'jsonb', value: '{"k":1}' }, 'jsonb')).toBe('{"k":1}');
  });

  it('真对象序列化成文本', () => {
    expect(jsonbToText({ k: 1 }, 'jsonb')).toBe('{"k":1}');
  });

  it('原始值为 NULL 时返回 null（不是 "null" 字符串）', () => {
    expect(jsonbToText(null, 'jsonb')).toBeNull();
    expect(jsonbToText(undefined, 'jsonb')).toBeNull();
  });

  it('🔴 非 JSON 列不得解包：业务对象里恰好有 type/value 字段不能被拆', () => {
    const businessObj = { type: '发票', value: 'A-001' };
    expect(jsonbToText(businessObj, 'text')).toBe(JSON.stringify(businessObj));
    expect(jsonbToText(businessObj, undefined)).toBe(JSON.stringify(businessObj));
  });
});

describe('formatJsonText', () => {
  it('缩进 2 空格便于阅读', () => {
    expect(formatJsonText('{"k":1,"n":2}')).toBe('{\n  "k": 1,\n  "n": 2\n}');
  });

  it('🔴 非法 JSON 原样返回，不抛异常也不静默改内容', () => {
    expect(formatJsonText('{oops')).toBe('{oops');
  });

  it('空串原样返回', () => {
    expect(formatJsonText('')).toBe('');
  });
});

describe('validateJsonText', () => {
  it('合法 JSON 通过', () => {
    expect(validateJsonText('{"a":[1,2]}').ok).toBe(true);
  });

  it('🔴 非法 JSON 必须报错并给出可展示的原因', () => {
    const r = validateJsonText('{oops');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('不是合法的 JSON');
  });

  it('🔴 空串 / NULL 视为合法（清空一格是置空意图，不是填错）', () => {
    expect(validateJsonText('').ok).toBe(true);
    expect(validateJsonText('   ').ok).toBe(true);
    expect(validateJsonText(null).ok).toBe(true);
  });
});

describe('parseJsonCell', () => {
  it('合法文本解析成对象', () => {
    const r = parseJsonCell('{"k":1}');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toEqual({ k: 1 });
  });

  it('🔴 清空一律写成 null，而不是空串（空串不是合法 JSON，写进 jsonb 列必然报错）', () => {
    const r = parseJsonCell('  ');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toBeNull();
  });

  it('🔴 非法 JSON 返回 ok=false，调用方据此不得登记修改', () => {
    const r = parseJsonCell('{oops');
    expect(r.ok).toBe(false);
  });
});
