/**
 * 消息通知 API - Notification API
 *
 * 后端接口对齐:
 * - 站内信/消息通知: /admin/oanotice/* (FlowEngine SysNoticeController)
 * - 系统公告管理: /system/notice/* (RuoYi 标准)
 * - 通知选项: /notice/options/* (SysNoticeOptionsController)
 *
 * 技术栈: Vue 3 Composition API + TypeScript
 */
import { request } from '@/service/request';

// ==================== 类型定义 ====================

/** 通知公告实体（RuoYi 标准 sys_notice） */
export interface SysNotice {
  id?: number;
  title?: string;
  content?: string;
  noticeType?: string;
  status?: string;
  publishUserId?: number;
  publishUserName?: string;
  publishTime?: string;
  expireTime?: string;
  targetType?: string;
  targetIds?: string;
  targetNames?: string;
  attachments?: string;
  remark?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
}

/** 通知查询参数 */
export interface NoticeQuery {
  keyword?: string;
  noticeType?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 通知中心消息查询参数（对齐后端 NoticeRequest） */
export interface MessageQuery {
  content?: string;
  readFlag?: '0' | '1' | '';
  moduleCode?: string;
  functionCode?: string;
  optionType?: string;
  pageNo?: number;
  pageSize?: number;
  beginCreateDate?: string;
  endCreateDate?: string;
}

/** 通知中心消息实体（对齐后端 fe_oa_notice + JOIN 字段） */
export interface SysMessage {
  id?: number;
  content?: string;
  moduleCode?: string;
  functionCode?: string;
  readFlag?: string;
  readDate?: string;
  contentUrl?: string;
  appContentUrl?: string;
  userId?: string;
  toUserId?: string;
  userName?: string;
  userPhoto?: string;
  toUserName?: string;
  moduleName?: string;
  functionName?: string;
  createDate?: string;
  createBy?: string;
  createTime?: string;
  isDelete?: string;
  isRiCheng?: string;
}

/** 消息列表响应 */
export interface MessageListResponse {
  data: SysMessage[];
  totalCount: number;
}

/** 未读统计响应 */
export interface MessageUnreadStatistics {
  totalCount?: number;
  systemCount?: number;
  flowCount?: number;
  taskCount?: number;
  meetingCount?: number;
  newsCount?: number;
}

/** 未读总数响应（对齐后端 findUnReadTotal） */
export interface UnReadTotalResponse {
  count: number;
  idList: number[];
}

// ==================== 字段映射工具 ====================

/**
 * 20261121-chenweihua：历史消息跳转地址归一化。
 * 旧后端写入的是不存在的路由 /workflow/workflow/mine/detail/{instId}（点击 404），
 * 这里统一替换为真实路由 /workflow/form-detail/{instId}/（definitionId 可空但必须保留尾斜杠），
 * 让存量消息也能点开流程详情；其他地址原样返回。
 */
function normalizeContentUrl(url: string): string {
  const m = /^\/workflow\/workflow\/mine\/detail\/([^/?#]+)/.exec(url);
  return m ? `/workflow/form-detail/${m[1]}/` : url;
}

/**
 * 将后端 Map<String, Object> 映射为前端 SysMessage
 * 处理字段名差异（驼峰/下划线兼容）
 */
function mapMessageItem(item: Record<string, any>): SysMessage {
  return {
    ...item,
    id: Number(item.id) || undefined,
    // 20261121-chenweihua：PG JDBC 返回 map 时键全小写（read_flag/username/...），
    // 之前只认驼峰/下划线 → readFlag 恒为 '0'、发送人落回"系统消息"；这里补全小写键兼容。
    readFlag: String(item.readFlag ?? item.read_flag ?? '0'),
    userName: item.userName || item.user_name || item.username || '系统消息',
    userPhoto: item.userPhoto || item.user_photo || item.userphoto || '',
    moduleName: item.moduleName || item.module_name || item.modulename || '',
    functionName: item.functionName || item.function_name || item.functionname || '',
    createDate: item.createDate || item.create_date || item.createTime || item.create_time || '',
    contentUrl: normalizeContentUrl(item.contentUrl || item.content_url || item.contenturl || ''),
    appContentUrl: item.appContentUrl || item.app_content_url || item.appcontenturl || '',
    isDelete: String(item.isDelete ?? item.is_delete ?? '0'),
    isRiCheng: String(item.isRiCheng ?? item.is_ri_cheng ?? 'false')
  };
}

/**
 * 将后端列表响应映射为标准 MessageListResponse
 */
function mapMessageListResponse(raw: any): MessageListResponse {
  const payload = raw?.data ?? raw ?? [];
  // 20261121-chenweihua：findPcTotalNoticeList 后端改为返回 {data: 当前页记录, totalCount: 总数}，
  // request 解包后 raw 即该对象、payload=raw.data=数组；totalCount 需从 raw.totalCount 兜底取。
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.records)
        ? payload.records
        : [];
  return {
    data: list.map(mapMessageItem),
    totalCount: Number(payload?.totalCount ?? payload?.total ?? raw?.totalCount ?? raw?.total ?? list.length ?? 0)
  };
}

// ==================== 系统公告 API（RuoYi 标准 CRUD） ====================

export function fetchNoticeList(params?: NoticeQuery) {
  return request<SysNotice[]>({
    url: '/system/notice/list',
    method: 'get',
    params
  });
}

export function fetchNoticeDetail(id: number) {
  return request<SysNotice>({
    url: `/system/notice/${id}`,
    method: 'get'
  });
}

export function saveNotice(data: SysNotice) {
  return request<number>({
    url: '/system/notice',
    method: data.id ? 'put' : 'post',
    data
  });
}

export function deleteNotice(id: number) {
  return request<void>({
    url: `/system/notice/${id}`,
    method: 'delete'
  });
}

export function publishNotice(id: number) {
  return request<void>({
    url: `/system/notice/${id}/publish`,
    method: 'put'
  });
}

export function withdrawNotice(id: number) {
  return request<void>({
    url: `/system/notice/${id}/withdraw`,
    method: 'put'
  });
}

export function fetchNoticeStatistics() {
  return request<{
    totalCount?: number;
    draftCount?: number;
    publishedCount?: number;
    withdrawnCount?: number;
  }>({
    url: '/system/notice/statistics',
    method: 'get'
  });
}

export function batchDeleteNotice(ids: number[]) {
  return request<void>({
    url: '/system/notice/batch',
    method: 'delete',
    data: ids
  });
}

// ==================== 站内信/消息通知 API（/admin/oanotice/*） ====================

/**
 * 查询 PC 首页消息列表（对齐后端 findPcTotalNoticeList）
 * @param params 查询参数（optionType 默认 '1' = PC）
 */
export async function fetchMessageList(params?: MessageQuery) {
  const response = await request<any[]>({
    url: '/admin/oanotice/findPcTotalNoticeList',
    method: 'post',
    data: {
      optionType: '1',
      readFlag: params?.readFlag || '',
      moduleCode: params?.moduleCode || '',
      functionCode: params?.functionCode || '',
      content: params?.content || '',
      pageNo: params?.pageNo || 1,
      pageSize: params?.pageSize || 10
    }
  });
  return {
    ...response,
    data: mapMessageListResponse(response)
  };
}

/**
 * 按模块/功能查询消息列表（对齐后端 findNoticeList）
 */
export async function fetchNoticeListByModule(params?: MessageQuery) {
  const response = await request<any[]>({
    url: '/admin/oanotice/findNoticeList',
    method: 'post',
    data: {
      optionType: params?.optionType || '1',
      moduleCode: params?.moduleCode || '',
      functionCode: params?.functionCode || '',
      readFlag: params?.readFlag || '',
      content: params?.content || '',
      pageNo: params?.pageNo || 1,
      pageSize: params?.pageSize || 10
    }
  });
  return {
    ...response,
    data: mapMessageListResponse(response)
  };
}

/**
 * 单条标记已读（对齐后端 readNotice）
 *
 * 20261017-chenweihua：新增 silent 参数 —— websocket/sse 在通知弹窗点击后
 * 是「后台静默标已读」，失败不该弹全局错误提示打扰用户；
 * 通知中心页面等需要感知失败场景的调用方不传（默认 false），行为与原来完全一致。
 */
export async function markMessageAsRead(id: number, silent = false) {
  return request<void>({
    url: '/admin/oanotice/readNotice',
    method: 'post',
    params: { id: String(id) },
    skipGlobalError: silent
  });
}

/**
 * 全部标记已读（对齐后端 markAllAsRead）
 */
export async function markAllMessageAsRead() {
  return request<void>({
    url: '/admin/oanotice/markAllAsRead',
    method: 'post'
  });
}

/**
 * 查询总未读数（对齐后端 findUnReadCount）
 * 返回纯数字
 */
export async function fetchMessageStatistics() {
  const response = await request<number>({
    url: '/admin/oanotice/findUnReadCount',
    method: 'get'
  });
  const count = Number(response.data) || 0;
  return {
    ...response,
    data: { totalCount: count } as MessageUnreadStatistics
  };
}

/**
 * 查询未读总数 + 未读ID列表（对齐后端 findUnReadTotal）
 */
export async function fetchUnReadTotal() {
  return request<UnReadTotalResponse>({
    url: '/admin/oanotice/findUnReadTotal',
    method: 'get'
  });
}

/**
 * 按模块查未读数列表（对齐后端 findUnreadCountList）
 */
export async function fetchUnreadCountList(optionType: string = '1') {
  return request<any[]>({
    url: '/admin/oanotice/findUnreadCountList',
    method: 'post',
    data: { optionType }
  });
}

/**
 * 查询系统消息列表（对齐后端 findSystemNoticeList）
 */
export async function fetchSystemNoticeList(optionType: string = '1') {
  return request<any[]>({
    url: '/admin/oanotice/findSystemNoticeList',
    method: 'post',
    data: { optionType }
  });
}

/**
 * 组合查询消息（对齐后端 findNoticeAssemblyList）
 */
export async function fetchNoticeAssemblyList(params?: MessageQuery) {
  return request<any[]>({
    url: '/admin/oanotice/findNoticeAssemblyList',
    method: 'post',
    data: {
      moduleCode: params?.moduleCode || '',
      functionCode: params?.functionCode || '',
      readFlag: params?.readFlag || '',
      content: params?.content || ''
    }
  });
}

/**
 * 查询 App 首页消息列表（对齐后端 findTotalNoticeList）
 */
export async function fetchTotalNoticeList(optionType: string = '2') {
  return request<any[]>({
    url: '/admin/oanotice/findTotalNoticeList',
    method: 'post',
    data: { optionType }
  });
}

/**
 * 获取未读消息计数（兼容旧调用方式）
 */
export async function fetchUnreadMessageCount() {
  const response = await fetchMessageStatistics();
  return {
    ...response,
    data: Number(response.data?.totalCount ?? 0)
  };
}
