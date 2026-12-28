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
      ),
    update: (code: string, cmd: Partial<demo.ModelCmd>) =>
      via(
        () => demo.modelUpdate(code, cmd),
        () => http({ url: `${BASE}/mg/model/${code}`, method: 'put', data: cmd })
      ),
    remove: (code: string) =>
      via(
        () => demo.modelRemove(code),
        () => http({ url: `${BASE}/mg/model/${code}`, method: 'delete' })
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
      ),
    update: (code: string, cmd: Partial<demo.SceneCmd>) =>
      via(
        () => demo.sceneUpdate(code, cmd),
        () => http({ url: `${BASE}/mg/scene/${code}`, method: 'put', data: cmd })
      ),
    remove: (code: string) =>
      via(
        () => demo.sceneRemove(code),
        () => http({ url: `${BASE}/mg/scene/${code}`, method: 'delete' })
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
      ),
    remove: (id: string) =>
      via(
        () => demo.experimentRemove(id),
        () => http({ url: `${BASE}/mg/experiment/${id}`, method: 'delete' })
      ),
    evalSetCreate: (cmd: demo.MgEvalSetCmd) =>
      via(
        () => demo.evalSetCreate(cmd),
        () => http<EvalSet>({ url: `${BASE}/mg/experiment/eval-sets`, method: 'post', data: cmd })
      ),
    evalSetRemove: (id: string) =>
      via(
        () => demo.evalSetRemove(id),
        () => http({ url: `${BASE}/mg/experiment/eval-sets/${id}`, method: 'delete' })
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
      ),
    policyCreate: (cmd: demo.PolicyCmd) =>
      via(
        () => demo.policyCreate(cmd),
        () => http<GovernancePolicy>({ url: `${BASE}/mg/governance/policies`, method: 'post', data: cmd })
      ),
    policyUpdate: (id: string, cmd: Partial<demo.PolicyCmd>) =>
      via(
        () => demo.policyUpdate(id, cmd),
        () => http({ url: `${BASE}/mg/governance/policies/${id}`, method: 'put', data: cmd })
      ),
    policyRemove: (id: string) =>
      via(
        () => demo.policyRemove(id),
        () => http({ url: `${BASE}/mg/governance/policies/${id}`, method: 'delete' })
      ),
    assessmentUpdate: (id: string, cmd: demo.AssessmentUpdateCmd) =>
      via(
        () => demo.assessmentUpdate(id, cmd),
        () => http({ url: `${BASE}/mg/assessment/${id}`, method: 'put', data: cmd })
      ),
    assessmentRemove: (id: string) =>
      via(
        () => demo.assessmentRemove(id),
        () => http({ url: `${BASE}/mg/assessment/${id}`, method: 'delete' })
      ),
    reviewCreate: (cmd: demo.ReviewCmd) =>
      via(
        () => demo.reviewCreate(cmd),
        () => http<ManualReview>({ url: `${BASE}/mg/governance/reviews`, method: 'post', data: cmd })
      ),
    reviewRemove: (id: string) =>
      via(
        () => demo.reviewRemove(id),
        () => http({ url: `${BASE}/mg/governance/reviews/${id}`, method: 'delete' })
      ),
    approvalCreate: (cmd: demo.ApprovalCreateCmd) =>
      via(
        () => demo.approvalCreate(cmd),
        () => http<OfflineApproval>({ url: `${BASE}/mg/approval`, method: 'post', data: cmd })
      ),
    approvalWithdraw: (id: string) =>
      via(
        () => demo.approvalWithdraw(id),
        () => http({ url: `${BASE}/mg/approval/${id}`, method: 'delete' })
      )
  }
};

export default mgApi;
