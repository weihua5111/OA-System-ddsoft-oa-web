/**
 * 条件构造器分支操作单测（审计 C3）。20260923-chenweihua
 */
import { describe, expect, it } from 'vitest';
import {
  addClause,
  addElse,
  addElseIf,
  addNestedAction,
  branchLabel,
  canAddElse,
  canAddElseIf,
  conditionedCount,
  defaultConditionalBranches,
  isElseBranch,
  nestedActionTypes,
  removeBranch,
  removeClause,
  setBranchOp,
  setClauseExpression,
  setNestedActionType
} from './conditionBranches';
import { MAX_ELSE_IF } from './expression';

describe('conditionBranches', () => {
  it('default = if + else', () => {
    const b = defaultConditionalBranches();
    expect(b).toHaveLength(2);
    expect(branchLabel(0, b)).toBe('如果');
    expect(branchLabel(1, b)).toBe('否则');
    expect(isElseBranch(b[1]!)).toBe(true);
  });

  it('addElseIf inserts before else and respects MAX_ELSE_IF', () => {
    let b = defaultConditionalBranches();
    expect(canAddElseIf(b)).toBe(true);
    b = addElseIf(b);
    expect(branchLabel(1, b)).toBe('否则如果');
    expect(branchLabel(2, b)).toBe('否则');
    for (let i = 0; i < MAX_ELSE_IF - 1; i += 1) {
      b = addElseIf(b);
    }
    expect(conditionedCount(b)).toBe(1 + MAX_ELSE_IF);
    expect(canAddElseIf(b)).toBe(false);
    const frozen = addElseIf(b);
    expect(conditionedCount(frozen)).toBe(1 + MAX_ELSE_IF);
  });

  it('AND/OR + clause add/remove', () => {
    let b = defaultConditionalBranches();
    b = setBranchOp(b, 0, 'or');
    expect(b[0]!.op).toBe('or');
    b = addClause(b, 0);
    expect(b[0]!.clauses).toHaveLength(2);
    b = setClauseExpression(b, 0, 1, 'score > 60');
    expect(b[0]!.clauses[1]!.expression).toBe('score > 60');
    b = removeClause(b, 0, 0);
    expect(b[0]!.clauses).toHaveLength(1);
    expect(b[0]!.clauses[0]!.expression).toBe('score > 60');
    // 至少留一条
    b = removeClause(b, 0, 0);
    expect(b[0]!.clauses).toHaveLength(1);
  });

  it('cannot remove last if; can remove else', () => {
    let b = defaultConditionalBranches();
    const same = removeBranch(b, 0);
    expect(conditionedCount(same)).toBe(1);
    b = removeBranch(b, 1);
    expect(canAddElse(b)).toBe(true);
    b = addElse(b);
    expect(b.some(isElseBranch)).toBe(true);
  });

  it('nested actions reject conditional type', () => {
    expect(nestedActionTypes(['navigate', 'conditional', 'toast'])).toEqual(['navigate', 'toast']);
    let b = defaultConditionalBranches();
    b = addNestedAction(b, 0, 'setVariable');
    expect(b[0]!.actions[0]!.type).toBe('setVariable');
    b = setNestedActionType(b, 0, 0, 'conditional');
    expect(b[0]!.actions[0]!.type).toBe('setVariable');
    b = setNestedActionType(b, 0, 0, 'toast');
    expect(b[0]!.actions[0]!.type).toBe('toast');
  });
});
