/**
 * 伙伴域前端 Interaction Gateway（v5 §2.1 L5 / §2.3 同源双轨 / §4.2 体验层零业务规则）。
 * 依赖：./contract、./action-catalog、./task-cards、./types。
 * 被依赖：PvAiNativeBar.vue、PvAiNativeEntry.vue、__tests__/v5-contract.spec.ts。
 * 约束：所有伙伴页经本网关做「自然语言 → 已登记意图 → v5 UI Schema → 白名单校验 → 能力分级 → 降级接手」，
 *       页面不自行取数或解释口径；非 L0 动作一律不可前端执行，写操作仍走经典页与后端 Policy Kernel。
 */
import type { HandoffContext } from '../../_business/ai-native-shell/contract';
import { getCatalogEntry, isFrontendExecutable, riskLevelOf } from './action-catalog';
import {
  PARTNER_INTENTS,
  PARTNER_PROJECTION_ACTION,
  type PartnerProjection,
  buildPartnerHandoff,
  buildPartnerProjection,
  resolvePartnerIntent
} from './contract';
import { PARTNER_TASK_CARDS, type PartnerTaskCard, getPartnerTaskCardByRoute } from './task-cards';
import type { ActionCatalogEntry, PartnerUiSchema } from './types';

export interface PartnerGatewayResult {
  intent: PartnerProjection['intent'];
  projection: PartnerProjection;
  v5Schema: PartnerUiSchema;
  card: PartnerTaskCard;
  capability: ActionCatalogEntry;
  /** 投影动作全部落在 L0 可执行边界内；为 false 时入口必须降级到经典页 */
  frontendExecutable: boolean;
  fallbackRoute: string;
}

/** 意图归属的任务卡：优先按经典路由匹配，确保卡片与投影指向同一经典页。 */
function cardForIntent(projection: PartnerProjection): PartnerTaskCard {
  return (
    PARTNER_TASK_CARDS.find(c => c.intentIds.includes(projection.intent.id)) ??
    getPartnerTaskCardByRoute(projection.intent.classicRoute) ??
    PARTNER_TASK_CARDS[0]
  );
}

/** 统一网关入口：把已登记意图确定性投影并校验前端可执行边界；写操作与低置信度不进入执行。 */
export function projectIntentThroughGateway(intent: PartnerProjection['intent']): PartnerGatewayResult {
  const projection = buildPartnerProjection(intent);
  const capability = getCatalogEntry(PARTNER_PROJECTION_ACTION);
  if (!capability) {
    throw new Error(`前端能力目录缺少已登记动作: ${PARTNER_PROJECTION_ACTION}`);
  }
  const frontendExecutable =
    projection.validation.valid &&
    projection.dualTrack.actions.length > 0 &&
    projection.dualTrack.actions.every(action => isFrontendExecutable(action));
  return {
    intent,
    projection,
    v5Schema: projection.v5Schema,
    card: cardForIntent(projection),
    capability,
    frontendExecutable,
    fallbackRoute: projection.validation.fallbackRoute ?? intent.classicRoute
  };
}

/** 自然语言解析到已登记意图；未命中返回 null，交人工接手与经典页，不猜测业务动作。 */
export function interpretPartnerQuery(text: string): PartnerGatewayResult | null {
  const intent = resolvePartnerIntent(text);
  return intent ? projectIntentThroughGateway(intent) : null;
}

/** 路由上下文：当前经典页所属任务卡，供外壳入口展示与一键接手。 */
export function gatewayContextOfRoute(route: string): PartnerTaskCard {
  return getPartnerTaskCardByRoute(route) ?? PARTNER_TASK_CARDS[0];
}

/** 人工接手上下文：携带降级原因与表单值，落到同源经典页，业务上下文不丢失。 */
export function handoffFromGateway(
  result: PartnerGatewayResult,
  reason: string,
  formValues: Record<string, unknown> = {}
): HandoffContext {
  return buildPartnerHandoff(result.intent, reason, formValues);
}

/** 网关一致性自检：所有意图有归属卡、所有投影动作在 L0 边界内、所有风险分级已登记。 */
export function auditPartnerGateway(): string[] {
  const errors: string[] = [];
  const covered = new Set<string>();
  for (const card of PARTNER_TASK_CARDS) {
    for (const id of card.intentIds) covered.add(id);
    for (const action of card.actions) {
      if (riskLevelOf(action) !== 0) errors.push(`任务卡 ${card.taskId} 引用了非 L0 动作: ${action}`);
    }
  }
  for (const intent of PARTNER_INTENTS) {
    if (!covered.has(intent.id)) errors.push(`意图未归入任何任务卡: ${intent.id}`);
    const result = projectIntentThroughGateway(intent);
    if (!result.frontendExecutable) errors.push(`意图投影超出前端可执行边界: ${intent.id}`);
    if (result.v5Schema.semanticRefs.metrics.length === 0) errors.push(`意图缺少语义指标登记: ${intent.id}`);
  }
  return errors;
}
