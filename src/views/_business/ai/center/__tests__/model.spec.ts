import { describe, expect, it } from 'vitest';
import type { AiAclRule, AiAgent, AiSkill, AiTool, AiUsage, AiUsageRow } from '@/types/api/ai';
import type { AiCenterActionManifest, AiCenterActionStats, AiCenterOntologyItem } from '@/types/api/ai-center';
import {
  accessModeLabel,
  accessModesText,
  buildAssetReuseRanking,
  buildDeptCostRows,
  buildFdeSceneRows,
  buildRiskBuckets,
  dataScopeLabel,
  deriveGovernanceKpis,
  domainLabel,
  domainOf,
  domainStageLabel,
  domainStageTone,
  groupActionsByDomain,
  groupOntologyByKind,
  isControlledAction,
  isHighRisk,
  kindLabel,
  missingActionDomains,
  parseOptionalInt,
  reuseRatio,
  riskLevelOf,
  riskLevelTone,
  sceneStageLabel,
  sceneStageTone,
  sensitiveLevelLabel,
  splitRefs,
  summarizeCapabilityHealth,
  unregisteredDerivedDomains
} from '../model';

function action(code: string, patch: Partial<AiCenterActionManifest> = {}): AiCenterActionManifest {
  return { action: code, version: '1.0.0', ...patch };
}

function agent(id: string, patch: Partial<AiAgent> = {}): AiAgent {
  return {
    id,
    code: `agent-${id}`,
    name: `场景${id}`,
    avatar: '',
    description: '',
    category: '',
    welcome: '',
    suggestions: [],
    systemPrompt: '',
    modelId: null,
    temperature: 0,
    maxTokens: 0,
    toolCodes: [],
    knowledgeIds: [],
    workflowId: null,
    skillIds: [],
    scopeType: '',
    scopeIds: [],
    outputSafety: true,
    status: 'PUBLISHED',
    publishedVersionId: null,
    publishedVersion: 1,
    sort: 0,
    ...patch
  };
}

function tool(code: string, patch: Partial<AiTool> = {}): AiTool {
  return {
    code,
    name: `能力${code}`,
    description: '',
    category: '',
    sideEffect: '',
    schema: '',
    enabled: true,
    approvalMode: '',
    requiresApproval: false,
    agentCount: 0,
    ...patch
  };
}

describe('ai-center model · 基础映射', () => {
  it('域前缀与中文标签：已知域翻译，未知域原样返回', () => {
    expect(domainOf('asset.list')).toBe('asset');
    expect(domainOf('collab-task.assign')).toBe('collab-task');
    expect(domainOf('')).toBe('未分组');
    expect(domainLabel('asset')).toBe('资产管理');
    expect(domainLabel('d50501')).toBe('d50501');
    expect(kindLabel('object')).toBe('业务对象');
    expect(kindLabel('CUSTOM')).toBe('CUSTOM');
  });

  it('风险等级非法值按 L0 处理，L3 起为高风险，确认/审批为受控写入', () => {
    expect(riskLevelOf(action('a.b', { risk: 'l4' }))).toBe('L4');
    expect(riskLevelOf(action('a.b', { risk: 'unknown' }))).toBe('L0');
    expect(riskLevelOf(action('a.b'))).toBe('L0');
    expect(isHighRisk(action('a.b', { risk: 'L3' }))).toBe(true);
    expect(isHighRisk(action('a.b', { risk: 'L2' }))).toBe(false);
    expect(isControlledAction(action('a.b', { requires_confirmation: true }))).toBe(true);
    expect(isControlledAction(action('a.b', { requires_human_approval: true }))).toBe(true);
    expect(isControlledAction(action('a.b'))).toBe(false);
  });
});

describe('ai-center model · 治理总览推导', () => {
  const actions: AiCenterActionManifest[] = [
    action('asset.list', { risk: 'L0', agent_allowed: true }),
    action('asset.info.update', { risk: 'L2', agent_allowed: true, requires_confirmation: true }),
    action('asset.purchase_order.create', { risk: 'L3', agent_allowed: false, requires_human_approval: true }),
    action('crm.order.delete', { risk: 'L4', agent_allowed: false, requires_human_approval: true }),
    action('crm.customer.list', { risk: 'L1', agent_allowed: true })
  ];
  const ontology: AiCenterOntologyItem[] = [
    { definitionId: 1, kind: 'OBJECT', code: 'AssetInfo', version: '1', displayName: '资产', status: 'ACTIVE' },
    { definitionId: 2, kind: 'OBJECT', code: 'CrmOrder', version: '1', displayName: '订单', status: 'DRAFT' },
    { definitionId: 3, kind: 'METRIC', code: 'asset.total', version: '1', displayName: '资产总额', status: 'ACTIVE' }
  ];

  it('KPI 汇总与网关统计缺省归零', () => {
    const kpis = deriveGovernanceKpis(actions, ontology, {
      calls: 12,
      denied: 3,
      replays: 1,
      avgGatewayOverheadMs: 0.5,
      budgetOverheadRatio: 0.1,
      specManifestCount: 319
    });
    expect(kpis).toEqual({
      actionTotal: 5,
      agentCallable: 3,
      controlledWrites: 3,
      highRisk: 2,
      ontologyActive: 2,
      ontologyTotal: 3,
      domainTotal: 2,
      gatewayCalls: 12,
      gatewayDenied: 3
    });
    expect(deriveGovernanceKpis([], [], null).gatewayCalls).toBe(0);
  });

  it('风险分布覆盖 L0–L4 且占比按四舍五入取整', () => {
    const buckets = buildRiskBuckets(actions);
    expect(buckets.map(b => b.level)).toEqual(['L0', 'L1', 'L2', 'L3', 'L4']);
    expect(buckets.map(b => b.count)).toEqual([1, 1, 1, 1, 1]);
    expect(buckets.every(b => b.share === 20)).toBe(true);
    expect(buildRiskBuckets([]).every(b => b.share === 0)).toBe(true);
  });

  it('按域汇总并按能力数降序排列', () => {
    const rows = groupActionsByDomain(actions);
    expect(rows.map(r => r.domain)).toEqual(['asset', 'crm']);
    expect(rows[0]).toMatchObject({ label: '资产管理', total: 3, agentCallable: 2, highRisk: 1, controlled: 2 });
    expect(rows[1]).toMatchObject({ label: '客户关系', total: 2, agentCallable: 1, highRisk: 1, controlled: 1 });
  });

  it('语义资产按类型汇总激活数', () => {
    const rows = groupOntologyByKind(ontology);
    expect(rows[0]).toMatchObject({ kind: 'OBJECT', label: '业务对象', total: 2, active: 1 });
    expect(rows[1]).toMatchObject({ kind: 'METRIC', label: '指标', total: 1, active: 1 });
  });

  it('部门成本归属按费用降序、占比合计不超过 100 且截断生效', () => {
    const rows = buildDeptCostRows(
      [
        { name: '财务部', calls: 10, tokens: 100, cost: 10 },
        { name: '人力资源部', calls: 30, tokens: 300, cost: 60 },
        { name: '行政部', calls: 5, tokens: 50, cost: 30 }
      ],
      2
    );
    expect(rows.map(r => r.name)).toEqual(['人力资源部', '行政部']);
    expect(rows.map(r => r.share)).toEqual([60, 30]);
    expect(buildDeptCostRows([{ name: '', calls: 1, tokens: 1, cost: 0 }])[0]).toMatchObject({
      name: '未归属',
      share: 0
    });
  });

  it('能力健康统计启用、需审批、被引用与 ACL 允许/拒绝', () => {
    const tools = [
      tool('asset.list', { agentCount: 2 }),
      tool('asset.delete', { enabled: false, requiresApproval: true, agentCount: 1 }),
      tool('crm.list', { agentCount: 0 })
    ];
    const rules: AiAclRule[] = [
      { id: '1', subjectType: 'ROLE', subjectId: 'r1', toolCode: 'asset.list', effect: 'ALLOW', remark: '' },
      { id: '2', subjectType: 'ROLE', subjectId: 'r2', toolCode: 'asset.delete', effect: 'DENY', remark: '' }
    ];
    expect(summarizeCapabilityHealth(tools, rules)).toEqual({
      total: 3,
      enabled: 2,
      approvalRequired: 1,
      referenced: 2,
      aclAllow: 1,
      aclDeny: 1
    });
  });
});

describe('ai-center model · FDE 场景与资产回流', () => {
  const usage: AiUsage = {
    summary: { calls: 100, failedRuns: 4, tokens: 1000, cost: 2, avgDurationMs: 800, activeUsers: 3, activeAgents: 2 },
    byModel: [],
    byAgent: [
      { name: '报销初审', calls: 80, tokens: 800, cost: 1.6, failed: 8 },
      { name: '合同比对', calls: 20, tokens: 200, cost: 0.4, failed: 0 }
    ],
    byUser: [],
    byDept: [],
    byDate: [],
    failures: []
  };

  it('场景行按调用量降序，成功率按失败数折算，无调用时为 null', () => {
    const rows = buildFdeSceneRows(
      [
        agent('1', { name: '报销初审', skillIds: ['s1'], toolCodes: ['t1', 't2'], knowledgeIds: ['k1'] }),
        agent('2', { name: '合同比对', skillIds: [] }),
        agent('3', { name: '未运行场景' })
      ],
      usage
    );
    expect(rows.map(r => r.name)).toEqual(['报销初审', '合同比对', '未运行场景']);
    expect(rows[0]).toMatchObject({ skills: 1, tools: 2, knowledge: 1, calls: 80, failed: 8, successRate: 90 });
    expect(rows[1].successRate).toBe(100);
    expect(rows[2].successRate).toBeNull();
    expect(buildFdeSceneRows([agent('1')], null)[0]).toMatchObject({ calls: 0, successRate: null });
  });

  it('资产复用率为引用任一资产的场景占比', () => {
    expect(reuseRatio([agent('1', { skillIds: ['s1'] }), agent('2'), agent('3', { knowledgeIds: ['k1'] })])).toBe(67);
    expect(reuseRatio([])).toBe(0);
  });

  it('资产复用排行合并技能与能力引用数并降序截断', () => {
    const skills: AiSkill[] = [
      {
        id: 's1',
        name: '发票核验',
        description: '',
        content: '',
        version: '1',
        status: 'PUBLISHED',
        sourceFile: '',
        reviewNote: '',
        updateTime: ''
      },
      {
        id: 's2',
        name: '未引用技能',
        description: '',
        content: '',
        version: '1',
        status: 'DRAFT',
        sourceFile: '',
        reviewNote: '',
        updateTime: ''
      }
    ];
    const tools = [
      tool('asset.list', { name: '资产查询', agentCount: 3 }),
      tool('crm.list', { name: '客户查询', agentCount: 0 })
    ];
    const ranking = buildAssetReuseRanking(
      [agent('1', { skillIds: ['s1'] }), agent('2', { skillIds: ['s1'] })],
      skills,
      tools
    );
    expect(ranking.map(r => [r.name, r.kind, r.refs])).toEqual([
      ['资产查询', '能力', 3],
      ['发票核验', '技能', 2]
    ]);
  });
});

/**
 * 线上实测形状：后端把数值字段以字符串下发（usage.cost="0.000000"、calls="152"、failed="0"、
 * capability.agentCount="1"、/action/stats 同）。夹具故意保留原始字符串形态并断言不出现 NaN。
 */
describe('ai-center model · 后端字符串数值归一', () => {
  const rawUsageRow = (row: Record<string, string>) => row as unknown as AiUsageRow;

  it('部门成本全为字符串 0 时占比为 0 而不是 NaN', () => {
    const rows = buildDeptCostRows([
      rawUsageRow({ name: '研发部门', calls: '152', tokens: '385324', cost: '0.000000', failed: '0' })
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: '研发部门', calls: 152, tokens: 385324, cost: 0, share: 0 });
    expect(Number.isNaN(rows[0].share)).toBe(false);
  });

  it('部门成本字符串按数值排序与占比，不发生字符串拼接', () => {
    const rows = buildDeptCostRows([
      rawUsageRow({ name: 'B', calls: '1', tokens: '1', cost: '1.500000', failed: '0' }),
      rawUsageRow({ name: 'A', calls: '2', tokens: '2', cost: '8.500000', failed: '0' })
    ]);
    expect(rows.map(r => [r.name, r.cost, r.share])).toEqual([
      ['A', 8.5, 85],
      ['B', 1.5, 15]
    ]);
  });

  it('场景调用数为字符串 "0" 时成功率为 null，非零字符串正常折算', () => {
    const usage = {
      summary: {},
      byModel: [],
      byAgent: [
        rawUsageRow({ name: '零调用场景', calls: '0', tokens: '0', cost: '0.000000', failed: '0' }),
        rawUsageRow({ name: '有调用场景', calls: '100', tokens: '1000', cost: '0.000000', failed: '10' })
      ],
      byUser: [],
      byDept: [],
      byDate: [],
      failures: []
    } as unknown as AiUsage;
    const rows = buildFdeSceneRows([agent('1', { name: '零调用场景' }), agent('2', { name: '有调用场景' })], usage);
    expect(rows[0]).toMatchObject({ name: '有调用场景', calls: 100, failed: 10, successRate: 90 });
    expect(rows[1]).toMatchObject({ name: '零调用场景', calls: 0, failed: 0, successRate: null });
    expect(rows.every(r => r.successRate === null || !Number.isNaN(r.successRate))).toBe(true);
  });

  it('能力健康：agentCount 为字符串时仍能识别被引用', () => {
    const tools = [
      tool('asset.list', { agentCount: '1' as unknown as number }),
      tool('asset.delete', { agentCount: '0' as unknown as number }),
      tool('crm.list', { agentCount: '2' as unknown as number })
    ];
    expect(summarizeCapabilityHealth(tools, [])).toMatchObject({ total: 3, referenced: 2 });
  });

  it('网关统计为字符串时汇总为数值', () => {
    const stats = { calls: '128', denied: '3' } as unknown as AiCenterActionStats;
    expect(deriveGovernanceKpis([], [], stats)).toMatchObject({ gatewayCalls: 128, gatewayDenied: 3 });
  });
});

describe('治理台账标签与派生（人工维护字段）', () => {
  it('阶段/方式/范围/敏感级映射为中文，未知取值原样回显', () => {
    expect(domainStageLabel('ONLINE')).toBe('已上线');
    expect(domainStageLabel('SUSPENDED')).toBe('已停用');
    expect(domainStageLabel('weird')).toBe('weird');
    expect(domainStageLabel(undefined)).toBe('-');
    expect(sceneStageLabel('PILOT')).toBe('试点中');
    expect(sceneStageLabel('published')).toBe('已发布');
    expect(accessModeLabel('ACTION_MANIFEST')).toBe('Action 契约');
    expect(accessModeLabel('MCP')).toBe('MCP');
    expect(dataScopeLabel('DEPT')).toBe('部门级');
    expect(sensitiveLevelLabel('CONFIDENTIAL')).toBe('机密');
    expect(accessModesText(['ACTION_MANIFEST', 'RPA'])).toBe('Action 契约、RPA');
    expect(accessModesText([])).toBe('-');
  });

  it('阶段与风险徽章色调：上线/发布为成功，停用为告警，L3/L4 升级为告警与错误', () => {
    expect(domainStageTone('ONLINE')).toBe('success');
    expect(domainStageTone('SUSPENDED')).toBe('warning');
    expect(domainStageTone('PLANNING')).toBe('info');
    expect(domainStageTone('RETIRED')).toBe('default');
    expect(sceneStageTone('PUBLISHED')).toBe('success');
    expect(sceneStageTone('PILOT')).toBe('info');
    expect(sceneStageTone('SUSPENDED')).toBe('warning');
    expect(riskLevelTone('L4')).toBe('error');
    expect(riskLevelTone('L3')).toBe('warning');
    expect(riskLevelTone('L1')).toBe('info');
    expect(riskLevelTone('L0')).toBe('default');
  });

  it('未登记域比对：契约已出现的域与人工台账互查', () => {
    const derived = groupActionsByDomain([
      action('crm.customer.query'),
      action('okr.objective.list'),
      action('okr.objective.create')
    ]);
    expect(unregisteredDerivedDomains(derived, [{ domainCode: 'crm' }])).toEqual(['OKR']);
    expect(unregisteredDerivedDomains(derived, [{ domainCode: 'crm' }, { domainCode: 'okr' }])).toEqual([]);

    const actions = [action('asset.record.query'), action('crm.customer.query')];
    expect(missingActionDomains([{ domainCode: 'crm' }, { domainCode: 'hr' }], actions)).toEqual(['hr']);
    expect(missingActionDomains([{ domainCode: 'crm' }], actions)).toEqual([]);
  });

  it('多值文本与可选整数解析：中文逗号/顿号/空白均按分隔符处理，非法数字回落 null', () => {
    expect(splitRefs('skill.a, skill.b、asset.create；workflow.x   ')).toEqual([
      'skill.a',
      'skill.b',
      'asset.create',
      'workflow.x'
    ]);
    expect(splitRefs('')).toEqual([]);
    expect(splitRefs(undefined)).toEqual([]);

    expect(parseOptionalInt('300')).toBe(300);
    expect(parseOptionalInt('')).toBeNull();
    expect(parseOptionalInt(null)).toBeNull();
    expect(parseOptionalInt('abc')).toBeNull();
    expect(parseOptionalInt('95.9')).toBe(95);
  });
});
