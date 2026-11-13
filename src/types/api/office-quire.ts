/**
 * 20261111-chenweihua：oa-office quire 表单模式的接口 DTO。
 *
 * <p>字段名与《20261111-oa-office-quire表单模式与流程深度集成方案》§5 的冻结契约逐字一致，
 * 前后端、数据库列、文档样例四处同名，禁止改成 fieldId / fieldName / title 之类的别名。</p>
 */

/** 文档元信息（§5.1），iframe 打开时判断是否显示解锁按钮 */
export interface OaQuireMeta {
  fileId: string;
  fileName: string;
  versionNum: number;
  /** 是否处于受保护状态（内容控件锁定） */
  protected: boolean;
  /** 保护类型，'forms' = 内容控件表单 */
  protectKind: string;
  hasPassword: boolean;
  unlocked: boolean;
}

/**
 * 文档里的一个内容控件（§5.2）。
 *
 * <p>type 取值是方案 §5.0 冻结的 13 项枚举（oaText / oaTextarea / oaSelect / oaSwitch / oaDate / oaImage ...），
 * 大小写敏感，前端不要做小写归一化。</p>
 */
export interface OaQuireComponent {
  /** 业务主键，即物理表列 component_id */
  componentId: string;
  /** 文档侧稳定标识（w:tag 里的 sid），不参与业务主键 */
  sid: string;
  /** 中文标签，设计器字段表格直接展示 */
  label: string;
  /** 组件类型枚举，如 oaText */
  type: string;
  required: boolean;
  /** 组件自身配置（maxLength / onText 等），结构随 type 变化 */
  config: Record<string, any>;
  /** 文档里的初始值（与 w:tag 里的 val 同源） */
  value: string;
}

/** GET /{fileId}/components 的响应体 */
export interface OaQuireComponentsResult {
  fileId: string;
  versionNum: number;
  components: OaQuireComponent[];
}

/** POST /{fileId}/schema/publish 的响应体（§5.3） */
export interface OaQuirePublishResult {
  tableName: string;
  viewName: string;
  columnCount: number;
  /** 本次新增的列名，形如 f_fld_a1b2c3 */
  addedColumns: string[];
  /** true = schema_hash 未变，未执行 DDL */
  skipped: boolean;
}

/** 单个字段在某步骤上的权限（§5.4 / §5.5 共用） */
export interface OaQuireFieldPermission {
  componentId: string;
  label: string;
  writable: boolean;
  visible: boolean;
  copyable: boolean;
}

/** GET /{fileId}/field-permissions 的响应体 */
export interface OaQuireFieldPermissionsResult {
  fileId: string;
  stepId: string;
  /** 该步骤的填写模式，如 fill */
  mode: string;
  /** 无配置记录时为 []，前端按「全部 true」处理 */
  fields: OaQuireFieldPermission[];
}

/** POST /{fileId}/field-permissions 的请求体 */
export interface OaQuireSaveFieldPermissionsBody {
  definitionId: string;
  procVersion: number;
  modelKey: string;
  stepId: string;
  fields: OaQuireFieldPermission[];
}

/** POST /{fileId}/values 的单个值 */
export interface OaQuireValueItem {
  componentId: string;
  value: string;
}

/** POST /{fileId}/values 的请求体 */
export interface OaQuireSaveValuesBody {
  versionNum: number;
  instId: string;
  stepId: string;
  /** 可选：须与 GET /field-permissions 同源，缺失时服务端按「无配置 = 全部可写」处理 */
  definitionId?: string;
  procVersion?: number | string;
  values: OaQuireValueItem[];
}

/** POST /{fileId}/values 的响应体 */
export interface OaQuireSaveValuesResult {
  saved: boolean;
  rowCount: number;
  /** 被字段权限拒绝写入的 componentId，属于正常业务返回而非异常 */
  rejected: string[];
}

/** GET /{fileId}/values 的单行 */
export interface OaQuireValueRow {
  componentId: string;
  componentLabel: string;
  componentValue: string;
}

/** GET /{fileId}/values 的响应体 */
export interface OaQuireValuesResult {
  rows: OaQuireValueRow[];
}

/** POST /{fileId}/unlock 的响应体（§5.9） */
export interface OaQuireUnlockResult {
  /** 编辑令牌，后续请求放 X-Edit-Token 头 */
  editToken: string;
  /** 有效期（秒） */
  expiresIn: number;
}

/** GET /{fileId}/field-permissions 的查询参数 */
export interface OaQuireFieldPermissionQuery {
  definitionId: string;
  procVersion: number | string;
  stepId: string;
}

/** GET /{fileId}/values 的查询参数 */
export interface OaQuireValuesQuery {
  instId: string;
  stepId: string;
}
