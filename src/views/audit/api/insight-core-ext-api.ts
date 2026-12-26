/**
 * 20261225-chenweihua：W09 领导洞察数据出口。
 * 演示态走 ../demo/ext/insight-core 内存库（同步、无网络）；后台态走 /audit/v1/insight/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/insight-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/insight-core';
import type {
  BiCard,
  BiChartType,
  BiTemplate,
  Briefing,
  BriefingCmd,
  BriefingStatus,
  CommitteeChapter,
  CommitteeTopic,
  InsightKpi,
  NameValue,
  ProfileKind,
  StatRow,
  SubCmd,
  Subscription,
  TrendPoint,
  UnitProfile
} from '../demo/ext/insight-core';
import type { PageData } from '../types';

registerNumericKeys([
  'progress',
  'total',
  'read',
  'votesFor',
  'votesAgainst',
  'problemCount',
  'amount',
  'rectifyRate',
  'yoy',
  'mom'
]);

export const insightCoreApi = {
  dashboard: {
    overview: () =>
      via(
        () => demo.dashboardOverview(),
        () => http<InsightKpi>({ url: `${BASE}/insight/dashboard/overview`, method: 'get' })
      ),
    trend: () =>
      via(
        () => demo.dashboardTrend(),
        () => http<TrendPoint[]>({ url: `${BASE}/insight/dashboard/trend`, method: 'get' })
      ),
    orgDist: () =>
      via(
        () => demo.dashboardOrgDist(),
        () => http<NameValue[]>({ url: `${BASE}/insight/dashboard/org-dist`, method: 'get' })
      ),
    typeDist: () =>
      via(
        () => demo.dashboardTypeDist(),
        () => http<NameValue[]>({ url: `${BASE}/insight/dashboard/type-dist`, method: 'get' })
      )
  },

  committee: {
    chapters: () =>
      via(
        () => demo.committeeChapters(),
        () => http<CommitteeChapter[]>({ url: `${BASE}/insight/committee/chapters`, method: 'get' })
      ),
    updateChapter: (id: string, cmd: { title: string; content: string; dataBlock: string | null }) =>
      via(
        () => demo.committeeUpdateChapter(id, cmd),
        () => http({ url: `${BASE}/insight/committee/chapter/${id}/update`, method: 'post', data: cmd })
      ),
    topics: () =>
      via(
        () => demo.committeeTopics(),
        () => http<CommitteeTopic[]>({ url: `${BASE}/insight/committee/topics`, method: 'get' })
      ),
    createTopic: (cmd: { title: string; proposer: string; dept: string; summary: string }) =>
      via(
        () => demo.committeeTopicCreate(cmd),
        () => http<string>({ url: `${BASE}/insight/committee/topic/create`, method: 'post', data: cmd })
      ),
    vote: (id: string, decision: 'PASSED' | 'REJECTED') =>
      via(
        () => demo.committeeTopicVote(id, decision),
        () => http({ url: `${BASE}/insight/committee/topic/${id}/vote`, method: 'post', data: { decision } })
      )
  },

  statistics: {
    rows: (query?: { dimensions?: string[]; metric?: string }) =>
      via(
        () => demo.statisticsRows(query),
        () => http<StatRow[]>({ url: `${BASE}/insight/statistics/rows`, method: 'get', params: query })
      )
  },

  profile: {
    page: (params: { kind?: ProfileKind; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.profilePage(params),
        () => http<PageData<UnitProfile>>({ url: `${BASE}/insight/profile/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.profileDetail(id),
        () => http<UnitProfile>({ url: `${BASE}/insight/profile/${id}`, method: 'get' })
      )
  },

  briefing: {
    page: (params: { status?: BriefingStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.briefingPage(params),
        () => http<PageData<Briefing>>({ url: `${BASE}/insight/briefing/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.briefingDetail(id),
        () => http<Briefing>({ url: `${BASE}/insight/briefing/${id}`, method: 'get' })
      ),
    create: (cmd: BriefingCmd) =>
      via(
        () => demo.briefingCreate(cmd),
        () => http<string>({ url: `${BASE}/insight/briefing/create`, method: 'post', data: cmd })
      ),
    sign: (id: string) =>
      via(
        () => demo.briefingSign(id),
        () => http({ url: `${BASE}/insight/briefing/${id}/sign`, method: 'post' })
      ),
    registerRemark: (id: string, cmd: { leader: string; content: string }) =>
      via(
        () => demo.briefingRegisterRemark(id, cmd),
        () => http({ url: `${BASE}/insight/briefing/${id}/remark`, method: 'post', data: cmd })
      ),
    close: (id: string) =>
      via(
        () => demo.briefingClose(id),
        () => http({ url: `${BASE}/insight/briefing/${id}/close`, method: 'post' })
      )
  },

  subscription: {
    list: () =>
      via(
        () => demo.subList(),
        () => http<Subscription[]>({ url: `${BASE}/insight/subscription/list`, method: 'get' })
      ),
    update: (id: string, cmd: SubCmd) =>
      via(
        () => demo.subUpdate(id, cmd),
        () => http({ url: `${BASE}/insight/subscription/${id}/update`, method: 'post', data: cmd })
      ),
    create: (cmd: SubCmd) =>
      via(
        () => demo.subCreate(cmd),
        () => http<string>({ url: `${BASE}/insight/subscription/create`, method: 'post', data: cmd })
      ),
    remind: (id: string) =>
      via(
        () => demo.subRemind(id),
        () => http({ url: `${BASE}/insight/subscription/${id}/remind`, method: 'post' })
      )
  },

  bi: {
    templates: () =>
      via(
        () => demo.biTemplates(),
        () => http<BiTemplate[]>({ url: `${BASE}/insight/bi/templates`, method: 'get' })
      ),
    cards: () =>
      via(
        () => demo.biCards(),
        () => http<BiCard[]>({ url: `${BASE}/insight/bi/cards`, method: 'get' })
      ),
    addCard: (tplId: string) =>
      via(
        () => demo.biAddCard(tplId),
        () => http<BiCard>({ url: `${BASE}/insight/bi/card/add`, method: 'post', data: { tplId } })
      ),
    removeCard: (id: string) =>
      via(
        () => demo.biRemoveCard(id),
        () => http({ url: `${BASE}/insight/bi/card/${id}`, method: 'delete' })
      ),
    moveCard: (id: string, dir: 'UP' | 'DOWN') =>
      via(
        () => demo.biMoveCard(id, dir),
        () => http({ url: `${BASE}/insight/bi/card/${id}/move`, method: 'post', data: { dir } })
      ),
    setChartType: (id: string, chartType: BiChartType) =>
      via(
        () => demo.biSetChartType(id, chartType),
        () => http({ url: `${BASE}/insight/bi/card/${id}/chart-type`, method: 'post', data: { chartType } })
      ),
    publish: () =>
      via(
        () => demo.biPublish(),
        () => http<{ cardCount: number }>({ url: `${BASE}/insight/bi/publish`, method: 'post' })
      )
  }
};

export default insightCoreApi;
