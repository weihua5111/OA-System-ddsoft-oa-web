/**
 * 合同数据仓储契约
 *
 * 依赖：model/types（唯一视图模型）
 * 被依赖：工作台、台账、详情、主数据页
 * 约束：页面只认这个接口，不直接 import 演示数据，也不直接请求后端 DTO；
 *       切换数据源只替换仓储实现，页面代码不动。
 */

import type {
  Clause,
  ContractDetail,
  ContractQuery,
  ContractVM,
  CreditRecord,
  Facet,
  OrgNode,
  PartyVM,
  Qualification,
  RiskAlert,
  Seal,
  Template,
  TodoItem,
  WarningRule,
  WorkbenchStats
} from '../model/types';
import type { Obligation, ObligationOccurrence, ObligationStats } from '../model/engines/obligation-engine';
import type { RenewalDecision, RenewalPipelineItem, RenewalProfile } from '../model/engines/renewal-engine';
import type { ClauseDeviation, PlaybookClause } from '../model/engines/playbook-engine';
import type { ApprovalRouteResult } from '../model/engines/approval-engine';
import type { AuditEvent } from '../model/engines/audit-chain';
import type { MatchDocument, MatchResult } from '../model/engines/matching-engine';
import type { FamilyMember, FamilyNode } from '../model/engines/family-engine';
import type { ProfessionalKpis } from '../model/engines/kpi-engine';

export type DataSourceKey = 'demo' | 'http';

export interface DataSourceMeta {
  key: DataSourceKey;
  label: string;
  note: string;
}

export interface TrendPoint {
  label: string;
  value: number;
}

/** 一屏所需的数据快照，所有页面共用，避免多处各自拉数据造成口径分叉 */
export interface ContractSnapshot {
  contracts: ContractVM[];
  organizations: OrgNode[];
  parties: PartyVM[];
  todos: TodoItem[];
  risks: RiskAlert[];
  stats: WorkbenchStats;
  trend: TrendPoint[];
  statusFacet: Facet[];
  source: DataSourceMeta;
}

/** 业务引擎演示数据：由引擎对合同主数据派生，页面直接消费计算结果 */
export interface EngineData {
  obligations: Obligation[];
  occurrences: ObligationOccurrence[];
  obligationStats: ObligationStats;
  renewals: RenewalProfile[];
  renewalDecisions: { profile: RenewalProfile; decision: RenewalDecision }[];
  renewalPipeline: RenewalPipelineItem[];
  playbook: PlaybookClause[];
  deviations: ClauseDeviation[];
  deviationPercent: number;
  topDeviationTitles: { title: string; count: number }[];
  approvalRoutes: { contractId: string; name: string; route: ApprovalRouteResult }[];
  matches: { contract: MatchDocument; others: MatchDocument[]; result: MatchResult }[];
  family: { members: FamilyMember[]; tree: FamilyNode[]; delta: number };
  audit: { events: AuditEvent[]; verified: boolean; brokenAt: number | null };
  kpis: ProfessionalKpis;
}

export interface ContractRepository {
  readonly source: DataSourceMeta;
  load(): Promise<ContractSnapshot>;
  listContracts(query?: ContractQuery): Promise<ContractVM[]>;
  getContract(id: string): Promise<ContractVM | null>;
  /** 详情 7 分区的数据源：主对象 + 全部子对象 */
  getContractDetail(id: string): Promise<ContractDetail | null>;
  listParties(keyword?: string): Promise<PartyVM[]>;
  listOrganizations(): Promise<OrgNode[]>;
  /** 集团主数据：范本、条款、印章、资质、信用、预警规则 */
  listTemplates(): Promise<Template[]>;
  listClauses(): Promise<Clause[]>;
  listSeals(): Promise<Seal[]>;
  listQualifications(partyId?: string): Promise<Qualification[]>;
  listCreditRecords(partyId?: string): Promise<CreditRecord[]>;
  listWarningRules(): Promise<WarningRule[]>;
  /** 业务引擎数据：义务/续签/偏差/审批/匹配/族谱/审计/KPI 的计算结果 */
  loadEngineData(): Promise<EngineData>;
}
