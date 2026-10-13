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

/** 字段生命周期 */
export type FieldLifecycle = 'ACTIVE' | 'RETIRED' | 'DISABLED';

/** 退役字段信息 */
export interface RetiredField {
  formKey: string;
  formVersion: number;
  /** 字段名（form-create 的 field 值） */
  fieldName: string;
  /** 字段标题（用户看到的名字） */
  title: string;
  /** 物理列名 */
  dbColumn: string;
  dbType: string;
  lifecycle: FieldLifecycle;
  /** 该字段非空行数，供用户判断是否值得关联 */
  recordCount: number;
  createTime: string;
}
