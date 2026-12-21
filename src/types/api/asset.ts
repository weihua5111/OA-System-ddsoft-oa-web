/**
 * 依赖：无。
 * 被依赖：@/service/api/asset、src/views/asset/demo/source.ts。
 * 约束：字段逐字对照 docs/设备资产管理系统/Spec/M1-openapi.yaml 的 components.schemas；DTO 与 VO 不复用演示层类型。
 */
// 20261219-chenweihua：资产域 DTO/VO 与请求层分离，避免演示数据字段污染后台契约。
export interface PageResult<T> {
  rows: T[];
  total: number;
  pageNum?: number;
  pageSize?: number;
}

export interface StatusDTO {
  status: string;
  reason?: string;
}

export interface CategorySaveDTO {
  id?: string;
  categoryCode?: string;
  categoryName: string;
  parentId: string;
  gbCode?: string;
  defaultDepreciationMethod?: string;
  defaultUsefulLife?: number;
  defaultSalvageRate?: string;
  codePrefix?: string;
  isFixedAsset?: '0' | '1';
  isItAsset?: '0' | '1';
  sortOrder?: number;
  remark?: string;
  revision?: number;
}

export interface CategoryAttrSaveDTO {
  id?: string;
  attrKey: string;
  attrName: string;
  attrType: 'text' | 'number' | 'date' | 'select' | 'multi_select' | 'boolean' | 'textarea';
  options?: string;
  isRequired?: '0' | '1';
  defaultValue?: string;
  validationRule?: string;
  unit?: string;
  isSearchable?: '0' | '1';
  isUnique?: '0' | '1';
  sortOrder?: number;
  revision?: number;
}

export interface CodeSegmentDTO {
  type: 'constant' | 'category_code' | 'org_code' | 'location_code' | 'year' | 'yearmonth' | 'seq' | 'separator';
  value?: string;
  width?: number;
  resetScope?: 'global' | 'category' | 'org' | 'category_year';
  start?: number;
}

export interface CodeRuleSaveDTO {
  id?: string;
  segments: CodeSegmentDTO[];
  revision?: number;
}

export interface LocationSaveDTO {
  id?: string;
  locationCode: string;
  locationName: string;
  parentId: string;
  locationType?: 'park' | 'building' | 'floor' | 'room' | 'bin' | 'virtual';
  address?: string;
  managerUserId?: string;
  capacity?: number;
  isVirtual?: '0' | '1';
  sortOrder?: number;
  remark?: string;
  revision?: number;
}

export interface SupplierSaveDTO {
  id?: string;
  supplierCode: string;
  supplierName: string;
  creditCode?: string;
  supplierType?: 'manufacturer' | 'dealer' | 'service' | 'lessor';
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  isMaintProvider?: '0' | '1';
  serviceLevel?: string;
  bankAccount?: string;
  remark?: string;
  revision?: number;
}

export interface BrandSaveDTO {
  id?: string;
  brandCode: string;
  brandName: string;
  revision?: number;
}

export interface ModelSaveDTO {
  id?: string;
  brandId: string;
  modelCode: string;
  modelName: string;
  revision?: number;
}

export interface AssetInfoEditDTO {
  assetName?: string;
  serialNo?: string;
  rfidNo?: string;
  externalSystem?: string;
  externalNo?: string;
  brandId?: string;
  model?: string;
  unit?: string;
  extJson?: string;
  remark?: string;
  warrantyTerms?: string;
  meterValue?: string;
  meterUnit?: string;
  mainImageFileId?: string;
  revision: number;
}

export interface AssetBatchUpdateDTO {
  ids: string[];
  patch: AssetInfoEditDTO;
}

export interface LabelGenerateDTO {
  reason: 'DAMAGE' | 'LOST' | 'INFO_CHANGED' | 'FIRST_PRINT';
  labelType?: 'QRCODE' | 'BARCODE' | 'RFID';
}

export interface AttachmentSaveDTO {
  fileId: string;
  fileName: string;
  fileType?: string;
  fileSize?: number;
}

export interface GroupSaveDTO {
  id?: string;
  groupName: string;
  groupType: string;
  assetIds?: string[];
  remark?: string;
  revision?: number;
  dissolved?: boolean;
}

export interface CategoryVO {
  id: string;
  categoryCode?: string;
  categoryName?: string;
  parentId?: string;
  level?: number;
  isLeaf?: string;
  gbCode?: string;
  isFixedAsset?: string;
  isItAsset?: string;
  sortOrder?: number;
  status?: string;
  revision?: number;
  children?: CategoryVO[];
}

export interface CategoryAttrVO {
  id: string;
  categoryId?: string;
  attrKey?: string;
  attrName?: string;
  attrType?: CategoryAttrSaveDTO['attrType'];
  options?: string;
  isRequired?: string;
  unit?: string;
  isSearchable?: string;
  isUnique?: string;
  sortOrder?: number;
  status?: string;
  revision?: number;
}

export interface CodeRuleVO {
  id?: string;
  segments?: CodeSegmentDTO[];
  revision?: number;
}

export interface CodePreviewVO {
  previewCode: string;
  note?: string;
}

export interface LocationVO {
  id: string;
  locationCode?: string;
  locationName?: string;
  parentId?: string;
  level?: number;
  isLeaf?: string;
  locationType?: string;
  locationPath?: string;
  address?: string;
  managerUserId?: string;
  capacity?: number;
  isVirtual?: string;
  sortOrder?: number;
  status?: string;
  revision?: number;
  children?: LocationVO[];
}

export interface SupplierVO {
  id: string;
  supplierCode?: string;
  supplierName?: string;
  supplierType?: string;
  isMaintProvider?: string;
  serviceLevel?: string;
  contactName?: string | null;
  contactPhone?: string | null;
  bankAccount?: string;
  status?: string;
  revision?: number;
}

export interface BrandVO {
  id: string;
  brandCode?: string;
  brandName?: string;
  revision?: number;
}

export interface ModelVO {
  id: string;
  brandId?: string;
  modelCode?: string;
  modelName?: string;
  revision?: number;
}

export type AssetStatusVO = 'INUSE' | 'IDLE' | 'REPAIR' | 'SCRAPPED' | 'DISPOSED';

export interface AssetInfoVO {
  id: string;
  assetNo?: string;
  assetName?: string;
  categoryId?: string;
  categoryName?: string;
  deptName?: string;
  locationId?: string;
  locationPath?: string;
  ownerName?: string;
  status?: AssetStatusVO;
  useStatus?: string;
  criticality?: string;
  originalValue?: string | null;
  netValue?: string | null;
  warrantyEnd?: string;
  nextMaintDate?: string;
  revision?: number;
}

export interface AssetDetailVO extends AssetInfoVO {
  serialNo?: string;
  rfidNo?: string;
  brandName?: string;
  model?: string;
  unit?: string;
  quantity?: string;
  extJson?: string;
  deptId?: string;
  ownerUserId?: string;
  userId?: string;
  keeperUserId?: string;
  accumulatedDepreciation?: string | null;
  impairment?: string | null;
  remark?: string;
}

export interface AssetOverviewVO {
  card?: AssetDetailVO;
  events?: AssetEventVO[];
  bills?: unknown[];
  depreciations?: unknown[];
  workOrders?: unknown[];
  inventories?: unknown[];
}

export interface AssetEventVO {
  id: string;
  assetId?: string;
  eventTime?: string;
  eventType?: string;
  billId?: string;
  fromValue?: string;
  toValue?: string;
  operator?: string;
  deptId?: string;
  locationId?: string;
  remark?: string;
}

export interface AttachmentVO {
  id: string;
  assetId?: string;
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createBy?: string;
  createTime?: string;
}

export interface LabelVO {
  id: string;
  assetId?: string;
  labelNo?: string;
  labelType?: string;
  qrPayload?: string;
  isPrimary?: string;
  status?: string;
  reason?: string;
  createTime?: string;
}

export interface GroupVO {
  id: string;
  groupNo?: string;
  groupName?: string;
  groupType?: string;
  assetCount?: number;
  status?: string;
  revision?: number;
}

export interface BatchResultVO {
  successCount?: number;
  failedCount?: number;
  failedItems?: { assetId: string; reason: string }[];
}

export interface ExportTaskVO {
  taskId: string;
  status?: 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';
  estimatedRows?: number;
  note?: string;
}

export interface AssetInfoQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  assetNo?: string;
  categoryId?: string;
  deptId?: string;
  locationId?: string;
  status?: AssetStatusVO;
  useStatus?: string;
  ownerUserId?: string;
  criticality?: string;
  sort?: string;
}

export interface SupplierPageQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
  status?: '0' | '1';
  supplierType?: SupplierSaveDTO['supplierType'];
}

export interface AssetEventQuery {
  pageNum?: number;
  pageSize?: number;
  eventType?: string;
}

export interface GroupPageQuery {
  pageNum?: number;
  pageSize?: number;
  keyword?: string;
}

export interface ExportQuery {
  keyword?: string;
  categoryId?: string;
}

// M2 类型单独成文件以守住「单文件 ≤500 行」；这里统一导出，调用方仍只从 asset.ts 导入。
export type {
  BillItemSaveDTO,
  BillItemVO,
  BillQuery,
  BillSaveDTO,
  BillVO,
  BomItemSaveDTO,
  BomItemVO,
  BomSaveDTO,
  BomVO,
  MaintPlanQuery,
  MaintPlanSaveDTO,
  MaintPlanVO,
  SparePartQuery,
  SparePartSaveDTO,
  SparePartVO,
  SpareTxnVO,
  StockInItemSaveDTO,
  StockInItemVO,
  StockInQuery,
  StockInSaveDTO,
  StockInVO
} from './asset-m2';

// F0 类型同样单独成文件守住行数上限，调用方统一从 asset.ts 导入。
export type {
  AbnormalToWoDTO,
  ApiKeyQuery,
  ApiKeySaveDTO,
  ApiKeySaveVO,
  ApiKeyVO,
  ComplianceQuery,
  ComplianceSaveDTO,
  ComplianceVO,
  DepPostDTO,
  DepPostVO,
  DepPreviewItemVO,
  DepPreviewLineDTO,
  DiffConfirmDTO,
  DueAlertVO,
  InspectionPlanSaveDTO,
  InspectionPlanVO,
  InspectionRecordDTO,
  InspectionTaskQuery,
  InspectionTaskVO,
  InventoryDiffRowVO,
  InventoryListsVO,
  InventoryLocationRowVO,
  InventoryTaskQuery,
  InventoryTaskVO,
  KnowledgeFromWoDTO,
  KnowledgeQuery,
  KnowledgeSaveDTO,
  KnowledgeVO,
  OpenApiLogQuery,
  OpenApiLogVO,
  PurchaseItemSaveDTO,
  PurchaseItemVO,
  PurchaseOrderSaveDTO,
  PurchaseOrderVO,
  PurchaseQuery,
  SelfAssetVO,
  SelfConfirmDTO,
  SelfServiceTaskSaveDTO,
  SelfTaskVO,
  VoucherQuery,
  VoucherVO,
  VerifyLogVO,
  WebhookSaveDTO,
  WebhookVO
} from './asset-f0';

// F1 三赛道类型同样单独成文件；按赛道契约集中声明，调用方统一从 asset.ts 导入。
export type {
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
  ImpactAssetVO,
  ImpactLevelVO,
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
} from './asset-f1';

// DCIM 设备管理的 VO/DTO 单独成文件守住行数上限；调用方仍只从 asset.ts 导入。
export * from './asset-dcim';
