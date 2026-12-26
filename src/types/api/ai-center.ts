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
