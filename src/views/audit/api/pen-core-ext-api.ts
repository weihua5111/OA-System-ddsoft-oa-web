/**
 * 20261225-chenweihua：W20 穿透式监督 · 核心域数据出口（组织 / 指标 / 模型 / 层级）。
 * 演示态走 ../demo/ext/pen-core 内存库；后台态走 /audit/v1/penetration/** 接口；两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/pen-core';
import type {
  ClueLevel,
  MetricCategory,
  PenClue,
  PenHeatCell,
  PenHierLevel,
  PenMetric,
  PenModel,
  PenModelCmd,
  PenModelStatus,
  PenOrgNode,
  PenOrgTrace
} from '../demo/ext/pen-core';
import type { PageData } from '../types';

registerNumericKeys(['targetValue', 'amountWan', 'actual', 'threshold', 'ruleCount', 'hitCount', 'value']);

export const penCoreApi = {
  org: {
    tree: (filterLevel?: string | null) =>
      via(
        () => demo.orgTree(filterLevel),
        () =>
          http<Array<PenOrgNode & { children: PenOrgNode[] }>>({
            url: `${BASE}/penetration/org/tree`,
            method: 'get',
            params: { level: filterLevel }
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.orgDetail(id),
        () => http<PenOrgNode>({ url: `${BASE}/penetration/org/${id}`, method: 'get' })
      ),
    tracePage: (params: { orgId?: string; category?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.orgTracePage(params),
        () => http<PageData<PenOrgTrace>>({ url: `${BASE}/penetration/org/trace/page`, method: 'get', params })
      )
  },

  metric: {
    page: (params: { category?: MetricCategory | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.metricPage(params),
        () => http<PageData<PenMetric>>({ url: `${BASE}/penetration/metric/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.metricDetail(id),
        () => http<PenMetric>({ url: `${BASE}/penetration/metric/${id}`, method: 'get' })
      ),
    cluePage: (params: { metricId?: string; level?: ClueLevel | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.cluePage(params),
        () => http<PageData<PenClue>>({ url: `${BASE}/penetration/metric/clue/page`, method: 'get', params })
      )
  },

  model: {
    page: (params: { status?: PenModelStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.modelPage(params),
        () => http<PageData<PenModel>>({ url: `${BASE}/penetration/model/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.modelDetail(id),
        () => http<PenModel>({ url: `${BASE}/penetration/model/${id}`, method: 'get' })
      ),
    run: (id: string) =>
      via(
        () => demo.modelRun(id),
        () => http<PenModel['hits']>({ url: `${BASE}/penetration/model/${id}/run`, method: 'post' })
      ),
    status: (id: string, status: PenModel['status']) =>
      via(
        () => demo.modelStatus(id, status),
        () => http({ url: `${BASE}/penetration/model/${id}/status`, method: 'post', data: { status } })
      ),
    create: (cmd: PenModelCmd) =>
      via(
        () => demo.modelCreate(cmd),
        () => http<string>({ url: `${BASE}/penetration/model/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Partial<PenModelCmd>) =>
      via(
        () => demo.modelUpdate(id, cmd),
        () => http({ url: `${BASE}/penetration/model/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.modelRemove(id),
        () => http({ url: `${BASE}/penetration/model/${id}/delete`, method: 'post' })
      ),
    hitCreate: (modelId: string, hit: Omit<PenModel['hits'][number], 'id'>) =>
      via(
        () => demo.modelHitCreate(modelId, hit),
        () => http<string>({ url: `${BASE}/penetration/model/${modelId}/hit/create`, method: 'post', data: hit })
      ),
    hitUpdate: (modelId: string, hitId: string, patch: Partial<Omit<PenModel['hits'][number], 'id'>>) =>
      via(
        () => demo.modelHitUpdate(modelId, hitId, patch),
        () => http({ url: `${BASE}/penetration/model/${modelId}/hit/${hitId}/update`, method: 'post', data: patch })
      ),
    hitRemove: (modelId: string, hitId: string) =>
      via(
        () => demo.modelHitRemove(modelId, hitId),
        () => http({ url: `${BASE}/penetration/model/${modelId}/hit/${hitId}/delete`, method: 'post' })
      )
  },

  hierarchy: {
    levels: () =>
      via(
        () => demo.hierarchyLevels(),
        () => http<PenHierLevel[]>({ url: `${BASE}/penetration/hierarchy/levels`, method: 'get' })
      ),
    matrix: () =>
      via(
        () => demo.hierarchyMatrix(),
        () =>
          http<{ rows: string[]; domains: string[]; cells: PenHeatCell[] }>({
            url: `${BASE}/penetration/hierarchy/matrix`,
            method: 'get'
          })
      )
  }
};

export default penCoreApi;
