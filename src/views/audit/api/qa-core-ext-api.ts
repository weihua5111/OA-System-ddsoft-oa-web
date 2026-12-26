/**
 * 20261225-chenweihua：W10 质量与档案数据出口。
 * 演示态走 ../demo/ext/qa-core 内存库（同步、无网络）；后台态走 /audit/v1/qa/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/qa-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/qa-core';
import type {
  AbnormalAccess,
  ArchiveItem,
  ArchiveStatus,
  AuditLog,
  BorrowRecord,
  ClassifiedProject,
  Classify,
  ComplianceItem,
  DocStatus,
  FindingLevel,
  FindingStatus,
  InspectionPlan,
  PlanStatus,
  ProcedureDoc,
  QualityFinding,
  QualityObjective,
  ScoreKind,
  ScoreRow,
  SecrecyClass,
  WatermarkPolicy,
  Workpaper
} from '../demo/ext/qa-core';
import type { PageData } from '../types';

registerNumericKeys([
  'progress',
  'total',
  'read',
  'plan',
  'execute',
  'workpaper',
  'report',
  'rectify',
  'total',
  'count',
  'amount'
]);

export const qaCoreApi = {
  program: {
    objectives: () =>
      via(
        () => demo.programObjectives(),
        () => http<QualityObjective[]>({ url: `${BASE}/qa/program/objectives`, method: 'get' })
      ),
    docs: (params: { status?: DocStatus | null; keyword?: string }) =>
      via(
        () => demo.programDocs(params),
        () => http<ProcedureDoc[]>({ url: `${BASE}/qa/program/docs`, method: 'get', params })
      ),
    plans: (params: { status?: PlanStatus | null; keyword?: string }) =>
      via(
        () => demo.programPlans(params),
        () => http<InspectionPlan[]>({ url: `${BASE}/qa/program/plans`, method: 'get', params })
      ),
    workpapers: (params: { planId?: string; keyword?: string }) =>
      via(
        () => demo.programWorkpapers(params),
        () => http<Workpaper[]>({ url: `${BASE}/qa/program/workpapers`, method: 'get', params })
      ),
    findings: (params: {
      level?: FindingLevel | null;
      status?: FindingStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.programFindings(params),
        () => http<PageData<QualityFinding>>({ url: `${BASE}/qa/program/findings`, method: 'get', params })
      ),
    planCreate: (cmd: { title: string; scope: string; owner: string; plannedAt: string }) =>
      via(
        () => demo.planCreate(cmd),
        () => http<string>({ url: `${BASE}/qa/program/plan/create`, method: 'post', data: cmd })
      ),
    findingRegister: (cmd: { title: string; source: string; level: FindingLevel; owner: string }) =>
      via(
        () => demo.findingRegister(cmd),
        () => http<string>({ url: `${BASE}/qa/program/finding/register`, method: 'post', data: cmd })
      )
  },

  score: {
    rows: (kind: ScoreKind, year?: number) =>
      via(
        () => demo.scoreRows(kind, year),
        () => http<ScoreRow[]>({ url: `${BASE}/qa/score/rows`, method: 'get', params: { kind, year } })
      )
  },

  archive: {
    page: (params: {
      classify?: Classify | null;
      status?: ArchiveStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.archivePage(params),
        () => http<PageData<ArchiveItem>>({ url: `${BASE}/qa/archive/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.archiveDetail(id),
        () => http<ArchiveItem>({ url: `${BASE}/qa/archive/${id}`, method: 'get' })
      ),
    borrows: (archiveId?: string) =>
      via(
        () => demo.borrowList(archiveId),
        () => http<BorrowRecord[]>({ url: `${BASE}/qa/archive/borrows`, method: 'get', params: { archiveId } })
      ),
    apply: (cmd: { archiveId: string; borrower: string; dept: string; purpose: string; expectedReturn: string }) =>
      via(
        () => demo.borrowApply(cmd),
        () => http<string>({ url: `${BASE}/qa/archive/borrow/apply`, method: 'post', data: cmd })
      ),
    approve: (id: string, decision: 'APPROVED' | 'REJECTED', opinion: string) =>
      via(
        () => demo.borrowApprove(id, decision, opinion),
        () => http({ url: `${BASE}/qa/archive/borrow/${id}/approve`, method: 'post', data: { decision, opinion } })
      ),
    return: (id: string) =>
      via(
        () => demo.borrowReturn(id),
        () => http({ url: `${BASE}/qa/archive/borrow/${id}/return`, method: 'post' })
      ),
    destroy: (id: string) =>
      via(
        () => demo.destroyAppraisal(id),
        () => http({ url: `${BASE}/qa/archive/${id}/destroy`, method: 'post' })
      )
  },

  log: {
    page: (params: {
      operator?: string;
      action?: string;
      objectType?: string;
      result?: 'SUCCESS' | 'FAIL' | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.logPage(params),
        () => http<PageData<AuditLog>>({ url: `${BASE}/qa/log/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.logDetail(id),
        () => http<AuditLog>({ url: `${BASE}/qa/log/${id}`, method: 'get' })
      ),
    verify: () =>
      via(
        () => demo.logVerify(),
        () => http<{ hash: string; count: number; ok: boolean }>({ url: `${BASE}/qa/log/verify`, method: 'post' })
      )
  },

  secrecy: {
    classes: () =>
      via(
        () => demo.secrecyClasses(),
        () => http<SecrecyClass[]>({ url: `${BASE}/qa/secrecy/classes`, method: 'get' })
      ),
    watermark: () =>
      via(
        () => demo.secrecyWatermark(),
        () => http<WatermarkPolicy>({ url: `${BASE}/qa/secrecy/watermark`, method: 'get' })
      ),
    projects: (params: { classify?: Classify | null; keyword?: string }) =>
      via(
        () => demo.secrecyProjects(params),
        () => http<ClassifiedProject[]>({ url: `${BASE}/qa/secrecy/projects`, method: 'get', params })
      ),
    abnormal: () =>
      via(
        () => demo.secrecyAbnormal(),
        () => http<AbnormalAccess[]>({ url: `${BASE}/qa/secrecy/abnormal`, method: 'get' })
      ),
    saveClasses: (cmd: Array<{ code: Classify; name: string; desc: string }>) =>
      via(
        () => demo.secrecySaveClasses(cmd),
        () => http({ url: `${BASE}/qa/secrecy/classes/save`, method: 'post', data: cmd })
      ),
    saveWatermark: (cmd: WatermarkPolicy) =>
      via(
        () => demo.secrecySaveWatermark(cmd),
        () => http({ url: `${BASE}/qa/secrecy/watermark/save`, method: 'post', data: cmd })
      )
  },

  compliance: {
    items: () =>
      via(
        () => demo.complianceItems(),
        () => http<ComplianceItem[]>({ url: `${BASE}/qa/compliance/items`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.complianceDetail(id),
        () => http<ComplianceItem>({ url: `${BASE}/qa/compliance/item/${id}`, method: 'get' })
      ),
    run: () =>
      via(
        () => demo.complianceRun(),
        () =>
          http<{ runAt: string; pass: number; fail: number; warn: number }>({
            url: `${BASE}/qa/compliance/run`,
            method: 'post'
          })
      ),
    createRemediation: (id: string) =>
      via(
        () => demo.complianceCreateRemediation(id),
        () => http({ url: `${BASE}/qa/compliance/item/${id}/remediation`, method: 'post' })
      )
  }
};

export default qaCoreApi;
