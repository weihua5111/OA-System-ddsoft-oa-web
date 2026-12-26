/**
 * 20261225-chenweihua：内控审计子系统唯一数据出口（页面只 import 这里的 auditApi）。
 * 演示态（demoMode=true）走 ./demo/store 内存库（同步、无网络）；
 * 后台态走 /audit/v1/** 接口（解包与数值归一化在 ./http-client，两态返回形状完全一致（types.ts））。
 * 接口报错原样抛出，不静默回退演示数据。
 *
 * 20261225 拆分：http()/via()/NUMERIC_KEYS 抽到 ./http-client，各域 api-<domain>.ts 模块复用同一出口；
 * 本文件按域聚合（W1 前半原有 5 组 + W1 后半 / W26 各域模块）。
 */
import * as demo from './demo/store';
import { AUDIT_BASE as BASE, http, via } from './http-client';
// 20261225-chenweihua：W26 标准库 + W1 后半各域 API 模块按域聚合进 auditApi（各域模块共享 http-client 出口，互不重名）。
import { stdApi } from './api/std-api';
import { processSodApi } from './api/process-sod-api';
import { csaTestApi } from './api/csa-test-api';
import { defEvalExtApi } from './api/def-eval-ext-api';
import { controlDashboardApi } from './api/control-dashboard-api';
import type {
  AuditOperationLog,
  Control,
  ControlCmd,
  ControlQuery,
  DashboardOverview,
  HeatmapCell,
  PageData,
  Rcm,
  RcmCmd,
  RcmCoverage,
  RcmDetail,
  RcmItem,
  RcmItemCmd,
  RcmQuery,
  RcmVersion,
  Risk,
  RiskAssessCmd,
  RiskAssessment,
  RiskCategoryCmd,
  RiskCategoryNode,
  RiskCmd,
  RiskDetail,
  RiskQuery
} from './types';

export const auditApi = {
  health: () => http<{ module: string; status: string; wave: string }>({ url: `${BASE}/health`, method: 'get' }),

  category: {
    tree: () =>
      via(
        () => demo.categoryTree(),
        () => http<RiskCategoryNode[]>({ url: `${BASE}/risk/category/tree`, method: 'get' })
      ),
    create: (data: RiskCategoryCmd) =>
      via(
        () => demo.createCategory(data),
        () => http({ url: `${BASE}/risk/category/create`, method: 'post', data })
      ),
    update: (id: string, data: RiskCategoryCmd) =>
      via(
        () => demo.updateCategory(id, data),
        () => http({ url: `${BASE}/risk/category/${id}/update`, method: 'post', data })
      ),
    changeStatus: (id: string, status: string) =>
      via(
        () => demo.changeCategoryStatus(id, status),
        () => http({ url: `${BASE}/risk/category/${id}/status`, method: 'post', data: { status } })
      ),
    move: (id: string, parentId: string) =>
      via(
        () => demo.moveCategory(id, parentId),
        () => http({ url: `${BASE}/risk/category/${id}/move`, method: 'post', data: { parentId } })
      ),
    remove: (id: string) =>
      via(
        () => demo.deleteCategory(id),
        () => http({ url: `${BASE}/risk/category/${id}`, method: 'delete' })
      )
  },

  risk: {
    page: (params: RiskQuery) =>
      via(
        () => demo.riskPage(params),
        () => http<PageData<Risk>>({ url: `${BASE}/risk/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.riskDetail(id),
        () => http<RiskDetail>({ url: `${BASE}/risk/${id}`, method: 'get' })
      ),
    heatmap: () =>
      via(
        () => demo.riskHeatmap(),
        () => http<HeatmapCell[]>({ url: `${BASE}/risk/heatmap`, method: 'get' })
      ),
    recentAssessments: (limit = 8) =>
      via(
        () => demo.recentAssessments(limit),
        () => http<RiskAssessment[]>({ url: `${BASE}/risk/assessment/recent`, method: 'get', params: { limit } })
      ),
    create: (data: RiskCmd) =>
      via(
        () => demo.createRisk(data),
        () => http<Risk>({ url: `${BASE}/risk/create`, method: 'post', data })
      ),
    update: (id: string, data: RiskCmd) =>
      via(
        () => demo.updateRisk(id, data),
        () => http<Risk>({ url: `${BASE}/risk/${id}/update`, method: 'post', data })
      ),
    assess: (id: string, data: RiskAssessCmd) =>
      via(
        () => demo.assessRisk(id, data),
        () => http<RiskAssessment>({ url: `${BASE}/risk/${id}/assess`, method: 'post', data })
      ),
    changeStatus: (id: string, status: string, reason?: string) =>
      via(
        () => demo.changeRiskStatus(id, status, reason),
        () => http({ url: `${BASE}/risk/${id}/status`, method: 'post', data: { status, reason } })
      ),
    remove: (id: string) =>
      via(
        () => demo.deleteRisk(id),
        () => http({ url: `${BASE}/risk/${id}`, method: 'delete' })
      )
  },

  control: {
    page: (params: ControlQuery) =>
      via(
        () => demo.controlPage(params),
        () => http<PageData<Control>>({ url: `${BASE}/control/page`, method: 'get', params })
      ),
    options: () =>
      via(
        () => demo.controlOptions(),
        () =>
          http<Array<{ id: string; code: string; name: string; isKey: number }>>({
            url: `${BASE}/control/options`,
            method: 'get'
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.controlDetail(id),
        () => http<Control>({ url: `${BASE}/control/${id}`, method: 'get' })
      ),
    create: (data: ControlCmd) =>
      via(
        () => demo.createControl(data),
        () => http<Control>({ url: `${BASE}/control/create`, method: 'post', data })
      ),
    update: (id: string, data: ControlCmd) =>
      via(
        () => demo.updateControl(id, data),
        () => http<Control>({ url: `${BASE}/control/${id}/update`, method: 'post', data })
      ),
    changeStatus: (id: string, status: string) =>
      via(
        () => demo.changeControlStatus(id, status),
        () => http({ url: `${BASE}/control/${id}/status`, method: 'post', data: { status } })
      ),
    remove: (id: string) =>
      via(
        () => demo.deleteControl(id),
        () => http({ url: `${BASE}/control/${id}`, method: 'delete' })
      )
  },

  rcm: {
    page: (params: RcmQuery) =>
      via(
        () => demo.rcmPage(params),
        () => http<PageData<Rcm>>({ url: `${BASE}/rcm/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.rcmDetail(id),
        () => http<RcmDetail>({ url: `${BASE}/rcm/${id}`, method: 'get' })
      ),
    coverage: (id: string) =>
      via(
        () => demo.rcmCoverage(id),
        () => http<RcmCoverage>({ url: `${BASE}/rcm/${id}/coverage`, method: 'get' })
      ),
    versions: (id: string) =>
      via(
        () => demo.rcmVersions(id),
        () => http<RcmVersion[]>({ url: `${BASE}/rcm/${id}/versions`, method: 'get' })
      ),
    create: (data: RcmCmd) =>
      via(
        () => demo.createRcm(data),
        () => http<Rcm>({ url: `${BASE}/rcm/create`, method: 'post', data })
      ),
    saveItem: (data: RcmItemCmd) =>
      via(
        () => demo.saveRcmItem(data),
        () => http<RcmItem>({ url: `${BASE}/rcm/item/save`, method: 'post', data })
      ),
    removeItem: (itemId: string) =>
      via(
        () => demo.removeRcmItem(itemId),
        () => http({ url: `${BASE}/rcm/item/${itemId}/delete`, method: 'post' })
      ),
    publish: (id: string) =>
      via(
        () => demo.publishRcm(id),
        () => http<Rcm>({ url: `${BASE}/rcm/${id}/publish`, method: 'post' })
      ),
    archive: (id: string) =>
      via(
        () => demo.archiveRcm(id),
        () => http<Rcm>({ url: `${BASE}/rcm/${id}/archive`, method: 'post' })
      ),
    remove: (id: string) =>
      via(
        () => demo.deleteRcm(id),
        () => http({ url: `${BASE}/rcm/${id}`, method: 'delete' })
      )
  },

  dashboard: {
    overview: () =>
      via(
        () => demo.overview(),
        () => http<DashboardOverview>({ url: `${BASE}/dashboard/overview`, method: 'get' })
      ),
    logs: (pageNum = 1, pageSize = 10) =>
      via(
        () => demo.operationLogs(pageNum, pageSize),
        () =>
          http<PageData<AuditOperationLog>>({
            url: `${BASE}/dashboard/logs`,
            method: 'get',
            params: { pageNum, pageSize }
          })
      )
  },

  // 20261225-chenweihua：W26 标准库（bizDomain / handbook / riskMap）。
  ...stdApi,
  // 20261225-chenweihua：W1 后半——流程制度授权 SoD（process / policy / authority / sod）。
  ...processSodApi,
  // 20261225-chenweihua：W1 后半——CSA 自评价与控制测试（csa / test）。
  ...csaTestApi,
  // 20261225-chenweihua：W1 后半——缺陷评价外审（deficiency / evaluation / external）。
  ...defEvalExtApi,
  // 20261225-chenweihua：W1 后半——内控看板（overview / heatmap / coverage / deficiency / trend / refresh）。
  // 注意：看板模块的 deficiency 与缺陷域 defEvalExtApi.deficiency 同名，此处按命名空间挂载，避免覆盖缺陷域出口。
  controlDashboard: controlDashboardApi
};

export default auditApi;
