/**
 * AI 治理中心接口：只消费既有后端契约（/action、/ontology/registry、/agent-mesh）。
 * 20261225-chenweihua：这些端点受 system:config:list 保护，调用方须对无权限做降级；
 * 统一经 fetchGovernanceSources 汇总，单一来源失败不拖垮整个治理面板。
 */
import { request } from '@/service/request';
import type {
  AiCenterActionManifest,
  AiCenterActionManifestPage,
  AiCenterActionStats,
  AiCenterMeshAgent,
  AiCenterOntologyItem,
  AiGovernanceDomain,
  AiGovernanceDomainDraft,
  AiGovernanceScene,
  AiGovernanceSceneDraft
} from '@/types/api/ai-center';

async function call<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const res = await request<T>({ url, method: 'get', params });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

async function send<T>(method: 'post' | 'put', url: string, data: unknown): Promise<T> {
  const res = await request<T>({ url, method, data });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

export interface GovernanceSourceResult {
  manifests: AiCenterActionManifest[];
  stats: AiCenterActionStats | null;
  ontology: AiCenterOntologyItem[];
  meshAgents: AiCenterMeshAgent[];
  errors: string[];
}

export const fetchActionManifests = (params?: { agentAllowed?: string; risk?: string; capabilityType?: string }) =>
  call<AiCenterActionManifestPage>('/action/manifest', params);

export const fetchActionStats = () => call<AiCenterActionStats>('/action/stats');

export const fetchOntologyRegistry = (params?: { kind?: string; status?: string }) =>
  call<AiCenterOntologyItem[]>('/ontology/registry', params);

export const fetchMeshAgents = () => call<AiCenterMeshAgent[]>('/agent-mesh/agents');

export async function fetchGovernanceSources(): Promise<GovernanceSourceResult> {
  const [manifestRes, statsRes, ontologyRes, meshRes] = await Promise.allSettled([
    fetchActionManifests(),
    fetchActionStats(),
    fetchOntologyRegistry(),
    fetchMeshAgents()
  ]);
  const errors: string[] = [];
  const manifests = manifestRes.status === 'fulfilled' ? (manifestRes.value.actions ?? []) : [];
  if (manifestRes.status === 'rejected') errors.push(`Action 契约目录不可用：${reasonText(manifestRes.reason)}`);
  const stats = statsRes.status === 'fulfilled' ? statsRes.value : null;
  if (statsRes.status === 'rejected') errors.push(`Action 网关统计不可用：${reasonText(statsRes.reason)}`);
  const ontology = ontologyRes.status === 'fulfilled' ? (ontologyRes.value ?? []) : [];
  if (ontologyRes.status === 'rejected') errors.push(`语义资产注册表不可用：${reasonText(ontologyRes.reason)}`);
  const meshAgents = meshRes.status === 'fulfilled' ? (meshRes.value ?? []) : [];
  if (meshRes.status === 'rejected') errors.push(`Agent Mesh 注册表不可用：${reasonText(meshRes.reason)}`);
  return { manifests, stats, ontology, meshAgents, errors };
}

function reasonText(reason: unknown): string {
  if (reason instanceof Error && reason.message) return reason.message;
  return '数据源不可用';
}

// ---- 治理台账（人工维护）：接入域登记 / FDE 场景台账 ----
// 20261226-chenweihua：读取复用 ai:overview:list，写入分别要求 ai:registry:edit / ai:fde:edit。

export const fetchGovernanceDomains = (params?: { stage?: string; keyword?: string }) =>
  call<AiGovernanceDomain[]>('/ai/governance/domains', params);

export const createGovernanceDomain = (payload: AiGovernanceDomainDraft) =>
  send<AiGovernanceDomain>('post', '/ai/governance/domains', payload);

export const updateGovernanceDomain = (domainCode: string, payload: Partial<AiGovernanceDomainDraft>) =>
  send<AiGovernanceDomain>('put', `/ai/governance/domains/${encodeURIComponent(domainCode)}`, payload);

export const fetchGovernanceScenes = (params?: { domainCode?: string; stage?: string; keyword?: string }) =>
  call<AiGovernanceScene[]>('/ai/governance/scenes', params);

export const createGovernanceScene = (payload: AiGovernanceSceneDraft) =>
  send<AiGovernanceScene>('post', '/ai/governance/scenes', payload);

export const updateGovernanceScene = (sceneCode: string, payload: Partial<AiGovernanceSceneDraft>) =>
  send<AiGovernanceScene>('put', `/ai/governance/scenes/${encodeURIComponent(sceneCode)}`, payload);
