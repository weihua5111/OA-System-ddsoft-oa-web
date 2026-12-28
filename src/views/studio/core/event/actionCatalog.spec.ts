/**
 * 动作目录单测（文档 34 E4）。
 * 20260923-chenweihua
 * STUDIO-FE-08：submitForm 接入 Action Mesh 后 6 项低代码动作均已实现，更新旧 stub 断言并补治理元数据校验。
 */

import { describe, expect, it } from 'vitest';
import {
  CORE_ACTION_TYPES,
  LOWCODE_ACTION_META,
  LOWCODE_ACTION_TYPES,
  actionCapabilityMeta,
  actionLabel,
  isLowcodeStub
} from './actionCatalog';

describe('event/actionCatalog', () => {
  it('核心 25 动作均有中文名', () => {
    expect(CORE_ACTION_TYPES).toHaveLength(25);
    for (const t of CORE_ACTION_TYPES) {
      expect(actionLabel(t).length).toBeGreaterThan(0);
    }
  });

  it('低代码 6 项动作全部已实现，无 stub 标记', () => {
    expect(LOWCODE_ACTION_TYPES).toHaveLength(6);
    for (const t of LOWCODE_ACTION_TYPES) {
      expect(isLowcodeStub(t)).toBe(false);
      expect(actionLabel(t)).not.toContain('未实现');
    }
  });

  it('低代码动作治理元数据：受管/网关/HITL/副作用标记正确', () => {
    // fetchData 走受管代理且可能 HITL 待确认
    expect(LOWCODE_ACTION_META.fetchData).toMatchObject({
      governance: 'managed-proxy',
      hitl: true,
      sideEffect: true,
      implemented: true
    });
    // submitForm 走 Action Mesh，写操作 HITL 默认开启
    expect(LOWCODE_ACTION_META.submitForm).toMatchObject({
      governance: 'action-mesh',
      hitl: true,
      sideEffect: true,
      implemented: true,
      requiresRuntime: true
    });
    // validateForm 只读校验
    expect(LOWCODE_ACTION_META.validateForm).toMatchObject({
      governance: 'validation',
      sideEffect: false,
      hitl: false,
      implemented: true
    });
    // toast 本地提示，不依赖运行时
    expect(LOWCODE_ACTION_META.toast).toMatchObject({
      governance: 'local',
      requiresRuntime: false,
      sideEffect: false,
      hitl: false,
      implemented: true
    });
    expect(LOWCODE_ACTION_META.openDrawer.governance).toBe('runtime');
    expect(LOWCODE_ACTION_META.refreshComponent.governance).toBe('runtime');
  });

  it('actionCapabilityMeta 对核心动作按运行时依赖推断', () => {
    expect(actionCapabilityMeta('openOverlay')).toMatchObject({
      requiresRuntime: true,
      implemented: true,
      sideEffect: false,
      hitl: false
    });
    expect(actionCapabilityMeta('navigate')).toMatchObject({
      requiresRuntime: false,
      implemented: true,
      sideEffect: false,
      hitl: false
    });
    expect(actionCapabilityMeta('submitForm')).toBe(LOWCODE_ACTION_META.submitForm);
  });
});
