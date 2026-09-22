/**
 * 条件构造器分支操作（文档 34 §7.1 / 审计 C3）。
 * 意图：面板与单测共用同一套 if / else-if / else + AND/OR 规则，避免 UI 与运行时各写一套。
 * 20260923-chenweihua
 *
 * @author chenweihua
 */

import { nextId } from '../id';
import type { EventAction, EventActionType, EventConditionBranch } from '../../types/event';
import { MAX_ELSE_IF } from './expression';

/** 新建 conditional 时的默认：一条 if + 一条 else */
export function defaultConditionalBranches(): EventConditionBranch[] {
  return [
    { op: 'and', clauses: [{ expression: 'true' }], actions: [] },
    { clauses: [], actions: [] }
  ];
}

/** 深拷贝分支（含嵌套动作浅字段），供面板 commit 前隔离引用 */
export function cloneBranches(branches: readonly EventConditionBranch[]): EventConditionBranch[] {
  return branches.map(b => ({
    op: b.op,
    clauses: b.clauses.map(c => ({ expression: c.expression })),
    actions: b.actions.map(a => ({
      ...a,
      params: a.params ? { ...a.params } : undefined,
      variable: a.variable ? { ...a.variable } : undefined,
      conditions: a.conditions ? cloneBranches(a.conditions) : undefined
    }))
  }));
}

/** 是否 else 分支（无子句） */
export function isElseBranch(branch: EventConditionBranch): boolean {
  return !branch.clauses?.length;
}

/** 有条件分支个数（不含 else） */
export function conditionedCount(branches: readonly EventConditionBranch[]): number {
  return branches.filter(b => !isElseBranch(b)).length;
}

export function canAddElseIf(branches: readonly EventConditionBranch[]): boolean {
  // else-if 上限 = MAX_ELSE_IF；总有条件条数 = 1(if) + else-if
  return conditionedCount(branches) < 1 + MAX_ELSE_IF;
}

export function canAddElse(branches: readonly EventConditionBranch[]): boolean {
  return !branches.some(isElseBranch);
}

/** 分支标题：如果 / 否则如果 / 否则 */
export function branchLabel(index: number, branches: readonly EventConditionBranch[]): string {
  const b = branches[index];
  if (!b) return '分支';
  if (isElseBranch(b)) return '否则';
  if (index === 0 || conditionedCount(branches.slice(0, index)) === 0) return '如果';
  return '否则如果';
}

/** 在 else 之前插入 else-if；无 else 则追加 */
export function addElseIf(branches: readonly EventConditionBranch[]): EventConditionBranch[] {
  if (!canAddElseIf(branches)) return cloneBranches(branches);
  const next = cloneBranches(branches);
  const row: EventConditionBranch = {
    op: 'and',
    clauses: [{ expression: 'true' }],
    actions: []
  };
  const elseIdx = next.findIndex(isElseBranch);
  if (elseIdx >= 0) next.splice(elseIdx, 0, row);
  else next.push(row);
  return next;
}

export function addElse(branches: readonly EventConditionBranch[]): EventConditionBranch[] {
  if (!canAddElse(branches)) return cloneBranches(branches);
  const next = cloneBranches(branches);
  next.push({ clauses: [], actions: [] });
  return next;
}

export function removeBranch(branches: readonly EventConditionBranch[], index: number): EventConditionBranch[] {
  const next = cloneBranches(branches);
  if (index < 0 || index >= next.length) return next;
  // 至少保留一条有条件分支
  if (!isElseBranch(next[index]!) && conditionedCount(next) <= 1) return next;
  next.splice(index, 1);
  if (!next.length) return defaultConditionalBranches();
  return next;
}

export function setBranchOp(
  branches: readonly EventConditionBranch[],
  index: number,
  op: 'and' | 'or'
): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const b = next[index];
  if (!b || isElseBranch(b)) return next;
  b.op = op;
  return next;
}

export function addClause(branches: readonly EventConditionBranch[], branchIndex: number): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const b = next[branchIndex];
  if (!b || isElseBranch(b)) return next;
  b.clauses.push({ expression: 'true' });
  return next;
}

export function removeClause(
  branches: readonly EventConditionBranch[],
  branchIndex: number,
  clauseIndex: number
): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const b = next[branchIndex];
  if (!b || isElseBranch(b)) return next;
  if (b.clauses.length <= 1) return next;
  b.clauses.splice(clauseIndex, 1);
  return next;
}

export function setClauseExpression(
  branches: readonly EventConditionBranch[],
  branchIndex: number,
  clauseIndex: number,
  expression: string
): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const clause = next[branchIndex]?.clauses[clauseIndex];
  if (!clause) return next;
  clause.expression = expression;
  return next;
}

/** 嵌套动作禁止再套 conditional，避免无限缩进 */
export function nestedActionTypes(types: readonly EventActionType[]): EventActionType[] {
  return types.filter(t => t !== 'conditional');
}

export function addNestedAction(
  branches: readonly EventConditionBranch[],
  branchIndex: number,
  type: EventActionType = 'navigate'
): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const b = next[branchIndex];
  if (!b) return next;
  const act: EventAction = { id: nextId('act'), type: type === 'conditional' ? 'navigate' : type };
  if (act.type === 'wait') act.delayMs = 300;
  if (act.type === 'showHide') act.mode = 'toggle';
  if (act.type === 'focus') act.mode = 'focus';
  b.actions.push(act);
  return next;
}

export function removeNestedAction(
  branches: readonly EventConditionBranch[],
  branchIndex: number,
  actionIndex: number
): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const b = next[branchIndex];
  if (!b) return next;
  b.actions.splice(actionIndex, 1);
  return next;
}

export function patchNestedAction(
  branches: readonly EventConditionBranch[],
  branchIndex: number,
  actionIndex: number,
  patch: Partial<EventAction>
): EventConditionBranch[] {
  const next = cloneBranches(branches);
  const act = next[branchIndex]?.actions[actionIndex];
  if (!act) return next;
  Object.assign(act, patch);
  return next;
}

export function setNestedActionType(
  branches: readonly EventConditionBranch[],
  branchIndex: number,
  actionIndex: number,
  type: EventActionType
): EventConditionBranch[] {
  if (type === 'conditional') return cloneBranches(branches);
  const next = cloneBranches(branches);
  const act = next[branchIndex]?.actions[actionIndex];
  if (!act) return next;
  act.type = type;
  delete act.targetId;
  delete act.url;
  delete act.newWindow;
  delete act.mode;
  delete act.params;
  delete act.variable;
  delete act.conditions;
  delete act.eventName;
  delete act.eventParams;
  delete act.transition;
  delete act.delayMs;
  if (type === 'wait') act.delayMs = 300;
  if (type === 'showHide') act.mode = 'toggle';
  if (type === 'focus') act.mode = 'focus';
  return next;
}
