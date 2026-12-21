/**
 * 依赖：./asset（复用 api<T>() 包装，不新建请求实例）、@/types/api/asset。
 * 被依赖：@/service/api/asset（再导出）、DCIM 后台态容器。
 * 约束：59 个端点逐字对照 DcimController 注解；错误由请求层原样上抛，页面只置空态。
 */
// DCIM 接口单独成文件守住 asset.ts 行数上限；URL 与 HTTP 方法不得臆造，改动需同步 Controller。
import type {
  DcimAccessDTO,
  DcimAlertEventSaveDTO,
  DcimAlertEventVO,
  DcimApproveDTO,
  DcimAssignDTO,
  DcimCategorySaveDTO,
  DcimCategoryVO,
  DcimChangeOrderSaveDTO,
  DcimChangeOrderVO,
  DcimCloseDTO,
  DcimDataPermissionSaveDTO,
  DcimDataPermissionVO,
  DcimDeviceExtSaveDTO,
  DcimDeviceExtVO,
  DcimDiffConfirmDTO,
  DcimDiscoveryDiffVO,
  DcimDiscoveryTaskSaveDTO,
  DcimDiscoveryTaskVO,
  DcimDualControlSaveDTO,
  DcimDualControlVO,
  DcimDutyRosterSaveDTO,
  DcimDutyRosterVO,
  DcimEnergyMetricSaveDTO,
  DcimEnergyMetricVO,
  DcimExecuteDTO,
  DcimFloorplanSaveDTO,
  DcimFloorplanVO,
  DcimGatewayAdapterVO,
  DcimGatewayReportVO,
  DcimLifecycleEventVO,
  DcimMaintContractSaveDTO,
  DcimMaintContractVO,
  DcimMonitorPointSaveDTO,
  DcimMonitorPointVO,
  DcimOobTaskSaveDTO,
  DcimOobTaskVO,
  DcimQuery,
  DcimRackCapSaveDTO,
  DcimRackCapVO,
  DcimReportVO,
  DcimReviewDTO,
  DcimSpaceNodeSaveDTO,
  DcimSpaceNodeVO,
  DcimSubmitDTO,
  DcimSummaryVO,
  DcimTransitionDTO,
  DcimVisitorBookingSaveDTO,
  DcimVisitorBookingVO,
  PageResult
} from '@/types/api/asset';
import { api } from './asset';

/** 机房图纸文档：按名称读取与 upsert 保存（2 端点） */
export function dcimFloorplanGet(drawingName = 'default'): Promise<DcimFloorplanVO | null> {
  return api({ url: '/asset/dcim/floorplan', method: 'get', params: { drawingName } });
}
export function dcimFloorplanSave(data: DcimFloorplanSaveDTO): Promise<DcimFloorplanVO> {
  return api({ url: '/asset/dcim/floorplan', method: 'put', data });
}

/* ------------------------------ 品类（2） ------------------------------ */
export function dcimCategoryPage(params: DcimQuery): Promise<PageResult<DcimCategoryVO>> {
  return api({ url: '/asset/dcim/category/page', method: 'get', params, skipGlobalError: true });
}
export function dcimCategoryCreate(data: DcimCategorySaveDTO): Promise<DcimCategoryVO> {
  return api({ url: '/asset/dcim/category', method: 'post', data });
}

/* ------------------------------ 空间（3） ------------------------------ */
export function dcimSpacePage(params: DcimQuery): Promise<PageResult<DcimSpaceNodeVO>> {
  return api({ url: '/asset/dcim/space/page', method: 'get', params, skipGlobalError: true });
}
export function dcimSpaceCreate(data: DcimSpaceNodeSaveDTO): Promise<DcimSpaceNodeVO> {
  return api({ url: '/asset/dcim/space', method: 'post', data });
}
export function dcimSpaceRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/space/${id}`, method: 'delete' });
}

/* ------------------------------ 设备（5） ------------------------------ */
export function dcimDevicePage(params: DcimQuery): Promise<PageResult<DcimDeviceExtVO>> {
  return api({ url: '/asset/dcim/device/page', method: 'get', params, skipGlobalError: true });
}
export function dcimDeviceCreate(data: DcimDeviceExtSaveDTO): Promise<DcimDeviceExtVO> {
  return api({ url: '/asset/dcim/device', method: 'post', data });
}
export function dcimDeviceUpdate(id: string, data: DcimDeviceExtSaveDTO): Promise<DcimDeviceExtVO> {
  return api({ url: `/asset/dcim/device/${id}`, method: 'put', data });
}
export function dcimDeviceRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/device/${id}`, method: 'delete' });
}
export function dcimDeviceGet(id: string): Promise<DcimDeviceExtVO> {
  return api({ url: `/asset/dcim/device/${id}`, method: 'get' });
}

/* ------------------------------ 生命周期（1） ------------------------------ */
export function dcimLifecyclePage(params: DcimQuery): Promise<PageResult<DcimLifecycleEventVO>> {
  return api({ url: '/asset/dcim/lifecycle/page', method: 'get', params, skipGlobalError: true });
}

/* ------------------------------ 维保（5） ------------------------------ */
export function dcimMaintPage(params: DcimQuery): Promise<PageResult<DcimMaintContractVO>> {
  return api({ url: '/asset/dcim/maint/page', method: 'get', params, skipGlobalError: true });
}
export function dcimMaintCreate(data: DcimMaintContractSaveDTO): Promise<DcimMaintContractVO> {
  return api({ url: '/asset/dcim/maint', method: 'post', data });
}
export function dcimMaintUpdate(id: string, data: DcimMaintContractSaveDTO): Promise<DcimMaintContractVO> {
  return api({ url: `/asset/dcim/maint/${id}`, method: 'put', data });
}
export function dcimMaintRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/maint/${id}`, method: 'delete' });
}
export function dcimMaintGet(id: string): Promise<DcimMaintContractVO> {
  return api({ url: `/asset/dcim/maint/${id}`, method: 'get' });
}

/* ------------------------------ 机柜预算（2） ------------------------------ */
export function dcimRackCapPage(params: DcimQuery): Promise<PageResult<DcimRackCapVO>> {
  return api({ url: '/asset/dcim/rack-cap/page', method: 'get', params, skipGlobalError: true });
}
export function dcimRackCapCreate(data: DcimRackCapSaveDTO): Promise<DcimRackCapVO> {
  return api({ url: '/asset/dcim/rack-cap', method: 'post', data });
}

/* ------------------------------ 动环（4） ------------------------------ */
export function dcimMonitorPage(params: DcimQuery): Promise<PageResult<DcimMonitorPointVO>> {
  return api({ url: '/asset/dcim/monitor/page', method: 'get', params, skipGlobalError: true });
}
export function dcimMonitorCreate(data: DcimMonitorPointSaveDTO): Promise<DcimMonitorPointVO> {
  return api({ url: '/asset/dcim/monitor', method: 'post', data });
}
export function dcimMonitorUpdate(id: string, data: DcimMonitorPointSaveDTO): Promise<DcimMonitorPointVO> {
  return api({ url: `/asset/dcim/monitor/${id}`, method: 'put', data });
}
export function dcimMonitorRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/monitor/${id}`, method: 'delete' });
}

/* ------------------------------ 告警（2） ------------------------------ */
export function dcimAlertPage(params: DcimQuery): Promise<PageResult<DcimAlertEventVO>> {
  return api({ url: '/asset/dcim/alert/page', method: 'get', params, skipGlobalError: true });
}
export function dcimAlertCreate(data: DcimAlertEventSaveDTO): Promise<DcimAlertEventVO> {
  return api({ url: '/asset/dcim/alert', method: 'post', data });
}

/* ------------------------------ 能效（2） ------------------------------ */
export function dcimEnergyPage(params: DcimQuery): Promise<PageResult<DcimEnergyMetricVO>> {
  return api({ url: '/asset/dcim/energy/page', method: 'get', params, skipGlobalError: true });
}
export function dcimEnergyCreate(data: DcimEnergyMetricSaveDTO): Promise<DcimEnergyMetricVO> {
  return api({ url: '/asset/dcim/energy', method: 'post', data });
}

/* ------------------------------ 变更（4） ------------------------------ */
export function dcimChangePage(params: DcimQuery): Promise<PageResult<DcimChangeOrderVO>> {
  return api({ url: '/asset/dcim/change/page', method: 'get', params, skipGlobalError: true });
}
export function dcimChangeCreate(data: DcimChangeOrderSaveDTO): Promise<DcimChangeOrderVO> {
  return api({ url: '/asset/dcim/change', method: 'post', data });
}
export function dcimChangeUpdate(id: string, data: DcimChangeOrderSaveDTO): Promise<DcimChangeOrderVO> {
  return api({ url: `/asset/dcim/change/${id}`, method: 'put', data });
}
export function dcimChangeRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/change/${id}`, method: 'delete' });
}

/* ------------------------------ 带外（2） ------------------------------ */
export function dcimOobPage(params: DcimQuery): Promise<PageResult<DcimOobTaskVO>> {
  return api({ url: '/asset/dcim/oob/page', method: 'get', params, skipGlobalError: true });
}
export function dcimOobCreate(data: DcimOobTaskSaveDTO): Promise<DcimOobTaskVO> {
  return api({ url: '/asset/dcim/oob', method: 'post', data });
}

/* ------------------------------ 值班（4） ------------------------------ */
export function dcimDutyPage(params: DcimQuery): Promise<PageResult<DcimDutyRosterVO>> {
  return api({ url: '/asset/dcim/duty/page', method: 'get', params, skipGlobalError: true });
}
export function dcimDutyCreate(data: DcimDutyRosterSaveDTO): Promise<DcimDutyRosterVO> {
  return api({ url: '/asset/dcim/duty', method: 'post', data });
}
export function dcimDutyUpdate(id: string, data: DcimDutyRosterSaveDTO): Promise<DcimDutyRosterVO> {
  return api({ url: `/asset/dcim/duty/${id}`, method: 'put', data });
}
export function dcimDutyRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/duty/${id}`, method: 'delete' });
}

/* ------------------------------ 数据权限（4） ------------------------------ */
export function dcimPermissionPage(params: DcimQuery): Promise<PageResult<DcimDataPermissionVO>> {
  return api({ url: '/asset/dcim/permission/page', method: 'get', params, skipGlobalError: true });
}
export function dcimPermissionCreate(data: DcimDataPermissionSaveDTO): Promise<DcimDataPermissionVO> {
  return api({ url: '/asset/dcim/permission', method: 'post', data });
}
export function dcimPermissionUpdate(id: string, data: DcimDataPermissionSaveDTO): Promise<DcimDataPermissionVO> {
  return api({ url: `/asset/dcim/permission/${id}`, method: 'put', data });
}
export function dcimPermissionRemove(id: string): Promise<void> {
  return api({ url: `/asset/dcim/permission/${id}`, method: 'delete' });
}

/* ------------------------------ 双人复核（2） ------------------------------ */
export function dcimDualPage(params: DcimQuery): Promise<PageResult<DcimDualControlVO>> {
  return api({ url: '/asset/dcim/dual/page', method: 'get', params, skipGlobalError: true });
}
export function dcimDualCreate(data: DcimDualControlSaveDTO): Promise<DcimDualControlVO> {
  return api({ url: '/asset/dcim/dual', method: 'post', data });
}

/* ------------------------------ 访客（2） ------------------------------ */
export function dcimVisitorPage(params: DcimQuery): Promise<PageResult<DcimVisitorBookingVO>> {
  return api({ url: '/asset/dcim/visitor/page', method: 'get', params, skipGlobalError: true });
}
export function dcimVisitorCreate(data: DcimVisitorBookingSaveDTO): Promise<DcimVisitorBookingVO> {
  return api({ url: '/asset/dcim/visitor', method: 'post', data });
}

/* ------------------------------ 发现/差异（3） ------------------------------ */
export function dcimDiscoveryPage(params: DcimQuery): Promise<PageResult<DcimDiscoveryTaskVO>> {
  return api({ url: '/asset/dcim/discovery/page', method: 'get', params, skipGlobalError: true });
}
export function dcimDiscoveryCreate(data: DcimDiscoveryTaskSaveDTO): Promise<DcimDiscoveryTaskVO> {
  return api({ url: '/asset/dcim/discovery', method: 'post', data });
}
export function dcimDiffPage(params: DcimQuery): Promise<PageResult<DcimDiscoveryDiffVO>> {
  return api({ url: '/asset/dcim/diff/page', method: 'get', params, skipGlobalError: true });
}

/* ------------------------------ 报表（2） ------------------------------ */
export function dcimReportPage(params: DcimQuery): Promise<PageResult<DcimReportVO>> {
  return api({ url: '/asset/dcim/report/page', method: 'get', params, skipGlobalError: true });
}
export function dcimReportSummary(): Promise<DcimSummaryVO> {
  return api({ url: '/asset/dcim/report/summary', method: 'get' });
}

/* ------------------------------ 业务动作（10） ------------------------------ */
export function dcimDeviceTransition(id: string, data: DcimTransitionDTO): Promise<DcimDeviceExtVO> {
  return api({ url: `/asset/dcim/device/${id}/transition`, method: 'post', data });
}
export function dcimAlertConfirm(id: string): Promise<DcimAlertEventVO> {
  return api({ url: `/asset/dcim/alert/${id}/confirm`, method: 'post' });
}
export function dcimAlertAssign(id: string, data: DcimAssignDTO): Promise<DcimAlertEventVO> {
  return api({ url: `/asset/dcim/alert/${id}/assign`, method: 'post', data });
}
export function dcimAlertClose(id: string, data: DcimCloseDTO): Promise<DcimAlertEventVO> {
  return api({ url: `/asset/dcim/alert/${id}/close`, method: 'post', data });
}
export function dcimChangeSubmit(id: string, data: DcimSubmitDTO): Promise<DcimChangeOrderVO> {
  return api({ url: `/asset/dcim/change/${id}/submit`, method: 'post', data });
}
export function dcimOobExecute(id: string, data: DcimExecuteDTO): Promise<DcimOobTaskVO> {
  return api({ url: `/asset/dcim/oob/${id}/execute`, method: 'post', data });
}
export function dcimDualReview(id: string, data: DcimReviewDTO): Promise<DcimDualControlVO> {
  return api({ url: `/asset/dcim/dual/${id}/review`, method: 'post', data });
}
export function dcimVisitorApprove(id: string, data: DcimApproveDTO): Promise<DcimVisitorBookingVO> {
  return api({ url: `/asset/dcim/visitor/${id}/approve`, method: 'post', data });
}
export function dcimVisitorAccess(id: string, data: DcimAccessDTO): Promise<DcimVisitorBookingVO> {
  return api({ url: `/asset/dcim/visitor/${id}/access`, method: 'post', data });
}
export function dcimDiffConfirm(id: string, data: DcimDiffConfirmDTO): Promise<DcimDiscoveryDiffVO> {
  return api({ url: `/asset/dcim/diff/${id}/confirm`, method: 'post', data });
}

/* ------------------------------ 动环采集网关（2） ------------------------------ */
/** 南向协议适配器契约清单（只读，失败静默降级为空） */
export function dcimGatewayAdapters(): Promise<DcimGatewayAdapterVO[]> {
  return api({ url: '/asset/dcim/gateway/adapters', method: 'get', skipGlobalError: true });
}
/** 北向 HTTP-JSON 测点上报（真实写库，演示态由调用方拦截） */
export function dcimGatewayReport(params: {
  source: string;
  pointName: string;
  type?: string;
  value?: string;
  threshold?: string;
  status?: string;
  deviceId?: number;
}): Promise<DcimGatewayReportVO> {
  return api({ url: '/asset/dcim/gateway/report', method: 'post', params });
}
