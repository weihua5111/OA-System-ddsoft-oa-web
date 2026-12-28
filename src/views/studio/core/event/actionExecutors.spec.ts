/**
 * 低代码动作执行器单测（STUDIO-FE-08）。
 * 覆盖 6 类动作的成功 / 拒绝 / 错误 / HITL 待确认分支，以及 runActions 统一执行器接线与安全拦截。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventAction } from '../../types/event';
import { runActions } from './actions';
import {
  type ActionInvokerLike,
  type LowcodeExecutorDeps,
  createLowcodeExecutor,
  executeFetchData,
  executeLowcodeAction,
  executeOpenDrawer,
  executeRefreshComponent,
  executeSubmitForm,
  executeToast,
  executeValidateForm,
  isLowcodeActionType
} from './actionExecutors';
import { resetRuntimeDiagnosticsForTest, runtimeMetricsSnapshot } from './runtimeDiagnostics';

const baseHooks = {
  navigate: () => undefined,
  back: () => undefined,
  openUrl: () => undefined
};

describe('event/actionExecutors/fetchData', () => {
  it('缺少数据源 id → skipped；无解析器 → error', async () => {
    const r1 = await executeFetchData({ type: 'fetchData' }, {});
    expect(r1).toMatchObject({ ok: false, status: 'skipped', code: 'FETCH_SOURCE_MISSING' });
    const r2 = await executeFetchData({ type: 'fetchData', targetId: 'ds1' }, {});
    expect(r2).toMatchObject({ ok: false, status: 'error', code: 'FETCH_RESOLVER_MISSING' });
  });

  it('args 非 JSON 或非标量 → rejected，不调用解析器', async () => {
    const resolveDataSource = vi.fn();
    const bad = await executeFetchData(
      { type: 'fetchData', targetId: 'ds1', params: { args: '{bad' } },
      { resolveDataSource }
    );
    expect(bad).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_ARGS_INVALID' });
    const nested = await executeFetchData(
      { type: 'fetchData', targetId: 'ds1', params: { args: '{"a":{"b":1}}' } },
      { resolveDataSource }
    );
    expect(nested).toMatchObject({ ok: false, status: 'rejected', code: 'DATA_SOURCE_ARGS_INVALID' });
    expect(resolveDataSource).not.toHaveBeenCalled();
  });

  it('成功透传数据；待确认保留 HITL 回执；拒绝/错误如实回传', async () => {
    const resolveDataSource = vi.fn<NonNullable<LowcodeExecutorDeps['resolveDataSource']>>();
    resolveDataSource.mockResolvedValueOnce({ ok: true, status: 'success', data: { rows: [1, 2] } });
    const ok = await executeFetchData({ type: 'fetchData', targetId: 'ds1' }, { resolveDataSource });
    expect(ok).toMatchObject({ ok: true, status: 'success', data: { rows: [1, 2] } });
    expect(resolveDataSource).toHaveBeenCalledWith('ds1', undefined);

    resolveDataSource.mockResolvedValueOnce({
      ok: false,
      status: 'pending_confirmation',
      code: 'HITL_PENDING',
      error: '待人工确认',
      receipt: { dataSourceId: 'ds1', hitlId: 9, confirmCode: 'cc-1', actionCode: 'studio.page.list' }
    });
    const pending = await executeFetchData({ type: 'fetchData', targetId: 'ds1' }, { resolveDataSource });
    expect(pending).toMatchObject({ ok: false, status: 'pending_confirmation', code: 'HITL_PENDING' });
    expect(pending.receipt).toMatchObject({ dataSourceId: 'ds1', hitlId: 9, confirmCode: 'cc-1' });

    resolveDataSource.mockResolvedValueOnce({
      ok: false,
      status: 'rejected',
      code: 'DATASOURCE_FETCH_FORBIDDEN',
      error: '禁止直连'
    });
    const rejected = await executeFetchData({ type: 'fetchData', targetId: 'ds1' }, { resolveDataSource });
    expect(rejected).toMatchObject({ ok: false, status: 'rejected', code: 'DATASOURCE_FETCH_FORBIDDEN' });
  });

  it('解析器抛错 → error 且敏感信息脱敏', async () => {
    const resolveDataSource = vi.fn(async () => {
      throw new Error('boom token=secret-abc');
    });
    const r = await executeFetchData({ type: 'fetchData', targetId: 'ds1' }, { resolveDataSource });
    expect(r.status).toBe('error');
    expect(r.code).toBe('DATA_SOURCE_FETCH_ERROR');
    expect(r.message).not.toContain('secret-abc');
    expect(r.message).toContain('[REDACTED]');
  });

  it('params.sourceId 可作为目标回退', async () => {
    const resolveDataSource = vi.fn(async () => ({ ok: true as const, status: 'success' as const, data: 1 }));
    await executeFetchData({ type: 'fetchData', params: { sourceId: 'ds-2' } }, { resolveDataSource });
    expect(resolveDataSource).toHaveBeenCalledWith('ds-2', undefined);
  });
});

describe('event/actionExecutors/submitForm', () => {
  it('缺少 params.action → rejected，不调用网关', async () => {
    const invokeAction = vi.fn<ActionInvokerLike>();
    const r = await executeSubmitForm({ type: 'submitForm', params: { args: '{"a":1}' } }, { invokeAction });
    expect(r).toMatchObject({ ok: false, status: 'rejected', code: 'SUBMIT_ACTION_MISSING' });
    expect(invokeAction).not.toHaveBeenCalled();
  });

  it('成功：校验 invokeAction 入参（action/args/requestKey/caller/confirmCode）', async () => {
    const invokeAction = vi.fn<ActionInvokerLike>(async () => ({
      status: 'SUCCESS',
      action: 'studio.page.patch',
      invocationId: 11,
      result: { patched: true }
    }));
    const action: EventAction = {
      type: 'submitForm',
      params: {
        action: 'studio.page.patch',
        args: '{"pageId":"p1"}',
        requestKey: 'rk-fixed',
        confirmCode: 'cc-allow',
        note: 'hi',
        count: 2
      }
    };
    const r = await executeSubmitForm(action, { invokeAction });
    expect(invokeAction).toHaveBeenCalledTimes(1);
    expect(invokeAction).toHaveBeenCalledWith({
      action: 'studio.page.patch',
      args: { pageId: 'p1', note: 'hi', count: 2 },
      requestKey: 'rk-fixed',
      caller: 'classic',
      confirmCode: 'cc-allow'
    });
    expect(r).toMatchObject({ ok: true, status: 'success', data: { patched: true } });
    expect(r.receipt).toMatchObject({
      action: 'studio.page.patch',
      requestKey: 'rk-fixed',
      invocationId: 11
    });
  });

  it('未指定 requestKey 时使用 createRequestKey', async () => {
    const invokeAction = vi.fn<ActionInvokerLike>(async () => ({ status: 'SUCCESS' }));
    await executeSubmitForm(
      { type: 'submitForm', params: { action: 'studio.variable.save' } },
      { invokeAction, createRequestKey: () => 'ui-generated-key' }
    );
    expect(invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({ requestKey: 'ui-generated-key', caller: 'classic' })
    );
  });

  it('PENDING_CONFIRMATION：ok=false，保留 hitlId/confirmCode/confirmCard/requestKey，绝不伪造成功', async () => {
    const invokeAction = vi.fn<ActionInvokerLike>(async () => ({
      status: 'PENDING_CONFIRMATION',
      action: 'studio.page.patch',
      risk: 'high',
      hitlId: 88,
      confirmCode: 'cc-88',
      requiresHumanApproval: true,
      confirmCard: { displayName: '修改页面' },
      message: '需要人工确认'
    }));
    const r = await executeSubmitForm(
      { type: 'submitForm', params: { action: 'studio.page.patch', requestKey: 'rk-2' } },
      { invokeAction }
    );
    expect(r.ok).toBe(false);
    expect(r.status).toBe('pending_confirmation');
    expect(r.code).toBe('HITL_PENDING');
    expect(r.receipt).toMatchObject({
      action: 'studio.page.patch',
      requestKey: 'rk-2',
      hitlId: 88,
      confirmCode: 'cc-88',
      risk: 'high',
      requiresHumanApproval: true,
      confirmCard: { displayName: '修改页面' }
    });
  });

  it('FAILED：策略拒绝 → rejected；内部失败 → error', async () => {
    const rejectInvoker = vi.fn<ActionInvokerLike>(async () => ({
      status: 'FAILED',
      code: 'ACTION_FORBIDDEN',
      message: '无权执行该动作'
    }));
    const rejected = await executeSubmitForm(
      { type: 'submitForm', params: { action: 'studio.page.patch' } },
      { invokeAction: rejectInvoker }
    );
    expect(rejected).toMatchObject({ ok: false, status: 'rejected', code: 'ACTION_FORBIDDEN' });

    const failInvoker = vi.fn<ActionInvokerLike>(async () => ({
      status: 'FAILED',
      code: 'INTERNAL_ERROR',
      message: '执行出错'
    }));
    const errored = await executeSubmitForm(
      { type: 'submitForm', params: { action: 'studio.page.patch' } },
      { invokeAction: failInvoker }
    );
    expect(errored).toMatchObject({ ok: false, status: 'error', code: 'INTERNAL_ERROR' });
  });

  it('invokeAction 抛错 → error，保留 action/requestKey 回执且脱敏', async () => {
    const invokeAction = vi.fn<ActionInvokerLike>(async () => {
      throw new Error('gateway timeout token=abc');
    });
    const r = await executeSubmitForm(
      { type: 'submitForm', params: { action: 'studio.page.patch', requestKey: 'rk-3' } },
      { invokeAction }
    );
    expect(r.status).toBe('error');
    expect(r.code).toBe('ACTION_INVOKE_ERROR');
    expect(r.receipt).toMatchObject({ action: 'studio.page.patch', requestKey: 'rk-3' });
    expect(r.message).not.toContain('token=abc');
  });

  it('params.args 非 JSON → rejected；缺 invokeAction → error', async () => {
    const r1 = await executeSubmitForm(
      { type: 'submitForm', params: { action: 'studio.page.patch', args: 'oops' } },
      { invokeAction: vi.fn<ActionInvokerLike>() }
    );
    expect(r1).toMatchObject({ ok: false, status: 'rejected', code: 'SUBMIT_ARGS_INVALID' });
    const r2 = await executeSubmitForm({ type: 'submitForm', params: { action: 'studio.page.patch' } }, {});
    expect(r2).toMatchObject({ ok: false, status: 'error', code: 'ACTION_INVOKER_MISSING' });
  });
});

describe('event/actionExecutors/runtime 与本地动作', () => {
  it('validateForm：通过 / 失败列表 / 缺目标 / 抛错', () => {
    expect(
      executeValidateForm(
        { type: 'validateForm', targetId: 'form' },
        { validateForm: () => ({ ok: true, failures: [] }) }
      )
    ).toMatchObject({
      ok: true,
      status: 'success'
    });
    const failed = executeValidateForm(
      { type: 'validateForm', targetId: 'form' },
      {
        validateForm: () => ({
          ok: false,
          failures: [
            { nodeId: 'i1', message: '必填项不能为空' },
            { nodeId: 'i2', message: '邮箱格式不正确' }
          ]
        })
      }
    );
    expect(failed).toMatchObject({
      ok: false,
      status: 'rejected',
      code: 'FORM_VALIDATION_FAILED',
      message: '必填项不能为空'
    });
    expect(failed.failures).toHaveLength(2);
    expect(executeValidateForm({ type: 'validateForm' }, {})).toMatchObject({ status: 'skipped' });
    expect(
      executeValidateForm(
        { type: 'validateForm', targetId: 'form' },
        {
          validateForm: () => {
            throw new Error('校验崩溃');
          }
        }
      )
    ).toMatchObject({ status: 'error', code: 'VALIDATE_ERROR' });
  });

  it('openDrawer / refreshComponent：成功、拒绝、缺目标、异常', () => {
    expect(executeOpenDrawer({ type: 'openDrawer', targetId: 'd1' }, { openDrawer: () => true })).toMatchObject({
      ok: true,
      status: 'success'
    });
    expect(executeOpenDrawer({ type: 'openDrawer', targetId: 'd1' }, { openDrawer: () => false })).toMatchObject({
      ok: false,
      status: 'rejected',
      code: 'OPEN_DRAWER_REJECTED'
    });
    expect(executeOpenDrawer({ type: 'openDrawer' }, { openDrawer: () => true })).toMatchObject({ status: 'skipped' });
    expect(executeOpenDrawer({ type: 'openDrawer', targetId: 'd1' }, {})).toMatchObject({
      status: 'error',
      code: 'OPEN_DRAWER_HANDLER_MISSING'
    });
    expect(
      executeOpenDrawer(
        { type: 'openDrawer', targetId: 'd1' },
        {
          openDrawer: () => {
            throw new Error('x');
          }
        }
      )
    ).toMatchObject({ status: 'error', code: 'OPEN_DRAWER_ERROR' });

    expect(
      executeRefreshComponent({ type: 'refreshComponent', targetId: 'c1' }, { refreshComponent: () => true })
    ).toMatchObject({
      ok: true,
      status: 'success'
    });
    expect(
      executeRefreshComponent({ type: 'refreshComponent', targetId: 'c1' }, { refreshComponent: () => undefined })
    ).toMatchObject({
      ok: true,
      status: 'success'
    });
    expect(
      executeRefreshComponent({ type: 'refreshComponent', targetId: 'c1' }, { refreshComponent: () => false })
    ).toMatchObject({
      ok: false,
      status: 'rejected',
      code: 'REFRESH_REJECTED'
    });
    expect(executeRefreshComponent({ type: 'refreshComponent' }, {})).toMatchObject({ status: 'skipped' });
  });

  it('toast：正常提示 / 空文案 skipped / 无通道 skipped；未知动作 skipped', async () => {
    const toast = vi.fn();
    expect(executeToast({ type: 'toast', params: { message: '已保存' } }, { toast })).toMatchObject({
      ok: true,
      status: 'success'
    });
    expect(toast).toHaveBeenCalledWith('已保存');
    expect(executeToast({ type: 'toast', params: { message: '  ' } }, { toast })).toMatchObject({
      status: 'skipped',
      code: 'TOAST_MESSAGE_MISSING'
    });
    expect(executeToast({ type: 'toast', params: { message: 'x' } }, {})).toMatchObject({
      status: 'skipped',
      code: 'TOAST_HANDLER_MISSING'
    });
    const unknown = await executeLowcodeAction({ type: 'navigate', targetId: 'p' }, {});
    expect(unknown).toMatchObject({ ok: false, status: 'skipped', code: 'LOWCODE_ACTION_UNKNOWN' });
  });

  it('isLowcodeActionType 覆盖 6 项低代码动作', () => {
    for (const t of ['fetchData', 'submitForm', 'validateForm', 'toast', 'openDrawer', 'refreshComponent']) {
      expect(isLowcodeActionType(t)).toBe(true);
    }
    expect(isLowcodeActionType('navigate')).toBe(false);
  });
});

describe('event/actionExecutors 与 runActions 接线', () => {
  beforeEach(() => {
    resetRuntimeDiagnosticsForTest();
  });

  it('lowcode=true 时调用 lowcodeExecutor，并按结果状态记录指标', async () => {
    const executor = vi.fn(async (action: EventAction) => ({
      ok: false,
      type: String(action.type),
      status: 'pending_confirmation' as const,
      message: '待确认',
      code: 'HITL_PENDING'
    }));
    await runActions([{ type: 'submitForm', targetId: 'n1', params: { action: 'studio.page.patch' } }], baseHooks, {
      lowcode: true,
      lowcodeExecutor: executor
    });
    expect(executor).toHaveBeenCalledTimes(1);
    const snap = runtimeMetricsSnapshot();
    expect(snap.actionTypes.submitForm).toMatchObject({ attempts: 1, pending: 1 });
    expect(snap.totalErrors).toBe(1);
  });

  it('lowcode=false（未开门）不调用 lowcodeExecutor，标记 skipped', async () => {
    const executor = vi.fn(async () => ({
      ok: true,
      type: 'toast',
      status: 'success' as const
    }));
    await runActions([{ type: 'toast', params: { message: 'hi' } }], baseHooks, { lowcodeExecutor: executor });
    expect(executor).not.toHaveBeenCalled();
    expect(runtimeMetricsSnapshot().actionTypes.toast).toMatchObject({ attempts: 1, skipped: 1 });
  });

  it('低代码执行器抛错 → runActions 抛出并记录 error 指标', async () => {
    const executor = vi.fn(async () => {
      throw new Error('executor crash');
    });
    await expect(
      runActions([{ type: 'submitForm', targetId: 'n1' }], baseHooks, { lowcode: true, lowcodeExecutor: executor })
    ).rejects.toThrow('executor crash');
    expect(runtimeMetricsSnapshot().actionTypes.submitForm).toMatchObject({ attempts: 1, error: 1 });
  });

  it('openUrl 危险协议被拦截且不调用 hooks.openUrl', async () => {
    const openUrl = vi.fn();
    const warns: string[] = [];
    await runActions(
      [
        { type: 'openUrl', url: ['java', 'script:alert(1)'].join('') },
        { type: 'openUrl', url: ['java\n', 'script:alert(1)'].join('') },
        { type: 'openUrl', url: 'data:text/html,<script>alert(1)</script>' }
      ],
      { ...baseHooks, openUrl, warn: m => warns.push(m) }
    );
    expect(openUrl).not.toHaveBeenCalled();
    expect(warns.filter(w => w.includes('协议被拦截')).length).toBe(3);
  });

  it('无 lowcodeExecutor 时保留旧 hooks 兼容（toast）', async () => {
    const toast = vi.fn();
    await runActions([{ type: 'toast', params: { message: 'legacy' } }], { ...baseHooks, toast }, { lowcode: true });
    expect(toast).toHaveBeenCalledWith('legacy');
  });

  it('createLowcodeExecutor 工厂复用依赖', async () => {
    const toast = vi.fn();
    const exec = createLowcodeExecutor({ toast });
    const r = await exec({ type: 'toast', params: { message: 'via factory' } });
    expect(r).toMatchObject({ ok: true, status: 'success' });
    expect(toast).toHaveBeenCalledWith('via factory');
  });
});
