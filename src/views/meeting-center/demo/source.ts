// 会议中心统一数据源：演示态走本地 store，后台态走 /api/meeting/*，页面只认本层的 WRITE 接口。
// 依赖：demo/mode、demo/store、service/api/meeting、demo/types。被依赖：外壳、11 个页面与共用组件。
// 约束：首次进入演示态沿用本地持久化数据；后台切回演示时恢复种子快照隔离两种模式；后台探测失败清空集合显示空态，绝不静默回退演示数据。
import { computed, ref } from 'vue';
import * as api from '@/service/api/meeting';
import type {
  AgendaVO,
  ConflictCheckDTO,
  MaterialVO,
  MeetingInfoVO,
  MeetingVO,
  MinutesFileVO,
  PageVO,
  ReservationVO,
  RoomVO,
  StatisticsVO,
  TaskVO
} from '@/types/api/meeting';
import { backendReady, demoMode } from './mode';
import {
  db,
  addAgenda as demoAddAgenda,
  addMeetingMaterial as demoAddMeetingMaterial,
  addMinutesFile as demoAddMinutesFile,
  addParticipants as demoAddParticipants,
  addSignin as demoAddSignin,
  cancelReservation as demoCancelReservation,
  changeStatus as demoChangeStatus,
  changeTaskStatus as demoChangeTaskStatus,
  findConflicts as demoFindConflicts,
  removeAgenda as demoRemoveAgenda,
  removeMeetingMaterial as demoRemoveMeetingMaterial,
  removeMinutesFile as demoRemoveMinutesFile,
  removeParticipant as demoRemoveParticipant,
  removeRoom as demoRemoveRoom,
  reservationOfMeeting as demoReservationOfMeeting,
  saveMeeting as demoSaveMeeting,
  saveReservation as demoSaveReservation,
  saveRoom as demoSaveRoom,
  saveTask as demoSaveTask,
  signinCodeOf as demoSigninCodeOf,
  stats as demoStats,
  updateAgenda as demoUpdateAgenda,
  guardLocked,
  isOverlap,
  materialsOf,
  pushToast,
  restoreSeed,
  roomAvailable,
  signinBlockedReason
} from './store';
import type {
  AgendaInput,
  MaterialUploadArgs,
  MinutesFileInput,
  ParticipantInput,
  ReservationSaveArgs,
  RoomSaveArgs
} from './store';
import type { Agenda, Meeting, MeetingMaterial, MeetingRoom, MeetingTask, MinutesFile, Reservation } from './types';

export { db, guardLocked, isOverlap, materialsOf, pushToast, roomAvailable, signinBlockedReason };

const backendStats = ref<StatisticsVO>({
  total: 0,
  published: 0,
  ongoing: 0,
  completed: 0,
  today: 0,
  rooms: 0,
  roomsEnabled: 0,
  todayReservations: 0,
  pendingTasks: 0,
  overdueTasks: 0,
  signins: 0,
  closeRate: 0
});

/** 页面读的是同一份 computed，后台态改为统计接口口径，不拿演示数据凑数 */
export const stats = computed(() => (demoMode.value ? demoStats.value : backendStats.value));

function toMeeting(m: MeetingVO): Meeting {
  return {
    ...m,
    agenda: m.agenda ?? [],
    participants: m.participants ?? [],
    signins: m.signins ?? [],
    tasks: m.tasks ?? [],
    logs: m.logs ?? [],
    minutes: m.minutes ?? '',
    minutesFiles: m.minutesFiles ?? [],
    attachments: m.attachments ?? 0,
    noticeChannels: m.noticeChannels ?? [],
    createdAt: m.createdAt ?? ''
  } as Meeting;
}

function merged<T extends { id: string }>(groups: (T[] | undefined)[]): T[] {
  const map = new Map<string, T>();
  groups.forEach(list => list?.forEach(row => map.set(row.id, row)));
  return [...map.values()];
}

function dateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function clearDatasets(): void {
  db.rooms.splice(0, db.rooms.length);
  db.reservations.splice(0, db.reservations.length);
  db.meetings.splice(0, db.meetings.length);
  db.materials.splice(0, db.materials.length);
  backendStats.value = {
    total: 0,
    published: 0,
    ongoing: 0,
    completed: 0,
    today: 0,
    rooms: 0,
    roomsEnabled: 0,
    todayReservations: 0,
    pendingTasks: 0,
    overdueTasks: 0,
    signins: 0,
    closeRate: 0
  };
}

let loadedMode: boolean | null = null;
let reloadSeq = 0;

/**
 * 后台分页资源拉全集：后端每页上限 100，单页请求会静默截断超出部分。
 * 先取第 1 页拿 total，再并发补齐剩余页；个别页失败只丢弃那一页，保留已取到的数据，不让资源整页空。
 * isStale 让 reload 竞态时尽早停止后续分页请求，结果最终仍由调用方的 seq 守卫兜底。
 */
async function fetchAllPages<T>(
  fetcher: (params: { pageNum: number; pageSize: number }) => Promise<PageVO<T>>,
  pageSize: number,
  isStale: () => boolean
): Promise<T[]> {
  const first = await fetcher({ pageNum: 1, pageSize });
  if (isStale()) return [];
  const total = first.total ?? first.rows.length;
  const pageCount = Math.ceil(total / pageSize);
  if (pageCount <= 1) return first.rows;
  const rest = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, i) => fetcher({ pageNum: i + 2, pageSize }).catch(() => null))
  );
  if (isStale()) return [];
  return [...first.rows, ...rest.flatMap(page => page?.rows ?? [])];
}

/**
 * 后台态回填：info 探测成功即算就绪，单个资源失败只让该资源空态。
 * 演示态不再拉接口；仅从后台切回演示时恢复种子快照，避免后台数据留在本机快照里跨刷新污染。
 */
export async function reloadMeetingData(): Promise<void> {
  reloadSeq += 1;
  const seq = reloadSeq;
  const prevMode = loadedMode;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    backendReady.value = false;
    // 后台→演示切换须丢弃后台数据；集合被历史污染清空时同样恢复种子，
    // 正常演示态（有持久化操作）保持原样，不重播种子丢失用户数据。
    const dbEmpty =
      db.rooms.length === 0 && db.reservations.length === 0 && db.meetings.length === 0 && db.materials.length === 0;
    if (prevMode === false || dbEmpty) restoreSeed();
    return;
  }
  let info: MeetingInfoVO | undefined;
  try {
    info = await api.getMeetingInfo();
  } catch {
    if (seq !== reloadSeq) return;
    clearDatasets();
    backendReady.value = false;
    return;
  }
  if (seq !== reloadSeq) return;
  backendReady.value = info?.ready !== false;

  const isStale = () => seq !== reloadSeq;
  const [roomsResult, meetingsResult, statsResult] = await Promise.allSettled([
    fetchAllPages(api.listRooms, 100, isStale),
    fetchAllPages(api.listMeetings, 100, isStale),
    api.getStatistics()
  ]);
  if (seq !== reloadSeq) return;

  const rooms: RoomVO[] = roomsResult.status === 'fulfilled' ? roomsResult.value : [];
  const meetingRows: MeetingVO[] = meetingsResult.status === 'fulfilled' ? meetingsResult.value : [];
  db.rooms.splice(0, db.rooms.length, ...(rooms as MeetingRoom[]));
  if (statsResult.status === 'fulfilled') backendStats.value = statsResult.value;

  // 列表 VO 不带聚合子表，逐场拉详情补齐议程/签到/任务，页面无需区分列表态与详情态。
  const details = await Promise.allSettled(meetingRows.map(m => api.getMeeting(String(m.id))));
  if (seq !== reloadSeq) return;
  const meetings = meetingRows.map((m, i) => {
    const detail = details[i];
    return toMeeting(detail.status === 'fulfilled' ? detail.value : m);
  });
  db.meetings.splice(0, db.meetings.length, ...meetings);

  const range = { startDate: dateOffset(-60), endDate: dateOffset(60) };
  const [calendars, materials] = await Promise.all([
    Promise.allSettled(rooms.map(r => api.roomCalendar(String(r.id), range))),
    Promise.allSettled(meetings.map(m => api.listMaterials(m.id)))
  ]);
  if (seq !== reloadSeq) return;
  const reservations = calendars
    .filter((r): r is PromiseFulfilledResult<ReservationVO[]> => r.status === 'fulfilled')
    .map(r => r.value);
  db.reservations.splice(0, db.reservations.length, ...(merged(reservations) as Reservation[]));
  const materialRows = materials
    .filter((r): r is PromiseFulfilledResult<MaterialVO[]> => r.status === 'fulfilled')
    .map(r => r.value);
  db.materials.splice(0, db.materials.length, ...(merged(materialRows) as MeetingMaterial[]));
}

/** 外壳 setup 同步调用：演示态同步返回，后台态异步回填，子页 mounted 时演示数据已就位 */
export async function ensureMeetingData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadMeetingData();
}

// 只在演示态可用的本地规则；后台态读取的是从接口回填的真实集合，判定口径不变。
export function findConflicts(args: ConflictCheckDTO): Reservation[] {
  return demoFindConflicts(args);
}

/**
 * 拖拽预览用同步本地规则、提交门禁用后端权威端点，两者职责不同：
 * 本地 findConflicts 服务高频 pointer 事件的实时标红，提交时才查全库，
 * 以覆盖 ±60 天日历窗口之外的占用并与后端行锁判定保持一致；请求失败向上抛出，不吞成放行。
 */
export async function checkConflictsAsync(
  args: ConflictCheckDTO
): Promise<Array<{ title: string; start: string; end: string }>> {
  if (demoMode.value) {
    return demoFindConflicts(args).map(r => ({ title: r.title, start: r.start, end: r.end }));
  }
  const vo = await api.checkConflict(args);
  return vo.conflicts.map(r => ({ title: r.title, start: r.start, end: r.end }));
}

export function reservationOfMeeting(meetingId: string): Reservation | undefined {
  return demoReservationOfMeeting(meetingId);
}

export function signinCodeOf(meetingId: string): string {
  if (demoMode.value) return demoSigninCodeOf(meetingId);
  // 后台签到码由领域服务派生后随 VO 返回，不在前端重算，避免 id/code 不一致时给出错误码。
  return db.meetings.find(m => m.id === meetingId)?.signinCode || '';
}

/**
 * 后台写操作只更新回包对应的记录，不再每次全量重拉（首屏回填已是 ~200 个请求量级）。
 * 新增按 id 去重并维护排序，删除只移除命中 id，避免页内列表出现重复或错位。
 */
function upsertById<T extends { id: string }>(rows: T[], row: T, before?: (a: T, b: T) => number): void {
  const idx = rows.findIndex(r => r.id === row.id);
  if (idx >= 0) {
    rows.splice(idx, 1, row);
    return;
  }
  const at = before ? rows.findIndex(r => before(r, row) > 0) : -1;
  if (at >= 0) rows.splice(at, 0, row);
  else rows.push(row);
}

function removeById<T extends { id: string }>(rows: T[], id: string): void {
  const idx = rows.findIndex(r => r.id === id);
  if (idx >= 0) rows.splice(idx, 1);
}

/** 只影响一场会议的写操作：一次详情请求替代全量回填，同时带回后端新生成的子表 id */
async function refreshMeeting(meetingId: string): Promise<void> {
  if (demoMode.value) return;
  try {
    const detail = await api.getMeeting(meetingId);
    const idx = db.meetings.findIndex(m => m.id === meetingId);
    if (idx >= 0) db.meetings.splice(idx, 1, toMeeting(detail));
  } catch {
    // 单场详情失败不影响其它集合，保留本地现状等待下次整页回填
  }
}

/** 状态流转会改变统计口径，单独取一次统计接口，不重拉详情/日历/材料 */
async function refreshStats(): Promise<void> {
  try {
    backendStats.value = await api.getStatistics();
  } catch {
    // 统计失败保留上次值，不让整页操作失败
  }
}

export async function saveRoom(args: RoomSaveArgs): Promise<MeetingRoom> {
  if (demoMode.value) return demoSaveRoom(args);
  const saved = await api.saveRoom({ ...args.payload, id: args.id });
  const room = saved as MeetingRoom;
  upsertById(db.rooms, room, (a, b) => a.sort - b.sort);
  return room;
}

export async function removeRoom(id: string): Promise<void> {
  if (demoMode.value) {
    demoRemoveRoom(id);
    return;
  }
  await api.removeRoom(id);
  removeById(db.rooms, id);
}

export async function saveReservation(args: ReservationSaveArgs): Promise<boolean> {
  if (demoMode.value) return demoSaveReservation(args);
  try {
    const saved = await api.saveReservation({ ...args.payload, id: args.id });
    upsertById(db.reservations, saved as Reservation, (a, b) =>
      `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`)
    );
    pushToast('success', '预定已保存');
    return true;
  } catch {
    // 请求层已按后端中文 msg 弹提示，这里只返回失败，不叠加通用文案
    return false;
  }
}

export async function cancelReservation(id: string): Promise<void> {
  if (demoMode.value) {
    demoCancelReservation(id);
    return;
  }
  await api.cancelReservation(id);
  const row = db.reservations.find(r => r.id === id);
  if (row) row.status = 'cancelled';
}

export async function saveMeeting(args: { id?: string; payload: Partial<Meeting> }): Promise<Meeting> {
  if (demoMode.value) return demoSaveMeeting(args);
  const payload = args.payload;
  const saved = await api.saveMeeting({
    id: args.id,
    title: payload.title || '未命名会议',
    type: payload.type || '例会',
    roomId: payload.roomId || '',
    date: payload.date || '',
    start: payload.start || '09:00',
    end: payload.end || '10:00',
    deadline: payload.deadline || '',
    host: payload.host || '',
    recorder: payload.recorder || '',
    content: payload.content || '',
    noticeChannels: payload.noticeChannels || [],
    remindMinutes: payload.remindMinutes || 15
  });
  const existing = db.meetings.find(m => m.id === saved.id);
  if (!existing) {
    const created = toMeeting(saved);
    db.meetings.unshift(created);
    return created;
  }
  // 回包可能只有列表字段：只覆盖标量，保留本地已有的议程/任务等聚合子表，避免详情被清空。
  Object.assign(existing, {
    code: saved.code,
    title: saved.title,
    type: saved.type,
    roomId: saved.roomId,
    date: saved.date,
    start: saved.start,
    end: saved.end,
    deadline: saved.deadline,
    host: saved.host,
    recorder: saved.recorder,
    content: saved.content,
    noticeChannels: saved.noticeChannels,
    remindMinutes: saved.remindMinutes,
    signinCode: saved.signinCode ?? existing.signinCode,
    attachments: saved.attachments ?? existing.attachments
  });
  return existing;
}

export async function changeStatus(id: string, status: Meeting['status'], action?: string): Promise<void> {
  if (demoMode.value) {
    demoChangeStatus(id, status, action);
    return;
  }
  if (status === 'published') await api.publishMeeting(id);
  else if (status === 'ongoing') await api.startMeeting(id);
  else if (status === 'completed') {
    if (action === '恢复归档') await api.restoreMeeting(id);
    else await api.finishMeeting(id);
  } else if (status === 'archived') await api.archiveMeeting(id);
  else if (status === 'cancelled') await api.cancelMeeting(id);
  // 先落本地状态，即使详情请求失败页面也立即反映流转结果；再取一次详情与统计替代全量回填。
  const local = db.meetings.find(m => m.id === id);
  if (local) local.status = status;
  await Promise.all([refreshMeeting(id), refreshStats()]);
}

export async function addAgenda(meetingId: string, input: AgendaInput): Promise<Agenda | undefined> {
  if (demoMode.value) return demoAddAgenda(meetingId, input);
  try {
    const saved = await api.saveAgenda({ meetingId, ...input });
    const item = saved as AgendaVO as Agenda;
    const meeting = db.meetings.find(m => m.id === meetingId);
    if (meeting) upsertById(meeting.agenda, item, (a, b) => a.sort - b.sort);
    return item;
  } catch {
    return undefined;
  }
}

export async function updateAgenda(
  meetingId: string,
  agendaId: string,
  patch: Partial<AgendaInput> & { done?: boolean }
): Promise<boolean> {
  if (demoMode.value) return demoUpdateAgenda(meetingId, agendaId, patch);
  try {
    // 编辑态的 patch 可能只带 done/files；后端 save 要求带完整标题，故用当前值兜底。
    const current = db.meetings.find(m => m.id === meetingId)?.agenda.find(a => a.id === agendaId);
    const saved = await api.saveAgenda({
      meetingId,
      id: agendaId,
      ...patch,
      title: patch.title || current?.title || ''
    });
    const meeting = db.meetings.find(m => m.id === meetingId);
    if (meeting) upsertById(meeting.agenda, saved as AgendaVO as Agenda, (a, b) => a.sort - b.sort);
    return true;
  } catch {
    return false;
  }
}

export async function removeAgenda(meetingId: string, agendaId: string): Promise<void> {
  if (demoMode.value) {
    demoRemoveAgenda(meetingId, agendaId);
    return;
  }
  await api.removeAgenda(agendaId, meetingId);
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting) return;
  removeById(meeting.agenda, agendaId);
  // 后端删除后会把后续议题连续化，本地同步重排避免页内序号出现空洞。
  meeting.agenda.forEach((a, i) => {
    a.sort = i + 1;
  });
}

export async function addParticipants(meetingId: string, list: ParticipantInput[]): Promise<number> {
  if (demoMode.value) return demoAddParticipants(meetingId, list);
  try {
    const res = await api.addParticipants(meetingId, list);
    // 参与人 id 由后端生成且不回包，只重拉这一场会议拿聚合结果。
    await refreshMeeting(meetingId);
    return res.added;
  } catch {
    return 0;
  }
}

export async function removeParticipant(meetingId: string, participantId: string): Promise<void> {
  if (demoMode.value) {
    demoRemoveParticipant(meetingId, participantId);
    return;
  }
  await api.removeParticipant(meetingId, participantId);
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (meeting) removeById(meeting.participants, participantId);
}

export interface SigninInput {
  meetingId: string;
  name: string;
  dept: string;
  type: 'qr' | 'manual';
  code?: string;
}

export async function addSignin(input: SigninInput): Promise<boolean> {
  if (demoMode.value) return demoAddSignin(input.meetingId, input.name, input.dept, input.type);
  try {
    const saved = await api.signin(input.meetingId, {
      name: input.name,
      dept: input.dept,
      type: input.type,
      code: input.code
    });
    const meeting = db.meetings.find(m => m.id === input.meetingId);
    if (meeting) {
      meeting.signins.push({
        id: saved.id,
        name: saved.name,
        dept: saved.dept,
        time: saved.time,
        type: saved.type
      });
      const participant = meeting.participants.find(p => p.name === saved.name);
      if (participant) participant.signin = true;
    }
    pushToast('success', `${input.name.trim()} 签到成功`);
    return true;
  } catch {
    return false;
  }
}

export async function saveMinutes(meetingId: string, content: string): Promise<void> {
  if (demoMode.value) {
    const meeting = db.meetings.find(m => m.id === meetingId);
    if (!meeting) return;
    meeting.minutes = content;
    meeting.logs.push({
      id: `l${Date.now()}`,
      time: new Date().toTimeString().slice(0, 5),
      action: '保存纪要',
      operator: '陈炜华',
      detail: '更新纪要正文'
    });
    return;
  }
  await api.saveMinutes({ meetingId, content });
  // 纪要写入会同时追加操作日志，重拉单场详情即可同步正文与日志。
  await refreshMeeting(meetingId);
}

export async function addMeetingMaterial(args: MaterialUploadArgs): Promise<MeetingMaterial | undefined> {
  if (demoMode.value) return demoAddMeetingMaterial(args);
  try {
    const saved = await api.uploadMaterial(args);
    const material = saved as MaterialVO as MeetingMaterial;
    const idx = db.materials.findIndex(m => m.id === material.id);
    // 材料页按上传时间倒序，新增插到最前，编辑按 id 原位替换。
    if (idx >= 0) db.materials.splice(idx, 1, material);
    else db.materials.unshift(material);
    const meeting = db.meetings.find(m => m.id === args.meetingId);
    if (meeting) meeting.attachments += 1;
    return material;
  } catch {
    return undefined;
  }
}

export async function removeMeetingMaterial(id: string): Promise<void> {
  if (demoMode.value) {
    demoRemoveMeetingMaterial(id);
    return;
  }
  await api.removeMaterial(id);
  const idx = db.materials.findIndex(m => m.id === id);
  if (idx < 0) return;
  const [removed] = db.materials.splice(idx, 1);
  const meeting = db.meetings.find(m => m.id === removed.meetingId);
  if (meeting) meeting.attachments = Math.max(0, meeting.attachments - 1);
}

export async function addMinutesFile(meetingId: string, input: MinutesFileInput): Promise<MinutesFile | undefined> {
  if (demoMode.value) return demoAddMinutesFile(meetingId, input);
  try {
    const saved = await api.addMinutesFile(meetingId, input);
    const file = saved as MinutesFileVO as MinutesFile;
    const meeting = db.meetings.find(m => m.id === meetingId);
    if (meeting) {
      if (!meeting.minutesFiles) meeting.minutesFiles = [];
      upsertById(meeting.minutesFiles, file);
    }
    return file;
  } catch {
    return undefined;
  }
}

export async function removeMinutesFile(meetingId: string, fileId: string): Promise<void> {
  if (demoMode.value) {
    demoRemoveMinutesFile(meetingId, fileId);
    return;
  }
  await api.removeMinutesFile(meetingId, fileId);
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (meeting) removeById(meeting.minutesFiles || [], fileId);
}

export async function saveTask(
  meetingId: string,
  payload: Partial<MeetingTask> & { title: string }
): Promise<MeetingTask | undefined> {
  if (demoMode.value) return demoSaveTask(meetingId, payload);
  try {
    const saved = await api.saveTask({ meetingId, ...payload });
    const task = saved as TaskVO as MeetingTask;
    const meeting = db.meetings.find(m => m.id === meetingId);
    if (meeting) upsertById(meeting.tasks, task);
    return task;
  } catch {
    return undefined;
  }
}

export async function changeTaskStatus(
  meetingId: string,
  taskId: string,
  status: MeetingTask['status']
): Promise<void> {
  if (demoMode.value) {
    demoChangeTaskStatus(meetingId, taskId, status);
    return;
  }
  const saved = await api.changeTaskStatus(taskId, status);
  const task = db.meetings.find(m => m.id === meetingId)?.tasks.find(t => t.id === taskId);
  if (task) {
    task.status = saved.status;
    task.doneTime = saved.doneTime;
  }
}

export async function urgeTask(taskId: string): Promise<void> {
  if (demoMode.value) return;
  await api.urgeTask(taskId);
  // 催办只留痕，重拉所属那一场即可，不触发全量回填。
  const meeting = db.meetings.find(m => m.tasks.some(t => t.id === taskId));
  if (meeting) await refreshMeeting(meeting.id);
}
