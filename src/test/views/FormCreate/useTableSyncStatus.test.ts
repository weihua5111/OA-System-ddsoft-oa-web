/**
 * 20261013-chenweihua: 物理表同步状态轮询 —— composable 行为测试
 *
 * 覆盖的关键行为（每一条都对应一个真实会出错的场景）：
 * ① SUCCESS 停止轮询
 * ② FAILED 停止轮询
 * ③ 连续 null（后端无记录）→ 有限次后判定 NOT_REQUIRED，不无限轮询
 * ④ 新一轮 poll 会让上一轮的 in-flight 回调失效（代次标记）
 * ⑤ 查询异常不等于「建表失败」，不得改写 status 为 FAILED
 *
 * @author chenweihua
 * @date 2026-10-13
 */
/* eslint-disable import/order -- 本文件的 import 顺序由 vitest 机制强制，不是笔误（详见文件末尾说明） */
import { defineComponent, h, nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 🔴 必须 mock 整个 api 模块：import 路径与 useTableSyncStatus 内部一致，
// 否则 vitest 解析不到 @ 别名。
const fetchTableSyncStatusByFormId = vi.fn();
// eslint-disable-next-line import/first -- vi.mock 是 vitest 的提升机制，必须在 import 之前
vi.mock('@/service/api/formdata', () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- 透传给 mock 实现
  fetchTableSyncStatusByFormId: (...args: any[]) => fetchTableSyncStatusByFormId(...args)
}));

// eslint-disable-next-line import/first -- 必须在 vi.mock 之后 import，被mock 的模块才会被替换
import { useTableSyncStatus } from '@/views/FormCreate/composables/useTableSyncStatus';

/*
 * 为什么本文件禁用 import/order：
 * vi.mock() 会被提升到所有 import 之前执行，所以「被 mock 的模块」的 import
 * 语句必须写在 vi.mock 调用之后才能被替换成 mock。而 eslint-plugin-import
 * 会把中间的注释视为 import 分组边界，报
 * "There should be no empty line between import groups"。
 * 两者冲突时以 vitest 的正确性为准。
 */

/** 造一条状态记录 */
function makeInfo(status: string, extra: Record<string, unknown> = {}) {
  return {
    formKey: 'fd_6',
    formVersion: 1,
    tableName: status === 'PENDING' ? null : 'fe_frm_fd_6_v1',
    status,
    errorMessage: null,
    totalFields: 22,
    addedFields: 6,
    retiredFields: 0,
    totalColumns: 16,
    recordCount: 0,
    updateTime: '2026-10-13 12:00:00',
    ...extra
  };
}

/**
 * 在真实组件里跑 composable
 *
 * 为什么必须包一层组件：composable 内部用了 onUnmounted，
 * 在测试里裸调会抛「没有活动组件实例」。
 */
function withComposable<T>(fn: (ctx: ReturnType<typeof useTableSyncStatus>) => T) {
  let result!: T;
  const wrapper = mount(
    defineComponent({
      setup() {
        result = fn(useTableSyncStatus());
        return () => h('div');
      }
    })
  );
  return { result, wrapper };
}

describe('useTableSyncStatus —— 建表状态轮询', () => {
  beforeEach(() => {
    fetchTableSyncStatusByFormId.mockReset();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('① 状态为 SUCCESS 时立即停止轮询', async () => {
    fetchTableSyncStatusByFormId.mockResolvedValue(makeInfo('SUCCESS'));

    const { result } = withComposable(ctx => ctx);
    await result.poll(6, 1);

    expect(result.status.value).toBe('SUCCESS');
    expect(result.loading.value).toBe(false);
    expect(result.finished.value).toBe(true);
    // 只请求了一次，没有排下一次
    expect(fetchTableSyncStatusByFormId).toHaveBeenCalledTimes(1);
    expect(fetchTableSyncStatusByFormId).toHaveBeenCalledWith(6, 1);
  });

  it('② 状态为 FAILED 时停止轮询且保留错误文案', async () => {
    const msg = '物理表同步失败：连接超时。表单内容已保存成功，不受影响。已存数据会自动降级存入兜底列，不会丢失。';
    fetchTableSyncStatusByFormId.mockResolvedValue(makeInfo('FAILED', { errorMessage: msg }));

    const { result } = withComposable(ctx => ctx);
    await result.poll(6, 1);

    expect(result.status.value).toBe('FAILED');
    expect(result.finished.value).toBe(true);
    // 🔴 错误文案必须原样带出，前端不做裁剪
    expect(result.detail.value?.errorMessage).toBe(msg);
    expect(result.detail.value?.errorMessage).toContain('表单内容已保存成功');
  });

  it('②b SYNCING 会继续轮询直到终态', async () => {
    fetchTableSyncStatusByFormId
      .mockResolvedValueOnce(makeInfo('PENDING'))
      .mockResolvedValueOnce(makeInfo('SYNCING'))
      .mockResolvedValueOnce(makeInfo('SUCCESS'));

    const { result } = withComposable(ctx => ctx);
    const polling = result.poll(6, 1);

    // 第一次 tick 已完成（poll 的第一次 await tick() 立即执行）
    await nextTick();
    expect(result.status.value).toBe('PENDING');
    expect(result.loading.value).toBe(true);

    // 推进定时器触发第二轮
    await vi.advanceTimersByTimeAsync(1000);
    expect(result.status.value).toBe('SYNCING');

    await vi.advanceTimersByTimeAsync(1000);
    expect(result.status.value).toBe('SUCCESS');
    expect(result.loading.value).toBe(false);

    await polling;
    expect(fetchTableSyncStatusByFormId).toHaveBeenCalledTimes(3);
  });

  it('③ 连续 null（后端无记录）→ 有限次后判 NOT_REQUIRED，不无限轮询', async () => {
    fetchTableSyncStatusByFormId.mockResolvedValue(null);

    const { result } = withComposable(ctx => ctx);
    const polling = result.poll(6, 1);

    await vi.advanceTimersByTimeAsync(3000);
    await polling;

    // 连续 3 次 null 后停止（1 次首调 + 2 次重试）
    expect(result.status.value).toBe('NOT_REQUIRED');
    expect(result.finished.value).toBe(true);
    expect(fetchTableSyncStatusByFormId).toHaveBeenCalledTimes(3);
  });

  it('③b 单次 null 后恢复有数据，不误判 NOT_REQUIRED', async () => {
    fetchTableSyncStatusByFormId.mockResolvedValueOnce(null).mockResolvedValueOnce(makeInfo('SUCCESS'));

    const { result } = withComposable(ctx => ctx);
    const polling = result.poll(6, 1);

    await vi.advanceTimersByTimeAsync(1000);
    await polling;

    expect(result.status.value).toBe('SUCCESS');
    expect(fetchTableSyncStatusByFormId).toHaveBeenCalledTimes(2);
  });

  it('④ 查询异常不得把 status 改写成 FAILED（那是误导）', async () => {
    fetchTableSyncStatusByFormId.mockRejectedValue(new Error('network down'));

    const { result } = withComposable(ctx => ctx);
    await result.poll(6, 1);

    // 🔴 核心断言：查询失败 ≠ 建表失败。
    //    若实现里写成 status='FAILED'，前端会显示
    //    「物理表同步失败」而实际只是网络抖了一下。
    expect(result.status.value).not.toBe('FAILED');
    expect(result.loading.value).toBe(false);
    expect(result.finished.value).toBe(true);
  });

  it('⑤ stop() 后不再发起新请求', async () => {
    fetchTableSyncStatusByFormId.mockResolvedValue(makeInfo('SYNCING'));

    const { result } = withComposable(ctx => ctx);
    const polling = result.poll(6, 1);
    await nextTick();

    result.stop();
    await vi.advanceTimersByTimeAsync(5000);
    await polling;

    expect(fetchTableSyncStatusByFormId).toHaveBeenCalledTimes(1);
  });

  it('⑥ 组件卸载后停止轮询（不泄漏定时器）', async () => {
    fetchTableSyncStatusByFormId.mockResolvedValue(makeInfo('SYNCING'));

    const { result, wrapper } = withComposable(ctx => ctx);

    const polling = result.poll(6, 1);
    await nextTick();

    wrapper.unmount();

    const callsAtUnmount = fetchTableSyncStatusByFormId.mock.calls.length;
    await vi.advanceTimersByTimeAsync(5000);
    await polling;

    // 卸载后不应再有新请求（onUnmounted 已递增代次 + 清定时器）
    expect(fetchTableSyncStatusByFormId.mock.calls.length).toBe(callsAtUnmount);
  });

  it('⑦ 新一轮 poll 使上一轮结果失效（防竞态）', async () => {
    let resolveFirst: (v: unknown) => void = () => undefined;
    // 第一轮：慢响应（受控）
    fetchTableSyncStatusByFormId.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirst = resolve;
        })
    );
    // 第二轮：立即 SUCCESS
    fetchTableSyncStatusByFormId.mockResolvedValue(makeInfo('SUCCESS'));

    const { result } = withComposable(ctx => ctx);

    const firstPoll = result.poll(6, 1);
    const secondPoll = result.poll(6, 2);
    await secondPoll;

    expect(result.status.value).toBe('SUCCESS');

    // 🔴 旧请求此刻才返回，必须被代次标记丢弃，不能覆盖新状态
    resolveFirst(makeInfo('FAILED', { errorMessage: 'stale response' }));
    await firstPoll;
    await nextTick();

    expect(result.status.value).toBe('SUCCESS');
    expect(result.detail.value?.errorMessage).toBeNull();
  });
});
