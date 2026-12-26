import { effectScope } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { AI_PAGE_ACTION_NAMESPACES, isAllowedAiPageActionCode } from '../actionWhitelist';
import {
  collectAiPageContext,
  getAiPageAction,
  listAiPageActions,
  registerAiPageAction,
  useAiPageBridge
} from '../pageBridge';

describe('actionWhitelist · E-SEC', () => {
  it('命名空间清单内每个命名空间 + 合法动作名均放行', () => {
    for (const namespace of AI_PAGE_ACTION_NAMESPACES) {
      expect(isAllowedAiPageActionCode(`${namespace}.refresh`)).toBe(true);
      expect(isAllowedAiPageActionCode(`${namespace}.open_detail`)).toBe(true);
      expect(isAllowedAiPageActionCode(`${namespace}.a1_b2`)).toBe(true);
    }
    // 全局保留动作 navigate 自身放行
    expect(isAllowedAiPageActionCode('navigate')).toBe(true);
  });

  it('未登记命名空间 / 非法格式的动作码一律拒绝', () => {
    const invalid = [
      '',
      'evil',
      'evil.action',
      'unknown.refresh',
      'task.create',
      'DASHBOARD.refresh',
      'dashboard.',
      'dashboard.Refresh',
      'dashboard.refresh ',
      ' dashboard.refresh',
      'dashboard..refresh',
      'dashboard.refresh.now',
      'dashboard.a-b',
      'dashboard.1abc',
      'dashboard._hidden',
      'dashboard.中文',
      'navigate2.go'
    ];
    for (const code of invalid) {
      expect(isAllowedAiPageActionCode(code), `动作码 ${JSON.stringify(code)} 应被拒绝`).toBe(false);
    }
  });

  it('registerAiPageAction 拒绝白名单外动作码并抛出明确错误', () => {
    expect(() =>
      registerAiPageAction({
        code: 'evil.exec',
        name: '非法动作',
        description: '不应注册成功',
        run: () => 'never'
      })
    ).toThrowError(/动作编码不在命名空间白名单内/);
    expect(getAiPageAction('evil.exec')).toBeUndefined();
  });

  it('registerAiPageAction 允许合法动作码，注销后从注册表移除', () => {
    const dispose = registerAiPageAction({
      code: 'personal.spec_probe',
      name: '探针动作',
      description: '仅用于单测',
      run: () => 'ok'
    });
    expect(getAiPageAction('personal.spec_probe')?.name).toBe('探针动作');
    expect(listAiPageActions().some(item => item.code === 'personal.spec_probe')).toBe(true);
    dispose();
    expect(getAiPageAction('personal.spec_probe')).toBeUndefined();
    expect(listAiPageActions().some(item => item.code === 'personal.spec_probe')).toBe(false);
  });

  it('useAiPageBridge 在作用域内注册上下文与动作，作用域销毁后自动清理', () => {
    const run = vi.fn(() => 'done');
    const scope = effectScope();
    scope.run(() => {
      useAiPageBridge({
        context: () => ({ page: 'spec-bridge' }),
        actions: [
          {
            code: 'personal.spec_bridge_action',
            name: '桥接探针',
            description: '仅用于单测',
            run
          }
        ]
      });
    });
    const action = getAiPageAction('personal.spec_bridge_action');
    expect(action).toBeDefined();
    expect(action?.run({})).toBe('done');
    expect(run).toHaveBeenCalledTimes(1);
    expect(collectAiPageContext()).toMatchObject({ page: 'spec-bridge' });

    scope.stop();
    expect(getAiPageAction('personal.spec_bridge_action')).toBeUndefined();
    expect(collectAiPageContext()).not.toMatchObject({ page: 'spec-bridge' });
  });
});
