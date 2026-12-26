/**
 * 20261225-chenweihua：W26 标准库（业务领域树 / 内控手册条目库 / 四级风险地图）前端类型。
 * 与后端契约 docs/audit/contracts/w26-std.md 字段一一对应；演示内存库与后台接口共用同一套形状。
 */

/** 业务领域节点状态 */
export type BizDomainStatus = 'ENABLE' | 'DISABLE';

/** 手册 / 条目状态：草稿 → 审核中 → 已发布 → 已废止 */
export type StdHandbookStatus = 'DRAFT' | 'REVIEWING' | 'PUBLISHED' | 'OBSOLETE';

/** 风险地图节点状态 */
export type RiskMapStatus = 'DRAFT' | 'ACTIVE' | 'OBSOLETE';

/** 条目外部关联类型 */
export type StdRelType = 'POLICY' | 'CONTROL' | 'COMPLIANCE' | 'RISK';

/** 风险来源 */
export type RiskSourceType = 'POLICY' | 'DIVISION' | 'DEFECT' | 'HANDBOOK' | 'RISK_LIST' | 'UNIT_SUPPLEMENT' | 'OTHER';

/** 业务领域树节点（契约 1.1） */
export interface BizDomainNode {
  id: string;
  code: string;
  name: string;
  parentId: string;
  path: string;
  level: number;
  sort: number;
  status: BizDomainStatus;
  remark?: string | null;
  domainOwnerId?: string | null;
  domainOwnerName?: string | null;
  itemCount: number;
  handbookCount: number;
  children: BizDomainNode[];
}

/** 业务领域新增 / 修改请求体（契约 1.3 / 1.4） */
export interface BizDomainCmd {
  code?: string;
  name: string;
  parentId?: string;
  sort?: number;
  domainOwnerId?: string | null;
  domainOwnerName?: string | null;
  remark?: string;
}

/** 内控手册版本（契约 2.1） */
export interface StdHandbook {
  id: string;
  year: number;
  versionNo: number;
  title: string;
  status: StdHandbookStatus;
  publishedAt?: string | null;
  signoffJson?: string | null;
  snapshotHash?: string | null;
  remark?: string | null;
}

/** 手册条目（契约 2.2） */
export interface StdHandbookItem {
  id: string;
  handbookId: string;
  serialNo: string;
  bizNodeId: string;
  bizNodeName: string;
  bizPath: string;
  level1Biz: string;
  level2Biz: string;
  bizItemName: string;
  policyRuleText: string;
  icGuidelineText: string;
  complianceText: string;
  riskCategoryText: string;
  hiddenPartText: string;
  requirementText: string;
  keyControlFlag: number;
  sourceType: string;
  status: StdHandbookStatus;
  snapshotHash?: string | null;
  sort: number;
}

/** 条目外部关联（契约 2.3 rels） */
export interface StdHandbookRel {
  id: string;
  itemId: string;
  relType: StdRelType;
  relId?: string | null;
  relCode?: string | null;
  relName?: string | null;
}

/** 条目详情（契约 2.3：条目字段 + rels） */
export interface StdHandbookItemDetail extends StdHandbookItem {
  rels: StdHandbookRel[];
}

/** 条目新增 / 修改请求体（契约 2.5） */
export interface StdHandbookItemCmd {
  handbookId?: string;
  bizNodeId: string;
  level1Biz: string;
  level2Biz: string;
  bizItemName: string;
  policyRuleText: string;
  icGuidelineText: string;
  complianceText: string;
  riskCategoryText: string;
  hiddenPartText?: string;
  requirementText: string;
  keyControlFlag?: number;
  rels?: Array<{ relType: StdRelType; relId?: string | null; relCode?: string | null; relName?: string | null }>;
}

/** 条目发布前缺失项（契约 2.9 missing） */
export interface PublishMissingItem {
  serialNo: string;
  bizItemName: string;
  reasons: string[];
}

/** 手册发布结果（契约 2.9） */
export interface PublishResult {
  handbookId: string;
  published: boolean;
  totalItems: number;
  missingCount: number;
  snapshotHash?: string | null;
  missing: PublishMissingItem[];
}

/** 风险地图节点（契约 3.1） */
export interface RiskMapNode {
  id: string;
  code: string;
  name: string;
  parentId: string;
  path: string;
  level: number;
  sourceType: RiskSourceType;
  sourceRaw?: string | null;
  bizNodeId?: string | null;
  description?: string | null;
  riskId?: string | null;
  status: RiskMapStatus;
  sort: number;
  remark?: string | null;
  children: RiskMapNode[];
}

/** 风险地图新增 / 修改请求体（契约 3.3 / 3.4） */
export interface RiskMapCmd {
  code?: string;
  name: string;
  parentId?: string;
  sourceType?: RiskSourceType;
  sourceRaw?: string;
  bizNodeId?: string | null;
  description?: string;
  remark?: string;
  sort?: number;
}

/** 纳入风险库单条结果（契约 3.8） */
export interface SyncRiskResult {
  nodeId: string;
  riskId: string;
  riskCode: string;
  created: boolean;
}

/** 批量纳入风险库结果（契约 3.9） */
export interface BatchSyncResult {
  total: number;
  success: number;
  skipped: number;
  items: SyncRiskResult[];
}

/** 条目分页查询参数（契约 2.2） */
export interface HandbookItemQuery {
  handbookId?: string;
  bizNodeId?: string;
  includeChildren?: boolean;
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 业务领域树查询参数（契约 1.1） */
export interface BizDomainTreeQuery {
  parentId?: string;
  level?: number;
  keyword?: string;
  status?: string;
}

/** 风险地图树查询参数（契约 3.1） */
export interface RiskMapTreeQuery {
  sourceType?: string;
  status?: string;
  bizNodeId?: string;
  keyword?: string;
  level?: number;
}
