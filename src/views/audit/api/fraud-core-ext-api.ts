/**
 * 20261225-chenweihua：W07 舞弊举报核心域数据出口（风险库 / 案例 / 工单 / 调查项目 / 线上举报）。
 * 演示态走 ../demo/ext/fraud-core 内存库（同步、无网络）；后台态走 /audit/v1/fraud/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/fraud-core';
import type {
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
  ReportSubmitCmd,
  RiskCreateCmd,
  TicketQuery,
  TicketStatus,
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
