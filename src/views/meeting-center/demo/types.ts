// 20261218-chenweihua：会议中心演示层数据契约。后端落地后整层移除，类型按规划文档 mt_* 表设计对齐。
// 约束：只描述静态演示所需字段；不引入框架类型；状态用字面量联合，便于窄化。

/** Naive UI 标签/按钮 type 联合，供页面做类型安全的映射，避免 string 直传触发 TS2322 */
export type TagType = 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';

export type RoomStatus = 'enabled' | 'disabled' | 'maintenance';
export type ReservationStatus = 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'released';
export type ReservationSource = 'direct' | 'meeting';
export type MeetingStatus = 'draft' | 'published' | 'ongoing' | 'completed' | 'archived' | 'cancelled';
export type ReplyStatus = 'pending' | 'accepted' | 'declined';
export type TaskStatus = 'todo' | 'doing' | 'done' | 'blocked' | 'cancelled';
export type SigninType = 'qr' | 'manual';
/** 会议材料分类：纪要 / 文档 / 视频 / 其他 */
export type MaterialCategory = 'minutes' | 'document' | 'video' | 'other';
/** 上传人在会议中的身份，用于材料责任追溯 */
export type MaterialRole = 'publisher' | 'assistant' | 'recorder' | 'participant';

export interface RoomDevice {
  key: string;
  label: string;
}

/** 会议室图片：3D 效果图 / 平面布置图 / 实景照片 */
export interface RoomImage {
  id: string;
  name: string;
  url: string;
  kind: '3d' | 'bird' | 'floorplan' | 'photo';
}

export interface MeetingRoom {
  id: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  devices: string[];
  /** 会议室可提供的会务服务 */
  services: string[];
  images: RoomImage[];
  photos: number;
  openDays: number[];
  openBegin: string;
  openEnd: string;
  status: RoomStatus;
  sort: number;
  remark: string;
}

export interface Reservation {
  id: string;
  roomId: string;
  date: string;
  start: string;
  end: string;
  title: string;
  owner: string;
  ownerId: string;
  /** 使用部门：会议室详情在隐私模式下仍展示 */
  dept: string;
  /** 本次占用申请/绑定的会务服务 */
  services: string[];
  source: ReservationSource;
  meetingId?: string;
  status: ReservationStatus;
}

export interface Agenda {
  id: string;
  sort: number;
  title: string;
  speaker: string;
  dept: string;
  minutes: number;
  conclusion: string;
  done: boolean;
  /** 议题附件（统一附件接口返回的 fileHref，随议题一起归档） */
  files?: MeetingFile[];
}

/** 附件引用：会议 / 议程条目共用，url 为统一附件接口的 fileHref（站内相对地址，可直接打开） */
export interface MeetingFile {
  id: string;
  name: string;
  url: string;
  size: number;
  fileType?: string;
}

export interface Participant {
  id: string;
  name: string;
  dept: string;
  role: 'host' | 'recorder' | 'member';
  reply: ReplyStatus;
  signin: boolean;
}

export interface SigninRecord {
  id: string;
  name: string;
  dept: string;
  time: string;
  type: SigninType;
}

export interface MeetingTask {
  id: string;
  meetingId: string;
  title: string;
  assignee: string;
  dept: string;
  due: string;
  status: TaskStatus;
  priority: 'high' | 'medium' | 'low';
  source: string;
  /** 任务说明（新建任务抽屉填写，演示态仅保存） */
  description?: string;
  doneTime?: string;
}

/** 会议材料：演示态只存文件名/大小，正式版存 fileId 并走文件模块预览 */
export interface MeetingMaterial {
  id: string;
  meetingId: string;
  name: string;
  category: MaterialCategory;
  role: MaterialRole;
  uploader: string;
  size: number;
  uploadedAt: string;
  /** 统一附件接口返回的 fileHref（/meeting/yyyy-MM/xxx），用于打开/下载；旧演示数据可能为空 */
  url?: string;
  /** 统一附件接口返回的文件类型（image/video/pdf/word/excel/ppt/text/zip/other） */
  fileType?: string;
}

/** 会议纪要附件（走统一附件接口，模块标识 meeting） */
export interface MinutesFile {
  id: string;
  name: string;
  /** 统一附件接口返回的 fileHref，直接作为站内相对地址打开 */
  url: string;
  size: number;
  fileType?: string;
  uploader: string;
  uploadedAt: string;
}

export interface MeetingLog {
  id: string;
  time: string;
  action: string;
  operator: string;
  detail: string;
}

export interface Meeting {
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
  agenda: Agenda[];
  participants: Participant[];
  signins: SigninRecord[];
  /** 签到码（6 位数字，按会议 id 稳定派生；二维码链接携带它校验，见 store.signinCodeOf） */
  signinCode?: string;
  tasks: MeetingTask[];
  logs: MeetingLog[];
  minutes: string;
  /** 纪要附件（随纪要归档；已归档会议只读） */
  minutesFiles?: MinutesFile[];
  attachments: number;
  archivedAt?: string;
  createdAt: string;
}

export interface Toast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  text: string;
  undo?: () => void;
}

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}
