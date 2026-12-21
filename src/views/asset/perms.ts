/**
 * 依赖：无。
 * 被依赖：资产模块按钮授权与 scripts/scan-perms.mjs 权限目录。
 * 约束：权限码与 M1 Spec §5 的 39 个端点、sys_menu 的 F 节点逐字一致，禁止在页面里写权限码字面量。
 */
// 20261219-chenweihua：资产域按钮权限集中声明，避免页面散写字符串导致的授权弹框漏项。
export const ASSET_PERMS = {
  categoryList: { code: 'asset:category:list', name: '分类查询' },
  categoryAdd: { code: 'asset:category:add', name: '新增分类' },
  categoryEdit: { code: 'asset:category:edit', name: '修改分类' },
  categoryRemove: { code: 'asset:category:remove', name: '删除分类' },
  codeRuleList: { code: 'asset:codeRule:list', name: '编码规则查询' },
  codeRuleEdit: { code: 'asset:codeRule:edit', name: '保存编码规则' },
  locationList: { code: 'asset:location:list', name: '位置查询' },
  locationAdd: { code: 'asset:location:add', name: '新增位置' },
  locationEdit: { code: 'asset:location:edit', name: '修改位置' },
  locationRemove: { code: 'asset:location:remove', name: '删除位置' },
  supplierList: { code: 'asset:supplier:list', name: '供应商查询' },
  supplierAdd: { code: 'asset:supplier:add', name: '新增供应商' },
  supplierEdit: { code: 'asset:supplier:edit', name: '修改供应商' },
  brandList: { code: 'asset:brand:list', name: '品牌查询' },
  brandAdd: { code: 'asset:brand:add', name: '新增品牌' },
  modelList: { code: 'asset:model:list', name: '型号查询' },
  modelAdd: { code: 'asset:model:add', name: '新增型号' },
  infoList: { code: 'asset:info:list', name: '台账查询' },
  infoEdit: { code: 'asset:info:edit', name: '台账编辑' },
  infoExport: { code: 'asset:info:export', name: '台账导出' },
  groupList: { code: 'asset:group:list', name: '资产组查询' },
  groupAdd: { code: 'asset:group:add', name: '新建资产组' },
  groupEdit: { code: 'asset:group:edit', name: '修改资产组' }
} as const;

export type AssetPermKey = keyof typeof ASSET_PERMS;

/**
 * 20261220-chenweihua：M2 融合批次权限码（单据 / BOM / 维保计划 / 备件 / 入库），共 21 个。
 * 码值与中文名逐字取自 sys_menu（menu_id 12623~12643，2026-12-20 连库核对）；
 * 此前前端缺失这 21 个码，导致单据、BOM、维保、备件、入库的按钮没有权限依据。
 */
export const ASSET_M2_PERMS = {
  billList: { code: 'asset:bill:list', name: '单据查询' },
  billAdd: { code: 'asset:bill:add', name: '单据新增' },
  billEdit: { code: 'asset:bill:edit', name: '单据提交' },
  billApprove: { code: 'asset:bill:approve', name: '单据审批' },
  billEffect: { code: 'asset:bill:effect', name: '单据生效' },
  billReverse: { code: 'asset:bill:reverse', name: '单据冲销' },
  maintPlanList: { code: 'asset:maintPlan:list', name: '维保计划查询' },
  maintPlanAdd: { code: 'asset:maintPlan:add', name: '维保计划新增' },
  maintPlanEdit: { code: 'asset:maintPlan:edit', name: '维保计划修改' },
  maintPlanTrigger: { code: 'asset:maintPlan:trigger', name: '维保计划触发' },
  stockInList: { code: 'asset:stockIn:list', name: '入库单查询' },
  stockInAdd: { code: 'asset:stockIn:add', name: '入库单新增' },
  stockInPost: { code: 'asset:stockIn:post', name: '入库单过账' },
  spareList: { code: 'asset:spare:list', name: '备件查询' },
  spareAdd: { code: 'asset:spare:add', name: '备件新增' },
  spareEdit: { code: 'asset:spare:edit', name: '备件修改' },
  bomList: { code: 'asset:bom:list', name: 'BOM查询' },
  bomAdd: { code: 'asset:bom:add', name: 'BOM新增' },
  bomEdit: { code: 'asset:bom:edit', name: 'BOM修改' },
  bomPublish: { code: 'asset:bom:publish', name: 'BOM发布' },
  bomRemove: { code: 'asset:bom:remove', name: 'BOM删除' }
} as const;

export type AssetM2PermKey = keyof typeof ASSET_M2_PERMS;

/**
 * 20261220：F0 融合批次权限码，逐字对照后端 @SaCheckPermission（超管已自动绑定）。
 * 与 M1 权限分开声明，避免 scan-perms 归属混淆；页面按此常量引用，不写字符串字面量。
 */
export const ASSET_F0_PERMS = {
  openApiList: { code: 'asset:openApi:list', name: '开放集成查询' },
  openApiAdd: { code: 'asset:openApi:add', name: '开放集成新增' },
  openApiEdit: { code: 'asset:openApi:edit', name: '开放集成修改' },
  openApiRemove: { code: 'asset:openApi:remove', name: '开放集成删除' },
  openApiPush: { code: 'asset:openApi:push', name: 'Webhook 推送' },
  depreciationList: { code: 'asset:depreciation:list', name: '折旧查询' },
  depreciationAdd: { code: 'asset:depreciation:add', name: '折旧期间新增' },
  depreciationPost: { code: 'asset:depreciation:post', name: '折旧过账' },
  depreciationVoucher: { code: 'asset:depreciation:voucher', name: '凭证推送' },
  selfList: { code: 'asset:self:list', name: '员工自助查询' },
  selfConfirm: { code: 'asset:self:confirm', name: '员工自助确认' },
  selfDistribute: { code: 'asset:self:distribute', name: '自助任务分发' },
  inspectionList: { code: 'asset:inspection:list', name: '点检查询' },
  inspectionAdd: { code: 'asset:inspection:add', name: '点检计划新增' },
  inspectionEdit: { code: 'asset:inspection:edit', name: '点检计划修改' },
  inspectionExecute: { code: 'asset:inspection:execute', name: '点检执行' },
  complianceList: { code: 'asset:compliance:list', name: '专项台账查询' },
  complianceAdd: { code: 'asset:compliance:add', name: '专项台账新增' },
  complianceEdit: { code: 'asset:compliance:edit', name: '专项台账修改' },
  complianceVerify: { code: 'asset:compliance:verify', name: '检定记录登记' },
  purchaseList: { code: 'asset:purchase:list', name: '采购订单查询' },
  purchaseAdd: { code: 'asset:purchase:add', name: '采购订单新增' },
  purchaseAccept: { code: 'asset:purchase:accept', name: '采购验收' },
  knowledgeList: { code: 'asset:knowledge:list', name: '知识库查询' },
  knowledgeAdd: { code: 'asset:knowledge:add', name: '知识库新增' },
  knowledgeEdit: { code: 'asset:knowledge:edit', name: '知识库修改' },
  knowledgeReference: { code: 'asset:knowledge:reference', name: '知识引用' },
  inventoryList: { code: 'asset:inventory:list', name: '盘点任务查询' },
  inventoryAdd: { code: 'asset:inventory:add', name: '盘点任务新增' },
  inventoryWriteback: { code: 'asset:inventory:writeback', name: '盘点差异回写' }
} as const;

export type AssetF0PermKey = keyof typeof ASSET_F0_PERMS;

/**
 * 20261220：F1 三赛道权限码，逐字对照后端 @SaCheckPermission 与 sys_menu（menu_id 12674~12716）。
 * 页面按此常量引用，不写字符串字面量；与 M1/F0 分开声明，避免 scan-perms 归属混淆。
 */
export const ASSET_F1_PERMS = {
  idcRackList: { code: 'asset:idc:rack:list', name: '机柜查询' },
  idcRackAdd: { code: 'asset:idc:rack:add', name: '机柜新增' },
  idcRackEdit: { code: 'asset:idc:rack:edit', name: '机柜修改' },
  idcRackRemove: { code: 'asset:idc:rack:remove', name: '机柜删除' },
  idcIpamList: { code: 'asset:idc:ipam:list', name: '网段与IP查询' },
  idcIpamAdd: { code: 'asset:idc:ipam:add', name: '网段与IP新增' },
  idcIpamEdit: { code: 'asset:idc:ipam:edit', name: '网段与IP修改' },
  idcIpamRemove: { code: 'asset:idc:ipam:remove', name: '网段与IP删除' },
  idcPortList: { code: 'asset:idc:port:list', name: '端口查询' },
  idcPortAdd: { code: 'asset:idc:port:add', name: '端口新增' },
  idcPortEdit: { code: 'asset:idc:port:edit', name: '端口修改' },
  idcPortRemove: { code: 'asset:idc:port:remove', name: '端口删除' },
  idcCableList: { code: 'asset:idc:cable:list', name: '线缆查询' },
  idcCableAdd: { code: 'asset:idc:cable:add', name: '线缆新增' },
  idcCableEdit: { code: 'asset:idc:cable:edit', name: '线缆修改' },
  idcCableRemove: { code: 'asset:idc:cable:remove', name: '线缆删除' },
  idcTopoList: { code: 'asset:idc:topo:list', name: '拓扑查询' },
  idcTopoEdit: { code: 'asset:idc:topo:edit', name: '拓扑编辑' },
  mfgOeeList: { code: 'asset:mfg:oee:list', name: 'OEE查询' },
  mfgOeeAdd: { code: 'asset:mfg:oee:add', name: 'OEE录入' },
  mfgOeeEdit: { code: 'asset:mfg:oee:edit', name: 'OEE修改' },
  mfgOeeRemove: { code: 'asset:mfg:oee:remove', name: 'OEE删除' },
  mfgMetricList: { code: 'asset:mfg:metric:list', name: '工时指标查询' },
  mfgMetricAdd: { code: 'asset:mfg:metric:add', name: '工时指标录入' },
  mfgPmList: { code: 'asset:mfg:pm:list', name: '定修计划查询' },
  mfgPmAdd: { code: 'asset:mfg:pm:add', name: '定修计划新增' },
  mfgPmEdit: { code: 'asset:mfg:pm:edit', name: '定修计划修改' },
  mfgPmExecute: { code: 'asset:mfg:pm:execute', name: '定修执行' },
  mfgBudgetList: { code: 'asset:mfg:budget:list', name: '预算查询' },
  mfgBudgetAdd: { code: 'asset:mfg:budget:add', name: '预算新增' },
  mfgBudgetEdit: { code: 'asset:mfg:budget:edit', name: '预算修改' },
  itsmSlaList: { code: 'asset:itsm:sla:list', name: 'SLA策略查询' },
  itsmSlaAdd: { code: 'asset:itsm:sla:add', name: 'SLA策略新增' },
  itsmSlaEdit: { code: 'asset:itsm:sla:edit', name: 'SLA策略修改' },
  itsmSlaRemove: { code: 'asset:itsm:sla:remove', name: 'SLA策略删除' },
  itsmRecordList: { code: 'asset:itsm:record:list', name: 'SLA计时查询' },
  itsmRecordAdd: { code: 'asset:itsm:record:add', name: 'SLA计时启动' },
  itsmRecordEscalate: { code: 'asset:itsm:record:escalate', name: 'SLA超时升级' },
  itsmCmdbList: { code: 'asset:itsm:cmdb:list', name: 'CMDB依赖查询' },
  itsmCmdbAdd: { code: 'asset:itsm:cmdb:add', name: 'CMDB依赖新增' },
  itsmCmdbRemove: { code: 'asset:itsm:cmdb:remove', name: 'CMDB依赖删除' },
  itsmChangeLogList: { code: 'asset:itsm:change:list', name: '变更记录查询' },
  itsmChangeLogAdd: { code: 'asset:itsm:change:add', name: '变更登记' }
} as const;

export type AssetF1PermKey = keyof typeof ASSET_F1_PERMS;

/**
 * DCIM 设备管理系统权限码，逐字对照后端 @SaCheckPermission 与 sys_menu（menu_id 12717~12767）。
 * 单独集中声明而非在页面写字符串字面量：当前 DCIM 页面依赖后端接口鉴权，
 * 此处仅登记供将来按钮级权限使用，避免 scan-perms 归属与 M1/F0/F1 混淆。
 */
export const ASSET_DCIM_PERMS = {
  dcimAlertAdd: { code: 'asset:dcim:alert:add', name: '告警新增' },
  dcimAlertAssign: { code: 'asset:dcim:alert:assign', name: '告警派单' },
  dcimAlertClose: { code: 'asset:dcim:alert:close', name: '告警关闭' },
  dcimAlertConfirm: { code: 'asset:dcim:alert:confirm', name: '告警确认' },
  dcimAlertList: { code: 'asset:dcim:alert:list', name: '告警查询' },
  dcimChangeAdd: { code: 'asset:dcim:change:add', name: '变更单新增' },
  dcimChangeEdit: { code: 'asset:dcim:change:edit', name: '变更单修改' },
  dcimChangeList: { code: 'asset:dcim:change:list', name: '变更单查询' },
  dcimChangeRemove: { code: 'asset:dcim:change:remove', name: '变更单删除' },
  dcimChangeSubmit: { code: 'asset:dcim:change:submit', name: '变更单提交审批' },
  dcimDeviceAdd: { code: 'asset:dcim:device:add', name: '设备台账新增' },
  dcimDeviceEdit: { code: 'asset:dcim:device:edit', name: '设备台账修改' },
  dcimDeviceList: { code: 'asset:dcim:device:list', name: '设备台账查询' },
  dcimDeviceRemove: { code: 'asset:dcim:device:remove', name: '设备台账删除' },
  dcimDeviceTransition: { code: 'asset:dcim:device:transition', name: '设备状态流转' },
  dcimDiscoveryAdd: { code: 'asset:dcim:discovery:add', name: '自动发现新增' },
  dcimDiscoveryConfirm: { code: 'asset:dcim:discovery:confirm', name: '自动发现确认' },
  dcimDiscoveryList: { code: 'asset:dcim:discovery:list', name: '自动发现查询' },
  dcimDualAdd: { code: 'asset:dcim:dual:add', name: '双人复核新增' },
  dcimDualList: { code: 'asset:dcim:dual:list', name: '双人复核查询' },
  dcimDualReview: { code: 'asset:dcim:dual:review', name: '双人复核复核' },
  dcimDutyAdd: { code: 'asset:dcim:duty:add', name: '值班排班新增' },
  dcimFloorplanList: { code: 'asset:dcim:floorplan:list', name: '机房图纸查询' },
  dcimFloorplanEdit: { code: 'asset:dcim:floorplan:edit', name: '机房图纸保存' },
  dcimDutyEdit: { code: 'asset:dcim:duty:edit', name: '值班排班修改' },
  dcimDutyList: { code: 'asset:dcim:duty:list', name: '值班排班查询' },
  dcimDutyRemove: { code: 'asset:dcim:duty:remove', name: '值班排班删除' },
  dcimEnergyAdd: { code: 'asset:dcim:energy:add', name: '能效新增' },
  dcimEnergyList: { code: 'asset:dcim:energy:list', name: '能效查询' },
  dcimLifecycleList: { code: 'asset:dcim:lifecycle:list', name: '生命周期查询' },
  dcimMaintAdd: { code: 'asset:dcim:maint:add', name: '维保合同新增' },
  dcimMaintEdit: { code: 'asset:dcim:maint:edit', name: '维保合同修改' },
  dcimMaintList: { code: 'asset:dcim:maint:list', name: '维保合同查询' },
  dcimMaintRemove: { code: 'asset:dcim:maint:remove', name: '维保合同删除' },
  dcimMonitorAdd: { code: 'asset:dcim:monitor:add', name: '动环监测新增' },
  dcimMonitorEdit: { code: 'asset:dcim:monitor:edit', name: '动环监测修改' },
  dcimMonitorList: { code: 'asset:dcim:monitor:list', name: '动环监测查询' },
  dcimMonitorRemove: { code: 'asset:dcim:monitor:remove', name: '动环监测删除' },
  dcimGatewayList: { code: 'asset:dcim:gateway:list', name: '动环网关适配器查询' },
  dcimGatewayReport: { code: 'asset:dcim:gateway:report', name: '动环网关测点上报' },
  dcimOobAdd: { code: 'asset:dcim:oob:add', name: '带外任务新增' },
  dcimOobExecute: { code: 'asset:dcim:oob:execute', name: '带外任务执行' },
  dcimOobList: { code: 'asset:dcim:oob:list', name: '带外任务查询' },
  dcimPermissionAdd: { code: 'asset:dcim:permission:add', name: '数据权限新增' },
  dcimPermissionEdit: { code: 'asset:dcim:permission:edit', name: '数据权限修改' },
  dcimPermissionList: { code: 'asset:dcim:permission:list', name: '数据权限查询' },
  dcimPermissionRemove: { code: 'asset:dcim:permission:remove', name: '数据权限删除' },
  dcimReportList: { code: 'asset:dcim:report:list', name: '报表大屏查询' },
  dcimSpaceAdd: { code: 'asset:dcim:space:add', name: '空间与机柜容量新增' },
  dcimSpaceList: { code: 'asset:dcim:space:list', name: '空间与机柜容量查询' },
  dcimSpaceRemove: { code: 'asset:dcim:space:remove', name: '空间与机柜容量删除' },
  dcimVisitorAccess: { code: 'asset:dcim:visitor:access', name: '访客进出登记' },
  dcimVisitorAdd: { code: 'asset:dcim:visitor:add', name: '访客预约新增' },
  dcimVisitorApprove: { code: 'asset:dcim:visitor:approve', name: '访客预约审批' },
  dcimVisitorList: { code: 'asset:dcim:visitor:list', name: '访客预约查询' }
} as const;

export type AssetDcimPermKey = keyof typeof ASSET_DCIM_PERMS;
