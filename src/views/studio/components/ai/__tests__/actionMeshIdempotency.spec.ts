/**
 * STUDIO-FE-06：Action Mesh 幂等重放与 HITL 闭环测试（测真实 useActionExecutor / createActionRequestKey）。
 * 覆盖：apply / rollback / patch 的 requestKey 生成与稳定性（同一操作确认重放复用同一 requestKey，
 * 新操作生成新 key）；PENDING_CONFIRMATION → confirmActionHitl(APPROVE) → 同 requestKey + confirmCode 重放；
 * 拒绝零二次写入；确认超时/确认过期/失败响应/网关异常如实回显错误码且不伪造成功；双人复核。
 * 20261228-chenweihua STUDIO-FE-06
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createActionRequestKey } from '@/service/api/ai-action';
import {
  isTimeoutActionError,
  parseActionError,
  useActionExecutor
} from '@/views/_business/ai-native-shell/useActionExecutor';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn()
}));

vi.mock('@/service/request', () => ({ request: vi.fn() }));

vi.mock('@/service/api/ai-action', async importOriginal => {
  const actual = await importOriginal<typeof import('@/service/api/ai-action')>();
  return {
    ...actual,
    invokeAction: mocks.invokeAction,
    confirmActionHitl: mocks.confirmActionHitl
  };
});

const ACTION_ARGS: Record<string, Record<string, unknown>> = {
  'studio.ai.draft.apply': { draftId: '1024', versionLabel: 'AI 应用：人工确认', revision: 6 },
  'studio.ai.draft.rollback': { draftId: '1024' },
  'studio.page.patch': { pageId: 'page1', revision: 6, upserts: [{ id: 'n1' }], deletes: [] }
};
const REPLAY_ACTIONS = ['studio.ai.draft.apply', 'studio.ai.draft.rollback', 'studio.page.patch'];

function pendingResponse() {
  return {
    status: 'PENDING_CONFIRMATION',
    hitlId: 12,
    invocationId: 101,
    confirmCode: 'HITL-abc',
    action: 'studio.ai.draft.apply',
    risk: 'L2',
    state: 'WAIT_CONFIRM',
    requiresHumanApproval: false,
    dualReviewRequired: false,
    expireTime: '2026-12-28 12:00',
    confirmCard: { displayName: '应用 AI 生成草稿', businessDefinition: '人工确认后应用草稿' }
  };
}

describe('STUDIO-FE-06 requestKey 生成与稳定性', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('createActionRequestKey 按动作生成唯一幂等键（新操作生成新 key）', () => {
    const first = createActionRequestKey('studio.ai.draft.apply');
    const second = createActionRequestKey('studio.ai.draft.apply');
    expect(first.startsWith('ui-studio.ai.draft.apply-')).toBe(true);
    expect(second.startsWith('ui-studio.ai.draft.apply-')).toBe(true);
    expect(first).not.toBe(second);
    expect(createActionRequestKey('studio.ai.draft.rollback').startsWith('ui-studio.ai.draft.rollback-')).toBe(true);
  });

  it('每次 execute 生成新 requestKey，两次独立操作不复用', async () => {
    mocks.invokeAction.mockResolvedValue({ status: 'SUCCESS', invocationId: 1 });
    const executor = useActionExecutor();
    await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    const keyA = mocks.invokeAction.mock.calls[0][0].requestKey as string;
    const keyB = mocks.invokeAction.mock.calls[1][0].requestKey as string;
    expect(keyA.startsWith('ui-studio.ai.draft.apply-')).toBe(true);
    expect(keyB.startsWith('ui-studio.ai.draft.apply-')).toBe(true);
    expect(keyA).not.toBe(keyB);
  });

  it('未绑定动作（none）返回 SKIPPED 且不发起 /action/invoke', async () => {
    const executor = useActionExecutor();
    const receipt = await executor.execute('none', {});
    expect(receipt?.status).toBe('SKIPPED');
    expect(mocks.invokeAction).not.toHaveBeenCalled();
  });
});

describe('STUDIO-FE-06 PENDING_CONFIRMATION → HITL 确认 → 同 requestKey 重放', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each(REPLAY_ACTIONS)('%s：确认后复用同一 requestKey 与 confirmCode 重放，不产生二次写', async action => {
    const args = ACTION_ARGS[action];
    mocks.invokeAction.mockResolvedValueOnce(pendingResponse()).mockResolvedValueOnce({
      status: 'SUCCESS',
      action,
      invocationId: 33,
      risk: 'L2',
      idempotentReplay: true,
      confirmation: 'CONFIRMED',
      eventsPublished: ['StudioAiDraftApplied'],
      result: { status: 'APPLIED', pageId: 'page1' }
    });
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 12, action, state: 'APPROVED', risk: 'L2' });

    const executor = useActionExecutor();
    const pendingReceipt = await executor.execute(action, args);

    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    const firstCall = mocks.invokeAction.mock.calls[0][0] as {
      action: string;
      args: Record<string, unknown>;
      requestKey: string;
    };
    expect(firstCall.action).toBe(action);
    expect(firstCall.args).toEqual(args);
    expect(firstCall.requestKey.startsWith(`ui-${action}-`)).toBe(true);
    expect(pendingReceipt).toMatchObject({
      status: 'PENDING_CONFIRMATION',
      hitlId: 12,
      invocationId: 101,
      confirmCode: 'HITL-abc',
      risk: 'L2',
      requestKey: firstCall.requestKey
    });
    expect(executor.pending.value).toMatchObject({
      action,
      args,
      requestKey: firstCall.requestKey,
      hitlId: 12,
      confirmCode: 'HITL-abc',
      expireTime: '2026-12-28 12:00',
      invocationId: 101
    });

    const finalReceipt = await executor.approvePending();

    expect(mocks.confirmActionHitl).toHaveBeenCalledTimes(1);
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(12, 'APPROVE', false);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    expect(mocks.invokeAction).toHaveBeenNthCalledWith(2, {
      action,
      args,
      requestKey: firstCall.requestKey,
      confirmCode: 'HITL-abc'
    });
    expect(finalReceipt).toMatchObject({
      status: 'SUCCESS',
      invocationId: 33,
      idempotentReplay: true,
      eventsPublished: ['StudioAiDraftApplied'],
      confirmation: 'CONFIRMED',
      requestKey: firstCall.requestKey
    });
    expect(executor.pending.value).toBeNull();
  });

  it('拒绝确认单：只登记 REJECT，不携 confirmCode 重放写操作（零二次写入）', async () => {
    mocks.invokeAction.mockResolvedValueOnce(pendingResponse());
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 12, state: 'REJECTED' });

    const executor = useActionExecutor();
    const pendingReceipt = await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    const key = pendingReceipt?.requestKey;
    const rejected = await executor.rejectPending();

    expect(mocks.confirmActionHitl).toHaveBeenCalledTimes(1);
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(12, 'REJECT');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(rejected).toMatchObject({
      status: 'REJECTED',
      hitlId: 12,
      requestKey: key
    });
    expect(rejected?.message).toContain('未产生业务写入');
    expect(executor.pending.value).toBeNull();
  });

  it('双人复核：确认返回 WAIT_DUAL_REVIEW 时只登记一级确认，不进入写执行', async () => {
    mocks.invokeAction.mockResolvedValueOnce({ ...pendingResponse(), risk: 'L4', dualReviewRequired: true });
    mocks.confirmActionHitl.mockResolvedValueOnce({ hitlId: 12, state: 'WAIT_DUAL_REVIEW' });

    const executor = useActionExecutor();
    await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    const reviewed = await executor.approvePending();

    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(12, 'APPROVE', true);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(reviewed).toMatchObject({ status: 'PENDING_REVIEW', hitlId: 12 });
    expect(reviewed?.message).toContain('二级复核');
    expect(executor.pending.value).toBeNull();
  });
});

describe('STUDIO-FE-06 超时 / 失败如实回显且不伪造成功', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('确认超时（ACTION_CONFIRM_EXPIRED）：回执 TIMEOUT + 错误码 + 转人工提示，不触发重放写', async () => {
    mocks.invokeAction.mockResolvedValueOnce(pendingResponse());
    mocks.confirmActionHitl.mockRejectedValueOnce(new Error('[ACTION_CONFIRM_EXPIRED] 确认已超时并升级人工处理'));

    const executor = useActionExecutor();
    const pendingReceipt = await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    const timedOut = await executor.approvePending();

    expect(timedOut).toMatchObject({
      status: 'TIMEOUT',
      errorCode: 'ACTION_CONFIRM_EXPIRED',
      hitlId: 12,
      requestKey: pendingReceipt?.requestKey
    });
    expect(timedOut?.message).toContain('超时');
    expect(timedOut?.message).toContain('传统编辑器');
    expect(timedOut?.message).not.toContain('执行成功');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(executor.pending.value).toBeNull();
  });

  it('确认接口一般失败：回执 FAILED + 错误码，保留转人工提示且不伪造成功', async () => {
    mocks.invokeAction.mockResolvedValueOnce(pendingResponse());
    mocks.confirmActionHitl.mockRejectedValueOnce(new Error('[ACTION_HITL_NOT_FOUND] 确认单不存在'));

    const executor = useActionExecutor();
    await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    const failed = await executor.approvePending();

    expect(failed).toMatchObject({ status: 'FAILED', errorCode: 'ACTION_HITL_NOT_FOUND' });
    expect(failed?.message).toContain('确认失败');
    expect(failed?.message).toContain('传统编辑器');
    expect(failed?.message).not.toContain('执行成功');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
  });

  it('网关返回 FAILED：读 code 与 message 如实回显为 errorCode', async () => {
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'FAILED',
      code: 'ACTION_SCHEMA_INVALID',
      message: '缺少必填参数: draftId'
    });
    const executor = useActionExecutor();
    const receipt = await executor.execute('studio.ai.draft.apply', {});
    expect(receipt).toMatchObject({ status: 'FAILED', errorCode: 'ACTION_SCHEMA_INVALID' });
    expect(receipt?.message).toContain('[ACTION_SCHEMA_INVALID]');
    expect(receipt?.message).toContain('缺少必填参数: draftId');
  });

  it('invokeAction 抛异常：解析 [CODE] 前缀；超时类归为 TIMEOUT，其余为 FAILED', async () => {
    mocks.invokeAction.mockRejectedValueOnce(new Error('[ACTION_CONFIRM_EXPIRED] 确认已超时并升级人工处理'));
    const executor = useActionExecutor();
    const timedOut = await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    expect(timedOut).toMatchObject({ status: 'TIMEOUT', errorCode: 'ACTION_CONFIRM_EXPIRED' });
    expect(timedOut?.message).toContain('传统编辑器');

    mocks.invokeAction.mockRejectedValueOnce(new Error('[ACTION_FORBIDDEN] 无权调用 Action: studio.ai.draft.apply'));
    const denied = await executor.execute('studio.ai.draft.apply', ACTION_ARGS['studio.ai.draft.apply']);
    expect(denied).toMatchObject({ status: 'FAILED', errorCode: 'ACTION_FORBIDDEN' });
    expect(denied?.message).toContain('无权调用 Action');
    expect(denied?.message).not.toContain('执行成功');
  });

  it('parseActionError / isTimeoutActionError 解析错误码与前缀', () => {
    expect(parseActionError(new Error('[ACTION_CONFIRM_EXPIRED] 确认已超时并升级人工处理'))).toEqual({
      code: 'ACTION_CONFIRM_EXPIRED',
      message: '确认已超时并升级人工处理'
    });
    expect(parseActionError('普通错误')).toEqual({ message: '普通错误' });
    expect(parseActionError(null)).toEqual({ message: '未知错误' });
    expect(isTimeoutActionError('ACTION_CONFIRM_EXPIRED')).toBe(true);
    expect(isTimeoutActionError('ACTION_TIMEOUT')).toBe(true);
    expect(isTimeoutActionError('ACTION_FORBIDDEN')).toBe(false);
    expect(isTimeoutActionError(undefined)).toBe(false);
  });
});
