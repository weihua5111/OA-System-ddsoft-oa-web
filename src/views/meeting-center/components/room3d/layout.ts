// 20261218-chenweihua：会议室 3D 布局推算（纯函数，不依赖 three，便于单测与复用）。
// 依赖：demo/types MeetingRoom。被依赖：room3d/RoomScene3D.ts、room3d/textures.ts、McRoomTour3D.vue。
// 约束：单位一律米；X=宽（落地窗在 -X 侧）、Y=高、Z=进深（屏幕墙在 -Z）；这里只算几何，不碰渲染。
import type { MeetingRoom } from '../../demo/types';

export type RoomLayoutKind = 'hall' | 'meeting' | 'small';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** XZ 平面矩形：中心 + 半宽 + 半深 */
export interface Rect {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
}

export interface SeatSpec {
  x: number;
  z: number;
  /** 绕 Y 轴朝向：0 = 面向 +Z，Math.PI = 面向屏幕墙 */
  rotY: number;
}

export interface Viewpoint {
  key: string;
  name: string;
  pos: Vec3;
  look: Vec3;
}

export interface RoomLayout {
  kind: RoomLayoutKind;
  width: number;
  depth: number;
  height: number;
  seats: SeatSpec[];
  /** 会议桌（报告厅为 null） */
  table: Rect | null;
  /** 讲台（仅报告厅） */
  podium: Rect | null;
  /** 同传间（仅带「同传」设备的房间） */
  booth: Rect | null;
  /** 靠窗矮柜（仅报告厅） */
  cabinet: Rect | null;
  /** 窗边矮凳（仅报告厅） */
  bench: Rect | null;
  /** 屏幕墙显示：投影幕 / 电视 / 无 */
  screen: { kind: 'projector' | 'tv' | 'none'; width: number; height: number; bottom: number };
  hasWhiteboard: boolean;
  hasVideoConf: boolean;
  hasPlants: boolean;
  projectorPos: Vec3 | null;
  /** 吊顶跌级灯槽带：自墙面向内 w、向下吊 h */
  soffit: { w: number; h: number };
  /** 行走碰撞体（真实尺寸，碰撞时再按 WALK_MARGIN 外扩） */
  obstacles: Rect[];
  viewpoints: Viewpoint[];
  /** 可行走范围（半宽 / 半深） */
  bounds: { hw: number; hd: number };
}

/** 站立视点高度 */
export const EYE_HEIGHT = 1.6;
/** 站位标签在 3D 里的悬浮高度 */
export const HOTSPOT_Y = 1.15;
/** 行走时与家具保持的距离 */
const WALK_MARGIN = 0.3;
/** 行走时与墙保持的距离 */
const WALL_MARGIN = 0.45;
const SEAT_PITCH = 0.62;
const ROW_PITCH = 1.05;
const TABLE_PITCH = 0.72;
/** 屏幕下沿离地高度 */
const SCREEN_BOTTOM = 0.9;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function kindOf(capacity: number): RoomLayoutKind {
  if (capacity > 20) return 'hall';
  if (capacity >= 9) return 'meeting';
  return 'small';
}

function screenKind(room: MeetingRoom): 'projector' | 'tv' | 'none' {
  if (room.devices.includes('投影')) return 'projector';
  if (room.devices.includes('电视')) return 'tv';
  return 'none';
}

/** 吊顶跌级：房间越小越窄，保证小会议室不显压抑 */
function soffitOf(width: number, height: number): { w: number; h: number } {
  return { w: round1(Math.min(0.55, width * 0.08)), h: round1(Math.min(0.45, height * 0.125)) };
}

/** 屏幕按 16:9 推算，上沿必须落在跌级底面以下 */
function screenOf(room: MeetingRoom, o: { width: number; maxW: number; top: number }) {
  const w = round1(Math.min(o.width - 1.6, o.maxW, ((o.top - SCREEN_BOTTOM) * 16) / 9));
  return { kind: screenKind(room), width: w, height: round1((w * 9) / 16), bottom: SCREEN_BOTTOM } as const;
}

/** 报告厅：排椅面向屏幕墙，后排居中补齐 */
function hallSeats(capacity: number, perRow: number, firstRowZ: number): SeatSpec[] {
  const rows = Math.ceil(capacity / perRow);
  const seats: SeatSpec[] = [];
  for (let r = 0; r < rows; r += 1) {
    const inRow = Math.min(perRow, capacity - r * perRow);
    const offset = (inRow - 1) / 2;
    for (let c = 0; c < inRow; c += 1) {
      seats.push({ x: (c - offset) * SEAT_PITCH, z: firstRowZ + r * ROW_PITCH, rotY: Math.PI });
    }
  }
  return seats;
}

function buildHall(room: MeetingRoom): RoomLayout {
  const perRow = room.capacity <= 24 ? 6 : 8;
  const rows = Math.ceil(room.capacity / perRow);
  const hasBooth = room.devices.includes('同传');
  // 讲台区 3.2m；带同传间时后排要留出 3m，否则同传间会压到座位
  const front = 3.2;
  const back = hasBooth ? 3.0 : 1.6;
  const width = round1(perRow * SEAT_PITCH + 2 * 1.3);
  const depth = round1(front + rows * ROW_PITCH + back);
  const height = 3.6;
  const soffit = soffitOf(width, height);
  const firstRowZ = -depth / 2 + front + 0.55;

  const podium: Rect = { cx: -width / 2 + 1.6, cz: -depth / 2 + 1.2, hw: 0.45, hd: 0.35 };
  const booth: Rect | null = hasBooth ? { cx: width / 2 - 1.3, cz: depth / 2 - 1.1, hw: 1.1, hd: 0.95 } : null;
  // 实景图里矮柜贴着窗墙、在第 3～4 排旁边，不在最后一排
  const cabinet: Rect = {
    cx: -width / 2 + 0.33,
    cz: round1(firstRowZ + (Math.min(3, rows - 1) * ROW_PITCH + 0.4)),
    hw: 0.26,
    hd: 1.25
  };
  const bench: Rect = { cx: -width / 2 + 0.36, cz: -depth / 2 + 2.8, hw: 0.24, hd: 0.65 };
  const seatBlock: Rect = {
    cx: 0,
    cz: firstRowZ + ((rows - 1) * ROW_PITCH) / 2,
    hw: (perRow * SEAT_PITCH) / 2,
    hd: (rows * ROW_PITCH) / 2
  };
  const obstacles: Rect[] = [seatBlock, podium, cabinet, bench];
  if (booth) obstacles.push(booth);

  return {
    kind: 'hall',
    width,
    depth,
    height,
    seats: hallSeats(room.capacity, perRow, firstRowZ),
    table: null,
    podium,
    booth,
    cabinet,
    bench,
    screen: screenOf(room, { width, maxW: 5.2, top: height - soffit.h - 0.1 }),
    hasWhiteboard: room.devices.includes('白板'),
    hasVideoConf: room.devices.includes('视频会议'),
    hasPlants: room.services.includes('鲜花绿植'),
    projectorPos: { x: 0, y: height - 0.55, z: -depth / 2 + Math.min(depth * 0.5, 5) },
    soffit,
    obstacles,
    viewpoints: [
      {
        // 与实景主视角一致：站在后排右侧，斜看向讲台与窗墙
        key: 'back',
        name: '后排主视角',
        // 实景图的机位略微仰拍：地平线在画面 55% 处，吊顶占比更大
        pos: { x: 2, y: EYE_HEIGHT, z: depth / 2 - 2.6 },
        look: { x: -3.4, y: 2.3, z: -4.6 }
      },
      {
        key: 'stage',
        name: '讲台视角',
        pos: { x: -width / 2 + 2.2, y: EYE_HEIGHT, z: -depth / 2 + 1.9 },
        look: { x: width * 0.15, y: 1.2, z: depth * 0.25 }
      },
      {
        key: 'window',
        name: '窗边侧视',
        pos: { x: -width / 2 + 0.95, y: EYE_HEIGHT, z: depth * 0.1 },
        look: { x: width / 2, y: 1.3, z: -depth * 0.2 }
      }
    ],
    bounds: { hw: width / 2 - WALL_MARGIN, hd: depth / 2 - WALL_MARGIN }
  };
}

/** 会议桌：两侧排椅 + 两端各一把 */
function tableSeats(args: { side: number; ends: number; tableW: number; tableL: number }): SeatSpec[] {
  const { side, ends, tableW, tableL } = args;
  const seats: SeatSpec[] = [];
  for (let i = 0; i < side; i += 1) {
    const z = (i - (side - 1) / 2) * TABLE_PITCH;
    seats.push({ x: -(tableW / 2 + 0.32), z, rotY: Math.PI / 2 });
    seats.push({ x: tableW / 2 + 0.32, z, rotY: -Math.PI / 2 });
  }
  for (let e = 0; e < ends; e += 1) {
    const sign = e === 0 ? -1 : 1;
    seats.push({ x: 0, z: sign * (tableL / 2 + 0.32), rotY: sign < 0 ? 0 : Math.PI });
  }
  return seats;
}

function buildTable(room: MeetingRoom, kind: 'meeting' | 'small'): RoomLayout {
  const side = Math.max(1, Math.ceil((room.capacity - 2) / 2));
  const ends = Math.min(2, Math.max(0, room.capacity - side * 2));
  const tableW = kind === 'small' ? 1.1 : 1.5;
  const tableL = round1(side * TABLE_PITCH + 0.3);
  const width = round1(tableW + 2 * 1.8);
  const depth = round1(tableL + 2 * 2.1);
  const height = kind === 'small' ? 2.8 : 3.0;
  const soffit = soffitOf(width, height);
  const table: Rect = { cx: 0, cz: 0, hw: tableW / 2, hd: tableL / 2 };
  const hasProjector = room.devices.includes('投影') && kind === 'meeting';

  return {
    kind,
    width,
    depth,
    height,
    seats: tableSeats({ side, ends, tableW, tableL }),
    table,
    podium: null,
    booth: null,
    cabinet: null,
    bench: null,
    screen: screenOf(room, { width, maxW: kind === 'small' ? 2.4 : 3.6, top: height - soffit.h - 0.1 }),
    hasWhiteboard: room.devices.includes('白板'),
    hasVideoConf: room.devices.includes('视频会议'),
    hasPlants: room.services.includes('鲜花绿植'),
    projectorPos: hasProjector ? { x: 0, y: height - 0.45, z: -depth / 2 + 3.2 } : null,
    soffit,
    obstacles: [table],
    viewpoints: [
      {
        key: 'back',
        name: '主视角',
        pos: { x: 0, y: EYE_HEIGHT, z: depth / 2 - 0.8 },
        look: { x: 0, y: 1.0, z: -depth / 2 }
      },
      {
        key: 'screen',
        name: '屏幕前',
        pos: { x: 0, y: EYE_HEIGHT, z: -depth / 2 + 1.5 },
        look: { x: 0, y: 1.0, z: depth / 2 }
      },
      {
        key: 'window',
        name: '窗边侧视',
        pos: { x: -width / 2 + 0.8, y: EYE_HEIGHT, z: depth * 0.15 },
        look: { x: width / 2, y: 1.0, z: -depth * 0.1 }
      }
    ],
    bounds: { hw: width / 2 - WALL_MARGIN, hd: depth / 2 - WALL_MARGIN }
  };
}

export function buildRoomLayout(room: MeetingRoom): RoomLayout {
  const kind = kindOf(room.capacity);
  if (kind === 'hall') return buildHall(room);
  return buildTable(room, kind);
}

/**
 * 把目标点收进可行走区域：先夹到房间内，再从家具碰撞体里沿穿透较浅的方向推出去。
 * 点击地面与键盘行走共用，保证不会穿墙、穿桌、穿座位。
 */
export function resolveWalk(layout: RoomLayout, x: number, z: number): { x: number; z: number } {
  const { hw, hd } = layout.bounds;
  let nx = Math.min(hw, Math.max(-hw, x));
  let nz = Math.min(hd, Math.max(-hd, z));
  for (const o of layout.obstacles) {
    const dx = nx - o.cx;
    const dz = nz - o.cz;
    const px = o.hw + WALK_MARGIN - Math.abs(dx);
    const pz = o.hd + WALK_MARGIN - Math.abs(dz);
    if (px > 0 && pz > 0) {
      if (px < pz) nx = o.cx + (dx < 0 ? -1 : 1) * (o.hw + WALK_MARGIN);
      else nz = o.cz + (dz < 0 ? -1 : 1) * (o.hd + WALK_MARGIN);
    }
  }
  return { x: Math.min(hw, Math.max(-hw, nx)), z: Math.min(hd, Math.max(-hd, nz)) };
}
