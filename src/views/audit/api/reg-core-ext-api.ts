/**
 * 20261225-chenweihua：W24 监管科技数据出口。
 * 演示态走 ../demo/ext/reg-core 内存库（同步、无网络）；后台态走 /audit/v1/regtech/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/reg-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/reg-core';
import type {
  CertStatus,
  InquiryRegStatus,
  NewsImportance,
  PenaltyType,
  RegCert,
  RegInquiry,
  RegNews,
  RegPenalty,
  RegReport,
  ReportStatus,
  SimulationRecord,
  SimulationScenario
} from '../demo/ext/reg-core';
import type { PageData } from '../types';

registerNumericKeys(['fineWan', 'year', 'score', 'read', 'total']);

export const regCoreApi = {
  news: {
    page: (params: {
      agency?: string | null;
      importance?: NewsImportance | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.newsPage(params),
        () => http<PageData<RegNews>>({ url: `${BASE}/regtech/news/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.newsDetail(id),
        () => http<RegNews>({ url: `${BASE}/regtech/news/${id}`, method: 'get' })
      ),
    markRead: (id: string) =>
      via(
        () => demo.newsMarkRead(id),
        () => http({ url: `${BASE}/regtech/news/${id}/read`, method: 'post' })
      ),
    create: (cmd: {
      title: string;
      agency: string;
      domain: string;
      importance: NewsImportance;
      summary: string;
      impactAnalysis: string;
    }) =>
      via(
        () => demo.newsCreate(cmd),
        () => http<string>({ url: `${BASE}/regtech/news/create`, method: 'post', data: cmd })
      )
  },

  report: {
    page: (params: {
      status?: ReportStatus | null;
      agency?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.reportPage(params),
        () => http<PageData<RegReport>>({ url: `${BASE}/regtech/report/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.reportDetail(id),
        () => http<RegReport>({ url: `${BASE}/regtech/report/${id}`, method: 'get' })
      ),
    fill: (id: string, cmd: { content: string }) =>
      via(
        () => demo.reportFill(id, cmd),
        () => http({ url: `${BASE}/regtech/report/${id}/fill`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.reportSubmit(id),
        () => http({ url: `${BASE}/regtech/report/${id}/submit`, method: 'post' })
      )
  },

  inquiry: {
    page: (params: {
      agency?: string | null;
      status?: InquiryRegStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.regInquiryPage(params),
        () => http<PageData<RegInquiry>>({ url: `${BASE}/regtech/inquiry/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.regInquiryDetail(id),
        () => http<RegInquiry>({ url: `${BASE}/regtech/inquiry/${id}`, method: 'get' })
      ),
    submitReply: (id: string, cmd: { draftReply: string }) =>
      via(
        () => demo.regInquirySubmitReply(id, cmd),
        () => http({ url: `${BASE}/regtech/inquiry/${id}/reply`, method: 'post', data: cmd })
      )
  },

  penalty: {
    page: (params: {
      agency?: string | null;
      penaltyType?: PenaltyType | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.penaltyPage(params),
        () => http<PageData<RegPenalty>>({ url: `${BASE}/regtech/penalty/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.penaltyDetail(id),
        () => http<RegPenalty>({ url: `${BASE}/regtech/penalty/${id}`, method: 'get' })
      ),
    create: (cmd: {
      caseName: string;
      agency: string;
      target: string;
      penaltyType: PenaltyType;
      fineWan: number;
      year: number;
      violation: string;
      basis: string;
      result: string;
      lesson: string;
    }) =>
      via(
        () => demo.penaltyCreate(cmd),
        () => http<string>({ url: `${BASE}/regtech/penalty/create`, method: 'post', data: cmd })
      )
  },

  simulation: {
    scenarios: () =>
      via(
        () => demo.scenarioList(),
        () => http<SimulationScenario[]>({ url: `${BASE}/regtech/simulation/scenarios`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.scenarioDetail(id),
        () => http<SimulationScenario>({ url: `${BASE}/regtech/simulation/scenario/${id}`, method: 'get' })
      ),
    submitDecision: (cmd: { scenarioId: string; optionKey: string; participant: string }) =>
      via(
        () => demo.simulationSubmitDecision(cmd),
        () => http<SimulationRecord>({ url: `${BASE}/regtech/simulation/decide`, method: 'post', data: cmd })
      ),
    records: (params: { keyword?: string; scenarioId?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.recordPage(params),
        () => http<PageData<SimulationRecord>>({ url: `${BASE}/regtech/simulation/records`, method: 'get', params })
      )
  },

  cert: {
    page: (params: {
      status?: CertStatus | null;
      holder?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.certPage(params),
        () => http<PageData<RegCert>>({ url: `${BASE}/regtech/cert/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.certDetail(id),
        () => http<RegCert>({ url: `${BASE}/regtech/cert/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      no: string;
      holder: string;
      issuer: string;
      category: string;
      validUntil: string;
      remark: string;
    }) =>
      via(
        () => demo.certCreate(cmd),
        () => http<string>({ url: `${BASE}/regtech/cert/create`, method: 'post', data: cmd })
      ),
    renew: (id: string, cmd: { validUntil: string }) =>
      via(
        () => demo.certRenew(id, cmd),
        () => http({ url: `${BASE}/regtech/cert/${id}/renew`, method: 'post', data: cmd })
      )
  }
};

export default regCoreApi;
