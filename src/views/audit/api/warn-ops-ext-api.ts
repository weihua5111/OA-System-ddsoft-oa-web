/**
 * 20261225-chenweihua：FE-W28-02/03/04 预警运营与合规体系增量数据出口。
 * 演示态走 ../demo/ext/warn-ops 内存库（同步、无网络）；后台态走 /audit/v1/warn/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/warn-ops';
import type {
  WarnBenchmarkRow,
  WarnDqRule,
  WarnEvent,
  WarnIndexModel,
  WarnIndexWeight,
  WarnReport,
  WarnSubscription,
  WarnTicket,
  WarnTicketStageKey
} from '../demo/ext/warn-ops';
import type { PageData } from '../types';

registerNumericKeys([
  'currentValue',
  'threshold',
  'exceedRatio',
  'score',
  'weight',
  'total',
  'rank',
  'gap',
  'issueCount',
  'overdueDays',
  'handledRate',
  'critical',
  'high',
  'medium',
  'low',
  'count',
  'value',
  'selfValue',
  'benchmarkValue'
]);

export const warnOpsApi = {
  event: {
    page: (params: {
      keyword?: string;
      level?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.eventPage(params),
        () => http<PageData<WarnEvent>>({ url: `${BASE}/warn/event/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.eventDetail(id),
        () => http<{ event: WarnEvent; ticket: WarnTicket | null }>({ url: `${BASE}/warn/event/${id}`, method: 'get' })
      ),
    confirm: (id: string, opinion: string) =>
      via(
        () => demo.eventConfirm(id, opinion),
        () => http({ url: `${BASE}/warn/event/${id}/confirm`, method: 'post', data: { opinion } })
      ),
    ignore: (id: string, opinion: string) =>
      via(
        () => demo.eventIgnore(id, opinion),
        () => http({ url: `${BASE}/warn/event/${id}/ignore`, method: 'post', data: { opinion } })
      ),
    merge: (id: string, targetId: string, opinion: string) =>
      via(
        () => demo.eventMerge(id, targetId, opinion),
        () => http({ url: `${BASE}/warn/event/${id}/merge`, method: 'post', data: { targetId, opinion } })
      ),
    false: (id: string, opinion: string) =>
      via(
        () => demo.eventFalse(id, opinion),
        () => http({ url: `${BASE}/warn/event/${id}/false`, method: 'post', data: { opinion } })
      ),
    create: (cmd: demo.EventCmd) =>
      via(
        () => demo.eventCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/event/create`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.eventRemove(id),
        () => http({ url: `${BASE}/warn/event/${id}/remove`, method: 'post' })
      )
  },

  ticket: {
    page: (params: {
      keyword?: string;
      status?: string | null;
      overdue?: number | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.ticketPage(params),
        () => http<PageData<WarnTicket>>({ url: `${BASE}/warn/ticket/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.ticketDetail(id),
        () => http<WarnTicket>({ url: `${BASE}/warn/ticket/${id}`, method: 'get' })
      ),
    advance: (id: string, stage: WarnTicketStageKey, opinion: string) =>
      via(
        () => demo.ticketAdvance(id, stage, opinion),
        () => http({ url: `${BASE}/warn/ticket/${id}/advance`, method: 'post', data: { stage, opinion } })
      ),
    upload: (id: string) =>
      via(
        () => demo.ticketUpload(id),
        () => http<{ name: string; size: string }>({ url: `${BASE}/warn/ticket/${id}/upload`, method: 'post' })
      ),
    create: (cmd: demo.TicketCmd) =>
      via(
        () => demo.ticketCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/ticket/create`, method: 'post', data: cmd })
      ),
    update: (id: string, patch: Parameters<typeof demo.ticketUpdate>[1]) =>
      via(
        () => demo.ticketUpdate(id, patch),
        () => http({ url: `${BASE}/warn/ticket/${id}/update`, method: 'post', data: patch })
      ),
    remove: (id: string) =>
      via(
        () => demo.ticketRemove(id),
        () => http({ url: `${BASE}/warn/ticket/${id}/remove`, method: 'post' })
      ),
    attachmentRemove: (id: string, index: number) =>
      via(
        () => demo.ticketAttachmentRemove(id, index),
        () => http({ url: `${BASE}/warn/ticket/${id}/attachment/${index}/remove`, method: 'post' })
      )
  },

  report: {
    page: (params: {
      keyword?: string;
      template?: string | null;
      period?: string | null;
      status?: string | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.reportPage(params),
        () => http<PageData<WarnReport>>({ url: `${BASE}/warn/report/page`, method: 'get', params })
      ),
    generate: (id: string) =>
      via(
        () => demo.reportGenerate(id),
        () => http<WarnReport>({ url: `${BASE}/warn/report/${id}/generate`, method: 'post' })
      ),
    publish: (id: string) =>
      via(
        () => demo.reportPublish(id),
        () => http<WarnReport>({ url: `${BASE}/warn/report/${id}/publish`, method: 'post' })
      ),
    subscriptions: () =>
      via(
        () => demo.subscriptionList(),
        () => http<WarnSubscription[]>({ url: `${BASE}/warn/report/subscription/list`, method: 'get' })
      ),
    subToggle: (id: string) =>
      via(
        () => demo.subscriptionToggle(id),
        () => http<WarnSubscription>({ url: `${BASE}/warn/report/subscription/${id}/toggle`, method: 'post' })
      ),
    subCreate: (cmd: { name: string; channel: string; period: string }) =>
      via(
        () => demo.subscriptionCreate(cmd),
        () => http<WarnSubscription>({ url: `${BASE}/warn/report/subscription/create`, method: 'post', data: cmd })
      ),
    subRemove: (id: string) =>
      via(
        () => demo.subscriptionRemove(id),
        () => http({ url: `${BASE}/warn/report/subscription/${id}/remove`, method: 'post' })
      ),
    create: (cmd: demo.ReportCmd) =>
      via(
        () => demo.reportCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/report/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.ReportCmd) =>
      via(
        () => demo.reportUpdate(id, cmd),
        () => http({ url: `${BASE}/warn/report/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.reportRemove(id),
        () => http({ url: `${BASE}/warn/report/${id}/remove`, method: 'post' })
      )
  },

  index: {
    list: () =>
      via(
        () => demo.indexModelList(),
        () => http<WarnIndexModel[]>({ url: `${BASE}/warn/index/list`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.indexModelDetail(id),
        () => http<WarnIndexModel>({ url: `${BASE}/warn/index/${id}`, method: 'get' })
      ),
    saveWeights: (id: string, weights: WarnIndexWeight[]) =>
      via(
        () => demo.indexSaveWeights(id, weights),
        () => http<WarnIndexModel>({ url: `${BASE}/warn/index/${id}/weights`, method: 'post', data: { weights } })
      ),
    publish: (id: string) =>
      via(
        () => demo.indexPublish(id),
        () => http<WarnIndexModel>({ url: `${BASE}/warn/index/${id}/publish`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.indexModelRemove(id),
        () => http({ url: `${BASE}/warn/index/${id}/remove`, method: 'post' })
      ),
    create: (cmd: demo.IndexModelCmd) =>
      via(
        () => demo.indexModelCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/index/create`, method: 'post', data: cmd })
      )
  },

  benchmark: {
    list: (params: { keyword?: string; mode?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.benchmarkList(params),
        () => http<PageData<WarnBenchmarkRow>>({ url: `${BASE}/warn/benchmark/page`, method: 'get', params })
      ),
    redBlack: () =>
      via(
        () => demo.benchmarkRedBlack(),
        () =>
          http<{ red: WarnBenchmarkRow[]; black: WarnBenchmarkRow[] }>({
            url: `${BASE}/warn/benchmark/red-black`,
            method: 'get'
          })
      ),
    create: (cmd: demo.BenchmarkCmd) =>
      via(
        () => demo.benchmarkCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/benchmark/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.BenchmarkCmd) =>
      via(
        () => demo.benchmarkUpdate(id, cmd),
        () => http({ url: `${BASE}/warn/benchmark/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.benchmarkRemove(id),
        () => http({ url: `${BASE}/warn/benchmark/${id}/remove`, method: 'post' })
      )
  },

  dq: {
    list: () =>
      via(
        () => demo.dqRuleList(),
        () => http<WarnDqRule[]>({ url: `${BASE}/warn/dq/rule/list`, method: 'get' })
      ),
    detail: (id: string) =>
      via(
        () => demo.dqRuleDetail(id),
        () => http<WarnDqRule>({ url: `${BASE}/warn/dq/rule/${id}`, method: 'get' })
      ),
    generateTicket: (ruleId: string, issueId: string) =>
      via(
        () => demo.dqGenerateTicket(ruleId, issueId),
        () => http<WarnTicket>({ url: `${BASE}/warn/dq/rule/${ruleId}/issue/${issueId}/ticket`, method: 'post' })
      ),
    create: (cmd: demo.DqRuleCmd) =>
      via(
        () => demo.dqRuleCreate(cmd),
        () => http<string>({ url: `${BASE}/warn/dq/rule/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: demo.DqRuleCmd) =>
      via(
        () => demo.dqRuleUpdate(id, cmd),
        () => http({ url: `${BASE}/warn/dq/rule/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.dqRuleRemove(id),
        () => http({ url: `${BASE}/warn/dq/rule/${id}/remove`, method: 'post' })
      ),
    issueAdd: (ruleId: string, issue: { desc: string; level: WarnTicket['level']; refCode: string }) =>
      via(
        () => demo.dqIssueAdd(ruleId, issue),
        () => http<string>({ url: `${BASE}/warn/dq/rule/${ruleId}/issue/create`, method: 'post', data: issue })
      ),
    issueRemove: (ruleId: string, issueId: string) =>
      via(
        () => demo.dqIssueRemove(ruleId, issueId),
        () => http({ url: `${BASE}/warn/dq/rule/${ruleId}/issue/${issueId}/remove`, method: 'post' })
      )
  }
};

export default warnOpsApi;
