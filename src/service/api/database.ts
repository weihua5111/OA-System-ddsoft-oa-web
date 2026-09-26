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
  TableInfo,
  TableStructure,
  TestConnectionParams,
  TestConnectionResult
} from '@/views/_business/database/database/types';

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
 * 测试数据库连接（新建时）
 * @description 测试新建连接的数据库是否可用
 * @see Backend: 需要后端补充此接口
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
 */
export function fetchTableStructure(params: { connectionId: string | number; tableName: string; schema?: string }) {
  return Promise.all([
    fetchTableColumns(params.connectionId, params.tableName, params.schema),
    fetchTableIndexes(params.connectionId, params.tableName, params.schema)
  ]).then(([columns, indexes]) => ({
    tableName: params.tableName,
    columns,
    indexes
  }));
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
// 表对象管理 API（Navicat 风格）
// 后端: TableObjectController.java
// ============================================================

/**
 * 获取所有 Schema / 库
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
// 数据导入导出 API（Navicat 风格）
// 后端: ImportExportController.java
// ============================================================

/**
 * 导出查询结果为 Excel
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
 * 导出表数据为 Excel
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
 * 导出 SQL（建表语句 + 数据）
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
 * 导出 JSON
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
 * 导入 Excel 到表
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
 * 导入 SQL 文件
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
 */
export function fetchDeleteBackup(backupId: string) {
  return request<void>({
    url: `/database/backup/${backupId}`,
    method: 'delete'
  });
}

/**
 * 恢复备份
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
 */
export function fetchDeleteScheduledTask(id: string) {
  return request<void>({
    url: `/database/schedule/${id}`,
    method: 'delete'
  });
}

/**
 * 启停定时任务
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
 */
export function fetchScheduledTaskLog(taskId: string, limit = 50) {
  return request<BackupTask[]>({
    url: `/database/schedule/${taskId}/log`,
    method: 'get',
    params: { limit }
  });
}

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
 */
export function fetchDeleteReport(id: string) {
  return request<void>({
    url: `/database/report/${id}`,
    method: 'delete'
  });
}

/** 预览报表（执行 SQL） */
export function fetchPreviewReport(data: { connectionId: string | number; sql: string; maxRows?: number }) {
  return request<SqlResultData>({
    url: '/database/sql/query',
    method: 'post',
    params: { connectionId: data.connectionId, sql: data.sql, maxRows: data.maxRows || 1000 },
    timeout: 60000
  });
}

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

/** 获取已保存查询列表 */
export function fetchSavedQueryList(params?: { folder?: string; keyword?: string }) {
  return request<SavedQuery[]>({
    url: '/database/saved-query/list',
    method: 'get',
    params
  });
}

/** 保存查询 */
export function fetchSaveSavedQuery(data: SavedQuery) {
  return request<{ id: string }>({
    url: '/database/saved-query',
    method: 'post',
    data
  });
}

/** 更新查询 */
export function fetchUpdateSavedQuery(id: string, data: Partial<SavedQuery>) {
  return request<void>({
    url: `/database/saved-query/${id}`,
    method: 'put',
    data
  });
}

/** 删除查询 */
export function fetchDeleteSavedQuery(id: string) {
  return request<void>({
    url: `/database/saved-query/${id}`,
    method: 'delete'
  });
}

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

/** 获取服务器状态 */
export function fetchServerStatus(params: { connectionId: string | number }) {
  return request<ServerStatus>({
    url: '/database/monitor/status',
    method: 'get',
    params
  });
}

/** 获取服务器变量 */
export function fetchServerVariables(params: { connectionId: string | number }) {
  return request<ServerVariable[]>({
    url: '/database/monitor/variables',
    method: 'get',
    params
  });
}

/** 获取进程列表 */
export function fetchServerProcesses(params: { connectionId: string | number }) {
  return request<ServerProcess[]>({
    url: '/database/monitor/processes',
    method: 'get',
    params
  });
}

/** 终止进程 */
export function fetchKillProcess(data: { connectionId: string | number; processId: string | number }) {
  return request<void>({
    url: '/database/monitor/process/kill',
    method: 'post',
    data
  });
}

/** 获取数据库列表（所有 schema） */
export function fetchDatabaseList(params: { connectionId: string | number }) {
  return request<string[]>({
    url: '/database/monitor/databases',
    method: 'get',
    params
  });
}

/** 创建数据库 */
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

/** 删除数据库 */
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
