/**
 * 20261225-chenweihua：H 组（底稿与证据、访谈）数据出口。
 * 演示态走 ../demo/ext/workpaper-ext 内存库；后台态走 /audit/v1/workpapers|evidences|interviews/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/workpaper-ext';
import type {
  BorrowCmd,
  BorrowOrder,
  Evidence,
  EvidenceAttachment,
  EvidenceCmd,
  Interview,
  InterviewCmd,
  QaPoint,
  QaTask,
  TemplateCmd,
  Workpaper,
  WorkpaperCmd,
  WorkpaperEditCmd,
  WorkpaperTemplate
} from '../demo/ext/workpaper-ext';
import type { PageData } from '../types';

registerNumericKeys(['useCount', 'score', 'durationMin', 'sufficiency', 'relevance', 'reliability', 'total']);

export const workpaperApi = {
  template: {
    page: (query: {
      keyword?: string;
      cycle?: string | null;
      wpType?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.templatePage(query),
        () => http<PageData<WorkpaperTemplate>>({ url: `${BASE}/workpapers/templates`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.templateGet(id),
        () => http<WorkpaperTemplate>({ url: `${BASE}/workpapers/templates/${id}`, method: 'get' })
      ),
    create: (cmd: TemplateCmd) =>
      via(
        () => demo.templateCreate(cmd),
        () => http<string>({ url: `${BASE}/workpapers/templates/create`, method: 'post', data: cmd })
      ),
    toggleStatus: (id: string, status: demo.TemplateStatus) =>
      via(
        () => demo.templateToggleStatus(id, status),
        () => http({ url: `${BASE}/workpapers/templates/${id}/status`, method: 'post', data: { status } })
      ),
    copyVersion: (id: string) =>
      via(
        () => demo.templateCopyVersion(id),
        () => http<string>({ url: `${BASE}/workpapers/templates/${id}/copy`, method: 'post' })
      ),
    update: (id: string, cmd: TemplateCmd) =>
      via(
        () => demo.templateUpdate(id, cmd),
        () => http({ url: `${BASE}/workpapers/templates/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.templateRemove(id),
        () => http({ url: `${BASE}/workpapers/templates/${id}`, method: 'delete' })
      )
  },

  workpaper: {
    page: (query: {
      projectId?: string;
      reviewStatus?: string | null;
      conclusion?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.workpaperPage(query),
        () => http<PageData<Workpaper>>({ url: `${BASE}/workpapers`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.workpaperGet(id),
        () => http<Workpaper>({ url: `${BASE}/workpapers/${id}`, method: 'get' })
      ),
    projectList: (projectId: string) =>
      via(
        () => demo.workpaperProjectList(projectId),
        () => http<Workpaper[]>({ url: `${BASE}/workpapers/project/${projectId}`, method: 'get' })
      ),
    create: (cmd: WorkpaperCmd) =>
      via(
        () => demo.workpaperCreate(cmd),
        () => http<string>({ url: `${BASE}/workpapers/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: WorkpaperEditCmd) =>
      via(
        () => demo.workpaperUpdate(id, cmd),
        () => http({ url: `${BASE}/workpapers/${id}/update`, method: 'post', data: cmd })
      ),
    saveDraft: (id: string, cmd: WorkpaperEditCmd) =>
      via(
        () => demo.workpaperSaveDraft(id, cmd),
        () => http({ url: `${BASE}/workpapers/${id}/save-draft`, method: 'post', data: cmd })
      ),
    submitReview: (id: string) =>
      via(
        () => demo.workpaperSubmitReview(id),
        () => http({ url: `${BASE}/workpapers/${id}/submit-review`, method: 'post' })
      ),
    approve: (id: string, opinion: string) =>
      via(
        () => demo.workpaperApprove(id, opinion),
        () => http({ url: `${BASE}/workpapers/${id}/approve`, method: 'post', data: { opinion } })
      ),
    reject: (id: string, opinion: string) =>
      via(
        () => demo.workpaperReject(id, opinion),
        () => http({ url: `${BASE}/workpapers/${id}/reject`, method: 'post', data: { opinion } })
      ),
    addRecord: (id: string, content: string) =>
      via(
        () => demo.workpaperAddRecord(id, content),
        () => http({ url: `${BASE}/workpapers/${id}/records`, method: 'post', data: { content } })
      ),
    linkEvidence: (id: string, evidenceId: string) =>
      via(
        () => demo.workpaperLinkEvidence(id, evidenceId),
        () => http({ url: `${BASE}/workpapers/${id}/evidence/link`, method: 'post', data: { evidenceId } })
      ),
    unlinkEvidence: (id: string, evidenceId: string) =>
      via(
        () => demo.workpaperUnlinkEvidence(id, evidenceId),
        () => http({ url: `${BASE}/workpapers/${id}/evidence/unlink`, method: 'post', data: { evidenceId } })
      )
  },

  qa: {
    page: (query: {
      reviewType?: string | null;
      status?: string | null;
      conclusion?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.qaPage(query),
        () => http<PageData<QaTask>>({ url: `${BASE}/workpapers/qa`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.qaGet(id),
        () => http<QaTask>({ url: `${BASE}/workpapers/qa/${id}`, method: 'get' })
      ),
    create: (cmd: { workpaperId: string; reviewType: demo.QaReviewType; reviewer: string }) =>
      via(
        () => demo.qaCreate(cmd),
        () => http<string>({ url: `${BASE}/workpapers/qa/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: { reviewType: demo.QaReviewType; reviewer: string }) =>
      via(
        () => demo.qaUpdate(id, cmd),
        () => http({ url: `${BASE}/workpapers/qa/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.qaRemove(id),
        () => http({ url: `${BASE}/workpapers/qa/${id}`, method: 'delete' })
      ),
    submit: (
      id: string,
      cmd: { score: number | null; conclusion: demo.QaConclusion; opinion: string; points: QaPoint[] }
    ) =>
      via(
        () => demo.qaSubmit(id, cmd),
        () => http({ url: `${BASE}/workpapers/qa/${id}/submit`, method: 'post', data: cmd })
      ),
    approve: (id: string, opinion: string) =>
      via(
        () => demo.qaApprove(id, opinion),
        () => http({ url: `${BASE}/workpapers/qa/${id}/approve`, method: 'post', data: { opinion } })
      ),
    reject: (id: string, opinion: string) =>
      via(
        () => demo.qaReject(id, opinion),
        () => http({ url: `${BASE}/workpapers/qa/${id}/reject`, method: 'post', data: { opinion } })
      )
  },

  borrow: {
    page: (query: {
      status?: string | null;
      purpose?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.borrowPage(query),
        () => http<PageData<BorrowOrder>>({ url: `${BASE}/workpapers/borrow`, method: 'get', params: query })
      ),
    apply: (cmd: BorrowCmd) =>
      via(
        () => demo.borrowApply(cmd),
        () => http<string>({ url: `${BASE}/workpapers/borrow/apply`, method: 'post', data: cmd })
      ),
    update: (
      id: string,
      cmd: {
        borrower: string;
        dept: string;
        purpose: demo.BorrowPurpose;
        method: demo.BorrowMethod;
        deadline: string;
        reason: string;
      }
    ) =>
      via(
        () => demo.borrowUpdate(id, cmd),
        () => http({ url: `${BASE}/workpapers/borrow/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.borrowRemove(id),
        () => http({ url: `${BASE}/workpapers/borrow/${id}`, method: 'delete' })
      ),
    approve: (id: string, opinion: string) =>
      via(
        () => demo.borrowApprove(id, opinion),
        () => http({ url: `${BASE}/workpapers/borrow/${id}/approve`, method: 'post', data: { opinion } })
      ),
    reject: (id: string, opinion: string) =>
      via(
        () => demo.borrowReject(id, opinion),
        () => http({ url: `${BASE}/workpapers/borrow/${id}/reject`, method: 'post', data: { opinion } })
      ),
    return: (id: string) =>
      via(
        () => demo.borrowReturn(id),
        () => http({ url: `${BASE}/workpapers/borrow/${id}/return`, method: 'post' })
      )
  },

  evidence: {
    page: (query: {
      type?: string | null;
      projectId?: string;
      status?: string | null;
      level?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.evidencePage(query),
        () => http<PageData<Evidence>>({ url: `${BASE}/evidences`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.evidenceGet(id),
        () => http<Evidence>({ url: `${BASE}/evidences/${id}`, method: 'get' })
      ),
    create: (cmd: EvidenceCmd) =>
      via(
        () => demo.evidenceCreate(cmd),
        () => http<string>({ url: `${BASE}/evidences/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: { description: string; matter: string; sourceMethod: string }) =>
      via(
        () => demo.evidenceUpdate(id, cmd),
        () => http({ url: `${BASE}/evidences/${id}/update`, method: 'post', data: cmd })
      ),
    confirm: (id: string) =>
      via(
        () => demo.evidenceConfirm(id),
        () => http({ url: `${BASE}/evidences/${id}/confirm`, method: 'post' })
      ),
    return: (id: string, opinion: string) =>
      via(
        () => demo.evidenceReturn(id, opinion),
        () => http({ url: `${BASE}/evidences/${id}/return`, method: 'post', data: { opinion } })
      ),
    addAttachment: (id: string, name: string) =>
      via(
        () => demo.evidenceAddAttachment(id, name),
        () => http({ url: `${BASE}/evidences/${id}/attachments`, method: 'post', data: { name } })
      ),
    removeAttachment: (id: string, index: number) =>
      via(
        () => demo.evidenceRemoveAttachment(id, index),
        () => http({ url: `${BASE}/evidences/${id}/attachments/${index}`, method: 'delete' })
      )
  },

  interview: {
    page: (query: {
      method?: string | null;
      confirmStatus?: string | null;
      projectId?: string;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.interviewPage(query),
        () => http<PageData<Interview>>({ url: `${BASE}/interviews`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.interviewGet(id),
        () => http<Interview>({ url: `${BASE}/interviews/${id}`, method: 'get' })
      ),
    create: (cmd: InterviewCmd) =>
      via(
        () => demo.interviewCreate(cmd),
        () => http<string>({ url: `${BASE}/interviews/create`, method: 'post', data: cmd })
      ),
    updatePoints: (id: string, points: string[], topic: string) =>
      via(
        () => demo.interviewUpdatePoints(id, points, topic),
        () => http({ url: `${BASE}/interviews/${id}/points`, method: 'post', data: { points, topic } })
      ),
    confirm: (id: string, note: string) =>
      via(
        () => demo.interviewConfirm(id, note),
        () => http({ url: `${BASE}/interviews/${id}/confirm`, method: 'post', data: { note } })
      ),
    object: (id: string, note: string) =>
      via(
        () => demo.interviewObject(id, note),
        () => http({ url: `${BASE}/interviews/${id}/object`, method: 'post', data: { note } })
      )
  }
};

export default workpaperApi;
export type { EvidenceAttachment };
