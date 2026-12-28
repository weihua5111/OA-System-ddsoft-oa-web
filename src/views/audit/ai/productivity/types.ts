/**
 * 20261227-chenweihua：AUDIT-TOP-TIER 3.0 L3 —— 确定性生产力引擎统一输出结构。
 *
 * 设计约束（方案 §2 / §5）：
 * 1. 纯前端本地计算，禁止伪造后端调用；所有数字必须来自页面快照或既有演示内存库的实时读取；
 * 2. 引擎只产出「建议 / 风险 / 证据清单 / 草稿提纲 / 整改建议」，不修改任何业务字段与状态；
 * 3. 无实时数据时由调用方与结果本身诚实标注 dataReady=false + notice，不编造数字；
 * 4. 任何规则异常都必须在 engine 层降级为通用画像结果，禁止向页面抛错。
 */

/** 风险等级（与专项库 RiskLevelLite 口径一致：HIGH / MID / LOW） */
export type ProductivityRiskLevel = 'HIGH' | 'MID' | 'LOW';

/** 风险识别条目：等级 + 标题 + 实时证据 + 处置建议 */
export interface ProductivityRisk {
  level: ProductivityRiskLevel;
  title: string;
  evidence: string;
  suggestion: string;
}

/** 证据核验状态：已具备 / 部分具备 / 缺失 */
export type EvidenceStatus = 'READY' | 'PARTIAL' | 'MISSING';

/** 证据核验清单项 */
export interface EvidenceCheckItem {
  item: string;
  status: EvidenceStatus;
  /** 数据来源（演示内存库模块 / 页面快照 / 画像规则），便于审计追溯 */
  source: string;
}

/** 草稿提纲章节 */
export interface DraftSection {
  heading: string;
  points: string[];
}

/** 底稿 / 报告草稿提纲 */
export interface DraftOutline {
  title: string;
  sections: DraftSection[];
}

/** 引擎输入：页面上下文 + 可选后台页面快照（演示态通常为空） */
export interface ProductivityContext {
  /** nav.ts 中去掉 /audit/ 前缀的页面标识 */
  pageKey: string;
  title?: string;
  group?: string;
  routePath?: string;
  /** ai/page-data.ts 的 AuditDataSnapshot[]，后台态可能有值 */
  snapshots?: Array<{ resource: string; summary: unknown }>;
}

/** 引擎统一输出（5 个生产力区块 + 可审计元信息） */
export interface ProductivityResult {
  pageKey: string;
  pageTitle: string;
  group: string;
  /** 命中的规则/画像 ID，如 special:eng、core:dashboard、profile:compliance */
  profileId: string;
  generatedAt: string;
  /** 是否采集到本页实时业务数据（专用内存库或页面快照）；false 时前端必须展示诚实提示 */
  dataReady: boolean;
  /** 实际使用的数据来源（模块名 / 快照资源） */
  dataSources: string[];
  /** 无数据或降级时的诚实说明；有数据时可为空 */
  notice?: string;
  /** 动态解读（带实时计算数字） */
  interpretation: string[];
  /** 风险识别 */
  risks: ProductivityRisk[];
  /** 证据核验清单 */
  evidenceChecklist: EvidenceCheckItem[];
  /** 底稿 / 报告草稿提纲 */
  draftOutline: DraftOutline;
  /** 整改跟踪建议 */
  remediationAdvice: string[];
  /** 规则命中与计算痕迹（折叠展示，便于复核） */
  ruleTrace: string[];
}
