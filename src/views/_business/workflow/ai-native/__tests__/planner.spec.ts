import { describe, expect, it } from 'vitest';
import {
  DETERMINISTIC_PLANNER_ID,
  DeterministicWorkflowPlanner,
  extractWorkflowArgs,
  matchWorkflowCapability,
  validatePlan
} from '../agent/planner';
import { getCapability, listCapabilities, listCapabilitySummaries } from '../capabilities/registry';
import type { PlannerInput } from '../agent/types';

function planFor(prompt: string, context?: PlannerInput['context']) {
  const planner = new DeterministicWorkflowPlanner();
  const input: PlannerInput = { prompt, context, capabilities: listCapabilitySummaries() };
  return planner.plan(input);
}

describe('流程能力注册表（17 个已登记 Action）', () => {
  it('登记 workflow.* 10 个 + d30101/102/103 7 个，且 handoffOnly 覆盖 8 个 agent_allowed=false 动作', () => {
    const caps = listCapabilities();
    expect(caps).toHaveLength(17);
    const ids = caps.map(item => item.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'workflow.todo.list',
        'workflow.done.list',
        'workflow.initiated.list',
        'workflow.inst.detail',
        'workflow.instance.start',
        'workflow.ai.step',
        'workflow.task.approve',
        'workflow.task.reject',
        'workflow.task.transfer',
        'workflow.instance.withdraw',
        'd30101.save',
        'd30101.publish',
        'd30102.start',
        'd30102.decide',
        'd30102.transfer',
        'd30103.save',
        'd30103.act'
      ])
    );
    const handoff = caps.filter(item => item.handoffOnly).map(item => item.id);
    expect(handoff.sort()).toEqual(
      [
        'd30101.publish',
        'd30102.decide',
        'd30102.transfer',
        'd30103.act',
        'workflow.instance.withdraw',
        'workflow.task.approve',
        'workflow.task.reject',
        'workflow.task.transfer'
      ].sort()
    );
    for (const item of caps.filter(cap => cap.handoffOnly)) {
      expect(item.kind).toBe('WRITE');
      expect(item.riskLevel).toBe(3);
      expect(item.handoffReason).toBeTruthy();
    }
    for (const item of caps.filter(cap => cap.kind === 'READ')) {
      expect(item.riskLevel).toBe(0);
      expect(item.handoffOnly).toBe(false);
    }
  });
});

describe('确定性 Planner：意图匹配', () => {
  it('只读查询意图匹配正确', () => {
    expect(matchWorkflowCapability('查看我的待办')?.id).toBe('workflow.todo.list');
    expect(matchWorkflowCapability('查看我已办流程')?.id).toBe('workflow.done.list');
    expect(matchWorkflowCapability('查看我发起的流程')?.id).toBe('workflow.initiated.list');
    expect(matchWorkflowCapability('查看流程详情 instId=INST-2026-001')?.id).toBe('workflow.inst.detail');
  });

  it('写操作与 L3 handoff 意图匹配正确', () => {
    expect(matchWorkflowCapability('发起流程 标题：请假申请 procKey=leave')?.id).toBe('workflow.instance.start');
    expect(matchWorkflowCapability('审批通过 taskId=T-1')?.id).toBe('workflow.task.approve');
    expect(matchWorkflowCapability('驳回待办 taskId=T-2 意见：材料不全')?.id).toBe('workflow.task.reject');
    expect(matchWorkflowCapability('转办待办 taskId=T-3 转给 88')?.id).toBe('workflow.task.transfer');
    expect(matchWorkflowCapability('撤回流程 instId=INST-9')?.id).toBe('workflow.instance.withdraw');
    expect(matchWorkflowCapability('发布流程模型 id=12')?.id).toBe('d30101.publish');
    expect(matchWorkflowCapability('流程实例转办 id=5 转给 20')?.id).toBe('d30102.transfer');
    expect(matchWorkflowCapability('保存编排方案 bizKey=orch-1')?.id).toBe('d30103.save');
    expect(matchWorkflowCapability('执行编排方案 id=7')?.id).toBe('d30103.act');
  });

  it('未命中任何已登记能力时返回 null（不猜测、不假装完成）', () => {
    expect(matchWorkflowCapability('今天天气怎么样')).toBeNull();
    expect(matchWorkflowCapability('')).toBeNull();
  });
});

describe('确定性 Planner：实体抽取', () => {
  it('提取 limit（1~30 之外忽略）', () => {
    expect(planFor('查看我的待办 5 条')[0].args).toEqual({ limit: 5 });
    expect(planFor('我已办 5 条')[0].args).toEqual({ limit: 5 });
    expect(planFor('查看我发起的流程 最多 8')[0].args).toEqual({ limit: 8 });
    expect(planFor('查看我的待办 99 条')[0].args).toEqual({});
    expect(planFor('查看我的待办')[0].args).toEqual({});
  });

  it('提取 instId（key=value 与上下文对象引用）', () => {
    expect(planFor('查看流程详情 instId=INST-2026-001')[0].args).toEqual({ instId: 'INST-2026-001' });
    expect(planFor('查看流程详情', { objectRef: { type: 'workflowInstance', id: 'INST-CTX-9' } })[0].args).toEqual({
      instId: 'INST-CTX-9'
    });
    expect(planFor('查看流程详情')[0].args).toEqual({});
  });

  it('发起流程抽取标题与 procKey，不把后续参数吞进标题', () => {
    const step = planFor('发起流程 标题：出差申请 procKey=travel businessType=oa')[0];
    expect(step.capabilityId).toBe('workflow.instance.start');
    expect(step.args).toEqual({ title: '出差申请', procKey: 'travel', businessType: 'oa' });
  });

  it('L3 动作抽取 taskId / targetUserId / id', () => {
    expect(planFor('审批通过 taskId=T-1 意见：同意')[0].args).toEqual({ taskId: 'T-1', opinion: '同意' });
    expect(planFor('转办待办 taskId=T-3 转给 88')[0].args).toEqual({ taskId: 'T-3', targetUserId: '88' });
    expect(planFor('发布流程模型 id=12')[0].args).toEqual({ id: 12 });
  });

  it('d30101.save 只在 JSON 可解析时携带 modelJson', () => {
    const ok = planFor('保存模型 {"key":"leave","name":"请假流程"}');
    expect(ok[0].capabilityId).toBe('d30101.save');
    expect(ok[0].args.modelJson).toContain('"key":"leave"');
    const bad = planFor('保存模型 {bad json');
    expect(bad[0].args).toEqual({});
  });

  it('capability 不在允许清单时不匹配', () => {
    const cap = getCapability('workflow.todo.list')!;
    const args = extractWorkflowArgs(cap, '查看我的待办 3 条', { prompt: '查看我的待办 3 条', capabilities: [] });
    expect(args).toEqual({ limit: 3 });
    const planner = new DeterministicWorkflowPlanner();
    expect(
      planner.plan({ prompt: '查看我的待办', capabilities: [{ id: 'x', title: 'x', description: '', kind: 'READ' }] })
    ).toEqual([]);
  });
});

describe('确定性 Planner：计划校验', () => {
  const ids = ['workflow.todo.list', 'workflow.done.list'];

  it('合法计划通过并规范化', () => {
    const result = validatePlan(
      [{ stepId: 's1', capabilityId: 'workflow.todo.list', args: { limit: 5 }, reason: '查询待办' }],
      { maxSteps: 8, availableIds: ids }
    );
    expect(result.ok).toBe(true);
    expect(result.plan).toHaveLength(1);
  });

  it('拒绝未注册能力、重复 stepId、超长计划', () => {
    const unknown = validatePlan([{ stepId: 's1', capabilityId: 'not.registered', args: {}, reason: 'x' }], {
      maxSteps: 8,
      availableIds: ids
    });
    expect(unknown.ok).toBe(false);
    expect(unknown.code).toBe('PLAN_INVALID');
    expect(unknown.errors.join(' ')).toContain('未注册能力');

    const dup = validatePlan(
      [
        { stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: 'a' },
        { stepId: 's1', capabilityId: 'workflow.done.list', args: {}, reason: 'b' }
      ],
      { maxSteps: 8, availableIds: ids }
    );
    expect(dup.ok).toBe(false);
    expect(dup.errors.join(' ')).toContain('重复');

    const tooLong = validatePlan(
      [
        { stepId: 's1', capabilityId: 'workflow.todo.list', args: {}, reason: 'a' },
        { stepId: 's2', capabilityId: 'workflow.done.list', args: {}, reason: 'b' }
      ],
      { maxSteps: 1, availableIds: ids }
    );
    expect(tooLong.ok).toBe(false);
    expect(tooLong.code).toBe('PLAN_TOO_LONG');
  });

  it('planner id 固定为 workflow-deterministic-rule-v1', () => {
    expect(new DeterministicWorkflowPlanner().id).toBe(DETERMINISTIC_PLANNER_ID);
  });
});
