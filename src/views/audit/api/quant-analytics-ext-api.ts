/**
 * 20261225-chenweihua：FE-W29-03/06 量化分析（企业健康度 / 企业风险画像 / 流程挖掘 / 审计模型运算中心）数据出口。
 * 演示态走 ../demo/ext/quant-analytics 内存库（同步、无网络）；后台态走 /audit/v1/quant/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/quant-analytics';
import type {
  AuditModel,
  DeviationSeverity,
  DeviationStatus,
  HealthDimension,
  HealthGrade,
  HealthUnit,
  MiningBottleneck,
  MiningConsistency,
  MiningDeviation,
  MiningEdge,
  MiningLog,
  MiningNode,
  ModelHit,
  ModelIssue,
  ModelRun,
  ProfileOrg,
  ProfileSnapshot
} from '../demo/ext/quant-analytics';
import type { PageData } from '../types';

registerNumericKeys([
  'weight',
  'totalScore',
  'score',
  'freq',
  'avgDurationMin',
  'waitDurationMin',
  'caseCount',
  'eventCount',
  'hitCount',
  'durationSec',
  'amount',
  'fitness',
  'precision',
  'sampleCount',
  'rank',
  'delta'
]);

export const quantAnalyticsApi = {
  health: {
    dimensions: () =>
      via<HealthDimension[]>(
        () => demo.healthDimensions(),
        () => http<HealthDimension[]>({ url: `${BASE}/quant/health/dimensions`, method: 'get' })
      ),
    weightSummary: () =>
      via<{ total: number; dimensions: HealthDimension[] }>(
        () => demo.healthWeightSummary(),
        () => http({ url: `${BASE}/quant/health/weight-summary`, method: 'get' })
      ),
    saveWeights: (weights: Array<{ code: string; weight: number }>) =>
      via(
        () => demo.saveHealthWeightConfig(weights),
        () => http({ url: `${BASE}/quant/health/weights`, method: 'post', data: weights })
      ),
    overview: () =>
      via(
        () => demo.healthOverview(),
        () => http({ url: `${BASE}/quant/health/overview`, method: 'get' })
      ),
    unitPage: (params: { keyword?: string; grade?: HealthGrade | null; pageNum?: number; pageSize?: number }) =>
      via<PageData<HealthUnit>>(
        () => demo.healthUnitPage(params),
        () => http<PageData<HealthUnit>>({ url: `${BASE}/quant/health/unit/page`, method: 'get', params })
      ),
    unitDetail: (id: string) =>
      via<HealthUnit>(
        () => demo.healthUnitDetail(id),
        () => http<HealthUnit>({ url: `${BASE}/quant/health/unit/${id}`, method: 'get' })
      )
  },

  profile: {
    orgs: () =>
      via<ProfileOrg[]>(
        () => demo.profileOrgs(),
        () => http<ProfileOrg[]>({ url: `${BASE}/quant/profile/orgs`, method: 'get' })
      ),
    periods: () =>
      via<string[]>(
        () => demo.profilePeriods(),
        () => http<string[]>({ url: `${BASE}/quant/profile/periods`, method: 'get' })
      ),
    snapshot: (orgId: string, period: string) =>
      via<ProfileSnapshot>(
        () => demo.profileSnapshot(orgId, period),
        () => http<ProfileSnapshot>({ url: `${BASE}/quant/profile/snapshot`, method: 'get', params: { orgId, period } })
      ),
    compare: (orgId: string, periodA: string, periodB: string) =>
      via(
        () => demo.profileCompare(orgId, periodA, periodB),
        () => http({ url: `${BASE}/quant/profile/compare`, method: 'get', params: { orgId, periodA, periodB } })
      )
  },

  mining: {
    logs: () =>
      via<MiningLog[]>(
        () => demo.miningLogs(),
        () => http<MiningLog[]>({ url: `${BASE}/quant/mining/logs`, method: 'get' })
      ),
    discover: () =>
      via<{ nodes: MiningNode[]; edges: MiningEdge[] }>(
        () => demo.miningDiscover(),
        () =>
          http<{ nodes: MiningNode[]; edges: MiningEdge[] }>({ url: `${BASE}/quant/mining/discover`, method: 'get' })
      ),
    consistency: () =>
      via<MiningConsistency>(
        () => demo.miningConsistency(),
        () => http<MiningConsistency>({ url: `${BASE}/quant/mining/consistency`, method: 'get' })
      ),
    deviations: (params: {
      keyword?: string;
      severity?: DeviationSeverity | null;
      status?: DeviationStatus | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via<PageData<MiningDeviation>>(
        () => demo.miningDeviationPage(params),
        () => http<PageData<MiningDeviation>>({ url: `${BASE}/quant/mining/deviation/page`, method: 'get', params })
      ),
    bottlenecks: () =>
      via<MiningBottleneck[]>(
        () => demo.miningBottlenecks(),
        () => http<MiningBottleneck[]>({ url: `${BASE}/quant/mining/bottleneck`, method: 'get' })
      ),
    importLog: () =>
      via<{ id: string; name: string; caseCount: number; eventCount: number; importedAt: string }>(
        () => demo.miningImportLog(),
        () => http({ url: `${BASE}/quant/mining/log/import`, method: 'post' })
      ),
    flagToIssue: (id: string) =>
      via<ModelIssue>(
        () => demo.miningFlagToIssue(id),
        () => http<ModelIssue>({ url: `${BASE}/quant/mining/deviation/${id}/flag`, method: 'post' })
      )
  },

  model: {
    models: () =>
      via<AuditModel[]>(
        () => demo.auditModels(),
        () => http<AuditModel[]>({ url: `${BASE}/quant/model/models`, method: 'get' })
      ),
    runs: (modelId?: string) =>
      via<ModelRun[]>(
        () => demo.modelRuns(modelId),
        () => http<ModelRun[]>({ url: `${BASE}/quant/model/runs`, method: 'get', params: { modelId } })
      ),
    hits: (runId: string) =>
      via<ModelHit[]>(
        () => demo.modelHits(runId),
        () => http<ModelHit[]>({ url: `${BASE}/quant/model/run/${runId}/hits`, method: 'get' })
      ),
    issues: () =>
      via<ModelIssue[]>(
        () => demo.modelIssues(),
        () => http<ModelIssue[]>({ url: `${BASE}/quant/model/issues`, method: 'get' })
      ),
    run: (modelId: string) =>
      via<ModelRun>(
        () => demo.runModel(modelId),
        () => http<ModelRun>({ url: `${BASE}/quant/model/run`, method: 'post', data: { modelId } })
      ),
    flagToIssue: (hitId: string) =>
      via<ModelIssue>(
        () => demo.modelHitFlagToIssue(hitId),
        () => http<ModelIssue>({ url: `${BASE}/quant/model/hit/${hitId}/flag`, method: 'post' })
      )
  }
};

export default quantAnalyticsApi;
