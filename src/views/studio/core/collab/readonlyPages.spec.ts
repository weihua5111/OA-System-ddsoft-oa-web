/**
 * 页面级编辑独占的前端状态测试。
 *
 * 覆盖三件事：标记写入、写入成功后的解除、以及空页号不误判。
 * 解除时机是本功能最容易出错的地方 —— 太早解除会让用户以为能写（实际被服务端拦，
 * 改动丢失），太晚解除会让页面一直卡在只读，所以两条都要有断言。20261006-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearCollabPageReadonly,
  collabReadonlyPages,
  isCollabPageReadonly,
  markCollabPageReadonly,
  resetCollabReadonlyPages
} from './bus';

describe('collab/bus 页面级编辑独占', () => {
  beforeEach(() => {
    resetCollabReadonlyPages();
  });

  it('未占用时判定为可写；空页号不算占用', () => {
    expect(isCollabPageReadonly('page-1')).toBe(false);
    expect(isCollabPageReadonly('')).toBe(false);
    expect(isCollabPageReadonly(undefined)).toBe(false);
  });

  it('标记后判定为不可写，并记住占用者名字', () => {
    markCollabPageReadonly('page-1', '张三');
    expect(isCollabPageReadonly('page-1')).toBe(true);
    expect(collabReadonlyPages.value['page-1']).toBe('张三');
  });

  it('多页互不影响：只锁占用的那一页', () => {
    markCollabPageReadonly('page-1', '张三');
    expect(isCollabPageReadonly('page-2')).toBe(false);
    markCollabPageReadonly('page-2', '李四');
    expect(isCollabPageReadonly('page-1')).toBe(true);
    expect(isCollabPageReadonly('page-2')).toBe(true);
  });

  it('解除只撤掉该页，其余保持', () => {
    markCollabPageReadonly('page-1', '张三');
    markCollabPageReadonly('page-2', '李四');
    clearCollabPageReadonly('page-1');
    expect(isCollabPageReadonly('page-1')).toBe(false);
    expect(isCollabPageReadonly('page-2')).toBe(true);
  });

  it('解除未标记的页是空操作，不产生新引用（避免无谓触发界面更新）', () => {
    const before = collabReadonlyPages.value;
    clearCollabPageReadonly('page-x');
    clearCollabPageReadonly('');
    expect(collabReadonlyPages.value).toBe(before);
  });

  it('重复标记同一页是覆盖而非累积', () => {
    markCollabPageReadonly('page-1', '张三');
    markCollabPageReadonly('page-1', '李四');
    expect(collabReadonlyPages.value['page-1']).toBe('李四');
    expect(Object.keys(collabReadonlyPages.value)).toHaveLength(1);
  });

  it('换项目时整体清空，避免上个项目的标记串到新项目', () => {
    markCollabPageReadonly('page-1', '张三');
    markCollabPageReadonly('page-2', '李四');
    resetCollabReadonlyPages();
    expect(isCollabPageReadonly('page-1')).toBe(false);
    expect(isCollabPageReadonly('page-2')).toBe(false);
    expect(collabReadonlyPages.value).toEqual({});
  });

  it('用in 判断而非真值 —— 占用者名为空串时仍算占用', () => {
    // 服务端取不到会话属性时 holder 是空串，若按真值判断会被当成「无占用」而放行
    markCollabPageReadonly('page-1', '');
    expect(isCollabPageReadonly('page-1')).toBe(true);
    expect(collabReadonlyPages.value['page-1']).toBe('');
  });
});
