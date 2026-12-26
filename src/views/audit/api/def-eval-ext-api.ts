/**
 * 20261225-chenweihua：W1 后半 缺陷认定 / 评价报告 / 外部协同 数据出口。
 * 演示态走 ../demo/def-eval-ext 内存库（同步、无网络）；后台态走 /audit/v1/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（types/def-eval-ext.ts）。
 * 契约：docs/audit/contracts/w1-deficiency-eval-external.md。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys } from '../http-client';
import { demoMode } from '../demo/mode';
import * as demo from '../demo/def-eval-ext';
import type {
  AccessCheckCmd,
  AccessCmd,
  AccessExpireScanResult,
  AccessPage,
  AccessQuery,
  ActionVerifyCmd,
  CertControl,
  Certification,
  Deficiency,
  DeficiencyAction,
  DeficiencyActionCmd,
  DeficiencyCandidate,
  DeficiencyCertifyCmd,
  DeficiencyCmd,
  DeficiencyDetail,
  DeficiencyGradeCmd,
  DeficiencyGradeResult,
  DeficiencyPage,
  DeficiencyQuery,
  EvaluationCmd,
  EvaluationDetail,
  EvaluationQuery,
  EvaluationReconcile,
  EvaluationReport,
  EvaluationReportPage,
  EvaluationSection,
  EvaluationSectionCmd,
  ExternalAccess,
  ExternalFinding,
  ExternalRequest,
  FindingCmd,
  FindingPage,
  FindingQuery,
  FindingStatusCmd,
  RequestPage,
  ReviewCmd
} from '../types/def-eval-ext';

// 20261225-chenweihua：本域数值字段归一化（后端 Jackson 把 Integer/Long 序列化成字符串）
registerNumericKeys([
  'amount',
  'impactAmount',
  'natureScore',
  'likelihoodScore',
  'gradeScore',
  'level',
  'score',
  'downloadLimit',
  'readonly',
  'findingCount',
  'deficiencyCount',
  'majorDeficiencyCount',
  'totalDeficiencyCount',
  'controlTestCount',
  'csaItemCount',
  'reviewStage',
  'versionNo',
  'evalYear',
  'progress',
  'amountBand',
  'amountScore',
  'totalScore',
  'major',
  'important',
  'general',
  'recycled',
  'isOverdue',
  'isEscalated'
]);

/**
 * 20261225-chenweihua：演示态同步内存函数若抛错（404 / 409 / 422 等），包装进 rejected Promise。
 * 共享 local() 在 setTimeout 回调里直接执行 demoFn，同步抛错会跳出 Promise 链形成未捕获异常；
 * 这里 try/catch 后 reject，保证页面 await 处的 try/catch 一定能捕获，不在控制台 / pageerror 上报。
 */
function wrap<T>(demoFn: () => T, httpFn: () => Promise<T>): Promise<T> {
  if (demoMode.value) {
    return new Promise<T>((resolve, reject) => {
      setTimeout(() => {
        try {
          resolve(demoFn());
        } catch (e) {
          reject(e instanceof Error ? e : new Error(String(e)));
        }
      }, 60);
    });
  }
  return httpFn();
}

export const defEvalExtApi = {
  deficiency: {
    page: (params: DeficiencyQuery) =>
      wrap(
        () => demo.deficiencyPage(params),
        () => http<DeficiencyPage>({ url: `${BASE}/deficiency/page`, method: 'get', params })
      ),
    candidates: () =>
      wrap(
        () => demo.deficiencyCandidates(),
        () => http<DeficiencyCandidate[]>({ url: `${BASE}/deficiency/candidates`, method: 'get' })
      ),
    detail: (id: string) =>
      wrap(
        () => demo.deficiencyDetail(id),
        () => http<DeficiencyDetail>({ url: `${BASE}/deficiency/${id}`, method: 'get' })
      ),
    grade: (cmd: DeficiencyGradeCmd) =>
      wrap(
        () => demo.deficiencyGrade(cmd),
        () => http<DeficiencyGradeResult>({ url: `${BASE}/deficiency/grade`, method: 'post', data: cmd })
      ),
    create: (cmd: DeficiencyCmd) =>
      wrap(
        () => demo.deficiencyCreate(cmd),
        () => http<Deficiency>({ url: `${BASE}/deficiency/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: DeficiencyCmd) =>
      wrap(
        () => demo.deficiencyUpdate(id, cmd),
        () => http<Deficiency>({ url: `${BASE}/deficiency/${id}/update`, method: 'post', data: cmd })
      ),
    certify: (id: string, cmd: DeficiencyCertifyCmd) =>
      wrap(
        () => demo.deficiencyCertify(id, cmd),
        () => http<Deficiency>({ url: `${BASE}/deficiency/${id}/certify`, method: 'post', data: cmd })
      ),
    actionSave: (cmd: DeficiencyActionCmd) =>
      wrap(
        () => demo.actionSave(cmd),
        () => http<DeficiencyAction>({ url: `${BASE}/deficiency/action/save`, method: 'post', data: cmd })
      ),
    actionVerify: (actionId: string, cmd: ActionVerifyCmd) =>
      wrap(
        () => demo.actionVerify(actionId, cmd),
        () => http<DeficiencyAction>({ url: `${BASE}/deficiency/action/${actionId}/verify`, method: 'post', data: cmd })
      ),
    close: (id: string) =>
      wrap(
        () => demo.deficiencyClose(id),
        () => http<Deficiency>({ url: `${BASE}/deficiency/${id}/close`, method: 'post' })
      ),
    escalate: () =>
      wrap(
        () => demo.deficiencyEscalate(),
        () => http<Deficiency[]>({ url: `${BASE}/deficiency/escalate`, method: 'post' })
      ),
    fromTest: (testId: string) =>
      wrap(
        () => demo.fromTest(testId),
        () => http<Deficiency>({ url: `${BASE}/deficiency/from-test/${testId}`, method: 'post' })
      ),
    fromCsa: (csaItemId: string) =>
      wrap(
        () => demo.fromCsa(csaItemId),
        () => http<Deficiency>({ url: `${BASE}/deficiency/from-csa/${csaItemId}`, method: 'post' })
      ),
    remove: (id: string) =>
      wrap(
        () => demo.deficiencyRemove(id),
        () => http({ url: `${BASE}/deficiency/${id}`, method: 'delete' })
      )
  },

  evaluation: {
    page: (params: EvaluationQuery) =>
      wrap(
        () => demo.evaluationPage(params),
        () => http<EvaluationReportPage>({ url: `${BASE}/evaluation/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      wrap(
        () => demo.evaluationDetail(id),
        () => http<EvaluationDetail>({ url: `${BASE}/evaluation/${id}`, method: 'get' })
      ),
    reconcile: (id: string) =>
      wrap(
        () => demo.evaluationReconcile(id),
        () => http<EvaluationReconcile>({ url: `${BASE}/evaluation/${id}/reconcile`, method: 'get' })
      ),
    create: (cmd: EvaluationCmd) =>
      wrap(
        () => demo.evaluationCreate(cmd),
        () => http<EvaluationReport>({ url: `${BASE}/evaluation/create`, method: 'post', data: cmd })
      ),
    generate: (id: string) =>
      wrap(
        () => demo.evaluationGenerate(id),
        () => http<EvaluationReport>({ url: `${BASE}/evaluation/${id}/generate`, method: 'post' })
      ),
    sectionSave: (cmd: EvaluationSectionCmd) =>
      wrap(
        () => demo.sectionSave(cmd),
        () => http<EvaluationSection>({ url: `${BASE}/evaluation/section/save`, method: 'post', data: cmd })
      ),
    review: (id: string, cmd: ReviewCmd) =>
      wrap(
        () => demo.evaluationReview(id, cmd),
        () => http<EvaluationReport>({ url: `${BASE}/evaluation/${id}/review`, method: 'post', data: cmd })
      ),
    issue: (id: string) =>
      wrap(
        () => demo.evaluationIssue(id),
        () => http<EvaluationReport>({ url: `${BASE}/evaluation/${id}/issue`, method: 'post' })
      ),
    revise: (id: string) =>
      wrap(
        () => demo.evaluationRevise(id),
        () => http<EvaluationReport>({ url: `${BASE}/evaluation/${id}/revise`, method: 'post' })
      ),
    remove: (id: string) =>
      wrap(
        () => demo.evaluationRemove(id),
        () => http({ url: `${BASE}/evaluation/${id}`, method: 'delete' })
      )
  },

  external: {
    accessPage: (params: AccessQuery) =>
      wrap(
        () => demo.accessPage(params),
        () => http<AccessPage>({ url: `${BASE}/external/access/page`, method: 'get', params })
      ),
    accessDetail: (id: string) =>
      wrap(
        () => demo.accessDetail(id),
        () => http<ExternalAccess>({ url: `${BASE}/external/access/${id}`, method: 'get' })
      ),
    accessCheck: (cmd: AccessCheckCmd) =>
      wrap(
        () => demo.accessCheck(cmd),
        () =>
          http<{ accessId: string; accountName: string; active: boolean; scope: string; allowed: boolean }>({
            url: `${BASE}/external/access/check`,
            method: 'post',
            data: cmd
          })
      ),
    accessCreate: (cmd: AccessCmd) =>
      wrap(
        () => demo.accessCreate(cmd),
        () => http<ExternalAccess>({ url: `${BASE}/external/access/create`, method: 'post', data: cmd })
      ),
    accessUpdate: (id: string, cmd: AccessCmd) =>
      wrap(
        () => demo.accessUpdate(id, cmd),
        () => http<ExternalAccess>({ url: `${BASE}/external/access/${id}/update`, method: 'post', data: cmd })
      ),
    accessRevoke: (id: string) =>
      wrap(
        () => demo.accessRevoke(id),
        () => http<ExternalAccess>({ url: `${BASE}/external/access/${id}/revoke`, method: 'post' })
      ),
    accessExpireScan: () =>
      wrap(
        () => demo.accessExpireScan(),
        () => http<AccessExpireScanResult>({ url: `${BASE}/external/access/expire-scan`, method: 'post' })
      ),
    requestPage: (params: {
      keyword?: string;
      status?: string;
      category?: string;
      orgId?: string;
      overdue?: number;
      pageNum?: number;
      pageSize?: number;
    }) =>
      wrap(
        () => demo.requestPage(params),
        () => http<RequestPage>({ url: `${BASE}/external/request/page`, method: 'get', params })
      ),
    requestCreate: (cmd: {
      title: string;
      category?: string;
      period?: string;
      deadline?: string;
      requester?: string;
      provider?: string;
      remark?: string;
    }) =>
      wrap(
        () => demo.requestCreate(cmd),
        () => http<ExternalRequest>({ url: `${BASE}/external/request/create`, method: 'post', data: cmd })
      ),
    requestUpload: (id: string) =>
      wrap(
        () => demo.requestUpload(id),
        () => http<ExternalRequest>({ url: `${BASE}/external/request/${id}/upload`, method: 'post' })
      ),
    requestReceive: (id: string) =>
      wrap(
        () => demo.requestReceive(id),
        () => http<ExternalRequest>({ url: `${BASE}/external/request/${id}/receive`, method: 'post' })
      ),
    requestConfirm: (id: string) =>
      wrap(
        () => demo.requestConfirm(id),
        () => http<ExternalRequest>({ url: `${BASE}/external/request/${id}/confirm`, method: 'post' })
      ),
    findingPage: (params: FindingQuery) =>
      wrap(
        () => demo.findingPage(params),
        () => http<FindingPage>({ url: `${BASE}/external/finding/page`, method: 'get', params })
      ),
    findingCreate: (cmd: FindingCmd) =>
      wrap(
        () => demo.findingCreate(cmd),
        () => http<ExternalFinding>({ url: `${BASE}/external/finding/create`, method: 'post', data: cmd })
      ),
    findingUpdate: (id: string, cmd: FindingCmd) =>
      wrap(
        () => demo.findingUpdate(id, cmd),
        () => http<ExternalFinding>({ url: `${BASE}/external/finding/${id}/update`, method: 'post', data: cmd })
      ),
    findingStatus: (id: string, cmd: FindingStatusCmd) =>
      wrap(
        () => demo.findingStatus(id, cmd),
        () => http<ExternalFinding>({ url: `${BASE}/external/finding/${id}/status`, method: 'post', data: cmd })
      ),
    findingToIssue: (id: string) =>
      wrap(
        () => demo.findingToIssue(id),
        () => http<ExternalFinding>({ url: `${BASE}/external/finding/${id}/to-issue`, method: 'post' })
      ),
    certList: () =>
      wrap(
        () => demo.certList(),
        () => http<Certification[]>({ url: `${BASE}/external/cert/list`, method: 'get' })
      ),
    certControls: (certId: string) =>
      wrap(
        () => demo.certControls(certId),
        () => http<CertControl[]>({ url: `${BASE}/external/cert/${certId}/controls`, method: 'get' })
      )
  }
};

export default defEvalExtApi;
