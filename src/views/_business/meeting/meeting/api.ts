/**
 * 会议模块 API 服务
 * Meeting 模块
 *
 * 基于现有项目 API 进行扩展
 */
import { request } from '@/service/request';
import type { ApiResult } from '@/types/api/project';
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
  MeetingStatistics,
  MinutesSaveRequest
} from './types';

/** ========== 会议管理接口 ========== */

/**
 * 获取会议列表
 */
export function fetchMeetingList(params: MeetingListQuery): Promise<ApiResult<MeetingDetail[]>> {
  return request({
    url: '/admin/oameeting/findMeetingBy',
    method: 'post',
    data: params
  });
}

/**
 * 获取会议详情
 */
export function fetchMeetingDetail(id: string): Promise<ApiResult<MeetingDetail>> {
  return request({
    url: '/admin/oameeting/MeetingDetails',
    method: 'post',
    data: { id }
  });
}

/**
 * 保存会议
 */
export function saveMeeting(data: MeetingSaveRequest): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/addMeeting',
    method: 'post',
    data
  });
}

/**
 * 删除会议
 */
export function deleteMeeting(id: string): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/delMeeting',
    method: 'post',
    data: { id }
  });
}

/**
 * 获取会议统计数据
 */
export function fetchMeetingCount(params?: object): Promise<ApiResult<Array<{ status: string; count: number }>>> {
  return request({
    url: '/admin/oameeting/findMeetingCount',
    method: 'post',
    data: params || {}
  });
}

/** ========== 会议参与人接口 ========== */

/**
 * 获取会议参与人列表
 */
export function fetchMeetingPerson(meetingId: string): Promise<ApiResult<MeetingPerson[]>> {
  return request({
    url: '/admin/oameeting/findMeetingPerson',
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 会议签到
 */
export function meetingSignIn(meetingId: string): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/onMeetingSignIn',
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 会议报名
 */
export function meetingSignup(params: { meetingId: string; memo?: string }): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/meetingSignup',
    method: 'post',
    data: params
  });
}

/** ========== 会议部门接口 ========== */

/**
 * 获取会议参与部门列表
 */
export function fetchMeetingDept(meetingId: string): Promise<ApiResult<MeetingDept[]>> {
  return request({
    url: '/admin/oameeting/findMeetingDept',
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 获取会议部门人员列表
 */
export function fetchMeetingDeptPerson(meetingId: string): Promise<ApiResult<MeetingDeptPerson[]>> {
  return request({
    url: '/admin/oameeting/findMeetingDeptPerson',
    method: 'post',
    data: { meetingId }
  });
}

/** ========== 会议议程接口 ========== */

/**
 * 获取会议议程列表
 */
export function fetchMeetingAgenda(meetingId: string): Promise<ApiResult<MeetingAgenda[]>> {
  return request({
    url: '/admin/oameeting/findMeetingAgenda',
    method: 'post',
    data: { meetingId }
  });
}

/**
 * 删除会议议程
 */
export function deleteMeetingAgenda(id: string): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/delMeetingAgenda',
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
}): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/callDept',
    method: 'post',
    data: params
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
}): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/callPerson',
    method: 'post',
    data: params
  });
}

/** ========== 会议纪要接口 ========== */

/**
 * 获取会议纪要列表
 */
export function fetchMeetingMinutes(meetingId: string): Promise<ApiResult<MeetingMinutes[]>> {
  return request({
    url: '/admin/oameeting/findMeetingMinutes',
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
}): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/addMeetingMinutes',
    method: 'post',
    data: params
  });
}

/** ========== 会议室接口 ========== */

/**
 * 获取会议室列表
 */
export function fetchMeetingRoomList(params?: MeetingRoomQuery): Promise<ApiResult<MeetingRoom[]>> {
  return request({
    url: '/admin/oameeting/getMeetingRoomList',
    method: 'post',
    data: params || {}
  });
}

/**
 * 获取会议室下拉列表
 */
export function fetchMeetingRoomSelectList(): Promise<ApiResult<MeetingRoom[]>> {
  return request({
    url: '/admin/oameeting/getRoomList',
    method: 'post',
    data: {}
  });
}

/**
 * 保存会议室
 */
export function saveMeetingRoom(data: Partial<MeetingRoom>): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/addMeetingRoom',
    method: 'post',
    data
  });
}

/**
 * 删除会议室
 */
export function deleteMeetingRoom(id: string): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/delMeetingRoom',
    method: 'post',
    data: { id }
  });
}

/**
 * 获取会议室使用情况列表
 */
export function fetchMeetingRoomUsageList(params: { roomId: string }): Promise<
  ApiResult<
    Array<{
      meeting: MeetingDetail;
    }>
  >
> {
  return request({
    url: '/admin/oameeting/getMeetingRoomUsageList',
    method: 'post',
    data: params
  });
}

/** ========== 会议日志接口 ========== */

/**
 * 获取会议操作日志
 */
export function fetchMeetingLog(params: {
  tableId: string;
  pageNo?: number;
  pageSize?: number;
}): Promise<ApiResult<MeetingLog[]>> {
  return request({
    url: '/admin/oameeting/Loglist',
    method: 'post',
    data: params
  });
}

/** ========== 文件上传接口 ========== */

/**
 * 上传会议文件
 */
export function uploadMeetingFile(file: File): Promise<
  ApiResult<{
    name: string;
    url: string;
    relativeUrl: string;
  }>
> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('direName', 'meeting');

  return request({
    url: '/admin/FileUploadServer/uploadFile',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
}

/**
 * 删除上传文件
 */
export function deleteUploadedFile(delFileUrl: string): Promise<ApiResult<void>> {
  return request({
    url: '/admin/FileUploadServer/deleteFile',
    method: 'post',
    data: { delFileUrl }
  });
}

/** ========== 字典接口 ========== */

/**
 * 获取会议类型字典
 */
export function fetchMeetingTypeDict(): Promise<ApiResult<Array<{ label: string; value: string }>>> {
  return request({
    url: '/admin/oaproject/selectData',
    method: 'post',
    data: { name: 'oa_meeting_type' }
  });
}

/**
 * 获取会议室类型字典
 */
export function fetchMeetingRoomTypeDict(): Promise<ApiResult<Array<{ label: string; value: string }>>> {
  return request({
    url: '/admin/oaproject/selectData',
    method: 'post',
    data: { name: 'oa_meeting_room_type' }
  });
}

/**
 * 获取字典数据
 */
export function fetchDictData(type: string): Promise<ApiResult<Array<{ label: string; value: string }>>> {
  return request({
    url: '/admin/oaproject/selectData',
    method: 'post',
    data: { name: type }
  });
}

/** ========== 公司/部门接口 ========== */

/**
 * 获取公司部门树
 */
export function fetchCompanyTree(): Promise<
  ApiResult<
    Array<{
      key: string;
      value: string;
      title: string;
      children?: any[];
    }>
  >
> {
  return request({
    url: '/admin/user/getOfficeTreeData',
    method: 'post',
    data: {}
  });
}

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
}): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/shareMeeting',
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
}): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/deptSignup',
    method: 'post',
    data: params
  });
}

/**
 * 个人报名
 */
export function singleSignup(params: { meetingId: string; memo: string; joinFlag: string }): Promise<ApiResult<void>> {
  return request({
    url: '/admin/oameeting/singleSignup',
    method: 'post',
    data: params
  });
}
