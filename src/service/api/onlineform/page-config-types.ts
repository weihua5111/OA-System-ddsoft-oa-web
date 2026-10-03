/**
 * 页面配置类型定义
 * @author chenweihua
 */

export interface PageConfig {
  /** 配置ID */
  id?: string;
  /** 页面编码 */
  pageCode: string;
  /** 页面名称 */
  pageName?: string;
  /** 配置类型: layout布局 component组件 */
  configType?: string;
  /** 配置JSON数据 */
  configData?: string;
  /** 配置描述 */
  configDesc?: string;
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
}

export interface PageConfigQuery {
  /** 页面编码 */
  pageCode?: string;
  /** 页面名称 */
  pageName?: string;
  /** 配置类型 */
  configType?: string;
  /** 配置描述 */
  configDesc?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页数量 */
  pageSize?: number;
  /** 排序字段 */
  orderByColumn?: string;
  /** 排序方向 */
  isAsc?: string;
}

export interface PageConfigPageResult {
  records: PageConfig[];
  total: number;
  pageNum: number;
  pageSize: number;
}

export interface PageComponentTemplate {
  /** 组件ID */
  id?: string;
  /** 组件编码 */
  componentCode: string;
  /** 组件名称 */
  componentName: string;
  /** 组件类型 */
  componentType?: string;
  /** 默认配置JSON */
  defaultConfig?: string;
  /** 属性schema定义 */
  propsSchema?: string;
  /** 分类: layout布局 content内容 chart图表 func功能 other其他 */
  category?: string;
  /** 组件图标 */
  icon?: string;
  /** 排序号 */
  sortNo?: number;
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
}

export interface ComponentTree {
  /** 分类键 */
  key: string;
  /** 分类名称 */
  label: string;
  /** 组件列表 */
  children: PageComponentTemplate[];
}

// 组件配置数据结构
export interface ComponentPosition {
  row: number;
  col: number;
  rowSpan?: number;
  colSpan?: number;
}

export interface ComponentItem {
  id: string;
  type: string;
  position: ComponentPosition;
  config: Record<string, unknown>;
}

export interface PageLayoutConfig {
  layout: 'grid' | 'flex' | 'stack';
  columns?: number;
  gap?: number;
  components: ComponentItem[];
}
