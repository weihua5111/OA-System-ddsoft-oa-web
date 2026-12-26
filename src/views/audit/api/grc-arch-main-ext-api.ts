/**
 * 20261225-chenweihua：W31 GRC 架构模块（主组）数据出口。
 * 演示态走 ../demo/ext/grc-arch-main 内存库（同步、无网络）；后台态走 /audit/v1/grc/arch/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/grc-arch-main';
import type {
  ArchOverview,
  DomainKey,
  GrcReport,
  GrcTerm,
  MaturityDimension,
  MergeItem,
  MergeStatus,
  MergeSuggestion,
  MgmtReview,
  ReportStatus,
  ReviewStatus,
  SynergyItem,
  SynergyStatus,
  TermStatus
} from '../demo/ext/grc-arch-main';
import type { PageData } from '../types';

registerNumericKeys([
  'similarity',
  'score',
  'level',
  'progress',
  'inputCount',
  'outputCount',
  'decisionCount',
  'participants',
  'satisfaction'
]);

export const grcArchMainApi = {
  arch: {
    overview: () =>
      via(
        () => demo.archOverview(),
        () => http<ArchOverview>({ url: `${BASE}/grc/arch/overview`, method: 'get' })
      )
  },

  term: {
    page: (params: {
      domain?: DomainKey;
      status?: TermStatus;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.termPage(params),
        () => http<PageData<GrcTerm>>({ url: `${BASE}/grc/arch/term/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.termDetail(id),
        () => http<GrcTerm>({ url: `${BASE}/grc/arch/term/${id}`, method: 'get' })
      ),
    create: (cmd: { term: string; en: string; definition: string; domain: DomainKey; aliases: string[] }) =>
      via(
        () => demo.termCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/term/create`, method: 'post', data: cmd })
      )
  },

  merge: {
    page: (params: {
      suggestion?: MergeSuggestion;
      status?: MergeStatus;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.mergePage(params),
        () => http<PageData<MergeItem>>({ url: `${BASE}/grc/arch/merge/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.mergeDetail(id),
        () => http<MergeItem>({ url: `${BASE}/grc/arch/merge/${id}`, method: 'get' })
      ),
    decide: (id: string, decision: MergeSuggestion, reason: string) =>
      via(
        () => demo.mergeDecision(id, decision, reason),
        () => http({ url: `${BASE}/grc/arch/merge/${id}/decide`, method: 'post', data: { decision, reason } })
      )
  },

  synergy: {
    page: (params: {
      function?: DomainKey;
      status?: SynergyStatus;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.synergyPage(params),
        () => http<PageData<SynergyItem>>({ url: `${BASE}/grc/arch/synergy/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.synergyDetail(id),
        () => http<SynergyItem>({ url: `${BASE}/grc/arch/synergy/${id}`, method: 'get' })
      ),
    create: (cmd: { topic: string; functions: DomainKey[]; leadParty: string; description: string }) =>
      via(
        () => demo.synergyCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/synergy/create`, method: 'post', data: cmd })
      )
  },

  maturity: {
    dimensions: () =>
      via(
        () => demo.maturityDimensions(),
        () => http<MaturityDimension[]>({ url: `${BASE}/grc/arch/maturity/dimensions`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.maturityDetail(id),
        () => http<MaturityDimension>({ url: `${BASE}/grc/arch/maturity/${id}`, method: 'get' })
      ),
    evaluate: () =>
      via(
        () => demo.maturityEvaluate(),
        () => http<MaturityDimension[]>({ url: `${BASE}/grc/arch/maturity/evaluate`, method: 'post' })
      )
  },

  review: {
    page: (params: { year?: string; status?: ReviewStatus; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.reviewPage(params),
        () => http<PageData<MgmtReview>>({ url: `${BASE}/grc/arch/review/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.reviewDetail(id),
        () => http<MgmtReview>({ url: `${BASE}/grc/arch/review/${id}`, method: 'get' })
      ),
    create: (cmd: { period: string; host: string; date: string }) =>
      via(
        () => demo.reviewCreate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/review/create`, method: 'post', data: cmd })
      ),
    closeDecision: (decisionId: string) =>
      via(
        () => demo.reviewCloseDecision(decisionId),
        () => http({ url: `${BASE}/grc/arch/review/decision/${decisionId}/close`, method: 'post' })
      )
  },

  report: {
    page: (params: { status?: ReportStatus; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.reportPage(params),
        () => http<PageData<GrcReport>>({ url: `${BASE}/grc/arch/report/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.reportDetail(id),
        () => http<GrcReport>({ url: `${BASE}/grc/arch/report/${id}`, method: 'get' })
      ),
    generate: (cmd: { name: string; period: string }) =>
      via(
        () => demo.reportGenerate(cmd),
        () => http<string>({ url: `${BASE}/grc/arch/report/generate`, method: 'post', data: cmd })
      ),
    publish: (id: string) =>
      via(
        () => demo.reportPublish(id),
        () => http({ url: `${BASE}/grc/arch/report/${id}/publish`, method: 'post' })
      )
  }
};

export default grcArchMainApi;
