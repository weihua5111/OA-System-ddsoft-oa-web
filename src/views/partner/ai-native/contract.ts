/**
 * 伙伴域 AI 原生语义契约（§4 语义先于智能 / 契约先行）。
 * 依赖：../../_business/ai-native-shell/contract（白名单校验、双轨投影、人工接手）、
 *       ../demo/store（总览指标口径）、intents-*（各分组语义意图注册表）。
 * 被依赖：PvAiNativeBar.vue、__tests__/contract.spec.ts。
 * 约束：意图与指标口径在各意图注册表唯一登记；投影只产出白名单 Schema，不含业务规则与写操作；
 *       经典页办理是同源双轨的唯一落点，投影失败一律可降级并携带上下文人工接手。
 */
import {
  type DualTrackProjection,
  type HandoffContext,
  type ShellValidationResult,
  projectDualTrack,
  resolveHandoff,
  validateShellSchema
} from '../../_business/ai-native-shell/contract';
import { db, stats } from '../demo/store';
import type { PartnerIntent, PartnerUiSchema } from './types';
import { OVERVIEW_INTENTS } from './intents-overview';
import { ADMISSION_INTENTS } from './intents-admission';
import { GOVERNANCE_INTENTS } from './intents-governance';
import { CHANNEL_INTENTS } from './intents-channel';
import { PORTAL_INTENTS } from './intents-portal';

export type { IntentBody, PartnerIntent, StatNode, TableNode } from './types';

/** 总览指标口径与 PvDashboardKpis.vue / stats 同源，保留供单测与总览意图核对 */
export function partnerMetrics() {
  const qualExpiring = db.qualifications.filter(q => q.status === 'expiring').length;
  const qualExpired = db.qualifications.filter(q => q.status === 'expired').length;
  return {
    total: stats.value.total,
    qualified: stats.value.qualified,
    suppliers: stats.value.suppliers,
    dealers: stats.value.dealers,
    pending: stats.value.pending,
    draft: db.admissions.filter(a => a.status === 'draft').length,
    expiring: stats.value.expiring,
    qualExpiring,
    qualExpired,
    amount: stats.value.amount,
    highRisk: db.partners.filter(p => p.riskScore >= 60).length
  };
}

/** 五批已登记语义意图汇总；后续追加注册表即可，不改渲染器与既有面板 */
export const PARTNER_INTENTS: readonly PartnerIntent[] = [
  ...OVERVIEW_INTENTS,
  ...ADMISSION_INTENTS,
  ...GOVERNANCE_INTENTS,
  ...CHANNEL_INTENTS,
  ...PORTAL_INTENTS
];

/**
 * 确定性意图解析：按命中关键词长度加权取最高分，避免「伙伴总数」「伙伴档案」等通用词互相抢占。
 * 未命中返回 null 交人工接手；不调用模型，语义先于智能。
 */
export function resolvePartnerIntent(text: string): PartnerIntent | null {
  const q = text.trim();
  if (!q) return null;
  let best: PartnerIntent | null = null;
  let bestScore = 0;
  for (const intent of PARTNER_INTENTS) {
    let score = 0;
    if (q.includes(intent.label)) score += intent.label.length * 2;
    if (q.includes(intent.utterance)) score += intent.utterance.length;
    for (const k of intent.keywords) {
      if (q.includes(k)) score += k.length * 2;
    }
    if (score > bestScore) {
      bestScore = score;
      best = intent;
    }
  }
  return best;
}

/** 经典页路由到组件文件的确定性映射，与 extended-views.ts 的 partner_* 登记同源，供 v5 §3.8 fallback.component 使用。 */
export function classicComponentOf(classicRoute: string): string {
  const seg = classicRoute.replace(/^\/partner\//, '').replace(/\/+$/, '');
  if (seg.startsWith('procurement/')) {
    return `src/views/partner/procurement/${seg.slice('procurement/'.length)}/index.vue`;
  }
  return `src/views/partner/${seg}.vue`;
}

/** 白名单内唯一用于伙伴域投影的只读导航 Action；写操作一律不入前端投影，交后端 Policy Kernel。 */
export const PARTNER_PROJECTION_ACTION = 'task.query';

/** v5 §3.8 UI Schema 与双轨映射：只描述已登记语义、白名单组件与已注册 Action，不内联第二套口径。 */
export function buildPartnerUiSchema(intent: PartnerIntent): PartnerUiSchema {
  const { stats: statNodes, table } = intent.body();
  const featureId = `PARTNER_${intent.id.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
  const components: PartnerUiSchema['components'] = [{ type: 'StatGroup', fields: statNodes.map(s => s.name) }];
  if (table) {
    components.push({ type: 'Table', source: PARTNER_PROJECTION_ACTION, fields: table.columns });
  }
  components.push({ type: 'ActionBar', actions: [PARTNER_PROJECTION_ACTION] });
  return {
    uiSchemaId: `partner.${intent.id}`,
    version: '1.0.0',
    featureId,
    mode: 'dynamic',
    semanticRefs: {
      objectType: 'Partner',
      metrics: statNodes.map(s => s.name),
      terms: [intent.label]
    },
    fallback: {
      classicRoute: intent.classicRoute,
      component: classicComponentOf(intent.classicRoute)
    },
    components,
    bindings: {
      rowClick: PARTNER_PROJECTION_ACTION,
      export: PARTNER_PROJECTION_ACTION,
      fallbackAction: PARTNER_PROJECTION_ACTION
    }
  };
}

export interface PartnerProjection {
  intent: PartnerIntent;
  schema: unknown;
  v5Schema: PartnerUiSchema;
  validation: ShellValidationResult;
  dualTrack: DualTrackProjection;
}

/**
 * 把已登记意图确定性投影为白名单 UI Schema。
 * 20261225-chenweihua：action 绑定底座白名单内的 task.query，只用于导航到同源经典页；
 * 写操作不进入投影，保证体验层零业务规则、AI 不自发写入。
 * 20261226-chenweihua：同步产出 v5 §3.8 UI Schema 契约描述，与渲染 Schema 同源（同一 intent.body）。
 */
export function buildPartnerProjection(intent: PartnerIntent): PartnerProjection {
  const { stats: statNodes, table } = intent.body();
  const schema = {
    component: 'page',
    title: `伙伴域 · ${intent.label}`,
    uiSchemaId: `partner.${intent.id}`,
    fallback: { classicRoute: intent.classicRoute },
    children: [
      {
        component: 'section',
        title: '语义口径',
        children: [{ component: 'text', text: intent.caliber }, ...statNodes]
      },
      ...(table ? [table] : []),
      {
        component: 'button',
        label: '前往经典页面办理',
        action: PARTNER_PROJECTION_ACTION,
        payload: { route: intent.classicRoute }
      }
    ]
  };
  return {
    intent,
    schema,
    v5Schema: buildPartnerUiSchema(intent),
    validation: validateShellSchema(schema),
    dualTrack: projectDualTrack(schema)
  };
}

/** AI 关闭或投影失败时，携带上下文生成人工接手，落到同源经典页 */
export function buildPartnerHandoff(
  intent: PartnerIntent,
  reason: string,
  formValues: Record<string, unknown> = {}
): HandoffContext {
  return resolveHandoff(buildPartnerProjection(intent).schema, reason, formValues);
}
