/**
 * 20261225-chenweihua：G2 组（PBC / 发现 / 报告 / 复核 / 归档）数据出口。
 * 演示态走 ../demo/ext/finding-report 内存库；后台态走 /audit/v1/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/finding-report';
import type {
  ArchiveRecord,
  AuditReport,
  Finding,
  FindingSeverity,
  PbcRequest,
  PortalUnit,
  ReviewRecord
} from '../demo/ext/finding-report';
import type { PageData } from '../types';

registerNumericKeys(['amount', 'attachCount', 'volumes', 'fileCount', 'qualityScore', 'year', 'findingCount']);

export const findingReportApi = {
  pbc: {
    page: (query: { projectId?: string; status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.pbcPage(query),
        () => http<PageData<PbcRequest>>({ url: `${BASE}/pbc/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.pbcGet(id),
        () => http<PbcRequest>({ url: `${BASE}/pbc/${id}`, method: 'get' })
      ),
    create: (cmd: {
      projectId: string;
      portalUnit: string;
      dept: string;
      contact: string;
      name: string;
      requiredDate: string;
      note?: string;
    }) =>
      via(
        () => demo.pbcCreate(cmd),
        () => http<string>({ url: `${BASE}/pbc/create`, method: 'post', data: cmd })
      ),
    urge: (id: string) =>
      via(
        () => demo.pbcUrge(id),
        () => http({ url: `${BASE}/pbc/${id}/urge`, method: 'post' })
      ),
    return: (id: string, reason: string) =>
      via(
        () => demo.pbcReturn(id, reason),
        () => http({ url: `${BASE}/pbc/${id}/return`, method: 'post', data: { reason } })
      ),
    confirm: (id: string) =>
      via(
        () => demo.pbcConfirm(id),
        () => http({ url: `${BASE}/pbc/${id}/confirm`, method: 'post' })
      )
  },

  portal: {
    units: () =>
      via(
        () => demo.portalUnits(),
        () => http<PortalUnit[]>({ url: `${BASE}/pbc/portal/units`, method: 'get' })
      ),
    list: (unitName: string, query: { status?: string; keyword?: string }) =>
      via(
        () => demo.portalPage(unitName, query),
        () => http<PbcRequest[]>({ url: `${BASE}/pbc/portal/list`, method: 'get', params: { unitName, ...query } })
      ),
    submit: (id: string, fillNote: string, attachCount: number) =>
      via(
        () => demo.portalSubmit(id, fillNote, attachCount),
        () => http({ url: `${BASE}/pbc/portal/${id}/submit`, method: 'post', data: { fillNote, attachCount } })
      ),
    withdraw: (id: string) =>
      via(
        () => demo.portalWithdraw(id),
        () => http({ url: `${BASE}/pbc/portal/${id}/withdraw`, method: 'post' })
      )
  },

  finding: {
    page: (query: {
      severity?: string;
      category?: string;
      status?: string;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.findingPage(query),
        () => http<PageData<Finding>>({ url: `${BASE}/audit-findings/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.findingGet(id),
        () => http<Finding>({ url: `${BASE}/audit-findings/${id}`, method: 'get' })
      ),
    create: (cmd: {
      title: string;
      orgName: string;
      category: string;
      severity: FindingSeverity;
      amount: number;
      basis: string;
      deadline: string;
      facts?: string;
    }) =>
      via(
        () => demo.findingCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-findings/create`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Partial<Finding>) =>
      via(
        () => demo.findingUpdate(id, patch),
        () => http({ url: `${BASE}/audit-findings/${id}/update`, method: 'post', data: patch })
      ),
    confirm: (id: string) =>
      via(
        () => demo.findingConfirm(id),
        () => http({ url: `${BASE}/audit-findings/${id}/confirm`, method: 'post' })
      ),
    issue: (id: string) =>
      via(
        () => demo.findingIssue(id),
        () => http({ url: `${BASE}/audit-findings/${id}/issue`, method: 'post' })
      ),
    close: (id: string) =>
      via(
        () => demo.findingClose(id),
        () => http({ url: `${BASE}/audit-findings/${id}/close`, method: 'post' })
      )
  },

  report: {
    page: (query: { type?: string; status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.reportPage(query),
        () => http<PageData<AuditReport>>({ url: `${BASE}/audit-reports/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.reportGet(id),
        () => http<AuditReport>({ url: `${BASE}/audit-reports/${id}`, method: 'get' })
      ),
    create: (cmd: { title: string; type: string; orgName: string; author: string }) =>
      via(
        () => demo.reportCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-reports/create`, method: 'post', data: cmd })
      ),
    saveSection: (id: string, sectionKey: string, content: string) =>
      via(
        () => demo.reportSaveSection(id, sectionKey, content),
        () => http({ url: `${BASE}/audit-reports/${id}/section`, method: 'post', data: { sectionKey, content } })
      ),
    saveDraft: (id: string) =>
      via(
        () => demo.reportSaveDraft(id),
        () => http({ url: `${BASE}/audit-reports/${id}/draft`, method: 'post' })
      ),
    submitReview: (id: string) =>
      via(
        () => demo.reportSubmitReview(id),
        () => http({ url: `${BASE}/audit-reports/${id}/submit-review`, method: 'post' })
      )
  },

  review: {
    get: (reportId: string) =>
      via(
        () => demo.reviewGet(reportId),
        () => http<ReviewRecord>({ url: `${BASE}/audit-reports/${reportId}/review`, method: 'get' })
      ),
    toggleCheck: (reportId: string, key: string) =>
      via(
        () => demo.reviewToggleCheck(reportId, key),
        () => http({ url: `${BASE}/audit-reports/${reportId}/review/check`, method: 'post', data: { key } })
      ),
    addOpinion: (reportId: string, comment: string, decision: 'APPROVE' | 'REJECT' | 'NEXT') =>
      via(
        () => demo.reviewAddOpinion(reportId, comment, decision),
        () =>
          http({ url: `${BASE}/audit-reports/${reportId}/review/opinion`, method: 'post', data: { comment, decision } })
      )
  },

  archive: {
    page: (query: { year?: number; status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.archivePage(query),
        () => http<PageData<ArchiveRecord>>({ url: `${BASE}/archive/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.archiveGet(id),
        () => http<ArchiveRecord>({ url: `${BASE}/archive/${id}`, method: 'get' })
      ),
    submit: (id: string) =>
      via(
        () => demo.archiveSubmit(id),
        () => http({ url: `${BASE}/archive/${id}/submit`, method: 'post' })
      ),
    accept: (id: string, score: number) =>
      via(
        () => demo.archiveAccept(id, score),
        () => http({ url: `${BASE}/archive/${id}/accept`, method: 'post', data: { score } })
      ),
    return: (id: string, reason: string) =>
      via(
        () => demo.archiveReturn(id, reason),
        () => http({ url: `${BASE}/archive/${id}/return`, method: 'post', data: { reason } })
      )
  }
};

export default findingReportApi;
