/**
 * 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L3 确定性生产力引擎入口。
 *
 * 输入：页面上下文（pageKey / 标题 / 分组 / 路由 / 后台页面快照）。
 * 输出：统一 ProductivityResult（动态解读 / 风险 / 证据清单 / 草稿提纲 / 整改建议）。
 *
 * 调度顺序：
 * 1. 豁免页面（详情/编辑器/外链/iframe 跳转）返回 null，由调用方决定不渲染；
 * 2. 专项中心与 46 类专项规则（rules-special）；
 * 3. 核心链路规则（rules-core：驾驶舱/风险/问题/整改/发现）；
 * 4. 无专用数据源时走 ai-advisor-rules 确定性画像兜底（不编造数字）。
 *
 * 稳定性：任何规则异常都被捕获并降级到通用画像；通用画像自身再兜底，保证不向页面抛错。
 * 纯前端本地计算，不发起任何网络/后端调用，不修改业务事实。
 */
import { getAuditNavMeta, isAiAdvisorExempt } from '../../demo/ext/ai-advisor-rules';
import { buildCoreResult, buildGenericResult } from './rules-core';
import { buildSpecialResult } from './rules-special';
import type { ProductivityContext, ProductivityResult } from './types';
import { normalizePageKey } from './util';

export type {
  ProductivityContext,
  ProductivityResult,
  ProductivityRisk,
  EvidenceCheckItem,
  DraftOutline,
  DraftSection,
  EvidenceStatus,
  ProductivityRiskLevel
} from './types';

/**
 * 构建页面生产力建议。
 * @returns 豁免页面返回 null；其余页面始终返回结构完整的结果（含无数据诚实提示）。
 */
export function buildProductivityAdvice(input: ProductivityContext): ProductivityResult | null {
  const pageKey = normalizePageKey(input?.pageKey);
  if (!pageKey) return null;

  // 1. 豁免：详情/编辑/预览/外部跳转页不挂载固定面板（预设文案仍由 PageAiAdvice 单独保留）
  if (isAiAdvisorExempt(pageKey)) return null;

  // 补全 nav 元信息（调用方未传 title/group 时从 AUDIT_NAV_ALL 解析）
  const navMeta = getAuditNavMeta(pageKey);
  const ctx: ProductivityContext = {
    pageKey,
    title: input.title || navMeta?.title || '',
    group: input.group || navMeta?.group || '',
    routePath: input.routePath,
    snapshots: Array.isArray(input.snapshots) ? input.snapshots : []
  };

  // 2. 专项规则（special/center + special/*）
  try {
    const special = buildSpecialResult(ctx);
    if (special) return special;
  } catch {
    // 落到核心/通用规则
  }

  // 3. 核心链路规则
  try {
    const core = buildCoreResult(ctx);
    if (core) return core;
  } catch {
    // 落到通用画像
  }

  // 4. 通用确定性画像兜底（内部已保证不抛错）
  try {
    return buildGenericResult(ctx);
  } catch {
    // 最后防线：构造最小可用结果，避免页面崩溃
    return {
      pageKey,
      pageTitle: ctx.title || pageKey,
      group: ctx.group || '',
      profileId: 'profile:fallback',
      generatedAt: new Date().toISOString(),
      dataReady: false,
      dataSources: ['ai/productivity/engine.ts 降级兜底'],
      notice: '生产力引擎计算时出现异常，已降级为最小建议；本面板不修改任何业务数据，可重试。',
      interpretation: [
        '当前页面暂未匹配到专用规则，建议按审计作业通用程序开展：明确审计目标与范围、核验台账与证据、记录问题定性依据并跟踪整改。'
      ],
      risks: [
        {
          level: 'MID',
          title: '页面规则未命中',
          evidence: `pageKey=${pageKey}；引擎已降级，未读取到可计算的实时数据。`,
          suggestion: '重试采集，或在对应业务台账中核对数据后再形成结论。'
        }
      ],
      evidenceChecklist: [
        { item: '审计目标、范围与依据', status: 'MISSING', source: '审计方案/制度库' },
        { item: '台账数据与抽样记录', status: 'MISSING', source: '页面主数据' },
        { item: '底稿、证据与整改跟踪', status: 'MISSING', source: '底稿/整改模块' }
      ],
      draftOutline: {
        title: `${ctx.title || pageKey}审计底稿/报告草稿（降级提纲）`,
        sections: [
          { heading: '一、审计概况', points: ['审计对象、期间、范围与方法'] },
          { heading: '二、审计发现', points: ['事实、依据、影响与定性'] },
          { heading: '三、整改建议', points: ['措施、责任、期限与验收标准'] }
        ]
      },
      remediationAdvice: ['补齐台账与证据后再出具结论。', '整改事项纳入台账跟踪并保留销号证据。'],
      ruleTrace: ['engine:fallback-catch']
    };
  }
}
