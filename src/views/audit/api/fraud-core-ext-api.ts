/**
 * 20261225-chenweihua：W07 舞弊举报核心域数据出口（风险库 / 案例 / 工单 / 调查项目 / 线上举报）。
 * 演示态走 ../demo/ext/fraud-core 内存库（同步、无网络）；后台态走 /audit/v1/fraud/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/fraud-core';
import type {
  CaseCreateCmd,
  CaseQuery,
  FraudCase,
  FraudInvestigation,
  FraudRisk,
  FraudRiskLevel,
  FraudRiskQuery,
  FraudTicket,
  InvStage,
  InvestigationCreateCmd,
  InvestigationQuery,
  InvestigationUpdateCmd,
  ReportSubmitCmd,
  RiskCreateCmd,
  RiskStatus,
  RiskUpdateCmd,
  TicketQuery,
  TicketStatus,
  TicketUpdateCmd,
  TicketUrgency
} from '../demo/ext/fraud-core';
import type { PageData } from '../types';

registerNumericKeys(['amount', 'year', 'learnedCount', 'passRate', 'evidenceCount', 'total']);

const base = `${BASE}/fraud`;

export const fraudCoreApi = {
  risk: {
    tree: () =>
      via(
        () => demo.riskTree(),
        () => http<unknown[]>({ url: `${base}/risk/tree`, method: 'get' })
      ),
    page: (query: FraudRiskQuery) =>
      via(
        () => demo.riskPage(query),
        () => http<PageData<FraudRisk>>({ url: `${base}/risk/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.riskDetail(id),
        () => http<FraudRisk>({ url: `${base}/risk/${id}`, method: 'get' })
      ),
    create: (cmd: RiskCreateCmd) =>
      via(
        () => demo.riskCreate(cmd),
        () => http<string>({ url: `${base}/risk/create`, method: 'post', data: cmd })
      ),
    reassess: (id: string) =>
      via(
        () => demo.riskReassess(id),
        () => http({ url: `${base}/risk/${id}/reassess`, method: 'post' })
      ),
    update: (id: string, cmd: RiskUpdateCmd) =>
      via(
        () => demo.riskUpdate(id, cmd),
        () => http({ url: `${base}/risk/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.riskRemove(id),
        () => http({ url: `${base}/risk/${id}`, method: 'delete' })
      ),
    setStatus: (id: string, status: RiskStatus) =>
      via(
        () => demo.riskSetStatus(id, status),
        () => http({ url: `${base}/risk/${id}/status`, method: 'post', data: { status } })
      ),
    units: () =>
      via(
        () => demo.riskUnits(),
        () => http<string[]>({ url: `${base}/risk/units`, method: 'get' })
      )
  },

  case: {
    page: (query: CaseQuery) =>
      via(
        () => demo.casePage(query),
        () => http<PageData<FraudCase>>({ url: `${base}/case/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.caseDetail(id),
        () => http<FraudCase>({ url: `${base}/case/${id}`, method: 'get' })
      ),
    learn: (id: string) =>
      via(
        () => demo.caseLearn(id),
        () => http({ url: `${base}/case/${id}/learn`, method: 'post' })
      ),
    create: (cmd: CaseCreateCmd) =>
      via(
        () => demo.caseCreate(cmd),
        () => http<string>({ url: `${base}/case/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: CaseCreateCmd) =>
      via(
        () => demo.caseUpdate(id, cmd),
        () => http({ url: `${base}/case/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.caseRemove(id),
        () => http({ url: `${base}/case/${id}`, method: 'delete' })
      ),
    industries: () =>
      via(
        () => demo.caseIndustries(),
        () => http<string[]>({ url: `${base}/case/industries`, method: 'get' })
      )
  },

  ticket: {
    page: (query: TicketQuery) =>
      via(
        () => demo.ticketPage(query),
        () => http<PageData<FraudTicket>>({ url: `${base}/ticket/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.ticketDetail(id),
        () => http<FraudTicket>({ url: `${base}/ticket/${id}`, method: 'get' })
      ),
    stats: () =>
      via(
        () => demo.ticketStats(),
        () => http<Record<string, number>>({ url: `${base}/ticket/stats`, method: 'get' })
      ),
    accept: (id: string, handler: string, dept: string) =>
      via(
        () => demo.ticketAccept(id, handler, dept),
        () => http({ url: `${base}/ticket/${id}/accept`, method: 'post', data: { handler, dept } })
      ),
    reject: (id: string, note: string) =>
      via(
        () => demo.ticketReject(id, note),
        () => http({ url: `${base}/ticket/${id}/reject`, method: 'post', data: { note } })
      ),
    assign: (id: string, handler: string, dept: string) =>
      via(
        () => demo.ticketAssign(id, handler, dept),
        () => http({ url: `${base}/ticket/${id}/assign`, method: 'post', data: { handler, dept } })
      ),
    conclude: (id: string, conclusion: string, feedback: string) =>
      via(
        () => demo.ticketConclude(id, conclusion, feedback),
        () => http({ url: `${base}/ticket/${id}/conclude`, method: 'post', data: { conclusion, feedback } })
      ),
    update: (id: string, cmd: TicketUpdateCmd) =>
      via(
        () => demo.ticketUpdate(id, cmd),
        () => http({ url: `${base}/ticket/${id}/update`, method: 'post', data: cmd })
      ),
    advance: (id: string, note?: string, operator?: string) =>
      via(
        () => demo.ticketAdvance(id, note, operator),
        () => http<TicketStatus>({ url: `${base}/ticket/${id}/advance`, method: 'post', data: { note, operator } })
      ),
    interviewAdd: (id: string, cmd: { person: string; date: string; summary: string }) =>
      via(
        () => demo.ticketInterviewAdd(id, cmd),
        () => http<string>({ url: `${base}/ticket/${id}/interview`, method: 'post', data: cmd })
      ),
    interviewRemove: (id: string, interviewId: string) =>
      via(
        () => demo.ticketInterviewRemove(id, interviewId),
        () => http({ url: `${base}/ticket/${id}/interview/${interviewId}`, method: 'delete' })
      ),
    evidenceAdd: (id: string, cmd: { name: string; type: string; date: string }) =>
      via(
        () => demo.ticketEvidenceAdd(id, cmd),
        () => http<string>({ url: `${base}/ticket/${id}/evidence`, method: 'post', data: cmd })
      ),
    evidenceRemove: (id: string, evidenceId: string) =>
      via(
        () => demo.ticketEvidenceRemove(id, evidenceId),
        () => http({ url: `${base}/ticket/${id}/evidence/${evidenceId}`, method: 'delete' })
      ),
    memberAdd: (id: string, cmd: { name: string; role: string }) =>
      via(
        () => demo.ticketMemberAdd(id, cmd),
        () => http({ url: `${base}/ticket/${id}/member`, method: 'post', data: cmd })
      ),
    memberRemove: (id: string, name: string) =>
      via(
        () => demo.ticketMemberRemove(id, name),
        () => http({ url: `${base}/ticket/${id}/member`, method: 'delete', params: { name } })
      ),
    categories: () =>
      via(
        () => demo.ticketCategories(),
        () => http<string[]>({ url: `${base}/ticket/categories`, method: 'get' })
      )
  },

  investigation: {
    page: (query: InvestigationQuery) =>
      via(
        () => demo.investigationPage(query),
        () => http<PageData<FraudInvestigation>>({ url: `${base}/investigation/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.investigationDetail(id),
        () => http<FraudInvestigation>({ url: `${base}/investigation/${id}`, method: 'get' })
      ),
    leaders: () =>
      via(
        () => demo.investigationLeaders(),
        () => http<string[]>({ url: `${base}/investigation/leaders`, method: 'get' })
      ),
    create: (cmd: InvestigationCreateCmd) =>
      via(
        () => demo.investigationCreate(cmd),
        () => http<string>({ url: `${base}/investigation/create`, method: 'post', data: cmd })
      ),
    advance: (id: string) =>
      via(
        () => demo.investigationAdvance(id),
        () => http({ url: `${base}/investigation/${id}/advance`, method: 'post' })
      ),
    update: (id: string, cmd: InvestigationUpdateCmd) =>
      via(
        () => demo.investigationUpdate(id, cmd),
        () => http({ url: `${base}/investigation/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.investigationRemove(id),
        () => http({ url: `${base}/investigation/${id}`, method: 'delete' })
      ),
    setEvidence: (id: string, count: number) =>
      via(
        () => demo.investigationSetEvidence(id, count),
        () => http({ url: `${base}/investigation/${id}/evidence`, method: 'post', data: { count } })
      ),
    templateAdd: (id: string, tpl: string) =>
      via(
        () => demo.investigationAddTemplate(id, tpl),
        () => http({ url: `${base}/investigation/${id}/template`, method: 'post', data: { tpl } })
      ),
    templateRemove: (id: string, index: number) =>
      via(
        () => demo.investigationRemoveTemplate(id, index),
        () => http({ url: `${base}/investigation/${id}/template/${index}`, method: 'delete' })
      )
  },

  report: {
    submit: (cmd: ReportSubmitCmd) =>
      via(
        () => demo.reportSubmit(cmd),
        () =>
          http<{ ticketCode: string; queryCode: string }>({ url: `${base}/report/submit`, method: 'post', data: cmd })
      ),
    query: (queryCode: string) =>
      via(
        () => demo.queryTicket(queryCode),
        () => http<FraudTicket>({ url: `${base}/report/query`, method: 'get', params: { queryCode } })
      ),
    demoCodes: () =>
      via(
        () => demo.demoQueryCodes(),
        () => http<string[]>({ url: `${base}/report/demo-codes`, method: 'get' })
      )
  }
};

export type { FraudRiskLevel, TicketStatus, TicketUrgency, InvStage };

export default fraudCoreApi;
