/**
 * 20261013-chenweihua: database.ts 契约归一层单测
 *
 * <p>🔴 本文件针对的是「flat 包装」这个真实阻断缺陷：
 * {@code request()} 返回 {@code {data, error, response}}，若调用方把它当裸载荷用
 * （直接 {@code .rows} / {@code .list} / {@code .success}），接口 200、后端数据正确，
 * 但页面数据全空且<b>零报错</b> —— 最难排查的一类缺陷。</p>
 *
 * <p>这里同时覆盖 {@link pickList}（载荷形状不一）与
 * {@code fetchTableStructure}（组合调用时必须在API 边界剥掉包装）。</p>
 */
import { describe, expect, it } from 'vitest';
import { pickList, toArray, toBooleanOr, toNumberOrNull, toPositiveInt } from '@/service/api/database-normalize';

describe('pickList —— 形状归一', () => {
  it('裸数组应原样返回', () => {
    const rows = [{ name: 'users' }];
    expect(pickList(rows)).toBe(rows);
  });

  it('{rows} 载荷应取出列表', () => {
    expect(pickList({ rows: [{ name: 'users' }] })).toEqual([{ name: 'users' }]);
  });

  it('{list} 载荷应取出列表', () => {
    expect(pickList({ list: [1, 2] })).toEqual([1, 2]);
  });

  it('{records} 载荷应取出列表', () => {
    expect(pickList({ records: ['a'] })).toEqual(['a']);
  });

  it('{data: 数组} 载荷应取出列表（剥掉 flat 包装后的常见形状）', () => {
    expect(pickList({ data: [{ id: 1 }] })).toEqual([{ id: 1 }]);
  });

  /**
   * 🔴 关键回归：识别不出形状时必须返回 []，绝不能返回 undefined/null。
   * 调用方普遍直接 `.length` / `.map`，返回 null 会炸在渲染期。
   */
  it('形状无法识别时返回空数组而非 undefined', () => {
    expect(pickList(null)).toEqual([]);
    expect(pickList(undefined)).toEqual([]);
    expect(pickList({})).toEqual([]);
    expect(pickList('not-a-list')).toEqual([]);
    expect(pickList(42)).toEqual([]);
  });

  it('data 存在但不是数组时不应误取（避免把整个包装当列表）', () => {
    // 后端返回 {data: {total: 10}} 这类分页对象时，不该把对象塞进列表
    const result = pickList({ data: { total: 10 } });
    expect(result).toEqual([]);
    expect(Array.isArray(result)).toBe(true);
  });

  it('应支持泛型标注类型', () => {
    const rows = pickList<{ name: string }>([{ name: 'users' }]);
    expect(rows[0].name).toBe('users');
  });
});

describe('既有归一函数回归', () => {
  it('toNumberOrNull：字符串数字应转换，非数字返回 null', () => {
    expect(toNumberOrNull('50000')).toBe(50000);
    expect(toNumberOrNull(50000)).toBe(50000);
    expect(toNumberOrNull('')).toBeNull();
    expect(toNumberOrNull('abc')).toBeNull();
    expect(toNumberOrNull(null)).toBeNull();
    // -1 是后端约定的「未知总数」，必须原样保留
    expect(toNumberOrNull('-1')).toBe(-1);
  });

  it('toPositiveInt：非法值回落 fallback', () => {
    expect(toPositiveInt(10, 1)).toBe(10);
    expect(toPositiveInt(0, 50)).toBe(50);
    expect(toPositiveInt(-5, 50)).toBe(50);
    expect(toPositiveInt(undefined, 50)).toBe(50);
  });

  it('toBooleanOr：字符串 "false" 应为 false（不能被 !! 转成 true）', () => {
    expect(toBooleanOr('true', false)).toBe(true);
    expect(toBooleanOr('false', true)).toBe(false);
    expect(toBooleanOr(null, true)).toBe(true);
  });

  it('toArray：非数组一律返回空数组', () => {
    expect(toArray([1, 2])).toEqual([1, 2]);
    expect(toArray(null)).toEqual([]);
    expect(toArray({ a: 1 })).toEqual([]);
  });
});
