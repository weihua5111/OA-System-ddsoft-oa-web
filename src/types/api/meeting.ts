// 会议中心后台 DTO：字段对齐后端契约 §5 与演示层 demo/types.ts，出参统一驼峰。
// 雪花 ID 用 string 承接，避免 JS Number 精度丢失；日期/时间保持前端既有的字符串口径。

export type RoomStatus = 'enabled' | 'disabled' | 'maintenance';
export type ReservationStatus = 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'released';
export type ReservationSource = 'direct' | 'meeting';
export type MeetingStatus = 'draft' | 'published' | 'ongoing' | 'completed' | 'archived' | 'cancelled';
export type ReplyStatus = 'pending' | 'accepted' | 'declined';
export type TaskStatus = 'todo' | 'doing' | 'done' | 'blocked' | 'cancelled';
export type SigninType = 'qr' | 'manual';
export type MaterialCategory = 'minutes' | 'document' | 'video' | 'other';
export type MaterialRole = 'publisher' | 'assistant' | 'recorder' | 'participant';

// 分页字段名对齐后端领域层 PageResult（rows/total/pageNum/pageSize，全仓统一口径）。
export interface PageVO<T> {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

export interface MeetingInfoVO {
  module: 'meeting';
  version: string;
  ready: boolean;
}

export interface RoomImageVO {
  id: string;
  name: string;
  url: string;
  kind: '3d' | 'bird' | 'floorplan' | 'photo';
}

export interface RoomVO {
  id: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  devices: string[];
  services: string[];
  images: RoomImageVO[];
  photos: number;
  openDays: number[];
  openBegin: string;
  openEnd: string;
  status: RoomStatus;
  sort: number;
  remark: string;
}

export interface RoomQuery {
  pageNum?: number;
  pageSize?: number;
  building?: string;
  floor?: string;
  status?: RoomStatus;
  keyword?: string;
  capacityMin?: number;
}

export type RoomSaveDTO = Omit<RoomVO, 'id'> & { id?: string };

export interface RoomImageDTO {
  roomId: string;
  name: string;
  url: string;
  kind: RoomImageVO['kind'];
}

export interface RoomCalendarQuery {
  date?: string;
  startDate?: string;
  endDate?: string;
}

export interface ReservationVO {
  id: string;
  roomId: string;
  date: string;
  start: string;
  end: string;
  title: string;
  owner: string;
  ownerId: string;
  dept: string;
  services: string[];
  source: ReservationSource;
  meetingId?: string;
  status: ReservationStatus;
}

export interface CheckVO {
  available: boolean;
  conflicts: ReservationVO[];
}

export interface ConflictCheckDTO {
  roomId: string;
  date: string;
  start: string;
  end: string;
  excludeId?: string;
}

export type ReservationSaveDTO = Omit<ReservationVO, 'id' | 'status'> & {
  id?: string;
  requestId?: string;
};

export interface ReservationQuery {
  pageNum?: number;
  pageSize?: number;
  status?: ReservationStatus;
}

export interface MeetingFileVO {
  id: string;
  name: string;
  url: string;
  size: number;
  fileType?: string;
}

export interface AgendaVO {
  id: string;
  meetingId: string;
  sort: number;
  title: string;
  speaker: string;
  dept: string;
  minutes: number;
  conclusion: string;
  done: boolean;
  files?: MeetingFileVO[];
}

export interface ParticipantVO {
  id: string;
  meetingId: string;
  name: string;
  dept: string;
  role: 'host' | 'recorder' | 'member';
  reply: ReplyStatus;
  signin: boolean;
}

export interface SigninVO {
  id: string;
  meetingId: string;
  name: string;
  dept: string;
  time: string;
  type: SigninType;
}

export interface MinutesFileVO {
  id: string;
  name: string;
  url: string;
  size: number;
  fileType?: string;
  uploader: string;
  uploadedAt: string;
}

export interface MeetingLogVO {
  id: string;
  meetingId: string;
  time: string;
  action: string;
  operator: string;
  detail: string;
}

export interface TaskVO {
  id: string;
  meetingId: string;
  title: string;
  assignee: string;
  dept: string;
  due: string;
  status: TaskStatus;
  priority: 'high' | 'medium' | 'low';
  source: string;
  description?: string;
  doneTime?: string;
  externalTaskId?: string;
}

export interface MaterialVO {
  id: string;
  meetingId: string;
  name: string;
  category: MaterialCategory;
  role: MaterialRole;
  uploader: string;
  size: number;
  uploadedAt: string;
  url?: string;
  fileType?: string;
}

// 列表接口也带齐演示层 Meeting 的字段，页面无需为「列表态 / 详情态」维护两套形状。
export interface MeetingVO {
  id: string;
  code: string;
  title: string;
  type: string;
  status: MeetingStatus;
  roomId: string;
  date: string;
  start: string;
  end: string;
  deadline: string;
  host: string;
  recorder: string;
  content: string;
  noticeChannels: string[];
  remindMinutes: number;
  agenda: AgendaVO[];
  participants: ParticipantVO[];
  signins: SigninVO[];
  signinCode?: string;
  tasks: TaskVO[];
  logs: MeetingLogVO[];
  minutes: string;
  minutesFiles?: MinutesFileVO[];
  attachments: number;
  archivedAt?: string;
  createdAt: string;
}

export type MeetingDetailVO = MeetingVO;

export interface MeetingQuery {
  pageNum?: number;
  pageSize?: number;
  status?: MeetingStatus;
  type?: string;
  keyword?: string;
  host?: string;
  dateFrom?: string;
  dateTo?: string;
  mine?: boolean;
}

export interface MeetingSaveDTO {
  id?: string;
  title: string;
  type: string;
  roomId: string;
  date: string;
  start: string;
  end: string;
  deadline?: string;
  host: string;
  recorder?: string;
  content?: string;
  noticeChannels: string[];
  remindMinutes: number;
}

export interface AgendaSaveDTO {
  meetingId: string;
  id?: string;
  sort?: number;
  title: string;
  speaker?: string;
  dept?: string;
  minutes?: number;
  conclusion?: string;
  done?: boolean;
  files?: MeetingFileVO[];
}

export interface ParticipantInput {
  name: string;
  dept?: string;
  role?: ParticipantVO['role'];
}

export interface AddedVO {
  added: number;
}

export interface SigninCheckVO {
  valid: boolean;
  meeting?: {
    id: string;
    title: string;
    date: string;
    start: string;
    end: string;
    host: string;
    status: MeetingStatus;
  };
  reason?: string;
}

export interface SigninCodeVO {
  code: string;
}

export interface SigninDTO {
  name: string;
  dept?: string;
  type: SigninType;
  code?: string;
}

export interface MinutesSaveDTO {
  meetingId: string;
  content: string;
}

export interface MinutesVO {
  meetingId: string;
  content: string;
}

export interface MaterialSaveDTO {
  meetingId: string;
  name: string;
  category: MaterialCategory;
  role: MaterialRole;
  uploader: string;
  size: number;
  url?: string;
  fileType?: string;
}

export interface MinutesFileSaveDTO {
  name: string;
  url: string;
  size: number;
  fileType?: string;
  uploader?: string;
}

export interface TaskSaveDTO {
  meetingId: string;
  title: string;
  assignee?: string;
  dept?: string;
  due?: string;
  status?: TaskStatus;
  priority?: TaskVO['priority'];
  source?: string;
  description?: string;
  externalTaskId?: string;
}

export interface StatisticsVO {
  total: number;
  published: number;
  ongoing: number;
  completed: number;
  today: number;
  rooms: number;
  roomsEnabled: number;
  todayReservations: number;
  pendingTasks: number;
  overdueTasks: number;
  signins: number;
  closeRate: number;
}
