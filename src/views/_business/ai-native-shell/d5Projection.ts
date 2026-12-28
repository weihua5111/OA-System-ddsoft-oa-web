/**
 * D5 八张任务卡的能力投影入口：只做「意图 → 已注册 Action / 经典路由」的确定性映射，
 * 不承载业务规则、状态机与授权决策；所有 Schema 仍经 adaptBackendSchema + validateShellSchema 校验。
 */
import type { ActionManifestItem } from '@/service/api/ai-action';
import { adaptBackendSchema, derivePolicyDecisions } from './adapter';
import {
  type DualTrackProjection,
  type HandoffContext,
  type PolicyDecision,
  type RenderPlan,
  type ShellValidationResult,
  buildRenderPlan,
  projectDualTrack,
  resolveHandoff,
  validateShellSchema
} from './contract';

export type D5ActionKind = 'QUERY' | 'DRAFT' | 'COMMAND';

export interface D5CapabilityAction {
  action: string;
  kind: D5ActionKind;
  riskLevel: number;
  permission: string;
  label: string;
  intents: string[];
}

export interface D5TaskCard {
  taskId: string;
  uiSchemaId: string;
  title: string;
  intent: string;
  fallback: { classicRoute: string };
  actions: D5CapabilityAction[];
}

export interface D5IntentMatch {
  card: D5TaskCard;
  action: D5CapabilityAction;
  classicRoute: string;
}

export interface D5Projection {
  card: D5TaskCard;
  schema: unknown;
  validation: ShellValidationResult;
  plan: RenderPlan;
  dualTrack: DualTrackProjection;
  fallbackRoute: string;
}

/** 八张卡与 spec/ui/d5-*.json 同源，fallback.classicRoute 取真实可导航路由。 */
export const D5_TASK_CARDS: readonly D5TaskCard[] = [
  {
    taskId: 'D5-01-01',
    uiSchemaId: 'd5-pm-core',
    title: '项目核心',
    intent: '查询项目、生成计划草稿与迁移项目状态',
    fallback: { classicRoute: '/pm/projects' },
    actions: [
      {
        action: 'd50101.project.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'pm:project:query',
        label: '查询项目',
        intents: ['查询项目', '项目列表', '查找项目']
      },
      {
        action: 'd50101.project.plan.draft',
        kind: 'DRAFT',
        riskLevel: 1,
        permission: 'pm:project:add',
        label: '生成计划草稿',
        intents: ['生成计划草稿', '项目计划草稿', '拟定项目计划']
      },
      {
        action: 'd50101.project.status.transit',
        kind: 'COMMAND',
        riskLevel: 3,
        permission: 'pm:project:edit',
        label: '迁移项目状态',
        intents: ['迁移项目状态', '项目状态变更']
      }
    ]
  },
  {
    taskId: 'D5-01-02',
    uiSchemaId: 'd5-pm-risk-budget',
    title: '风险与预算',
    intent: '查询风险、预算成本分析与风险应对',
    fallback: { classicRoute: '/pm/projects' },
    actions: [
      {
        action: 'd50102.risk.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'pm:risk:query',
        label: '查询风险',
        intents: ['查询风险', '风险清单', '项目问题']
      },
      {
        action: 'd50102.budget.analyze',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'pm:budget:query',
        label: '预算成本分析',
        intents: ['预算成本分析', 'EVM 分析']
      },
      {
        action: 'd50102.risk.mitigate',
        kind: 'COMMAND',
        riskLevel: 2,
        permission: 'pm:risk:edit',
        label: '风险应对',
        intents: ['风险应对', '记录风险应对']
      }
    ]
  },
  {
    taskId: 'D5-02-01',
    uiSchemaId: 'd5-task-acceptance',
    title: '任务与验收',
    intent: '查询任务、子任务拆解与登记验收结论',
    fallback: { classicRoute: '/collab-task/workbench' },
    actions: [
      {
        action: 'd50201.task.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'task:report:list',
        label: '查询任务',
        intents: ['查询任务', '任务验收']
      },
      {
        action: 'd50201.task.ai.breakdown',
        kind: 'DRAFT',
        riskLevel: 1,
        permission: 'task:task:add',
        label: '任务拆解',
        intents: ['任务拆解', '拆分任务']
      },
      {
        action: 'd50201.task.accept',
        kind: 'COMMAND',
        riskLevel: 3,
        permission: 'task:acceptance:add',
        label: '登记任务验收',
        intents: ['登记任务验收', '验收结论']
      }
    ]
  },
  {
    taskId: 'D5-03-01',
    uiSchemaId: 'd5-okr-alignment',
    title: 'OKR 目标',
    intent: '查询 OKR、生成目标草稿与建立目标对齐',
    fallback: { classicRoute: '/okr/objective' },
    actions: [
      {
        action: 'd50301.okr.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'okr:goal:query',
        label: '查询 OKR',
        intents: ['查询 OKR', '目标列表', '查询目标']
      },
      {
        action: 'd50301.okr.draft',
        kind: 'DRAFT',
        riskLevel: 1,
        permission: 'okr:goal:add',
        label: '生成 OKR 草稿',
        intents: ['生成 OKR 草稿', '目标草稿']
      },
      {
        action: 'd50301.okr.align',
        kind: 'COMMAND',
        riskLevel: 2,
        permission: 'okr:relation:add',
        label: '建立目标对齐',
        intents: ['建立目标对齐', '目标对齐']
      }
    ]
  },
  {
    taskId: 'D5-03-02',
    uiSchemaId: 'd5-okr-review-score',
    title: 'OKR 复盘评分',
    intent: '查询复盘、评分建议与定稿评分',
    fallback: { classicRoute: '/okr/score' },
    actions: [
      {
        action: 'd50302.okr.review.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'okr:review:list',
        label: '查询复盘',
        intents: ['查询复盘', '检查记录']
      },
      {
        action: 'd50302.okr.score.suggest',
        kind: 'DRAFT',
        riskLevel: 1,
        permission: 'okr:score:list',
        label: '评分建议',
        intents: ['评分建议', 'OKR 评分建议']
      },
      {
        action: 'd50302.okr.score.finalize',
        kind: 'COMMAND',
        riskLevel: 3,
        permission: 'okr:score:score',
        label: '定稿评分',
        intents: ['定稿评分', '确认评分']
      }
    ]
  },
  {
    taskId: 'D5-04-01',
    uiSchemaId: 'd5-indicator-governance',
    title: '指标治理',
    intent: '查询指标、指标血缘与治理指标口径',
    fallback: { classicRoute: '/indicator/dict' },
    actions: [
      {
        action: 'd50401.indicator.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'indicator:indicator:list',
        label: '查询指标',
        intents: ['查询指标', '指标字典']
      },
      {
        action: 'd50401.indicator.lineage',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'indicator:lineage:query',
        label: '指标血缘',
        intents: ['指标血缘', '血缘追踪']
      },
      {
        action: 'd50401.indicator.govern',
        kind: 'COMMAND',
        riskLevel: 2,
        permission: 'indicator:indicator:edit',
        label: '治理指标',
        intents: ['治理指标', '指标口径治理']
      }
    ]
  },
  {
    taskId: 'D5-04-02',
    uiSchemaId: 'd5-indicator-ask-anomaly',
    title: '指标问数与归因',
    intent: '指标问数、异常归因与重触发采集',
    fallback: { classicRoute: '/indicator/monitor' },
    actions: [
      {
        action: 'd50402.indicator.ask',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'indicator:indicator:query',
        label: '指标问数',
        intents: ['指标问数', '指标检索']
      },
      {
        action: 'd50402.indicator.anomaly',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'indicator:indicator:query',
        label: '指标归因',
        intents: ['指标归因', '异常检测', '异常归因']
      },
      {
        action: 'd50402.indicator.ops.retry',
        kind: 'COMMAND',
        riskLevel: 2,
        permission: 'indicator:realtime:ingest',
        label: '重触发采集',
        intents: ['重触发采集', '采集重试']
      }
    ]
  },
  {
    taskId: 'D5-05-01',
    uiSchemaId: 'd5-report-insight',
    title: '经营洞察',
    intent: '查询经营日报、经营汇总与生成订阅草稿',
    fallback: { classicRoute: '/pm/reports' },
    actions: [
      {
        action: 'd50501.report.query',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'pm:report:query',
        label: '查询经营日报',
        intents: ['查询经营日报', '经营透视']
      },
      {
        action: 'd50501.report.summary',
        kind: 'QUERY',
        riskLevel: 0,
        permission: 'pm:report:query',
        label: '经营汇总',
        intents: ['经营汇总', '预算成本汇总']
      },
      {
        action: 'd50501.report.subscribe',
        kind: 'DRAFT',
        riskLevel: 1,
        permission: 'indicator:subscription:save',
        label: '生成订阅草稿',
        intents: ['生成订阅草稿', '报表订阅']
      }
    ]
  }
];

export function getD5Card(cardId: string, cards: readonly D5TaskCard[] = D5_TASK_CARDS): D5TaskCard | undefined {
  const key = cardId.trim().toLowerCase();
  return cards.find(
    card => card.taskId.toLowerCase() === key || card.uiSchemaId.toLowerCase() === key || card.title === cardId.trim()
  );
}

/**
 * 以 Action Manifest 为运行时真源，回填 D5 任务卡的显示名、类型、风险级、权限码；
 * Manifest 中不存在的动作视为未启用，不再渲染可点击按钮。
 */
export function mergeD5CardsWithManifest(
  manifests: readonly ActionManifestItem[],
  base: readonly D5TaskCard[] = D5_TASK_CARDS
): D5TaskCard[] {
  if (!manifests.length) return [...base];
  const byAction = new Map(manifests.map(m => [m.action, m]));
  return base
    .map(card => {
      const actions = card.actions.flatMap(action => {
        const manifest = byAction.get(action.action);
        if (!manifest) return [];
        const kind: D5ActionKind =
          manifest.capability_type === 'QUERY' ||
          manifest.capability_type === 'DRAFT' ||
          manifest.capability_type === 'COMMAND'
            ? manifest.capability_type
            : action.kind;
        const riskMatch = /^L(\d)$/i.exec(String(manifest.risk || ''));
        return [
          {
            ...action,
            kind,
            riskLevel: riskMatch ? Number(riskMatch[1]) : action.riskLevel,
            permission: manifest.permissions?.[0] || action.permission,
            label: manifest.display_name || action.label
          }
        ];
      });
      return { ...card, actions };
    })
    .filter(card => card.actions.length > 0);
}

/** 意图到已注册 Action 与经典路由的确定性映射，命中不了返回 null，不猜测业务动作。 */
export function resolveD5Intent(input: string, cards: readonly D5TaskCard[] = D5_TASK_CARDS): D5IntentMatch | null {
  const text = input.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!text) return null;
  const directCard = getD5Card(input, cards);
  if (directCard) {
    return { card: directCard, action: directCard.actions[0], classicRoute: directCard.fallback.classicRoute };
  }
  let best: { match: D5IntentMatch; score: number; length: number } | null = null;
  for (const card of cards) {
    for (const action of card.actions) {
      for (const intent of action.intents) {
        const candidate = intent.toLowerCase();
        let score = 0;
        if (candidate === text) score = 3;
        else if (text.includes(candidate)) score = 2;
        else if (candidate.includes(text)) score = 1;
        if (score > 0 && (!best || score > best.score || (score === best.score && candidate.length > best.length))) {
          best = {
            match: { card, action, classicRoute: card.fallback.classicRoute },
            score,
            length: candidate.length
          };
        }
      }
    }
  }
  return best ? best.match : null;
}

/** 按后端原始 Schema 形态构建任务卡投影输入，经统一适配与白名单校验后渲染。 */
export function buildD5RawSchema(card: D5TaskCard): Record<string, unknown> {
  return {
    uiSchemaId: card.uiSchemaId,
    component: 'page',
    title: `${card.taskId} · ${card.title}`,
    fallbackRoute: card.fallback.classicRoute,
    children: [
      {
        component: 'section',
        title: card.title,
        children: [
          { component: 'stat', label: '任务卡', value: card.taskId },
          { component: 'text', content: `业务意图：${card.intent}` },
          {
            component: 'table',
            columns: ['动作', '类型', '风险', '权限码'],
            rows: card.actions.map(a => ({
              动作: a.label,
              类型: a.kind,
              风险: `L${a.riskLevel}`,
              权限码: a.permission
            }))
          }
        ]
      },
      {
        component: 'form',
        title: '意图动作',
        children: [
          { component: 'input', name: 'intent', label: '业务意图', value: card.intent },
          ...card.actions.map(a => ({
            component: 'button',
            label: a.label,
            action: a.action,
            payload: { riskLevel: a.riskLevel, fallbackRoute: card.fallback.classicRoute }
          }))
        ]
      }
    ]
  };
}

/** 统一走后端 Schema 适配 + 前端白名单校验 + 同源双轨投影，不另建渲染链路。 */
export function projectD5Capability(
  cardId: string,
  policySource?: string,
  cards: readonly D5TaskCard[] = D5_TASK_CARDS
): D5Projection | null {
  const card = getD5Card(cardId, cards);
  if (!card) return null;
  const { schema } = adaptBackendSchema(buildD5RawSchema(card));
  const validation: ShellValidationResult = validateShellSchema(schema);
  const decisions: Record<string, PolicyDecision> = derivePolicyDecisions(policySource);
  const plan = buildRenderPlan(schema, decisions);
  return {
    card,
    schema,
    validation,
    plan,
    dualTrack: projectDualTrack(schema),
    fallbackRoute: validation.fallbackRoute ?? card.fallback.classicRoute
  };
}

// 既有公开签名（D5CapabilityEntry.vue 与 d5Projection.spec.ts 调用点依赖 4 参形状），本次仅保留原语义
// eslint-disable-next-line max-params
export function resolveD5Handoff(
  cardId: string,
  reason: string,
  formValues: Record<string, unknown> = {},
  cards: readonly D5TaskCard[] = D5_TASK_CARDS
): HandoffContext | null {
  const card = getD5Card(cardId, cards);
  if (!card) return null;
  return resolveHandoff(adaptBackendSchema(buildD5RawSchema(card)).schema, reason, formValues);
}
