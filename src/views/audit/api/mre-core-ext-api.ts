/**
 * 20261225-chenweihua：W39 重大经营风险事件数据出口。
 * 演示态走 ../demo/ext/mre-core 内存库；后台态走 /audit/v1/mre/** 接口。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/mre-core';
import type {
  AdhocTrack,
  ClassifyInput,
  CloseReport,
  MreEvent,
  MreTrack,
  Penalty,
  StandardItem,
  SuspectClue
} from '../demo/ext/mre-core';
import type { PageData } from '../types';

registerNumericKeys(['lossAmount10k', 'amount', 'score', 'total', 'hoursOverdue', 'version']);

const base = `${BASE}/mre`;

export const mreCoreApi = {
  event: {
    page: (query: Record<string, unknown>) =>
      via(
        () => demo.eventPage(query),
        () => http<PageData<MreEvent>>({ url: `${base}/event/page`, method: 'get', params: query })
      ),
    detail: (id: string) =>
      via(
        () => demo.eventDetail(id),
        () => http<MreEvent>({ url: `${base}/event/${id}`, method: 'get' })
      ),
    stats: () =>
      via(
        () => demo.eventStats(),
        () => http<Record<string, number>>({ url: `${base}/event/stats`, method: 'get' })
      ),
    classify: (cmd: ClassifyInput) =>
      via(
        () => demo.classifyEvent(cmd),
        () => http({ url: `${base}/event/classify`, method: 'post', data: cmd })
      ),
    create: (cmd: Record<string, unknown>) =>
      via(
        () => demo.createEvent(cmd as Parameters<typeof demo.createEvent>[0]),
        () => http<string>({ url: `${base}/event/create`, method: 'post', data: cmd })
      )
  },
  track: {
    page: (period?: string) =>
      via(
        () => demo.trackPage(period),
        () => http<MreTrack[]>({ url: `${base}/track/page`, method: 'get', params: { period } })
      ),
    save: (id: string, cmd: Partial<MreTrack>) =>
      via(
        () => demo.trackSave(id, cmd),
        () => http({ url: `${base}/track/${id}/save`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.trackSubmit(id),
        () => http({ url: `${base}/track/${id}/submit`, method: 'post' })
      ),
    adhoc: () =>
      via(
        () => demo.adhocList(),
        () => http<AdhocTrack[]>({ url: `${base}/track/adhoc`, method: 'get' })
      )
  },
  close: {
    list: () =>
      via(
        () => demo.closeList(),
        () => http<CloseReport[]>({ url: `${base}/close/list`, method: 'get' })
      ),
    apply: (id: string) =>
      via(
        () => demo.closeApply(id),
        () => http({ url: `${base}/close/${id}/apply`, method: 'post' })
      ),
    confirm: (id: string) =>
      via(
        () => demo.closeConfirm(id),
        () => http({ url: `${base}/close/${id}/confirm`, method: 'post' })
      )
  },
  standard: {
    list: () =>
      via(
        () => demo.standardList(),
        () => http<StandardItem[]>({ url: `${base}/standard/list`, method: 'get' })
      ),
    toggle: (id: string) =>
      via(
        () => demo.toggleStandard(id),
        () => http({ url: `${base}/standard/${id}/toggle`, method: 'post' })
      ),
    publish: () =>
      via(
        () => demo.publishStandard(),
        () => http<{ version: number }>({ url: `${base}/standard/publish`, method: 'post' })
      )
  },
  clue: {
    list: () =>
      via(
        () => demo.clueList(),
        () => http<SuspectClue[]>({ url: `${base}/clue/list`, method: 'get' })
      ),
    verify: (id: string, cmd: { status: 'CONFIRMED' | 'EXCLUDED'; reason: string; eventId?: string }) =>
      via(
        () => demo.verifyClue(id, cmd),
        () => http({ url: `${base}/clue/${id}/verify`, method: 'post', data: cmd })
      )
  },
  penalty: {
    list: () =>
      via(
        () => demo.penaltyList(),
        () => http<Penalty[]>({ url: `${base}/penalty/list`, method: 'get' })
      )
  },
  opinion: {
    evaluate: (scores: Record<string, number>) =>
      via(
        () => demo.opinionEvaluate(scores),
        () => http({ url: `${base}/opinion/evaluate`, method: 'post', data: scores })
      )
  }
};

export default mreCoreApi;
