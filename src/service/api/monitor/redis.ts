import { request } from '@/service/request';

/** 获取 Redis 服务器信息 */
export function fetchRedisInfo() {
  return request<Api.Redis.ServerInfo>({
    url: '/monitor/redis/info',
    method: 'get'
  });
}

/** 搜索 Redis 键列表 */
export function fetchRedisKeys(params: { pattern?: string; page?: number; size?: number }) {
  return request<Api.Redis.KeyListResponse>({
    url: '/monitor/redis/keys',
    method: 'get',
    params
  });
}

/** 获取键详细信息 */
export function fetchRedisKeyInfo(key: string) {
  return request<Api.Redis.KeyInfo>({
    url: `/monitor/redis/key/${encodeURIComponent(key)}`,
    method: 'get'
  });
}

/** 获取键的值 */
export function fetchRedisValue(key: string) {
  return request<Api.Redis.ValueResponse>({
    url: `/monitor/redis/value/${encodeURIComponent(key)}`,
    method: 'get'
  });
}

/** 设置 String 类型的值 */
export function fetchSetRedisString(data: { key: string; value: string; expire?: number }) {
  return request<void>({
    url: '/monitor/redis/string',
    method: 'post',
    data
  });
}

/** 设置 Hash 字段值 */
export function fetchSetRedisHash(params: { key: string; field: string; value: string }) {
  return request<void>({
    url: '/monitor/redis/hash',
    method: 'post',
    params
  });
}

/** 添加 List 元素 */
export function fetchAddRedisList(params: { key: string; value: string }) {
  return request<void>({
    url: '/monitor/redis/list',
    method: 'post',
    params
  });
}

/** 添加 Set 元素 */
export function fetchAddRedisSet(params: { key: string; value: string }) {
  return request<void>({
    url: '/monitor/redis/set',
    method: 'post',
    params
  });
}

/** 添加 ZSet 元素 */
export function fetchAddRedisZSet(params: { key: string; value: string; score?: number }) {
  return request<void>({
    url: '/monitor/redis/zset',
    method: 'post',
    params
  });
}

/** 删除键 */
export function fetchDeleteRedisKey(key: string) {
  return request<void>({
    url: `/monitor/redis/key/${encodeURIComponent(key)}`,
    method: 'delete'
  });
}

/** 批量删除键 */
export function fetchDeleteRedisKeys(params: { pattern?: string }) {
  return request<void>({
    url: '/monitor/redis/keys',
    method: 'delete',
    params
  });
}

/** 删除 Hash 字段 */
export function fetchDeleteRedisHashField(params: { key: string; field: string }) {
  return request<void>({
    url: `/monitor/redis/hash/${encodeURIComponent(params.key)}/${encodeURIComponent(params.field)}`,
    method: 'delete'
  });
}

/** 设置 TTL */
export function fetchSetRedisExpire(key: string, expire: number) {
  return request<void>({
    url: `/monitor/redis/expire/${encodeURIComponent(key)}`,
    method: 'put',
    params: { expire }
  });
}

/** 重命名键 */
export function fetchRenameRedisKey(params: { oldKey: string; newKey: string }) {
  return request<void>({
    url: '/monitor/redis/rename',
    method: 'put',
    params
  });
}

/** 检查键是否存在 */
export function fetchRedisExists(key: string) {
  return request<boolean>({
    url: `/monitor/redis/exists/${encodeURIComponent(key)}`,
    method: 'get'
  });
}

/** 删除 List 指定索引的元素 */
export function fetchDeleteRedisListElement(params: { key: string; value: string }) {
  return request<void>({
    url: `/monitor/redis/list/${encodeURIComponent(params.key)}`,
    method: 'delete',
    params: { value: params.value }
  });
}

/** 删除 Set 指定元素 */
export function fetchDeleteRedisSetMember(params: { key: string; value: string }) {
  return request<void>({
    url: `/monitor/redis/set/${encodeURIComponent(params.key)}`,
    method: 'delete',
    params: { value: params.value }
  });
}

/** 删除 ZSet 指定元素 */
export function fetchDeleteRedisZSetMember(params: { key: string; value: string }) {
  return request<void>({
    url: `/monitor/redis/zset/${encodeURIComponent(params.key)}`,
    method: 'delete',
    params: { value: params.value }
  });
}

/** 执行 LUA 脚本 */
export function fetchRedisScript(script: string) {
  return request<{ success: boolean; result?: string; error?: string; type?: string }>({
    url: '/monitor/redis/script',
    method: 'post',
    data: { script }
  });
}

/** 导出 Redis 键值（JSON） */
export function fetchRedisExport(params: { pattern?: string; limit?: number }) {
  return request<string>({
    url: '/monitor/redis/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/** 导入 Redis 键值（JSON） */
export function fetchRedisImport(data: { data: string; overwrite: boolean }) {
  return request<{ success: boolean; imported: number; skipped: number; failed: number; error?: string }>({
    url: '/monitor/redis/import',
    method: 'post',
    data
  });
}
