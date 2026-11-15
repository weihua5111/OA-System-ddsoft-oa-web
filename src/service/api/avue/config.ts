import { request } from '@/service/request';

/**
 * Avue CRUD 配置实例
 *
 * <p>id 联合类型说明：后端雪花 ID 在 Spring Boot 4 Jackson 3 下已配置全局 Number→String
 * 序列化器，正常返回字符串。但兜底兼容老版本 / 偶发 Number（前端 safeJsonParse 二次校验
 * 也无法挽救已丢精度的 Number），仍按字符串使用。
 */
export interface AvueConfigRecord {
  /** 配置主键 ID（雪花 ID，字符串形式避免 JS Number 安全整数溢出） */
  id: string;
  /** 配置名称 */
  configName: string;
  /** 配置描述 */
  configDesc: string;
  /** Avue CRUD option JSON 字符串 */
  optionJson: string;
  /** 状态（0正常 1停用） */
  status: string;
  /** 创建者 */
  createBy: string;
  /** 创建时间 */
  createTime: string;
  /** 更新者 */
  updateBy: string;
  /** 更新时间 */
  updateTime: string;
  /**
   * 乐观锁版本号（每次保存成功 +1）
   * <p>20261114-chenweihua：配置器是整份覆盖式保存，保存时必须把读取到的版本号原样回传，
   * 后端据此判定并发冲突，避免两个人同时编辑时后写者静默覆盖前者。
   */
  version?: number;
}

/** 后端 TableDataInfo 响应结构 */
export interface AvueConfigPageResult {
  total: number;
  rows: AvueConfigRecord[];
  code: number;
  msg: string;
}

/** 分页查询参数 */
export interface AvueConfigQuery {
  pageNum: number;
  pageSize: number;
  configName?: string;
  status?: string;
}

/**
 * 把任意 id 值规范化为字符串
 * <p>Long 雪花 ID 超过 JS Number 安全整数（2^53≈16 位）时必须用字符串传输，
 * 此函数防止调用方传 Number 后模板字符串拼接自动丢失精度。
 */
function toIdString(id: number | string | bigint): string {
  if (typeof id === 'string') return id;
  if (typeof id === 'bigint') return id.toString();
  // number → 直接 toString 保留原始字面量；不要走 String(num) 二次精度损失
  return String(id);
}

/** 分页查询 Avue 配置列表 */
export function fetchAvueConfigList(params: AvueConfigQuery) {
  return request<AvueConfigPageResult>({
    url: '/avue/config/list',
    method: 'get',
    params
  });
}

/** 根据 ID 查询配置详情 */
export function fetchAvueConfigDetail(id: number | string) {
  return request<AvueConfigRecord>({
    url: `/avue/config/${toIdString(id)}`,
    method: 'get'
  });
}

/** 新增 Avue 配置（后端已转 String ID 返回） */
export function fetchCreateAvueConfig(data: Partial<AvueConfigRecord>) {
  return request<string>({
    url: '/avue/config',
    method: 'post',
    data
  });
}

/**
 * 修改 Avue 配置
 * <p>20261114-chenweihua：data 带 version 时后端按版本号做乐观锁，冲突返回 409；
 * 返回值为更新后的版本号，调用方存下来供下次保存使用，省掉一次详情回查。
 */
export function fetchUpdateAvueConfig(data: Partial<AvueConfigRecord>) {
  return request<number>({
    url: '/avue/config',
    method: 'put',
    data
  });
}

/** 批量删除 Avue 配置 */
export function fetchDeleteAvueConfig(ids: (number | string)[]) {
  // ID 强制字符串化，避免后端 Long 雪花 ID 精度丢失后路由不到记录
  const idStr = ids.map(toIdString).join(',');
  return request<boolean>({
    url: `/avue/config/${idStr}`,
    method: 'delete',
    // 删除后禁用缓存，确保下次列表请求获取最新数据
    headers: { 'Cache-Control': 'no-cache' }
  });
}
