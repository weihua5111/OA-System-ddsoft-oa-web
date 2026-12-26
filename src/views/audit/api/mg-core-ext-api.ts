/**
 * 20261225-chenweihua：W25 AI 模型治理数据出口（模型 / 场景 / 实验 / 治理）。
 * 演示态走 ../demo/ext/mg-core 内存库；后台态走 /audit/v1/mg/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/mg-core';
import type {
  AiExperiment,
  AiModel,
  AiScene,
  ApprovalQuery,
  AssessmentCmd,
  AssessmentQuery,
  EvalSet,
  ExperimentQuery,
  GovernancePolicy,
  ManualReview,
  ModelCmd,
  ModelQuery,
  OfflineApproval,
  RiskAssessment,
  SceneCmd,
  SceneQuery
} from '../demo/ext/mg-core';
import type { PageData } from '../types';

registerNumericKeys([
  'callVolume',
  'costWan',
  'evalScore',
  'accuracy',
  'satisfaction',
  'takeover',
  'usage',
  'sampleSize',
  'scoreA',
  'scoreB',
  'size',
  'total'
]);

export const mgApi = {
  model: {
    page: (query: ModelQuery) =>
      via(
        () => demo.modelPage(query),
        () => http<PageData<AiModel>>({ url: `${BASE}/mg/model/page`, method: 'get', params: query })
      ),
    detail: (code: string) =>
      via(
        () => demo.modelDetail(code),
        () => http<AiModel>({ url: `${BASE}/mg/model/${code}`, method: 'get' })
      ),
    vendors: () =>
      via(
        () => demo.modelVendors(),
        () => http<string[]>({ url: `${BASE}/mg/model/vendors`, method: 'get' })
      ),
    create: (cmd: ModelCmd) =>
      via(
        () => demo.modelCreate(cmd),
        () => http<string>({ url: `${BASE}/mg/model/create`, method: 'post', data: cmd })
      ),
    status: (code: string, status: AiModel['status']) =>
      via(
        () => demo.modelSetStatus(code, status),
        () => http({ url: `${BASE}/mg/model/${code}/status`, method: 'post', data: { status } })
      )
  },

  scene: {
    page: (query: SceneQuery) =>
      via(
        () => demo.scenePage(query),
        () => http<PageData<AiScene>>({ url: `${BASE}/mg/scene/page`, method: 'get', params: query })
      ),
    detail: (code: string) =>
      via(
        () => demo.sceneDetail(code),
        () => http<AiScene>({ url: `${BASE}/mg/scene/${code}`, method: 'get' })
      ),
    depts: () =>
      via(
        () => demo.sceneDepts(),
        () => http<string[]>({ url: `${BASE}/mg/scene/depts`, method: 'get' })
      ),
    create: (cmd: SceneCmd) =>
      via(
        () => demo.sceneCreate(cmd),
        () => http<string>({ url: `${BASE}/mg/scene/create`, method: 'post', data: cmd })
      ),
    status: (code: string, status: AiScene['status']) =>
      via(
        () => demo.sceneSetStatus(code, status),
        () => http({ url: `${BASE}/mg/scene/${code}/status`, method: 'post', data: { status } })
      )
  },

  experiment: {
    page: (query: ExperimentQuery) =>
      via(
        () => demo.experimentPage(query),
        () => http<PageData<AiExperiment>>({ url: `${BASE}/mg/experiment/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.experimentDetail(id),
        () => http<AiExperiment>({ url: `${BASE}/mg/experiment/${id}`, method: 'get' })
      ),
    evalSets: () =>
      via(
        () => demo.evalSetList(),
        () => http<EvalSet[]>({ url: `${BASE}/mg/experiment/eval-sets`, method: 'get' })
      ),
    create: (cmd: demo.ExperimentCmd) =>
      via(
        () => demo.experimentCreate(cmd),
        () => http<string>({ url: `${BASE}/mg/experiment/create`, method: 'post', data: cmd })
      )
  },

  governance: {
    policies: () =>
      via(
        () => demo.policyList(),
        () => http<GovernancePolicy[]>({ url: `${BASE}/mg/governance/policies`, method: 'get' })
      ),
    assessments: (query: AssessmentQuery) =>
      via(
        () => demo.assessmentPage(query),
        () => http<PageData<RiskAssessment>>({ url: `${BASE}/mg/assessment/page`, method: 'get', params: query })
      ),
    reviews: () =>
      via(
        () => demo.reviewList(),
        () => http<ManualReview[]>({ url: `${BASE}/mg/governance/reviews`, method: 'get' })
      ),
    approvals: (query: ApprovalQuery) =>
      via(
        () => demo.approvalPage(query),
        () => http<PageData<OfflineApproval>>({ url: `${BASE}/mg/approval/page`, method: 'get', params: query })
      ),
    startAssessment: (cmd: AssessmentCmd) =>
      via(
        () => demo.createAssessment(cmd),
        () => http<string>({ url: `${BASE}/mg/assessment/create`, method: 'post', data: cmd })
      ),
    decideApproval: (id: string, decision: OfflineApproval['status'], note: string) =>
      via(
        () => demo.approvalDecide(id, decision, note),
        () => http({ url: `${BASE}/mg/approval/${id}/decide`, method: 'post', data: { decision, note } })
      )
  }
};

export default mgApi;
