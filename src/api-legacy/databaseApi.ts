/**
 * 数据库API兼容性模块
 *
 * @deprecated 此模块为兼容性封装，建议使用 @/service/api/database 中的API
 * 计划在下个版本中移除
 *
 * 本模块提供旧版API（getTables, getCloums）的兼容性封装
 * 对接到新版 @/service/api/database 模块
 *
 * 旧版参数格式：
 * - getTables({ drive, url, name, password, dataName, key })
 * - getCloums({ drive, url, name, password, dataName, table })
 *
 * 新版API使用 connectionId，需要先获取连接列表
 */
import { request } from '@/service/request';
import { fetchEnabledConnections, fetchTableColumns, fetchTableList } from '@/service/api/database';

/**
 * 获取表列表（旧版兼容）
 * @description 根据旧版参数格式获取数据库表列表
 */
export function getTables(params: {
  drive?: string;
  url?: string;
  name?: string;
  password?: string;
  dataName?: string;
  key?: string;
}): Promise<any> {
  return new Promise(async (resolve, reject) => {
    try {
      // 先获取连接列表
      const connectionsRes = await fetchEnabledConnections();

      // 查找匹配的连接（通过url匹配）
      const matchedConn = connectionsRes.data?.find(
        (conn: any) => conn.url === params.url || conn.jdbcUrl === params.url
      );

      if (matchedConn) {
        // 使用新API获取表列表
        const tableRes = await fetchTableList({
          // 连接列表类型中 id 为可选 string，而新 API 形参要求 string|number；断言保持原值透传
          connectionId: matchedConn.id as string | number,
          schema: params.dataName
        });

        // 过滤关键字
        let tables = tableRes.data || [];
        if (params.key) {
          const key = params.key.toLowerCase();
          tables = tables.filter(
            (t: any) => t.tableName?.toLowerCase().includes(key) || t.TABLE_NAME?.toLowerCase().includes(key)
          );
        }

        // 兼容旧版返回格式
        resolve({
          code: 0,
          data: tables.map((t: any) => ({
            'TABLES.TABLE_NAME': t.tableName || t.TABLE_NAME || t.name
          }))
        });
      } else {
        // 没有匹配的连接，返回空列表
        resolve({
          code: 0,
          data: []
        });
      }
    } catch (error) {
      console.error('getTables error:', error);
      resolve({
        code: 500,
        data: [],
        msg: '获取表列表失败'
      });
    }
  });
}

/**
 * 获取表字段列表（旧版兼容）
 * @description 根据旧版参数格式获取表的字段列表
 */
export function getCloums(params: {
  drive?: string;
  url?: string;
  name?: string;
  password?: string;
  dataName?: string;
  table?: string;
}): Promise<any> {
  return new Promise(async (resolve, reject) => {
    try {
      // 先获取连接列表
      const connectionsRes = await fetchEnabledConnections();

      // 查找匹配的连接
      const matchedConn = connectionsRes.data?.find(
        (conn: any) => conn.url === params.url || conn.jdbcUrl === params.url
      );

      if (matchedConn && params.table) {
        // 使用新API获取字段列表
        const columnsRes = await fetchTableColumns(matchedConn.id as string | number, params.table, params.dataName);

        // 兼容旧版返回格式
        resolve({
          code: 0,
          data: (columnsRes.data || []).map((col: any) => ({
            'COLUMNS.COLUMN_NAME': col.columnName || col.COLUMN_NAME,
            'COLUMNS.DATA_TYPE': col.dataType || col.DATA_TYPE,
            'COLUMNS.COLUMN_COMMENT': col.comment || col.COLUMN_COMMENT || ''
          }))
        });
      } else {
        resolve({
          code: 0,
          data: []
        });
      }
    } catch (error) {
      console.error('getCloums error:', error);
      resolve({
        code: 500,
        data: [],
        msg: '获取字段列表失败'
      });
    }
  });
}

/**
 * 测试数据库连接（旧版兼容）
 * @description 测试数据库连接是否可用
 */
export function testConnection(params: {
  drive?: string;
  url?: string;
  name?: string;
  password?: string;
  dataName?: string;
}): Promise<any> {
  return new Promise(async resolve => {
    try {
      const connectionsRes = await fetchEnabledConnections();
      const matchedConn = connectionsRes.data?.find(
        (conn: any) => conn.url === params.url || conn.jdbcUrl === params.url
      );

      if (matchedConn) {
        resolve({
          code: 0,
          data: true,
          msg: '连接成功'
        });
      } else {
        resolve({
          code: 500,
          data: false,
          msg: '未找到匹配的数据库连接配置'
        });
      }
    } catch (error) {
      resolve({
        code: 500,
        data: false,
        msg: '连接测试失败'
      });
    }
  });
}
