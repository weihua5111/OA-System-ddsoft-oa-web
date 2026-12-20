// 会议中心后台 API：演示开关关闭后的唯一数据出口。
// 依赖：@/service/request（统一请求层，不新建 axios 实例）、@/types/api/meeting。被依赖：meeting-center/demo/source。
// 约束：路径严格按后端契约 §5（统一 /api/meeting/*）；错误由统一请求层原样抛出，不在本层吞掉或回退演示数据。
import { request } from '@/service/request';
import type {
  AddedVO,
  AgendaSaveDTO,
  AgendaVO,
  CheckVO,
  ConflictCheckDTO,
  MaterialSaveDTO,
  MaterialVO,
  MeetingDetailVO,
  MeetingFileVO,
  MeetingInfoVO,
  MeetingLogVO,
  MeetingQuery,
  MeetingSaveDTO,
  MeetingVO,
  MinutesFileSaveDTO,
  MinutesFileVO,
  MinutesSaveDTO,
  MinutesVO,
  PageVO,
  ParticipantInput,
  ReservationQuery,
  ReservationSaveDTO,
  ReservationVO,
  RoomCalendarQuery,
  RoomImageDTO,
  RoomQuery,
  RoomSaveDTO,
  RoomVO,
  SigninCheckVO,
  SigninCodeVO,
  SigninDTO,
  SigninVO,
  StatisticsVO,
  TaskSaveDTO,
  TaskVO
} from '@/types/api/meeting';

interface FlatResponse<T> {
  data: T;
  error?: unknown;
}

// flat request 已拆出 { data, error }；业务失败由请求层转成 error，本层只解包不改写错误文案。
function unwrap<T>(resp: FlatResponse<T>): T {
  if (resp.error) throw resp.error;
  return resp.data;
}

async function get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const resp = await request({ url, method: 'get', params });
  return unwrap<T>(resp as unknown as FlatResponse<T>);
}

async function post<T>(url: string, data?: unknown): Promise<T> {
  const resp = await request({ url, method: 'post', data });
  return unwrap<T>(resp as unknown as FlatResponse<T>);
}

/**
 * 后端用 @RequestParam 读取的 POST 接口走这里：参数进 query string 而非 JSON body，
 * 否则分页 pageSize 与筛选条件全部取不到。解包口径与 post 保持一致。
 */
async function postQuery<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const resp = await request({ url, method: 'post', params });
  return unwrap<T>(resp as unknown as FlatResponse<T>);
}

async function remove<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const resp = await request({ url, method: 'delete', params });
  return unwrap<T>(resp as unknown as FlatResponse<T>);
}

// 无返回体接口单独走这里：显式 void 泛型会被 no-invalid-void-type 拒绝，且语义更清楚。
async function postVoid(url: string, data?: unknown): Promise<void> {
  const resp = await request({ url, method: 'post', data });
  if (resp.error) throw resp.error;
}

async function removeVoid(url: string, params?: Record<string, unknown>): Promise<void> {
  const resp = await request({ url, method: 'delete', params });
  if (resp.error) throw resp.error;
}

const BASE = '/api/meeting';

/** 就绪探测：轻量无 DB 查询，只用来驱动外壳横幅的 backendReady。 @status ready */
export function getMeetingInfo(): Promise<MeetingInfoVO> {
  return get<MeetingInfoVO>(`${BASE}/info`);
}

/** 会议室分页列表。 @status ready */
export function listRooms(params: RoomQuery = {}): Promise<PageVO<RoomVO>> {
  return get<PageVO<RoomVO>>(`${BASE}/room/list`, params as Record<string, unknown>);
}

/** 会议室详情（含设备、服务、图库、开放日）。 @status ready */
export function getRoom(id: string): Promise<RoomVO> {
  return get<RoomVO>(`${BASE}/room/${id}`);
}

/** 新建或更新会议室。 @status ready */
export function saveRoom(data: RoomSaveDTO): Promise<RoomVO> {
  return post<RoomVO>(`${BASE}/room/save`, data);
}

/** 软删除会议室。 @status ready */
export function removeRoom(id: string): Promise<void> {
  return removeVoid(`${BASE}/room/${id}`);
}

/** 追加会议室图库图片。 @status ready */
export function addRoomImage(data: RoomImageDTO): Promise<RoomVO> {
  return post<RoomVO>(`${BASE}/room/image`, data);
}

/** 移除会议室图库图片。 @status ready */
export function removeRoomImage(data: { roomId: string; imageId: string }): Promise<RoomVO> {
  return remove<RoomVO>(`${BASE}/room/image`, data);
}

/** 会议室占用日历：可按单日或日期区间查询。 @status ready */
export function roomCalendar(id: string, query: RoomCalendarQuery): Promise<ReservationVO[]> {
  return get<ReservationVO[]>(`${BASE}/room/${id}/calendar`, query as Record<string, unknown>);
}

/** 冲突预检：只读，返回半开区间内的占用。 @status ready */
export function checkConflict(data: ConflictCheckDTO): Promise<CheckVO> {
  return post<CheckVO>(`${BASE}/reservation/check`, data);
}

/** 保存预定：后端做行锁、开放日校验与冲突检测。 @status ready */
export function saveReservation(data: ReservationSaveDTO): Promise<ReservationVO> {
  return post<ReservationVO>(`${BASE}/reservation/save`, data);
}

/** 取消预定。 @status ready */
export function cancelReservation(id: string): Promise<void> {
  return postVoid(`${BASE}/reservation/${id}/cancel`);
}

/** 我的预定分页列表。 @status ready */
export function myReservations(params: ReservationQuery = {}): Promise<PageVO<ReservationVO>> {
  return get<PageVO<ReservationVO>>(`${BASE}/reservation/my`, params as Record<string, unknown>);
}

/** 会议关联的占用（排除已取消/已释放）。 @status ready */
export function reservationOfMeeting(meetingId: string): Promise<ReservationVO> {
  return get<ReservationVO>(`${BASE}/reservation/of-meeting`, { meetingId });
}

/** 会议三视图共用列表。 @status ready */
export function listMeetings(params: MeetingQuery = {}): Promise<PageVO<MeetingVO>> {
  return postQuery<PageVO<MeetingVO>>(`${BASE}/list`, params as Record<string, unknown>);
}

/** 会议详情聚合（议程/参与人/签到/任务/日志/纪要/附件）。 @status ready */
export function getMeeting(id: string): Promise<MeetingDetailVO> {
  return get<MeetingDetailVO>(`${BASE}/${id}`);
}

/** 新建草稿或更新会议。 @status ready */
export function saveMeeting(data: MeetingSaveDTO): Promise<MeetingVO> {
  return post<MeetingVO>(`${BASE}/save`, data);
}

/** 发布会议。 @status ready */
export function publishMeeting(id: string): Promise<void> {
  return postVoid(`${BASE}/${id}/publish`);
}

/** 取消会议。 @status ready */
export function cancelMeeting(id: string): Promise<void> {
  return postVoid(`${BASE}/${id}/cancel`);
}

/** 开始会议。 @status ready */
export function startMeeting(id: string): Promise<void> {
  return postVoid(`${BASE}/${id}/start`);
}

/** 结束会议。 @status ready */
export function finishMeeting(id: string): Promise<void> {
  return postVoid(`${BASE}/${id}/finish`);
}

/** 归档会议。 @status ready */
export function archiveMeeting(id: string): Promise<void> {
  return postVoid(`${BASE}/${id}/archive`);
}

/** 恢复归档。 @status ready */
export function restoreMeeting(id: string): Promise<void> {
  return postVoid(`${BASE}/${id}/restore`);
}

/** 会议操作日志。 @status ready */
export function getMeetingLog(id: string): Promise<MeetingLogVO[]> {
  return get<MeetingLogVO[]>(`${BASE}/${id}/log`);
}

/** 统计看板聚合数据。 @status ready */
export function getStatistics(): Promise<StatisticsVO> {
  return get<StatisticsVO>(`${BASE}/statistics`);
}

/** 新增或编辑议题（按 id 判定）。 @status ready */
export function saveAgenda(data: AgendaSaveDTO): Promise<AgendaVO> {
  return post<AgendaVO>(`${BASE}/agenda/save`, data);
}

/** 删除议题并连续化排序。 @status ready */
export function removeAgenda(id: string, meetingId: string): Promise<void> {
  return removeVoid(`${BASE}/agenda/${id}`, { meetingId });
}

/** 批量添加参与人（按姓名去重）。 @status ready */
export function addParticipants(id: string, list: ParticipantInput[]): Promise<AddedVO> {
  return post<AddedVO>(`${BASE}/${id}/participants`, { list });
}

/** 移除参与人。 @status ready */
export function removeParticipant(id: string, participantId: string): Promise<void> {
  return removeVoid(`${BASE}/${id}/participants/${participantId}`);
}

/** 扫码链接校验：会议存在 + 签到码一致 + 状态允许签到。 @status ready */
export function checkSigninLink(params: { meetingId: string; code: string }): Promise<SigninCheckVO> {
  return get<SigninCheckVO>(`${BASE}/signin/check`, params);
}

/** 派生签到码。 @status ready */
export function getSigninCode(id: string): Promise<SigninCodeVO> {
  return get<SigninCodeVO>(`${BASE}/${id}/signin-code`);
}

/** 会议签到（扫码/手动共用）。 @status ready */
export function signin(id: string, data: SigninDTO): Promise<SigninVO> {
  return post<SigninVO>(`${BASE}/${id}/signin`, data);
}

/** 签到看板记录。 @status ready */
export function listSignins(id: string): Promise<SigninVO[]> {
  return get<SigninVO[]>(`${BASE}/${id}/signins`);
}

/** 纪要正文与操作日志原子写入。 @status ready */
export function saveMinutes(data: MinutesSaveDTO): Promise<MinutesVO> {
  return post<MinutesVO>(`${BASE}/minutes/save`, data);
}

/** 登记会议材料。 @status ready */
export function uploadMaterial(data: MaterialSaveDTO): Promise<MaterialVO> {
  return post<MaterialVO>(`${BASE}/material`, data);
}

/** 移除会议材料。 @status ready */
export function removeMaterial(id: string): Promise<void> {
  return removeVoid(`${BASE}/material/${id}`);
}

/** 会议材料列表（上传时间倒序）。 @status ready */
export function listMaterials(id: string): Promise<MaterialVO[]> {
  return get<MaterialVO[]>(`${BASE}/${id}/materials`);
}

/** 追加纪要附件。 @status ready */
export function addMinutesFile(id: string, data: MinutesFileSaveDTO): Promise<MinutesFileVO> {
  return post<MinutesFileVO>(`${BASE}/${id}/minutes-file`, data);
}

/** 移除纪要附件。 @status ready */
export function removeMinutesFile(id: string, fileId: string): Promise<void> {
  return removeVoid(`${BASE}/${id}/minutes-file/${fileId}`);
}

/** 新建会议任务。 @status ready */
export function saveTask(data: TaskSaveDTO): Promise<TaskVO> {
  return post<TaskVO>(`${BASE}/task/save`, data);
}

/** 变更任务状态。 @status ready */
export function changeTaskStatus(id: string, status: TaskVO['status']): Promise<TaskVO> {
  return post<TaskVO>(`${BASE}/task/${id}/status`, { status });
}

/** 任务催办留痕（本期不发送通知）。 @status ready */
export function urgeTask(id: string): Promise<void> {
  return postVoid(`${BASE}/task/${id}/urge`);
}

/** 会议任务列表。 @status ready */
export function listTasks(id: string): Promise<TaskVO[]> {
  return get<TaskVO[]>(`${BASE}/${id}/tasks`);
}

// 供演示层适配复用：附件是议程与纪要共用的形状，统一从这里取类型，避免两处各写一份。
export type { MeetingFileVO };
