/**
 * 会议模块 API 服务
 * Meeting 模块
 *
 * 20261117-chenweihua：后端统一到 flowengine-admin 的唯一会议实现（方案 A）后重写。
 * 旧实现打的是 /admin/oameeting/*（后端无此映射），现全部改到：
 *   - 会议：/fe/oameeting/meeting/*
 *   - 会议室：/fe/oameeting/room/*
 *
 * 响应约定：全站 request 是 createFlatRequest（@sa/axios），
 * 返回 { data, error }，业务失败会 re-throw，调用方用 try/catch 即可。
 * 分页接口的 data 是 { records, total }（transform 已拆到内层 data）。
 */
import { request } from '@/service/request';
import type {
  MeetingAgenda,
  MeetingDept,
  MeetingDeptPerson,
  MeetingDetail,
  MeetingListQuery,
  MeetingLog,
  MeetingMinutes,
  MeetingPerson,
  MeetingRoom,
  MeetingRoomQuery,
  MeetingSaveRequest,
  MinutesSaveRequest
} from './types';

/** 会议接口前缀 */
const MEETING = '/fe/oameeting/meeting';
/** 会议室接口前缀 */
const ROOM = '/fe/oameeting/room';

/** flat request 的返回形态 */
type Flat<T> = Promise<{ data: T | null; error: unknown }>;

/** 分页结果 */
export interface PageResult<T> {
  records: T[];
  total: number;
  current?: number;
  size?: number;
}

/** ========== 会议管理接口 ========== */

/**
 * 获取会议列表（分页）
 */
export function fetchMeetingList(params: MeetingListQuery): Flat<PageResult<MeetingDetail>> {
  return request<PageResult<MeetingDetail>>({
    url: `${MEETING}/findMeetingBy`,
    method: 'post',
    data: params
  });
}

/**
 * 获取会议详情
 */
export function fetchMeetingDetail(id: string): Flat<MeetingDetail> {
  return request<MeetingDetail>({
    url: `${MEETING}/MeetingDetails`,
    method: 'post',
    data: { id }
  });
}

/**
 * 保存会议
 */
export function saveMeeting(data: MeetingSaveRequest): Flat<unknown> {
  return request({
    url: `${MEETING}/addMeeting`,
    method: 'post',
    data
  });
}

/**
 * 删除会议
 */
export function deleteMeeting(id: string): Flat<unknown> {
  return request({
    url: `${MEETING}/delMeeting`,
    method: 'post',
    data: { id }
  });
}

/**
 * 取消会议（状态置为已取消，不物理删除）
 */
export function cancelMeeting(id: string): Flat<unknown> {
  return request({
    url: `${MEETING}/cancelMeeting`,
    method: 'post',
    data: { id }
  });
}

/**
 * 获取会议统计数据
 */
export function fetchMeetingCount(params?: object): Flat<Array<{ status: string; count: number }>> {
  return request<Array<{ status: string; count: number }>>({
    url: `${MEETING}/findMeetingCount`,
    method: 'post',
    data: params || {}
  });
}

/** ========== 会议参与人接口 ========== */

/**
 * 获取会议参与人列表
 */
export function fetchMeetingPerson(meetingId: string): Flat<MeetingPerson[]> {
  return request<MeetingPerson[]>({
    url: `${MEETING}/findMeetingPerson`,
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 会议签到
 */
export function meetingSignIn(meetingId: string): Flat<unknown> {
  return request({
    url: `${MEETING}/onMeetingSignIn`,
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 会议报名
 */
export function meetingSignup(params: { meetingId: string; memo?: string }): Flat<unknown> {
  return request({
    url: `${MEETING}/meetingSignup`,
    method: 'post',
    data: params
  });
}

/** ========== 会议部门接口 ========== */

/**
 * 获取会议参与部门列表
 */
export function fetchMeetingDept(meetingId: string): Flat<MeetingDept[]> {
  return request<MeetingDept[]>({
    url: `${MEETING}/findMeetingDept`,
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 获取会议部门人员列表
 */
export function fetchMeetingDeptPerson(meetingId: string): Flat<MeetingDeptPerson[]> {
  return request<MeetingDeptPerson[]>({
    url: `${MEETING}/findMeetingDeptPerson`,
    method: 'post',
    data: { meetingId }
  });
}

/** ========== 会议议程接口 ========== */

/**
 * 获取会议议程列表
 */
export function fetchMeetingAgenda(meetingId: string): Flat<MeetingAgenda[]> {
  return request<MeetingAgenda[]>({
    url: `${MEETING}/findMeetingAgenda`,
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 删除会议议程
 */
export function deleteMeetingAgenda(id: string): Flat<unknown> {
  return request({
    url: `${MEETING}/delMeetingAgenda`,
    method: 'post',
    data: { id }
  });
}

/** ========== 催办接口 ========== */

/**
 * 催办部门
 */
export function callDept(params: {
  meetingId: string;
  deptIds: string[];
  contentUrl: string;
  appContentUrl: string;
}): Flat<unknown> {
  return request({
    url: `${MEETING}/callDept`,
    method: 'post',
    data: { ...params, deptIds: params.deptIds.map(id => Number(id)) }
  });
}

/**
 * 催办人员
 */
export function callPerson(params: {
  meetingId: string;
  userIds: string[];
  contentUrl: string;
  appContentUrl: string;
}): Flat<unknown> {
  return request({
    url: `${MEETING}/callPerson`,
    method: 'post',
    data: { ...params, userIds: params.userIds.map(id => Number(id)) }
  });
}

/** ========== 会议纪要接口 ========== */

/**
 * 获取会议纪要列表
 */
export function fetchMeetingMinutes(meetingId: string): Flat<MeetingMinutes[]> {
  return request<MeetingMinutes[]>({
    url: `${MEETING}/findMeetingMinutes`,
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 保存会议纪要
 */
export function saveMeetingMinutes(params: {
  minutes: MinutesSaveRequest;
  agendaList?: MinutesSaveRequest['agendaList'];
}): Flat<unknown> {
  return request({
    url: `${MEETING}/addMeetingMinutes`,
    method: 'post',
    // MinutesSaveDTO 的议程列表就在根对象上（agendaList），不是单独一层
    data: { ...params.minutes, agendaList: params.agendaList ?? params.minutes.agendaList }
  });
}

/** ========== 会议室接口 ========== */

/**
 * 获取会议室列表（分页）
 */
export function fetchMeetingRoomList(params?: MeetingRoomQuery): Flat<PageResult<MeetingRoom>> {
  return request<PageResult<MeetingRoom>>({
    url: `${ROOM}/getMeetingRoomList`,
    method: 'post',
    data: params || {}
  });
}

/**
 * 获取会议室下拉列表
 */
export function fetchMeetingRoomSelectList(): Flat<MeetingRoom[]> {
  return request<MeetingRoom[]>({
    url: `${ROOM}/getRoomList`,
    method: 'post',
    data: {}
  });
}

/**
 * 保存会议室
 */
export function saveMeetingRoom(data: Partial<MeetingRoom>): Flat<unknown> {
  return request({
    url: `${ROOM}/addMeetingRoom`,
    method: 'post',
    data
  });
}

/**
 * 删除会议室
 */
export function deleteMeetingRoom(id: string): Flat<unknown> {
  return request({
    url: `${ROOM}/delMeetingRoom`,
    method: 'post',
    data: { id }
  });
}

/**
 * 获取会议室详情
 */
export function fetchMeetingRoomDetail(id: string): Flat<MeetingRoom> {
  return request<MeetingRoom>({
    url: `${ROOM}/getMeetingRoomDetail`,
    method: 'post',
    data: { id }
  });
}

/**
 * 获取会议室使用情况列表
 *
 * 后端返回的是占用投影：{ id, name(会议标题), address("开始 ~ 结束") }
 */
export function fetchMeetingRoomUsageList(params: { roomId: string }): Flat<
  Array<{
    id: string;
    name?: string;
    address?: string;
  }>
> {
  return request({
    url: `${ROOM}/getMeetingRoomUsageList`,
    method: 'post',
    data: params
  });
}

/** ========== 会议日志接口 ========== */

/**
 * 获取会议操作日志（分页）
 */
export function fetchMeetingLog(params: {
  tableId: string;
  pageNo?: number;
  pageSize?: number;
}): Flat<PageResult<MeetingLog>> {
  return request<PageResult<MeetingLog>>({
    url: `${MEETING}/Loglist`,
    method: 'post',
    data: params
  });
}

/** ========== 文件上传接口 ========== */

/**
 * 上传会议文件
 *
 * 全站统一上传入口 POST /admin/file_upload/direct，
 * 返回 [{ id, fileName, fileSize, fileType, fileHref }]，fileHref 即相对访问路径。
 */
export async function uploadMeetingFile(file: File): Flat<{
  name: string;
  url: string;
  relativeUrl: string;
}> {
  const formData = new FormData();
  formData.append('upfile', file);
  formData.append('type', 'meeting');

  const res = await request<Array<{ fileName?: string; fileHref?: string }>>({
    url: '/admin/file_upload/direct',
    method: 'post',
    data: formData
  });

  const item = res.data?.[0];
  return {
    ...res,
    data: item ? { name: item.fileName || file.name, url: item.fileHref || '', relativeUrl: item.fileHref || '' } : null
  };
}

/** ========== 字典接口 ========== */

/** 字典项统一形态 */
export interface DictOption {
  label: string;
  value: string;
}

/**
 * 按字典类型取字典项（GET /system/dict/data/type/{dictType}）
 */
async function fetchDictByType(dictType: string): Flat<DictOption[]> {
  const res = await request<Array<{ dictLabel?: string; dictValue?: string }>>({
    url: `/system/dict/data/type/${dictType}`,
    method: 'get'
  });

  return {
    ...res,
    data: (res.data ?? []).map(item => ({ label: item.dictLabel || '', value: item.dictValue || '' }))
  };
}

/**
 * 获取会议类型字典
 */
export function fetchMeetingTypeDict(): Flat<DictOption[]> {
  return fetchDictByType('oa_meeting_type');
}

/**
 * 获取会议室类型字典
 */
export function fetchMeetingRoomTypeDict(): Flat<DictOption[]> {
  return fetchDictByType('oa_meeting_room_type');
}

/**
 * 获取字典数据
 */
export function fetchDictData(type: string): Flat<DictOption[]> {
  return fetchDictByType(type);
}

/** ========== 公司/部门接口 ========== */

/** 部门树选项节点（同时带 title/value 与 label/key，兼容 NSelect 与 NTreeSelect） */
export interface DeptTreeNode {
  value: number;
  title: string;
  label: string;
  key: number;
  children?: DeptTreeNode[];
}

/** 后端部门树节点 */
interface SysDeptNode {
  deptId?: number;
  deptName?: string;
  children?: SysDeptNode[];
}

/** 把后端部门树映射成 NSelect 用的 { value, title, children } */
function mapDeptTree(nodes: SysDeptNode[]): DeptTreeNode[] {
  return nodes.map(node => {
    const title = node.deptName || '';
    return {
      value: node.deptId as number,
      title,
      label: title,
      key: node.deptId as number,
      children: node.children?.length ? mapDeptTree(node.children) : undefined
    };
  });
}

/**
 * 获取公司部门树（GET /system/dept/tree）
 * 20261118 部门去重：原 /fe/admin/sys/dept/tree 已迁至 system 模块
 */
async function fetchCompanyTree(): Flat<DeptTreeNode[]> {
  const res = await request<SysDeptNode[]>({
    url: '/system/dept/tree',
    method: 'get'
  });

  return { ...res, data: mapDeptTree(res.data ?? []) };
}

export { fetchCompanyTree };

/** ========== 会议分享接口 ========== */

/**
 * 分享会议
 */
export function shareMeeting(params: {
  meetingId: string;
  userIds: number[];
  shareType: string;
  contentUrl: string;
  appContentUrl: string;
}): Flat<unknown> {
  return request({
    url: `${MEETING}/shareMeeting`,
    method: 'post',
    data: params
  });
}

/** ========== 单位报名接口 ========== */

/**
 * 单位报名
 */
export function deptSignup(params: {
  meetingId: string;
  deptId: number;
  memo: string;
  userIds: string[];
  contentUrl: string;
  appContentUrl: string;
}): Flat<unknown> {
  return request({
    url: `${MEETING}/deptSignup`,
    method: 'post',
    data: { ...params, userIds: params.userIds.map(id => Number(id)) }
  });
}

/**
 * 个人报名
 */
export function singleSignup(params: { meetingId: string; memo: string; joinFlag: string }): Flat<unknown> {
  return request({
    url: `${MEETING}/singleSignup`,
    method: 'post',
    data: params
  });
}
