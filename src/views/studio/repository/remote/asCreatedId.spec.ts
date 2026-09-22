/**
 * asCreatedId：新建接口 ID 解包，防 [object Object]。
 * 20260922-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { asCreatedId } from './asCreatedId';

describe('asCreatedId', () => {
  it('接受字符串与数字', () => {
    expect(asCreatedId('19001')).toBe('19001');
    expect(asCreatedId(19001)).toBe('19001');
  });

  it('从实体 id 取出', () => {
    expect(asCreatedId({ id: '19002' })).toBe('19002');
  });

  it('兼容 transform 退回的整包 R（data 有值）', () => {
    expect(asCreatedId({ code: 200, msg: '操作成功', data: '19003' })).toBe('19003');
  });

  it('兼容误用 R.ok(String) 时 ID 落在 msg、data 为空', () => {
    expect(asCreatedId({ code: 200, msg: '19004', data: null })).toBe('19004');
  });

  it('拒绝 [object Object] 与空值', () => {
    expect(() => asCreatedId('[object Object]')).toThrow();
    expect(() => asCreatedId({})).toThrow();
    expect(() => asCreatedId(null)).toThrow();
  });
});
