/**
 * 20261225-chenweihua：FE-W15 合规治理 / 义务库 / 风险点 / 法规变更 / 合规审查 数据出口。
 * 演示态走 ../demo/ext/compliance-core 内存库（同步、无网络）；后台态走 /audit/v1/compliance/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/compliance-core';
import type {
  ComplianceGoal,
  ComplianceObligation,
  ComplianceOrg,
  CompliancePlan,
  ComplianceReview,
  ComplianceRiskPoint,
  LawChange,
  LawImpactMatrix,
  LawRemediationTask,
  ObligationQuery,
  ReviewCreateCmd,
  ReviewOpinion,
  ReviewQuery,
  RiskPointCmd,
  RiskPointQuery
} from '../demo/ext/compliance-core';

registerNumericKeys(['progress', 'inherentScore', 'residualScore', 'level', 'checked']);

const base = `${BASE}/compliance`;

export const complianceApi = {
  gov: {
    orgs: () =>
      via(
        () => demo.govOrgList(),
        () => http<ComplianceOrg[]>({ url: `${base}/gov/orgs`, method: 'get' })
      ),
    plans: () =>
      via(
        () => demo.govPlanList(),
        () => http<CompliancePlan[]>({ url: `${base}/gov/plans`, method: 'get' })
      ),
    goals: () =>
      via(
        () => demo.govGoalList(),
        () => http<ComplianceGoal[]>({ url: `${base}/gov/goals`, method: 'get' })
      )
  },

  obligation: {
    page: (query: ObligationQuery) =>
      via(
        () => demo.obligationPage(query),
        () =>
          http<{ rows: ComplianceObligation[]; total: number }>({
            url: `${base}/obligation/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.obligationDetail(id),
        () => http<ComplianceObligation>({ url: `${base}/obligation/${id}`, method: 'get' })
      ),
    stats: () =>
      via(
        () => demo.obligationStats(),
        () =>
          http<{ total: number; unmapped: number; mapped: number; updating: number }>({
            url: `${base}/obligation/stats`,
            method: 'get'
          })
      )
  },

  risk: {
    page: (query: RiskPointQuery) =>
      via(
        () => demo.riskPointPage(query),
        () =>
          http<{ rows: ComplianceRiskPoint[]; total: number }>({
            url: `${base}/risk/page`,
            method: 'get',
            params: query
          })
      ),
    top: (limit = 5) =>
      via(
        () => demo.riskPointTop(limit),
        () => http<ComplianceRiskPoint[]>({ url: `${base}/risk/top`, method: 'get', params: { limit } })
      ),
    detail: (id: string) =>
      via(
        () => demo.riskPointDetail(id),
        () => http<ComplianceRiskPoint>({ url: `${base}/risk/${id}`, method: 'get' })
      ),
    create: (cmd: RiskPointCmd) =>
      via(
        () => demo.riskPointCreate(cmd),
        () => http<string>({ url: `${base}/risk/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: RiskPointCmd) =>
      via(
        () => demo.riskPointUpdate(id, cmd),
        () => http({ url: `${base}/risk/${id}/update`, method: 'post', data: cmd })
      )
  },

  law: {
    list: () =>
      via(
        () => demo.lawChangeList(),
        () => http<LawChange[]>({ url: `${base}/law-change/list`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.lawChangeDetail(id),
        () => http<LawChange>({ url: `${base}/law-change/${id}`, method: 'get' })
      ),
    saveMatrix: (id: string, matrix: LawImpactMatrix, taskTitles: string[]) =>
      via(
        () => demo.lawSaveMatrix(id, matrix, taskTitles),
        () =>
          http<LawRemediationTask[]>({
            url: `${base}/law-change/${id}/matrix`,
            method: 'post',
            data: { matrix, taskTitles }
          })
      ),
    advance: (id: string, status: LawChange['status']) =>
      via(
        () => demo.lawAdvanceStatus(id, status),
        () => http({ url: `${base}/law-change/${id}/status`, method: 'post', data: { status } })
      )
  },

  review: {
    page: (query: ReviewQuery) =>
      via(
        () => demo.reviewPage(query),
        () =>
          http<{ rows: ComplianceReview[]; total: number }>({
            url: `${base}/review/page`,
            method: 'get',
            params: query
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.reviewDetail(id),
        () => http<ComplianceReview>({ url: `${base}/review/${id}`, method: 'get' })
      ),
    create: (cmd: ReviewCreateCmd) =>
      via(
        () => demo.reviewCreate(cmd),
        () => http<string>({ url: `${base}/review/create`, method: 'post', data: cmd })
      ),
    toggleCheck: (id: string, itemId: string) =>
      via(
        () => demo.reviewToggleCheck(id, itemId),
        () => http({ url: `${base}/review/${id}/check/${itemId}`, method: 'post' })
      ),
    saveOpinion: (id: string, opinion: ReviewOpinion) =>
      via(
        () => demo.reviewSaveOpinion(id, opinion),
        () => http({ url: `${base}/review/${id}/opinion`, method: 'post', data: opinion })
      ),
    signoff: (id: string, remark: string) =>
      via(
        () => demo.reviewSignoff(id, remark),
        () => http({ url: `${base}/review/${id}/signoff`, method: 'post', data: { remark } })
      ),
    reject: (id: string, remark: string) =>
      via(
        () => demo.reviewReject(id, remark),
        () => http({ url: `${base}/review/${id}/reject`, method: 'post', data: { remark } })
      )
  }
};

export default complianceApi;
