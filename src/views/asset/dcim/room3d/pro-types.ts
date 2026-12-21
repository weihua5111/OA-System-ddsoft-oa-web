// DCIM 专业级能力共享类型与常量：分层下钻 / 热力 / 巡检 / 推演 / 告警影响高亮的公共契约。
// 依赖：demo/dcim-types（仅类型）。被依赖：scene-pro-features、use-dcim-room3d、各 UI 子组件。
// 约束：纯类型与数据常量，不引入 three、不触碰任何真实台账；所有演示路线/标注集中在此，便于审计。

/** 分层下钻的八个层级：园区→楼宇→楼层→机房→模块→机柜→设备→端口 */
export type DcimLevel = 'park' | 'building' | 'floor' | 'room' | 'zone' | 'rack' | 'device' | 'port';

/** 热力模式：温度/功率/U位容量/承重，none 为关闭 */
export type HeatmapMode = 'temperature' | 'power' | 'capacity' | 'weight' | 'none';

/** 演示推演类型：新增机柜 / 扩容 / 断电（均不修改真实台账） */
export type SimType = 'rack-add' | 'expand' | 'power-off';

/** 层级切换时向集成方抛出的载荷 */
export interface DrillChange {
  level: DcimLevel;
  id: string;
}

/** 巡检逐点提示载荷 */
export interface PatrolStep {
  routeId: string;
  pointId: string;
  label: string;
  index: number;
  total: number;
}

/** 单个热力样本：value 为原始业务值，ratio 为归一到 0~1 的热量，color 为 three 色值 */
export interface HeatmapSample {
  rackId: string;
  rackCode: string;
  value: number;
  ratio: number;
  color: number;
  unit: string;
  source: string;
}

/** 推演结果：只含本地预览文案，绝不写回台账 */
export interface SimResult {
  type: SimType;
  title: string;
  lines: string[];
  sourceLabel: string;
}

/** 巡检关键点：pos 为相机位置，target 为注视点 */
export interface PatrolPoint {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
}

/** 巡检路线：若干关键点，相机沿 CatmullRom 曲线平滑经过 */
export interface PatrolRoute {
  id: string;
  name: string;
  points: PatrolPoint[];
}

export const LEVEL_ORDER: DcimLevel[] = ['park', 'building', 'floor', 'room', 'zone', 'rack', 'device', 'port'];

export const LEVEL_LABELS: Record<DcimLevel, string> = {
  park: '园区',
  building: '楼宇',
  floor: '楼层',
  room: '机房',
  zone: '模块',
  rack: '机柜',
  device: '设备',
  port: '端口'
};

/** 各层级的示意节点（演示数据，用于非 3D 层级的 DOM 卡片视图，不冒充真实台账） */
export interface LevelNode {
  id: string;
  name: string;
  meta: string;
}

export const LEVEL_NODES: Record<'park' | 'building' | 'floor' | 'zone', LevelNode[]> = {
  park: [
    { id: 'park-main', name: '主园区', meta: '2 栋楼宇 · 演示' },
    { id: 'park-dr', name: '灾备园区', meta: '1 栋楼宇 · 演示' }
  ],
  building: [
    { id: 'bld-a', name: 'A 栋数据中心', meta: '3 层 · 演示' },
    { id: 'bld-b', name: 'B 栋动力中心', meta: '2 层 · 演示' }
  ],
  floor: [
    { id: 'floor-3', name: '3F 核心机房层', meta: '2 个机房 · 演示' },
    { id: 'floor-2', name: '2F 配电层', meta: '1 个机房 · 演示' }
  ],
  zone: [
    { id: 'A', name: 'A 区（前排）', meta: '冷通道左侧 · 演示' },
    { id: 'B', name: 'B 区（后排）', meta: '冷通道右侧 · 演示' }
  ]
};

/** 热力模式的中文名与数据来源标注：温度来自前端模拟器，其余来自台账字段 */
export const HEATMAP_META: Record<HeatmapMode, { label: string; source: string; unit: string }> = {
  temperature: { label: '温度', source: '演示模拟 · 前端模拟采集', unit: '℃' },
  power: { label: '功率', source: '真实台账 · powerUsedKw', unit: 'kW' },
  capacity: { label: 'U位容量', source: '真实台账 · uUsed/uTotal', unit: 'U' },
  weight: { label: '承重', source: '真实台账 · weightUsedKg', unit: 'kg' },
  none: { label: '关闭', source: '不叠加热力', unit: '' }
};

/** 预设巡检路线：点位按机房 16×12、机柜双排布局设计，纯演示路径 */
export const PATROL_ROUTES: PatrolRoute[] = [
  {
    id: 'route-standard',
    name: '标准巡检',
    points: [
      { id: 'p0', label: '机房入口全景', pos: [0, 3.2, 6.5], target: [0, 1.1, 0] },
      { id: 'p1', label: 'A 排机柜正面左', pos: [-3.2, 1.7, 3.4], target: [-3.2, 1.2, -1.8] },
      { id: 'p2', label: 'A 排机柜正面右', pos: [3.2, 1.7, 3.4], target: [3.2, 1.2, -1.8] },
      { id: 'p3', label: 'B 排机柜背面右', pos: [3.2, 1.7, -3.4], target: [3.2, 1.2, 1.8] },
      { id: 'p4', label: 'B 排机柜背面左', pos: [-3.2, 1.7, -3.4], target: [-3.2, 1.2, 1.8] },
      { id: 'p5', label: '配电与空调区', pos: [-5.5, 1.8, 0], target: [-7, 1.1, 0] }
    ]
  }
];

/** 推演类型的中文名，供 UI 与结果标注复用 */
export const SIM_LABELS: Record<SimType, string> = {
  'rack-add': '新增机柜',
  expand: '扩容',
  'power-off': '断电'
};

/** 推演统一标注：任何推演预览都必须带此文案，明确不影响真实数据 */
export const SIM_DISCLAIMER = '演示推演 · 不影响真实台账，不下发真实设备';
