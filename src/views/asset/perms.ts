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
