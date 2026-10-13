/**
 * 数据库管理模块 API服务
 * @author chenweihua
 * @description 对接后端 RuoYi-Vue-Plus-5.X flowengine-database 模块接口
 */
import { request } from '@/service/request';
import type {
  ConnectionListParams,
  DatabaseConnection,
  DatabaseType,
  PageResponse,
  SaveConnectionParams,
  SqlExecuteParams,
  SqlExecuteResult,
  SqlHistory,
  SqlHistoryQuery,
  TableColumn,
  TableForeignKey,
  TableIndex,
  TableInfo,
  TableStructure,
  TestConnectionParams,
  TestConnectionResult
} from '@/views/_business/database/database/types';
import { toArray, toBooleanOr, toNumberOrNull, toPositiveInt } from './database-normalize';

// ============================================================
// 🔴 权限串统一清单（F6.3，后端为准）
//
// 20261013-chenweihua: 存量前端用的是 `system:database:{add,edit,remove}`，
// 而后端 DatabaseConnController / SqlEditorController / ExportController 上写的是
// `database:conn:*` / `database:sql:*` / `database:export:*` —— 两边对不上，
// 导致「前端显示按钮、后端 403」或反之的按钮鉴权失效。
//
// 下面是**与后端注解逐条比对后的权威清单**，组件里请一律从此处引用常量，
// 不要在模板里裸写字符串（裸写就等于放弃了这次统一）。
//
//   | 功能                | 权限串                        | 后端位置 |
//   |---------------------|-------------------------------|----------|
//   | 连接列表/查询        | database:conn:list / :query   | DatabaseConnController |
//   | 连接增删改          | database:conn:add / :edit / :remove | DatabaseConnController |
//   | SQL 查询            | database:sql:query            | SqlEditorController |
//   | SQL 执行            | database:sql:execute          | SqlEditorController |
//   | 对象结构操作        | database:object:add/edit/remove/truncate | B1 待上线 |
//   | 数据行操作          | database:data:add/edit/remove | B2 待上线 |
//   | 导出                | database:export:excel / :csv  | ExportController |
// ============================================================

export const DB_PERM = {
  /** 连接列表 / 查询 */
  CONN_LIST: 'database:conn:list',
  CONN_QUERY: 'database:conn:query',
  /** 连接增删改 */
  CONN_ADD: 'database:conn:add',
  CONN_EDIT: 'database:conn:edit',
  CONN_REMOVE: 'database:conn:remove',
  /** SQL 查询 / 执行 */
  SQL_QUERY: 'database:sql:query',
  SQL_EXECUTE: 'database:sql:execute',
  /** 对象（表结构）操作 */
  OBJECT_ADD: 'database:object:add',
  OBJECT_EDIT: 'database:object:edit',
  OBJECT_REMOVE: 'database:object:remove',
  OBJECT_TRUNCATE: 'database:object:truncate',
  /** 数据行操作 */
  DATA_ADD: 'database:data:add',
  DATA_EDIT: 'database:data:edit',
  DATA_REMOVE: 'database:data:remove',
  /** 导出 */
  EXPORT_EXCEL: 'database:export:excel',
  EXPORT_CSV: 'database:export:csv'
} as const;

// ============================================================
// 数据库连接管理 API
// 后端: DatabaseConnController.java -> /database/conn
// ============================================================

/**
 * 获取数据库连接列表
 * @description 分页获取数据库连接配置列表
 * @see Backend: GET /database/conn/list
 */
export function fetchConnectionList(params: ConnectionListParams) {
  return request<PageResponse<DatabaseConnection>>({
    url: '/database/conn/list',
    method: 'get',
    params
  });
}

/**
 * 获取启用的数据库连接列表
 * @description 获取所有已启用的数据库连接
 * @see Backend: GET /database/conn/enabled
 */
export function fetchEnabledConnections() {
  return request<DatabaseConnection[]>({
    url: '/database/conn/enabled',
    method: 'get'
  });
}

/**
 * 获取数据库连接详情
 * @description 根据ID获取数据库连接详情
 * @see Backend: GET /database/conn/{id}
 */
export function fetchConnectionDetail(id: string | number) {
  return request<DatabaseConnection>({
    url: `/database/conn/${id}`,
    method: 'get'
  });
}

/**
 * 获取数据库信息
 * @description 获取指定连接的数据库信息
 * @see Backend: GET /database/conn/{id}/info
 */
export function fetchDatabaseInfo(id: string | number) {
  return request<{
    name: string;
    version: string;
    charset: string;
    collation: string;
  }>({
    url: `/database/conn/${id}/info`,
    method: 'get'
  });
}

/**
 * 保存数据库连接
 * @description 新增或编辑数据库连接
 * @see Backend: POST /database/conn
 */
export function fetchSaveConnection(data: SaveConnectionParams) {
  return request<{ id: number }>({
    url: '/database/conn',
    method: 'post',
    data
  });
}

/**
 * 更新数据库连接
 * @description 更新数据库连接配置
 * @see Backend: PUT /database/conn/{id}
 */
export function fetchUpdateConnection(id: string | number, data: Partial<DatabaseConnection>) {
  return request<void>({
    url: `/database/conn/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除数据库连接
 * @description 根据ID删除数据库连接
 * @see Backend: DELETE /database/conn/{id}
 */
export function fetchDeleteConnection(id: string | number) {
  return request<void>({
    url: `/database/conn/${id}`,
    method: 'delete'
  });
}

/**
 * 测试数据库连接
 * @description 测试数据库连接是否可用
 * @see Backend: PUT /database/conn/{id}/test
 */
export function fetchTestConnectionById(id: string | number) {
  return request<{ success: boolean; message: string }>({
    url: `/database/conn/${id}/test`,
    method: 'put'
  });
}

/**
 * 批量删除数据库连接
 * @description 根据ID数组批量删除连接配置
 * @see Backend: DELETE /database/conn/batch （接收 List<Long> 请求体）
 *
 * @remarks
 * 20261013-chenweihua: 原先页面里调用了 `fetchBatchDeleteConnection`，
 * 但本文件从未导出过它 —— 那是个<b>未定义引用</b>，点批量删除必然抛
 * ReferenceError。「批量删除」按钮存在但一按就崩，正是清单里说的那种假按钮。
 */
export function fetchBatchDeleteConnection(ids: Array<string | number>) {
  return request<void>({
    url: '/database/conn/batch',
    method: 'delete',
    data: ids
  });
}

/**
 * 测试数据库连接（新建时）
 * @description 测试新建连接的数据库是否可用
 * @see Backend: POST /database/conn/test
 */
export function fetchTestNewConnection(data: TestConnectionParams) {
  return request<TestConnectionResult>({
    url: '/database/conn/test',
    method: 'post',
    data,
    timeout: 30000,
    skipGlobalError: true
  });
}

/**
 * 设为默认连接
 * @description 将指定连接设为默认连接
 * @see Backend: PUT /database/conn/{id}/default
 */
export function fetchSetDefaultConnection(id: string | number) {
  return request<void>({
    url: `/database/conn/${id}/default`,
    method: 'put'
  });
}

/**
 * 更新连接状态
 * @description 启用或禁用连接
 * @see Backend: PUT /database/conn/{id}/status
 */
export function fetchUpdateConnectionStatus(id: string | number, status: number) {
  return request<void>({
    url: `/database/conn/${id}/status`,
    method: 'put',
    params: { status }
  });
}

// ============================================================
// SQL执行 API
// 后端: SqlEditorController.java -> /database/sql
// ============================================================

/**
 * 执行SQL语句
 * @description 在指定数据库连接中执行SQL语句
 * @see Backend: POST /database/sql/execute
 */
export function fetchExecuteSql(data: SqlExecuteParams) {
  return request<SqlExecuteResult>({
    url: '/database/sql/execute',
    method: 'post',
    data,
    timeout: 60000
  });
}

/**
 * 执行查询（只查询模式）
 * @description 在指定数据库连接中执行SELECT查询
 * @see Backend: POST /database/sql/query
 */
export function fetchExecuteQuery(connectionId: string | number, sql: string, maxRows = 1000) {
  return request<SqlExecuteResult>({
    url: '/database/sql/query',
    method: 'post',
    params: { connectionId, sql, maxRows },
    timeout: 30000
  });
}

// ============================================================
// 20261013-chenweihua: 分页查询（B0 后端能力，前端分页表格专用）
// ============================================================

/**
 * 后端 {@code SqlResultVo} 的<b>原始</b>形状。
 *
 * 🔴 所有数字字段声明为 `string | number` 是刻意的：后端全局 Jackson
 * 把数字序列化成字符串（见 {@link ./database-normalize.ts} 顶部说明），
 * 这里如实描述运行时真实形态，再由归一层转成前端友好的类型。
 */
interface RawSqlResultVo {
  success?: string | boolean;
  message?: string;
  errorMessage?: string;
  sqlType?: string;
  executeType?: string;
  executeTime?: string | number | null;
  elapsedMs?: string | number | null;
  affectedRows?: string | number | null;
  resultRows?: string | number | null;
  total?: string | number | null;
  /** 触及 50000 行硬上限时为 true */
  truncated?: string | boolean;
  /** 被截断行数；-1 表示确切行数未知 */
  truncatedRows?: string | number | null;
  columns?: unknown;
  rows?: unknown;
}

/** 归一后的分页查询结果 —— 数字字段保证是 `number | null` */
export interface PagedQueryResult {
  /** 是否成功 */
  success: boolean;
  /** 消息 */
  message?: string;
  /** 错误信息 */
  errorMessage?: string;
  /** 列信息 */
  columns: Record<string, any>[];
  /** 当前页数据 */
  rows: Record<string, any>[];
  /** 总行数；`-1` 表示未知（触及硬上限）；`null` 表示后端没给 */
  total: number | null;
  /** 🔴 结果是否被 50000 行硬上限截断 —— UI 必须据此提示用户 */
  truncated: boolean;
  /** 被截断行数；`-1` 表示未知 */
  truncatedRows: number | null;
  /** 耗时毫秒 */
  elapsedMs: number | null;
  /** 影响行数（非查询语句） */
  affectedRows: number | null;
  /** SQL 类型 */
  sqlType?: string;
}

/**
 * 分页执行只读查询【FE4.2 专用】
 *
 * <p>🔴 与 {@link fetchExecuteQuery}（{@code /database/sql/query}）的区别：
 * 后者会被兼容层夹成单页、拿不到真实的 {@code total}，
 * 而本端点让前端能真正翻页 —— 大结果集不会一次性返回。</p>
 *
 * <p>🔴 {@code total} 的语义（后端 SqlResultVo 注释已冻结）：</p>
 * <ul>
 *   <li>{@code truncated=false} → {@code total} 是<b>精确总数</b>，可用于算总页数</li>
 *   <li>{@code truncated=true} → {@code total} 为 {@code -1}（未知），
 *       因为后端根本没读完，硬给一个数字等于撒谎</li>
 * </ul>
 *
 * @param params.connectionId 连接 ID
 * @param params.sql 只读 SQL（后端 {@code SqlValidator.validateReadOnly} 会卡非 SELECT）
 * @param params.pageNum 页码，从 1 开始
 * @param params.pageSize 每页条数，后端会夹在 [1, 1000]
 * @param params.timeoutSeconds 超时秒数
 * @see Backend: POST /database/sql/query/paged （B0 已上线，curl 实测可用）
 */
export async function fetchExecuteQueryPaged(params: {
  connectionId: string | number;
  sql: string;
  pageNum?: number;
  pageSize?: number;
  timeoutSeconds?: number;
}): Promise<PagedQueryResult> {
  // 🔴 本地也要夹一遍 pageSize：后端夹在 [1,1000] 是「保护自己」，
  // 前端若传 0 / NaN / 负数，用户会看到空白表格且没有任何报错。
  const pageNum = toPositiveInt(params.pageNum, 1);
  const pageSize = toPositiveInt(params.pageSize, 50);
  const timeoutSeconds = toPositiveInt(params.timeoutSeconds, 30);

  const { data: raw } = await request<RawSqlResultVo>({
    url: '/database/sql/query/paged',
    method: 'post',
    data: {
      connectionId: params.connectionId,
      sql: params.sql,
      pageNum,
      pageSize,
      timeoutSeconds
    },
    timeout: (timeoutSeconds + 10) * 1000
  });

  const truncated = toBooleanOr(raw?.truncated, false);

  return {
    success: toBooleanOr(raw?.success, true),
    message: raw?.message,
    errorMessage: raw?.errorMessage,
    columns: toArray<Record<string, any>>(raw?.columns),
    rows: toArray<Record<string, any>>(raw?.rows),
    // 🔴 truncated 时后端给 -1，这里必须原样保留 -1 而不是「修正」成 0，
    //    否则分页器会算出「共 0 页」—— 比显示「未知」更误导。
    total: toNumberOrNull(raw?.total),
    truncated,
    truncatedRows: toNumberOrNull(raw?.truncatedRows),
    elapsedMs: toNumberOrNull(raw?.elapsedMs ?? raw?.executeTime),
    affectedRows: toNumberOrNull(raw?.affectedRows),
    sqlType: raw?.sqlType
  };
}

/**
 * 获取所有Schema
 * @description 获取指定连接的所有Schema
 * @see Backend: GET /database/sql/schemas?connectionId=xxx
 */
export function fetchSchemaList(connectionId: string | number) {
  return request<string[]>({
    url: '/database/sql/schemas',
    method: 'get',
    params: { connectionId }
  });
}

// ============================================================
// 表结构 API
// 后端: SqlEditorController.java -> /database/sql/tables
// ============================================================

/**
 * 获取表列表
 * @description 获取指定连接的所有表
 * @see Backend: GET /database/sql/tables?connectionId=xxx&schema=xxx
 */
export function fetchTableList(params: { connectionId: string | number; schema?: string }) {
  return request<TableInfo[]>({
    url: '/database/sql/tables',
    method: 'get',
    params
  });
}

/**
 * 获取表字段信息
 * @description 获取指定表的字段信息
 * @see Backend: GET /database/sql/tables/{tableName}/columns?connectionId=xxx&schema=xxx
 */
export function fetchTableColumns(connectionId: string | number, tableName: string, schema?: string) {
  return request<TableStructure['columns']>({
    // 表名作为路径片段，需编码以挡住 ../ 之类的路径穿越
    url: `/database/sql/tables/${encodeURIComponent(tableName)}/columns`,
    method: 'get',
    params: { connectionId, schema }
  });
}

/**
 * 获取表索引信息
 * @description 获取指定表的索引信息
 * @see Backend: GET /database/sql/tables/{tableName}/indexes?connectionId=xxx&schema=xxx
 */
export function fetchTableIndexes(connectionId: string | number, tableName: string, schema?: string) {
  return request<TableStructure['indexes']>({
    url: `/database/sql/tables/${encodeURIComponent(tableName)}/indexes`,
    method: 'get',
    params: { connectionId, schema }
  });
}

/**
 * 获取建表DDL
 * @description 获取指定表的建表DDL语句
 * @see Backend: GET /database/sql/tables/{tableName}/DDL?connectionId=xxx&schema=xxx
 */
export function fetchTableDDL(connectionId: string | number, tableName: string, schema?: string) {
  return request<string>({
    url: `/database/sql/tables/${encodeURIComponent(tableName)}/DDL`,
    method: 'get',
    params: { connectionId, schema }
  });
}

/**
 * 获取表结构结果
 * @description 获取指定表的完整结构信息（字段+索引）
 * @see Backend: 组合调用 columns 和 indexes
 *
 * 🔴 这里必须在 API 边界把 flat 包装剥掉再往下传：
 * fetchTableColumns / fetchTableIndexes 返回的都是 {data, error, response}，
 * 直接透传会让调用方拿到 `columns.map is not a function` 的TypeError。
 *
 *注：{@code foreignKeys} 恒为空数组 —— 后端没有外键查询端点（B1 待上线），
 * 显式声明出来是为了让调用方不必再写 `result.foreignKeys || []` 去绕一个
 * 「类型上不存在」的字段。
 */
export async function fetchTableStructure(params: {
  connectionId: string | number;
  tableName: string;
  schema?: string;
}): Promise<{
  tableName: string;
  columns: TableColumn[];
  indexes: TableIndex[];
  foreignKeys: TableForeignKey[];
}> {
  const [columnsRes, indexesRes] = await Promise.all([
    fetchTableColumns(params.connectionId, params.tableName, params.schema),
    fetchTableIndexes(params.connectionId, params.tableName, params.schema)
  ]);

  return {
    tableName: params.tableName,
    columns: toArray<TableColumn>(columnsRes?.data),
    indexes: toArray<TableIndex>(indexesRes?.data),
    foreignKeys: []
  };
}

/**
 * 获取表数据预览
 * @description 获取表的预览数据
 * @see Backend: 通过 /database/sql/query 执行 SELECT * FROM table LIMIT n
 */
/**
 * 校验拼进 SQL 的标识符（表名/列名）。
 * 这些值会被直接拼进 SQL 字符串交给后端执行，一旦含空格、分号或注释符就能改变语句结构，
 * 因此只放行字母、数字、下划线与美元符，且必须以字母或下划线开头。
 */
export function assertSafeSqlIdentifier(name: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_$]*$/.test(name)) {
    throw new Error(`非法的 SQL 标识符：${name}`);
  }
  return name;
}

/** 把分页大小收敛为正整数，避免拼出 LIMIT NaN 之类的非法语句 */
function normalizeLimit(pageSize?: number): number {
  const n = Number(pageSize);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 100;
}

export async function fetchTablePreview(params: {
  connectionId: string | number;
  tableName: string;
  pageNum?: number;
  pageSize?: number;
}) {
  const { connectionId, tableName, pageSize = 100 } = params;
  const limit = normalizeLimit(pageSize);
  const sql = `SELECT * FROM ${assertSafeSqlIdentifier(tableName)} LIMIT ${limit}`;
  const result = await fetchExecuteQuery(connectionId, sql, limit);
  return {
    columns: result.data?.columns || [],
    rows: result.data?.rows || [],
    total: result.data?.total || 0
  };
}

// ============================================================
// SQL执行历史 API
// 后端: SqlEditorController.java + SqlLogController.java
// ============================================================

/**
 * 获取SQL执行历史
 * @description 分页获取SQL执行历史
 * @see Backend: GET /database/sql/history?connectionId=xxx&limit=xxx
 */
export function fetchSqlHistory(params: SqlHistoryQuery) {
  return request<SqlHistory[]>({
    url: '/database/sql/history',
    method: 'get',
    params
  });
}

/**
 * 获取用户执行历史
 * @description 获取当前用户的执行历史
 * @see Backend: GET /database/sql/history/user?limit=xxx
 */
export function fetchUserSqlHistory(limit?: number) {
  return request<SqlHistory[]>({
    url: '/database/sql/history/user',
    method: 'get',
    params: { limit }
  });
}

/**
 * 获取SQL执行历史（新版本）
 * @description 从日志表获取历史记录
 * @see Backend: GET /database/log/history
 */
export function fetchSqlLogHistory(params: { connectionId?: string | number; limit?: number }) {
  return request<SqlHistory[]>({
    url: '/database/log/history',
    method: 'get',
    params
  });
}

/**
 * 获取失败的执行记录
 * @description 获取失败的SQL执行记录
 * @see Backend: GET /database/log/failed
 */
export function fetchFailedSqlHistory(limit?: number) {
  return request<SqlHistory[]>({
    url: '/database/log/failed',
    method: 'get',
    params: { limit }
  });
}

/**
 * 清空SQL历史记录
 * @description 清空指定连接或所有SQL历史
 * @see Backend: DELETE /database/log/clean
 */
export function fetchClearSqlHistory(connectionId?: string | number) {
  return request<void>({
    url: '/database/log/clean',
    method: 'delete',
    params: { connectionId }
  });
}

/**
 * 删除单条SQL历史记录
 * @description 删除指定SQL历史记录
 * @see Backend: 需要后端补充此接口
 */
export function fetchDeleteSqlHistory(id: string) {
  return request<void>({
    url: `/database/log/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 数据导出 API
// ============================================================

/**
 * 导出查询结果为Excel
 * @description 导出查询结果为Excel文件
 * @see Backend: 需要后端实现 /database/export/excel
 */
export function fetchExportExcel(data: { connectionId: string | number; sql: string; fileName?: string }) {
  return request<Blob>({
    url: '/database/export/excel',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

/**
 * 导出查询结果为CSV
 * @description 导出查询结果为CSV文件
 * @see Backend: 需要后端实现 /database/export/csv
 */
export function fetchExportCsv(data: { connectionId: string | number; sql: string; fileName?: string }) {
  return request<Blob>({
    url: '/database/export/csv',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

// ============================================================
// 兼容旧版API（从旧版API路径适配到新版API）
// ============================================================

/**
 * @deprecated 使用 fetchConnectionList 替代
 */
export const fetchAllConnections = fetchEnabledConnections;

/**
 * @deprecated 使用 fetchConnectionDetail 替代
 */
export const fetchConnectionById = fetchConnectionDetail;

/**
 * @deprecated 使用 fetchSaveConnection 替代
 */
export const saveConnection = fetchSaveConnection;

/**
 * @deprecated 使用 fetchTestConnectionById 替代
 */
export const testConnection = fetchTestConnectionById;

/**
 * @deprecated 使用 fetchTableList 替代
 */
export const fetchTableListOld = (params: { connectionId: string | number; keyword?: string; tableType?: string }) => {
  return fetchTableList(params);
};

/**
 * @deprecated 使用 fetchSqlHistory 替代
 */
export const fetchSqlHistoryOld = fetchSqlLogHistory;

// ============================================================
// 🔴 FE5.5：本节全部为死链 —— 本节调 /database/object/*（表/视图/函数/存储过程/触发器/建表改表），后端只有 conn/export/log/sql 四个 Controller
//     后端不存在对应的 Controller，调用即 404。请勿在新代码中调用。
//     保留函数是为了不打断存量页面的编译；后端补齐端点后去掉本注释即可。
// ============================================================
// ============================================================
// 表对象管理 API（Navicat 风格）
// 后端: TableObjectController.java
// ============================================================

/**
 * 获取所有 Schema / 库
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/schemas` 后端不存在，调用即 404。
 */
export function fetchSchemaListWithConn(params: { connectionId: string | number; database?: string }) {
  return request<string[]>({
    url: '/database/object/schemas',
    method: 'get',
    params
  });
}

/**
 * 获取表列表（支持类型筛选）
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/tables` 后端不存在，调用即 404。
 */
export function fetchTableListWithType(params: {
  connectionId: string | number;
  database?: string;
  schema?: string;
  type?: 'TABLE' | 'VIEW' | 'FUNCTION' | 'PROCEDURE' | 'TRIGGER';
}) {
  return request<TableInfo[]>({
    url: '/database/object/tables',
    method: 'get',
    params
  });
}

/**
 * 获取视图列表
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/views` 后端不存在，调用即 404。
 */
export function fetchViewList(params: { connectionId: string | number; database?: string; schema?: string }) {
  return request<TableInfo[]>({
    url: '/database/object/views',
    method: 'get',
    params
  });
}

/**
 * 获取函数/存储过程列表
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/routines` 后端不存在，调用即 404。
 */
export function fetchRoutineList(params: {
  connectionId: string | number;
  database?: string;
  schema?: string;
  type?: 'FUNCTION' | 'PROCEDURE';
}) {
  return request<TableInfo[]>({
    url: '/database/object/routines',
    method: 'get',
    params
  });
}

/**
 * 获取触发器列表
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/triggers` 后端不存在，调用即 404。
 */
export function fetchTriggerList(params: { connectionId: string | number; database?: string; schema?: string }) {
  return request<TableInfo[]>({
    url: '/database/object/triggers',
    method: 'get',
    params
  });
}

/**
 * 创建表
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/table/create` 后端不存在，调用即 404。
 */
export function fetchCreateTable(data: { connectionId: string | number; database?: string; ddl: string }) {
  return request<void>({
    url: '/database/object/table/create',
    method: 'post',
    data,
    timeout: 30000
  });
}

/**
 * 修改表结构（ALTER）
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/table/alter` 后端不存在，调用即 404。
 */
export function fetchAlterTable(data: {
  connectionId: string | number;
  database?: string;
  tableName: string;
  ddl: string;
}) {
  return request<void>({
    url: '/database/object/table/alter',
    method: 'post',
    data,
    timeout: 30000
  });
}

/**
 * 删除表
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/table/drop` 后端不存在，调用即 404。
 */
export function fetchDropTable(data: { connectionId: string | number; database?: string; tableName: string }) {
  return request<void>({
    url: '/database/object/table/drop',
    method: 'post',
    data
  });
}

/**
 * 清空表数据
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/table/truncate` 后端不存在，调用即 404。
 */
export function fetchTruncateTable(data: { connectionId: string | number; database?: string; tableName: string }) {
  return request<void>({
    url: '/database/object/table/truncate',
    method: 'post',
    data
  });
}

/**
 * 重命名表
 
 * @deprecated 🔴 FE5.5 死链：`/database/object/table/rename` 后端不存在，调用即 404。
 */
export function fetchRenameTable(data: {
  connectionId: string | number;
  database?: string;
  oldName: string;
  newName: string;
}) {
  return request<void>({
    url: '/database/object/table/rename',
    method: 'post',
    data
  });
}

// ============================================================
// ============================================================
// 🔴 FE5.5 死链标注：以下 6 个函数全部调不通，调用即 404
// ============================================================
/*
 * 20261013-chenweihua（FE5.5 全量对照结论）
 *
 * 对照方式：把本文件所有 `url:` 抽出来，与
 * `flowengine-database/src/main/java/.../web/controller/` 下
 * 全部 `@(Get|Post|Put|Delete)Mapping` 求差集。
 *
 * 后端实际只有 4 个 Controller、4 个前缀：
 *   /database/conn/*   /database/export/*   /database/log/*   /database/sql/*
 *
 * 因此下列前缀**后端一个端点都没有**（不是路径写错，是 Controller 根本不存在）：
 *   /database/analyze/*  /database/backup/*  /database/dump
 *   /database/import/*   /database/monitor/*  /database/object/*
 *   /database/report*    /database/saved-query/*  /database/schedule*
 *   /database/user/*
 *
 * 处置原则：**不删函数、只标 @deprecated**。
 * 理由：删除会让所有调用点变成编译错误，而调用点分布在多个页面里，
 * 一次改完风险大于收益；标 deprecated 后 IDE 会把调用点标黄，
 * 后端补齐端点后直接去掉标注即可，不需要重新接线。
 *
 * ⚠️ 调用方的义务：带 deprecated 标注的函数**不要在新代码里调用**。
 *    页面上的按钮应当直接隐藏，而不是点了才 404 ——
 *    这正是 FE4.6「宁可没有，不要有假按钮」的意思。
 */

// ============================================================
// 导入导出 API
// ⚠️ 只有 fetchExportExcel / fetchExportCsv 是活的（对应 ExportController 的
//    POST /excel 与 POST /csv）。本节其余函数全部为死链，见上方对照结论。
// ============================================================

/**
 * @deprecated 🔴 死链：`/database/export/query/excel` 后端不存在。
 * 请改用 {@link fetchExportExcel}（`POST /database/export/excel`）。
 */
export function fetchExportQueryExcel(data: {
  connectionId: string | number;
  sql: string;
  fileName?: string;
  sheetName?: string;
  includeHeader?: boolean;
}) {
  return request<Blob>({
    url: '/database/export/query/excel',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

/**
 * @deprecated 🔴 死链：`/database/export/table/excel` 后端不存在。
 * 请改用 {@link fetchExportExcel}（`POST /database/export/excel`，传 `SELECT * FROM 表名`）。
 */
export function fetchExportTableExcel(data: {
  connectionId: string | number;
  tableName: string;
  database?: string;
  fileName?: string;
}) {
  return request<Blob>({
    url: '/database/export/table/excel',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

/**
 * @deprecated 🔴 死链：`/database/export/sql` 后端不存在。
 * 后端 ExportController 只实现了 excel 与 csv 两种格式。
 */
export function fetchExportSqlFile(data: {
  connectionId: string | number;
  tableNames: string[];
  includeData?: boolean;
  fileName?: string;
}) {
  return request<Blob>({
    url: '/database/export/sql',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

/**
 * @deprecated 🔴 死链：`/database/export/json` 后端不存在。
 */
export function fetchExportJson(data: {
  connectionId: string | number;
  tableName: string;
  database?: string;
  fileName?: string;
}) {
  return request<Blob>({
    url: '/database/export/json',
    method: 'post',
    data,
    responseType: 'blob'
  });
}

/**
 * @deprecated 🔴 死链：`/database/import/excel` 后端不存在（无 ImportController）。
 * 导入能力请走 {@link ../views/_business/database/database/components/ImportPreviewDialog}
 * —— 它复用现成的 `POST /database/sql/execute` 逐条执行 INSERT。
 */
export function fetchImportExcel(data: FormData) {
  return request<{ success: number; failed: number; message: string }>({
    url: '/database/import/excel',
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/**
 * @deprecated 🔴 死链：`/database/import/sql` 后端不存在（无 ImportController）。
 */
export function fetchImportSqlFile(data: FormData) {
  return request<{ success: number; failed: number; message: string }>({
    url: '/database/import/sql',
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

// ============================================================
// 🔴 FE5.5：本节全部为死链 —— 本节调 /database/backup/* 与 /database/dump，后端无此 Controller。真实备份能力在 flowengine-admin 的 SysDatabaseBackupController（/fe/business/database-backup，权限串 system:backup:*）
//     后端不存在对应的 Controller，调用即 404。请勿在新代码中调用。
//     保留函数是为了不打断存量页面的编译；后端补齐端点后去掉本注释即可。
// ============================================================
// ============================================================
// 备份/转存 API
// 后端: BackupController.java
// ============================================================

export interface BackupTask {
  id?: string;
  connectionId?: string;
  databaseName?: string;
  backupName?: string;
  backupType?: 'FULL' | 'STRUCTURE' | 'DATA';
  status?: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED';
  filePath?: string;
  fileSize?: number;
  startTime?: string;
  endTime?: string;
  errorMessage?: string;
}

/**
 * 创建备份（在线备份）
 
 * @deprecated 🔴 FE5.5 死链：`/database/backup/create` 后端不存在，调用即 404。
 */
export function fetchCreateBackup(data: {
  connectionId: string | number;
  databaseName: string;
  backupName?: string;
  backupType?: 'FULL' | 'STRUCTURE' | 'DATA';
  tables?: string[];
}) {
  return request<BackupTask>({
    url: '/database/backup/create',
    method: 'post',
    data,
    timeout: 120000
  });
}

/**
 * 获取备份列表
 
 * @deprecated 🔴 FE5.5 死链：`/database/backup/list` 后端不存在，调用即 404。
 */
export function fetchBackupList(params: { connectionId?: string | number; databaseName?: string }) {
  return request<BackupTask[]>({
    url: '/database/backup/list',
    method: 'get',
    params
  });
}

/**
 * 下载备份文件
 
 * @deprecated 🔴 FE5.5 死链：`/database/backup/{id}/download` 后端不存在，调用即 404。
 */
export function fetchDownloadBackup(backupId: string) {
  return request<Blob>({
    url: `/database/backup/${backupId}/download`,
    method: 'get',
    responseType: 'blob'
  });
}

/**
 * 删除备份
 
 * @deprecated 🔴 FE5.5 死链：`/database/backup/{id}` 后端不存在，调用即 404。
 */
export function fetchDeleteBackup(backupId: string) {
  return request<void>({
    url: `/database/backup/${backupId}`,
    method: 'delete'
  });
}

/**
 * 恢复备份
 
 * @deprecated 🔴 FE5.5 死链：`/database/backup/restore` 后端不存在，调用即 404。
 */
export function fetchRestoreBackup(data: { backupId: string; targetDatabase?: string }) {
  return request<void>({
    url: '/database/backup/restore',
    method: 'post',
    data,
    timeout: 300000
  });
}

/**
 * 数据库转存（导出所有对象和数据）
 
 * @deprecated 🔴 FE5.5 死链：`/database/dump` 后端不存在，调用即 404。
 */
export function fetchDumpDatabase(data: {
  connectionId: string | number;
  databaseName: string;
  includeStructure?: boolean;
  includeData?: boolean;
  includeRoutines?: boolean;
  includeTriggers?: boolean;
}) {
  return request<Blob>({
    url: '/database/dump',
    method: 'post',
    data,
    responseType: 'blob',
    timeout: 180000
  });
}

// ============================================================
// 🔴 FE5.5：本节全部为死链 —— 本节调 /database/schedule/*，后端无此 Controller
//     后端不存在对应的 Controller，调用即 404。请勿在新代码中调用。
//     保留函数是为了不打断存量页面的编译；后端补齐端点后去掉本注释即可。
// ============================================================
// ============================================================
// 定时任务 API
// 后端: ScheduledTaskController.java
// ============================================================

export interface ScheduledTask {
  id?: string;
  taskName?: string;
  taskType?: 'BACKUP' | 'EXPORT' | 'SQL' | 'CLEAN';
  connectionId?: string;
  databaseName?: string;
  cron?: string;
  enabled?: boolean;
  description?: string;
  lastRunTime?: string;
  nextRunTime?: string;
  lastRunStatus?: 'SUCCESS' | 'FAILED';
  createTime?: string;
}

/**
 * 获取定时任务列表
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule/list` 后端不存在，调用即 404。
 */
export function fetchScheduledTaskList(params?: { taskType?: string; enabled?: boolean }) {
  return request<ScheduledTask[]>({
    url: '/database/schedule/list',
    method: 'get',
    params
  });
}

/**
 * 创建定时任务
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule` 后端不存在，调用即 404。
 */
export function fetchCreateScheduledTask(data: ScheduledTask) {
  return request<{ id: string }>({
    url: '/database/schedule',
    method: 'post',
    data
  });
}

/**
 * 更新定时任务
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule/{id}` 后端不存在，调用即 404。
 */
export function fetchUpdateScheduledTask(id: string, data: Partial<ScheduledTask>) {
  return request<void>({
    url: `/database/schedule/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除定时任务
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule/{id}` 后端不存在，调用即 404。
 */
export function fetchDeleteScheduledTask(id: string) {
  return request<void>({
    url: `/database/schedule/${id}`,
    method: 'delete'
  });
}

/**
 * 启停定时任务
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule/{id}/toggle` 后端不存在，调用即 404。
 */
export function fetchToggleScheduledTask(id: string, enabled: boolean) {
  return request<void>({
    url: `/database/schedule/${id}/toggle`,
    method: 'post',
    params: { enabled }
  });
}

/**
 * 立即执行一次
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule/{id}/run` 后端不存在，调用即 404。
 */
export function fetchRunScheduledTask(id: string) {
  return request<void>({
    url: `/database/schedule/${id}/run`,
    method: 'post',
    timeout: 300000
  });
}

/**
 * 获取任务执行历史
 
 * @deprecated 🔴 FE5.5 死链：`/database/schedule/{taskId}/log` 后端不存在，调用即 404。
 */
export function fetchScheduledTaskLog(taskId: string, limit = 50) {
  return request<BackupTask[]>({
    url: `/database/schedule/${taskId}/log`,
    method: 'get',
    params: { limit }
  });
}

// ============================================================
// 🔴 FE5.5：本节全部为死链 —— 本节调 /database/report*，后端无此 Controller
//     后端不存在对应的 Controller，调用即 404。请勿在新代码中调用。
//     保留函数是为了不打断存量页面的编译；后端补齐端点后去掉本注释即可。
// ============================================================
// ============================================================
// 数据报表 API
// 后端: ReportController.java
// ============================================================

export interface Report {
  id?: string;
  name?: string;
  description?: string;
  connectionId?: string;
  sql?: string;
  chartType?: 'table' | 'line' | 'bar' | 'pie' | 'area' | 'scatter';
  config?: Record<string, any>;
  category?: string;
  createTime?: string;
  createBy?: string;
}

/**
 * 获取报表列表
 
 * @deprecated 🔴 FE5.5 死链：`/database/report/list` 后端不存在，调用即 404。
 */
export function fetchReportList(params?: { category?: string; keyword?: string }) {
  return request<Report[]>({
    url: '/database/report/list',
    method: 'get',
    params
  });
}

/**
 * 保存报表
 
 * @deprecated 🔴 FE5.5 死链：`/database/report` 后端不存在，调用即 404。
 */
export function fetchSaveReport(data: Report) {
  return request<{ id: string }>({
    url: '/database/report',
    method: 'post',
    data
  });
}

/**
 * 更新报表
 
 * @deprecated 🔴 FE5.5 死链：`/database/report/{id}` 后端不存在，调用即 404。
 */
export function fetchUpdateReport(id: string, data: Partial<Report>) {
  return request<void>({
    url: `/database/report/${id}`,
    method: 'put',
    data
  });
}

/**
 * 删除报表
 
 * @deprecated 🔴 FE5.5 死链：`/database/report/{id}` 后端不存在，调用即 404。
 */
export function fetchDeleteReport(id: string) {
  return request<void>({
    url: `/database/report/${id}`,
    method: 'delete'
  });
}

/** 预览报表（执行 SQL）
 * @deprecated 🔴 FE5.5 死链：`/database/report/preview` 后端不存在，调用即 404。
 */
export function fetchPreviewReport(data: { connectionId: string | number; sql: string; maxRows?: number }) {
  return request<SqlResultData>({
    url: '/database/sql/query',
    method: 'post',
    params: { connectionId: data.connectionId, sql: data.sql, maxRows: data.maxRows || 1000 },
    timeout: 60000
  });
}

// ============================================================
// 🔴 FE5.5：本节全部为死链 —— 本节调 /database/saved-query/*，后端无此 Controller
//     后端不存在对应的 Controller，调用即 404。请勿在新代码中调用。
//     保留函数是为了不打断存量页面的编译；后端补齐端点后去掉本注释即可。
// ============================================================
// ============================================================
// 已保存的查询（Navicat 风格）
// 后端: SavedQueryController.java
// ============================================================

export interface SavedQuery {
  id?: string;
  name?: string;
  description?: string;
  sql?: string;
  folder?: string;
  tags?: string[];
  createTime?: string;
  createBy?: string;
}

/** 获取已保存查询列表
 * @deprecated 🔴 FE5.5 死链：`/database/saved-query/list` 后端不存在，调用即 404。
 */
export function fetchSavedQueryList(params?: { folder?: string; keyword?: string }) {
  return request<SavedQuery[]>({
    url: '/database/saved-query/list',
    method: 'get',
    params
  });
}

/** 保存查询
 * @deprecated 🔴 FE5.5 死链：`/database/saved-query` 后端不存在，调用即 404。
 */
export function fetchSaveSavedQuery(data: SavedQuery) {
  return request<{ id: string }>({
    url: '/database/saved-query',
    method: 'post',
    data
  });
}

/** 更新查询
 * @deprecated 🔴 FE5.5 死链：`/database/saved-query/{id}` 后端不存在，调用即 404。
 */
export function fetchUpdateSavedQuery(id: string, data: Partial<SavedQuery>) {
  return request<void>({
    url: `/database/saved-query/${id}`,
    method: 'put',
    data
  });
}

/** 删除查询
 * @deprecated 🔴 FE5.5 死链：`/database/saved-query/{id}` 后端不存在，调用即 404。
 */
export function fetchDeleteSavedQuery(id: string) {
  return request<void>({
    url: `/database/saved-query/${id}`,
    method: 'delete'
  });
}

// ============================================================
// 🔴 FE5.5：本节全部为死链 —— 本节调 /database/monitor/*，后端无此 Controller
//     后端不存在对应的 Controller，调用即 404。请勿在新代码中调用。
//     保留函数是为了不打断存量页面的编译；后端补齐端点后去掉本注释即可。
// ============================================================
// ============================================================
// 性能监控/状态/变量（Navicat 风格"服务器监控"）
// 后端: ServerMonitorController.java
// ============================================================

export interface ServerStatus {
  version?: string;
  uptime?: number;
  threads?: number;
  maxConnections?: number;
  dataDir?: string;
  variables?: ServerVariable[];
  processes?: ServerProcess[];
  status?: 'RUNNING' | 'STOPPED';
}

export interface ServerVariable {
  name?: string;
  value?: string;
  scope?: string;
  dynamic?: boolean;
}

export interface ServerProcess {
  id?: number | string;
  user?: string;
  host?: string;
  database?: string;
  command?: string;
  time?: number;
  state?: string;
  info?: string;
}

/** 获取服务器状态
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/status` 后端不存在，调用即 404。
 */
export function fetchServerStatus(params: { connectionId: string | number }) {
  return request<ServerStatus>({
    url: '/database/monitor/status',
    method: 'get',
    params
  });
}

/** 获取服务器变量
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/variables` 后端不存在，调用即 404。
 */
export function fetchServerVariables(params: { connectionId: string | number }) {
  return request<ServerVariable[]>({
    url: '/database/monitor/variables',
    method: 'get',
    params
  });
}

/** 获取进程列表
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/processes` 后端不存在，调用即 404。
 */
export function fetchServerProcesses(params: { connectionId: string | number }) {
  return request<ServerProcess[]>({
    url: '/database/monitor/processes',
    method: 'get',
    params
  });
}

/** 终止进程
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/process/kill` 后端不存在，调用即 404。
 */
export function fetchKillProcess(data: { connectionId: string | number; processId: string | number }) {
  return request<void>({
    url: '/database/monitor/process/kill',
    method: 'post',
    data
  });
}

/** 获取数据库列表（所有 schema）
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/databases` 后端不存在，调用即 404。
 */
export function fetchDatabaseList(params: { connectionId: string | number }) {
  return request<string[]>({
    url: '/database/monitor/databases',
    method: 'get',
    params
  });
}

/** 创建数据库
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/database/create` 后端不存在，调用即 404。
 */
export function fetchCreateDatabase(data: {
  connectionId: string | number;
  databaseName: string;
  charset?: string;
  collation?: string;
}) {
  return request<void>({
    url: '/database/monitor/database/create',
    method: 'post',
    data
  });
}

/** 删除数据库
 * @deprecated 🔴 FE5.5 死链：`/database/monitor/database/drop` 后端不存在，调用即 404。
 */
export function fetchDropDatabase(data: { connectionId: string | number; databaseName: string }) {
  return request<void>({
    url: '/database/monitor/database/drop',
    method: 'post',
    data
  });
}

// ============================================================
// SQL 分析与 EXPLAIN
// 后端: SqlAnalyzeController.java
// ============================================================

/** EXPLAIN 分析 */
export function fetchExplainSql(data: {
  connectionId: string | number;
  sql: string;
  format?: 'JSON' | 'TREE' | 'TRADITIONAL';
}) {
  return request<{ data: SqlResultData; raw?: string }>({
    url: '/database/analyze/explain',
    method: 'post',
    data
  });
}

/** 格式化 SQL（服务端） */
export function fetchFormatSql(data: { sql: string; dialect?: 'mysql' | 'postgresql' | 'oracle' | 'sqlserver' }) {
  return request<{ formatted: string }>({
    url: '/database/analyze/format',
    method: 'post',
    data
  });
}

/** SQL 美化/校验 */
export function fetchValidateSql(data: { connectionId: string | number; sql: string }) {
  return request<{ valid: boolean; errors: { line?: number; message: string }[]; warnings: string[] }>({
    url: '/database/analyze/validate',
    method: 'post',
    data
  });
}

// ============================================================
// 用户管理
// 后端: DatabaseUserController.java
// ============================================================

export interface DatabaseUser {
  username?: string;
  host?: string;
  privileges?: string[];
  createTime?: string;
}

/** 获取用户列表 */
export function fetchUserList(params: { connectionId: string | number }) {
  return request<DatabaseUser[]>({
    url: '/database/user/list',
    method: 'get',
    params
  });
}

/** 创建用户 */
export function fetchCreateUser(data: {
  connectionId: string | number;
  username: string;
  host: string;
  password: string;
}) {
  return request<void>({
    url: '/database/user/create',
    method: 'post',
    data
  });
}

/** 删除用户 */
export function fetchDropUser(data: { connectionId: string | number; username: string; host: string }) {
  return request<void>({
    url: '/database/user/drop',
    method: 'post',
    data
  });
}

/** 修改用户密码 */
export function fetchAlterUserPassword(data: {
  connectionId: string | number;
  username: string;
  host: string;
  newPassword: string;
}) {
  return request<void>({
    url: '/database/user/password',
    method: 'post',
    data
  });
}

/** 授权 */
export function fetchGrantPrivileges(data: {
  connectionId: string | number;
  username: string;
  host: string;
  privileges: string[];
  database?: string;
  tableName?: string;
}) {
  return request<void>({
    url: '/database/user/grant',
    method: 'post',
    data
  });
}

// ============================================================
// 字段/索引/外键管理（Navicat 风格表设计）
// 后端: TableObjectController.java (扩展)
// ============================================================

export interface IndexDefinition {
  key: string;
  name: string;
  columns: string[];
  unique: boolean;
  type: 'BTREE' | 'HASH' | 'FULLTEXT';
  comment?: string;
}

export interface ForeignKeyDefinition {
  key: string;
  name: string;
  columns: string[];
  referencedTable: string;
  referencedColumns: string[];
  onUpdate: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
  onDelete: 'CASCADE' | 'SET NULL' | 'RESTRICT' | 'NO ACTION';
}

/** 添加索引 */
export function fetchAddIndex(data: {
  connectionId: string | number;
  database?: string;
  tableName: string;
  index: IndexDefinition;
}) {
  return request<void>({
    url: '/database/object/index/add',
    method: 'post',
    data
  });
}

/** 删除索引 */
export function fetchDropIndex(data: {
  connectionId: string | number;
  database?: string;
  tableName: string;
  indexName: string;
}) {
  return request<void>({
    url: '/database/object/index/drop',
    method: 'post',
    data
  });
}

/** 添加外键 */
export function fetchAddForeignKey(data: {
  connectionId: string | number;
  database?: string;
  tableName: string;
  foreignKey: ForeignKeyDefinition;
}) {
  return request<void>({
    url: '/database/object/foreign-key/add',
    method: 'post',
    data
  });
}

/** 删除外键 */
export function fetchDropForeignKey(data: {
  connectionId: string | number;
  database?: string;
  tableName: string;
  foreignKeyName: string;
}) {
  return request<void>({
    url: '/database/object/foreign-key/drop',
    method: 'post',
    data
  });
}
