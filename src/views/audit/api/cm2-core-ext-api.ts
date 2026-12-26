/**
 * 20261225-chenweihua：W40 合规体系 2.0 数据出口。
 * 演示态走 ../demo/ext/cm2-core 内存库（同步、无网络）；后台态走 /audit/v1/cm2/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/cm2-core';
import type {
  Appraise,
  CompPlan,
  CompReview,
  CompRisk,
  Consult,
  Cpa,
  Declaration,
  HandbookClause,
  KpiItem,
  Obligation,
  OpinionType,
  RetrainTask,
  ReviewType,
  ScopeRule,
  SmartGoal,
  Thirdparty,
  TrainPlan,
  TrainRecord,
  Whistle
} from '../demo/ext/cm2-core';

registerNumericKeys([
  'value',
  'progress',
  'score',
  'likelihood',
  'impact',
  'amount',
  'headcount',
  'passRate',
  'reopenCount',
  'attend',
  'total'
]);

const base = `${BASE}/cm2`;

export const cm2CoreApi = {
  cockpit: {
    kpis: () =>
      via(
        () => demo.cockpitKpis(),
        () => http<KpiItem[]>({ url: `${base}/cockpit/kpis`, method: 'get' })
      ),
    heat: () =>
      via(
        () => demo.heatCells(),
        () => http({ url: `${base}/cockpit/heat`, method: 'get' })
      ),
    governance: () =>
      via(
        () => demo.governance(),
        () => http({ url: `${base}/cockpit/governance`, method: 'get' })
      ),
    policy: () =>
      via(
        () => demo.policy(),
        () => http({ url: `${base}/cockpit/policy`, method: 'get' })
      ),
    goals: () =>
      via(
        () => demo.goals(),
        () => http<SmartGoal[]>({ url: `${base}/cockpit/goals`, method: 'get' })
      ),
    plans: () =>
      via(
        () => demo.plans(),
        () => http<CompPlan[]>({ url: `${base}/cockpit/plans`, method: 'get' })
      )
  },
  obligation: {
    list: (query: Record<string, unknown>) =>
      via(
        () => demo.obligationList(query),
        () => http<Obligation[]>({ url: `${base}/obligation/list`, method: 'get', params: query })
      ),
    save: (cmd: Partial<Obligation>) =>
      via(
        () => demo.obligationSave(cmd),
        () => http<string>({ url: `${base}/obligation/save`, method: 'post', data: cmd })
      )
  },
  risk: {
    list: () =>
      via(
        () => demo.riskList(),
        () => http<CompRisk[]>({ url: `${base}/risk/list`, method: 'get' })
      ),
    reassess: (
      id: string,
      cmd: { likelihood: number; impact: number; cause: string; suggestion: string; measure: string }
    ) =>
      via(
        () => demo.riskReassess(id, cmd),
        () => http<CompRisk>({ url: `${base}/risk/${id}/reassess`, method: 'post', data: cmd })
      ),
    report: () =>
      via(
        () => demo.riskReport(),
        () => http({ url: `${base}/risk/report`, method: 'get' })
      )
  },
  review: {
    list: (query: Record<string, unknown>) =>
      via(
        () => demo.reviewList(query),
        () => http<CompReview[]>({ url: `${base}/review/list`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.reviewDetail(id),
        () => http<CompReview>({ url: `${base}/review/${id}`, method: 'get' })
      ),
    saveOpinion: (
      id: string,
      cmd: { opinion: OpinionType; opinionText: string; clauseRef: string; riskPoint: string }
    ) =>
      via(
        () => demo.reviewSaveOpinion(id, cmd),
        () => http({ url: `${base}/review/${id}/opinion`, method: 'post', data: cmd })
      ),
    accept: (id: string) =>
      via(
        () => demo.reviewAccept(id),
        () => http({ url: `${base}/review/${id}/accept`, method: 'post' })
      ),
    receipt: (id: string) =>
      via(
        () => demo.reviewReceipt(id),
        () => http<string>({ url: `${base}/review/${id}/receipt`, method: 'post' })
      ),
    scopeRules: () =>
      via(
        () => demo.scopeRuleList(),
        () => http<ScopeRule[]>({ url: `${base}/review/scope-rules`, method: 'get' })
      ),
    scopeToggle: (id: string) =>
      via(
        () => demo.scopeRuleToggle(id),
        () => http({ url: `${base}/review/scope/${id}/toggle`, method: 'post' })
      ),
    checkBlock: (cmd: { type: ReviewType; amount: number }) =>
      via(
        () => demo.checkBlock(cmd),
        () => http({ url: `${base}/review/check-block`, method: 'post', data: cmd })
      )
  },
  handbook: {
    sections: () =>
      via(
        () => demo.handbookSections(),
        () => http({ url: `${base}/handbook/sections`, method: 'get' })
      ),
    clauses: (section?: string) =>
      via(
        () => demo.clauseList(section),
        () => http<HandbookClause[]>({ url: `${base}/handbook/clauses`, method: 'get', params: { section } })
      ),
    confirm: (id: string) =>
      via(
        () => demo.clauseConfirm(id),
        () => http({ url: `${base}/handbook/clause/${id}/confirm`, method: 'post' })
      ),
    posts: () =>
      via(
        () => demo.postMatrix(),
        () => http({ url: `${base}/handbook/posts`, method: 'get' })
      ),
    unsigned: () =>
      via(
        () => demo.unsignedList(),
        () => http({ url: `${base}/handbook/unsigned`, method: 'get' })
      ),
    declarations: () =>
      via(
        () => demo.declarations(),
        () => http<Declaration[]>({ url: `${base}/handbook/declarations`, method: 'get' })
      ),
    submitDeclaration: (cmd: {
      kind: Declaration['kind'];
      counterparty: string;
      relation: string;
      description: string;
      amount: number;
    }) =>
      via(
        () => demo.declarationSubmit(cmd),
        () => http({ url: `${base}/handbook/declaration`, method: 'post', data: cmd })
      )
  },
  operation: {
    trainPlans: () =>
      via(
        () => demo.trainPlans(),
        () => http<TrainPlan[]>({ url: `${base}/operation/train-plans`, method: 'get' })
      ),
    trainRecords: () =>
      via(
        () => demo.trainRecords(),
        () => http<TrainRecord[]>({ url: `${base}/operation/train-records`, method: 'get' })
      ),
    retrainTasks: () =>
      via(
        () => demo.retrainTasks(),
        () => http<RetrainTask[]>({ url: `${base}/operation/retrain-tasks`, method: 'get' })
      ),
    consults: () =>
      via(
        () => demo.consultList(),
        () => http<Consult[]>({ url: `${base}/operation/consults`, method: 'get' })
      ),
    consultReply: (id: string, reply: string) =>
      via(
        () => demo.consultReply(id, reply),
        () => http({ url: `${base}/operation/consult/${id}/reply`, method: 'post', data: { reply } })
      ),
    whistles: () =>
      via(
        () => demo.whistleList(),
        () => http<Whistle[]>({ url: `${base}/operation/whistles`, method: 'get' })
      ),
    whistleDetail: (id: string) =>
      via(
        () => demo.whistleDetail(id),
        () => http<Whistle>({ url: `${base}/operation/whistle/${id}`, method: 'get' })
      ),
    thirdparties: () =>
      via(
        () => demo.thirdpartyList(),
        () => http<Thirdparty[]>({ url: `${base}/operation/thirdparties`, method: 'get' })
      ),
    abroadProjects: () =>
      via(
        () => demo.abroadProjects(),
        () => http({ url: `${base}/operation/abroad-projects`, method: 'get' })
      ),
    appraises: () =>
      via(
        () => demo.appraises(),
        () => http<Appraise[]>({ url: `${base}/operation/appraises`, method: 'get' })
      ),
    evalElements: () =>
      via(
        () => demo.evalElements(),
        () => http({ url: `${base}/operation/eval-elements`, method: 'get' })
      ),
    capas: () =>
      via(
        () => demo.capaList(),
        () => http<Cpa[]>({ url: `${base}/operation/capas`, method: 'get' })
      ),
    capaVerify: (id: string, valid: boolean) =>
      via(
        () => demo.capaVerify(id, valid),
        () => http({ url: `${base}/operation/capa/${id}/verify`, method: 'post', data: { valid } })
      ),
    reviewMeeting: () =>
      via(
        () => demo.reviewMeeting(),
        () => http({ url: `${base}/operation/review-meeting`, method: 'get' })
      ),
    culturePlan: () =>
      via(
        () => demo.culturePlan(),
        () => http<string>({ url: `${base}/operation/culture-plan`, method: 'get' })
      )
  }
};

export default cm2CoreApi;
