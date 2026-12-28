import { describe, expect, it } from 'vitest';
import {
  ACTION_WHITELIST,
  COMPONENT_WHITELIST,
  buildRenderPlan,
  projectDualTrack,
  resolveHandoff,
  validateShellSchema
} from '../contract';

const VALID_SCHEMA = {
  uiSchemaId: 'ai-native-workbench',
  fallback: { classicRoute: '/workbench' },
  component: 'page',
  children: [
    {
      component: 'section',
      title: '待办概览',
      children: [
        { component: 'stat', label: '任务数', value: 12 },
        { component: 'text', text: '语义口径来自后端契约' }
      ]
    },
    {
      component: 'form',
      title: '发起任务',
      children: [
        { component: 'input', name: 'goal', label: '目标' },
        { component: 'button', label: '交给智能体执行', action: 'agent.task.create', payload: { riskLevel: 3 } }
      ]
    },
    { component: 'table', columns: ['name', 'status'], rows: [{ name: '合同审查', status: '待确认' }] }
  ]
};

describe('WEB-AI-01-01 UI Schema 白名单契约', () => {
  it('组件与动作白名单与后端 UiSchemaActionService 逐项一致', () => {
    expect(COMPONENT_WHITELIST).toEqual([
      'page',
      'section',
      'card',
      'stat',
      'table',
      'form',
      'input',
      'select',
      'button',
      'text',
      'tabs',
      'chart'
    ]);
    expect(ACTION_WHITELIST.slice(0, 9)).toEqual([
      'agent.task.create',
      'knowledge.search',
      'knowledge.ask',
      'model.invoke',
      'digitalEmployee.list',
      'memory.search',
      'workflow.run',
      'task.query',
      'none'
    ]);
    // 20261226-chenweihua：59 条既有动作 + 六业务模块新增 18 条已注册 Action
    // 20261227-chenweihua：追加 Studio AI 助手契约绑定的 22 条已注册 Action
    // 20261228-chenweihua：追加 IM AI 工作台（D2-IM-AI-WORKSPACE）21 条已注册 Action
    // 20261228-chenweihua：追加流程模块 10 条 workflow.* + D3 流程域 A 片 7 条 d3010* 已注册 Action
    // 20261228-FE-ADMIN-MODULES：追加 9 个管理模块 63 条已登记 Action（app.* / org.* / platform.* / menu.* / carousel.* / settings.*）
    // 20261228 补租户 4 个已登记写动作：platform.tenant.switch / platform.package.status / platform.package.sync / platform.quota.update（+4 → 204）
    // 20261228-ROOT-MERGE 补组织只读入口：org.user.search / org.dept.list（+2 → 206）
    expect(ACTION_WHITELIST).toHaveLength(206);
    expect(ACTION_WHITELIST.slice(59, 77)).toEqual([
      'file.list',
      'file.detail',
      'file.folder.create',
      'file.rename',
      'file.move',
      'file.delete',
      'calendar.event.list',
      'calendar.event.create',
      'helpdocs.config.get',
      'helpdocs.doc.list',
      'helpdocs.config.save',
      'infoportal.article.list',
      'infoportal.article.detail',
      'infoportal.article.publish',
      'dataquery.config.list',
      'dataquery.config.detail',
      'dataquery.query.run',
      'dataquery.config.status'
    ]);
    expect(ACTION_WHITELIST.slice(77, 99)).toEqual([
      'studio.ai.draft.list',
      'studio.ai.draft.detail',
      'studio.ai.draft.apply',
      'studio.ai.draft.rollback',
      'studio.page.patch',
      'studio.page.create',
      'studio.page.update',
      'studio.version.create',
      'studio.version.restore',
      'studio.release.create',
      'studio.release.rollback',
      'studio.comment.add',
      'studio.comment.update',
      'studio.comment.delete',
      'studio.event.save',
      'studio.view.save',
      'studio.variable.save',
      'studio.preference.user.save',
      'studio.preference.project.save',
      'studio.project.list',
      'studio.page.list',
      'studio.release.list'
    ]);
    expect(ACTION_WHITELIST.slice(99, 120)).toEqual([
      'im.unread.aggregate',
      'im.todo.list',
      'im.digest.generate',
      'im.digest.sub.get',
      'im.digest.history',
      'im.takeover.rule.list',
      'im.ai.audit.list',
      'im.faq.list',
      'im.reply.recommend',
      'im.faq.draft',
      'im.faq.hit',
      'im.digest.check',
      'im.todo.persist',
      'im.todo.complete',
      'im.todo.remove',
      'im.todo.schedule',
      'im.digest.sub.save',
      'im.takeover.rule.save',
      'im.takeover.rule.delete',
      'im.faq.save',
      'im.faq.delete'
    ]);
    expect(ACTION_WHITELIST.slice(120, 137)).toEqual([
      'workflow.todo.list',
      'workflow.done.list',
      'workflow.initiated.list',
      'workflow.inst.detail',
      'workflow.instance.start',
      'workflow.instance.withdraw',
      'workflow.task.approve',
      'workflow.task.reject',
      'workflow.task.transfer',
      'workflow.ai.step',
      'd30101.save',
      'd30101.publish',
      'd30102.start',
      'd30102.decide',
      'd30102.transfer',
      'd30103.save',
      'd30103.act'
    ]);
    expect(ACTION_WHITELIST.slice(137)).toEqual([
      'app.list',
      'app.detail',
      'app.create',
      'app.update',
      'app.delete',
      'app.status',
      'app.classify.list',
      'app.classify.save',
      'app.classify.delete',
      'org.user.query',
      'org.user.detail',
      'org.user.role.query',
      'org.user.create',
      'org.user.update',
      'org.user.status',
      'org.user.role.grant',
      'org.user.reset-password',
      'org.user.delete',
      'org.dept.query',
      'org.tree.query',
      'org.dept.create',
      'org.dept.update',
      'org.dept.delete',
      'org.position.query',
      'org.post.list',
      'org.position.create',
      'org.position.update',
      'org.position.delete',
      'platform.tenant.query',
      'platform.quota.get',
      'platform.tenant.create',
      'platform.tenant.update',
      'platform.tenant.status',
      'platform.package.save',
      'platform.tenant.switch',
      'platform.package.status',
      'platform.package.sync',
      'platform.quota.update',
      'org.role.query',
      'org.role.create',
      'org.role.update',
      'org.role.status',
      'org.role.data-scope',
      'org.role.auth-user.grant',
      'org.role.auth-user.revoke',
      'org.role.delete',
      'menu.type.list',
      'menu.node.list',
      'menu.type.save',
      'menu.type.delete',
      'menu.type.set-default',
      'menu.type.copy',
      'menu.node.save',
      'menu.node.delete',
      'menu.node.sort',
      'carousel.list',
      'carousel.detail',
      'carousel.create',
      'carousel.update',
      'carousel.delete',
      'carousel.image.add',
      'carousel.image.update',
      'carousel.image.delete',
      'carousel.image.sort',
      'settings.config.list',
      'settings.config.get',
      'settings.config.save',
      'org.user.search',
      'org.dept.list'
    ]);
    expect(new Set(ACTION_WHITELIST).size).toBe(ACTION_WHITELIST.length);
  });

  it('D5 白名单只含宪章 24 条与 spec/actions/project.*、okr.* 26 条已注册动作', () => {
    const d5Charter = ACTION_WHITELIST.filter(a => /^d50[1-5]\d{2}\./.test(a));
    const legacyManifest = ACTION_WHITELIST.filter(a => /^(project|okr)\./.test(a));
    expect(d5Charter).toHaveLength(24);
    expect(legacyManifest).toHaveLength(26);
    expect(d5Charter).toEqual([
      'd50101.project.query',
      'd50101.project.plan.draft',
      'd50101.project.status.transit',
      'd50102.risk.query',
      'd50102.budget.analyze',
      'd50102.risk.mitigate',
      'd50201.task.query',
      'd50201.task.ai.breakdown',
      'd50201.task.accept',
      'd50301.okr.query',
      'd50301.okr.draft',
      'd50301.okr.align',
      'd50302.okr.review.query',
      'd50302.okr.score.suggest',
      'd50302.okr.score.finalize',
      'd50401.indicator.query',
      'd50401.indicator.lineage',
      'd50401.indicator.govern',
      'd50402.indicator.ask',
      'd50402.indicator.anomaly',
      'd50402.indicator.ops.retry',
      'd50501.report.query',
      'd50501.report.summary',
      'd50501.report.subscribe'
    ]);
    for (const action of ['project.list', 'project.create', 'okr.objective.list', 'okr.review.list']) {
      expect(legacyManifest).toContain(action);
    }
    for (const unregistered of ['d50101.project.delete', 'project.delete', 'd50501.report.publish']) {
      expect(ACTION_WHITELIST).not.toContain(unregistered);
    }
  });

  it('合法 Schema 通过校验并给出安全回退路由', () => {
    const result = validateShellSchema(VALID_SCHEMA);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.fallbackRoute).toBe('/workbench');
  });

  it('拒绝白名单外组件、未绑定动作与 page 缺 children', () => {
    const bad = {
      fallback: { classicRoute: '/workbench' },
      component: 'page',
      children: [{ component: 'iframe' }, { component: 'button', action: 'system.user.delete' }]
    };
    const result = validateShellSchema(bad);
    expect(result.valid).toBe(false);
    // 路径与后端 validateNode 一致：数组元素直接以父路径加下标命名
    expect(result.errors).toContain('root[0].component not in whitelist: iframe');
    expect(result.errors).toContain('root[1].action not bound: system.user.delete');
    expect(validateShellSchema({ component: 'page', fallback: { classicRoute: '/workbench' } }).errors).toContain(
      'root.children required'
    );
  });

  it('拒绝任意 HTML、事件属性、脚本协议与外链', () => {
    const payloads: unknown[] = [
      { component: 'text', text: '<script>alert(1)</script>' },
      // eslint-disable-next-line no-script-url -- 恶意载荷样本，用于验证白名单拒绝脚本协议而非执行
      { component: 'text', text: 'javascript:alert(1)' },
      { component: 'text', text: 'x onerror=alert(1)' },
      { component: 'text', text: 'x onload=alert(1)' },
      { component: 'text', text: 'data:text/html,<script>1</script>' },
      { component: 'text', text: 'vbscript:msgbox(1)' },
      { component: 'text', text: '<iframe src="x"></iframe>' },
      { component: 'text', text: 'https://evil.example/payload' },
      { component: 'text', html: '<b>raw</b>' },
      { component: 'text', innerHTML: '<img src=x onerror=1>' },
      { component: 'text', dangerouslySetInnerHTML: { __html: 'x' } },
      { component: 'text', srcDoc: '<script>1</script>' },
      { component: 'text', iframe: 'https://evil.example' }
    ];
    for (const child of payloads) {
      const schema = { ...VALID_SCHEMA, children: [child] };
      const result = validateShellSchema(schema);
      expect(result.valid, JSON.stringify(child)).toBe(false);
      expect(result.errors.length, JSON.stringify(child)).toBeGreaterThan(0);
      expect(buildRenderPlan(schema).nodes, JSON.stringify(child)).toEqual([]);
    }
  });

  it('数据节点只做危险内容扫描，不误判为组件节点', () => {
    const ok = validateShellSchema({
      ...VALID_SCHEMA,
      children: [{ component: 'button', label: '问数', action: 'knowledge.ask', payload: { threshold: 3 } }]
    });
    expect(ok.valid).toBe(true);
    const bad = validateShellSchema({
      ...VALID_SCHEMA,
      children: [
        { component: 'button', label: '问数', action: 'knowledge.ask', payload: { url: 'https://evil.example' } }
      ]
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.some(e => e.includes('dangerous content'))).toBe(true);
  });

  it('fallback.classicRoute 必须存在且为站内相对路径', () => {
    for (const route of [undefined, 'https://evil.example', '//evil.example', '/workbench" onclick="x']) {
      const result = validateShellSchema({ ...VALID_SCHEMA, fallback: route ? { classicRoute: route } : {} });
      expect(result.valid, String(route)).toBe(false);
      expect(result.errors).toContain('root.fallback.classicRoute required or invalid');
    }
  });
});

describe('WEB-AI-01-01 同源双轨投影', () => {
  it('AI 投影与传统投影对同一 Schema 产出相同动作清单与字段口径', () => {
    const left = projectDualTrack(VALID_SCHEMA);
    const right = projectDualTrack(JSON.parse(JSON.stringify(VALID_SCHEMA)));
    expect(left).toEqual(right);
    expect(left.actions).toEqual(['agent.task.create']);
    expect(left.fields).toContain('goal');
    expect(left.fields).toContain('name');
    expect(left.signature).toBe('agent.task.create|goal,name,status');
  });

  it('非法 Schema 不产生任何投影动作', () => {
    expect(projectDualTrack({ component: 'iframe', fallback: { classicRoute: 'https://evil.example' } })).toEqual({
      actions: [],
      actionCount: 0,
      fields: [],
      signature: ''
    });
  });
});

describe('WEB-AI-01-02 降级、人工接手与高风险确认', () => {
  it('按策略决策标记高风险动作需要确定性确认', () => {
    const plan = buildRenderPlan(VALID_SCHEMA, { 'agent.task.create': { requireConfirm: true, riskLevel: 3 } });
    expect(plan.errors).toEqual([]);
    const button = plan.nodes.find(n => n.component === 'button');
    expect(button?.confirmRequired).toBe(true);
    expect(button?.riskLevel).toBe(3);
  });

  it('人工接手上下文携带回退路由、SchemaId、原因与已填字段', () => {
    const handoff = resolveHandoff(VALID_SCHEMA, 'AI 超时', { goal: '整理周报' });
    expect(handoff.classicRoute).toBe('/workbench');
    expect(handoff.schemaId).toBe('ai-native-workbench');
    expect(handoff.reason).toBe('AI 超时');
    expect(handoff.formValues).toEqual({ goal: '整理周报' });
    expect(handoff.at).toBeTruthy();
  });

  it('无回退路由时人工接手仍回到默认传统工作台', () => {
    const handoff = resolveHandoff({ component: 'page', children: [] }, '校验失败');
    expect(handoff.classicRoute).toBe('/workbench');
  });
});
