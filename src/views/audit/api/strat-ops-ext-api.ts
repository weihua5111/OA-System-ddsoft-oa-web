/**
 * 20261225-chenweihua：W19 战略审计运营域数据出口（投资审计 / 经济责任 / 战略研究 / 战略诊断）。
 * 演示态走 ../demo/ext/strat-ops 内存库（同步、无网络）；后台态走 /audit/v1/strat/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/strat-ops.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/strat-ops';
import type {
  DiagnosisDimension,
  DiagnosisDimensionScore,
  DiagnosisIssue,
  EconResp,
  InvestProject,
  InvestStage,
  InvestStatus,
  IssuePriority,
  IssueStatus,
  ResearchStatus,
  ResearchTopic,
  RespGrade
} from '../demo/ext/strat-ops';
import type { PageData } from '../types';

registerNumericKeys(['budget', 'actual', 'deviation', 'strategyScore', 'opsScore', 'totalScore', 'score', 'target']);

export const stratOpsApi = {
  invest: {
    page: (params: {
      field?: string | null;
      stage?: InvestStage | null;
      status?: InvestStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.investPage(params),
        () => http<PageData<InvestProject>>({ url: `${BASE}/strat/invest/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.investDetail(id),
        () => http<InvestProject>({ url: `${BASE}/strat/invest/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      field: string;
      stage: InvestStage;
      budget: number;
      actual: number;
      ownerName: string;
      startAt: string;
      note: string;
    }) =>
      via(
        () => demo.investCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/invest/create`, method: 'post', data: cmd })
      )
  },

  econResp: {
    page: (params: {
      year?: number | null;
      grade?: RespGrade | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.econRespPage(params),
        () => http<PageData<EconResp>>({ url: `${BASE}/strat/econ-resp/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.econRespDetail(id),
        () => http<EconResp>({ url: `${BASE}/strat/econ-resp/${id}`, method: 'get' })
      ),
    conclude: (id: string) =>
      via(
        () => demo.econRespConclude(id),
        () => http<EconResp>({ url: `${BASE}/strat/econ-resp/${id}/conclude`, method: 'post' })
      )
  },

  research: {
    page: (params: {
      field?: string | null;
      status?: ResearchStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.researchPage(params),
        () => http<PageData<ResearchTopic>>({ url: `${BASE}/strat/research/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.researchDetail(id),
        () => http<ResearchTopic>({ url: `${BASE}/strat/research/${id}`, method: 'get' })
      ),
    create: (cmd: { name: string; field: string; ownerName: string; outputForm: string; summary: string }) =>
      via(
        () => demo.researchCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/research/create`, method: 'post', data: cmd })
      ),
    submit: (id: string, summary: string) =>
      via(
        () => demo.researchSubmit(id, summary),
        () => http<ResearchTopic>({ url: `${BASE}/strat/research/${id}/submit`, method: 'post', data: { summary } })
      )
  },

  diagnosis: {
    dimensions: () =>
      via(
        () => demo.diagnosisDimensions(),
        () => http<DiagnosisDimensionScore[]>({ url: `${BASE}/strat/diagnosis/dimensions`, method: 'get' })
      ),
    issuePage: (params: {
      dimension?: DiagnosisDimension | null;
      priority?: IssuePriority | null;
      status?: IssueStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.diagnosisIssuePage(params),
        () => http<PageData<DiagnosisIssue>>({ url: `${BASE}/strat/diagnosis/issue/page`, method: 'get', params })
      ),
    issueDetail: (id: string) =>
      via(
        () => demo.diagnosisIssueDetail(id),
        () => http<DiagnosisIssue>({ url: `${BASE}/strat/diagnosis/issue/${id}`, method: 'get' })
      ),
    rerun: () =>
      via(
        () => demo.diagnosisRerun(),
        () => http<DiagnosisDimensionScore[]>({ url: `${BASE}/strat/diagnosis/rerun`, method: 'post' })
      ),
    issueStatus: (id: string, status: IssueStatus) =>
      via(
        () => demo.diagnosisIssueStatus(id, status),
        () => http({ url: `${BASE}/strat/diagnosis/issue/${id}/status`, method: 'post', data: { status } })
      )
  }
};

export default stratOpsApi;

// 20261227-C10 深度补齐：增改删 / 流转包装（演示内存态 + 后台契约双态）。
export const c10StratOpsApi = {
  invest: {
    update: (id: string, cmd: demo.InvestUpdateCmd) =>
      via(
        () => demo.investUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/invest/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.investRemove(id),
        () => http({ url: `${BASE}/strat/invest/${id}/remove`, method: 'post' })
      ),
    status: (id: string, status: InvestStatus) =>
      via(
        () => demo.investStatus(id, status),
        () => http({ url: `${BASE}/strat/invest/${id}/status`, method: 'post', data: { status } })
      )
  },
  econResp: {
    create: (cmd: demo.EconRespCmd) =>
      via(
        () => demo.econRespCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/econ-resp/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.EconRespCmd) =>
      via(
        () => demo.econRespUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/econ-resp/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.econRespRemove(id),
        () => http({ url: `${BASE}/strat/econ-resp/${id}/remove`, method: 'post' })
      )
  },
  research: {
    update: (id: string, cmd: demo.ResearchUpdateCmd) =>
      via(
        () => demo.researchUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/research/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.researchRemove(id),
        () => http({ url: `${BASE}/strat/research/${id}/remove`, method: 'post' })
      )
  },
  diagnosis: {
    issueCreate: (cmd: demo.DiagnosisIssueCmd) =>
      via(
        () => demo.diagnosisIssueCreate(cmd),
        () => http<string>({ url: `${BASE}/strat/diagnosis/issue/create`, method: 'post', data: cmd })
      ),
    issueUpdate: (id: string, cmd: demo.DiagnosisIssueCmd) =>
      via(
        () => demo.diagnosisIssueUpdate(id, cmd),
        () => http({ url: `${BASE}/strat/diagnosis/issue/${id}/update`, method: 'post', data: cmd })
      ),
    issueRemove: (id: string) =>
      via(
        () => demo.diagnosisIssueRemove(id),
        () => http({ url: `${BASE}/strat/diagnosis/issue/${id}/remove`, method: 'post' })
      ),
    dimensionUpdate: (key: DiagnosisDimension, cmd: demo.DimensionUpdateCmd) =>
      via(
        () => demo.diagnosisDimensionUpdate(key, cmd),
        () =>
          http({
            url: `${BASE}/strat/diagnosis/dimension/${key}/update`,
            method: 'post',
            data: cmd
          })
      )
  }
};
