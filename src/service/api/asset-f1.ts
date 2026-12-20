/**
 * 依赖：./asset（复用 api<T>() 包装，不新建请求实例）、@/types/api/asset。
 * 被依赖：@/service/api/asset（再导出）、F1 三赛道页面。
 * 约束：端点逐字对照 F1 规格契约 §2.2/§3.2/§4.2；错误由请求层原样上抛，页面只置空态。
 */
// F1 接口单独成文件守住 asset.ts 行数上限；调用方统一从 asset.ts 导入。
import type {
  BudgetItemSaveDTO,
  BudgetItemVO,
  BudgetSaveDTO,
  BudgetVO,
  CableSaveDTO,
  CableVO,
  ChangeSaveDTO,
  ChangeVO,
  CiRelationSaveDTO,
  CiRelationVO,
  IdcQuery,
  ImpactVO,
  IpAddrSaveDTO,
  IpAddrVO,
  ItsQuery,
  MetricSaveDTO,
  MetricVO,
  MfgQuery,
  OeeRecordSaveDTO,
  OeeRecordVO,
  OeeSummaryVO,
  PageResult,
  PmPlanSaveDTO,
  PmPlanVO,
  PortSaveDTO,
  PortVO,
  RackSaveDTO,
  RackUnitSaveDTO,
  RackUnitVO,
  RackVO,
  ReliabilityVO,
  SlaAlertVO,
  SlaPolicySaveDTO,
  SlaPolicyVO,
  SlaRecordSaveDTO,
  SlaRecordVO,
  SubnetSaveDTO,
  SubnetVO,
  TopoDataVO,
  TopoEdgeSaveDTO,
  TopoEdgeVO,
  TopoNodeSaveDTO,
  TopoNodeVO
} from '@/types/api/asset';
import { api } from './asset';

/* ------------------------------ IDC 赛道 ------------------------------ */

export function getRackPage(params: IdcQuery): Promise<PageResult<RackVO>> {
  return api({ url: '/asset/idc/rack/page', method: 'get', params });
}
export function addRack(data: RackSaveDTO): Promise<RackVO> {
  return api({ url: '/asset/idc/rack', method: 'post', data });
}
export function updateRack(id: string, data: RackSaveDTO): Promise<RackVO> {
  return api({ url: `/asset/idc/rack/${id}`, method: 'put', data });
}
export function removeRack(id: string): Promise<void> {
  return api({ url: `/asset/idc/rack/${id}`, method: 'delete' });
}
export function getRackUnits(id: string): Promise<RackUnitVO[]> {
  return api({ url: `/asset/idc/rack/${id}/units`, method: 'get' });
}
export function addRackUnit(data: RackUnitSaveDTO): Promise<RackUnitVO> {
  return api({ url: '/asset/idc/rack/unit', method: 'post', data });
}
export function removeRackUnit(id: string): Promise<void> {
  return api({ url: `/asset/idc/rack/unit/${id}`, method: 'delete' });
}

export function getSubnetPage(params: IdcQuery): Promise<PageResult<SubnetVO>> {
  return api({ url: '/asset/idc/subnet/page', method: 'get', params });
}
export function addSubnet(data: SubnetSaveDTO): Promise<SubnetVO> {
  return api({ url: '/asset/idc/subnet', method: 'post', data });
}
export function updateSubnet(id: string, data: SubnetSaveDTO): Promise<SubnetVO> {
  return api({ url: `/asset/idc/subnet/${id}`, method: 'put', data });
}
export function removeSubnet(id: string): Promise<void> {
  return api({ url: `/asset/idc/subnet/${id}`, method: 'delete' });
}

export function getIpPage(params: IdcQuery): Promise<PageResult<IpAddrVO>> {
  return api({ url: '/asset/idc/ip/page', method: 'get', params });
}
export function addIp(data: IpAddrSaveDTO): Promise<IpAddrVO> {
  return api({ url: '/asset/idc/ip', method: 'post', data });
}
export function updateIp(id: string, data: IpAddrSaveDTO): Promise<IpAddrVO> {
  return api({ url: `/asset/idc/ip/${id}`, method: 'put', data });
}
export function removeIp(id: string): Promise<void> {
  return api({ url: `/asset/idc/ip/${id}`, method: 'delete' });
}

export function getPortPage(params: IdcQuery): Promise<PageResult<PortVO>> {
  return api({ url: '/asset/idc/port/page', method: 'get', params });
}
export function addPort(data: PortSaveDTO): Promise<PortVO> {
  return api({ url: '/asset/idc/port', method: 'post', data });
}
export function updatePort(id: string, data: PortSaveDTO): Promise<PortVO> {
  return api({ url: `/asset/idc/port/${id}`, method: 'put', data });
}
export function removePort(id: string): Promise<void> {
  return api({ url: `/asset/idc/port/${id}`, method: 'delete' });
}

export function getCablePage(params: IdcQuery): Promise<PageResult<CableVO>> {
  return api({ url: '/asset/idc/cable/page', method: 'get', params });
}
export function addCable(data: CableSaveDTO): Promise<CableVO> {
  return api({ url: '/asset/idc/cable', method: 'post', data });
}
export function updateCable(id: string, data: CableSaveDTO): Promise<CableVO> {
  return api({ url: `/asset/idc/cable/${id}`, method: 'put', data });
}
export function removeCable(id: string): Promise<void> {
  return api({ url: `/asset/idc/cable/${id}`, method: 'delete' });
}

export function getTopoData(): Promise<TopoDataVO> {
  return api({ url: '/asset/idc/topo/data', method: 'get' });
}
export function saveTopoNode(data: TopoNodeSaveDTO): Promise<TopoNodeVO> {
  return api({ url: '/asset/idc/topo/node', method: 'post', data });
}
export function addTopoEdge(data: TopoEdgeSaveDTO): Promise<TopoEdgeVO> {
  return api({ url: '/asset/idc/topo/edge', method: 'post', data });
}
export function removeTopoEdge(id: string): Promise<void> {
  return api({ url: `/asset/idc/topo/edge/${id}`, method: 'delete' });
}

/* ------------------------------ 制造赛道 ------------------------------ */

export function getOeePage(params: MfgQuery): Promise<PageResult<OeeRecordVO>> {
  return api({ url: '/asset/mfg/oee/page', method: 'get', params });
}
export function addOeeRecord(data: OeeRecordSaveDTO): Promise<OeeRecordVO> {
  return api({ url: '/asset/mfg/oee/record', method: 'post', data });
}
export function updateOeeRecord(id: string, data: OeeRecordSaveDTO): Promise<OeeRecordVO> {
  return api({ url: `/asset/mfg/oee/record/${id}`, method: 'put', data });
}
export function removeOeeRecord(id: string): Promise<void> {
  return api({ url: `/asset/mfg/oee/record/${id}`, method: 'delete' });
}
export function getOeeSummary(params?: MfgQuery): Promise<OeeSummaryVO[]> {
  return api({ url: '/asset/mfg/oee/summary', method: 'get', params });
}

export function getMetricPage(params: MfgQuery): Promise<PageResult<MetricVO>> {
  return api({ url: '/asset/mfg/metric/page', method: 'get', params });
}
export function addMetric(data: MetricSaveDTO): Promise<MetricVO> {
  return api({ url: '/asset/mfg/metric', method: 'post', data });
}
export function getReliability(params?: MfgQuery): Promise<ReliabilityVO[]> {
  return api({ url: '/asset/mfg/metric/reliability', method: 'get', params });
}

export function getPmPage(params: MfgQuery): Promise<PageResult<PmPlanVO>> {
  return api({ url: '/asset/mfg/pm/page', method: 'get', params });
}
export function addPm(data: PmPlanSaveDTO): Promise<PmPlanVO> {
  return api({ url: '/asset/mfg/pm', method: 'post', data });
}
export function updatePm(id: string, data: PmPlanSaveDTO): Promise<PmPlanVO> {
  return api({ url: `/asset/mfg/pm/${id}`, method: 'put', data });
}
export function executePm(id: string): Promise<PmPlanVO> {
  return api({ url: `/asset/mfg/pm/${id}/execute`, method: 'post' });
}

export function getBudgetPage(params: MfgQuery): Promise<PageResult<BudgetVO>> {
  return api({ url: '/asset/mfg/budget/page', method: 'get', params });
}
export function addBudget(data: BudgetSaveDTO): Promise<BudgetVO> {
  return api({ url: '/asset/mfg/budget', method: 'post', data });
}
export function updateBudget(id: string, data: BudgetSaveDTO): Promise<BudgetVO> {
  return api({ url: `/asset/mfg/budget/${id}`, method: 'put', data });
}
export function getBudgetItems(id: string): Promise<BudgetItemVO[]> {
  return api({ url: `/asset/mfg/budget/${id}/items`, method: 'get' });
}
export function addBudgetItem(data: BudgetItemSaveDTO): Promise<BudgetItemVO> {
  return api({ url: '/asset/mfg/budget/item', method: 'post', data });
}

/* ------------------------------ ITSM 赛道 ------------------------------ */

export function getSlaPage(params: ItsQuery): Promise<PageResult<SlaPolicyVO>> {
  return api({ url: '/asset/itsm/sla/page', method: 'get', params });
}
export function addSla(data: SlaPolicySaveDTO): Promise<SlaPolicyVO> {
  return api({ url: '/asset/itsm/sla', method: 'post', data });
}
export function updateSla(id: string, data: SlaPolicySaveDTO): Promise<SlaPolicyVO> {
  return api({ url: `/asset/itsm/sla/${id}`, method: 'put', data });
}
export function removeSla(id: string): Promise<void> {
  return api({ url: `/asset/itsm/sla/${id}`, method: 'delete' });
}
export function getSlaRecordPage(params: ItsQuery): Promise<PageResult<SlaRecordVO>> {
  return api({ url: '/asset/itsm/sla/record/page', method: 'get', params });
}
export function addSlaRecord(data: SlaRecordSaveDTO): Promise<SlaRecordVO> {
  return api({ url: '/asset/itsm/sla/record', method: 'post', data });
}
export function escalateSlaRecord(id: string): Promise<SlaRecordVO> {
  return api({ url: `/asset/itsm/sla/record/${id}/escalate`, method: 'post' });
}
export function getSlaAlerts(): Promise<SlaAlertVO[]> {
  return api({ url: '/asset/itsm/sla/alerts', method: 'get' });
}

export function getCiRelationPage(params: ItsQuery): Promise<PageResult<CiRelationVO>> {
  return api({ url: '/asset/itsm/cmdb/relation/page', method: 'get', params });
}
export function addCiRelation(data: CiRelationSaveDTO): Promise<CiRelationVO> {
  return api({ url: '/asset/itsm/cmdb/relation', method: 'post', data });
}
export function removeCiRelation(id: string): Promise<void> {
  return api({ url: `/asset/itsm/cmdb/relation/${id}`, method: 'delete' });
}
export function getImpact(assetId: string): Promise<ImpactVO> {
  return api({ url: `/asset/itsm/cmdb/impact/${assetId}`, method: 'get' });
}

export function getChangePage(params: ItsQuery): Promise<PageResult<ChangeVO>> {
  return api({ url: '/asset/itsm/change/page', method: 'get', params });
}
export function addChange(data: ChangeSaveDTO): Promise<ChangeVO> {
  return api({ url: '/asset/itsm/change', method: 'post', data });
}
