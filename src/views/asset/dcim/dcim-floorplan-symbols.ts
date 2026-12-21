/**
 * 依赖：./dcim-floorplan-types（仅类型）。
 * 被依赖：DcimFloorplan.vue。
 * 约束：图元全部自研 SVG 几何；只使用 currentColor / CSS 类，不写死颜色，不引入任何第三方图元资源。
 */
import type { FloorplanCategory } from './dcim-floorplan-types';

export interface FloorplanSymbol {
  id: string;
  name: string;
  cat: FloorplanCategory;
  w: number;
  h: number;
}

export const SYMBOL_GROUPS: { id: FloorplanCategory; name: string; symbols: FloorplanSymbol[] }[] = [
  {
    id: 'building',
    name: '建筑结构',
    symbols: [
      { id: 'room.boundary', name: '机房边界', cat: 'building', w: 240, h: 160 },
      { id: 'room.door', name: '单开门', cat: 'building', w: 80, h: 28 },
      { id: 'room.column', name: '结构柱', cat: 'building', w: 42, h: 42 },
      { id: 'room.floor', name: '架空地板', cat: 'building', w: 80, h: 80 },
      { id: 'room.glass', name: '玻璃隔断', cat: 'building', w: 120, h: 18 },
      { id: 'room.sign', name: '分区牌', cat: 'building', w: 80, h: 36 }
    ]
  },
  {
    id: 'rack',
    name: '机柜设备',
    symbols: [
      { id: 'rack.42u', name: '42U 服务器柜', cat: 'rack', w: 60, h: 96 },
      { id: 'rack.network', name: '网络机柜', cat: 'rack', w: 60, h: 96 },
      { id: 'rack.storage', name: '存储机柜', cat: 'rack', w: 60, h: 96 },
      { id: 'rack.empty', name: '预留柜位', cat: 'rack', w: 60, h: 96 },
      { id: 'rack.kvm', name: 'KVM 柜', cat: 'rack', w: 60, h: 96 },
      { id: 'rack.blade', name: '刀片机箱', cat: 'rack', w: 60, h: 96 }
    ]
  },
  {
    id: 'power',
    name: '供配电',
    symbols: [
      { id: 'power.ups', name: 'UPS 电源', cat: 'power', w: 72, h: 90 },
      { id: 'power.board', name: '低压配电柜', cat: 'power', w: 72, h: 90 },
      { id: 'power.head', name: '列头柜', cat: 'power', w: 60, h: 90 },
      { id: 'power.pdu', name: '机柜 PDU', cat: 'power', w: 26, h: 90 },
      { id: 'power.battery', name: '电池柜', cat: 'power', w: 72, h: 90 },
      { id: 'power.ats', name: 'ATS 双电源', cat: 'power', w: 72, h: 90 }
    ]
  },
  {
    id: 'cooling',
    name: '制冷',
    symbols: [
      { id: 'cooling.ac', name: '精密空调', cat: 'cooling', w: 90, h: 110 },
      { id: 'cooling.supply', name: '送风口', cat: 'cooling', w: 60, h: 40 },
      { id: 'cooling.return', name: '回风口', cat: 'cooling', w: 60, h: 40 },
      { id: 'cooling.aisle', name: '冷通道', cat: 'cooling', w: 120, h: 60 },
      { id: 'cooling.pipe', name: '冷冻水管', cat: 'cooling', w: 120, h: 22 },
      { id: 'cooling.vent', name: '通风地板', cat: 'cooling', w: 60, h: 60 }
    ]
  },
  {
    id: 'safety',
    name: '消防安防',
    symbols: [
      { id: 'safety.smoke', name: '烟感', cat: 'safety', w: 38, h: 38 },
      { id: 'safety.water', name: '浸水绳', cat: 'safety', w: 100, h: 24 },
      { id: 'safety.extinguisher', name: '灭火器', cat: 'safety', w: 36, h: 50 },
      { id: 'safety.camera', name: '摄像头', cat: 'safety', w: 40, h: 32 },
      { id: 'safety.access', name: '门禁', cat: 'safety', w: 44, h: 32 },
      { id: 'safety.light', name: '应急照明', cat: 'safety', w: 36, h: 36 }
    ]
  },
  {
    id: 'sensor',
    name: '环境监测',
    symbols: [
      { id: 'sensor.th', name: '温湿度', cat: 'sensor', w: 44, h: 44 },
      { id: 'sensor.current', name: '电流互感器', cat: 'sensor', w: 44, h: 44 },
      { id: 'sensor.pressure', name: '压差传感器', cat: 'sensor', w: 44, h: 44 },
      { id: 'sensor.panel', name: '传感器屏', cat: 'sensor', w: 70, h: 46 },
      { id: 'sensor.noise', name: '噪声计', cat: 'sensor', w: 44, h: 44 },
      { id: 'sensor.particle', name: '粒子计数', cat: 'sensor', w: 44, h: 44 }
    ]
  },
  {
    id: 'cable',
    name: '综合布线',
    symbols: [
      { id: 'cable.tray', name: '桥架', cat: 'cable', w: 120, h: 20 },
      { id: 'cable.duct', name: '弱电线槽', cat: 'cable', w: 120, h: 18 },
      { id: 'cable.odf', name: '光纤配线架', cat: 'cable', w: 70, h: 46 },
      { id: 'cable.ddf', name: '铜缆配线架', cat: 'cable', w: 70, h: 46 },
      { id: 'cable.patch', name: '跳线束', cat: 'cable', w: 80, h: 26 },
      { id: 'cable.earth', name: '接地铜排', cat: 'cable', w: 90, h: 20 }
    ]
  },
  {
    id: 'annotation',
    name: '标注',
    symbols: [
      { id: 'annot.text', name: '文字标注', cat: 'annotation', w: 120, h: 24 },
      { id: 'annot.dim', name: '尺寸标注', cat: 'annotation', w: 120, h: 24 },
      { id: 'annot.north', name: '指北针', cat: 'annotation', w: 48, h: 48 },
      { id: 'annot.scale', name: '比例尺', cat: 'annotation', w: 100, h: 20 },
      { id: 'annot.legend', name: '图例', cat: 'annotation', w: 120, h: 60 },
      { id: 'annot.title', name: '标题栏', cat: 'annotation', w: 260, h: 32 }
    ]
  }
];

const SYMBOL_MAP = new Map(SYMBOL_GROUPS.flatMap(g => g.symbols).map(s => [s.id, s]));

export function findSymbol(id: string): FloorplanSymbol | undefined {
  return SYMBOL_MAP.get(id);
}

function box(w = 100, h = 100, rx = 4): string {
  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="${rx}" class="fp-box"/>`;
}

function lines(count: number, vertical = false): string {
  let out = '';
  for (let i = 1; i < count; i += 1) {
    const p = (i / count) * 100;
    out += vertical
      ? `<line x1="${p}" y1="4" x2="${p}" y2="96" class="fp-line"/>`
      : `<line x1="4" y1="${p}" x2="96" y2="${p}" class="fp-line"/>`;
  }
  return out;
}

const RENDERERS: Record<string, () => string> = {
  'room.boundary': () => '<rect x="2" y="2" width="96" height="96" class="fp-room"/>',
  'room.aisle': () => `<rect x="2" y="2" width="96" height="96" class="fp-aisle"/>${lines(8)}`,
  'room.door': () =>
    '<path d="M6 90 L6 12 A78 78 0 0 1 84 90" class="fp-stroke"/><line x1="6" y1="90" x2="84" y2="90" class="fp-stroke"/>',
  'room.column': () =>
    `<rect x="12" y="12" width="76" height="76" class="fp-fill-soft"/><line x1="12" y1="12" x2="88" y2="88" class="fp-line"/><line x1="88" y1="12" x2="12" y2="88" class="fp-line"/>`,
  'room.floor': () => `<rect x="4" y="4" width="92" height="92" class="fp-box"/>${lines(5)}${lines(5, true)}`,
  'room.glass': () =>
    '<rect x="2" y="30" width="96" height="40" class="fp-glass"/><line x1="50" y1="30" x2="50" y2="70" class="fp-line"/>',
  'room.sign': () =>
    `${box()}<line x1="10" y1="35" x2="90" y2="35" class="fp-line"/><line x1="10" y1="60" x2="70" y2="60" class="fp-line"/>`,
  'rack.42u': () =>
    `${box(100, 100, 6)}<rect x="18" y="10" width="64" height="80" class="fp-inner"/>${lines(12)}<circle cx="84" cy="18" r="4" class="fp-dot"/>`,
  'rack.network': () =>
    `${box(100, 100, 6)}${lines(8)}<rect x="20" y="18" width="60" height="20" class="fp-fill-soft"/>`,
  'rack.storage': () =>
    `${box(100, 100, 6)}${lines(6)}<rect x="18" y="66" width="64" height="18" class="fp-fill-soft"/>`,
  'rack.empty': () =>
    '<rect x="2" y="2" width="96" height="96" rx="6" class="fp-dash"/><line x1="20" y1="50" x2="80" y2="50" class="fp-line"/><line x1="50" y1="20" x2="50" y2="80" class="fp-line"/>',
  'rack.kvm': () => `${box(100, 100, 6)}<rect x="16" y="12" width="68" height="30" class="fp-fill-soft"/>${lines(7)}`,
  'rack.blade': () => `${box(100, 100, 6)}${lines(5)}<rect x="14" y="42" width="72" height="16" class="fp-fill-soft"/>`,
  'power.ups': () =>
    `${box()}<rect x="18" y="16" width="64" height="34" class="fp-fill-soft"/><path d="M46 54 L38 72 L52 70 L44 88 L66 62 L52 64 L60 54 Z" class="fp-fill"/><line x1="18" y1="94" x2="82" y2="94" class="fp-line"/>`,
  'power.board': () =>
    `${box()}<rect x="14" y="12" width="72" height="26" class="fp-fill-soft"/>${lines(6)}<circle cx="50" cy="90" r="4" class="fp-dot"/>`,
  'power.head': () => `${box()}${lines(8)}<path d="M20 86 L80 86" class="fp-stroke"/>`,
  'power.pdu': () =>
    `${box(100, 100, 3)}<circle cx="50" cy="14" r="5" class="fp-dot"/><circle cx="50" cy="34" r="5" class="fp-dot"/><circle cx="50" cy="54" r="5" class="fp-dot"/><circle cx="50" cy="74" r="5" class="fp-dot"/>`,
  'power.battery': () =>
    `${box()}${lines(4)}<line x1="20" y1="20" x2="80" y2="20" class="fp-stroke"/><line x1="20" y1="80" x2="80" y2="80" class="fp-stroke"/>`,
  'power.ats': () =>
    `${box()}<path d="M18 50 H42 M58 50 H82 M50 20 V80" class="fp-stroke"/><circle cx="50" cy="50" r="12" class="fp-inner"/>`,
  'cooling.ac': () =>
    `${box(100, 100, 6)}<circle cx="50" cy="42" r="24" class="fp-inner"/><path d="M50 18 V66 M26 42 H74" class="fp-line"/><line x1="18" y1="84" x2="82" y2="84" class="fp-line"/>`,
  'cooling.supply': () =>
    `${box()}<path d="M20 70 Q50 20 80 70" class="fp-stroke"/><path d="M32 70 H68" class="fp-stroke"/>`,
  'cooling.return': () =>
    `${box()}<path d="M20 30 Q50 80 80 30" class="fp-stroke"/><path d="M32 30 H68" class="fp-stroke"/>`,
  'cooling.aisle': () => `<rect x="2" y="2" width="96" height="96" class="fp-aisle"/>${lines(6, true)}`,
  'cooling.pipe': () =>
    '<path d="M4 50 H96" class="fp-stroke-wide"/><circle cx="20" cy="50" r="6" class="fp-inner"/><circle cx="80" cy="50" r="6" class="fp-inner"/>',
  'cooling.vent': () => `${box()}<circle cx="50" cy="50" r="30" class="fp-inner"/>${lines(5)}`,
  'safety.smoke': () =>
    '<circle cx="50" cy="50" r="34" class="fp-box"/><circle cx="50" cy="50" r="14" class="fp-fill"/><path d="M50 4 V16 M50 84 V96 M4 50 H16 M84 50 H96" class="fp-line"/>',
  'safety.water': () =>
    '<path d="M4 50 Q26 28 50 50 T96 50" class="fp-stroke-wide"/><circle cx="50" cy="50" r="5" class="fp-dot"/>',
  'safety.extinguisher': () =>
    '<rect x="32" y="24" width="36" height="60" rx="10" class="fp-box"/><path d="M42 24 V12 H58 V24 M50 12 H68" class="fp-stroke"/><line x1="36" y1="60" x2="64" y2="60" class="fp-line"/>',
  'safety.camera': () =>
    '<rect x="14" y="30" width="52" height="34" rx="5" class="fp-box"/><path d="M66 40 L86 30 V64 L66 54 Z" class="fp-fill"/><circle cx="40" cy="47" r="8" class="fp-inner"/>',
  'safety.access': () =>
    `${box()}<rect x="20" y="36" width="60" height="36" class="fp-fill-soft"/><circle cx="70" cy="54" r="4" class="fp-dot"/>`,
  'safety.light': () =>
    '<circle cx="50" cy="50" r="20" class="fp-box"/><path d="M50 6 V22 M50 78 V94 M6 50 H22 M78 50 H94 M20 20 L32 32 M80 20 L68 32 M20 80 L32 68 M80 80 L68 68" class="fp-line"/>',
  'sensor.th': () =>
    `${box()}<path d="M34 32 A16 16 0 1 1 66 32 V62 A30 30 0 1 1 34 62 Z" class="fp-stroke"/><circle cx="50" cy="72" r="9" class="fp-fill"/>`,
  'sensor.current': () =>
    '<circle cx="50" cy="50" r="30" class="fp-box"/><path d="M20 50 H80 M32 34 L68 66" class="fp-stroke"/>',
  'sensor.pressure': () =>
    '<circle cx="50" cy="50" r="32" class="fp-box"/><path d="M50 50 L72 28" class="fp-stroke"/><circle cx="50" cy="50" r="5" class="fp-dot"/>',
  'sensor.panel': () =>
    `${box()}<rect x="12" y="14" width="76" height="44" class="fp-fill-soft"/><line x1="20" y1="72" x2="80" y2="72" class="fp-line"/><line x1="20" y1="84" x2="60" y2="84" class="fp-line"/>`,
  'sensor.noise': () =>
    `${box()}<path d="M24 40 H36 L50 24 V76 L36 60 H24 Z" class="fp-fill"/><path d="M62 34 Q78 50 62 66 M72 24 Q94 50 72 76" class="fp-stroke"/>`,
  'sensor.particle': () =>
    `${box()}<circle cx="34" cy="34" r="6" class="fp-dot"/><circle cx="64" cy="44" r="4" class="fp-dot"/><circle cx="44" cy="66" r="5" class="fp-dot"/><circle cx="70" cy="72" r="3" class="fp-dot"/>`,
  'cable.tray': () => `<rect x="2" y="30" width="96" height="40" class="fp-box"/>${lines(6, true)}`,
  'cable.duct': () =>
    '<rect x="2" y="34" width="96" height="32" class="fp-fill-soft"/><line x1="2" y1="34" x2="98" y2="34" class="fp-stroke"/><line x1="2" y1="66" x2="98" y2="66" class="fp-stroke"/>',
  'cable.odf': () => `${box()}<rect x="14" y="16" width="72" height="52" class="fp-fill-soft"/>${lines(6)}`,
  'cable.ddf': () => `${box()}<rect x="14" y="16" width="72" height="52" class="fp-fill-soft"/>${lines(5, true)}`,
  'cable.patch': () => '<path d="M10 30 Q30 70 50 30 T90 30 M10 60 Q30 20 50 60 T90 60" class="fp-stroke"/>',
  'cable.earth': () => `<rect x="2" y="38" width="96" height="24" class="fp-fill-soft"/>${lines(8, true)}`,
  'annot.dim': () =>
    '<line x1="4" y1="50" x2="96" y2="50" class="fp-stroke"/><path d="M4 38 V62 M96 38 V62" class="fp-stroke"/>',
  'annot.north': () =>
    '<circle cx="50" cy="50" r="36" class="fp-box"/><path d="M50 12 L62 58 L50 48 L38 58 Z" class="fp-fill"/><line x1="50" y1="48" x2="50" y2="88" class="fp-line"/>',
  'annot.scale': () =>
    '<rect x="4" y="34" width="44" height="32" class="fp-fill"/><rect x="48" y="34" width="44" height="32" class="fp-box"/>',
  'annot.legend': () =>
    `${box()}<rect x="12" y="18" width="16" height="16" class="fp-fill"/><line x1="34" y1="26" x2="86" y2="26" class="fp-line"/><rect x="12" y="46" width="16" height="16" class="fp-inner"/><line x1="34" y1="54" x2="86" y2="54" class="fp-line"/><circle cx="20" cy="78" r="7" class="fp-dot"/><line x1="34" y1="78" x2="86" y2="78" class="fp-line"/>`,
  'annot.title': () =>
    '<rect x="1" y="1" width="98" height="98" class="fp-box"/><line x1="1" y1="50" x2="99" y2="50" class="fp-line"/><line x1="60" y1="1" x2="60" y2="99" class="fp-line"/>',
  'annot.text': () => ''
};

/** 返回纯 SVG 片段；尺寸由 item.w/h 归一化到 100×100 视口后缩放，方便任意拉伸。 */
export function renderSymbol(id: string, w: number, h: number): string {
  const body = (RENDERERS[id] ?? RENDERERS['annot.text'])();
  return `<svg x="0" y="0" width="${w}" height="${h}" viewBox="0 0 100 100" preserveAspectRatio="none">${body}</svg>`;
}
