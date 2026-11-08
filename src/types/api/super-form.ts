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
  /** 搜索字段：取自主表表单的字段名列表（逗号分隔），决定实例列表页除标题外的筛选项 */
  searchField?: string | null;
  /** 列表字段：取自主表表单的字段名列表（逗号分隔），决定实例列表页除标题外的业务列 */
  listField?: string | null;
  /** 选择表格：绑定的 avue_config 配置 ID */
  tableId?: string | null;
  /** 绑定业务：业务类型编码（task=任务 schedule=日程 goal=目标 info=信息文章） */
  bindBusiness?: string | null;
  /**
   * 实例详情页顶部的标题栏是否显示（1显示 0不显示，默认开）
   *
   * 20261108-chenweihua：浏览器批注要求做成配置开关。
   */
  showTitle?: string | null;
  /** 是否开启评论（1开启 0关闭，默认开） */
  commentEnabled?: string | null;
  /** 评论标签（逗号分隔）：发表评论时的下拉选项 */
  commentTags?: string | null;
  /** 默认协作人（用户 ID 逗号分隔）：新建实例时带入 */
  defaultCollaborator?: string | null;
  /**
   * 默认负责人（用户 ID）
   *
   * 20261108-chenweihua：为空时新建实例的负责人就是创建人（默认新建人）。
   */
  defaultOwner?: string | null;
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

/* ===================== 超级表单实例 ===================== */

/**
 * 超级表单实例
 *
 * 20261108-chenweihua：一条记录 = 按某个配置实际造出来的一份超级表单。
 * 主表表单数据存在 formDesign 的物理表里，本实体只持有其 bizKey。
 */
export interface SuperFormInstance {
  /** 主键 ID（雪花 ID，字符串形式） */
  id?: string;
  /** 所属配置 ID */
  configId?: string;
  /** 主表表单数据在物理表中的业务键 */
  bizKey?: string;
  /** 实例标题（标题字段值，无值时回落为配置名称） */
  title?: string;
  /** 负责人（用户 ID）：默认创建人，可改；有编辑主表表单的权限 */
  ownerId?: string | null;
  /** 协作人（用户 ID 逗号分隔）：可评论，业务页签里只增删改查自己创建的数据 */
  collaboratorIds?: string | null;
  /** 状态（0正常 1停用） */
  status?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 实例分页查询参数 */
export interface SuperFormInstanceQuery {
  pageNum: number;
  pageSize: number;
  /** 按配置过滤 */
  configId?: string;
  /** 标题模糊匹配 */
  title?: string;
  /** 动态搜索条件：key 为物理列名（search_<列名>=值），只有配置里配过的字段才生效 */
  search?: Record<string, string>;
  /**
   * 列表范围（20261108-chenweihua）
   *
   * shared = 只看分享给当前用户的实例；不传 = 全部
   */
  view?: string;
}

/**
 * 实例列表页的动态列 / 搜索项定义
 *
 * 20261108-chenweihua：列与搜索项由超级表单配置的【列表字段】【搜索字段】决定，
 * 两个字段都取自主表表单，所以 prop 是主表表单物理表的列名（f_<字段ID>）。
 */
export interface SuperFormInstanceFieldDef {
  /** 物理列名（f_<字段ID>） */
  prop: string;
  /** 控件标题（配置里保存的那个名字） */
  label: string;
  /** 控件类型，先统一按文本展示 */
  type: string;
}

/** 实例列表页的列与搜索项定义 */
export interface SuperFormInstanceListMeta {
  configId?: string;
  configName?: string;
  /** 列表字段：除标题外的业务列 */
  columns?: SuperFormInstanceFieldDef[];
  /** 搜索字段：除标题外的筛选项 */
  searchFields?: SuperFormInstanceFieldDef[];
}

/** 实例列表行（业务列由配置决定，故用索引签名） */
export interface SuperFormInstanceRow {
  id?: string;
  title?: string;
  configName?: string;
  createBy?: string;
  createTime?: string;
  updateTime?: string;
  [key: string]: unknown;
}

/** 实例业务记录关联 */
export interface SuperFormInstanceRecord {
  id?: string;
  instanceId?: string;
  /** 业务类型（task/schedule/goal/info） */
  bizType?: string;
  /** 业务记录 ID */
  bizId?: string;
  createBy?: string;
  createTime?: string;
}

/** 实例详情中的 tab 定义 */
export interface SuperFormInstanceTab {
  /** table=超级表格；task/schedule/goal/info=业务 tab */
  type: string;
  /** 表格 tab 对应的 avue 配置 ID；业务 tab 为空 */
  configId?: string | null;
}

/**
 * 实例详情
 *
 * 20261108-chenweihua：追加协作相关信息（权限、标题栏开关、评论开关与标签、
 * 负责人与协作人、分享记录），前端据此渲染标题栏按钮与评论区。
 */
export interface SuperFormInstanceDetail {
  instance?: SuperFormInstance;
  config?: SuperFormConfig;
  /** 主表表单的 formContent（form-create 的 rule/options） */
  mainFormContent?: string | null;
  /** 主表表单当前数据 */
  mainFormData?: Record<string, unknown>;
  tabs?: SuperFormInstanceTab[];
  records?: SuperFormInstanceRecord[];
  /** 当前用户的权限（后端判定，前端只负责按它显示按钮） */
  permissions?: SuperFormInstancePermissions;
  /** 标题栏是否显示（配置开关） */
  showTitle?: boolean;
  /** 是否开启评论（配置开关） */
  commentEnabled?: boolean;
  /** 评论标签（发表评论时的下拉选项） */
  commentTags?: string[];
  /** 负责人（用户 ID） */
  ownerId?: string | null;
  /** 协作人（用户 ID 列表） */
  collaboratorIds?: string[];
  /** 分享记录 */
  shares?: SuperFormInstanceShare[];
}

/**
 * 当前用户在某个实例上的权限
 *
 * 20261108-chenweihua：口径由后端判定（创建人/负责人/协作人/被分享人），
 * 前端不自己推断，否则「隐藏按钮」与「后端放行」容易打架。
 */
export interface SuperFormInstancePermissions {
  /** 是否创建人 */
  isCreator?: boolean;
  /** 是否负责人 */
  isOwner?: boolean;
  /** 是否协作人 */
  isCollaborator?: boolean;
  /** 是否被分享人 */
  isSharedTo?: boolean;
  /** 可编辑主表表单（创建人或负责人） */
  canEdit?: boolean;
  /** 可评论（创建人/负责人/协作人） */
  canComment?: boolean;
  /** 可分享与改协作人（创建人或负责人） */
  canShare?: boolean;
  /** 业务页签只看自己创建的数据（纯协作人时为 true） */
  onlyOwnData?: boolean;
}

/** 实例分享记录 */
export interface SuperFormInstanceShare {
  /** 被分享人用户 ID */
  userId?: string;
  /** 被分享人姓名 */
  userName?: string;
  /** 分享人用户 ID */
  sharedBy?: string;
  /** 分享人姓名 */
  sharedByName?: string;
  /** 分享时间 */
  createTime?: string;
}

/** 新建/修改实例的请求体 */
export interface SuperFormInstanceSavePayload {
  id?: string;
  configId?: string;
  /** 主表表单字段值（key 为 form-create 的 field 名） */
  mainFormData?: Record<string, unknown>;
  /** 各业务 tab 的新建记录 */
  tabRecords?: { bizType: string; bizId: string }[];
}

/** 超级表格列定义 */
export interface SuperFormTableColumn {
  /** 字段名（同时是物理列名） */
  prop: string;
  /** 显示名 */
  label: string;
  /** 控件类型（input/textarea/select/date/datetime/number...） */
  type: string;
}

/** 超级表格行分页结果 */
export interface SuperFormTablePageResult {
  records: Record<string, unknown>[];
  total: number;
}

/** 业务 tab 列表分页结果（四类 tab 统一出参） */
export interface SuperFormRecordPageResult {
  rows: Record<string, unknown>[];
  total: number;
}
