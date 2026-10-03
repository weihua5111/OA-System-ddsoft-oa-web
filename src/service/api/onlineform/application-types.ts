/**
 * 业务应用类型定义
 * @author chenweihua
 */

export interface FormApplication {
  /** 应用ID */
  id?: string;
  /** 应用名称 */
  appName: string;
  /** 应用编码 */
  appCode?: string;
  /** 应用分组ID */
  appGroup?: string;
  /** 应用分组名称 */
  appGroupName?: string;
  /** 应用描述 */
  description?: string;
  /** 应用图标 */
  icon?: string;
  /** 应用链接 */
  appUrl?: string;
  /** 类型: 1表单 2流程 3其他 */
  appType?: string;
  /** 链接类型 */
  linkType?: string;
  /** 链接路径 */
  linkUrl?: string;
  /** 打开方式 */
  openMode?: string;
  /** 关联表单ID */
  tableFormId?: string;
  /** 业务流程ID */
  busFlowId?: string;
  /** 业务流程步骤ID */
  busFlowStepId?: string;
  /** 显示状态: 1显示 0隐藏 */
  appShowStatus?: string;
  /** 来源 */
  source?: string;
  /** 推荐标记 */
  recommend?: string;
  /** 精品标记 */
  boutique?: string;
  /** 精选标记 */
  selected?: string;
  /** 价格 */
  price?: number;
  /** 排序号 */
  sortNo?: number;
  /** 使用次数 */
  useCount?: number;
  /** 徽标数量 */
  badgeCount?: number;
  /** 创建者 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新者 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
}

export interface FormApplicationQuery {
  /** 应用名称 */
  appName?: string;
  /** 应用分组ID */
  appGroup?: string;
  /** 应用类型 */
  appType?: string;
  /** 显示状态 */
  appShowStatus?: string;
  /** 来源 */
  source?: string;
  /** 推荐标记 */
  recommend?: string;
  /** 精品标记 */
  boutique?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页数量 */
  pageSize?: number;
  /** 排序字段 */
  orderByColumn?: string;
  /** 排序方向 */
  isAsc?: string;
}

export interface FormApplicationPageResult {
  list: FormApplication[];
  total: number;
  pageNo: number;
  pageSize: number;
}

export interface FormApplicationGroup {
  /** 分组ID */
  id?: string;
  /** 分组名称 */
  groupName: string;
  /** 父分组ID */
  parentId?: string;
  /** 分组编码 */
  groupCode?: string;
  /** 分组图标 */
  icon?: string;
  /** 分组描述 */
  description?: string;
  /** 排序号 */
  sortNo?: number;
  /** 来源 */
  source?: string;
  /** 状态: 1启用 0禁用 */
  typeStatus?: string;
  /** PC端显示 */
  pcShow?: string;
  /** 移动端显示 */
  appShow?: string;
  /** 徽标数量 */
  badgeCount?: number;
  /** 创建者 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新者 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
  /** 子分组列表 */
  children?: FormApplicationGroup[];
}

export interface FormApplicationGroupTreeNode {
  /** 分组ID */
  id: string;
  /** 分组名称 */
  groupName: string;
  /** 父分组ID */
  parentId: string;
  /** 分组编码 */
  groupCode?: string;
  /** 分组图标 */
  icon?: string;
  /** 排序号 */
  sortNo?: number;
  /** 来源 */
  source?: string;
  /** 状态 */
  typeStatus?: string;
  /** 徽标数量 */
  badgeCount?: number;
  /** 子节点 */
  children?: FormApplicationGroupTreeNode[];
}
