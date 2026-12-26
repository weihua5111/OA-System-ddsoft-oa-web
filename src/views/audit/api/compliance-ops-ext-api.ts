/**
 * 20261225-chenweihua：FE-W16 合规运营（检查 / 案件 / 处罚 / 举报 / 制度 / 培训 / 评估 / 报告）数据出口。
 * 演示态走 ../demo/ext/compliance-ops 内存库（同步、无网络）；后台态走 /audit/v1/compliance/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/compliance-ops';
import type {
  AssessCreateCmd,
  AssessLevel,
  AssessQuery,
  CaseCreateCmd,
  CaseQuery,
  CheckCreateCmd,
  CheckQuery,
  ComplianceAssess,
  ComplianceCase,
  ComplianceCheck,
  ComplianceManual,
  CompliancePenalty,
  ComplianceReport,
  ComplianceTraining,
  ManualCreateCmd,
  ManualQuery,
  PenaltyCreateCmd,
  PenaltyExecStatus,
  PenaltyQuery,
  ReportCreateCmd,
  ReportQuery,
  TrainingCreateCmd,
  TrainingQuery,
  Whistle,
  WhistleCreateCmd,
  WhistleQuery
} from '../demo/ext/compliance-ops';

registerNumericKeys([
  'progress',
  'issueCount',
  'amount',
  'expectedCount',
  'attendedCount',
  'likelihood',
  'impact',
  'year',
  'total'
]);

const base = `${BASE}/compliance`;

export const complianceOpsApi = {
  check: {
    page: (query: CheckQuery) =>
      via(
        () => demo.checkPage(query),
        () =>
          http<{ rows: ComplianceCheck[]; total: number }>({ url: `${base}/check/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.checkDetail(id),
        () => http<ComplianceCheck>({ url: `${base}/check/${id}`, method: 'get' })
      ),
    create: (cmd: CheckCreateCmd) =>
      via(
        () => demo.checkCreate(cmd),
        () => http<string>({ url: `${base}/check/create`, method: 'post', data: cmd })
      ),
    addFinding: (
      id: string,
      cmd: {
        title: string;
        level: 'MINOR' | 'GENERAL' | 'MAJOR';
        source: 'LEAD' | 'CASE';
        refCode: string;
        note: string;
      }
    ) =>
      via(
        () => demo.checkAddFinding(id, cmd),
        () => http({ url: `${base}/check/${id}/finding`, method: 'post', data: cmd })
      ),
    close: (id: string) =>
      via(
        () => demo.checkClose(id),
        () => http({ url: `${base}/check/${id}/close`, method: 'post' })
      )
  },

  case: {
    page: (query: CaseQuery) =>
      via(
        () => demo.casePage(query),
        () =>
          http<{ rows: ComplianceCase[]; total: number }>({ url: `${base}/case/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.caseDetail(id),
        () => http<ComplianceCase>({ url: `${base}/case/${id}`, method: 'get' })
      ),
    create: (cmd: CaseCreateCmd) =>
      via(
        () => demo.caseCreate(cmd),
        () => http<string>({ url: `${base}/case/create`, method: 'post', data: cmd })
      ),
    advance: (id: string, note: string) =>
      via(
        () => demo.caseAdvance(id, note),
        () => http({ url: `${base}/case/${id}/advance`, method: 'post', data: { note } })
      ),
    close: (id: string, note: string) =>
      via(
        () => demo.caseClose(id, note),
        () => http({ url: `${base}/case/${id}/close`, method: 'post', data: { note } })
      ),
    transfer: (id: string, note: string) =>
      via(
        () => demo.caseTransfer(id, note),
        () => http({ url: `${base}/case/${id}/transfer`, method: 'post', data: { note } })
      )
  },

  penalty: {
    page: (query: PenaltyQuery) =>
      via(
        () => demo.penaltyPage(query),
        () =>
          http<{ rows: CompliancePenalty[]; total: number }>({
            url: `${base}/penalty/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.penaltyDetail(id),
        () => http<CompliancePenalty>({ url: `${base}/penalty/${id}`, method: 'get' })
      ),
    stats: () =>
      via(
        () => demo.penaltyStats(),
        () =>
          http<{ total: number; pending: number; executing: number; done: number; appealed: number }>({
            url: `${base}/penalty/stats`,
            method: 'get'
          })
      ),
    create: (cmd: PenaltyCreateCmd) =>
      via(
        () => demo.penaltyCreate(cmd),
        () => http<string>({ url: `${base}/penalty/create`, method: 'post', data: cmd })
      ),
    execute: (id: string, execStatus: PenaltyExecStatus) =>
      via(
        () => demo.penaltyExecute(id, execStatus),
        () => http({ url: `${base}/penalty/${id}/execute`, method: 'post', data: { execStatus } })
      ),
    appeal: (id: string) =>
      via(
        () => demo.penaltyAppeal(id),
        () => http({ url: `${base}/penalty/${id}/appeal`, method: 'post' })
      )
  },

  whistle: {
    page: (query: WhistleQuery) =>
      via(
        () => demo.whistlePage(query),
        () => http<{ rows: Whistle[]; total: number }>({ url: `${base}/whistle/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.whistleDetail(id),
        () => http<Whistle>({ url: `${base}/whistle/${id}`, method: 'get' })
      ),
    create: (cmd: WhistleCreateCmd) =>
      via(
        () => demo.whistleCreate(cmd),
        () => http<string>({ url: `${base}/whistle/create`, method: 'post', data: cmd })
      ),
    accept: (id: string, dept: string) =>
      via(
        () => demo.whistleAccept(id, dept),
        () => http({ url: `${base}/whistle/${id}/accept`, method: 'post', data: { dept } })
      ),
    reject: (id: string, note: string) =>
      via(
        () => demo.whistleReject(id, note),
        () => http({ url: `${base}/whistle/${id}/reject`, method: 'post', data: { note } })
      ),
    transfer: (id: string, summary: string) =>
      via(
        () => demo.whistleTransfer(id, summary),
        () => http<string>({ url: `${base}/whistle/${id}/transfer`, method: 'post', data: { summary } })
      )
  },

  manual: {
    page: (query: ManualQuery) =>
      via(
        () => demo.manualPage(query),
        () =>
          http<{ rows: ComplianceManual[]; total: number }>({
            url: `${base}/manual/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.manualDetail(id),
        () => http<ComplianceManual>({ url: `${base}/manual/${id}`, method: 'get' })
      ),
    create: (cmd: ManualCreateCmd) =>
      via(
        () => demo.manualCreate(cmd),
        () => http<string>({ url: `${base}/manual/create`, method: 'post', data: cmd })
      ),
    revise: (id: string) =>
      via(
        () => demo.manualRevise(id),
        () => http({ url: `${base}/manual/${id}/revise`, method: 'post' })
      ),
    abolish: (id: string) =>
      via(
        () => demo.manualAbolish(id),
        () => http({ url: `${base}/manual/${id}/abolish`, method: 'post' })
      )
  },

  training: {
    page: (query: TrainingQuery) =>
      via(
        () => demo.trainingPage(query),
        () =>
          http<{ rows: ComplianceTraining[]; total: number }>({
            url: `${base}/training/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.trainingDetail(id),
        () => http<ComplianceTraining>({ url: `${base}/training/${id}`, method: 'get' })
      ),
    create: (cmd: TrainingCreateCmd) =>
      via(
        () => demo.trainingCreate(cmd),
        () => http<string>({ url: `${base}/training/create`, method: 'post', data: cmd })
      ),
    end: (id: string) =>
      via(
        () => demo.trainingEnd(id),
        () => http({ url: `${base}/training/${id}/end`, method: 'post' })
      )
  },

  assess: {
    page: (query: AssessQuery) =>
      via(
        () => demo.assessPage(query),
        () =>
          http<{ rows: ComplianceAssess[]; total: number }>({
            url: `${base}/assess/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.assessDetail(id),
        () => http<ComplianceAssess>({ url: `${base}/assess/${id}`, method: 'get' })
      ),
    create: (cmd: AssessCreateCmd) =>
      via(
        () => demo.assessCreate(cmd),
        () => http<string>({ url: `${base}/assess/create`, method: 'post', data: cmd })
      ),
    saveScore: (
      id: string,
      cmd: { likelihood: number; impact: number; residualLevel: AssessLevel; conclusion: string }
    ) =>
      via(
        () => demo.assessSaveScore(id, cmd),
        () => http({ url: `${base}/assess/${id}/score`, method: 'post', data: cmd })
      ),
    review: (id: string) =>
      via(
        () => demo.assessReview(id),
        () => http({ url: `${base}/assess/${id}/review`, method: 'post' })
      ),
    complete: (id: string) =>
      via(
        () => demo.assessComplete(id),
        () => http({ url: `${base}/assess/${id}/complete`, method: 'post' })
      )
  },

  report: {
    page: (query: ReportQuery) =>
      via(
        () => demo.reportPage(query),
        () =>
          http<{ rows: ComplianceReport[]; total: number }>({
            url: `${base}/report/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.reportDetail(id),
        () => http<ComplianceReport>({ url: `${base}/report/${id}`, method: 'get' })
      ),
    generate: (cmd: ReportCreateCmd) =>
      via(
        () => demo.reportGenerate(cmd),
        () => http<string>({ url: `${base}/report/generate`, method: 'post', data: cmd })
      ),
    submitReview: (id: string) =>
      via(
        () => demo.reportSubmitReview(id),
        () => http({ url: `${base}/report/${id}/submit-review`, method: 'post' })
      ),
    publish: (id: string) =>
      via(
        () => demo.reportPublish(id),
        () => http({ url: `${base}/report/${id}/publish`, method: 'post' })
      ),
    archive: (id: string) =>
      via(
        () => demo.reportArchive(id),
        () => http({ url: `${base}/report/${id}/archive`, method: 'post' })
      )
  }
};

export default complianceOpsApi;
