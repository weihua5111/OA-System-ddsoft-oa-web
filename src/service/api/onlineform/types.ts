/**
 * 表单分组类型定义
 * @author chenweihua
 */

export interface FormGroup {
  /** 分组ID */
  id?: string;
  /** 分组名称 */
  groupName: string;
  /** 父分组ID */
  parentId?: string;
  /** 父分组名称 */
  parentName?: string;
  /** 分组编码 */
  groupCode?: string;
  /** 排序号 */
  sortNo?: number;
  /** 来源: form表单/design设计 */
  source?: string;
  /** 状态: 1启用 0禁用 */
  typeStatus?: string;
  /** 创建人 */
  createBy?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新人 */
  updateBy?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 备注 */
  remark?: string;
  /** 子分组列表 */
  children?: FormGroup[];
}

export interface FormGroupTreeNode {
  /** 分组ID */
  id: string;
  /** 分组名称 */
  groupName: string;
  /** 父分组ID */
  parentId: string;
  /** 父分组名称 */
  parentName?: string;
  /** 分组编码 */
  groupCode?: string;
  /** 排序号 */
  sortNo?: number;
  /** 来源 */
  source?: string;
  /** 状态 */
  typeStatus?: string;
  /** 子节点 */
  children?: FormGroupTreeNode[];
}

export interface FormGroupPageResult {
  list: FormGroup[];
  total: number;
  pageNo: number;
  pageSize: number;
}
