// 20261229-chenweihua：费控 Demo Provider（本地确定性规则引擎）。
// 必须显式标注「演示数据 · 本地规则引擎」，不得伪装真实模型；Model 模式只替换本层。
import { expensePlanner } from '../planner';
import type { PlannerProvider } from '../types';

export const DEMO_ENGINE_LABEL = '演示数据 · 本地规则引擎';

export const demoPlannerProvider: PlannerProvider = {
  id: 'expense-demo-rule-v1',
  mode: 'demo',
  engineLabel: DEMO_ENGINE_LABEL,
  plan: input => expensePlanner.plan(input)
};
