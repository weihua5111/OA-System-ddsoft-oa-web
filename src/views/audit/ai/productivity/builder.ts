/**
 * 20261227-chenweihua：生产力引擎结果组装器。
 * 各领域规则（rules-core / rules-special）只负责取数与生成内容，统一由本模块补全元信息、
 * 兜底空数组与口径标注，保证输出结构在任何规则下都完整。
 */
import type { AdvisorProfile } from '../../demo/ext/ai-advisor-rules';
import { AI_ADVISOR_NO_DATA_NOTICE } from '../../demo/ext/ai-advisor-rules';
import type {
  DraftOutline,
  EvidenceCheckItem,
  ProductivityContext,
  ProductivityResult,
  ProductivityRisk
} from './types';
import { normalizePageKey, nowText } from './util';

export interface BuildResultInput {
  ctx: ProductivityContext;
  profile: AdvisorProfile;
  /** 是否采集到实时业务数据（专用内存库 / 页面快照） */
  dataReady: boolean;
  dataSources: string[];
  interpretation: string[];
  risks?: ProductivityRisk[];
  evidenceChecklist?: EvidenceCheckItem[];
  draftOutline?: DraftOutline;
  remediationAdvice?: string[];
  ruleTrace?: string[];
  /** 自定义无数据提示；不传且 dataReady=false 时使用统一文案 */
  notice?: string;
}

function resolveEvidence(input: BuildResultInput, profile: AdvisorProfile): EvidenceCheckItem[] {
  if (input.evidenceChecklist && input.evidenceChecklist.length) return input.evidenceChecklist;
  return profile.evidence.map(e => ({ ...e }));
}

function resolveRisks(input: BuildResultInput, profile: AdvisorProfile): ProductivityRisk[] {
  if (input.risks && input.risks.length) return input.risks;
  return profile.riskTemplates.map(r => ({ ...r }));
}

function resolveRemediation(input: BuildResultInput, profile: AdvisorProfile): string[] {
  if (input.remediationAdvice && input.remediationAdvice.length) return input.remediationAdvice;
  return [...profile.remediation];
}

function resolveOutline(input: BuildResultInput, profile: AdvisorProfile, fallbackTitle: string): DraftOutline {
  if (input.draftOutline && input.draftOutline.sections.length) return input.draftOutline;
  return {
    title: `${fallbackTitle || '审计页面'}审计底稿/报告草稿（本地规则生成）`,
    sections: profile.outline.map(s => ({ heading: s.heading, points: [...s.points] }))
  };
}

function resolveInterpretation(input: BuildResultInput, profile: AdvisorProfile): string[] {
  const lines = input.interpretation.filter(Boolean);
  if (lines.length) return lines;
  return [...profile.interpretation];
}

/** 组装统一输出；所有数组字段保证非 undefined，草稿提纲保证章节存在 */
export function buildResult(input: BuildResultInput): ProductivityResult {
  const { ctx, profile } = input;
  const pageKey = normalizePageKey(ctx.pageKey);
  const pageTitle = ctx.title?.trim() || '';
  const group = ctx.group?.trim() || '';
  const dataSources = Array.from(new Set([...(input.dataSources || []), ...profile.dataSources]));
  const notice = input.dataReady ? input.notice : input.notice || AI_ADVISOR_NO_DATA_NOTICE;

  return {
    pageKey,
    pageTitle: pageTitle || pageKey,
    group: group || profile.domain,
    profileId: profile.profileId,
    generatedAt: nowText(),
    dataReady: input.dataReady,
    dataSources,
    notice,
    interpretation: resolveInterpretation(input, profile),
    risks: resolveRisks(input, profile),
    evidenceChecklist: resolveEvidence(input, profile),
    draftOutline: resolveOutline(input, profile, pageTitle || pageKey),
    remediationAdvice: resolveRemediation(input, profile),
    ruleTrace: input.ruleTrace || [`命中画像 ${profile.profileId}`, `数据就绪=${input.dataReady}`]
  };
}

/** 把页面后台快照摘要压缩成可引用的来源说明（演示态快照为空） */
export function snapshotSources(ctx: ProductivityContext): string[] {
  const snaps = ctx.snapshots || [];
  if (!snaps.length) return [];
  return snaps.slice(0, 6).map(s => `页面后台快照：${s.resource}`);
}

/** 快照中是否存在可用于解读的计数数据 */
export function hasSnapshotData(ctx: ProductivityContext): boolean {
  return (ctx.snapshots || []).some(s => s && s.summary != null);
}
