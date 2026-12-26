import { describe, expect, it } from 'vitest';
import { adaptBackendSchema, derivePolicyDecisions } from '../adapter';
import { ACTION_WHITELIST, buildRenderPlan, projectDualTrack, validateShellSchema } from '../contract';
import {
  D5_TASK_CARDS,
  buildD5RawSchema,
  getD5Card,
  projectD5Capability,
  resolveD5Handoff,
  resolveD5Intent
} from '../d5Projection';

const REAL_CLASSIC_ROUTES = new Set([
  '/pm/projects',
  '/pm/reports',
  '/collab-task/workbench',
  '/okr/objective',
  '/okr/score',
  '/indicator/dict',
  '/indicator/monitor'
]);

describe('D5 能力投影与意图映射', () => {
  it('八张任务卡共绑定 24 条已注册 Action 与真实经典路由', () => {
    expect(D5_TASK_CARDS).toHaveLength(8);
    const actions = D5_TASK_CARDS.flatMap(card => card.actions.map(a => a.action));
    expect(actions).toHaveLength(24);
    expect(new Set(actions).size).toBe(24);
    for (const action of actions) {
      expect(ACTION_WHITELIST, action).toContain(action);
    }
    for (const card of D5_TASK_CARDS) {
      expect(REAL_CLASSIC_ROUTES.has(card.fallback.classicRoute), card.taskId).toBe(true);
      expect(getD5Card(card.taskId)).toBe(card);
    }
    expect(D5_TASK_CARDS.map(c => c.taskId)).toEqual([
      'D5-01-01',
      'D5-01-02',
      'D5-02-01',
      'D5-03-01',
      'D5-03-02',
      'D5-04-01',
      'D5-04-02',
      'D5-05-01'
    ]);
  });

  it('八卡意图可确定性映射到已注册 Action 与经典路由', () => {
    const cases: Array<[string, string, string]> = [
      ['查询项目', 'd50101.project.query', '/pm/projects'],
      ['帮我生成计划草稿', 'd50101.project.plan.draft', '/pm/projects'],
      ['风险应对', 'd50102.risk.mitigate', '/pm/projects'],
      ['查询 OKR', 'd50301.okr.query', '/okr/objective'],
      ['指标归因', 'd50402.indicator.anomaly', '/indicator/monitor'],
      ['经营汇总', 'd50501.report.summary', '/pm/reports'],
      ['登记任务验收', 'd50201.task.accept', '/collab-task/workbench'],
      ['定稿评分', 'd50302.okr.score.finalize', '/okr/score'],
      ['治理指标', 'd50401.indicator.govern', '/indicator/dict']
    ];
    for (const [intent, action, route] of cases) {
      const matched = resolveD5Intent(intent);
      expect(matched, intent).not.toBeNull();
      expect(matched?.action.action, intent).toBe(action);
      expect(matched?.classicRoute, intent).toBe(route);
      expect(ACTION_WHITELIST).toContain(matched?.action.action);
    }
    expect(resolveD5Intent('   ')).toBeNull();
    expect(resolveD5Intent('删除系统用户')).toBeNull();
  });

  it('八卡投影沿用 adaptBackendSchema + validateShellSchema 且双轨投影一致', () => {
    for (const card of D5_TASK_CARDS) {
      const adapted = adaptBackendSchema(buildD5RawSchema(card));
      const checked = validateShellSchema(adapted.schema);
      expect(checked.valid, card.taskId).toBe(true);
      expect(checked.errors, card.taskId).toEqual([]);
      expect(checked.fallbackRoute, card.taskId).toBe(card.fallback.classicRoute);

      const projection = projectD5Capability(card.taskId, 'policy-kernel');
      expect(projection, card.taskId).not.toBeNull();
      expect(projection?.plan.errors).toEqual([]);
      expect(projection?.dualTrack).toEqual(projectDualTrack(adapted.schema));
      expect(projection?.dualTrack.actionCount).toBe(3);
      expect(projection?.dualTrack.actions).toEqual(card.actions.map(a => a.action));
      expect(projection?.dualTrack.fields).toContain('intent');
    }
    expect(projectD5Capability('D5-99-99')).toBeNull();
  });

  it('L3 写动作仅在后端 policy-kernel 策略来源下标记二次确认', () => {
    const l3Actions = ['d50101.project.status.transit', 'd50201.task.accept', 'd50302.okr.score.finalize'];
    const decisions = derivePolicyDecisions('policy-kernel');
    for (const action of l3Actions) {
      expect(decisions[action], action).toEqual({ requireConfirm: true, riskLevel: 3, allowed: true });
    }
    expect(derivePolicyDecisions('action-gateway-dry-run')).toEqual({});

    const projection = projectD5Capability('D5-01-01', 'policy-kernel');
    const plan = buildRenderPlan(projection!.schema, decisions);
    const transit = plan.nodes.find(n => n.action === 'd50101.project.status.transit');
    expect(transit?.confirmRequired).toBe(true);
    expect(transit?.riskLevel).toBe(3);
    expect(plan.nodes.find(n => n.action === 'd50101.project.query')?.confirmRequired).toBe(false);
  });

  it('人工接手上下文保留任务卡经典路由、SchemaId 与已填字段', () => {
    const handoff = resolveD5Handoff('D5-04-02', 'AI 超时', { intent: '指标归因' });
    expect(handoff).toMatchObject({
      classicRoute: '/indicator/monitor',
      schemaId: 'd5-indicator-ask-anomaly',
      reason: 'AI 超时',
      formValues: { intent: '指标归因' }
    });
    expect(handoff?.at).toBeTruthy();
    expect(resolveD5Handoff('D5-99-99', 'AI 超时')).toBeNull();
  });
});
