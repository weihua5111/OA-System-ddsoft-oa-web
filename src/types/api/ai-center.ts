/**
 * AI 治理中心 DTO（治理总览 / 系统接入台账 / FDE 场景回流）。
 * 20261225-chenweihua：仅描述既有后端契约（/action/manifest、/action/stats、
 * /ontology/registry、/agent-mesh/agents）的响应形状，前端不复制后端业务规则。
 */

export interface AiCenterActionManifest {
  action: string;
  version: string;
  display_name?: string;
  business_definition?: string;
  capability_type?: string;
  risk?: string;
  agent_allowed?: boolean;
  requires_confirmation?: boolean;
  requires_human_approval?: boolean;
  permissions?: string[];
  object_type?: string;
}

export interface AiCenterActionManifestPage {
  total: number;
  sourceOfTruth: string;
  actions: AiCenterActionManifest[];
}

export interface AiCenterActionStats {
  calls: number;
  replays: number;
  denied: number;
  avgGatewayOverheadMs: number;
  budgetOverheadRatio: number;
  specManifestCount: number;
}

export interface AiCenterOntologyItem {
  definitionId: number | string;
  kind: string;
  code: string;
  version: string;
  displayName: string;
  status: string;
  checksum?: string;
  createdAt?: string;
  activatedAt?: string;
}

export interface AiCenterMeshAgent {
  agentId: number | string;
  code: string;
  name: string;
  capabilities: string[];
  permissions: string[];
  owner?: string;
  status: string;
  version?: string;
}

export interface AiCenterSourceWarning {
  source: string;
  message: string;
}

/**
 * 治理台账人工维护契约（/ai/governance/domains、/ai/governance/scenes）。
 * 20261226-chenweihua：仅承载人工元数据（责任归属、阶段、风险上限、绑定关系），
 * 运行指标仍由 /action/stats、/workai/admin/usage 等既有契约派生，不在本组 DTO 内。
 */
export interface AiGovernanceDomain {
  registryId: number;
  domainCode: string;
  systemName: string;
  deptName: string;
  bizOwner: string;
  techOwner: string;
  stage: string;
  maxRisk: string;
  accessModes: string[];
  dataScope: string;
  sensitiveLevel: string;
  allowExternal: boolean;
  qpsLimit: number | null;
  dailyQuota: number | null;
  effectiveFrom: string;
  effectiveTo: string;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

export type AiGovernanceDomainDraft = Omit<AiGovernanceDomain, 'registryId' | 'createdAt' | 'updatedAt'>;

export interface AiGovernanceScene {
  sceneId: number;
  sceneCode: string;
  sceneName: string;
  description: string;
  domainCode: string;
  stage: string;
  agentCode: string;
  agentVersion: string;
  assetRefs: string[];
  fdeOwner: string;
  bizOwner: string;
  pilotScope: string;
  requiresApproval: boolean;
  targetCalls: number | null;
  targetSuccessRate: number | null;
  publishedAt: string;
  remark: string;
  createdAt: string;
  updatedAt: string;
}

export type AiGovernanceSceneDraft = Omit<AiGovernanceScene, 'sceneId' | 'publishedAt' | 'createdAt' | 'updatedAt'>;
