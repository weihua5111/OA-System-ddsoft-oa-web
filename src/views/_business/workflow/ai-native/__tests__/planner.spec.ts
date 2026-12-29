import { describe, expect, it } from 'vitest';
import {
  DETERMINISTIC_PLANNER_ID,
  DeterministicWorkflowPlanner,
  extractWorkflowArgs,
  matchWorkflowCapability,
  validatePlan
} from '../agent/planner';
import {
  getCapability,
  listCapabilities,
  listCapabilitySummaries,
  validateCapabilityInput
} from '../capabilities/registry';
import { describeChainText, resolveChainArgs, validateChainPlan } from '../agent/chain';
import type { AgentPlanStep, PlannerInput } from '../agent/types';

function planFor(prompt: string, context?: PlannerInput['context']) {
  const planner = new DeterministicWorkflowPlanner();
  const input: PlannerInput = { prompt, context, capabilities: listCapabilitySummaries() };
  return planner.plan(input);
}

describe('流程能力注册表（25 个已登记 Action：原 17 + W5 新增 8）', () => {
  it('登记 workflow.* 18 个 + d30101/102/103 7 个，且 handoffOnly 覆盖 11 个 agent_allowed=false 动作', () => {
    const caps = listCapabilities();
    // W5 增量：新增 5 个 READ（form.prefill/precheck/task.brief/route.evaluate/post.status）
    // 与 3 个 handoffOnly（autoapprove.apply/rollback/post.dispatch），总数 17 -> 25。
    expect(caps).toHaveLength(25);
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
        'd30103.act',
        'workflow.form.prefill',
        'workflow.precheck',
        'workflow.task.brief',
        'workflow.route.evaluate',
        'workflow.post.status',
        'workflow.autoapprove.apply',
        'workflow.autoapprove.rollback',
        'workflow.post.dispatch'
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
        'workflow.task.transfer',
        // W5 新增 handoffOnly（风险等级按契约 §2：L2/L2/L1，不再套用旧 L3 断言）
        'workflow.autoapprove.apply',
        'workflow.autoapprove.rollback',
        'workflow.post.dispatch'
      ].sort()
    );
    // 既有 8 个 L3 handoff 断言保持不变
    for (const item of caps.filter(cap => cap.handoffOnly && cap.riskLevel === 3)) {
      expect(item.kind).toBe('WRITE');
      expect(item.riskLevel).toBe(3);
      expect(item.handoffReason).toBeTruthy();
    }
    // W5 新增 3 个 handoffOnly：均为 WRITE 且不直调，风险等级对齐契约
    const w5HandoffRisk: Record<string, number> = {
      'workflow.autoapprove.apply': 2,
      'workflow.autoapprove.rollback': 2,
      'workflow.post.dispatch': 1
    };
    for (const [id, risk] of Object.entries(w5HandoffRisk)) {
      const item = getCapability(id)!;
      expect(item).toBeTruthy();
      expect(item.kind).toBe('WRITE');
      expect(item.riskLevel).toBe(risk);
      expect(item.handoffOnly).toBe(true);
      expect(item.handoffReason).toBeTruthy();
      expect(item.fallbackRoute).toBeTruthy();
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

describe('W5 超级智能化：5 个 READ 能力注册与匹配', () => {
  const readIds = [
    'workflow.form.prefill',
    'workflow.precheck',
    'workflow.task.brief',
    'workflow.route.evaluate',
    'workflow.post.status'
  ];

  it('5 个 READ 均以 action 码注册、走 /action/invoke 语义且带经典页 fallbackRoute', () => {
    for (const id of readIds) {
      const cap = getCapability(id);
      expect(cap, id).toBeTruthy();
      expect(cap!.id).toBe(id);
      expect(cap!.kind).toBe('READ');
      expect(cap!.riskLevel).toBe(0);
      expect(cap!.handoffOnly).toBe(false);
      expect(cap!.fallbackRoute).toMatch(/^\/workflow\//);
      expect(cap!.keywords.length).toBeGreaterThan(0);
    }
    expect(getCapability('workflow.form.prefill')!.inputs.find(i => i.name === 'text')?.required).toBe(true);
    expect(getCapability('workflow.task.brief')!.inputs.find(i => i.name === 'taskId')?.required).toBe(true);
  });

  it.each([
    ['智能发起预填：帮我填一张出差申请单', 'workflow.form.prefill'],
    ['帮我填单，发起请假申请', 'workflow.form.prefill'],
    ['流程预审 formKey=leave amount=12000', 'workflow.precheck'],
    ['帮我检查这单有没有风险', 'workflow.precheck'],
    ['审批摘要 taskId=TASK-123', 'workflow.task.brief'],
    ['这单要不要批，给个审批建议', 'workflow.task.brief'],
    ['路由预演 formKey=expense amount=8万', 'workflow.route.evaluate'],
    ['会走哪些审批人，风险等级多少', 'workflow.route.evaluate'],
    ['审批后执行台账 instanceId=INST-9', 'workflow.post.status'],
    ['查看审批后执行情况', 'workflow.post.status']
  ])('关键词匹配：%s -> %s', (prompt, expected) => {
    expect(matchWorkflowCapability(prompt)?.id).toBe(expected);
  });

  it('3 个 handoffOnly 动作可被匹配但不允许直调（agent_allowed=false 语义）', () => {
    expect(matchWorkflowCapability('低风险直通申请 taskId=T-1')?.id).toBe('workflow.autoapprove.apply');
    expect(matchWorkflowCapability('直通回滚登记 recordId=R-1')?.id).toBe('workflow.autoapprove.rollback');
    expect(matchWorkflowCapability('审批后执行派发')?.id).toBe('workflow.post.dispatch');
    for (const id of ['workflow.autoapprove.apply', 'workflow.autoapprove.rollback', 'workflow.post.dispatch']) {
      expect(getCapability(id)!.handoffOnly).toBe(true);
    }
  });
});

describe('W5 超级智能化：确定性参数抽取（无匹配不编造）', () => {
  it('form.prefill：text 取原始输入全文，formKey/limit 可选抽取', () => {
    const prompt = '智能发起预填：帮我填一张出差申请单 formKey=travel limit=5';
    const step = planFor(prompt)[0];
    expect(step.capabilityId).toBe('workflow.form.prefill');
    expect(step.args.text).toBe(prompt);
    expect(step.args.formKey).toBe('travel');
    expect(step.args.limit).toBe(5);
  });

  it('precheck：formKey/amount（含 8万 折算）/title 抽取', () => {
    const step = planFor('流程预审 formKey=leave amount=12000 title=请假申请')[0];
    expect(step.capabilityId).toBe('workflow.precheck');
    expect(step.args).toMatchObject({ formKey: 'leave', amount: 12000, title: '请假申请' });

    const wan = planFor('流程预审 预算 8 万 formKey=expense')[0];
    expect(wan.args.amount).toBe(80000);
  });

  it('task.brief：taskId 支持 taskId= / 任务 T-1 / TASK-123 三种写法', () => {
    expect(planFor('审批摘要 taskId=TASK-123')[0].args.taskId).toBe('TASK-123');
    expect(planFor('审批摘要 任务 T-1')[0].args.taskId).toBe('T-1');
    expect(planFor('审批摘要 TASK-456')[0].args.taskId).toBe('TASK-456');
  });

  it('route.evaluate：formKey/amount/riskScore 与可选路由参数抽取、范围校验', () => {
    const step = planFor(
      '路由预演 formKey=expense amount=8万 riskScore=55 historyRejectRate=20% crossOrg=true urgent=true'
    )[0];
    expect(step.args).toMatchObject({
      formKey: 'expense',
      amount: 80000,
      riskScore: 55,
      historyRejectRate: 0.2,
      crossOrg: true,
      urgent: true
    });
    const bad = planFor('路由预演 riskScore=150')[0];
    expect(bad.args.riskScore).toBeUndefined();
  });

  it('post.status：instanceId/limit 抽取', () => {
    const step = planFor('审批后执行台账 instanceId=INST-9 limit=20')[0];
    expect(step.args).toMatchObject({ instanceId: 'INST-9', limit: 20 });
    expect(planFor('审批后执行台账 实例 INST-7')[0].args.instanceId).toBe('INST-7');
  });

  it('可选参数缺失时不编造（仅返回空 args 或仅含已识别字段）', () => {
    expect(planFor('流程预审')[0].args).toEqual({});
    expect(planFor('审批摘要')[0].args).toEqual({});
    expect(planFor('路由预演')[0].args).toEqual({});
    expect(planFor('审批后执行台账')[0].args).toEqual({});
  });
});

describe('审计整改修复：否定词 / 数值边界 / 新 handoff 抽取 / 长度校验', () => {
  it('否定词窗口不得误置 crossOrg/urgent，显式 false 优先于中文匹配', () => {
    const negated = planFor('路由预演 非跨组织、不紧急')[0];
    expect(negated.args.crossOrg).not.toBe(true);
    expect(negated.args.urgent).not.toBe(true);

    const buyao = planFor('路由预演 不要跨组织，紧急程度一般')[0];
    expect(buyao.args.crossOrg).toBe(false);
    expect(buyao.args.urgent).toBe(false);

    const explicitFalse = planFor('路由预演 crossOrg=false urgent=false 跨组织 紧急')[0];
    expect(explicitFalse.args.crossOrg).toBe(false);
    expect(explicitFalse.args.urgent).toBe(false);

    const explicitTrue = planFor('路由预演 crossOrg=true urgent=true')[0];
    expect(explicitTrue.args).toMatchObject({ crossOrg: true, urgent: true });

    // “非常紧急”是肯定强调，不得被“非”字窗口误判为否定
    expect(planFor('路由预演 非常紧急')[0].args.urgent).toBe(true);
    // 普通肯定表述仍可抽取
    expect(planFor('路由预演 跨组织 紧急')[0].args).toMatchObject({ crossOrg: true, urgent: true });
  });

  it('金额：裸 8万/¥8万 折算 80000，英文单位后缀不放大，负数与超上限不产出', () => {
    expect(planFor('流程预审 金额 8万')[0].args.amount).toBe(80000);
    expect(planFor('流程预审 8万元')[0].args.amount).toBe(80000);
    expect(planFor('流程预审 ¥8万')[0].args.amount).toBe(80000);
    expect(planFor('流程预审 金额 80000 words')[0].args.amount).toBe(80000);
    expect(planFor('流程预审 金额 80000 kuai')[0].args.amount).toBe(80000);
    expect(planFor('流程预审 金额 -8000元')[0].args.amount).toBeUndefined();
    expect(planFor('流程预审 金额 9999999999999999')[0].args.amount).toBeUndefined();

    // 既有正确结论不退步
    expect(planFor('流程预审 金额 80000')[0].args.amount).toBe(80000);
    expect(planFor('流程预审 ¥1,200')[0].args.amount).toBe(1200);
    expect(planFor('流程预审 8w')[0].args.amount).toBe(80000);
  });

  it('风险分小数整值保留不截断；历史驳回率百分号与无百分号边界', () => {
    expect(planFor('路由预演 riskScore=85.5')[0].args.riskScore).toBe(85.5);
    expect(planFor('路由预演 风险分 85.5')[0].args.riskScore).toBe(85.5);
    expect(planFor('路由预演 riskScore=1234')[0].args.riskScore).toBeUndefined();

    expect(planFor('路由预演 historyRejectRate=0.2%')[0].args.historyRejectRate).toBe(0.002);
    expect(planFor('路由预演 历史驳回率 20%')[0].args.historyRejectRate).toBe(0.2);
    expect(planFor('路由预演 历史驳回率 1.5')[0].args.historyRejectRate).toBeUndefined();
    expect(planFor('路由预演 historyRejectRate=0.2')[0].args.historyRejectRate).toBe(0.2);
  });

  it('3 个新 handoffOnly 动作抽取参数且保持 handoffOnly（只导航不直调）', () => {
    const apply = planFor('低风险直通申请 taskId=T-1 预演 原因：额度复核')[0];
    expect(apply.capabilityId).toBe('workflow.autoapprove.apply');
    expect(apply.args).toMatchObject({ taskId: 'T-1', dryRun: true, reason: '额度复核' });
    expect(getCapability('workflow.autoapprove.apply')!.handoffOnly).toBe(true);

    const rollback = planFor('直通回滚登记 recordId=R-1 原因：重复直通')[0];
    expect(rollback.capabilityId).toBe('workflow.autoapprove.rollback');
    expect(rollback.args).toMatchObject({ recordId: 'R-1', reason: '重复直通' });
    expect(getCapability('workflow.autoapprove.rollback')!.handoffOnly).toBe(true);

    const dispatch = planFor('审批后执行派发 instanceId=INST-1 limit=10')[0];
    expect(dispatch.capabilityId).toBe('workflow.post.dispatch');
    expect(dispatch.args).toMatchObject({ instanceId: 'INST-1', limit: 10 });
    expect(getCapability('workflow.post.dispatch')!.handoffOnly).toBe(true);

    // 中文标签写法
    expect(planFor('直通回滚登记 记录号 R-9')[0].args.recordId).toBe('R-9');
    const chineseDispatch = planFor('审批后执行派发 实例号 INST-9 前 5 条')[0];
    expect(chineseDispatch.args).toMatchObject({ instanceId: 'INST-9', limit: 5 });

    // dryRun 显式 false 不被“预演”之外的关键词误置
    const noDryRun = planFor('低风险直通申请 taskId=T-2 dryRun=false')[0];
    expect(noDryRun.args).toMatchObject({ taskId: 'T-2', dryRun: false });
  });

  it('validateCapabilityInput 对 8 个新能力执行字符串长度校验，旧能力声明不变', () => {
    const prefill = getCapability('workflow.form.prefill')!;
    expect(validateCapabilityInput(prefill, { text: 'x'.repeat(4000) }).ok).toBe(true);
    expect(validateCapabilityInput(prefill, { text: 'x'.repeat(4001) }).ok).toBe(false);
    const emptyText = validateCapabilityInput(prefill, { text: '' });
    expect(emptyText.ok).toBe(false);
    expect(emptyText.errors.join(' ')).toContain('请填写');
    expect(validateCapabilityInput(prefill, { text: 'x', formKey: 'k'.repeat(65) }).ok).toBe(false);

    const precheck = getCapability('workflow.precheck')!;
    expect(validateCapabilityInput(precheck, { title: 't'.repeat(200) }).ok).toBe(true);
    expect(validateCapabilityInput(precheck, { title: 't'.repeat(201) }).ok).toBe(false);
    expect(validateCapabilityInput(precheck, { formKey: 'f'.repeat(65) }).ok).toBe(false);

    const brief = getCapability('workflow.task.brief')!;
    expect(validateCapabilityInput(brief, { taskId: 't'.repeat(64) }).ok).toBe(true);
    expect(validateCapabilityInput(brief, { taskId: 't'.repeat(65) }).ok).toBe(false);

    const status = getCapability('workflow.post.status')!;
    expect(validateCapabilityInput(status, { instanceId: 'i'.repeat(64) }).ok).toBe(true);
    expect(validateCapabilityInput(status, { instanceId: 'i'.repeat(65) }).ok).toBe(false);

    const apply = getCapability('workflow.autoapprove.apply')!;
    expect(validateCapabilityInput(apply, { taskId: 'T-1', reason: 'r'.repeat(200) }).ok).toBe(true);
    expect(validateCapabilityInput(apply, { taskId: 'T-1', reason: 'r'.repeat(201) }).ok).toBe(false);
    expect(validateCapabilityInput(apply, { taskId: 't'.repeat(65) }).ok).toBe(false);

    const rollback = getCapability('workflow.autoapprove.rollback')!;
    expect(validateCapabilityInput(rollback, { recordId: 'R-1', reason: 'r'.repeat(200) }).ok).toBe(true);
    expect(validateCapabilityInput(rollback, { recordId: 'R-1', reason: 'r'.repeat(201) }).ok).toBe(false);
    expect(validateCapabilityInput(rollback, { recordId: '', reason: 'x' }).ok).toBe(false);

    const dispatch = getCapability('workflow.post.dispatch')!;
    expect(validateCapabilityInput(dispatch, { instanceId: 'i'.repeat(65) }).ok).toBe(false);
    expect(validateCapabilityInput(dispatch, { taskId: 't'.repeat(65) }).ok).toBe(false);
    expect(
      validateCapabilityInput(dispatch, { instanceId: 'i'.repeat(64), taskId: 't'.repeat(64), limit: 50 }).ok
    ).toBe(true);

    // 旧能力未声明长度约束，既有长 title 用例不被新校验拦截
    const start = getCapability('workflow.instance.start')!;
    expect(validateCapabilityInput(start, { title: '题'.repeat(500), procKey: 'leave' }).ok).toBe(true);
  });
});

describe('PLAN §1.1 链式计划 dependsOn 与占位符校验/解析', () => {
  const availableIds = listCapabilities().map(item => item.id);
  const baseStep = (partial: Partial<AgentPlanStep> & { stepId: string; capabilityId: string }): AgentPlanStep => ({
    args: {},
    reason: '测试步骤',
    ...partial
  });

  it('合法 dependsOn 被规范化（去重/保序/补空数组），占位符引用前序步骤通过', () => {
    const plan = [
      baseStep({ stepId: 's1', capabilityId: 'workflow.todo.list', args: { limit: 10 } }),
      baseStep({
        stepId: 's2',
        capabilityId: 'workflow.inst.detail',
        dependsOn: ['s1', 's1'],
        args: { instId: '{{steps.s1.data.instanceId}}' }
      })
    ];
    const result = validatePlan(plan, { maxSteps: 10, availableIds });
    expect(result.ok).toBe(true);
    if (!result.ok || !result.plan) throw new Error('应当校验通过');
    expect(result.plan[1].dependsOn).toEqual(['s1']);
    expect(result.plan[0].dependsOn).toEqual([]);
    expect(validateChainPlan(plan).ok).toBe(true);
  });

  it('自引用/不存在/前向依赖与前向占位符均在执行前拒绝（PLAN_INVALID）', () => {
    const selfDep = [baseStep({ stepId: 's1', capabilityId: 'workflow.todo.list', dependsOn: ['s1'] })];
    expect(validatePlan(selfDep, { maxSteps: 10, availableIds }).ok).toBe(false);

    const missingDep = [baseStep({ stepId: 's1', capabilityId: 'workflow.todo.list', dependsOn: ['s-x'] })];
    expect(validatePlan(missingDep, { maxSteps: 10, availableIds }).errors.join('；')).toContain('不存在');

    const forwardDep = [
      baseStep({ stepId: 's1', capabilityId: 'workflow.todo.list', dependsOn: ['s2'] }),
      baseStep({ stepId: 's2', capabilityId: 'workflow.inst.detail' })
    ];
    expect(validatePlan(forwardDep, { maxSteps: 10, availableIds }).errors.join('；')).toContain('前向依赖');

    const forwardPlaceholder = [
      baseStep({ stepId: 's1', capabilityId: 'workflow.todo.list', args: { instId: '{{steps.s2.x}}' } }),
      baseStep({ stepId: 's2', capabilityId: 'workflow.inst.detail' })
    ];
    const result = validatePlan(forwardPlaceholder, { maxSteps: 10, availableIds });
    expect(result.ok).toBe(false);
    expect(result.errors.join('；')).toContain('排在后面');
  });

  it('resolveChainArgs：整串占位符保留原类型，嵌入字符串做标量插值', () => {
    const results = {
      s1: { data: { instanceId: 'INST-1', count: 3, flag: true, tags: ['a', 'b'] }, name: '请假' }
    };
    const resolved = resolveChainArgs(
      {
        instId: '{{steps.s1.data.instanceId}}',
        count: '{{steps.s1.data.count}}',
        label: '实例={{steps.s1.data.instanceId}}/名称={{steps.s1.name}}',
        tags: '{{steps.s1.data.tags}}'
      },
      results
    );
    expect(resolved.ok).toBe(true);
    expect(resolved.args.instId).toBe('INST-1');
    expect(resolved.args.count).toBe(3);
    expect(resolved.args.label).toBe('实例=INST-1/名称=请假');
    // 整串对象/数组占位符保留类型（不做字符串化）。
    expect(resolved.args.tags).toEqual(['a', 'b']);
    expect(resolved.resolved.length).toBeGreaterThan(0);
  });

  it('resolveChainArgs：缺失路径/缺失步骤/对象嵌入字符串均判未解析，不猜值', () => {
    const missingPath = resolveChainArgs({ instId: '{{steps.s1.data.nope}}' }, { s1: { data: {} } });
    expect(missingPath.ok).toBe(false);
    expect(missingPath.unresolved[0].stepId).toBe('s1');
    expect(missingPath.unresolved[0].placeholder).toContain('steps.s1.data.nope');

    const missingStep = resolveChainArgs({ x: '{{steps.s9.x}}' }, {});
    expect(missingStep.ok).toBe(false);
    expect(missingStep.unresolved[0].reason).toContain('尚无结果');

    const embeddedObject = resolveChainArgs({ x: '前缀{{steps.s1.data.obj}}' }, { s1: { data: { obj: { a: 1 } } } });
    expect(embeddedObject.ok).toBe(false);
    expect(embeddedObject.unresolved[0].reason).toContain('对象/数组');
  });

  it('describeChainText 输出可读文案且不保留裸占位符', () => {
    const text = describeChainText('查 {{steps.s1.data.instanceId}} 与 {{steps.s2}}');
    expect(text).toContain('步骤 s1 的结果（data.instanceId）');
    expect(text).toContain('步骤 s2 的结果');
    expect(text).not.toContain('{{');
    expect(describeChainText('{{broken')).toContain('未解析的步骤引用');
  });
});
