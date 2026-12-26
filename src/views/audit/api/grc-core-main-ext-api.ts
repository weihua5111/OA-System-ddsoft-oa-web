/**
 * 20261225-chenweihua：FE-W30 内控运营（组织 / 年度计划 / 决策事项 / 授权体系 / 制度库 / 内控 KPI）数据出口。
 * 演示态走 ../demo/ext/grc-core-main 内存库（同步、无网络）；后台态走 /audit/v1/grc/main/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/grc-core-main';
import type {
  Authority,
  AuthorityCmd,
  AuthorityQuery,
  DecisionCmd,
  DecisionItem,
  DecisionQuery,
  GrcPlan,
  Kpi,
  KpiCmd,
  KpiQuery,
  OrgNode,
  OrgPosition,
  PlanCmd,
  PlanQuery,
  Policy,
  PolicyCmd,
  PolicyQuery
} from '../demo/ext/grc-core-main';
import type { PageData } from '../types';

registerNumericKeys(['progress', 'amountLimit', 'target', 'actual', 'year', 'rank', 'level']);

const base = `${BASE}/grc/main`;

export const grcMainApi = {
  org: {
    tree: () =>
      via(
        () => demo.orgTree(),
        () => http<OrgNode[]>({ url: `${base}/org/tree`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.orgNodeDetail(id),
        () => http<OrgNode>({ url: `${base}/org/${id}`, method: 'get' })
      ),
    updateDuties: (id: string, duties: string[]) =>
      via(
        () => demo.orgNodeUpdateDuties(id, duties),
        () => http({ url: `${base}/org/${id}/duties`, method: 'post', data: { duties } })
      ),
    positions: (nodeId: string, query: { keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.orgPositionPage(nodeId, query),
        () => http<PageData<OrgPosition>>({ url: `${base}/org/${nodeId}/positions`, method: 'get', params: query })
      )
  },

  plan: {
    page: (query: PlanQuery) =>
      via(
        () => demo.planPage(query),
        () => http<PageData<GrcPlan>>({ url: `${base}/plan/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.planDetail(id),
        () => http<GrcPlan>({ url: `${base}/plan/${id}`, method: 'get' })
      ),
    create: (cmd: PlanCmd) =>
      via(
        () => demo.planCreate(cmd),
        () => http<string>({ url: `${base}/plan/create`, method: 'post', data: cmd })
      ),
    updateProgress: (id: string, progress: number) =>
      via(
        () => demo.planUpdateProgress(id, progress),
        () => http({ url: `${base}/plan/${id}/progress`, method: 'post', data: { progress } })
      )
  },

  decision: {
    page: (query: DecisionQuery) =>
      via(
        () => demo.decisionPage(query),
        () => http<PageData<DecisionItem>>({ url: `${base}/decision/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.decisionDetail(id),
        () => http<DecisionItem>({ url: `${base}/decision/${id}`, method: 'get' })
      ),
    create: (cmd: DecisionCmd) =>
      via(
        () => demo.decisionCreate(cmd),
        () => http<string>({ url: `${base}/decision/create`, method: 'post', data: cmd })
      ),
    advance: (id: string, execStatus: DecisionItem['execStatus']) =>
      via(
        () => demo.decisionAdvance(id, execStatus),
        () => http({ url: `${base}/decision/${id}/advance`, method: 'post', data: { execStatus } })
      )
  },

  authority: {
    page: (query: AuthorityQuery) =>
      via(
        () => demo.authorityPage(query),
        () => http<PageData<Authority>>({ url: `${base}/authority/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.authorityDetail(id),
        () => http<Authority>({ url: `${base}/authority/${id}`, method: 'get' })
      ),
    overruns: () =>
      via(
        () => demo.authorityOverruns(),
        () => http<Authority['overruns']>({ url: `${base}/authority/overruns`, method: 'get' })
      ),
    create: (cmd: AuthorityCmd) =>
      via(
        () => demo.authorityCreate(cmd),
        () => http<string>({ url: `${base}/authority/create`, method: 'post', data: cmd })
      ),
    revoke: (id: string) =>
      via(
        () => demo.authorityRevoke(id),
        () => http({ url: `${base}/authority/${id}/revoke`, method: 'post' })
      ),
    renew: (id: string, endDate: string) =>
      via(
        () => demo.authorityRenew(id, endDate),
        () => http({ url: `${base}/authority/${id}/renew`, method: 'post', data: { endDate } })
      )
  },

  policy: {
    page: (query: PolicyQuery) =>
      via(
        () => demo.policyPage(query),
        () => http<PageData<Policy>>({ url: `${base}/policy/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.policyDetail(id),
        () => http<Policy>({ url: `${base}/policy/${id}`, method: 'get' })
      ),
    deptOptions: () =>
      via(
        () => demo.policyDeptOptions(),
        () => http<string[]>({ url: `${base}/policy/depts`, method: 'get' })
      ),
    create: (cmd: PolicyCmd) =>
      via(
        () => demo.policyCreate(cmd),
        () => http<string>({ url: `${base}/policy/create`, method: 'post', data: cmd })
      ),
    publish: (id: string) =>
      via(
        () => demo.policyPublish(id),
        () => http({ url: `${base}/policy/${id}/publish`, method: 'post' })
      ),
    repeal: (id: string) =>
      via(
        () => demo.policyRepeal(id),
        () => http({ url: `${base}/policy/${id}/repeal`, method: 'post' })
      )
  },

  kpi: {
    list: () =>
      via(
        () => demo.kpiList(),
        () => http<Kpi[]>({ url: `${base}/kpi/list`, method: 'get' })
      ),
    page: (query: KpiQuery) =>
      via(
        () => demo.kpiPage(query),
        () => http<PageData<Kpi>>({ url: `${base}/kpi/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.kpiDetail(id),
        () => http<Kpi>({ url: `${base}/kpi/${id}`, method: 'get' })
      ),
    create: (cmd: KpiCmd) =>
      via(
        () => demo.kpiCreate(cmd),
        () => http<string>({ url: `${base}/kpi/create`, method: 'post', data: cmd })
      ),
    stats: () =>
      via(
        () => demo.kpiStats(),
        () =>
          http<{ total: number; onTarget: number; below: number; avgMaturity: number }>({
            url: `${base}/kpi/stats`,
            method: 'get'
          })
      )
  }
};
