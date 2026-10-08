/**
 * toMessage / 冲突识别单测。20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { isStudioRevisionConflict, toMessage } from './message';

describe('core/message', () => {
  it('toMessage 收敛 Error / 字符串', () => {
    expect(toMessage(new Error('x'), 'fb')).toBe('x');
    expect(toMessage('y', 'fb')).toBe('y');
    expect(toMessage(null, 'fb')).toBe('fb');
  });

  /**
   * 20261008-chenweihua
   * 后端错误体常是普通对象而不是 Error 实例；旧实现只认 Error/string，
   * 会把后端 500 的真实原因吞成兜底文案「保存失败，改动仍保留在内存中」，
   * 用户只看到"失败"、排查时无从下手。这里锁住逐级取文案的行为。
   */
  it('toMessage 能取出普通对象里的后端错误文案', () => {
    expect(toMessage({ msg: '字段 order_num 不存在' }, 'fb')).toBe('字段 order_num 不存在');
    expect(toMessage({ message: 'Internal Server Error' }, 'fb')).toBe('Internal Server Error');
    expect(toMessage({ code: 500, data: { msg: '菜单查询失败' } }, 'fb')).toBe('菜单查询失败');
    expect(toMessage({ code: 500, data: { message: '嵌套文案' } }, 'fb')).toBe('嵌套文案');
    // msg 优先于 message，与请求层习惯一致
    expect(toMessage({ msg: 'A', message: 'B' }, 'fb')).toBe('A');
    // 对象里没有可用文案时仍落兜底，不能渲染成 [object Object]
    expect(toMessage({ code: 500 }, 'fb')).toBe('fb');
    expect(toMessage({}, 'fb')).toBe('fb');
    expect(toMessage({ msg: '' }, 'fb')).toBe('fb');
    expect(toMessage({ data: null }, 'fb')).toBe('fb');
    expect(toMessage(undefined, 'fb')).toBe('fb');
    // code 是数字 500 时不能当文案用
    expect(toMessage({ code: 500, msg: 123 }, 'fb')).toBe('fb');
  });

  it('isStudioRevisionConflict 识别 code 409 与文案', () => {
    expect(isStudioRevisionConflict({ code: 409, message: '冲突' })).toBe(true);
    expect(isStudioRevisionConflict({ code: '409' })).toBe(true);
    expect(isStudioRevisionConflict({ response: { data: { code: 409 } } })).toBe(true);
    expect(isStudioRevisionConflict(new Error('该事件已被其他会话修改，请刷新后重试'))).toBe(true);
    expect(isStudioRevisionConflict({ code: 500 })).toBe(false);
  });
});
