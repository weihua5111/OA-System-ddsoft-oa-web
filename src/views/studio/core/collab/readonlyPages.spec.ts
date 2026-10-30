/**
 * 页面级编辑独占的前端状态测试。
 *
 * 覆盖三件事：标记写入、写入成功后的解除、以及空页号不误判。
 * 解除时机是本功能最容易出错的地方 —— 太早解除会让用户以为能写（实际被服务端拦，
 * 改动丢失），太晚解除会让页面一直卡在只读，所以两条都要有断言。20261006-chenweihua
 *
 * 20261030-chenweihua：加「抢占编辑权」一节。这里的重点不是能不能抢（判定在服务端），
 * 而是在飞标记的**收口**：置上却没人撤，横幅按钮就永久卡在「抢占中…」，用户既看不到
 * 进展也无法再试；反过来置不上，连点会往房间里塞多条 claim 帧。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bindCollabClaimSink,
  clearCollabPageReadonly,
  collabClaimPending,
  collabReadonlyPages,
  isCollabPageReadonly,
  markCollabPageReadonly,
  requestCollabClaim,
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

/**
 * 抢占编辑权的前端在飞状态。
 *
 * 能不能抢由服务端判，这里只保证一件事：在飞标记一旦置上就必然有收口，
 * 且只有「帧真的发出去了」才置得上。20261030-chenweihua
 */
describe('collab/bus 抢占编辑权', () => {
  beforeEach(() => {
    resetCollabReadonlyPages();
  });

  afterEach(() => {
    // 发送口是模块级单例：不在这儿解绑，上一个用例的 mock 会漏进下一个用例
    bindCollabClaimSink(null);
  });

  it('未绑定发送口（连接已销毁）时既不发帧也不置标记', () => {
    requestCollabClaim('page-1');
    expect(collabClaimPending.value['page-1']).toBeFalsy();
  });

  it('发送口回 false（socket 未到 OPEN）时不置标记 —— 按钮必须保持可再点', () => {
    const sink = vi.fn(() => false);
    bindCollabClaimSink(sink);
    requestCollabClaim('page-1');
    expect(sink).toHaveBeenCalledWith('page-1');
    expect(collabClaimPending.value['page-1']).toBeFalsy();
  });

  it('发送成功后置在飞标记，同一页重复请求不再发第二帧', () => {
    const sink = vi.fn(() => true);
    bindCollabClaimSink(sink);
    requestCollabClaim('page-1');
    requestCollabClaim('page-1');
    expect(sink).toHaveBeenCalledTimes(1);
    expect(collabClaimPending.value['page-1']).toBe(true);
  });

  it('空页号忽略：没有页的抢占帧服务端也接不住', () => {
    const sink = vi.fn(() => true);
    bindCollabClaimSink(sink);
    requestCollabClaim('');
    expect(sink).not.toHaveBeenCalled();
  });

  it('抢输了的回执（readonly）当场结算，并记住新的占用者', () => {
    bindCollabClaimSink(() => true);
    requestCollabClaim('page-1');
    markCollabPageReadonly('page-1', '张三');
    expect(collabClaimPending.value['page-1']).toBeFalsy();
    expect(isCollabPageReadonly('page-1')).toBe(true);
  });

  it('抢赢了的回执（claimed）当场结算，哪怕这一页根本没标过只读', () => {
    // 抢空闲页时该页无只读标记，clear 会提前 return；结算必须排在判标记之前，否则永久转圈
    bindCollabClaimSink(() => true);
    requestCollabClaim('page-1');
    clearCollabPageReadonly('page-1');
    expect(collabClaimPending.value['page-1']).toBeFalsy();
  });

  it('结算只撤该页，其它页的在飞标记不受影响', () => {
    bindCollabClaimSink(() => true);
    requestCollabClaim('page-1');
    requestCollabClaim('page-2');
    clearCollabPageReadonly('page-1');
    expect(collabClaimPending.value['page-1']).toBeFalsy();
    expect(collabClaimPending.value['page-2']).toBe(true);
  });

  it('换项目整体重置：在飞标记一并清空，旧回执不会再回来', () => {
    bindCollabClaimSink(() => true);
    requestCollabClaim('page-1');
    resetCollabReadonlyPages();
    expect(collabClaimPending.value).toEqual({});
  });
});
