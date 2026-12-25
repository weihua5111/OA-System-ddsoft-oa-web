import { describe, expect, it } from 'vitest';
import { adaptBackendSchema, derivePolicyDecisions } from '../adapter';
import { buildRenderPlan, projectDualTrack } from '../contract';

/** 与 8083 /ui-schema/generate 真实响应结构同源的样例，仅用于确定性契约测试 */
const BACKEND_GENERATED_SCHEMA = {
  component: 'page',
  title: 'AI 原生工作台',
  children: [
    {
      component: 'section',
      title: 'AI 工作台',
      children: [
        { component: 'stat', label: '任务类型', value: 'procurement' },
        { component: 'stat', label: '意图', value: '为采购审批生成工作台' },
        {
          component: 'button',
          label: '交给智能体执行',
          action: 'agent.task.create',
          payload: { taskType: 'procurement', goal: '为采购审批生成工作台' }
        }
      ]
    },
    {
      component: 'card',
      title: '引用来源',
      citationSource: 'knowledge',
      citationBinding: 'knowledge.search',
      references: []
    },
    {
      component: 'section',
      title: '传统页面回退',
      children: [{ component: 'button', action: 'none', fallbackRoute: '/workai/legacy', label: '打开经典页面' }]
    }
  ],
  fallbackRoute: '/workai/legacy'
};

describe('WEB-AI-01-04 后端 Schema 契约适配', () => {
  it('归一 fallbackRoute 与 content，保留后端合法 schema 的完整渲染计划', () => {
    const { schema, validation } = adaptBackendSchema(BACKEND_GENERATED_SCHEMA);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(validation.fallbackRoute).toBe('/workai/legacy');
    const plan = buildRenderPlan(schema);
    expect(plan.errors).toEqual([]);
    expect(plan.nodes.some(n => n.component === 'button' && n.action === 'agent.task.create')).toBe(true);
    expect(projectDualTrack(schema).actions).toEqual(['agent.task.create']);
  });

  it('后端外链回退路由被前端安全边界拒绝', () => {
    const { validation } = adaptBackendSchema({
      ...BACKEND_GENERATED_SCHEMA,
      fallbackRoute: 'https://evil.example'
    });
    expect(validation.valid).toBe(false);
    expect(validation.errors).toContain('root.fallback.classicRoute required or invalid');
    expect(validation.fallbackRoute).toBeNull();
  });

  it('后端 text.content 归一为渲染器 text 字段', () => {
    const { schema, validation } = adaptBackendSchema({
      ...BACKEND_GENERATED_SCHEMA,
      children: [{ component: 'text', content: '来源：后端契约' }]
    });
    expect(validation.valid).toBe(true);
    const textNode = buildRenderPlan(schema).nodes.find(n => n.component === 'text');
    expect(textNode?.text).toBe('来源：后端契约');
  });

  it('仅后端 policy-kernel 在线时为写入类动作启用二次确认门禁', () => {
    expect(derivePolicyDecisions('policy-kernel')['agent.task.create']).toEqual({
      requireConfirm: true,
      riskLevel: 3,
      allowed: true
    });
    expect(derivePolicyDecisions('policy-kernel')['knowledge.search']).toBeUndefined();
    expect(derivePolicyDecisions('action-gateway-dry-run')).toEqual({});
    expect(derivePolicyDecisions(undefined)).toEqual({});
  });

  it('策略决策经渲染计划传导到高风险按钮，确认门禁不被绕过', () => {
    const { schema } = adaptBackendSchema(BACKEND_GENERATED_SCHEMA);
    const plan = buildRenderPlan(schema, derivePolicyDecisions('policy-kernel'));
    const button = plan.nodes.find(n => n.action === 'agent.task.create');
    expect(button?.confirmRequired).toBe(true);
  });
});
