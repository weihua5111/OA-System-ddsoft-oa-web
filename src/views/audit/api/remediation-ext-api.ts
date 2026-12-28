/**
 * 20261225-chenweihua：内控整改 / 问责 / 线索域数据出口。
 * 演示态走 ../demo/ext/remediation-ext 内存库；后台态走 /audit/v1/issues|remediation|accountability|clues/**；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/remediation-ext';
import type {
  Accountability,
  AccountabilityCmd,
  AccountabilityPageQuery,
  Clue,
  ClueCmd,
  CluePageQuery,
  Escalation,
  EscalationCmd,
  EscalationPageQuery,
  Issue,
  IssueCmd,
  IssuePageQuery,
  Measure
} from '../demo/ext/remediation-ext';
import type { PageData } from '../types';

registerNumericKeys([
  'amount',
  'progress',
  'total',
  'fixing',
  'pendingAccept',
  'closed',
  'overdue',
  'completionRate',
  'draft',
  'approved',
  'executed',
  'appealed'
]);

export const remediationApi = {
  issue: {
    page: (query: IssuePageQuery) =>
      via(
        () => demo.issuePage(query),
        () => http<PageData<Issue>>({ url: `${BASE}/issues/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.issueGet(id),
        () => http<Issue>({ url: `${BASE}/issues/${id}`, method: 'get' })
      ),
    create: (cmd: IssueCmd) =>
      via(
        () => demo.issueCreate(cmd),
        () => http<string>({ url: `${BASE}/issues/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<IssueCmd>) =>
      via(
        () => demo.issueUpdate(id, cmd),
        () => http({ url: `${BASE}/issues/${id}/update`, method: 'post', data: cmd })
      ),
    dispatch: (id: string) =>
      via(
        () => demo.issueDispatch(id),
        () => http({ url: `${BASE}/issues/${id}/dispatch`, method: 'post' })
      ),
    accept: (id: string, cmd: { result: '通过' | '退回'; opinion: string }) =>
      via(
        () => demo.issueAccept(id, cmd),
        () => http({ url: `${BASE}/issues/${id}/accept`, method: 'post', data: cmd })
      ),
    close: (id: string) =>
      via(
        () => demo.issueClose(id),
        () => http({ url: `${BASE}/issues/${id}/close`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.issueRemove(id),
        () => http({ url: `${BASE}/issues/${id}/delete`, method: 'post' })
      ),
    progress: (id: string, progress: number, note: string) =>
      via(
        () => demo.issueProgress(id, progress, note),
        () => http({ url: `${BASE}/issues/${id}/progress`, method: 'post', data: { progress, note } })
      ),
    evidenceRemove: (issueId: string, fileName: string) =>
      via(
        () => demo.evidenceRemove(issueId, fileName),
        () => http({ url: `${BASE}/remediation/${issueId}/evidence/remove`, method: 'post', data: { fileName } })
      )
  },

  measure: {
    list: (issueId: string) =>
      via(
        () => demo.measureList(issueId),
        () => http<Measure[]>({ url: `${BASE}/remediation/${issueId}/measures`, method: 'get' })
      ),
    create: (issueId: string, measureText: string) =>
      via(
        () => demo.measureCreate(issueId, measureText),
        () =>
          http<string>({ url: `${BASE}/remediation/${issueId}/measure/create`, method: 'post', data: { measureText } })
      ),
    update: (id: string, cmd: { measureText: string; progressNote: string }) =>
      via(
        () => demo.measureUpdate(id, cmd),
        () => http({ url: `${BASE}/remediation/measure/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.measureRemove(id),
        () => http({ url: `${BASE}/remediation/measure/${id}/delete`, method: 'post' })
      ),
    evidenceAdd: (issueId: string, name: string) =>
      via(
        () => demo.evidenceAdd(issueId, name),
        () => http<string>({ url: `${BASE}/remediation/${issueId}/evidence`, method: 'post', data: { name } })
      ),
    submitAcceptance: (issueId: string) =>
      via(
        () => demo.remedySubmitAcceptance(issueId),
        () => http({ url: `${BASE}/remediation/${issueId}/submit`, method: 'post' })
      )
  },

  remedy: {
    tasks: (scope: 'mine' | 'dept' | 'all') =>
      via(
        () => demo.remedyTasks(scope),
        () => http<Issue[]>({ url: `${BASE}/remediation/tasks`, method: 'get', params: { scope } })
      ),
    summary: () =>
      via(
        () => demo.remedySummary(),
        () =>
          http<{
            total: number;
            fixing: number;
            pendingAccept: number;
            closed: number;
            overdue: number;
            completionRate: number;
          }>({ url: `${BASE}/remediation/summary`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.remedyDetail(id),
        () =>
          http<{ issue: Issue; measures: Measure[]; escalations: Escalation[] }>({
            url: `${BASE}/remediation/${id}`,
            method: 'get'
          })
      )
  },

  escalation: {
    page: (query: EscalationPageQuery) =>
      via(
        () => demo.escalationPage(query),
        () => http<PageData<Escalation>>({ url: `${BASE}/remediation/escalation/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.escalationGet(id),
        () => http<Escalation>({ url: `${BASE}/remediation/escalation/${id}`, method: 'get' })
      ),
    create: (cmd: EscalationCmd) =>
      via(
        () => demo.escalationCreate(cmd),
        () => http<string>({ url: `${BASE}/remediation/escalation/create`, method: 'post', data: cmd })
      ),
    respond: (id: string, opinion: string) =>
      via(
        () => demo.escalationRespond(id, opinion),
        () => http({ url: `${BASE}/remediation/escalation/${id}/respond`, method: 'post', data: { opinion } })
      ),
    escalate: (id: string, level: EscalationCmd['level']) =>
      via(
        () => demo.escalationEscalate(id, level),
        () => http({ url: `${BASE}/remediation/escalation/${id}/escalate`, method: 'post', data: { level } })
      ),
    close: (id: string) =>
      via(
        () => demo.escalationClose(id),
        () => http({ url: `${BASE}/remediation/escalation/${id}/close`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.escalationRemove(id),
        () => http({ url: `${BASE}/remediation/escalation/${id}/delete`, method: 'post' })
      ),
    update: (id: string, cmd: demo.EscalationUpdateCmd) =>
      via(
        () => demo.escalationUpdate(id, cmd),
        () => http({ url: `${BASE}/remediation/escalation/${id}/update`, method: 'post', data: cmd })
      )
  },

  accountability: {
    page: (query: AccountabilityPageQuery) =>
      via(
        () => demo.accountabilityPage(query),
        () => http<PageData<Accountability>>({ url: `${BASE}/accountability/page`, method: 'get', params: query })
      ),
    stats: () =>
      via(
        () => demo.accountabilityStats(),
        () =>
          http<{
            total: number;
            draft: number;
            approved: number;
            executed: number;
            appealed: number;
            closed: number;
          }>({ url: `${BASE}/accountability/stats`, method: 'get' })
      ),
    create: (cmd: AccountabilityCmd) =>
      via(
        () => demo.accountabilityCreate(cmd),
        () => http<string>({ url: `${BASE}/accountability/create`, method: 'post', data: cmd })
      ),
    approve: (id: string, opinion: string) =>
      via(
        () => demo.accountabilityApprove(id, opinion),
        () => http({ url: `${BASE}/accountability/${id}/approve`, method: 'post', data: { opinion } })
      ),
    execute: (id: string) =>
      via(
        () => demo.accountabilityExecute(id),
        () => http({ url: `${BASE}/accountability/${id}/execute`, method: 'post' })
      ),
    appeal: (id: string) =>
      via(
        () => demo.accountabilityAppeal(id),
        () => http({ url: `${BASE}/accountability/${id}/appeal`, method: 'post' })
      ),
    update: (id: string, cmd: demo.AccountabilityUpdateCmd) =>
      via(
        () => demo.accountabilityUpdate(id, cmd),
        () => http({ url: `${BASE}/accountability/${id}/update`, method: 'post', data: cmd })
      ),
    close: (id: string) =>
      via(
        () => demo.accountabilityClose(id),
        () => http({ url: `${BASE}/accountability/${id}/close`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.accountabilityRemove(id),
        () => http({ url: `${BASE}/accountability/${id}/delete`, method: 'post' })
      )
  },

  clue: {
    page: (query: CluePageQuery) =>
      via(
        () => demo.cluePage(query),
        () => http<PageData<Clue>>({ url: `${BASE}/clues/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.clueGet(id),
        () => http<Clue>({ url: `${BASE}/clues/${id}`, method: 'get' })
      ),
    create: (cmd: ClueCmd) =>
      via(
        () => demo.clueCreate(cmd),
        () => http<string>({ url: `${BASE}/clues/create`, method: 'post', data: cmd })
      ),
    accept: (id: string, handler: string, handlerDept: string) =>
      via(
        () => demo.clueAccept(id, handler, handlerDept),
        () => http({ url: `${BASE}/clues/${id}/accept`, method: 'post', data: { handler, handlerDept } })
      ),
    transfer: (id: string, opinion: string) =>
      via(
        () => demo.clueTransfer(id, opinion),
        () => http({ url: `${BASE}/clues/${id}/transfer`, method: 'post', data: { opinion } })
      ),
    close: (id: string, opinion: string) =>
      via(
        () => demo.clueClose(id, opinion),
        () => http({ url: `${BASE}/clues/${id}/close`, method: 'post', data: { opinion } })
      ),
    toCase: (id: string) =>
      via(
        () => demo.clueToCase(id),
        () => http({ url: `${BASE}/clues/${id}/to-case`, method: 'post' })
      ),
    update: (id: string, cmd: demo.ClueUpdateCmd) =>
      via(
        () => demo.clueUpdate(id, cmd),
        () => http({ url: `${BASE}/clues/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.clueRemove(id),
        () => http({ url: `${BASE}/clues/${id}/delete`, method: 'post' })
      ),
    startVerify: (id: string, handler?: string, handlerDept?: string) =>
      via(
        () => demo.clueStartVerify(id, handler, handlerDept),
        () =>
          http({
            url: `${BASE}/clues/${id}/start-verify`,
            method: 'post',
            data: { handler, handlerDept }
          })
      )
  }
};

export default remediationApi;
