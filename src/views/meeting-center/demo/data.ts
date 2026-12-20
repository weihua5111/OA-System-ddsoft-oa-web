// 20261218-chenweihua：会议中心静态演示种子数据。后端接入后整层移除，不由 service/api 读取。
// 约束：日期用相对今天生成，避免演示数据过期；会议室/会议/任务等关键实体互相引用 id，保证详情页可串起来。

// 效果图走 Vite 资源管线（静态 import），避免 public 路径在特定代理/预览环境下 404 或缓存撕裂
import room3d1 from '../assets/room-3d-1.png';
import room3d2 from '../assets/room-3d-2.png';
import room3d3 from '../assets/room-3d-3.png';
import room3d4 from '../assets/room-3d-4.png';
import room3d5 from '../assets/room-3d-5.png';
import room3d6 from '../assets/room-3d-6.png';
import room3d7 from '../assets/room-3d-7.png';
import room3d8 from '../assets/room-3d-8.png';
import room3d9 from '../assets/room-3d-9.png';
import room3d10 from '../assets/room-3d-10.png';
import roomAngle21 from '../assets/room-angle-2-1.png';
import roomAngle22 from '../assets/room-angle-2-2.png';
import roomAngle23 from '../assets/room-angle-2-3.png';
import roomAngle24 from '../assets/room-angle-2-4.png';
import roomAngle25 from '../assets/room-angle-2-5.png';
import roomAngle26 from '../assets/room-angle-2-6.png';
import roomAngle27 from '../assets/room-angle-2-7.png';
import roomAngle28 from '../assets/room-angle-2-8.png';
import roomAngle29 from '../assets/room-angle-2-9.png';
import roomAngle210 from '../assets/room-angle-2-10.png';
import roomBird1 from '../assets/room-bird-1.png';
import roomBird2 from '../assets/room-bird-2.png';
import roomBird3 from '../assets/room-bird-3.png';
import roomBird4 from '../assets/room-bird-4.png';
import roomBird5 from '../assets/room-bird-5.png';
import roomBird6 from '../assets/room-bird-6.png';
import roomBird7 from '../assets/room-bird-7.png';
import roomBird8 from '../assets/room-bird-8.png';
import roomBird9 from '../assets/room-bird-9.png';
import roomBird10 from '../assets/room-bird-10.png';
import type {
  Agenda,
  Meeting,
  MeetingLog,
  MeetingMaterial,
  MeetingRoom,
  MeetingTask,
  Participant,
  Reservation,
  RoomImage,
  SigninRecord
} from './types';

function offsetDay(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const TODAY = offsetDay(0);

/** 演示态当前用户：会议室详情据此判断「本人会议」，其他人只展示脱敏字段 */
export const CURRENT_USER = { id: 'u01', name: '陈炜华', dept: '总经办' };

/** 会务服务目录：会议室能提供什么、占用时可申请什么都从这里取，避免各处自造 */
export const SERVICE_CATALOG = [
  '投屏演示',
  '视频会议',
  '白板讨论',
  '同声传译',
  '茶水接待',
  '会议签到',
  '现场录像',
  'IT 支持',
  '桌牌布置',
  '鲜花绿植'
] as const;

/**
 * 每个会议室只允许使用同一套实景图的不同角度，绝不跨会议室混用。
 * 一个场景 = 主视角 + 另一站位 + 同房间鸟瞰，三张图全部由同一张原图生成。
 */
const ROOM_SCENES: string[][] = [
  [room3d1, roomAngle21, roomBird1],
  [room3d2, roomAngle22, roomBird2],
  [room3d3, roomAngle23, roomBird3],
  [room3d4, roomAngle24, roomBird4],
  [room3d5, roomAngle25, roomBird5],
  [room3d6, roomAngle26, roomBird6],
  [room3d7, roomAngle27, roomBird7],
  [room3d8, roomAngle28, roomBird8],
  [room3d9, roomAngle29, roomBird9],
  [room3d10, roomAngle210, roomBird10]
];

function roomImages(scene: number): RoomImage[] {
  const urls = ROOM_SCENES[scene - 1] || ROOM_SCENES[0];
  return urls.map((url, i) => ({
    id: `scene${scene}-img${i}`,
    name: ['主视角', '另一站位', '鸟瞰俯视'][i],
    url,
    kind: (i === 2 ? 'bird' : '3d') as RoomImage['kind']
  }));
}

export const people = [
  { id: 'u01', name: '陈炜华', dept: '总经办' },
  { id: 'u02', name: '林晓', dept: '产品部' },
  { id: 'u03', name: '王强', dept: '研发中心' },
  { id: 'u04', name: '赵敏', dept: '市场部' },
  { id: 'u05', name: '孙浩', dept: '财务部' },
  { id: 'u06', name: '周琳', dept: '人力资源部' },
  { id: 'u07', name: '吴磊', dept: '销售部' },
  { id: 'u08', name: '郑爽', dept: '客户成功部' }
];

export const seedRooms: MeetingRoom[] = [
  {
    id: 'r01',
    name: '泰山厅',
    building: '总部 A 座',
    floor: '12F',
    capacity: 30,
    devices: ['投影', '视频会议', '白板'],
    services: ['投屏演示', '视频会议', '白板讨论', '茶水接待', '会议签到', '现场录像', 'IT 支持', '桌牌布置'],
    images: roomImages(1),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '20:00',
    status: 'enabled',
    sort: 1,
    remark: '大型会议室，适合全员会与季度评审'
  },
  {
    id: 'r02',
    name: '黄山厅',
    building: '总部 A 座',
    floor: '12F',
    capacity: 16,
    devices: ['投影', '白板'],
    services: ['投屏演示', '白板讨论', '茶水接待', '会议签到', '桌牌布置'],
    images: roomImages(2),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '20:00',
    status: 'enabled',
    sort: 2,
    remark: ''
  },
  {
    id: 'r03',
    name: '华山厅',
    building: '总部 A 座',
    floor: '11F',
    capacity: 10,
    devices: ['视频会议', '电视'],
    services: ['视频会议', '投屏演示', 'IT 支持', '茶水接待'],
    images: roomImages(3),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:30',
    openEnd: '19:00',
    status: 'enabled',
    sort: 3,
    remark: ''
  },
  {
    id: 'r04',
    name: '嵩山厅',
    building: '总部 B 座',
    floor: '3F',
    capacity: 8,
    devices: ['白板'],
    services: ['白板讨论', '投屏演示', '茶水接待'],
    images: roomImages(7),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '09:00',
    openEnd: '18:00',
    status: 'enabled',
    sort: 4,
    remark: '小型讨论室'
  },
  {
    id: 'r05',
    name: '衡山厅',
    building: '总部 B 座',
    floor: '3F',
    capacity: 6,
    devices: ['电视'],
    services: ['投屏演示', '茶水接待'],
    images: roomImages(8),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '09:00',
    openEnd: '18:00',
    status: 'enabled',
    sort: 5,
    remark: ''
  },
  {
    id: 'r06',
    name: '庐山厅',
    building: '研发中心',
    floor: '2F',
    capacity: 20,
    devices: ['投影', '视频会议', '白板'],
    services: ['投屏演示', '视频会议', '白板讨论', 'IT 支持', '现场录像', '茶水接待'],
    images: roomImages(4),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '21:00',
    status: 'enabled',
    sort: 6,
    remark: ''
  },
  {
    id: 'r07',
    name: '武夷厅',
    building: '研发中心',
    floor: '2F',
    capacity: 12,
    devices: ['投影', '白板'],
    services: ['投屏演示', '白板讨论', '茶水接待'],
    images: roomImages(5),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '20:00',
    status: 'maintenance',
    sort: 7,
    remark: '空调维修中，暂停预定'
  },
  {
    id: 'r08',
    name: '雁荡厅',
    building: '总部 A 座',
    floor: '10F',
    capacity: 40,
    devices: ['投影', '视频会议', '同传', '白板'],
    services: [
      '投屏演示',
      '视频会议',
      '同声传译',
      '白板讨论',
      '会议签到',
      '现场录像',
      'IT 支持',
      '桌牌布置',
      '鲜花绿植'
    ],
    images: roomImages(9),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '20:00',
    status: 'enabled',
    sort: 8,
    remark: '报告厅，适合全员大会与培训'
  },
  {
    id: 'r09',
    name: '昆仑厅',
    building: '总部 A 座',
    floor: '10F',
    capacity: 14,
    devices: ['投影', '视频会议'],
    services: ['投屏演示', '视频会议', '茶水接待', 'IT 支持'],
    images: roomImages(6),
    photos: 3,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '20:00',
    status: 'enabled',
    sort: 9,
    remark: ''
  },
  {
    id: 'r10',
    name: '峨眉厅',
    building: '总部 B 座',
    floor: '2F',
    capacity: 6,
    devices: ['白板'],
    services: ['白板讨论', '茶水接待'],
    images: roomImages(10),
    photos: 3,
    openDays: [1, 2, 3, 4],
    openBegin: '09:00',
    openEnd: '18:00',
    status: 'disabled',
    sort: 10,
    remark: '暂不开放'
  }
];

function agenda(
  id: string,
  sort: number,
  title: string,
  speaker: string,
  dept: string,
  minutes: number,
  conclusion: string,
  done: boolean
): Agenda {
  return { id, sort, title, speaker, dept, minutes, conclusion, done };
}

function participant(
  name: string,
  dept: string,
  role: Participant['role'],
  reply: Participant['reply'],
  signin: boolean
): Participant {
  return { id: `p${Math.random().toString(36).slice(2, 8)}`, name, dept, role, reply, signin };
}

function signin(name: string, dept: string, time: string, type: SigninRecord['type']): SigninRecord {
  return { id: `s${Math.random().toString(36).slice(2, 8)}`, name, dept, time, type };
}

function task(
  id: string,
  meetingId: string,
  title: string,
  assignee: string,
  dept: string,
  due: string,
  status: MeetingTask['status'],
  priority: MeetingTask['priority'],
  source: string
): MeetingTask {
  return {
    id,
    meetingId,
    title,
    assignee,
    dept,
    due,
    status,
    priority,
    source,
    doneTime: status === 'done' ? `${due} 16:20` : undefined
  };
}

function log(time: string, action: string, operator: string, detail: string): MeetingLog {
  return { id: `l${Math.random().toString(36).slice(2, 8)}`, time, action, operator, detail };
}

export const seedMeetings: Meeting[] = [
  {
    id: 'm01',
    code: 'MT20261218001',
    title: 'Q4 产品路线图评审会',
    type: '评审',
    status: 'ongoing',
    roomId: 'r01',
    date: TODAY,
    start: '14:00',
    end: '16:00',
    deadline: `${TODAY} 12:00`,
    host: '陈炜华',
    recorder: '林晓',
    content: '审议 Q4 产品路线图，确认优先级与资源分配，形成下阶段交付承诺。',
    noticeChannels: ['站内消息', 'IM'],
    remindMinutes: 15,
    agenda: [
      agenda('a01', 1, 'Q3 目标回顾与数据复盘', '林晓', '产品部', 20, '整体达成率 92%，三项未达标需专项复盘。', true),
      agenda('a02', 2, 'Q4 路线图方案讲解', '林晓', '产品部', 30, '路线图分三条主线，按 A/B/C 优先级推进。', true),
      agenda('a03', 3, '研发资源冲突讨论', '王强', '研发中心', 25, '', false),
      agenda('a04', 4, '决议确认与下一步', '陈炜华', '总经办', 15, '', false)
    ],
    participants: [
      participant('陈炜华', '总经办', 'host', 'accepted', true),
      participant('林晓', '产品部', 'recorder', 'accepted', true),
      participant('王强', '研发中心', 'member', 'accepted', true),
      participant('赵敏', '市场部', 'member', 'accepted', false),
      participant('孙浩', '财务部', 'member', 'pending', false),
      participant('周琳', '人力资源部', 'member', 'declined', false)
    ],
    signins: [
      signin('陈炜华', '总经办', '13:52', 'qr'),
      signin('林晓', '产品部', '13:55', 'qr'),
      signin('王强', '研发中心', '14:02', 'manual')
    ],
    tasks: [
      task('t01', 'm01', '补充 Q3 未达标项专项复盘报告', '林晓', '产品部', offsetDay(3), 'doing', 'high', '议题一结论'),
      task('t02', 'm01', '输出研发资源冲突解决方案', '王强', '研发中心', offsetDay(2), 'todo', 'high', '议题三结论'),
      task('t03', 'm01', '整理路线图对外沟通口径', '赵敏', '市场部', offsetDay(5), 'todo', 'medium', '议题四结论')
    ],
    logs: [
      log(`${TODAY} 09:12`, '创建会议', '陈炜华', '新建会议并保存草稿'),
      log(`${TODAY} 09:30`, '发布会议', '陈炜华', '通知 6 人，渠道：站内消息/IM'),
      log(`${TODAY} 13:52`, '签到', '陈炜华', '二维码签到'),
      log(`${TODAY} 14:00`, '开始会议', '陈炜华', '状态转为进行中')
    ],
    minutes: 'Q3 整体达成率 92%。Q4 路线图按三条主线推进，资源冲突由研发中心两日内给出方案。',
    attachments: 3,
    createdAt: `${TODAY} 09:12`
  },
  {
    id: 'm02',
    code: 'MT20261218002',
    title: '月度经营分析会',
    type: '例会',
    status: 'published',
    roomId: 'r08',
    date: TODAY,
    start: '10:00',
    end: '11:30',
    deadline: `${TODAY} 09:00`,
    host: '陈炜华',
    recorder: '孙浩',
    content: '通报 11 月经营数据，分析偏差，部署 12 月重点行动。',
    noticeChannels: ['站内消息', 'IM'],
    remindMinutes: 30,
    agenda: [
      agenda('a05', 1, '11 月经营数据通报', '孙浩', '财务部', 25, '', false),
      agenda('a06', 2, '销售达成与回款分析', '吴磊', '销售部', 30, '', false),
      agenda('a07', 3, '12 月重点行动部署', '陈炜华', '总经办', 35, '', false)
    ],
    participants: [
      participant('陈炜华', '总经办', 'host', 'accepted', false),
      participant('孙浩', '财务部', 'recorder', 'accepted', false),
      participant('吴磊', '销售部', 'member', 'accepted', false),
      participant('赵敏', '市场部', 'member', 'pending', false)
    ],
    signins: [],
    tasks: [],
    logs: [
      log(`${offsetDay(-1)} 16:40`, '创建会议', '陈炜华', '新建会议并保存草稿'),
      log(`${TODAY} 08:30`, '发布会议', '陈炜华', '通知 4 人')
    ],
    minutes: '',
    attachments: 1,
    createdAt: `${offsetDay(-1)} 16:40`
  },
  {
    id: 'm03',
    code: 'MT20261219001',
    title: '新员工入职培训',
    type: '培训',
    status: 'published',
    roomId: 'r06',
    date: offsetDay(1),
    start: '09:30',
    end: '12:00',
    deadline: `${offsetDay(1)} 09:00`,
    host: '周琳',
    recorder: '周琳',
    content: '制度宣导、系统账号开通与办公工具培训。',
    noticeChannels: ['站内消息'],
    remindMinutes: 60,
    agenda: [
      agenda('a08', 1, '公司与制度介绍', '周琳', '人力资源部', 45, '', false),
      agenda('a09', 2, 'OA 系统实操', '林晓', '产品部', 60, '', false)
    ],
    participants: [
      participant('周琳', '人力资源部', 'host', 'accepted', false),
      participant('林晓', '产品部', 'recorder', 'accepted', false)
    ],
    signins: [],
    tasks: [],
    logs: [log(`${offsetDay(-1)} 11:00`, '发布会议', '周琳', '通知 2 人')],
    minutes: '',
    attachments: 2,
    createdAt: `${offsetDay(-1)} 10:30`
  },
  {
    id: 'm04',
    code: 'MT20261217001',
    title: '客户投诉处理协调会',
    type: '协调',
    status: 'completed',
    roomId: 'r03',
    date: offsetDay(-1),
    start: '15:00',
    end: '16:00',
    deadline: `${offsetDay(-1)} 14:00`,
    host: '郑爽',
    recorder: '郑爽',
    content: '协调重大客户投诉的责任分工与处理时限。',
    noticeChannels: ['站内消息', 'IM'],
    remindMinutes: 15,
    agenda: [
      agenda('a10', 1, '投诉情况说明', '郑爽', '客户成功部', 15, '客户对交付延期不满，要求补偿方案。', true),
      agenda('a11', 2, '责任划分与处理方案', '王强', '研发中心', 30, '研发与销售共同承担，一周内给出补偿方案。', true)
    ],
    participants: [
      participant('郑爽', '客户成功部', 'host', 'accepted', true),
      participant('王强', '研发中心', 'member', 'accepted', true),
      participant('吴磊', '销售部', 'member', 'accepted', true)
    ],
    signins: [
      signin('郑爽', '客户成功部', '14:55', 'qr'),
      signin('王强', '研发中心', '14:58', 'qr'),
      signin('吴磊', '销售部', '15:03', 'manual')
    ],
    tasks: [
      task('t04', 'm04', '出具客户补偿方案', '吴磊', '销售部', offsetDay(6), 'doing', 'high', '议题二结论'),
      task('t05', 'm04', '排查交付延期根因', '王强', '研发中心', offsetDay(2), 'done', 'high', '议题二结论'),
      task('t06', 'm04', '客户回访确认满意度', '郑爽', '客户成功部', offsetDay(8), 'todo', 'medium', '议题一结论')
    ],
    logs: [
      log(`${offsetDay(-1)} 14:00`, '开始会议', '郑爽', '状态转为进行中'),
      log(`${offsetDay(-1)} 16:00`, '结束会议', '郑爽', '状态转为已完成')
    ],
    minutes: '研发与销售共同承担延期责任，一周内出具补偿方案，两周内完成客户回访。',
    attachments: 1,
    createdAt: `${offsetDay(-2)} 10:00`
  },
  {
    id: 'm05',
    code: 'MT20261210001',
    title: '年度预算编制启动会',
    type: '决策',
    status: 'archived',
    roomId: 'r01',
    date: offsetDay(-8),
    start: '09:00',
    end: '11:00',
    deadline: `${offsetDay(-8)} 08:30`,
    host: '孙浩',
    recorder: '孙浩',
    content: '启动 2027 年度预算编制，明确口径与时间节点。',
    noticeChannels: ['站内消息'],
    remindMinutes: 30,
    agenda: [agenda('a12', 1, '预算编制口径说明', '孙浩', '财务部', 60, '按部门编制，三上三下。', true)],
    participants: [participant('孙浩', '财务部', 'host', 'accepted', true)],
    signins: [signin('孙浩', '财务部', '08:52', 'qr')],
    tasks: [task('t07', 'm05', '下发预算编制模板', '孙浩', '财务部', offsetDay(-5), 'done', 'medium', '议题一结论')],
    logs: [log(`${offsetDay(-1)} 10:00`, '归档会议', '孙浩', '会议已归档，只读')],
    minutes: '按部门编制预算，执行三上三下流程。',
    attachments: 2,
    archivedAt: `${offsetDay(-1)} 10:00`,
    createdAt: `${offsetDay(-10)} 14:00`
  },
  {
    id: 'm06',
    code: 'MT20261220001',
    title: '渠道政策调整讨论（草稿）',
    type: '协调',
    status: 'draft',
    roomId: 'r09',
    date: offsetDay(2),
    start: '15:00',
    end: '16:30',
    deadline: '',
    host: '吴磊',
    recorder: '',
    content: '讨论新年度渠道返利政策调整方案。',
    noticeChannels: [],
    remindMinutes: 0,
    agenda: [],
    participants: [],
    signins: [],
    tasks: [],
    logs: [],
    minutes: '',
    attachments: 0,
    createdAt: `${TODAY} 11:20`
  },
  {
    id: 'm07',
    code: 'MT20261218003',
    title: '周例会（产品部）',
    type: '例会',
    status: 'cancelled',
    roomId: 'r04',
    date: TODAY,
    start: '16:30',
    end: '17:30',
    deadline: `${TODAY} 16:00`,
    host: '林晓',
    recorder: '林晓',
    content: '产品部周例会。',
    noticeChannels: ['站内消息'],
    remindMinutes: 15,
    agenda: [],
    participants: [],
    signins: [],
    tasks: [],
    logs: [log(`${TODAY} 10:00`, '取消会议', '林晓', '与评审会时间冲突，取消')],
    minutes: '',
    attachments: 0,
    createdAt: `${offsetDay(-3)} 09:00`
  }
];

/** 会议材料种子：发布人/会议助理/记录人上传的纪要、文档与录像 */
export const seedMaterials: MeetingMaterial[] = [
  {
    id: 'mat01',
    meetingId: 'm01',
    name: 'Q4产品路线图评审会-会议纪要.docx',
    category: 'minutes',
    role: 'assistant',
    uploader: '林晓',
    size: 286720,
    uploadedAt: `${TODAY} 15:42`
  },
  {
    id: 'mat02',
    meetingId: 'm01',
    name: 'Q4路线图方案V3.pdf',
    category: 'document',
    role: 'publisher',
    uploader: '陈炜华',
    size: 3211264,
    uploadedAt: `${TODAY} 14:12`
  },
  {
    id: 'mat03',
    meetingId: 'm01',
    name: '评审会全程录像.mp4',
    category: 'video',
    role: 'assistant',
    uploader: '林晓',
    size: 268435456,
    uploadedAt: `${TODAY} 16:08`
  },
  {
    id: 'mat04',
    meetingId: 'm02',
    name: '11月经营数据通报.xlsx',
    category: 'document',
    role: 'recorder',
    uploader: '孙浩',
    size: 524288,
    uploadedAt: `${TODAY} 09:55`
  },
  {
    id: 'mat05',
    meetingId: 'm04',
    name: '客户投诉协调会纪要.md',
    category: 'minutes',
    role: 'recorder',
    uploader: '郑爽',
    size: 8192,
    uploadedAt: `${offsetDay(-1)} 16:20`
  },
  {
    id: 'mat06',
    meetingId: 'm05',
    name: '2027预算编制口径说明.pdf',
    category: 'document',
    role: 'publisher',
    uploader: '孙浩',
    size: 1048576,
    uploadedAt: `${offsetDay(-8)} 11:10`
  }
];

export const seedReservations: Reservation[] = [
  {
    id: 'v01',
    roomId: 'r01',
    date: TODAY,
    start: '14:00',
    end: '16:00',
    title: 'Q4 产品路线图评审会',
    owner: '陈炜华',
    ownerId: 'u01',
    dept: '总经办',
    services: ['投屏演示', '会议签到', '现场录像'],
    source: 'meeting',
    meetingId: 'm01',
    status: 'checked_in'
  },
  {
    id: 'v02',
    roomId: 'r08',
    date: TODAY,
    start: '10:00',
    end: '11:30',
    title: '月度经营分析会',
    owner: '陈炜华',
    ownerId: 'u01',
    dept: '总经办',
    services: ['投屏演示', '茶水接待'],
    source: 'meeting',
    meetingId: 'm02',
    status: 'confirmed'
  },
  {
    id: 'v03',
    roomId: 'r03',
    date: offsetDay(-1),
    start: '15:00',
    end: '16:00',
    title: '客户投诉处理协调会',
    owner: '郑爽',
    ownerId: 'u08',
    dept: '客户成功部',
    services: ['投屏演示', 'IT 支持'],
    source: 'meeting',
    meetingId: 'm04',
    status: 'completed'
  },
  {
    id: 'v04',
    roomId: 'r06',
    date: offsetDay(1),
    start: '09:30',
    end: '12:00',
    title: '新员工入职培训',
    owner: '周琳',
    ownerId: 'u06',
    dept: '人力资源部',
    services: ['投屏演示', '茶水接待'],
    source: 'meeting',
    meetingId: 'm03',
    status: 'confirmed'
  },
  {
    id: 'v05',
    roomId: 'r01',
    date: TODAY,
    start: '09:00',
    end: '10:00',
    title: '管理层晨会',
    owner: '陈炜华',
    ownerId: 'u01',
    dept: '总经办',
    services: ['茶水接待'],
    source: 'direct',
    status: 'completed'
  },
  {
    id: 'v06',
    roomId: 'r09',
    date: TODAY,
    start: '11:00',
    end: '12:00',
    title: '客户方案宣讲',
    owner: '吴磊',
    ownerId: 'u07',
    dept: '销售部',
    services: ['投屏演示'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v07',
    roomId: 'r02',
    date: TODAY,
    start: '16:00',
    end: '17:00',
    title: '面试沟通',
    owner: '周琳',
    ownerId: 'u06',
    dept: '人力资源部',
    services: ['茶水接待'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v08',
    roomId: 'r04',
    date: offsetDay(1),
    start: '14:00',
    end: '15:00',
    title: '需求澄清',
    owner: '林晓',
    ownerId: 'u02',
    dept: '产品部',
    services: [],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v09',
    roomId: 'r01',
    date: offsetDay(2),
    start: '15:00',
    end: '16:30',
    title: '渠道政策调整讨论',
    owner: '吴磊',
    ownerId: 'u07',
    dept: '销售部',
    services: ['投屏演示', '视频会议'],
    source: 'meeting',
    meetingId: 'm06',
    status: 'cancelled'
  },
  {
    id: 'v10',
    roomId: 'r08',
    date: offsetDay(3),
    start: '09:00',
    end: '10:30',
    title: '季度全员大会',
    owner: '陈炜华',
    ownerId: 'u01',
    dept: '总经办',
    services: ['会议签到', '桌牌布置'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v11',
    roomId: 'r01',
    date: offsetDay(3),
    start: '09:30',
    end: '11:00',
    title: '研发周例会',
    owner: '陈炜华',
    ownerId: 'u01',
    dept: '总经办',
    services: ['投屏演示'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v12',
    roomId: 'r01',
    date: offsetDay(4),
    start: '14:00',
    end: '15:30',
    title: '供应商技术评审',
    owner: '王强',
    ownerId: 'u03',
    dept: '研发中心',
    services: ['视频会议', 'IT 支持'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v13',
    roomId: 'r01',
    date: offsetDay(6),
    start: '10:00',
    end: '11:00',
    title: '跨部门资源协调',
    owner: '林晓',
    ownerId: 'u02',
    dept: '产品部',
    services: ['白板讨论'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v14',
    roomId: 'r02',
    date: offsetDay(3),
    start: '15:00',
    end: '16:00',
    title: '人才盘点校准会',
    owner: '周琳',
    ownerId: 'u06',
    dept: '人力资源部',
    services: ['茶水接待'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v15',
    roomId: 'r08',
    date: offsetDay(7),
    start: '09:00',
    end: '10:30',
    title: '月度经营会',
    owner: '孙浩',
    ownerId: 'u05',
    dept: '财务部',
    services: ['投屏演示', '会议签到'],
    source: 'direct',
    status: 'confirmed'
  },
  {
    id: 'v16',
    roomId: 'r03',
    date: offsetDay(3),
    start: '11:00',
    end: '12:00',
    title: '客户远程沟通',
    owner: '吴磊',
    ownerId: 'u07',
    dept: '销售部',
    services: ['视频会议'],
    source: 'direct',
    status: 'confirmed'
  }
];
