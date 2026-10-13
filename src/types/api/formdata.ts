/**
 * 20261013-chenweihua: 表单物理表数据相关类型
 *
 * 与后端 `TableSyncStatusVO` 严格对应（冻结契约）：
 *   后端路径：flowengine-form-api/.../web/form/FormTableStatusController.java
 *   联调接口：
 *     - GET /formdata/table/status/{formKey}/{version}
 *     - GET /formdata/table/status/batch?formKeys=fd_1,fd_2&version=1
 *     - GET /formdata/table/status/by-form-id/{formId}/{version}
 */

/**
 * 物理表同步状态
 *
 * 状态机：
 *   PENDING ──▶ SYNCING ──▶ SUCCESS（终态）
 *                   │
 *                   └──────▶ FAILED（终态，可重试）
 *   无字段的纯草稿 → NOT_REQUIRED（终态，前端不提示）
 */
export type TableSyncStatus = 'PENDING' | 'SYNCING' | 'SUCCESS' | 'FAILED' | 'NOT_REQUIRED';

/** 物理表同步状态详情 */
export interface TableSyncStatusInfo {
  /** 表单 key，如 "fd_6" */
  formKey: string;
  /** 表单版本，从 1 开始 */
  formVersion: number;
  /** 物理表名，如 "fe_frm_fd_6_v1"；PENDING 时为 null */
  tableName: string | null;
  status: TableSyncStatus;
  /**
   * 失败原因；SUCCESS 时为 null
   *
   * 🔴 后端保证此字段包含数据安全说明，形如：
   * 「物理表同步失败：{根因}。表单内容已保存成功，不受影响。已存数据会自动降级存入兜底列，不会丢失。」
   * 前端**原样展示**，不要自行拼接或裁剪。
   */
  errorMessage: string | null;
  /** schema 字段总数 */
  totalFields: number | null;
  /** 本次同步新增的列数（后端实测差值，非估算） */
  addedFields: number | null;
  /** 退役保留的列数（字段从表单删除但物理列仍在，历史数据不丢） */
  retiredFields: number | null;
  /** 物理表业务列总数（已排除审计列） */
  totalColumns: number | null;
  /** 表内数据行数 */
  recordCount: number | null;
  /** 最后更新时间，格式 "yyyy-MM-dd HH:mm:ss" */
  updateTime: string | null;
  /**
   * 是否进行中（后端 isInProgress() 的序列化结果）
   *
   * 前端也可自行按 status 判断，此字段是为避免「每个页面写一遍判断」导致行为不一致。
   */
  inProgress?: boolean;
}

/**
 * 20261013-chenweihua: 字段生命周期
 *
 * 后端 `FieldLifecycleQueryService`（F1.5），路径前缀 `/formdata/fields`：
 *   - GET /formdata/fields/{formKey}/{formVersion}  某版本全部字段元数据
 *   - GET /formdata/fields/retired/{formKey}        跨版本全部退役字段（B5 关联弹窗用）
 *
 * ⚠️ 后端 VO 是 `RetiredFieldVO`，两个接口都返回同一个 VO；
 *    `lifecycle` 只有 listFields 才有实际区分度，listRetiredFields 恒为 RETIRED。
 */
export type FieldLifecycle = 'ACTIVE' | 'RETIRED' | 'DISABLED';

/**
 * 退役/字段元数据
 *
 * 🔴 与后端 `RetiredFieldVO` 逐字段对应。`recordCount` 在 API 层已归一为
 *    `number | null`（null = 没统计到，**不是** 0）。
 */
export interface RetiredField {
  formKey: string;
  /**
   * 表单版本
   *
   * 🔴 归一后类型是 `number | null`（后端全局 Jackson 把数字序列化成字符串，
   *    实测 `formVersion:"1"`），由 `src/service/api/formdata.ts` 转换。
   */
  formVersion: number | null;
  /** 字段名（form-create 的 field 值，如 Fabc123） */
  fieldName: string;
  /** 字段标题（用户看到的名字，如「备注」） */
  title: string;
  /** 物理列名，如 f_Fabc123 */
  dbColumn: string;
  /** 物理列类型，如 VARCHAR(255) */
  dbType: string;
  lifecycle: FieldLifecycle;
  /** 该字段非空行数，供用户判断是否值得关联；null = 后端未统计到 */
  recordCount: number | null;
  /** 记录创建时间（ISO 8601 字符串） */
  createTime: string;
}

// =====================================================================
// 批次 B5：字段关联映射（F5.4）
// =====================================================================

/**
 * 字段关联映射保存结果
 *
 * 对应 `POST /workflow/formdata/fields/rename` 的 `R.data`。
 * 🔴 `oldVersion` / `id` 后端是 Integer，经全局 Jackson 会变成字符串，
 *    由 API 层归一。
 */
export interface FieldRenameSaved {
  id: number | null;
  formKey: string;
  newField: string;
  oldField: string;
  oldVersion: number | null;
  /** 关联到的历史字段的物理列名（如 f_Fabc123）；取不到时为 null */
  oldDbColumn: string | null;
}

/** 删除字段关联映射的结果（`removed` 表示是否真的删掉了） */
export interface FieldRenameDeleted {
  removed: boolean;
}

// =====================================================================
// 批次 B7：跨版本查询与字段血缘（F7.1 / F7.4）
// =====================================================================

/** 数据权限档位（F7.3）；不传走后端默认（本部门），未知值降级为 DEPT */
export type FormDataScope = 'ALL' | 'DEPT' | 'DEPT_AND_CHILD' | 'SELF';

/** 跨版本/单版本数据查询的请求体（`CrossVersionQueryRequest`） */
export interface FormDataQueryParams {
  formKey: string;
  /**
   * 要查的版本列表
   *
   * 🔴 不传时后端只查当前激活版本（方案 RK2：版本多时 UNION 性能劣化）。
   * 「全部版本」需要前端显式列出所有版本号。
   */
  versions?: number[];
  /** 从 1 开始；后端对 <1 归一为 1 */
  pageNum?: number;
  /** 后端上限 500（MAX_PAGE_SIZE），超出会被截断 */
  pageSize?: number;
  /** 过滤条件 {列名 → 值}；列名限 f_xxx 与 starter / data_status 等系统列 */
  filters?: Record<string, unknown>;
  /** 排序字段（列名） */
  orderBy?: string;
  scope?: FormDataScope;
}

/**
 * 物理表的一行数据
 *
 * 🔴 列随表单 schema 变化，前端**无法**静态描述一行有哪些列，
 *    所以这里只能是 `Record<string, unknown>`。
 *    列必须由调用方从返回行的 key 动态推导（见 DataGrid.vue）。
 */
export type FormDataRow = Record<string, unknown>;

/**
 * 数据查询结果
 *
 * 🔴 `rows` 是 `Record<string, unknown>` 而不是 `any[]`：
 *    物理表一行有多少列取决于表单 schema，前端不可能静态知道，
 *    必须先取第一行的 key 才能建列（见 DataGrid.vue）。
 *    后端已按 lifecycle 裁掉 RETIRED 字段（F7.2）。
 */
export interface FormDataQueryResult {
  rows: FormDataRow[];
  total: number | null;
  /** 每个版本的行数统计；仅 cross-version 接口返回 */
  versionStats: FormDataVersionStat[];
  /**
   * 是否为部分结果（某版本超时/失败被跳过）
   *
   * 🔴 为 true 时 `total` 偏小、列可能缺失，UI 必须显式提示，
   *    否则用户会把「少查了」误当成「数据就这么少」。
   */
  partial: boolean;
}

/** 单个版本的行数统计 */
export interface FormDataVersionStat {
  version: number | null;
  count: number | null;
}

/** 跨版本字段血缘的一行（F7.4 `GET /formdata/fields/lineage`） */
export interface FormFieldLineage {
  version: number | null;
  tableName: string | null;
  lifecycle: FieldLifecycle | null;
  /** 该版本里这个字段是否存在 */
  exists: boolean;
  /** 物理列名；不存在时为 null */
  dbColumn: string | null;
  /** 该版本该列的非空行数；不存在时为 0 */
  rowCount: number | null;
}

/** 实时行数（`GET /workflow/formdata/table/{formKey}/{version}/real-count`） */
export interface FormDataRealCount {
  formKey: string;
  formVersion: number | null;
  /**
   * 实时 count(*) 结果
   *
   * 🔴 这是行数的**唯一可信来源**：`fe_frm_physical_table.record_count`
   *    长期未被维护（实测元数据为 0、实际 31 行），不要拿它当判据。
   */
  realCount: number | null;
}
