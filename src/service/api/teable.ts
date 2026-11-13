import { request } from '@/service/request';

/**
 * Teable 多维表格 API（20261113-chenweihua 重建）。
 *
 * 对齐后端 flowengine-teable 代理模块（/teable/**）：OA 鉴权 + 权限注解后转发
 * Teable open-api，API key 只存服务端。原半成品 TeableApi 全仓零引用且路径 404，
 * 整体重写；DTO 导出强类型化，分页/过滤参数下推 Teable（高性能）。
 *
 * 响应约定：后端 R<JsonNode> 透传 Teable 原始 JSON，请求层解包 R 后即为 Teable 数据。
 * 记录列表 Teable 返回 {records: [...]}（take/skip 分页），非 {total,list}——
 * 调用方按 Teable 形态消费，total 从 row-count 接口或响应 meta 取。
 */

// ── DTO ──────────────────────────────────────────────────────────────

/** Teable 字段类型（packages/core FieldType 枚举） */
export type TeableFieldType =
  | 'singleLineText'
  | 'longText'
  | 'number'
  | 'date'
  | 'checkbox'
  | 'singleSelect'
  | 'multipleSelect'
  | 'attachment'
  | 'user'
  | 'link'
  | 'formula'
  | 'rollup'
  | 'rating'
  | 'autoNumber'
  | 'button'
  | 'createdTime'
  | 'lastModifiedTime'
  | 'createdBy'
  | 'lastModifiedBy'
  | 'conditionalRollup';

/** 视图类型（分享页按此切换渲染） */
export type TeableViewType = 'grid' | 'calendar' | 'kanban' | 'form' | 'gallery' | 'plugin';

export interface TeableSpace {
  id: string;
  name: string;
  role?: string;
}

export interface TeableBase {
  id: string;
  name: string;
  spaceId?: string;
  icon?: string | null;
  order?: number;
  role?: string;
}

export interface TeableField {
  id: string;
  name: string;
  type: TeableFieldType;
  description?: string | null;
  options?: Record<string, unknown>;
  isPrimary?: boolean;
  notNull?: boolean;
  unique?: boolean;
}

export interface TeableTable {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  baseId?: string;
  fields?: TeableField[];
  views?: TeableView[];
}

export interface TeableView {
  id: string;
  name: string;
  type: TeableViewType;
  description?: string | null;
  shareId?: string | null;
  enableShare?: boolean;
  filter?: Record<string, unknown> | null;
  sort?: Record<string, unknown> | null;
}

export interface TeableRecord {
  id: string;
  fields: Record<string, unknown>;
  createdTime?: string;
  lastModifiedTime?: string;
}

/** 记录列表响应（Teable 形态） */
export interface TeableRecordList {
  records: TeableRecord[];
  /** 部分版本返回的游标/总数 meta */
  cursor?: string | null;
  total?: number;
}

/** 过滤条件（Teable filter 约定，JSON 字符串下推） */
export interface TeableFilter {
  conjunction: 'and' | 'or';
  filterSet: Array<{ fieldId: string; operator: string; value?: unknown } | TeableFilter>;
}

/** 排序（Teable orderBy 约定） */
export interface TeableOrderBy {
  fieldId: string;
  order: 'asc' | 'desc';
}

/** 记录查询参数 */
export interface TeableRecordQuery {
  viewId?: string;
  filter?: TeableFilter;
  orderBy?: TeableOrderBy[];
  /** 字段投影：{字段名或ID: true} */
  projection?: Record<string, boolean>;
  search?: string;
  skip?: number;
  /** 默认 100，上限 1000 */
  take?: number;
  cursor?: string;
  fieldKeyType?: 'name' | 'id' | 'dbFieldName';
}

/** 集成状态 */
export interface TeableStatus {
  enabled: boolean;
  configured: boolean;
  apiUrl: string;
  reachable: boolean;
  error?: string;
}

// ── 集成状态 / Space ─────────────────────────────────────────────────

export function fetchTeableStatus() {
  return request<TeableStatus>({ url: '/teable/status', method: 'get' });
}

export function fetchTeableSpaces() {
  return request<TeableSpace[]>({ url: '/teable/space', method: 'get' });
}

// ── Base ─────────────────────────────────────────────────────────────

export function fetchTeableBases() {
  return request<TeableBase[]>({ url: '/teable/base', method: 'get' });
}

export function createTeableBase(data: { spaceId: string; name?: string }) {
  return request<TeableBase>({ url: '/teable/base', method: 'post', data });
}

export function fetchTeableBase(baseId: string) {
  return request<TeableBase>({ url: `/teable/base/${baseId}`, method: 'get' });
}

export function updateTeableBase(baseId: string, data: { name?: string }) {
  return request<TeableBase>({ url: `/teable/base/${baseId}`, method: 'patch', data });
}

export function deleteTeableBase(baseId: string) {
  return request({ url: `/teable/base/${baseId}`, method: 'delete' });
}

// ── Table ────────────────────────────────────────────────────────────

export function fetchTeableTables(baseId: string) {
  return request<TeableTable[]>({ url: `/teable/base/${baseId}/table`, method: 'get' });
}

export function createTeableTable(
  baseId: string,
  data: { name: string; fields?: Partial<TeableField>[]; views?: Partial<TeableView>[] }
) {
  return request<TeableTable>({ url: `/teable/base/${baseId}/table`, method: 'post', data });
}

export function fetchTeableTable(baseId: string, tableId: string) {
  return request<TeableTable>({ url: `/teable/base/${baseId}/table/${tableId}`, method: 'get' });
}

export function updateTeableTable(baseId: string, tableId: string, data: { name?: string; description?: string }) {
  return request<TeableTable>({ url: `/teable/base/${baseId}/table/${tableId}`, method: 'patch', data });
}

export function deleteTeableTable(baseId: string, tableId: string) {
  return request({ url: `/teable/base/${baseId}/table/${tableId}`, method: 'delete' });
}

export function duplicateTeableTable(baseId: string, tableId: string, data: { name?: string } = {}) {
  return request<TeableTable>({ url: `/teable/base/${baseId}/table/${tableId}/duplicate`, method: 'post', data });
}

// ── Field ────────────────────────────────────────────────────────────

export function fetchTeableFields(tableId: string) {
  return request<TeableField[]>({ url: `/teable/table/${tableId}/field`, method: 'get' });
}

export function createTeableField(
  tableId: string,
  data: { type: TeableFieldType; name: string; options?: Record<string, unknown> }
) {
  return request<TeableField>({ url: `/teable/table/${tableId}/field`, method: 'post', data });
}

export function updateTeableField(
  tableId: string,
  fieldId: string,
  data: { name?: string; description?: string; options?: Record<string, unknown> }
) {
  return request<TeableField>({ url: `/teable/table/${tableId}/field/${fieldId}`, method: 'patch', data });
}

export function deleteTeableField(tableId: string, fieldId: string) {
  return request({ url: `/teable/table/${tableId}/field/${fieldId}`, method: 'delete' });
}

// ── Record ───────────────────────────────────────────────────────────

/** 记录分页查询：filter/orderBy/projection 序列化为 JSON 字符串下推 Teable */
export function fetchTeableRecords(tableId: string, query: TeableRecordQuery = {}) {
  const params: Record<string, string | number> = {};
  if (query.viewId) params.viewId = query.viewId;
  if (query.filter) params.filter = JSON.stringify(query.filter);
  if (query.orderBy) params.orderBy = JSON.stringify(query.orderBy);
  if (query.projection) params.projection = JSON.stringify(query.projection);
  if (query.search) params.search = query.search;
  if (query.skip !== undefined) params.skip = query.skip;
  if (query.take !== undefined) params.take = query.take;
  if (query.cursor) params.cursor = query.cursor;
  if (query.fieldKeyType) params.fieldKeyType = query.fieldKeyType;
  return request<TeableRecordList>({ url: `/teable/table/${tableId}/record`, method: 'get', params });
}

export function fetchTeableRecord(tableId: string, recordId: string) {
  return request<TeableRecord>({ url: `/teable/table/${tableId}/record/${recordId}`, method: 'get' });
}

/** 创建记录：Teable 约定 {records:[{fields}]}，支持 typecast 自动类型转换 */
export function createTeableRecords(
  tableId: string,
  records: Array<{ fields: Record<string, unknown> }>,
  typecast = true
) {
  return request<TeableRecord[]>({
    url: `/teable/table/${tableId}/record`,
    method: 'post',
    data: { records, typecast }
  });
}

export function updateTeableRecord(tableId: string, recordId: string, fields: Record<string, unknown>) {
  return request<TeableRecord>({
    url: `/teable/table/${tableId}/record/${recordId}`,
    method: 'patch',
    data: { fields, typecast: true }
  });
}

export function batchUpdateTeableRecords(
  tableId: string,
  records: Array<{ id: string; fields: Record<string, unknown> }>,
  typecast = true
) {
  return request<TeableRecord[]>({
    url: `/teable/table/${tableId}/record`,
    method: 'patch',
    data: { records, typecast }
  });
}

export function deleteTeableRecord(tableId: string, recordId: string) {
  return request({ url: `/teable/table/${tableId}/record/${recordId}`, method: 'delete' });
}

export function batchDeleteTeableRecords(tableId: string, recordIds: string[]) {
  return request({
    url: `/teable/table/${tableId}/record`,
    method: 'delete',
    params: { recordIds: recordIds.join(',') }
  });
}

// ── View ─────────────────────────────────────────────────────────────

export function fetchTeableViews(tableId: string) {
  return request<TeableView[]>({ url: `/teable/table/${tableId}/view`, method: 'get' });
}

export function createTeableView(tableId: string, data: { name: string; type: TeableViewType }) {
  return request<TeableView>({ url: `/teable/table/${tableId}/view`, method: 'post', data });
}

export function deleteTeableView(tableId: string, viewId: string) {
  return request({ url: `/teable/table/${tableId}/view/${viewId}`, method: 'delete' });
}

// ── Share（shareId 能力凭证；OA token 不进第三方 URL） ────────────────

export function enableTeableShare(tableId: string, viewId: string, data: { password?: string } = {}) {
  return request<TeableView>({ url: `/teable/table/${tableId}/view/${viewId}/enable-share`, method: 'post', data });
}

export function disableTeableShare(tableId: string, viewId: string) {
  return request<TeableView>({ url: `/teable/table/${tableId}/view/${viewId}/disable-share`, method: 'post' });
}

export function refreshTeableShareId(tableId: string, viewId: string) {
  return request<TeableView>({ url: `/teable/table/${tableId}/view/${viewId}/refresh-share-id`, method: 'post' });
}

export function updateTeableShareMeta(tableId: string, viewId: string, data: Record<string, unknown>) {
  return request<TeableView>({ url: `/teable/table/${tableId}/view/${viewId}/share-meta`, method: 'put', data });
}

/**
 * 构造 Teable 分享页 URL（iframe 嵌入用）。
 * 分享页 /share/[shareId]/view 设了 CSP frame-ancestors *，允许跨域 iframe；
 * grid/kanban/gallery/form/calendar 共用 /view 路由，按 view.type 自动切换。
 * 不含任何 OA 凭据——shareId 本身即能力凭证（可设密码、可刷新作废）。
 */
export function buildTeableShareUrl(teableOrigin: string, shareId: string): string {
  return `${teableOrigin.replace(/\/$/, '')}/share/${shareId}/view`;
}
