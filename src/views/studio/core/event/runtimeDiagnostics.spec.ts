/**
 * 运行时诊断日志 / 指标 / 脱敏单测（STUDIO-FE-08）。
 * 验证：默认关闭零日志但累计指标；开启后环形上限；敏感信息不落日志；快照隔离与复位。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOG_CAP,
  clearRuntimeLogs,
  isRuntimeDiagnosticsEnabled,
  listRuntimeLogs,
  recordRuntimeAction,
  recordRuntimeData,
  recordRuntimeError,
  recordRuntimeLog,
  redactSensitiveText,
  resetRuntimeDiagnosticsForTest,
  runtimeMetricsSnapshot,
  sanitizeForLog,
  setRuntimeDiagnosticsEnabled,
  subscribeRuntimeDiagnostics
} from './runtimeDiagnostics';

describe('event/runtimeDiagnostics', () => {
  beforeEach(() => {
    resetRuntimeDiagnosticsForTest();
  });

  it('默认关闭：日志不写入，但动作/错误指标仍累计', () => {
    expect(isRuntimeDiagnosticsEnabled()).toBe(false);
    expect(recordRuntimeLog({ kind: 'event', name: 'click' })).toBe(0);
    recordRuntimeAction({ type: 'navigate', status: 'success', durationMs: 1.5 });
    recordRuntimeAction({ type: 'submitForm', status: 'pending_confirmation', detail: '待确认' });
    recordRuntimeAction({ type: 'fetchData', status: 'error' });
    recordRuntimeAction({ type: 'toast', status: 'skipped' });
    recordRuntimeError('边界', 'boom');

    expect(listRuntimeLogs()).toHaveLength(0);
    const snap = runtimeMetricsSnapshot();
    expect(snap.logsRecorded).toBe(0);
    expect(snap.totalActions).toBe(4);
    // pending_confirmation / error / recordRuntimeError 都计入错误量
    expect(snap.totalErrors).toBe(3);
    expect(snap.actionTypes.navigate).toMatchObject({ attempts: 1, success: 1, totalMs: 1.5 });
    expect(snap.actionTypes.submitForm).toMatchObject({ attempts: 1, pending: 1, error: 0 });
    expect(snap.actionTypes.fetchData).toMatchObject({ attempts: 1, error: 1 });
    expect(snap.actionTypes.toast).toMatchObject({ attempts: 1, skipped: 1 });
  });

  it('开启后记录日志并按状态分类计数', () => {
    setRuntimeDiagnosticsEnabled(true);
    expect(isRuntimeDiagnosticsEnabled()).toBe(true);
    recordRuntimeAction({ type: 'openDrawer', status: 'rejected', durationMs: 0.4, detail: '已打开' });
    recordRuntimeAction({ type: 'openDrawer', status: 'success', durationMs: 2 });
    recordRuntimeData({ sourceId: 'ds1', status: 'success', durationMs: 3, detail: 'ok' });

    const logs = listRuntimeLogs();
    expect(logs).toHaveLength(3);
    expect(logs[0]).toMatchObject({ kind: 'action', name: 'openDrawer', status: 'rejected', detail: '已打开' });
    expect(logs[0]!.durationMs).toBe(0.4);
    expect(logs[1]!.status).toBe('success');
    expect(logs[2]).toMatchObject({ kind: 'data', name: 'ds1', status: 'success' });

    const snap = runtimeMetricsSnapshot();
    expect(snap.logsRecorded).toBe(3);
    expect(snap.actionTypes.openDrawer).toMatchObject({ attempts: 2, success: 1, rejected: 1, maxMs: 2, lastMs: 2 });
    expect(snap.actionTypes.openDrawer!.totalMs).toBeCloseTo(2.4, 5);
  });

  it('环形缓冲上限 LOG_CAP，超出丢弃最旧', () => {
    setRuntimeDiagnosticsEnabled(true);
    const total = LOG_CAP + 5;
    for (let i = 0; i < total; i += 1) {
      recordRuntimeLog({ kind: 'event', name: `e${i}` });
    }
    const logs = listRuntimeLogs();
    expect(logs).toHaveLength(LOG_CAP);
    expect(logs[0]!.seq).toBe(6);
    expect(logs[logs.length - 1]!.seq).toBe(total);
    expect(runtimeMetricsSnapshot().logsRecorded).toBe(total);
  });

  it('日志 detail / name 与错误文案统一脱敏，不保留凭据原文', () => {
    setRuntimeDiagnosticsEnabled(true);
    const seq = recordRuntimeLog({
      kind: 'action',
      name: 'token=name-secret',
      detail: 'password=123456 confirmCode=ZZZ999 Bearer abc.def.ghi',
      nodeId: 'n1'
    });
    expect(seq).toBe(1);
    recordRuntimeError('失败', 'access_token=leak&x=1', 'ctx');
    const logs = listRuntimeLogs();
    const raw = JSON.stringify(logs);
    expect(raw).not.toContain('abc.def.ghi');
    expect(raw).not.toContain('123456');
    expect(raw).not.toContain('ZZZ999');
    expect(raw).not.toContain('name-secret');
    expect(raw).not.toContain('access_token=leak');
    expect(raw).toContain('[REDACTED]');
    expect(logs[0]!.detail).toContain('Bearer [REDACTED]');
    expect(logs[1]!.detail).toContain('ctx:');
  });

  it('redactSensitiveText：Bearer / key=value / 查询串 / 截断', () => {
    expect(redactSensitiveText('Bearer eyJhbGciOiJIUzI1NiJ9')).toBe('Bearer [REDACTED]');
    expect(redactSensitiveText('token=abc123; next')).toBe('token=[REDACTED]; next');
    expect(redactSensitiveText('password: p@ss')).toBe('password: [REDACTED]');
    expect(redactSensitiveText('https://x.test/a?token=abc&x=1')).toBe('https://x.test/a?token=[REDACTED]&x=1');
    expect(redactSensitiveText('  a   b  ')).toBe('a b');
    expect(redactSensitiveText('abcdef', 3)).toBe('abc…');
    expect(redactSensitiveText('')).toBe('');
  });

  it('sanitizeForLog：敏感键整值替换、隐藏 __ 键、限深限宽', () => {
    const raw = JSON.parse(
      '{"__proto__":{"polluted":true},"token":"t","user":{"password":"p","name":"u"},"items":[1,2,3]}'
    ) as unknown;
    const sanitized = sanitizeForLog(raw) as Record<string, unknown>;
    expect(sanitized.token).toBe('[REDACTED]');
    expect(Object.keys(sanitized)).not.toContain('__proto__');
    expect(Object.hasOwn(sanitized, '__proto__')).toBe(false);
    expect((sanitized.user as Record<string, unknown>).password).toBe('[REDACTED]');
    expect((sanitized.user as Record<string, unknown>).name).toBe('u');
    expect(sanitized.items).toEqual([1, 2, 3]);
    // 深度 ≥3 折叠
    const deep = { a: { b: { c: { d: 1 } } } };
    expect(JSON.stringify(sanitizeForLog(deep))).toContain('[MaxDepth]');
  });

  it('快照隔离、清空日志、订阅通知与复位', () => {
    const listener = vi.fn();
    const off = subscribeRuntimeDiagnostics(listener);
    setRuntimeDiagnosticsEnabled(true);
    recordRuntimeLog({ kind: 'event', name: 'click' });
    expect(listener).toHaveBeenCalledTimes(2);

    const snap = runtimeMetricsSnapshot();
    snap.actionTypes.injected = {
      attempts: 9,
      success: 9,
      pending: 0,
      rejected: 0,
      error: 0,
      skipped: 0,
      totalMs: 0,
      maxMs: 0,
      lastMs: 0
    };
    expect(runtimeMetricsSnapshot().actionTypes.injected).toBeUndefined();

    clearRuntimeLogs();
    expect(listRuntimeLogs()).toHaveLength(0);
    expect(runtimeMetricsSnapshot().logsRecorded).toBe(1);
    off();
    recordRuntimeLog({ kind: 'event', name: 'after-off' });
    expect(listener).toHaveBeenCalledTimes(3);

    resetRuntimeDiagnosticsForTest();
    expect(isRuntimeDiagnosticsEnabled()).toBe(false);
    expect(runtimeMetricsSnapshot()).toEqual({
      actionTypes: {},
      totalActions: 0,
      totalErrors: 0,
      logsRecorded: 0
    });
  });
});
