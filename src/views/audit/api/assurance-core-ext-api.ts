/**
 * 20261225-chenweihua：W16 保证协同核心数据出口（保证地图 / 年度计划 / 依赖利用 / 外部审计 / 缺口分析）。
 * 演示态走 ../demo/ext/assurance-core 内存库（同步、无网络）；后台态走 /audit/v1/assurance/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/assurance-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/assurance-core';
import type {
  AssurancePlan,
  ExternalFirm,
  GapItem,
  MapDomain,
  PlanCmd,
  RelianceConclusion,
  RelianceItem
} from '../demo/ext/assurance-core';

registerNumericKeys([
  'items',
  'budget',
  'credibilityScore',
  'independence',
  'competence',
  'objectivity',
  'relevance',
  'timeliness'
]);

export const assuranceCoreApi = {
  map: {
    list: () =>
      via(
        () => demo.mapList(),
        () => http<MapDomain[]>({ url: `${BASE}/assurance/map/list`, method: 'get' })
      ),
    stats: () =>
      via(
        () => demo.mapStats(),
        () =>
          http<{ coverageRate: number; partialCount: number; missingCount: number; totalCells: number }>({
            url: `${BASE}/assurance/map/stats`,
            method: 'get'
          })
      ),
    create: (cmd: demo.MapDomainCmd) =>
      via(
        () => demo.mapDomainCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/map/create`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.mapDomainRemove(id),
        () => http({ url: `${BASE}/assurance/map/${id}/remove`, method: 'post' })
      ),
    cellUpdate: (domainId: string, line: demo.MapLine, cmd: demo.MapCellCmd) =>
      via(
        () => demo.mapCellUpdate(domainId, line, cmd),
        () => http({ url: `${BASE}/assurance/map/${domainId}/cell/${line}`, method: 'post', data: cmd })
      )
  },

  plan: {
    list: (query?: demo.PlanQuery) =>
      via(
        () => demo.planList(query),
        () => http<AssurancePlan[]>({ url: `${BASE}/assurance/plan/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.planGet(id),
        () => http<AssurancePlan>({ url: `${BASE}/assurance/plan/${id}`, method: 'get' })
      ),
    create: (cmd: PlanCmd) =>
      via(
        () => demo.planCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/plan/create`, method: 'post', data: cmd })
      ),
    status: (id: string, status: AssurancePlan['status']) =>
      via(
        () => demo.planStatus(id, status),
        () => http({ url: `${BASE}/assurance/plan/${id}/status`, method: 'post', data: { status } })
      ),
    update: (id: string, cmd: demo.PlanUpdateCmd) =>
      via(
        () => demo.planUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/plan/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.planRemove(id),
        () => http({ url: `${BASE}/assurance/plan/${id}/remove`, method: 'post' })
      ),
    void: (id: string) =>
      via(
        () => demo.planVoid(id),
        () => http({ url: `${BASE}/assurance/plan/${id}/void`, method: 'post' })
      )
  },

  reliance: {
    list: (query?: demo.RelianceQuery) =>
      via(
        () => demo.relianceList(query),
        () => http<RelianceItem[]>({ url: `${BASE}/assurance/reliance/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.relianceGet(id),
        () => http<RelianceItem>({ url: `${BASE}/assurance/reliance/${id}`, method: 'get' })
      ),
    evaluate: (id: string, conclusion: RelianceConclusion, conclusionText: string) =>
      via(
        () => demo.relianceEvaluate(id, conclusion, conclusionText),
        () =>
          http({
            url: `${BASE}/assurance/reliance/${id}/evaluate`,
            method: 'post',
            data: { conclusion, conclusionText }
          })
      ),
    adopt: (id: string, cmd: demo.AdoptCmd) =>
      via(
        () => demo.relianceAdopt(id, cmd),
        () => http({ url: `${BASE}/assurance/reliance/${id}/adopt`, method: 'post', data: cmd })
      ),
    create: (cmd: demo.RelianceCreateCmd) =>
      via(
        () => demo.relianceCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/reliance/create`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.relianceRemove(id),
        () => http({ url: `${BASE}/assurance/reliance/${id}/remove`, method: 'post' })
      ),
    adoptRemove: (id: string, adoptId: string) =>
      via(
        () => demo.relianceAdoptRemove(id, adoptId),
        () => http({ url: `${BASE}/assurance/reliance/${id}/adopt/${adoptId}/remove`, method: 'post' })
      )
  },

  external: {
    list: (query?: demo.ExternalQuery) =>
      via(
        () => demo.externalList(query),
        () => http<ExternalFirm[]>({ url: `${BASE}/assurance/external/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.externalGet(id),
        () => http<ExternalFirm>({ url: `${BASE}/assurance/external/${id}`, method: 'get' })
      ),
    demandSubmit: (id: string, demandId: string) =>
      via(
        () => demo.externalDemandSubmit(id, demandId),
        () => http({ url: `${BASE}/assurance/external/${id}/demand/${demandId}/submit`, method: 'post' })
      ),
    meetingAdd: (id: string, cmd: demo.MeetingCmd) =>
      via(
        () => demo.externalMeetingAdd(id, cmd),
        () => http({ url: `${BASE}/assurance/external/${id}/meeting`, method: 'post', data: cmd })
      ),
    create: (cmd: demo.ExternalFirmCmd) =>
      via(
        () => demo.externalCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/external/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.ExternalFirmCmd) =>
      via(
        () => demo.externalUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/external/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.externalRemove(id),
        () => http({ url: `${BASE}/assurance/external/${id}/remove`, method: 'post' })
      ),
    demandAdd: (id: string, name: string, deadline: string) =>
      via(
        () => demo.externalDemandAdd(id, name, deadline),
        () => http<string>({ url: `${BASE}/assurance/external/${id}/demand`, method: 'post', data: { name, deadline } })
      ),
    demandRemove: (id: string, demandId: string) =>
      via(
        () => demo.externalDemandRemove(id, demandId),
        () => http({ url: `${BASE}/assurance/external/${id}/demand/${demandId}/remove`, method: 'post' })
      ),
    meetingRemove: (id: string, meetingId: string) =>
      via(
        () => demo.externalMeetingRemove(id, meetingId),
        () => http({ url: `${BASE}/assurance/external/${id}/meeting/${meetingId}/remove`, method: 'post' })
      ),
    questionAdd: (id: string, cmd: demo.QuestionCmd) =>
      via(
        () => demo.externalQuestionAdd(id, cmd),
        () => http<string>({ url: `${BASE}/assurance/external/${id}/question`, method: 'post', data: cmd })
      ),
    questionReply: (id: string, questionId: string) =>
      via(
        () => demo.externalQuestionReply(id, questionId),
        () => http({ url: `${BASE}/assurance/external/${id}/question/${questionId}/reply`, method: 'post' })
      ),
    questionClose: (id: string, questionId: string) =>
      via(
        () => demo.externalQuestionClose(id, questionId),
        () => http({ url: `${BASE}/assurance/external/${id}/question/${questionId}/close`, method: 'post' })
      ),
    questionRemove: (id: string, questionId: string) =>
      via(
        () => demo.externalQuestionRemove(id, questionId),
        () => http({ url: `${BASE}/assurance/external/${id}/question/${questionId}/remove`, method: 'post' })
      )
  },

  gap: {
    list: (query?: demo.GapQuery) =>
      via(
        () => demo.gapList(query),
        () => http<GapItem[]>({ url: `${BASE}/assurance/gap/list`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.gapGet(id),
        () => http<GapItem>({ url: `${BASE}/assurance/gap/${id}`, method: 'get' })
      ),
    plan: (id: string) =>
      via(
        () => demo.gapPlan(id),
        () => http({ url: `${BASE}/assurance/gap/${id}/plan`, method: 'post' })
      ),
    close: (id: string) =>
      via(
        () => demo.gapClose(id),
        () => http({ url: `${BASE}/assurance/gap/${id}/close`, method: 'post' })
      ),
    create: (cmd: demo.GapCmd) =>
      via(
        () => demo.gapCreate(cmd),
        () => http<string>({ url: `${BASE}/assurance/gap/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.GapCmd) =>
      via(
        () => demo.gapUpdate(id, cmd),
        () => http({ url: `${BASE}/assurance/gap/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.gapRemove(id),
        () => http({ url: `${BASE}/assurance/gap/${id}/remove`, method: 'post' })
      )
  }
};

export default assuranceCoreApi;
