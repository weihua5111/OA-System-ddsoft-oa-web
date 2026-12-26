/**
 * AI 治理中心数据装载。20261225-chenweihua：各来源独立降级，
 * 单一端点无权限或失败只记录告警，不阻断其余治理面板渲染。
 */
import { onMounted, ref } from 'vue';
import {
  fetchAclRules,
  fetchAgents,
  fetchCapabilities,
  fetchDashboard,
  fetchSkills,
  fetchUsage
} from '@/service/api/ai';
import { fetchGovernanceSources } from '@/service/api/ai-center';
import type { AiAclRule, AiAgent, AiDashboardData, AiSkill, AiTool, AiUsage } from '@/types/api/ai';
import type {
  AiCenterActionManifest,
  AiCenterActionStats,
  AiCenterMeshAgent,
  AiCenterOntologyItem,
  AiCenterSourceWarning
} from '@/types/api/ai-center';

export function useCenterData() {
  const loading = ref(true);
  const dashboard = ref<AiDashboardData | null>(null);
  const usage = ref<AiUsage | null>(null);
  const capabilities = ref<AiTool[]>([]);
  const aclRules = ref<AiAclRule[]>([]);
  const agents = ref<AiAgent[]>([]);
  const skills = ref<AiSkill[]>([]);
  const actions = ref<AiCenterActionManifest[]>([]);
  const stats = ref<AiCenterActionStats | null>(null);
  const ontology = ref<AiCenterOntologyItem[]>([]);
  const meshAgents = ref<AiCenterMeshAgent[]>([]);
  const warnings = ref<AiCenterSourceWarning[]>([]);

  function messageOf(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;
    return '数据源不可用';
  }

  async function load(): Promise<void> {
    loading.value = true;
    const next: AiCenterSourceWarning[] = [];
    const [dashboardRes, usageRes, capabilityRes, aclRes, agentRes, skillRes, govRes] = await Promise.allSettled([
      fetchDashboard(),
      fetchUsage(),
      fetchCapabilities(),
      fetchAclRules(),
      fetchAgents(),
      fetchSkills(),
      fetchGovernanceSources()
    ]);

    if (dashboardRes.status === 'fulfilled') dashboard.value = dashboardRes.value;
    else next.push({ source: '运行概览', message: messageOf(dashboardRes.reason) });

    if (usageRes.status === 'fulfilled') usage.value = usageRes.value;
    else next.push({ source: '用量统计', message: messageOf(usageRes.reason) });

    if (capabilityRes.status === 'fulfilled') capabilities.value = capabilityRes.value ?? [];
    else next.push({ source: '能力目录', message: messageOf(capabilityRes.reason) });

    if (aclRes.status === 'fulfilled') aclRules.value = aclRes.value ?? [];
    else next.push({ source: '调用权限', message: messageOf(aclRes.reason) });

    if (agentRes.status === 'fulfilled') agents.value = agentRes.value ?? [];
    else next.push({ source: '智能体', message: messageOf(agentRes.reason) });

    if (skillRes.status === 'fulfilled') skills.value = skillRes.value ?? [];
    else next.push({ source: '技能库', message: messageOf(skillRes.reason) });

    if (govRes.status === 'fulfilled') {
      actions.value = govRes.value.manifests;
      stats.value = govRes.value.stats;
      ontology.value = govRes.value.ontology;
      meshAgents.value = govRes.value.meshAgents;
      govRes.value.errors.forEach(message => next.push({ source: '治理契约', message }));
    } else {
      next.push({ source: '治理契约', message: messageOf(govRes.reason) });
    }

    warnings.value = next;
    loading.value = false;
  }

  onMounted(load);

  return {
    loading,
    dashboard,
    usage,
    capabilities,
    aclRules,
    agents,
    skills,
    actions,
    stats,
    ontology,
    meshAgents,
    warnings,
    reload: load
  };
}
