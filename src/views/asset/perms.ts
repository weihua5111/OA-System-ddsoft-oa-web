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
