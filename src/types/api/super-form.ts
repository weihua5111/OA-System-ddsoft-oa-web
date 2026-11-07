/** 超级表单配置 DTO —— 对应后端 flowengine-super-form 模块 SuperFormConfig 实体 */

/** 超级表单配置实体 */
export interface SuperFormConfig {
  /** 主键 ID（雪花 ID，字符串形式避免 JS Number 精度丢失） */
  id?: string;
  /** 配置名称 */
  configName?: string;
  /** 主表表单：绑定的 formDesign 表单 ID */
  mainFormId?: number | null;
  /** 标题字段：取自主表表单的字段名 */
  titleField?: string | null;
  /** 折叠字段：取自主表表单的字段名 */
  collapseField?: string | null;
  /** 选择表格：绑定的 avue_config 配置 ID */
  tableId?: string | null;
  /** 绑定业务：业务类型编码（task=任务 schedule=日程 goal=目标 info=信息文章） */
  bindBusiness?: string | null;
  /** 状态（0正常 1停用） */
  status?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 分页查询参数 */
export interface SuperFormQuery {
  pageNum: number;
  pageSize: number;
  configName?: string;
  status?: string;
}

/** 分页响应（与后端 TableDataInfo 对齐） */
export interface SuperFormPageResult {
  total: number;
  rows: SuperFormConfig[];
  code?: number;
  msg?: string;
}

/** 主表表单下拉选项（formDesign 表单列表项） */
export interface FormDesignOption {
  formId?: number | string;
  formName?: string;
  formCode?: string;
}

/** 主表表单字段下拉选项（getFormFields 返回项的精简结构） */
export interface FormFieldOption {
  fieldId?: string;
  fieldName?: string;
  fieldType?: string;
}

/** 选择表格下拉选项（avue config 列表项） */
export interface AvueConfigOption {
  id?: string;
  configName?: string;
}
