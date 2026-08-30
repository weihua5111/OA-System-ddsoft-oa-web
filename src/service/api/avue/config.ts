import { request } from '@/service/request';

/** Avue 配置实例 */
export interface AvueConfigRecord {
  id: string;
  configName: string;
  configDesc: string;
  optionJson: string;
  status: string;
  createBy: string;
  createTime: string;
  updateBy: string;
  updateTime: string;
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
    url: `/avue/config/${id}`,
    method: 'get'
  });
}

/** 新增 Avue 配置（返回字符串 ID 避免精度丢失） */
export function fetchCreateAvueConfig(data: Partial<AvueConfigRecord>) {
  return request<string>({
    url: '/avue/config',
    method: 'post',
    data
  });
}

/** 修改 Avue 配置 */
export function fetchUpdateAvueConfig(data: Partial<AvueConfigRecord>) {
  return request<boolean>({
    url: '/avue/config',
    method: 'put',
    data
  });
}

/** 批量删除 Avue 配置 */
export function fetchDeleteAvueConfig(ids: (number | string)[]) {
  return request<boolean>({
    url: `/avue/config/${ids.join(',')}`,
    method: 'delete',
    // 删除后禁用缓存，确保下次列表请求获取最新数据
    headers: { 'Cache-Control': 'no-cache' }
  });
}
