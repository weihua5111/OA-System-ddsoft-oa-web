/**
 * OA模块 API 接口
 * @author chenweihua
 * @version 1.0.0
 */
import { request } from '@/service/request';

// ============================================================
// 任务管理 API
// ============================================================

/** 任务状态枚举 */
export type TaskStatus = 0 | 1 | 2 | 3 | 4 | 5 | 9;

/** 优先级别 */
export type Priority = 1 | 2 | 3 | 4 | 5;

/** 紧急程度 */
export type EmergencyLevel = 'normal' | 'urgent' | 'critical';

/** 任务查询参数 */
export interface TaskQuery {
  title?: string;
  status?: TaskStatus;
  priority?: Priority;
  joinType?: string;
  searchUsers?: string[];
  nodeId?: string;
  projectId?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 任务数据 */
export interface Task {
  id: string;
  title: string;
  taskNo: string;
  comment: string;
  memo: string;
  status: TaskStatus;
  priority: Priority;
  emergenry: EmergencyLevel;
  type: string;
  workHour: number;
  startDate: string;
  deadline: string;
  color: string;
  label: string;
  commentType: boolean;
  isTask: boolean;
  readFlag: string;
  createBy: string;
  createTime: string;
  executor: TaskMember;
  operator: TaskMember;
  parent: { id: string; title: string };
  project: { id: string; name: string };
  projectStage: { id: string; stageName: string };
  workNode: { nodeId: string; fullName: string };
  oaTaskTeamWorkerList: TaskWorker[];
  oaTaskTargetList: TaskTarget[];
  dataFileList: FileInfo[];
}

/** 任务成员 */
export interface TaskMember {
  id: string;
  name: string;
  photo: string;
}

/** 任务成员关系 */
export interface TaskWorker {
  id: string;
  type: number;
  teamWorker: TaskMember;
}

/** 任务目标 */
export interface TaskTarget {
  id: string;
  target: string;
  stageName: string;
  oaTaskTargetResultList: TaskTargetResult[];
}

/** 任务目标结果 */
export interface TaskTargetResult {
  id: string;
  value: string;
}

/** 文件信息 */
export interface FileInfo {
  id: string;
  fileName: string;
  filePath: string;
}

/** 任务列表响应 */
export interface TaskListResp {
  list: Task[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 任务标签统计 */
export interface TaskCountStat {
  countAll: number;
  countUnAssign: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countPause: number;
  countFinished: number;
}

/** 任务创建DTO */
export interface TaskCreateDTO {
  title: string;
  comment?: string;
  memo?: string;
  priority?: Priority;
  emergenry?: EmergencyLevel;
  type?: string;
  workHour?: number;
  startDate?: string;
  deadline?: string;
  executorId?: string;
  operatorId?: string;
  projectId?: string;
  projectStageId?: string;
  parentId?: string;
  nodeId?: string;
  label?: string;
  color?: string;
  commentType?: boolean;
  isTask?: boolean;
}

/** 获取任务列表 */
export function fetchTaskList(params?: TaskQuery) {
  return request<TaskListResp>({
    url: '/oa/task/list',
    method: 'get',
    params: { pageNo: 1, pageSize: 20, ...params }
  });
}

/** 获取任务详情 */
export function fetchTaskDetail(id: string) {
  return request<Task>({ url: `/oa/task/detail/${id}`, method: 'get' });
}

/** 创建任务 */
export function fetchTaskCreate(data: TaskCreateDTO) {
  return request<string>({ url: '/oa/task/create', method: 'post', data });
}

/** 更新任务 */
export function fetchTaskUpdate(id: string, data: Partial<TaskCreateDTO>) {
  return request<void>({ url: `/oa/task/update/${id}`, method: 'put', data });
}

/** 删除任务 */
export function fetchTaskDelete(id: string) {
  return request<void>({ url: `/oa/task/delete/${id}`, method: 'delete' });
}

/** 获取任务标签统计 */
export function fetchTaskCountStat(params?: Partial<TaskQuery>) {
  return request<TaskCountStat[]>({ url: '/oa/task/count/stat', method: 'get', params });
}

/** 获取任务状态字典 */
export function fetchTaskStatusDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/status/dict', method: 'get' });
}

/** 获取任务类型字典 */
export function fetchTaskTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/type/dict', method: 'get' });
}

/** 获取紧急程度字典 */
export function fetchTaskEmergencyDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/task/emergency/dict', method: 'get' });
}

/** 完成子任务 */
export function fetchTaskCompleteSub(id: string, resultId: string) {
  return request<void>({ url: '/oa/task/complete/sub', method: 'post', params: { id, resultId } });
}

// ============================================================
// 项目管理 API
// ============================================================

/** 项目状态 */
export type ProjectStatus = 'planning' | 'inProgress' | 'completed' | 'suspended';

/** 项目数据 */
export interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  createBy: string;
  createTime: string;
  memberCount: number;
  taskCount: number;
}

/** 项目阶段 */
export interface ProjectStage {
  id: string;
  projectId: string;
  stageName: string;
  sort: number;
}

/** 项目列表响应 */
export interface ProjectListResp {
  list: Project[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 获取项目列表 */
export function fetchProjectList(params?: {
  keyword?: string;
  status?: ProjectStatus;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<ProjectListResp>({ url: '/oa/project/list', method: 'get', params });
}

/** 获取项目详情 */
export function fetchProjectDetail(id: string) {
  return request<Project>({ url: `/oa/project/detail/${id}`, method: 'get' });
}

/** 获取项目阶段列表 */
export function fetchProjectStageList(projectId: string) {
  return request<ProjectStage[]>({ url: `/oa/project/stage/list/${projectId}`, method: 'get' });
}

// ============================================================
// 会议管理 API（完整实现）
// ============================================================

/** 会议状态枚举 */
export type MeetingStatus = 'scheduled' | 'inProgress' | 'completed' | 'cancelled';

/** 会议签到状态 */
export type SignStatus = 'unsigned' | 'signed';

/** 会议报名状态 */
export type JoinStatus = 'notJoin' | 'joined';

/** 会议状态选项 */
export const MEETING_STATUS_OPTIONS = [
  { label: '全部状态', value: '' },
  { label: '未开始', value: 'scheduled' },
  { label: '进行中', value: 'inProgress' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

/** 会议状态映射 */
export const MEETING_STATUS_MAP: Record<MeetingStatus, { label: string; color: string }> = {
  scheduled: { label: '未开始', color: 'default' },
  inProgress: { label: '进行中', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  cancelled: { label: '已取消', color: 'error' }
};

/** 会议室数据 */
export interface MeetingRoom {
  id: string;
  name: string;
  location: string;
  capacity: number;
  address?: string;
  type?: string;
  typeVal?: string;
  device?: string;
  memo?: string;
  openDays?: string;
  beginOpenTime?: string;
  endOpenTime?: string;
  companyId?: string;
  company?: { id: string; name: string };
  status: number;
  picList?: MeetingRoomPic[];
}

/** 会议室图片 */
export interface MeetingRoomPic {
  id: string;
  fileName: string;
  filePath: string;
}

/** 会议数据 */
export interface Meeting {
  id: string;
  title: string;
  content: string;
  roomId: string;
  roomName: string;
  startTime: string;
  endTime: string;
  deadline?: string;
  status: MeetingStatus;
  type?: string;
  typeName?: string;
  hostUserId?: string;
  hostUser?: TaskMember;
  logUserId?: string;
  logUser?: TaskMember;
  convenor?: string;
  publisher?: string;
  participants?: TaskMember[];
  participantIds?: string[];
  participantNames?: string[];
  oaMeetingPersonList?: MeetingPerson[];
  oaMeetingDeptList?: MeetingDept[];
  dataFileList?: FileInfo[];
  sysDataList?: SysData[];
  createBy?: string;
  createDate?: string;
  createTime?: string;
  updateTime?: string;
  joinFlag?: string;
  signFlag?: string;
  readFlag?: number;
  noticeText?: string;
  noticeType?: string;
  noticeBeforeMinutes?: number;
  noticeTimes?: number;
  noticeTimeInterval?: number;
  contentUrl?: string;
  appContentUrl?: string;
  /** 会议议题列表 */
  agendaList?: MeetingAgenda[];
  /** 会议时长（分钟） */
  _duration?: number;
  /** 报名截止时间是否临近 */
  _deadlineUrgent?: boolean;
  /** 可执行操作 */
  _action1?: string[];
  _action2?: string[];
  /** 用户数 */
  userCount?: number;
}

/** 会议参与人 */
export interface MeetingPerson {
  id?: string;
  userId?: string;
  user?: TaskMember;
  type: string;
  joinFlag?: string;
  signFlag?: string;
  readFlag?: number;
  memo?: string;
}

/** 会议参与部门 */
export interface MeetingDept {
  id?: string;
  deptId?: string;
  dept?: { id: string; name: string; title?: string };
  type: string;
  joinCount?: number;
  leaveCount?: number;
  readFlag?: number;
}

/** 会议部门人员 */
export interface MeetingDeptPerson {
  id?: string;
  deptId?: string;
  userId?: string;
  user?: TaskMember;
  type: string;
  joinFlag?: string;
  signFlag?: string;
  readFlag?: number;
}

/** 会议议题 */
export interface MeetingAgenda {
  id?: string;
  meetingId?: string;
  sort: number;
  title: string;
  content: string;
  conclusion?: string;
  reportDept?: { id: string; name: string; title?: string };
  reportUser?: TaskMember;
  matterList?: MeetingMatter[];
}

/** 会议事项 */
export interface MeetingMatter {
  id?: string;
  name: string;
  content?: string;
  deadline?: string;
  personList?: TaskMember[];
  sysDataList?: SysData[];
}

/** 会议纪要 */
export interface MeetingMinutes {
  id?: string;
  meetingId?: string;
  title?: string;
  content: string;
  memo?: string;
  personList?: TaskMember[];
  sysDataList?: SysData[];
  dataFileList?: FileInfo[];
  noticeText?: string;
  noticeType?: string;
  createBy?: string;
  createDate?: string;
}

/** 会议日志 */
export interface MeetingLog {
  id: string;
  tableId?: string;
  userId?: string;
  userName?: string;
  memo: string;
  createDate: string;
}

/** 会议统计 */
export interface MeetingCount {
  status: string;
  count: number;
}

/** 相关数据 */
export interface SysData {
  dataName: string;
  dataUrl: string;
  appDataUrl?: string;
  type?: string;
  dataSources?: string;
}

/** 会议室占用信息 */
export interface MeetingRoomUsage {
  id: string;
  meetingId: string;
  meeting: {
    id: string;
    title: string;
    beginDate: string;
    endDate: string;
  };
}

/** 会议查询参数 */
export interface MeetingQuery {
  keyword?: string;
  status?: MeetingStatus;
  roomId?: string;
  beginBeginDate?: string;
  endBeginDate?: string;
  searchUserId?: string;
  searchDeptId?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 会议创建DTO */
export interface MeetingCreateDTO {
  title: string;
  content?: string;
  roomId: string;
  startTime: string;
  endTime: string;
  deadline?: string;
  type?: string;
  hostUserId?: string;
  logUserId?: string;
  convenor?: string;
  publisher?: string;
  participantIds?: string[];
  oaMeetingPersonList?: { type: string; userId: string }[];
  oaMeetingDeptList?: { type: string; deptId: string }[];
  oaMeetingAgendaList?: MeetingAgenda[];
  dataFileList?: FileInfo[];
  sysDataList?: SysData[];
  noticeText?: string;
  noticeType?: string;
  noticeBeforeMinutes?: number;
  noticeTimes?: number;
  noticeTimeInterval?: number;
  contentUrl?: string;
  appContentUrl?: string;
}

/** 会议室查询参数 */
export interface MeetingRoomQuery {
  name?: string;
  device?: string;
  capacity?: number;
  companyId?: string;
}

/** 会议纪要创建DTO */
export interface MeetingMinutesCreateDTO {
  meetingId: string;
  title?: string;
  content: string;
  memo?: string;
  personList?: { userId: string; type: string }[];
  dataFileList?: FileInfo[];
  sysDataList?: SysData[];
  noticeText?: string;
  noticeType?: string;
  contentUrl?: string;
  appContentUrl?: string;
  agendaList?: MeetingAgenda[];
}

/** 会议列表响应 */
export interface MeetingListResp {
  list: Meeting[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 会议签到记录 */
export interface MeetingSignin {
  id: string;
  meetingId: string;
  userId: string;
  user?: TaskMember;
  signDate: string;
}

/** 会议分享参数 */
export interface MeetingShareDTO {
  meetingId: string;
  userIds: string[];
  shareType: string;
  contentUrl?: string;
  appContentUrl?: string;
}

/** 会议转办参数 */
export interface MeetingCallDTO {
  meetingId: string;
  deptIds?: string[];
  userIds?: string[];
  contentUrl?: string;
  appContentUrl?: string;
}

/** 会议报名参数（单位报名） */
export interface MeetingDeptSignupDTO {
  meetingId: string;
  deptId?: string;
  memo?: string;
  joinFlag?: string;
  contentUrl?: string;
  appContentUrl?: string;
  oaMeetingDeptPersonList?: { userId: string; type: string }[];
}

/** 会议报名参数（个人报名） */
export interface MeetingSingleSignupDTO {
  meetingId: string;
  memo?: string;
  joinFlag?: string;
}

/** 获取会议列表 */
export function fetchMeetingList(params?: MeetingQuery) {
  return request<MeetingListResp>({ url: '/fe/community/oa/meeting/list', method: 'get', params });
}

/** 获取会议详情 */
export function fetchMeetingDetail(id: string) {
  return request<Meeting>({ url: `/fe/community/oa/meeting/detail/${id}`, method: 'get' });
}

/** 获取会议室列表 */
export function fetchMeetingRoomList(params?: MeetingRoomQuery) {
  return request<MeetingRoom[]>({ url: '/fe/community/oa/meeting/room/list', method: 'get', params });
}

/** 创建会议 */
export function fetchMeetingCreate(data: MeetingCreateDTO) {
  return request<string>({ url: '/fe/community/oa/meeting/create', method: 'post', data });
}

/** 更新会议 */
export function fetchMeetingUpdate(id: string, data: Partial<MeetingCreateDTO>) {
  return request<void>({ url: `/fe/community/oa/meeting/update/${id}`, method: 'put', data });
}

/** 取消会议 */
export function fetchMeetingCancel(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/cancel/${id}`, method: 'post' });
}

/** 删除会议 */
export function fetchMeetingDelete(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/delete/${id}`, method: 'delete' });
}

/** 获取会议统计 */
export function fetchMeetingCount(params?: { status?: string }) {
  return request<MeetingCount[]>({ url: '/fe/community/oa/meeting/count', method: 'get', params });
}

/** 会议签到 */
export function fetchMeetingSignin(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/signin/${id}`, method: 'post' });
}

/** 获取会议室详情 */
export function fetchMeetingRoomDetail(id: string) {
  return request<MeetingRoom>({ url: `/fe/community/oa/meeting/room/detail/${id}`, method: 'get' });
}

/** 创建会议室 */
export function fetchMeetingRoomCreate(data: Partial<MeetingRoom>) {
  return request<string>({ url: '/fe/community/oa/meeting/room/create', method: 'post', data });
}

/** 更新会议室 */
export function fetchMeetingRoomUpdate(id: string, data: Partial<MeetingRoom>) {
  return request<void>({ url: `/fe/community/oa/meeting/room/update/${id}`, method: 'put', data });
}

/** 删除会议室 */
export function fetchMeetingRoomDelete(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/room/delete/${id}`, method: 'delete' });
}

/** 获取会议室占用列表 */
export function fetchMeetingRoomUsage(roomId: string) {
  return request<MeetingRoomUsage[]>({ url: `/fe/community/oa/meeting/room/usage/${roomId}`, method: 'get' });
}

/** 获取会议参与人列表 */
export function fetchMeetingPersonList(meetingId: string) {
  return request<MeetingPerson[]>({ url: `/fe/community/oa/meeting/person/list/${meetingId}`, method: 'get' });
}

/** 获取会议参与部门列表 */
export function fetchMeetingDeptList(meetingId: string) {
  return request<MeetingDept[]>({ url: `/fe/community/oa/meeting/dept/list/${meetingId}`, method: 'get' });
}

/** 获取会议部门人员列表 */
export function fetchMeetingDeptPersonList(meetingId: string) {
  return request<MeetingDeptPerson[]>({ url: `/fe/community/oa/meeting/dept/person/list/${meetingId}`, method: 'get' });
}

/** 获取会议议题列表 */
export function fetchMeetingAgendaList(meetingId: string) {
  return request<MeetingAgenda[]>({ url: `/fe/community/oa/meeting/agenda/list/${meetingId}`, method: 'get' });
}

/** 新增会议议程 */
export function fetchMeetingAgendaAdd(data: {
  meetingId: string;
  sort?: string;
  title: string;
  content?: string;
  conclusion?: string;
  reportDeptId?: string;
  reportUserId?: string;
}) {
  return request<string>({ url: '/fe/community/oa/meeting/agenda/add', method: 'post', data });
}

/** 更新会议议程 */
export function fetchMeetingAgendaUpdate(data: {
  id: string;
  meetingId?: string;
  title: string;
  content?: string;
  conclusion?: string;
  reportDeptId?: string;
  reportUserId?: string;
}) {
  return request<void>({ url: '/fe/community/oa/meeting/agenda/update', method: 'put', data });
}

/** 删除会议议程 */
export function fetchMeetingAgendaDelete(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/agenda/delete/${id}`, method: 'delete' });
}

/** 获取会议纪要 */
export function fetchMeetingMinutes(meetingId: string) {
  return request<MeetingMinutes[]>({ url: `/fe/community/oa/meeting/minutes/${meetingId}`, method: 'get' });
}

/** 创建会议纪要 */
export function fetchMeetingMinutesCreate(data: MeetingMinutesCreateDTO) {
  return request<string>({ url: '/fe/community/oa/meeting/minutes/create', method: 'post', data });
}

/** 查询会议投票详情 */
export function fetchMeetingVote(id: string) {
  return request<{
    vote: any;
    voteResultList: any[];
    agreeCount: number;
    opposeCount: number;
    totalCount: number;
  }>({ url: `/fe/community/oa/meeting/vote/${id}`, method: 'get' });
}

/** 新增会议投票 */
export function fetchMeetingVoteAdd(data: { agendaId: string; content: string }) {
  return request<string>({ url: '/fe/community/oa/meeting/vote/add', method: 'post', data });
}

/** 删除会议投票 */
export function fetchMeetingVoteDelete(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/vote/delete/${id}`, method: 'delete' });
}

/** 用户投票 */
export function fetchMeetingVoteUser(data: { voteId: string; voteResult: '0' | '1' | '2'; userId?: string }) {
  return request<void>({ url: '/fe/community/oa/meeting/vote/user', method: 'post', data });
}

/** 获取会议日志 */
export function fetchMeetingLog(tableId: string) {
  return request<MeetingLog[]>({ url: `/fe/community/oa/meeting/log/${tableId}`, method: 'get' });
}

/** 个人报名 */
export function fetchMeetingSingleSignup(data: MeetingSingleSignupDTO) {
  return request<void>({ url: '/fe/community/oa/meeting/signup/single', method: 'post', data });
}

/** 单位报名 */
export function fetchMeetingDeptSignup(data: MeetingDeptSignupDTO) {
  return request<void>({ url: '/fe/community/oa/meeting/signup/dept', method: 'post', data });
}

/** 分享会议 */
export function fetchMeetingShare(data: MeetingShareDTO) {
  return request<void>({ url: '/fe/community/oa/meeting/share', method: 'post', data });
}

/** 转办部门 */
export function fetchMeetingCallDept(data: MeetingCallDTO) {
  return request<void>({ url: '/fe/community/oa/meeting/call/dept', method: 'post', data });
}

/** 转办人员 */
export function fetchMeetingCallUser(data: MeetingCallDTO) {
  return request<void>({ url: '/fe/community/oa/meeting/call/user', method: 'post', data });
}

/** 获取会议类型字典 */
export function fetchMeetingTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/fe/community/oa/meeting/type/dict', method: 'get' });
}

/** 获取会议室类型字典 */
export function fetchMeetingRoomTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/fe/community/oa/meeting/room/type/dict', method: 'get' });
}

/** 查询空闲会议室 */
export function fetchMeetingRoomFree(data: {
  beginDate: string;
  endDate: string;
  beginTime?: string;
  endTime?: string;
}) {
  return request<MeetingRoom[]>({ url: '/fe/community/oa/meeting/room/free', method: 'post', data });
}

/** 逻辑删除会议 */
export function fetchMeetingDeleteLogic(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/delete/logic/${id}`, method: 'post' });
}

/** 生成会议二维码 */
export function fetchMeetingQRCode(meetingId: string) {
  return request<string>({ url: `/fe/community/oa/meeting/qrcode/${meetingId}`, method: 'get' });
}

/** 获取提前提醒配置 */
export function fetchMeetingUpcomingMinutes() {
  return request<{ minutes: number }>({ url: '/fe/community/oa/meeting/upcoming-minutes/get', method: 'get' });
}

/** 保存提前提醒配置 */
export function fetchMeetingUpcomingMinutesSave(minutes: number) {
  return request<void>({ url: '/fe/community/oa/meeting/upcoming-minutes/save', method: 'post', data: { minutes } });
}

/** 催办全部部门 */
export function fetchMeetingCallDeptAll(meetingId: string) {
  return request<void>({ url: '/fe/community/oa/meeting/call/dept/all', method: 'post', data: { meetingId } });
}

/** 催办全部人员 */
export function fetchMeetingCallUserAll(meetingId: string) {
  return request<void>({ url: '/fe/community/oa/meeting/call/user/all', method: 'post', data: { meetingId } });
}

/** 获取交办事项列表 */
export function fetchMeetingMatterList(agendaId: string) {
  return request<any[]>({ url: `/fe/community/oa/meeting/matter/list/${agendaId}`, method: 'get' });
}

/** 新增交办事项 */
export function fetchMeetingMatterAdd(data: { agendaId: string; content: string; personList?: string[] }) {
  return request<string>({ url: '/fe/community/oa/meeting/matter/add', method: 'post', data });
}

/** 更新交办事项 */
export function fetchMeetingMatterUpdate(data: { id: string; content: string; personList?: string[] }) {
  return request<void>({ url: '/fe/community/oa/meeting/matter/update', method: 'put', data });
}

/** 删除交办事项 */
export function fetchMeetingMatterDelete(id: string) {
  return request<void>({ url: `/fe/community/oa/meeting/matter/delete/${id}`, method: 'delete' });
}

/** 微信扫码签到 */
export function fetchMeetingWechatSignin(meetingId: string, code?: string) {
  return request<void>({ url: '/fe/community/oa/meeting/signin/wechat', method: 'get', params: { meetingId, code } });
}

// ============================================================
// 合同管理 API
// ============================================================

/** 合同状态枚举 */
export type ContractStatus = 'draft' | 'pending' | 'approved' | 'signed' | 'expired' | 'terminated';

/** 合同类型枚举 */
export type ContractType = 1 | 2 | 3;

/** 付款类型枚举 */
export type PaymentType = 1 | 2;

/** 签约状态枚举 */
export type SignStatus = 'unsigned' | 'signed' | 'cancelled';

/** 合同状态选项 */
export const CONTRACT_STATUS_OPTIONS = [
  { label: '全部状态', value: '' },
  { label: '草稿', value: 'draft' },
  { label: '待审核', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已签署', value: 'signed' },
  { label: '已到期', value: 'expired' },
  { label: '已终止', value: 'terminated' }
];

/** 合同状态映射 */
export const CONTRACT_STATUS_MAP: Record<ContractStatus, { label: string; color: string }> = {
  draft: { label: '草稿', color: 'default' },
  pending: { label: '待审核', color: 'warning' },
  approved: { label: '已通过', color: 'info' },
  signed: { label: '已签署', color: 'success' },
  expired: { label: '已到期', color: 'error' },
  terminated: { label: '已终止', color: 'default' }
};

/** 合同类型选项 */
export const CONTRACT_TYPE_OPTIONS = [
  { label: '正式合同', value: 1 },
  { label: '临时合同', value: 2 },
  { label: '补充合同', value: 3 }
];

/** 付款类型选项 */
export const PAYMENT_TYPE_OPTIONS = [
  { label: '付款', value: 1 },
  { label: '收款', value: 2 }
];

/** 任务成员 */
export interface TaskMember {
  id: string;
  name: string;
  photo: string;
}

/** 文件信息 */
export interface FileInfo {
  id: string;
  fileName: string;
  filePath: string;
}

/** 合同成员 */
export interface ContractMember {
  id?: string;
  userId: string;
  userName: string;
  userImage: string;
  type: number;
}

/** 合同成员抄送人 */
export interface ContractCCPerson {
  id?: string;
  userId: string;
  userName: string;
  userImage: string;
}

/** 付款计划项 */
export interface PaymentPlanItem {
  id?: string;
  contractId?: string;
  totalBatch: number;
  currentBatch: number;
  paymentRatio: number;
  paymentAmount: number;
  paymentCondition: string;
  paymentMethod: string;
  acceptanceStandard: string;
  settlementMethod: string;
  accountPeriod: string;
  taskTime: string;
  paymentReminder: string;
  remark: string;
  status: string;
  statusName?: string;
}

/** 合同数据 */
export interface Contract {
  id: string;
  contractNo: string;
  title: string;
  name?: string;
  content: string;
  important?: string;
  remarks?: string;
  type: ContractType;
  typeName?: string;
  paymentType: PaymentType;
  paymentTypeName?: string;
  signStatus?: SignStatus;
  signStatusName?: string;
  status: ContractStatus;
  amount: number;
  contractMoney?: number;
  payment?: number;
  gathering?: number;
  startTime?: string;
  endTime?: string;
  autoTime?: string;
  signTime?: string;
  signDate?: string;
  expireDate?: string;
  partyA?: string;
  partyB?: string;
  partyC?: string;
  partyD?: string;
  principal?: string;
  principalName?: string;
  principalImage?: string;
  contractMember?: ContractMember[];
  cCpersonnel?: ContractCCPerson[];
  fileList?: FileInfo[];
  attachments?: FileInfo[];
  reminder?: string;
  beforeDay?: number;
  beforeCautionMember?: string;
  beforeNum?: string;
  out?: string;
  outCautionMember?: string;
  outNum?: string;
  quality?: string;
  qualityCount?: number;
  qualityUnit?: string;
  qualityStartDate?: string;
  qualityNum?: number;
  qualityMember?: string;
  receipt?: string;
  verification?: string;
  belongProject?: string;
  belongProjectName?: string;
  parentId?: string;
  subclassList?: Contract[];
  order?: string;
  tabSet?: string[];
  related?: string;
  purchase?: string;
  paymentPlanList?: PaymentPlanItem[];
  createBy: string;
  createByName?: string;
  createTime: string;
  updateTime?: string;
}

/** 合同查询参数 */
export interface ContractQuery {
  keyword?: string;
  name?: string;
  status?: ContractStatus;
  type?: ContractType;
  paymentType?: PaymentType;
  principalName?: string;
  principalOffice?: string;
  principalPost?: string;
  startSignTime?: string;
  endSignTime?: string;
  signYear?: string;
  signMonth?: string;
  pageNo?: number;
  pageSize?: number;
}

/** 合同创建DTO */
export interface ContractCreateDTO {
  id?: string;
  contractNo?: string;
  title?: string;
  name?: string;
  content?: string;
  important?: string;
  remarks?: string;
  type?: ContractType;
  paymentType?: PaymentType;
  signTime?: string;
  signDate?: string;
  purchase?: string;
  startTime?: string;
  endTime?: string;
  autoTime?: string;
  contractMoney?: number;
  principal?: string;
  contractMember?: { userId: string; type: number }[];
  cCpersonnel?: { userId: string; type: number }[];
  belongProject?: string;
  parentId?: string;
  subclassList?: { contractId: string }[];
  order?: string;
  partyA?: string;
  partyB?: string;
  partyC?: string;
  partyD?: string;
  fileList?: { fileName: string; filePath: string }[];
  related?: string;
  reminder?: string;
  beforeDay?: number;
  beforeCautionMember?: string;
  beforeNum?: string;
  out?: string;
  outCautionMember?: string;
  outNum?: string;
  quality?: string;
  qualityCount?: number;
  qualityUnit?: string;
  qualityStartDate?: string;
  qualityNum?: number;
  qualityMember?: string;
  receipt?: string;
  verification?: string;
  tabSet?: string[];
}

/** 合同统计项 */
export interface ContractStatItem {
  id: number;
  name: string;
  num: number;
  percent: number;
}

/** 合同金额统计 */
export interface ContractMoneyStat {
  daishou: number;
  yishou: number;
  daifu: number;
  yifu: number;
  quarter: number;
}

/** 合同健康度指标 */
export interface ContractHealthStat {
  name: string;
  num: number;
}

/** 年度合同数统计 */
export interface ContractYearStat {
  year: string;
  month: number[];
}

/** 合同首页统计 */
export interface ContractHomeStat {
  myCreate: number;
  caosong: number;
  canyu: number;
  jiangdaoqi: number;
  fengxian: number;
  guidang: number;
}

/** 合同计划数据 */
export interface ContractPlan {
  id?: string;
  contractId?: string;
  planName: string;
  planType: string;
  startDate: string;
  endDate: string;
  status: string;
  responsible: string;
  remark?: string;
  progress?: number;
}

/** 合同列表响应 */
export interface ContractListResp {
  list: Contract[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 获取合同列表 */
export function fetchContractList(params?: ContractQuery) {
  return request<ContractListResp>({ url: '/oa/contract/list', method: 'get', params });
}

/** 获取合同详情 */
export function fetchContractDetail(id: string) {
  return request<Contract>({ url: `/oa/contract/detail/${id}`, method: 'get' });
}

/** 获取合同编号 */
export function fetchContractNo() {
  return request<string>({ url: '/oa/contract/no', method: 'get' });
}

/** 创建合同 */
export function fetchContractCreate(data: ContractCreateDTO) {
  return request<string>({ url: '/oa/contract/create', method: 'post', data });
}

/** 更新合同 */
export function fetchContractUpdate(id: string, data: ContractCreateDTO) {
  return request<void>({ url: `/oa/contract/update/${id}`, method: 'put', data });
}

/** 删除合同 */
export function fetchContractDelete(id: string) {
  return request<void>({ url: `/oa/contract/delete/${id}`, method: 'delete' });
}

/** 获取合同统计列表 */
export function fetchContractStatList() {
  return request<ContractStatItem[]>({ url: '/oa/contract/stat/list', method: 'get' });
}

/** 获取合同金额统计 */
export function fetchContractMoneyStat(params?: { quarter?: number }) {
  return request<ContractMoneyStat>({ url: '/oa/contract/stat/money', method: 'get', params });
}

/** 获取合同首页统计 */
export function fetchContractHomeStat() {
  return request<ContractHomeStat>({ url: '/oa/contract/stat/home', method: 'get' });
}

/** 获取合同健康度指标 */
export function fetchContractHealthStat(params?: { year?: string; quarter?: number }) {
  return request<ContractHealthStat[]>({ url: '/oa/contract/stat/health', method: 'get', params });
}

/** 获取年度合同数统计 */
export function fetchContractYearStat(params?: { year?: string }) {
  return request<ContractYearStat>({ url: '/oa/contract/stat/year', method: 'get', params });
}

/** 获取合同状态字典 */
export function fetchContractStatusDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/contract/status/dict', method: 'get' });
}

/** 获取合同类型字典 */
export function fetchContractTypeDict() {
  return request<{ label: string; value: string }[]>({ url: '/oa/contract/type/dict', method: 'get' });
}

/** 上传合同附件 */
export function fetchContractUpload(data: FormData) {
  return request<{ fileName: string; filePath: string }>({
    url: '/oa/contract/upload',
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/** 删除合同附件 */
export function fetchContractDeleteFile(params: { fileId: string }) {
  return request<void>({ url: '/oa/contract/file/delete', method: 'delete', params });
}

/** 获取合同计划列表 */
export function fetchContractPlanList(contractId: string) {
  return request<ContractPlan[]>({ url: `/oa/contract/plan/list/${contractId}`, method: 'get' });
}

/** 创建合同计划 */
export function fetchContractPlanCreate(data: ContractPlan) {
  return request<string>({ url: '/oa/contract/plan/create', method: 'post', data });
}

/** 更新合同计划 */
export function fetchContractPlanUpdate(id: string, data: ContractPlan) {
  return request<void>({ url: `/oa/contract/plan/update/${id}`, method: 'put', data });
}

/** 删除合同计划 */
export function fetchContractPlanDelete(id: string) {
  return request<void>({ url: `/oa/contract/plan/delete/${id}`, method: 'delete' });
}

/** 导出合同 */
export function fetchContractExport(params?: ContractQuery) {
  return request<Blob>({ url: '/oa/contract/export', method: 'get', params, responseType: 'blob' });
}

/** 导入合同 */
export function fetchContractImport(data: FormData) {
  return request<void>({
    url: '/oa/contract/import',
    method: 'post',
    data,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

// ============================================================
// 专题管理 API
// ============================================================

/** 专题类型 */
export type TopicType = 'application' | 'work' | 'service';

/** 专题状态 */
export type TopicStatus = 'draft' | 'published' | 'archived';

/** 专题数据 */
export interface Topic {
  id: string;
  title: string;
  content: string;
  summary: string;
  type: TopicType;
  coverImage: string;
  status: TopicStatus;
  viewCount: number;
  createBy: string;
  createTime: string;
  publishTime?: string;
}

/** 专题列表响应 */
export interface TopicListResp {
  list: Topic[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 获取专题列表 */
export function fetchTopicList(params?: {
  keyword?: string;
  type?: TopicType;
  status?: TopicStatus;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<TopicListResp>({ url: '/oa/topic/list', method: 'get', params });
}

/** 获取专题详情 */
export function fetchTopicDetail(id: string) {
  return request<Topic>({ url: `/oa/topic/detail/${id}`, method: 'get' });
}

// ============================================================
// TaskMini 待办任务模块 API
// ============================================================

/** TaskMini任务状态 */
export type TaskMiniStatus = '0' | '1' | '2' | '3' | '4' | '5' | '9';

/** TaskMini任务统计 */
export interface TaskMiniCount {
  countAll: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countFinished: number;
  countAtMe: number;
  countCopyTo: number;
  countCopyBy: number;
  countCreateBy: number;
}

/** TaskMini任务查询参数 */
export interface TaskMiniQuery {
  pageNo?: number;
  pageSize?: number;
  searchType?: string;
  relatedType?: string;
  status?: string;
  joinType?: string;
  title?: string;
  searchUserId?: string;
  searchUsers?: string[];
  searchDate?: string;
  type?: string;
  emergenry?: string;
  favorites?: string;
  searchUnfinished?: string;
  orderByType?: string;
  orderByEmergenry?: string;
  orderByPriority?: string;
  weekType?: string;
  searchYearWeek?: string;
  searchOffice?: string;
  searchCreateUser?: string;
  searchMember?: string;
  beginCreateDate?: string;
  endCreateDate?: string;
}

/** TaskMini任务数据 */
export interface TaskMini {
  id: string;
  title: string;
  titleLable: string;
  taskNo: string;
  comment: string;
  commentLable: string;
  memo: string;
  status: TaskMiniStatus;
  priority: string;
  emergenry: string;
  type: string;
  workHour: number;
  startDate: string;
  deadline: string;
  finishDate: string;
  label: string;
  commentType: string;
  readFlag: string;
  favorites: string;
  createBy: string;
  createDate: string;
  createUser: TaskMember;
  executor: TaskMember;
  oaTaskTeamWorkerList: TaskWorker[];
  oaTaskReChoiceList: TaskMiniReChoice[];
  workNode: TaskMiniWorkNode;
  oaTaskTargetList: TaskMiniTarget[];
  dataFileList: FileInfo[];
  dataList: string;
  dingyue: string;
  nodeName: string;
  nodeId: string;
  oaLogList: TaskMiniLog[];
  color: string;
}

/** TaskMini任务处理情况 */
export interface TaskMiniReChoice {
  id: string;
  memo: string;
}

/** TaskMini工作清单 */
export interface TaskMiniWorkNode {
  nodeId: string;
  fullName: string;
}

/** TaskMini日志 */
export interface TaskMiniLog {
  id: string;
  tableId: string;
  userId: string;
  userName: string;
  loginIp: string;
  memo: string;
  createDate: string;
}

/** TaskMini任务列表响应 */
export interface TaskMiniListResp {
  list: TaskMini[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** TaskMini周任务统计 */
export interface TaskMiniWeekStat {
  date: string;
  count: number;
}

/** TaskMini任务标签统计响应 */
export interface TaskMiniCountResp {
  countAll: number;
  countUnAssign: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countPause: number;
  countFinished: number;
  countAtMe: number;
  countCopyTo: number;
  countCopyBy: number;
  countCreateBy: number;
}

/** TaskMini任务创建/更新DTO */
export interface TaskMiniSaveDTO {
  id?: string;
  taskNo?: string;
  title: string;
  titleLable: string;
  comment?: string;
  commentLable?: string;
  atUsers?: string[];
  contentUrl?: string;
  appContentUrl?: string;
  startDate?: string;
  deadline?: string;
  emergenry?: string;
  label?: string;
  memo?: string;
  nodeName?: string;
  nodeId?: string;
  type?: string;
  commentType?: string;
  priority?: number;
  executor?: TaskMember;
  oaTaskTeamWorkerList?: Array<{ type: number; teamWorker: { id: string } }>;
  dataFileList?: FileInfo[];
}

/** TaskMini配置 */
export interface TaskMiniConfig {
  uiType: string;
  funcCollFinish: string;
  funcShowWpage: string;
  funcDiffWeek: string;
  listShowStatus: string;
  listSortType: string;
  listSortEmergenry: string;
  listSortPriority: string;
  listShowSearch: string;
  listShowFdate: string;
  listShowDeadline: string;
  listShowReport: string;
  listShowOvertime: string;
  listShowType: string;
  listShowEmergenry: string;
  listShowPriority: string;
  listShowTag: string;
  listShowMember: string;
  createMember: string;
  listShowCreatedate: string;
  newShowTitle: string;
  newShowEditor: string;
  newShowMember: string;
  newShowCopyto: string;
  newShowType: string;
  newShowEmergenry: string;
  newShowPriority: string;
  newShowBatch: string;
  newShowAuthority: string;
  newShowData: string;
  newShowSddate: string;
  newShowTag: string;
  newShowNewtask: string;
  newShowAttach: string;
  newShowTaskType: string;
  newShowComment: string;
  newShowRemind: string;
  newShowTerm: string;
  newShowWorkHours: string;
  newShowTarget: string;
  newShowRemark: string;
  newShowProject: string;
  newShowStage: string;
  newShowFTask: string;
  newShowList: string;
  searchShowKeyword: string;
  searchShowTeamworker: string;
  searchShowDate: string;
  searchShowType: string;
  searchShowStatus: string;
  searchShowEmergenry: string;
  searchShowPriority: string;
  searchShowProject: string;
  searchShowTask: string;
  searchWeek: string;
  monitors: Array<{ monitor: TaskMember; monitoredList: TaskMember[] }>;
}

/** 日历分类 */
export interface TaskMiniCategory {
  id: string;
  title: string;
  color: string;
  check: boolean;
}

/** TaskMini指派DTO */
export interface TaskMiniAssignDTO {
  id: string;
  orderId?: string;
  userIds: string;
  type: string;
  memo?: string;
}

/** TaskMini催办DTO */
export interface TaskMiniUrgeDTO {
  id: string;
  orderId?: string;
  userIds?: string[];
  userId?: string;
  content?: string;
  title?: string;
  contentUrl?: string;
  appContentUrl?: string;
}

/** 获取TaskMini任务列表 */
export function fetchTaskMiniList(params?: TaskMiniQuery) {
  return request<TaskMiniListResp>({
    url: '/oa/task/mini/list',
    method: 'post',
    data: { pageNo: 1, pageSize: 10, ...params }
  });
}

/** 获取TaskMini任务详情 */
export function fetchTaskMiniDetail(id: string) {
  return request<TaskMini>({ url: `/oa/task/mini/detail/${id}`, method: 'get' });
}

/** 保存TaskMini任务（兼容路由：落到通用任务创建端点） */
export function fetchTaskMiniSave(data: TaskMiniSaveDTO) {
  return request<string>({
    url: '/oa/task/create',
    method: 'post',
    data: {
      title: data.title,
      comment: data.comment,
      memo: data.memo,
      priority: data.priority,
      emergenry: data.emergenry,
      type: data.type,
      startDate: data.startDate,
      deadline: data.deadline,
      nodeId: data.nodeId,
      label: data.label,
      commentType: data.commentType === '1'
    }
  });
}

/** 获取TaskMini任务标签统计 */
export function fetchTaskMiniCountStat(params?: { searcType?: string; relatedType?: string; readFlag?: string }) {
  return request<{ data: TaskMiniCountResp[] }>({ url: '/oa/task/mini/count/stat', method: 'get', params });
}

/** 开启TaskMini任务 */
export function fetchTaskMiniStart(orderId: string) {
  return request<void>({ url: `/oa/task/mini/start/${orderId}`, method: 'get' });
}

/** 暂停TaskMini任务 */
export function fetchTaskMiniPause(orderId: string) {
  return request<void>({ url: `/oa/task/mini/pause/${orderId}`, method: 'get' });
}

/** 启动TaskMini任务 */
export function fetchTaskMiniResume(orderId: string) {
  return request<void>({ url: `/oa/task/mini/resume/${orderId}`, method: 'get' });
}

/** 完成TaskMini任务 */
export function fetchTaskMiniFinish(orderId: string) {
  return request<void>({ url: `/oa/task/mini/finish/${orderId}`, method: 'get' });
}

/** 取消完成TaskMini任务 */
export function fetchTaskMiniCancelFinish(id: string) {
  return request<void>({
    url: `/oa/task/mini/cancelFinish/${id}`,
    method: 'get'
  });
}

/** TaskMini收藏任务 */
export function fetchTaskMiniFav(orderId: string) {
  return request<void>({ url: `/oa/task/mini/fav/${orderId}`, method: 'post' });
}

/** TaskMini取消收藏任务 */
export function fetchTaskMiniCancelFav(orderId: string) {
  return request<void>({ url: `/oa/task/mini/cancelFav/${orderId}`, method: 'delete' });
}

/** TaskMini订阅任务 */
export function fetchTaskMiniSubscribe(orderId: string) {
  return request<void>({ url: `/oa/task/mini/subscribe/${orderId}`, method: 'post' });
}

/** TaskMini取消订阅任务 */
export function fetchTaskMiniCancelSubscribe(orderId: string) {
  return request<void>({ url: `/oa/task/mini/cancelSubscribe/${orderId}`, method: 'delete' });
}

/** TaskMini指派任务 */
export function fetchTaskMiniAssign(data: TaskMiniAssignDTO) {
  return request<void>({ url: '/oa/task/mini/assign', method: 'post', data });
}

/** TaskMini催办 */
export function fetchTaskMiniUrge(data: TaskMiniUrgeDTO) {
  return request<void>({ url: '/oa/task/mini/urge', method: 'post', data });
}

/** TaskMini设置前置任务 */
export function fetchTaskMiniSetPredecessor(orderId: string, relatedId: string) {
  return request<void>({ url: `/oa/task/mini/predecessor/${orderId}/${relatedId}`, method: 'post' });
}

/** TaskMini设置后置任务 */
export function fetchTaskMiniSetSuccessor(orderId: string, relatedId: string) {
  return request<void>({ url: `/oa/task/mini/successor/${orderId}/${relatedId}`, method: 'post' });
}

/** TaskMini设置子任务 */
export function fetchTaskMiniSetChild(id: string, parentId: string) {
  return request<void>({ url: `/oa/task/mini/child/${id}/${parentId}`, method: 'post' });
}

/** 获取TaskMini任务树 */
export function fetchTaskMiniTree(params?: { relatedType?: string }) {
  return request<TaskMini[]>({ url: '/oa/task/mini/tree', method: 'get', params });
}

/** 获取TaskMini周工作安排表 */
export function fetchTaskMiniWeek(params?: TaskMiniQuery) {
  return request<TaskMini[]>({
    url: '/oa/task/mini/week',
    method: 'get',
    params: {
      relatedType: params?.relatedType,
      status: params?.status,
      beginDate: params?.beginCreateDate,
      endDate: params?.endCreateDate
    }
  });
}

/** 获取TaskMini任务日志列表 */
export function fetchTaskMiniLog(params?: TaskMiniQuery) {
  return request<TaskMiniListResp>({ url: '/oa/task/mini/log/list', method: 'get', params });
}

/** 获取日历分类列表 */
export function fetchTaskMiniCategoryList() {
  return request<{ id: string; matter: string; data: string }[]>({ url: '/oa/task/mini/category/list', method: 'get' });
}

/** 保存日历分类 */
export function fetchTaskMiniCategorySave(data: { id?: string; matter: string; data: string }) {
  return request<void>({ url: '/oa/task/mini/category/save', method: 'post', data });
}

/** 删除日历分类 */
export function fetchTaskMiniCategoryDelete(id: string) {
  return request<void>({ url: '/oa/task/mini/category/delete', method: 'post', params: { id } });
}

/** 获取日历任务数量统计 */
export function fetchTaskMiniCalendarCount(params?: { beginCreateDate?: string; endCreateDate?: string }) {
  return request<{ date: string; count: number }[]>({ url: '/oa/task/mini/calendar/count', method: 'get', params });
}

/** 获取TaskMini任务配置 */
export function fetchTaskMiniConfig() {
  return request<TaskMiniConfig>({ url: '/oa/task/mini/config/get', method: 'get' });
}

/** 保存TaskMini任务配置 */
export function fetchTaskMiniConfigSave(data: Partial<TaskMiniConfig>) {
  return request<void>({ url: '/oa/task/mini/config/save', method: 'post', data });
}

/** TaskMini导出全部数据 */
export function fetchTaskMiniExportAll() {
  return request<Blob>({ url: '/oa/task/mini/export/all', method: 'get', responseType: 'blob' });
}

/** TaskMini导出查询数据 */
export function fetchTaskMiniExport(params?: TaskMiniQuery) {
  return request<Blob>({ url: '/oa/task/mini/export', method: 'get', params, responseType: 'blob' });
}

// ============================================================
// 项目管理 API (从 views/oa/project/api.ts 导出)
// ============================================================

export * from '@/views/_business/oa/oa/project/types';
export * from '@/views/_business/oa/oa/project/api';

// ============================================================
// 任务管理 API (统一导出)
// ============================================================

export * from './task';
