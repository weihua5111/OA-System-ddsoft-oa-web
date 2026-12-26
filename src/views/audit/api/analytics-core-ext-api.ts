/**
 * 20261225-chenweihua：FE-W06 数据审计（数据源 / 采集 / 治理 / 指标 / 模型 / 运行 / 疑点 / 监测 /
 * 预警 / 自助分析 / 数据安全）数据出口。
 * 演示态走 ../demo/ext/analytics-core 内存库（同步、无网络）；后台态走 /audit/v1/analytics/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/analytics-core';
import type {
  AccessLog,
  Alert,
  AnalysisDataset,
  Anomaly,
  AuditDoubt,
  AuditIndicator,
  AuditModel,
  AuditSource,
  CleanRule,
  CollectTask,
  DataStandard,
  ExportApproval,
  MaskRule,
  MasterAlign,
  ModelRun,
  MonitorScheme,
  QualityReport,
  SavedChart
} from '../demo/ext/analytics-core';
import type { PageData } from '../types';

registerNumericKeys([
  'rowCount',
  'hitCount',
  'suspectCount',
  'durationSec',
  'amount',
  'riskScore',
  'alignRate',
  'hitRate',
  'score',
  'triggerCount',
  'modelCount',
  'accuracy',
  'rows'
]);

export const analyticsCoreApi = {
  source: {
    page: (params: { keyword?: string; type?: string; status?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<AuditSource>>(
        () => demo.sourcePage(params),
        () => http<PageData<AuditSource>>({ url: `${BASE}/analytics/source/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<AuditSource>(
        () => demo.sourceDetail(id),
        () => http<AuditSource>({ url: `${BASE}/analytics/source/${id}`, method: 'get' })
      ),
    create: (cmd: Partial<AuditSource>) =>
      via<string>(
        () => demo.sourceCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/source/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<AuditSource>) =>
      via(
        () => demo.sourceUpdate(id, cmd),
        () => http({ url: `${BASE}/analytics/source/${id}/update`, method: 'post', data: cmd })
      ),
    testConnection: (id: string) =>
      via<{ ok: boolean; message: string }>(
        () => demo.sourceTestConnection(id),
        () => http<{ ok: boolean; message: string }>({ url: `${BASE}/analytics/source/${id}/test`, method: 'post' })
      ),
    toggle: (id: string) =>
      via(
        () => demo.sourceToggle(id),
        () => http({ url: `${BASE}/analytics/source/${id}/toggle`, method: 'post' })
      )
  },

  collect: {
    page: (params: { keyword?: string; status?: string; sourceId?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<CollectTask>>(
        () => demo.collectPage(params),
        () => http<PageData<CollectTask>>({ url: `${BASE}/analytics/collect/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<CollectTask>(
        () => demo.collectDetail(id),
        () => http<CollectTask>({ url: `${BASE}/analytics/collect/${id}`, method: 'get' })
      ),
    create: (cmd: Partial<CollectTask>) =>
      via<string>(
        () => demo.collectCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/collect/create`, method: 'post', data: cmd })
      ),
    runNow: (id: string) =>
      via(
        () => demo.collectRunNow(id),
        () => http({ url: `${BASE}/analytics/collect/${id}/run`, method: 'post' })
      ),
    retry: (id: string) =>
      via(
        () => demo.collectRetry(id),
        () => http({ url: `${BASE}/analytics/collect/${id}/retry`, method: 'post' })
      ),
    togglePause: (id: string) =>
      via(
        () => demo.collectTogglePause(id),
        () => http({ url: `${BASE}/analytics/collect/${id}/toggle-pause`, method: 'post' })
      )
  },

  governance: {
    standardPage: (params: { keyword?: string; status?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<DataStandard>>(
        () => demo.standardPage(params),
        () => http<PageData<DataStandard>>({ url: `${BASE}/analytics/governance/standard/page`, method: 'get', params })
      ),
    standardCreate: (cmd: Partial<DataStandard>) =>
      via<string>(
        () => demo.standardCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/governance/standard/create`, method: 'post', data: cmd })
      ),
    cleanRulePage: (params: { keyword?: string; status?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<CleanRule>>(
        () => demo.cleanRulePage(params),
        () => http<PageData<CleanRule>>({ url: `${BASE}/analytics/governance/clean-rule/page`, method: 'get', params })
      ),
    cleanRuleCreate: (cmd: Partial<CleanRule>) =>
      via<string>(
        () => demo.cleanRuleCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/governance/clean-rule/create`, method: 'post', data: cmd })
      ),
    executeClean: (id: string) =>
      via<{ hitRate: number; scanned: number }>(
        () => demo.cleanRuleExecute(id),
        () =>
          http<{ hitRate: number; scanned: number }>({
            url: `${BASE}/analytics/governance/clean-rule/${id}/execute`,
            method: 'post'
          })
      ),
    masterAlign: () =>
      via<MasterAlign[]>(
        () => demo.masterAlignList(),
        () => http<MasterAlign[]>({ url: `${BASE}/analytics/governance/master-align`, method: 'get' })
      ),
    qualityReport: () =>
      via<QualityReport>(
        () => demo.qualityReportGet(),
        () => http<QualityReport>({ url: `${BASE}/analytics/governance/quality-report`, method: 'get' })
      )
  },

  indicator: {
    page: (params: { keyword?: string; domain?: string; status?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<AuditIndicator>>(
        () => demo.indicatorPage(params),
        () => http<PageData<AuditIndicator>>({ url: `${BASE}/analytics/indicator/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<AuditIndicator>(
        () => demo.indicatorDetail(id),
        () => http<AuditIndicator>({ url: `${BASE}/analytics/indicator/${id}`, method: 'get' })
      ),
    create: (cmd: Partial<AuditIndicator>) =>
      via<string>(
        () => demo.indicatorCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/indicator/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<AuditIndicator>) =>
      via(
        () => demo.indicatorUpdate(id, cmd),
        () => http({ url: `${BASE}/analytics/indicator/${id}/update`, method: 'post', data: cmd })
      ),
    toggle: (id: string) =>
      via(
        () => demo.indicatorToggle(id),
        () => http({ url: `${BASE}/analytics/indicator/${id}/toggle`, method: 'post' })
      )
  },

  model: {
    list: () =>
      via<AuditModel[]>(
        () => demo.modelList(),
        () => http<AuditModel[]>({ url: `${BASE}/analytics/model/list`, method: 'get' })
      ),
    detail: (id: string) =>
      via<AuditModel>(
        () => demo.modelDetail(id),
        () => http<AuditModel>({ url: `${BASE}/analytics/model/${id}`, method: 'get' })
      ),
    create: (cmd: Partial<AuditModel>) =>
      via<string>(
        () => demo.modelCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/model/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<AuditModel>) =>
      via(
        () => demo.modelUpdate(id, cmd),
        () => http({ url: `${BASE}/analytics/model/${id}/update`, method: 'post', data: cmd })
      ),
    saveDraft: (id: string) =>
      via(
        () => demo.modelSaveDraft(id),
        () => http({ url: `${BASE}/analytics/model/${id}/save-draft`, method: 'post' })
      ),
    backtest: (id: string) =>
      via<{ hitCount: number; accuracy: number }>(
        () => demo.modelBacktest(id),
        () =>
          http<{ hitCount: number; accuracy: number }>({
            url: `${BASE}/analytics/model/${id}/backtest`,
            method: 'post'
          })
      ),
    publish: (id: string) =>
      via(
        () => demo.modelPublish(id),
        () => http({ url: `${BASE}/analytics/model/${id}/publish`, method: 'post' })
      )
  },

  run: {
    page: (params: { keyword?: string; status?: string; modelId?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<ModelRun>>(
        () => demo.runPage(params),
        () => http<PageData<ModelRun>>({ url: `${BASE}/analytics/run/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<ModelRun>(
        () => demo.runDetail(id),
        () => http<ModelRun>({ url: `${BASE}/analytics/run/${id}`, method: 'get' })
      ),
    start: (cmd: { modelId: string; runMode: ModelRun['runMode']; paramSummary: string }) =>
      via<string>(
        () => demo.runStart(cmd),
        () => http<string>({ url: `${BASE}/analytics/run/start`, method: 'post', data: cmd })
      )
  },

  doubt: {
    page: (params: { keyword?: string; status?: string; modelName?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<AuditDoubt>>(
        () => demo.doubtPage(params),
        () => http<PageData<AuditDoubt>>({ url: `${BASE}/analytics/doubt/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<AuditDoubt>(
        () => demo.doubtDetail(id),
        () => http<AuditDoubt>({ url: `${BASE}/analytics/doubt/${id}`, method: 'get' })
      ),
    dispatch: (id: string, assignee: string) =>
      via(
        () => demo.doubtDispatch(id, assignee),
        () => http({ url: `${BASE}/analytics/doubt/${id}/dispatch`, method: 'post', data: { assignee } })
      ),
    feedback: (id: string, note: string) =>
      via(
        () => demo.doubtFeedback(id, note),
        () => http({ url: `${BASE}/analytics/doubt/${id}/feedback`, method: 'post', data: { note } })
      ),
    toIssue: (id: string) =>
      via<string>(
        () => demo.doubtToIssue(id),
        () => http<string>({ url: `${BASE}/analytics/doubt/${id}/to-issue`, method: 'post' })
      ),
    toClue: (id: string) =>
      via<string>(
        () => demo.doubtToClue(id),
        () => http<string>({ url: `${BASE}/analytics/doubt/${id}/to-clue`, method: 'post' })
      ),
    close: (id: string) =>
      via(
        () => demo.doubtClose(id),
        () => http({ url: `${BASE}/analytics/doubt/${id}/close`, method: 'post' })
      )
  },

  monitor: {
    page: (params: { keyword?: string; enabled?: boolean | null; pageNum?: number; pageSize?: number }) =>
      via<PageData<MonitorScheme>>(
        () => demo.monitorPage(params),
        () => http<PageData<MonitorScheme>>({ url: `${BASE}/analytics/monitor/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<MonitorScheme>(
        () => demo.monitorDetail(id),
        () => http<MonitorScheme>({ url: `${BASE}/analytics/monitor/${id}`, method: 'get' })
      ),
    create: (cmd: Partial<MonitorScheme>) =>
      via<string>(
        () => demo.monitorCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/monitor/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<MonitorScheme>) =>
      via(
        () => demo.monitorUpdate(id, cmd),
        () => http({ url: `${BASE}/analytics/monitor/${id}/update`, method: 'post', data: cmd })
      ),
    toggle: (id: string) =>
      via(
        () => demo.monitorToggle(id),
        () => http({ url: `${BASE}/analytics/monitor/${id}/toggle`, method: 'post' })
      )
  },

  alert: {
    page: (params: { keyword?: string; level?: string; status?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<Alert>>(
        () => demo.alertPage(params),
        () => http<PageData<Alert>>({ url: `${BASE}/analytics/alert/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via<Alert>(
        () => demo.alertDetail(id),
        () => http<Alert>({ url: `${BASE}/analytics/alert/${id}`, method: 'get' })
      ),
    dispose: (id: string, note: string) =>
      via(
        () => demo.alertDispose(id, note),
        () => http({ url: `${BASE}/analytics/alert/${id}/dispose`, method: 'post', data: { note } })
      ),
    ignore: (id: string, reason: string) =>
      via(
        () => demo.alertIgnore(id, reason),
        () => http({ url: `${BASE}/analytics/alert/${id}/ignore`, method: 'post', data: { reason } })
      )
  },

  analysis: {
    datasets: () =>
      via<AnalysisDataset[]>(
        () => demo.analysisDatasets(),
        () => http<AnalysisDataset[]>({ url: `${BASE}/analytics/analysis/datasets`, method: 'get' })
      ),
    saved: () =>
      via<SavedChart[]>(
        () => demo.savedCharts(),
        () => http<SavedChart[]>({ url: `${BASE}/analytics/analysis/saved`, method: 'get' })
      ),
    saveChart: (cmd: Partial<SavedChart>) =>
      via<string>(
        () => demo.saveChart(cmd),
        () => http<string>({ url: `${BASE}/analytics/analysis/save-chart`, method: 'post', data: cmd })
      )
  },

  security: {
    maskRules: () =>
      via<MaskRule[]>(
        () => demo.maskRuleList(),
        () => http<MaskRule[]>({ url: `${BASE}/analytics/security/mask-rule/list`, method: 'get' })
      ),
    maskRuleCreate: (cmd: Partial<MaskRule>) =>
      via<string>(
        () => demo.maskRuleCreate(cmd),
        () => http<string>({ url: `${BASE}/analytics/security/mask-rule/create`, method: 'post', data: cmd })
      ),
    exportPage: (params: { keyword?: string; status?: string; pageNum?: number; pageSize?: number }) =>
      via<PageData<ExportApproval>>(
        () => demo.exportApprovalPage(params),
        () => http<PageData<ExportApproval>>({ url: `${BASE}/analytics/security/export/page`, method: 'get', params })
      ),
    approve: (id: string) =>
      via(
        () => demo.exportApprove(id),
        () => http({ url: `${BASE}/analytics/security/export/${id}/approve`, method: 'post' })
      ),
    reject: (id: string) =>
      via(
        () => demo.exportReject(id),
        () => http({ url: `${BASE}/analytics/security/export/${id}/reject`, method: 'post' })
      ),
    accessLogs: () =>
      via<AccessLog[]>(
        () => demo.accessLogList(),
        () => http<AccessLog[]>({ url: `${BASE}/analytics/security/access-log/list`, method: 'get' })
      ),
    anomalies: () =>
      via<Anomaly[]>(
        () => demo.anomalyList(),
        () => http<Anomaly[]>({ url: `${BASE}/analytics/security/anomaly/list`, method: 'get' })
      ),
    resolveAnomaly: (id: string) =>
      via(
        () => demo.anomalyResolve(id),
        () => http({ url: `${BASE}/analytics/security/anomaly/${id}/resolve`, method: 'post' })
      )
  }
};

export default analyticsCoreApi;
