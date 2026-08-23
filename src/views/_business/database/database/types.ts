/**
 * 数据库管理模块 - 类型定义
 * @author chenweihua
 */

/** 数据库类型枚举 */
export type DatabaseType = 'mysql' | 'postgresql' | 'oracle' | 'sqlserver' | 'mariadb' | 'sqlite';

/** 数据库连接状态 */
export type ConnectionStatus = 'connected' | 'disconnected' | 'error' | 'testing';

/** 数据库连接配置 */
export interface DatabaseConnection {
  /** 连接ID */
  id?: string;
  /** 连接名称 */
  name?: string;
  /** 数据库类型 */
  type?: DatabaseType;
  /** 主机地址 */
  host?: string;
  /** 端口号 */
  port?: number;
  /** 数据库名称 */
  database?: string;
  /** 用户名 */
  username?: string;
  /** 密码 */
  password?: string;
  /** 连接URL（可选，手动指定） */
  url?: string;
  /** 编码格式 */
  charset?: string;
  /** 连接超时时间（秒） */
  connectTimeout?: number;
  /** socket超时时间（秒） */
  socketTimeout?: number;
  /** 是否启用SSL */
  ssl?: boolean;
  /** 备注 */
  remark?: string;
  /** 状态 */
  status?: ConnectionStatus;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 创建人 */
  createBy?: string;
  /** 更新人 */
  updateBy?: string;
}

/** 连接配置保存参数 */
export interface SaveConnectionParams {
  /** 连接ID（编辑时必填） */
  id?: string;
  /** 连接名称 */
  name: string;
  /** 数据库类型 */
  type: DatabaseType;
  /** 主机地址 */
  host?: string;
  /** 端口号 */
  port?: number;
  /** 数据库名称 */
  database?: string;
  /** 用户名 */
  username?: string;
  /** 密码 */
  password?: string;
  /** 连接URL */
  url?: string;
  /** 编码格式 */
  charset?: string;
  /** 连接超时时间 */
  connectTimeout?: number;
  /** socket超时时间 */
  socketTimeout?: number;
  /** 是否启用SSL */
  ssl?: boolean;
  /** 备注 */
  remark?: string;
}

/** 连接测试参数 */
export interface TestConnectionParams {
  /** 数据库类型 */
  type: DatabaseType;
  /** 主机地址 */
  host?: string;
  /** 端口号 */
  port?: number;
  /** 数据库名称 */
  database?: string;
  /** 用户名 */
  username?: string;
  /** 密码 */
  password?: string;
  /** 连接URL（可选） */
  url?: string;
  /** 连接超时时间 */
  connectTimeout?: number;
}

/** 连接测试结果 */
export interface TestConnectionResult {
  /** 是否成功 */
  success: boolean;
  /** 消息 */
  message?: string;
  /** 响应时间（毫秒） */
  responseTime?: number;
  /** 数据库版本 */
  version?: string;
}

/** SQL执行请求 */
export interface SqlExecuteParams {
  /** 连接ID */
  connectionId: string;
  /** SQL语句 */
  sql: string;
  /** 是否返回结果（SELECT语句为true） */
  returnResult?: boolean;
  /** 最大返回行数 */
  maxRows?: number;
  /** 超时时间（秒） */
  timeout?: number;
}

/** SQL执行结果 */
export interface SqlExecuteResult {
  /** 是否成功 */
  success: boolean;
  /** 消息/错误信息 */
  message?: string;
  /** 影响行数（INSERT/UPDATE/DELETE） */
  affectedRows?: number;
  /** 查询结果 */
  data?: SqlResultData;
  /** 执行时间（毫秒） */
  executionTime?: number;
}

/** SQL查询结果数据 */
export interface SqlResultData {
  /** 列信息 */
  columns?: SqlColumn[];
  /** 数据行 */
  rows?: Record<string, any>[];
  /** 总行数 */
  total?: number;
  /** 当前页 */
  pageNum?: number;
  /** 每页行数 */
  pageSize?: number;
}

/** SQL列信息 */
export interface SqlColumn {
  /** 列名 */
  name?: string;
  /** 列类型 */
  type?: string;
  /** 列注释 */
  comment?: string;
  /** 是否可为空 */
  nullable?: boolean;
  /** 是否为主键 */
  isPrimaryKey?: boolean;
  /** 默认值 */
  defaultValue?: unknown;
}

/** 表信息 */
export interface TableInfo {
  /** 表名 */
  name?: string;
  /** 表注释 */
  comment?: string;
  /** 表类型 */
  type?: string;
  /** 行数 */
  rows?: number;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 数据大小（字节） */
  dataLength?: number;
  /** 索引大小（字节） */
  indexLength?: number;
}

/** 表结构信息 */
export interface TableStructure {
  /** 表名 */
  tableName?: string;
  /** 列信息 */
  columns?: TableColumn[];
  /** 索引信息 */
  indexes?: TableIndex[];
  /** 外键信息 */
  foreignKeys?: TableForeignKey[];
}

/** 表列信息 */
export interface TableColumn {
  /** 列名 */
  columnName?: string;
  /** 数据类型 */
  dataType?: string;
  /** 列类型（包含长度等） */
  columnType?: string;
  /** 是否可为空 */
  nullable?: boolean;
  /** 默认值 */
  defaultValue?: unknown;
  /** 是否为主键 */
  isPrimaryKey?: boolean;
  /** 是否为自增 */
  isAutoIncrement?: boolean;
  /** 列注释 */
  comment?: string;
  /** 字符集 */
  characterSet?: string;
  /** 排序规则 */
  collation?: string;
  /** 列顺序 */
  ordinalPosition?: number;
}

/** 表索引信息 */
export interface TableIndex {
  /** 索引名 */
  indexName?: string;
  /** 是否唯一索引 */
  nonUnique?: boolean;
  /** 列名 */
  columnName?: string;
  /** 索引类型 */
  indexType?: string;
  /** 基数 */
  cardinality?: number;
  /** 索引顺序 */
  seqInIndex?: number;
}

/** 表外键信息 */
export interface TableForeignKey {
  /** 约束名 */
  constraintName?: string;
  /** 列名 */
  columnName?: string;
  /** 引用表名 */
  referencedTableName?: string;
  /** 引用列名 */
  referencedColumnName?: string;
  /** 更新时级联操作 */
  onUpdate?: string;
  /** 删除时级联操作 */
  onDelete?: string;
}

/** SQL历史记录 */
export interface SqlHistory {
  /** 历史ID */
  id?: string;
  /** 连接ID */
  connectionId?: string;
  /** SQL语句 */
  sql?: string;
  /** 执行状态 */
  status?: 'success' | 'error';
  /** 错误信息 */
  errorMessage?: string;
  /** 影响行数 */
  affectedRows?: number;
  /** 执行时间（毫秒） */
  executionTime?: number;
  /** 执行时间 */
  executeTime?: string;
  /** 用户ID */
  userId?: string;
  /** 用户名 */
  userName?: string;
}

/** SQL历史查询参数 */
export interface SqlHistoryQuery {
  /** 连接ID */
  connectionId?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 执行状态 */
  status?: 'success' | 'error';
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 数据库列表查询参数 */
export interface ConnectionListParams {
  /** 关键词 */
  keyword?: string;
  /** 数据库类型 */
  type?: DatabaseType;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 分页响应 */
export interface PageResponse<T> {
  list: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 数据库端口配置 */
export const DATABASE_PORTS: Record<DatabaseType, number> = {
  mysql: 3306,
  postgresql: 5432,
  oracle: 1521,
  sqlserver: 1433,
  mariadb: 3306,
  sqlite: 0
};

/** 数据库类型标签 */
export const DATABASE_TYPE_LABELS: Record<DatabaseType, string> = {
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  oracle: 'Oracle',
  sqlserver: 'SQL Server',
  mariadb: 'MariaDB',
  sqlite: 'SQLite'
};
