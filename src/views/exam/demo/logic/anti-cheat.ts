// 20261115-chenweihua：防作弊判定纯逻辑（切屏计数/复制粘贴拦截/退全屏记录）。
// 依赖：types/api/exam。被依赖：考生端答题页、demo/store。
// 约束：纯函数不改输入；违规不可变追加；上限 0 = 不限制（只记录）。
import type { AntiCheatPolicy, Violation, ViolationType } from '@/types/api/exam';
import { VIOLATION_TYPE_LABEL } from '@/types/api/exam';

export type CheatAction = 'none' | 'record' | 'warn' | 'force_submit';

export interface CheatResult {
  action: CheatAction;
  blocked: boolean;
  switchCount: number;
  violation: Violation | null;
  violations: Violation[];
}

let violationSeq = 0;

export interface ViolationOptions {
  policy: AntiCheatPolicy;
  now: number;
}

export function registerViolation(
  session: { switchCount: number; violations: Violation[] },
  type: ViolationType,
  opts: ViolationOptions
): CheatResult {
  const { policy, now } = opts;
  const base: CheatResult = {
    action: 'none',
    blocked: false,
    switchCount: session.switchCount,
    violation: null,
    violations: session.violations
  };

  if ((type === 'copy' || type === 'paste') && !policy.disableCopy) return base;
  if (type === 'fullscreen_exit' && !policy.monitorFullscreen) return base;

  violationSeq += 1;
  const detail =
    type === 'switch_screen'
      ? `切屏（第 ${session.switchCount + 1} 次${policy.switchLimit > 0 ? `，上限 ${policy.switchLimit} 次` : ''}）`
      : `${VIOLATION_TYPE_LABEL[type]}行为被拦截并记录`;
  const violation: Violation = {
    id: `v${now}_${violationSeq}`,
    type,
    time: now,
    detail
  };
  const violations = [...session.violations, violation];

  if (type === 'copy' || type === 'paste') {
    return { ...base, action: 'record', blocked: true, violation, violations };
  }
  if (type === 'fullscreen_exit') {
    return { ...base, action: 'record', violation, violations };
  }

  const switchCount = session.switchCount + 1;
  if (policy.switchLimit <= 0) return { ...base, action: 'record', switchCount, violation, violations };
  if (switchCount >= policy.switchLimit) {
    return {
      ...base,
      action: policy.forceSubmit ? 'force_submit' : 'record',
      switchCount,
      violation,
      violations
    };
  }
  return { ...base, action: 'warn', switchCount, violation, violations };
}
