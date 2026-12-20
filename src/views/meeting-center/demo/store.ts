// 20261218-chenweihua：会议中心演示状态层（静态数据 + 本地乐观更新 + 撤销）。
// 依赖：demo/data、demo/types。被依赖：meeting-center-shell、各演示页。
// 约束：单一 reactive 数据源；所有写操作给 toast + undo；冲突判定口径只在此处定义一次，页面不另建规则。
//       后端落地后整层移除，页面改读 service/api/meeting。
import { computed, reactive, ref, watch } from 'vue';
import { demoMode } from './mode';
import { TODAY, seedMaterials, seedMeetings, seedReservations, seedRooms } from './data';
import type {
  Agenda,
  Meeting,
  MeetingFile,
  MeetingMaterial,
  MeetingRoom,
  MeetingStatus,
  MeetingTask,
  MinutesFile,
  Participant,
  Reservation,
  RoomImage,
  SigninRecord,
  Toast
} from './types';

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

let idCounter = 9000;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${idCounter}`;
}

export const db = reactive({
  rooms: clone(seedRooms),
  reservations: clone(seedReservations),
  meetings: clone(seedMeetings),
  materials: clone(seedMaterials)
});

/**
 * 20261218：演示数据本机持久化（localStorage）+ 跨标签实时同步。
 * 目的：扫码签到页（/meeting-signin）与签到看板在同一浏览器不同标签打开时，签到结果能实时互通；
 * 同一页面内的「模拟扫码」不走这里也直接生效。正式版由后端实时推送，本段随演示层整体移除。
 * 版本/日期不匹配（如隔天打开）自动丢弃，避免演示数据过期或字段结构变更导致渲染报错。
 */
const DB_KEY = 'mc-demo-db';
const DB_VERSION = 1;
let applyingRemote = false;
let persistTimer: number | undefined;

function applySnapshot(raw: string): boolean {
  try {
    const data = JSON.parse(raw);
    if (!data || data.v !== DB_VERSION || data.day !== TODAY) return false;
    // 四个集合全空＝此前后台态报错清空后被旧版 persist 写入的污染快照；
    // 丢弃它，让 db 保持本文件顶部的种子初值，避免演示开关开着却全空。
    if (
      Array.isArray(data.rooms) &&
      Array.isArray(data.reservations) &&
      Array.isArray(data.meetings) &&
      Array.isArray(data.materials) &&
      data.rooms.length === 0 &&
      data.reservations.length === 0 &&
      data.meetings.length === 0 &&
      data.materials.length === 0
    )
      return false;
    applyingRemote = true;
    if (Array.isArray(data.rooms)) db.rooms.splice(0, db.rooms.length, ...data.rooms);
    if (Array.isArray(data.reservations)) db.reservations.splice(0, db.reservations.length, ...data.reservations);
    if (Array.isArray(data.meetings)) db.meetings.splice(0, db.meetings.length, ...data.meetings);
    if (Array.isArray(data.materials)) db.materials.splice(0, db.materials.length, ...data.materials);
    window.setTimeout(() => {
      applyingRemote = false;
    }, 0);
    return true;
  } catch {
    applyingRemote = false;
    return false;
  }
}

function persist(): void {
  // 后台态数据来自接口，不写进演示快照，否则切回演示或跨标签刷新会串入雪花 ID 数据。
  if (!demoMode.value) return;
  try {
    window.localStorage.setItem(
      DB_KEY,
      JSON.stringify({
        v: DB_VERSION,
        day: TODAY,
        rooms: db.rooms,
        reservations: db.reservations,
        meetings: db.meetings,
        materials: db.materials
      })
    );
  } catch {
    // 隐私模式 / 配额不足：退化为纯内存演示，不阻断交互
  }
}

// 后台态启动时也不应用演示快照，避免子页在回填完成前短暂看到演示数据。
if (demoMode.value) {
  try {
    const stored = window.localStorage.getItem(DB_KEY);
    if (stored) applySnapshot(stored);
  } catch {
    // 存储不可用时忽略
  }
}

watch(
  db,
  () => {
    if (applyingRemote) return;
    window.clearTimeout(persistTimer);
    persistTimer = window.setTimeout(persist, 100);
  },
  { deep: true }
);

window.addEventListener('storage', e => {
  // 后台态忽略其它标签的演示快照更新，两个模式的数据始终隔离。
  if (!demoMode.value) return;
  if (e.key === DB_KEY && e.newValue) applySnapshot(e.newValue);
});

export const toasts = ref<Toast[]>([]);

export function pushToast(type: Toast['type'], text: string, undo?: () => void): void {
  const id = nextId('toast');
  toasts.value.push({ id, type, text, undo });
  window.setTimeout(() => dismissToast(id), undo ? 7000 : 3800);
}

/** 归档/取消会议只读：除「会议归档」页恢复归档外，任何写操作一律拦截（页面隐藏入口 + store 双保险） */
function lockedReason(meeting: Meeting): string {
  if (meeting.status === 'archived') return '会议已归档，仅可查看，不能再操作';
  if (meeting.status === 'cancelled') return '会议已取消，不能再操作';
  return '';
}

export function guardLocked(meeting: Meeting | undefined | null): boolean {
  if (!meeting) return false;
  const reason = lockedReason(meeting);
  if (reason) {
    pushToast('warning', reason);
    return true;
  }
  return false;
}

export function dismissToast(id: string): void {
  toasts.value = toasts.value.filter(t => t.id !== id);
}

/** 分钟数：HH:mm → int，用于半开区间比较 */
function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

/** 半开区间重叠判定：左闭右开，首尾相接不算冲突（口径与规划文档 §4.3 一致） */
export function isOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

export interface ConflictCheckArgs {
  roomId: string;
  date: string;
  start: string;
  end: string;
  excludeId?: string;
}

/** 冲突检测：返回占用该时段的预定；排除已取消/已释放及自身 */
export function findConflicts(args: ConflictCheckArgs): Reservation[] {
  return db.reservations.filter(
    r =>
      r.roomId === args.roomId &&
      r.date === args.date &&
      r.id !== args.excludeId &&
      r.status !== 'cancelled' &&
      r.status !== 'released' &&
      isOverlap(args.start, args.end, r.start, r.end)
  );
}

/** 时段是否已过去：日期 + 开始时间早于当前即视为过去（按分钟口径，本地时区） */
export function isPastSlot(date: string, start: string): boolean {
  const at = new Date(`${date}T${start}:00`).getTime();
  return Number.isFinite(at) && at < Date.now();
}

/** 开放日与开放时段校验；0=周日，1=周一…6=周六 */
export function roomAvailable(room: MeetingRoom, date: string, start: string, end: string): string | null {
  if (toMinutes(start) >= toMinutes(end)) return '开始时间必须早于结束时间';
  if (room.status !== 'enabled') return `会议室当前为${room.status === 'maintenance' ? '维护中' : '停用'}状态`;
  if (isPastSlot(date, start)) return '不能预定已经过去的时间，请选择当前时刻之后的时段';
  const d = new Date(`${date}T00:00:00`);
  const day = d.getDay();
  if (!room.openDays.includes(day)) {
    // 20261218：说清是「星期几不开放」并列出开放日，避免被误读为时段判断错误
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const openText = [...room.openDays]
      .sort((a, b) => a - b)
      .map(x => names[x]?.replace('周', '') || '')
      .join('、');
    return `${names[day]}不开放（开放日：${openText}）`;
  }
  if (toMinutes(start) < toMinutes(room.openBegin) || toMinutes(end) > toMinutes(room.openEnd)) {
    return `超出开放时段 ${room.openBegin}-${room.openEnd}`;
  }
  return null;
}

export interface RoomSaveArgs {
  id?: string;
  payload: Omit<MeetingRoom, 'id'>;
}

export function saveRoom(args: RoomSaveArgs): MeetingRoom {
  const before = args.id ? clone(db.rooms.find(r => r.id === args.id)) : null;
  let saved: MeetingRoom;
  if (args.id) {
    saved = { ...args.payload, id: args.id };
    const idx = db.rooms.findIndex(r => r.id === args.id);
    if (idx >= 0) db.rooms[idx] = saved;
    else db.rooms.push(saved);
  } else {
    saved = { ...args.payload, id: nextId('r') };
    db.rooms.push(saved);
  }
  const name = saved.name;
  pushToast(
    'success',
    args.id ? `已保存会议室「${name}」` : `已新增会议室「${name}」`,
    before ? () => restoreRoom(before) : undefined
  );
  return saved;
}

function restoreRoom(room: MeetingRoom): void {
  const idx = db.rooms.findIndex(r => r.id === room.id);
  if (idx >= 0) db.rooms[idx] = room;
}

/** 会议室图库上传：3D 效果图 / 平面图 / 实景照；演示态存 dataURL，正式版改为 fileId */
export function addRoomImage(roomId: string, name: string, url: string, kind: RoomImage['kind']): void {
  const room = db.rooms.find(r => r.id === roomId);
  if (!room) return;
  room.images.unshift({ id: nextId('img'), name, url, kind });
  room.photos = room.images.length;
  pushToast(
    'success',
    `已上传${kind === 'floorplan' ? '平面图' : kind === 'bird' ? '鸟瞰图' : kind === '3d' ? '实景角度图' : '照片'}「${name}」`
  );
}

export function removeRoomImage(roomId: string, imageId: string): void {
  const room = db.rooms.find(r => r.id === roomId);
  if (!room) return;
  const idx = room.images.findIndex(i => i.id === imageId);
  if (idx < 0) return;
  const before = clone(room.images[idx]);
  room.images.splice(idx, 1);
  room.photos = room.images.length;
  pushToast('success', `已移除「${before.name}」`, () => {
    room.images.splice(idx, 0, before);
    room.photos = room.images.length;
  });
}

/** 按会议查关联占用（详情里展示该场会议申请的服务） */
export function reservationOfMeeting(meetingId: string): Reservation | undefined {
  return db.reservations.find(v => v.meetingId === meetingId && v.status !== 'cancelled' && v.status !== 'released');
}

export function removeRoom(id: string): void {
  const idx = db.rooms.findIndex(r => r.id === id);
  if (idx < 0) return;
  const before = clone(db.rooms[idx]);
  db.rooms.splice(idx, 1);
  pushToast('success', `已删除会议室「${before.name}」`, () => db.rooms.splice(idx, 0, before));
}

export interface ReservationSaveArgs {
  id?: string;
  payload: Omit<Reservation, 'id'>;
}

export function saveReservation(args: ReservationSaveArgs): boolean {
  const conflict = findConflicts({
    roomId: args.payload.roomId,
    date: args.payload.date,
    start: args.payload.start,
    end: args.payload.end,
    excludeId: args.id
  });
  const room = db.rooms.find(r => r.id === args.payload.roomId);
  const openError = room
    ? roomAvailable(room, args.payload.date, args.payload.start, args.payload.end)
    : '会议室不存在';
  if (conflict.length || openError) {
    pushToast('error', openError || `时段冲突：${conflict[0].title}（${conflict[0].start}-${conflict[0].end}）`);
    return false;
  }
  const before = args.id ? clone(db.reservations.find(r => r.id === args.id)) : null;
  if (args.id) {
    const idx = db.reservations.findIndex(r => r.id === args.id);
    if (idx >= 0) db.reservations[idx] = { ...args.payload, id: args.id };
  } else {
    db.reservations.push({ ...args.payload, id: nextId('v') });
  }
  pushToast(
    'success',
    '预定已保存',
    before
      ? () => {
          const idx = db.reservations.findIndex(r => r.id === args.id);
          if (idx >= 0) db.reservations[idx] = before;
        }
      : undefined
  );
  return true;
}

export function cancelReservation(id: string): void {
  const idx = db.reservations.findIndex(r => r.id === id);
  if (idx < 0) return;
  const before = db.reservations[idx].status;
  db.reservations[idx].status = 'cancelled';
  pushToast('success', '预定已取消', () => {
    if (db.reservations[idx]) db.reservations[idx].status = before;
  });
}

export interface MeetingSaveArgs {
  id?: string;
  payload: Partial<Meeting>;
}

export function saveMeeting(args: MeetingSaveArgs): Meeting {
  const before = args.id ? clone(db.meetings.find(m => m.id === args.id)) : null;
  if (args.id) {
    const existing = db.meetings.find(m => m.id === args.id);
    if (existing && guardLocked(existing)) return existing;
    const idx = db.meetings.findIndex(m => m.id === args.id);
    if (idx >= 0) db.meetings[idx] = { ...db.meetings[idx], ...args.payload };
  } else {
    const n = db.meetings.length + 1;
    const base: Meeting = {
      id: nextId('m'),
      code: `MT${db.meetings[0]?.date.replace(/-/g, '') || '20261218'}${String(n).padStart(3, '0')}`,
      title: args.payload.title || '未命名会议',
      type: args.payload.type || '例会',
      status: 'draft',
      roomId: args.payload.roomId || '',
      date: args.payload.date || TODAY,
      start: args.payload.start || '09:00',
      end: args.payload.end || '10:00',
      deadline: args.payload.deadline || '',
      host: args.payload.host || '陈炜华',
      recorder: args.payload.recorder || '',
      content: args.payload.content || '',
      noticeChannels: args.payload.noticeChannels || [],
      remindMinutes: args.payload.remindMinutes || 15,
      agenda: [],
      participants: [],
      signins: [],
      tasks: [],
      logs: [
        {
          id: nextId('l'),
          time: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
          action: '创建会议',
          operator: '陈炜华',
          detail: '新建会议并保存草稿'
        }
      ],
      minutes: '',
      attachments: 0,
      createdAt: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`
    };
    db.meetings.unshift({ ...base, ...args.payload });
  }
  const m = args.id ? db.meetings.find(x => x.id === args.id) : db.meetings[0];
  pushToast('success', args.id ? '会议已保存' : '会议草稿已创建', before ? () => restoreMeeting(before) : undefined);
  return m as Meeting;
}

function restoreMeeting(meeting: Meeting): void {
  const idx = db.meetings.findIndex(m => m.id === meeting.id);
  if (idx >= 0) db.meetings[idx] = meeting;
}

/* ---------- 会议议程管理（新建/编辑/删除，详情页与新建会议共用） ---------- */

export interface AgendaInput {
  title: string;
  speaker?: string;
  dept?: string;
  minutes?: number;
  conclusion?: string;
  /** 议题附件（不传表示不改动） */
  files?: MeetingFile[];
}

/** 议题序号重排：删除后保持 1..n 连续 */
function renumberAgenda(meeting: Meeting): void {
  meeting.agenda.forEach((a, i) => {
    a.sort = i + 1;
  });
}

function agendaLog(meeting: Meeting, action: string, detail: string): void {
  meeting.logs.push({
    id: nextId('l'),
    time: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
    action,
    operator: '陈炜华',
    detail
  });
}

export function addAgenda(meetingId: string, input: AgendaInput): Agenda | undefined {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return undefined;
  const title = input.title.trim();
  if (!title) return undefined;
  const item: Agenda = {
    id: nextId('a'),
    sort: meeting.agenda.reduce((max, a) => Math.max(max, a.sort), 0) + 1,
    title,
    speaker: (input.speaker || '').trim() || '待定',
    dept: (input.dept || '').trim(),
    minutes: Math.max(1, Number(input.minutes) || 15),
    conclusion: (input.conclusion || '').trim(),
    done: false,
    files: input.files?.length ? clone(input.files) : undefined
  };
  meeting.agenda.push(item);
  agendaLog(meeting, '添加议题', `${item.sort}. ${item.title}（${item.speaker} · ${item.minutes} 分钟）`);
  pushToast('success', `已添加议题「${title}」`, () => {
    const idx = meeting.agenda.findIndex(a => a.id === item.id);
    if (idx >= 0) meeting.agenda.splice(idx, 1);
    renumberAgenda(meeting);
  });
  return item;
}

export function updateAgenda(
  meetingId: string,
  agendaId: string,
  patch: Partial<AgendaInput> & { done?: boolean }
): boolean {
  const meeting = db.meetings.find(m => m.id === meetingId);
  const item = meeting?.agenda.find(a => a.id === agendaId);
  if (!meeting || !item || guardLocked(meeting)) return false;
  const before = clone(item);
  if (patch.title !== undefined) item.title = patch.title.trim() || item.title;
  if (patch.speaker !== undefined) item.speaker = patch.speaker.trim() || item.speaker;
  if (patch.dept !== undefined) item.dept = patch.dept.trim();
  if (patch.minutes !== undefined) item.minutes = Math.max(1, Number(patch.minutes) || item.minutes);
  if (patch.conclusion !== undefined) item.conclusion = patch.conclusion.trim();
  if (patch.files !== undefined) item.files = patch.files.length ? clone(patch.files) : undefined;
  if (patch.done !== undefined) item.done = patch.done;
  agendaLog(meeting, '编辑议题', `${item.sort}. ${item.title}`);
  pushToast('success', `已更新议题「${item.title}」`, () => {
    Object.assign(item, before);
  });
  return true;
}

export function removeAgenda(meetingId: string, agendaId: string): void {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return;
  const idx = meeting.agenda.findIndex(a => a.id === agendaId);
  if (idx < 0) return;
  const before = clone(meeting.agenda[idx]);
  meeting.agenda.splice(idx, 1);
  renumberAgenda(meeting);
  agendaLog(meeting, '删除议题', `${before.title}`);
  pushToast('success', `已删除议题「${before.title}」`, () => {
    meeting.agenda.splice(idx, 0, before);
    renumberAgenda(meeting);
  });
}

/* ---------- 会议参与人管理 ---------- */

export interface ParticipantInput {
  name: string;
  dept?: string;
  role?: Participant['role'];
}

/** 批量添加参会人（按姓名去重）；返回实际新增人数 */
export function addParticipants(meetingId: string, list: ParticipantInput[]): number {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return 0;
  const beforeLen = meeting.participants.length;
  let added = 0;
  for (const p of list) {
    const name = (p.name || '').trim();
    if (!name || meeting.participants.some(x => x.name === name)) continue;
    meeting.participants.push({
      id: nextId('p'),
      name,
      dept: (p.dept || '').trim() || '—',
      role: p.role || 'member',
      reply: 'pending',
      signin: false
    });
    added += 1;
  }
  if (!added) {
    pushToast('warning', '所选人员已在参会名单中');
    return 0;
  }
  agendaLog(meeting, '添加参会人', `新增 ${added} 人`);
  pushToast('success', `已添加 ${added} 位参会人`, () => {
    meeting.participants.splice(beforeLen);
  });
  return added;
}

export function removeParticipant(meetingId: string, participantId: string): void {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return;
  const idx = meeting.participants.findIndex(p => p.id === participantId);
  if (idx < 0) return;
  const before = clone(meeting.participants[idx]);
  meeting.participants.splice(idx, 1);
  pushToast('success', `已移除参会人「${before.name}」`, () => {
    meeting.participants.splice(idx, 0, before);
  });
}

export function changeStatus(id: string, status: MeetingStatus, action?: string): void {
  const idx = db.meetings.findIndex(m => m.id === id);
  if (idx < 0) return;
  const before = db.meetings[idx].status;
  // 已归档会议只允许「会议归档」页的恢复操作（archived → completed），其余流转一律拦截
  if (before === 'archived' && !(status === 'completed' && action === '恢复归档')) {
    pushToast('warning', '会议已归档，仅可在会议归档中恢复为已完成');
    return;
  }
  db.meetings[idx].status = status;
  if (status === 'archived') db.meetings[idx].archivedAt = `${TODAY} ${new Date().toTimeString().slice(0, 5)}`;
  if (action) {
    db.meetings[idx].logs.push({
      id: nextId('l'),
      time: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
      action,
      operator: '陈炜华',
      detail: `状态由 ${before} 变为 ${status}`
    });
  }
  pushToast('success', `会议已更新为「${status}」`, () => {
    if (db.meetings[idx]) db.meetings[idx].status = before;
  });
}

/**
 * 签到码：6 位数字，按会议 id + 会议编号纯函数派生（同一会议在各标签页/扫码页算出来一致，无需落库）。
 * 二维码链接 /meeting-signin?m=<会议id>&code=<签到码> 携带它做链接校验。
 */
export function signinCodeOf(meetingId: string): string {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting) return '';
  let h = 7;
  for (const ch of `${meeting.id}:${meeting.code}`) h = (h * 31 + ch.charCodeAt(0)) % 900000;
  return String(100000 + h);
}

/** 会议是否允许签到（草稿/已取消/已归档不允许） */
export function signinBlockedReason(meeting: Pick<Meeting, 'status'>): string | null {
  if (meeting.status === 'draft') return '会议尚未发布，暂不能签到';
  if (meeting.status === 'cancelled') return '会议已取消，无法签到';
  if (meeting.status === 'archived') return '会议已归档，签到已关闭';
  return null;
}

/**
 * 会议签到（扫码 / 手动共用）：去重、写签到记录、回写参与人状态、记操作日志，并给撤销入口。
 * 返回 true 表示签到成功，false 表示已签到/被拦截（toast 已提示原因）。
 */
export function addSignin(meetingId: string, name: string, dept: string, type: SigninRecord['type']): boolean {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting) return false;
  const trimmed = name.trim();
  if (!trimmed) return false;
  const blocked = signinBlockedReason(meeting);
  if (blocked) {
    pushToast('warning', blocked);
    return false;
  }
  if (meeting.signins.some(s => s.name === trimmed)) {
    pushToast('warning', `${trimmed} 已签到，无需重复签到`);
    return false;
  }
  const record: SigninRecord = {
    id: nextId('s'),
    name: trimmed,
    dept: dept.trim() || '—',
    type,
    time: new Date().toTimeString().slice(0, 5)
  };
  meeting.signins.push(record);
  const p = meeting.participants.find(p => p.name === trimmed);
  const prevSignin = p?.signin;
  if (p) p.signin = true;
  meeting.logs.push({
    id: nextId('l'),
    time: `${TODAY} ${record.time}`,
    action: '会议签到',
    operator: trimmed,
    detail: type === 'qr' ? '扫码签到' : '手动签到'
  });
  pushToast('success', `${trimmed} 签到成功`, () => {
    const idx = meeting.signins.findIndex(s => s.id === record.id);
    if (idx >= 0) meeting.signins.splice(idx, 1);
    if (p) p.signin = prevSignin ?? false;
  });
  return true;
}

export interface MaterialUploadArgs {
  meetingId: string;
  name: string;
  category: MeetingMaterial['category'];
  role: MeetingMaterial['role'];
  uploader: string;
  size: number;
  /** 统一附件接口返回的 fileHref */
  url?: string;
  fileType?: string;
}

/** 会议材料上传（演示态只登记元信息，正式版改为上传文件后存 fileId） */
export function addMeetingMaterial(args: MaterialUploadArgs): MeetingMaterial | undefined {
  const meeting = db.meetings.find(m => m.id === args.meetingId);
  if (guardLocked(meeting)) return undefined;
  const material: MeetingMaterial = {
    id: nextId('mat'),
    meetingId: args.meetingId,
    name: args.name,
    category: args.category,
    role: args.role,
    uploader: args.uploader,
    size: args.size,
    uploadedAt: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
    url: args.url,
    fileType: args.fileType
  };
  db.materials.unshift(material);
  if (meeting) {
    meeting.attachments += 1;
    meeting.logs.push({
      id: nextId('l'),
      time: material.uploadedAt,
      action: '上传会议材料',
      operator: args.uploader,
      detail: `${material.name}（${args.role}）`
    });
  }
  pushToast('success', `已上传材料「${args.name}」`, () => {
    const idx = db.materials.findIndex(m => m.id === material.id);
    if (idx >= 0) db.materials.splice(idx, 1);
    if (meeting) meeting.attachments = Math.max(0, meeting.attachments - 1);
  });
  return material;
}

export function removeMeetingMaterial(id: string): void {
  const idx = db.materials.findIndex(m => m.id === id);
  if (idx < 0) return;
  const target = db.meetings.find(m => m.id === db.materials[idx].meetingId);
  if (guardLocked(target)) return;
  const before = clone(db.materials[idx]);
  db.materials.splice(idx, 1);
  const meeting = db.meetings.find(m => m.id === before.meetingId);
  if (meeting) meeting.attachments = Math.max(0, meeting.attachments - 1);
  pushToast('success', `已移除材料「${before.name}」`, () => {
    db.materials.splice(idx, 0, before);
    if (meeting) meeting.attachments += 1;
  });
}

/** 会议材料列表（按上传时间倒序） */
export function materialsOf(meetingId: string): MeetingMaterial[] {
  return db.materials.filter(m => m.meetingId === meetingId);
}

/* ---------- 会议纪要附件（统一附件接口，模块 meeting） ---------- */

export interface MinutesFileInput {
  name: string;
  url: string;
  size: number;
  fileType?: string;
  uploader?: string;
}

/** 上传纪要附件：写入会议 minutesFiles、留日志、可撤销；归档/取消会议拦截 */
export function addMinutesFile(meetingId: string, input: MinutesFileInput): MinutesFile | undefined {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return undefined;
  const file: MinutesFile = {
    id: nextId('mf'),
    name: input.name,
    url: input.url,
    size: input.size,
    fileType: input.fileType || '',
    uploader: input.uploader || '陈炜华',
    uploadedAt: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`
  };
  if (!meeting.minutesFiles) meeting.minutesFiles = [];
  meeting.minutesFiles.push(file);
  meeting.logs.push({
    id: nextId('l'),
    time: file.uploadedAt,
    action: '上传纪要附件',
    operator: file.uploader,
    detail: file.name
  });
  pushToast('success', `已上传纪要附件「${file.name}」`, () => {
    const list = meeting.minutesFiles || [];
    const i = list.findIndex(x => x.id === file.id);
    if (i >= 0) list.splice(i, 1);
  });
  return file;
}

export function removeMinutesFile(meetingId: string, fileId: string): void {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return;
  const list = meeting.minutesFiles || [];
  const idx = list.findIndex(x => x.id === fileId);
  if (idx < 0) return;
  const before = clone(list[idx]);
  list.splice(idx, 1);
  pushToast('success', `已移除纪要附件「${before.name}」`, () => {
    if (!meeting.minutesFiles) meeting.minutesFiles = [];
    meeting.minutesFiles.splice(idx, 0, before);
  });
}

export function saveTask(
  meetingId: string,
  payload: Partial<MeetingTask> & { title: string }
): MeetingTask | undefined {
  const meeting = db.meetings.find(m => m.id === meetingId);
  if (!meeting || guardLocked(meeting)) return undefined;
  const task: MeetingTask = {
    id: nextId('t'),
    meetingId,
    title: payload.title,
    assignee: payload.assignee || '',
    dept: payload.dept || '',
    due: payload.due || '',
    status: payload.status || 'todo',
    priority: payload.priority || 'medium',
    source: payload.source || '手动交办',
    description: payload.description || ''
  };
  meeting.tasks.push(task);
  meeting.logs.push({
    id: nextId('l'),
    time: `${TODAY} ${new Date().toTimeString().slice(0, 5)}`,
    action: '新建会议任务',
    operator: '陈炜华',
    detail: `${task.title} → ${task.assignee || '未指定负责人'}（${task.due || '无截止日'}）`
  });
  pushToast('success', `已生成任务「${task.title}」`, () => {
    const idx = meeting.tasks.findIndex(t => t.id === task.id);
    if (idx >= 0) meeting.tasks.splice(idx, 1);
  });
  return task;
}

export function changeTaskStatus(meetingId: string, taskId: string, status: MeetingTask['status']): void {
  const meeting = db.meetings.find(m => m.id === meetingId);
  const task = meeting?.tasks.find(t => t.id === taskId);
  if (!meeting || !task || guardLocked(meeting)) return;
  const before = task.status;
  task.status = status;
  task.doneTime = status === 'done' ? new Date().toISOString().slice(0, 16).replace('T', ' ') : undefined;
  pushToast('success', '任务状态已更新', () => {
    task.status = before;
  });
}

export const stats = computed(() => {
  const meetings = db.meetings;
  return {
    total: meetings.length,
    published: meetings.filter(m => m.status === 'published').length,
    ongoing: meetings.filter(m => m.status === 'ongoing').length,
    completed: meetings.filter(m => m.status === 'completed' || m.status === 'archived').length,
    today: meetings.filter(m => m.date === TODAY).length,
    rooms: db.rooms.length,
    roomsEnabled: db.rooms.filter(r => r.status === 'enabled').length,
    todayReservations: db.reservations.filter(r => r.date === TODAY && r.status !== 'cancelled').length,
    pendingTasks: meetings.flatMap(m => m.tasks).filter(t => t.status === 'todo' || t.status === 'doing').length,
    overdueTasks: meetings.flatMap(m => m.tasks).filter(t => t.status !== 'done' && t.due < TODAY).length,
    signins: meetings.flatMap(m => m.signins).length
  };
});

/** 纯恢复初始种子快照，不弹 toast：供后台切回演示态时调用，手动重置仍走 resetDemo。 */
export function restoreSeed(): void {
  db.rooms.splice(0, db.rooms.length, ...clone(seedRooms));
  db.reservations.splice(0, db.reservations.length, ...clone(seedReservations));
  db.meetings.splice(0, db.meetings.length, ...clone(seedMeetings));
  db.materials.splice(0, db.materials.length, ...clone(seedMaterials));
}

export function resetDemo(): void {
  restoreSeed();
  pushToast('info', '演示数据已重置');
}
