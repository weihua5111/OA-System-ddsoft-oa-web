// DCIM 演示种子：只提供页面可复用的静态数据，不伪造真实采集值。
// 依赖：./dcim-types。被依赖：demo/dcim 桶文件、demo/index（并入 db）、DCIM 各页面。
// 约束：监测值/发现结果一律标注示意或待接入，告警闭环与审批状态仅为演示口径。

import type {
  AlertEvent,
  ChangeOrder,
  DataPermission,
  DcimReport,
  DiscoveryDiff,
  DiscoveryTask,
  DualControl,
  DutyRoster,
  EnergyMetric,
  IdcCategory,
  IdcDevice,
  IdcSpaceNode,
  LifecycleEvent,
  MaintContract,
  MonitorPoint,
  OutOfBandTask,
  RackDetail,
  VisitorBooking,
  WorkOrderExt
} from './dcim-types';

// 品类字典先于设备台账存在，页面分栏与属性模板都按这份目录对齐。
export const idcCategories: IdcCategory[] = [
  {
    id: 'CT-SV',
    categoryCode: 'IDC-SERVER',
    categoryName: '服务器',
    uDefault: 2,
    powerDefaultKw: 0.8,
    remark: '机架式与刀片服务器'
  },
  {
    id: 'CT-ST',
    categoryCode: 'IDC-STORAGE',
    categoryName: '存储',
    uDefault: 4,
    powerDefaultKw: 1.2,
    remark: '磁盘阵列与全闪存储'
  },
  {
    id: 'CT-SW',
    categoryCode: 'IDC-SWITCH',
    categoryName: '交换机',
    uDefault: 1,
    powerDefaultKw: 0.35,
    remark: '核心与接入交换机'
  },
  {
    id: 'CT-FW',
    categoryCode: 'IDC-FIREWALL',
    categoryName: '防火墙',
    uDefault: 2,
    powerDefaultKw: 0.3,
    remark: '边界安全网关'
  },
  {
    id: 'CT-UPS',
    categoryCode: 'IDC-UPS',
    categoryName: 'UPS',
    uDefault: 0,
    powerDefaultKw: 6,
    remark: '落地安装，不占 U 位'
  },
  {
    id: 'CT-PDC',
    categoryCode: 'IDC-PDC',
    categoryName: '配电柜',
    uDefault: 0,
    powerDefaultKw: 0,
    remark: '落地安装，不占 U 位'
  },
  {
    id: 'CT-BAT',
    categoryCode: 'IDC-BATTERY',
    categoryName: '电池组',
    uDefault: 0,
    powerDefaultKw: 0,
    remark: '电池间落地安装'
  },
  {
    id: 'CT-AC',
    categoryCode: 'IDC-AIRCON',
    categoryName: '精密空调',
    uDefault: 0,
    powerDefaultKw: 5.5,
    remark: '房间级制冷设备'
  },
  {
    id: 'CT-RK',
    categoryCode: 'IDC-RACK',
    categoryName: '机柜',
    uDefault: 42,
    powerDefaultKw: 0,
    remark: '机柜自身作为空间末级'
  },
  {
    id: 'CT-SEN',
    categoryCode: 'IDC-SENSOR',
    categoryName: '动环传感器',
    uDefault: 1,
    powerDefaultKw: 0.02,
    remark: '温湿度与漏水等传感器'
  },
  {
    id: 'CT-OPT',
    categoryCode: 'IDC-OPTIC',
    categoryName: '光模块',
    uDefault: 0,
    powerDefaultKw: 0.004,
    remark: '按备件管理，不占 U 位'
  },
  { id: 'CT-PDU', categoryCode: 'IDC-PDU', categoryName: 'PDU', uDefault: 1, powerDefaultKw: 0, remark: '机柜配电单元' }
];

// 四级空间把机柜挂到末级，与 U 位台账形成同一棵树。
export const idcSpaceNodes: IdcSpaceNode[] = [
  { id: 'SP01', nodeName: '数据中心一层', nodeType: '楼层', parentId: '', rackId: '', remark: '机房的上级节点' },
  { id: 'SP02', nodeName: '核心机房', nodeType: '机房', parentId: 'SP01', rackId: '', remark: '生产系统主机房' },
  { id: 'SP03', nodeName: 'A 区', nodeType: '区域', parentId: 'SP02', rackId: '', remark: '核心业务区' },
  { id: 'SP04', nodeName: 'B 区', nodeType: '区域', parentId: 'SP02', rackId: '', remark: '灾备与扩容区' },
  { id: 'SP05', nodeName: 'A01 机柜', nodeType: '机柜', parentId: 'SP03', rackId: 'RK01', remark: '核心业务主柜' },
  { id: 'SP06', nodeName: 'B01 机柜', nodeType: '机柜', parentId: 'SP04', rackId: 'RK03', remark: '灾备机柜，维护中' }
];

// 设备样例覆盖 12 类品类与全部生命周期状态，页面分栏和状态机着色才有完整依据。
export const idcDevices: IdcDevice[] = [
  {
    id: 'DVC-0001',
    code: 'IDC-SV-0001',
    name: '核心业务服务器 R760-01',
    category: '服务器',
    brand: '戴尔（中国）有限公司',
    model: 'PowerEdge R760',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '张伟',
    location: '核心机房 A 区 / A01 机柜',
    rackId: 'RK01',
    uStart: 10,
    uCount: 2,
    powerKw: 0.85,
    weightKg: 28,
    warrantyEnd: '2027-06-30',
    contractNo: 'CT-2024-018',
    supplier: '戴尔（中国）有限公司',
    purchaseDate: '2024-06-18',
    labelNo: 'IDC-SV-0001',
    criticality: '核心'
  },
  {
    id: 'DVC-0002',
    code: 'IDC-ST-0002',
    name: '全闪存储阵列 Alletra-01',
    category: '存储',
    brand: '惠普（中国）有限公司',
    model: 'Alletra 6000',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '李娜',
    location: '核心机房 A 区 / A02 机柜',
    rackId: 'RK02',
    uStart: 3,
    uCount: 4,
    powerKw: 1.2,
    weightKg: 95,
    warrantyEnd: '2026-12-31',
    contractNo: 'CT-2023-007',
    supplier: '惠普（中国）有限公司',
    purchaseDate: '2023-09-12',
    labelNo: 'IDC-ST-0002',
    criticality: '核心'
  },
  {
    id: 'DVC-0003',
    code: 'IDC-SW-0003',
    name: '核心交换机 SW-CORE-01',
    category: '交换机',
    brand: '华为技术有限公司',
    model: 'CloudEngine S6730-H',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '张伟',
    location: '核心机房 A 区 / A01 机柜',
    rackId: 'RK01',
    uStart: 1,
    uCount: 1,
    powerKw: 0.35,
    weightKg: 12,
    warrantyEnd: '2028-03-31',
    contractNo: 'CT-2025-003',
    supplier: '华为技术有限公司',
    purchaseDate: '2025-03-20',
    labelNo: 'IDC-SW-0003',
    criticality: '核心'
  },
  {
    id: 'DVC-0004',
    code: 'IDC-FW-0004',
    name: '边界防火墙 FW-01',
    category: '防火墙',
    brand: '深信服科技股份有限公司',
    model: 'AF-1000-FH',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '王强',
    location: '核心机房 A 区 / A01 机柜',
    rackId: 'RK01',
    uStart: 9,
    uCount: 2,
    powerKw: 0.28,
    weightKg: 9,
    warrantyEnd: '2027-09-30',
    contractNo: 'CT-2025-011',
    supplier: '深信服科技股份有限公司',
    purchaseDate: '2025-07-08',
    labelNo: 'IDC-FW-0004',
    criticality: '核心'
  },
  {
    id: 'DVC-0005',
    code: 'IDC-UPS-0005',
    name: '主机房 UPS NXA-01',
    category: 'UPS',
    brand: '维谛技术有限公司',
    model: 'Liebert NXA 60kVA',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '刘洋',
    location: '核心机房 A 区配电区',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 6,
    weightKg: 180,
    warrantyEnd: '2029-01-31',
    contractNo: 'CT-2023-002',
    supplier: '维谛技术有限公司',
    purchaseDate: '2023-11-15',
    labelNo: 'IDC-UPS-0005',
    criticality: '核心'
  },
  {
    id: 'DVC-0006',
    code: 'IDC-PDC-0006',
    name: 'A 区主配电柜',
    category: '配电柜',
    brand: '施耐德电气（中国）有限公司',
    model: 'Prisma PM',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '刘洋',
    location: '核心机房 A 区配电列',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 0,
    weightKg: 220,
    warrantyEnd: '2030-01-31',
    contractNo: 'CT-2024-009',
    supplier: '施耐德电气（中国）有限公司',
    purchaseDate: '2024-04-02',
    labelNo: 'IDC-PDC-0006',
    criticality: '核心'
  },
  {
    id: 'DVC-0007',
    code: 'IDC-BAT-0007',
    name: 'UPS 电池组 BAT-01',
    category: '电池组',
    brand: '江苏理士电池有限公司',
    model: 'DJM12200',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '刘洋',
    location: '核心机房电池间',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 0,
    weightKg: 320,
    warrantyEnd: '2027-05-31',
    contractNo: 'CT-2024-015',
    supplier: '江苏理士电池有限公司',
    purchaseDate: '2024-08-26',
    labelNo: 'IDC-BAT-0007',
    criticality: '重要'
  },
  {
    id: 'DVC-0008',
    code: 'IDC-AC-0008',
    name: 'A 区精密空调 MEFU-01',
    category: '精密空调',
    brand: '南京佳力图机房环境技术股份有限公司',
    model: 'MEFU-120',
    status: '维修中',
    tenant: '内部-生产',
    owner: '赵敏',
    location: '核心机房 A 区制冷列',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 5.5,
    weightKg: 190,
    warrantyEnd: '2026-12-25',
    contractNo: 'CT-2023-004',
    supplier: '南京佳力图机房环境技术股份有限公司',
    purchaseDate: '2023-05-19',
    labelNo: 'IDC-AC-0008',
    criticality: '重要'
  },
  {
    id: 'DVC-0009',
    code: 'IDC-RK-0009',
    name: 'A01 机柜 AR3100',
    category: '机柜',
    brand: '图腾机柜',
    model: 'AR3100',
    status: '在架运行',
    tenant: '内部-生产',
    owner: '张伟',
    location: '核心机房 A 区',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 0,
    weightKg: 85,
    warrantyEnd: '2031-01-31',
    contractNo: 'CT-2022-001',
    supplier: '图腾机柜',
    purchaseDate: '2022-10-11',
    labelNo: 'IDC-RK-0009',
    criticality: '一般'
  },
  {
    id: 'DVC-0010',
    code: 'IDC-SEN-0010',
    name: 'A 区温湿度传感器',
    category: '动环传感器',
    brand: '深圳共济科技有限公司',
    model: 'EM-TH20',
    status: '待上架',
    tenant: '内部-生产',
    owner: '李娜',
    location: '核心机房 A 区 / B01 机柜',
    rackId: 'RK03',
    uStart: 42,
    uCount: 1,
    powerKw: 0.02,
    weightKg: 0.5,
    warrantyEnd: '2027-08-31',
    contractNo: 'CT-2025-006',
    supplier: '深圳共济科技有限公司',
    purchaseDate: '2025-10-09',
    labelNo: 'IDC-SEN-0010',
    criticality: '一般'
  },
  {
    id: 'DVC-0011',
    code: 'IDC-OPT-0011',
    name: '10G 单模光模块备件',
    category: '光模块',
    brand: '华为技术有限公司',
    model: 'SFP-10G-LR',
    status: '入库',
    tenant: '内部-备件',
    owner: '陈静',
    location: '备件库 A 架',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 0.004,
    weightKg: 0.03,
    warrantyEnd: '2028-12-31',
    contractNo: 'CT-2026-001',
    supplier: '华为技术有限公司',
    purchaseDate: '2026-12-12',
    labelNo: 'IDC-OPT-0011',
    criticality: '一般'
  },
  {
    id: 'DVC-0012',
    code: 'IDC-PDU-0012',
    name: 'A02 机柜 PDU',
    category: 'PDU',
    brand: '克莱沃电子（深圳）有限公司',
    model: 'MP-32A',
    status: '闲置',
    tenant: '内部-生产',
    owner: '王强',
    location: '核心机房 A 区 / A02 机柜',
    rackId: 'RK02',
    uStart: 42,
    uCount: 1,
    powerKw: 0,
    weightKg: 6.5,
    warrantyEnd: '2027-11-30',
    contractNo: 'CT-2024-021',
    supplier: '克莱沃电子（深圳）有限公司',
    purchaseDate: '2024-02-27',
    labelNo: 'IDC-PDU-0012',
    criticality: '一般'
  },
  {
    id: 'DVC-0013',
    code: 'IDC-SV-0013',
    name: '退役业务服务器 R740-03',
    category: '服务器',
    brand: '联想（北京）有限公司',
    model: 'ThinkSystem SR650',
    status: '报废',
    tenant: '内部-生产',
    owner: '王强',
    location: '待报废区',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 0.7,
    weightKg: 26,
    warrantyEnd: '2024-12-31',
    contractNo: 'CT-2021-005',
    supplier: '联想（北京）有限公司',
    purchaseDate: '2021-07-14',
    labelNo: 'IDC-SV-0013',
    criticality: '一般'
  },
  {
    id: 'DVC-0014',
    code: '',
    name: '待到货 GPU 服务器',
    category: '服务器',
    brand: '戴尔（中国）有限公司',
    model: 'PowerEdge R760xa',
    status: '采购中',
    tenant: '客户-招商银行',
    owner: '张伟',
    location: '待入库',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 1.4,
    weightKg: 32,
    warrantyEnd: '2029-12-31',
    contractNo: '',
    supplier: '戴尔（中国）有限公司',
    purchaseDate: '2026-12-18',
    labelNo: '',
    criticality: '一般'
  },
  {
    id: 'DVC-0015',
    code: 'IDC-ST-0015',
    name: '灾备存储阵列 Store-02',
    category: '存储',
    brand: '惠普（中国）有限公司',
    model: 'Alletra 5000',
    status: '调拨中',
    tenant: '客户-中国移动',
    owner: '李娜',
    location: '灾备机房 B 区',
    rackId: '',
    uStart: 0,
    uCount: 0,
    powerKw: 1.1,
    weightKg: 88,
    warrantyEnd: '2027-02-28',
    contractNo: 'CT-2023-012',
    supplier: '惠普（中国）有限公司',
    purchaseDate: '2023-12-05',
    labelNo: 'IDC-ST-0015',
    criticality: '一般'
  },
  {
    id: 'DVC-0016',
    code: 'IDC-SW-0016',
    name: '灾备接入交换机 SW-ACC-02',
    category: '交换机',
    brand: '新华三技术有限公司',
    model: 'S6520X-30QC-EI',
    status: '在架运行',
    tenant: '内部-灾备',
    owner: '陈静',
    location: '灾备机房 B 区 / B02 机柜',
    rackId: 'RK04',
    uStart: 2,
    uCount: 1,
    powerKw: 0.3,
    weightKg: 10,
    warrantyEnd: '2028-06-30',
    contractNo: 'CT-2025-008',
    supplier: '新华三技术有限公司',
    purchaseDate: '2025-06-30',
    labelNo: 'IDC-SW-0016',
    criticality: '重要'
  }
];

// 状态流转只记录已发生的事件，采购中设备尚无流水，避免编造未发生的变更。
export const lifecycleEvents: LifecycleEvent[] = [
  {
    id: 'LE01',
    deviceId: 'DVC-0011',
    fromStatus: '采购中',
    toStatus: '入库',
    operator: '王强',
    reason: '光模块到货验收入库',
    time: '2026-12-12 10:20'
  },
  {
    id: 'LE02',
    deviceId: 'DVC-0010',
    fromStatus: '入库',
    toStatus: '待上架',
    operator: '李娜',
    reason: '传感器领用并分配 U 位',
    time: '2026-12-15 09:05'
  },
  {
    id: 'LE03',
    deviceId: 'DVC-0003',
    fromStatus: '待上架',
    toStatus: '在架运行',
    operator: '张伟',
    reason: '核心交换机上电并网',
    time: '2026-12-16 15:30'
  },
  {
    id: 'LE04',
    deviceId: 'DVC-0015',
    fromStatus: '在架运行',
    toStatus: '调拨中',
    operator: '王强',
    reason: '灾备存储跨机房调拨',
    time: '2026-12-17 11:40'
  },
  {
    id: 'LE05',
    deviceId: 'DVC-0008',
    fromStatus: '在架运行',
    toStatus: '维修中',
    operator: '赵敏',
    reason: '制冷模块检修，转维修工单',
    time: '2026-12-18 14:10'
  },
  {
    id: 'LE06',
    deviceId: 'DVC-0013',
    fromStatus: '闲置',
    toStatus: '报废',
    operator: '王强',
    reason: '过保且无复用价值，按流程报废',
    time: '2026-12-05 16:00'
  }
];

export const maintContracts: MaintContract[] = [
  {
    id: 'MC01',
    contractNo: 'CT-2024-018',
    supplier: '戴尔（中国）有限公司',
    startDate: '2024-07-01',
    endDate: '2027-06-30',
    deviceIds: ['DVC-0001', 'DVC-0013'],
    amount: 180000,
    reminderDays: 30,
    status: '执行中'
  },
  {
    id: 'MC02',
    contractNo: 'CT-2023-007',
    supplier: '惠普（中国）有限公司',
    startDate: '2023-10-01',
    endDate: '2026-12-31',
    deviceIds: ['DVC-0002', 'DVC-0015'],
    amount: 260000,
    reminderDays: 45,
    status: '即将到期'
  },
  {
    id: 'MC03',
    contractNo: 'CT-2025-003',
    supplier: '华为技术有限公司',
    startDate: '2025-04-01',
    endDate: '2028-03-31',
    deviceIds: ['DVC-0003', 'DVC-0011', 'DVC-0016'],
    amount: 96000,
    reminderDays: 30,
    status: '执行中'
  },
  {
    id: 'MC04',
    contractNo: 'CT-2023-002',
    supplier: '维谛技术有限公司',
    startDate: '2023-12-01',
    endDate: '2026-11-30',
    deviceIds: ['DVC-0005', 'DVC-0007'],
    amount: 320000,
    reminderDays: 30,
    status: '已到期'
  },
  {
    id: 'MC05',
    contractNo: 'CT-2025-011',
    supplier: '深信服科技股份有限公司',
    startDate: '2025-08-01',
    endDate: '2028-07-31',
    deviceIds: ['DVC-0004'],
    amount: 78000,
    reminderDays: 15,
    status: '执行中'
  }
];

// 前后视图只列已占用/预留的 U 位，其余空位由页面按 uTotal 补齐，避免种子数据堆满空行。
export const rackDetails: RackDetail[] = [
  {
    id: 'RK01',
    rackCode: 'A01',
    uTotal: 42,
    uUsed: 28,
    powerBudgetKw: 8,
    powerUsedKw: 5.6,
    weightLimitKg: 800,
    weightUsedKg: 520,
    frontView: [
      { u: 1, deviceId: 'DVC-0003', deviceName: '核心交换机 SW-CORE-01', status: '已占用' },
      { u: 9, deviceId: 'DVC-0004', deviceName: '边界防火墙 FW-01', status: '已占用' },
      { u: 10, deviceId: 'DVC-0001', deviceName: '核心业务服务器 R760-01', status: '已占用' },
      { u: 20, deviceId: '', deviceName: '', status: '预留' }
    ],
    rearView: [
      { u: 2, deviceId: 'DVC-0003', deviceName: '核心交换机 SW-CORE-01（rear）', status: '已占用' },
      { u: 11, deviceId: 'DVC-0001', deviceName: '核心业务服务器 R760-01（rear）', status: '已占用' },
      { u: 42, deviceId: '', deviceName: '预留 PDU 位', status: '预留' }
    ]
  },
  {
    id: 'RK02',
    rackCode: 'A02',
    uTotal: 42,
    uUsed: 34,
    powerBudgetKw: 8,
    powerUsedKw: 6.8,
    weightLimitKg: 800,
    weightUsedKg: 640,
    frontView: [
      { u: 3, deviceId: 'DVC-0002', deviceName: '全闪存储阵列 Alletra-01', status: '已占用' },
      { u: 42, deviceId: 'DVC-0012', deviceName: 'A02 机柜 PDU', status: '已占用' }
    ],
    rearView: [
      { u: 4, deviceId: 'DVC-0002', deviceName: '全闪存储阵列 Alletra-01（rear）', status: '已占用' },
      { u: 42, deviceId: 'DVC-0012', deviceName: 'A02 机柜 PDU（rear）', status: '已占用' }
    ]
  },
  {
    id: 'RK03',
    rackCode: 'B01',
    uTotal: 48,
    uUsed: 12,
    powerBudgetKw: 12,
    powerUsedKw: 2.4,
    weightLimitKg: 1000,
    weightUsedKg: 210,
    frontView: [
      { u: 42, deviceId: 'DVC-0010', deviceName: 'A 区温湿度传感器', status: '预留' },
      { u: 20, deviceId: '', deviceName: '', status: '预留' }
    ],
    rearView: [
      { u: 10, deviceId: '', deviceName: '', status: '预留' },
      { u: 11, deviceId: '', deviceName: '', status: '预留' }
    ]
  },
  {
    id: 'RK04',
    rackCode: 'B02',
    uTotal: 48,
    uUsed: 40,
    powerBudgetKw: 12,
    powerUsedKw: 9.2,
    weightLimitKg: 1000,
    weightUsedKg: 860,
    frontView: [
      { u: 2, deviceId: 'DVC-0016', deviceName: '灾备接入交换机 SW-ACC-02', status: '已占用' },
      { u: 30, deviceId: '', deviceName: '', status: '预留' }
    ],
    rearView: [
      { u: 3, deviceId: 'DVC-0016', deviceName: '灾备接入交换机 SW-ACC-02（rear）', status: '已占用' },
      { u: 31, deviceId: '', deviceName: '', status: '预留' }
    ]
  }
];

// 监测值只是界面演示基准，isDemo 让页面明确标注来源，绝不当作实时采集数据。
export const monitorPoints: MonitorPoint[] = [
  {
    id: 'MP01',
    pointName: '核心机房 A 区温度',
    type: '温湿度',
    deviceId: 'DVC-0010',
    integrationSource: '待接入采集器',
    threshold: '18~27 ℃',
    status: '正常',
    value: '23.5 ℃（示意）',
    isDemo: true
  },
  {
    id: 'MP02',
    pointName: '核心机房 A 区湿度',
    type: '温湿度',
    deviceId: 'DVC-0010',
    integrationSource: '待接入采集器',
    threshold: '40%~60%',
    status: '越限',
    value: '66%（示意）',
    isDemo: true
  },
  {
    id: 'MP03',
    pointName: 'A 区漏水绳',
    type: '漏水',
    deviceId: '',
    integrationSource: '待接入采集器',
    threshold: '无漏水',
    status: '待接入',
    value: '未采集（示意）',
    isDemo: true
  },
  {
    id: 'MP04',
    pointName: 'A 区烟感',
    type: '烟感',
    deviceId: '',
    integrationSource: '待接入采集器',
    threshold: '无烟',
    status: '待接入',
    value: '未采集（示意）',
    isDemo: true
  },
  {
    id: 'MP05',
    pointName: 'UPS 输出电流',
    type: 'UPS',
    deviceId: 'DVC-0005',
    integrationSource: '待接入采集器',
    threshold: '0~80 A',
    status: '正常',
    value: '42 A（示意）',
    isDemo: true
  },
  {
    id: 'MP06',
    pointName: 'A01 机柜 PDU 电流',
    type: 'PDU电流',
    deviceId: 'DVC-0012',
    integrationSource: '待接入采集器',
    threshold: '0~32 A',
    status: '正常',
    value: '18.6 A（示意）',
    isDemo: true
  }
];

export const alertEvents: AlertEvent[] = [
  {
    id: 'AL01',
    alertNo: 'AL-20261219-001',
    pointId: 'MP02',
    level: '重要',
    message: 'A 区湿度超出阈值（示意）',
    triggerTime: '2026-12-19 10:05',
    status: '触发',
    assignee: '',
    dedupKey: 'humidity-A-20261219',
    suppressed: false
  },
  {
    id: 'AL02',
    alertNo: 'AL-20261219-002',
    pointId: 'MP05',
    level: '严重',
    message: 'UPS 输出电流异常波动（示意）',
    triggerTime: '2026-12-19 09:42',
    status: '已派单',
    assignee: '张伟',
    dedupKey: 'ups-current-0005',
    suppressed: false
  },
  {
    id: 'AL03',
    alertNo: 'AL-20261219-003',
    pointId: 'MP01',
    level: '一般',
    message: 'A 区温度接近上限（示意）',
    triggerTime: '2026-12-19 08:20',
    status: '已确认',
    assignee: '李娜',
    dedupKey: 'temp-A-20261219',
    suppressed: false
  },
  {
    id: 'AL04',
    alertNo: 'AL-20261218-004',
    pointId: 'MP06',
    level: '一般',
    message: 'A01 机柜 PDU 电流短时越限（示意）',
    triggerTime: '2026-12-18 16:30',
    status: '已关闭',
    assignee: '王强',
    dedupKey: 'pdu-current-0012',
    suppressed: false
  },
  {
    id: 'AL05',
    alertNo: 'AL-20261219-005',
    pointId: 'MP02',
    level: '重要',
    message: 'A 区湿度重复越限（示意）',
    triggerTime: '2026-12-19 10:06',
    status: '触发',
    assignee: '',
    dedupKey: 'humidity-A-20261219',
    suppressed: true
  },
  {
    id: 'AL06',
    alertNo: 'AL-20261219-006',
    pointId: 'MP03',
    level: '一般',
    message: '漏水监测点待接入采集器',
    triggerTime: '2026-12-19 07:00',
    status: '触发',
    assignee: '',
    dedupKey: 'leak-A-pending',
    suppressed: true
  }
];

// 能效数据为录入口径，页面展示时须标明来源，不冒充采集值。
export const energyMetrics: EnergyMetric[] = [
  { id: 'EM01', date: '2026-12-15', rackId: 'RK01', loadRate: 0.667, pue: 1.42, carbon: 186.5 },
  { id: 'EM02', date: '2026-12-16', rackId: 'RK01', loadRate: 0.671, pue: 1.39, carbon: 182.3 },
  { id: 'EM03', date: '2026-12-17', rackId: 'RK02', loadRate: 0.81, pue: 1.36, carbon: 210.4 },
  { id: 'EM04', date: '2026-12-18', rackId: 'RK03', loadRate: 0.25, pue: 1.51, carbon: 96.8 },
  { id: 'EM05', date: '2026-12-19', rackId: 'RK04', loadRate: 0.833, pue: 1.33, carbon: 238.6 }
];

export const changeOrders: ChangeOrder[] = [
  {
    id: 'CO01',
    changeNo: 'CH-20261219-001',
    type: '上架',
    deviceId: 'DVC-0010',
    planTime: '2026-12-21 09:00',
    status: '审批中',
    bpmnInstanceId: 'BPMN-20261219-001',
    approver: '陈静',
    riskLevel: '中'
  },
  {
    id: 'CO02',
    changeNo: 'CH-20261218-002',
    type: '割接',
    deviceId: 'DVC-0003',
    planTime: '2026-12-20 22:00',
    status: '已批准',
    bpmnInstanceId: 'BPMN-20261218-002',
    approver: '王强',
    riskLevel: '高'
  },
  {
    id: 'CO03',
    changeNo: 'CH-20261218-003',
    type: '下架',
    deviceId: 'DVC-0013',
    planTime: '2026-12-18 14:00',
    status: '已完成',
    bpmnInstanceId: 'BPMN-20261218-003',
    approver: '李娜',
    riskLevel: '中'
  },
  {
    id: 'CO04',
    changeNo: 'CH-20261217-004',
    type: '迁移',
    deviceId: 'DVC-0015',
    planTime: '2026-12-22 10:00',
    status: '草稿',
    bpmnInstanceId: '',
    approver: '',
    riskLevel: '低'
  },
  {
    id: 'CO05',
    changeNo: 'CH-20261216-005',
    type: '上架',
    deviceId: 'DVC-0002',
    planTime: '2026-12-17 09:30',
    status: '已驳回',
    bpmnInstanceId: 'BPMN-20261216-005',
    approver: '陈静',
    riskLevel: '高'
  }
];

export const workOrdersExt: WorkOrderExt[] = [
  {
    id: 'WOE01',
    woNo: 'WO-DCIM-20261219-001',
    type: '报障',
    deviceId: 'DVC-0008',
    status: '处理中',
    slaDue: '2026-12-19 12:00',
    assignee: '刘洋',
    priority: 'P1'
  },
  {
    id: 'WOE02',
    woNo: 'WO-DCIM-20261219-002',
    type: '巡检',
    deviceId: 'DVC-0005',
    status: '待接单',
    slaDue: '2026-12-20 18:00',
    assignee: '',
    priority: 'P3'
  },
  {
    id: 'WOE03',
    woNo: 'WO-DCIM-20261218-003',
    type: '上架',
    deviceId: 'DVC-0010',
    status: '待验收',
    slaDue: '2026-12-19 18:00',
    assignee: '张伟',
    priority: 'P2'
  },
  {
    id: 'WOE04',
    woNo: 'WO-DCIM-20261217-004',
    type: '迁移',
    deviceId: 'DVC-0015',
    status: '已完成',
    slaDue: '2026-12-18 18:00',
    assignee: '王强',
    priority: 'P2'
  },
  {
    id: 'WOE05',
    woNo: 'WO-DCIM-20261216-005',
    type: '维修',
    deviceId: 'DVC-0008',
    status: '已超时',
    slaDue: '2026-12-16 12:00',
    assignee: '刘洋',
    priority: 'P1'
  }
];

// 未接入带外网关时只登记命令与审计，不写执行成功。
export const outOfBandTasks: OutOfBandTask[] = [
  {
    id: 'OOB01',
    taskNo: 'OOB-20261219-001',
    deviceId: 'DVC-0001',
    command: '重启',
    status: '待接入网关',
    operator: '张伟'
  },
  {
    id: 'OOB02',
    taskNo: 'OOB-20261219-002',
    deviceId: 'DVC-0003',
    command: '远程控制台',
    status: '待接入网关',
    operator: '李娜'
  },
  {
    id: 'OOB03',
    taskNo: 'OOB-20261218-003',
    deviceId: 'DVC-0002',
    command: '开机',
    status: '已完成',
    operator: '王强'
  },
  { id: 'OOB04', taskNo: 'OOB-20261218-004', deviceId: 'DVC-0001', command: '脚本', status: '已完成', operator: '陈静' }
];

export const dutyRoster: DutyRoster[] = [
  { id: 'DR01', date: '2026-12-19', shift: '早', operator: '张伟', backupOperator: '李娜' },
  { id: 'DR02', date: '2026-12-19', shift: '中', operator: '王强', backupOperator: '陈静' },
  { id: 'DR03', date: '2026-12-19', shift: '晚', operator: '刘洋', backupOperator: '赵敏' },
  { id: 'DR04', date: '2026-12-20', shift: '早', operator: '李娜', backupOperator: '张伟' },
  { id: 'DR05', date: '2026-12-20', shift: '晚', operator: '赵敏', backupOperator: '刘洋' }
];

export const dataPermissions: DataPermission[] = [
  {
    id: 'DP01',
    role: '机房管理员',
    scope: '机房',
    allowedLocations: ['核心机房 A 区', '核心机房 B 区'],
    allowedTenants: []
  },
  { id: 'DP02', role: '灾备机房运维', scope: '机房', allowedLocations: ['灾备机房 B 区'], allowedTenants: [] },
  {
    id: 'DP03',
    role: '招商银行只读',
    scope: '客户',
    allowedLocations: ['核心机房 A 区'],
    allowedTenants: ['客户-招商银行']
  },
  {
    id: 'DP04',
    role: '中国移动只读',
    scope: '客户',
    allowedLocations: ['灾备机房 B 区'],
    allowedTenants: ['客户-中国移动']
  }
];

export const dualControls: DualControl[] = [
  {
    id: 'DC01',
    operation: '割接：核心交换机下联调整',
    operator: '张伟',
    reviewer: '陈静',
    status: '待复核',
    riskLevel: '高'
  },
  {
    id: 'DC02',
    operation: '下架：退役服务器 DVC-0013',
    operator: '王强',
    reviewer: '李娜',
    status: '已通过',
    riskLevel: '中'
  },
  {
    id: 'DC03',
    operation: '带外重启：DVC-0001',
    operator: '刘洋',
    reviewer: '赵敏',
    status: '已拒绝',
    riskLevel: '高'
  },
  {
    id: 'DC04',
    operation: '上架：动环传感器 DVC-0010',
    operator: '张伟',
    reviewer: '陈静',
    status: '已通过',
    riskLevel: '低'
  }
];

export const visitorBookings: VisitorBooking[] = [
  {
    id: 'VB01',
    visitorNo: 'VIS-20261219-001',
    name: '周敏',
    company: '招商银行',
    visitTime: '2026-12-21 10:00',
    escort: '张伟',
    approvalStatus: '已批准',
    accessStatus: '待接入门禁'
  },
  {
    id: 'VB02',
    visitorNo: 'VIS-20261219-002',
    name: '徐峰',
    company: '中国移动',
    visitTime: '2026-12-22 14:00',
    escort: '李娜',
    approvalStatus: '待审批',
    accessStatus: '待入场'
  },
  {
    id: 'VB03',
    visitorNo: 'VIS-20261218-003',
    name: '何静',
    company: '国网某省公司',
    visitTime: '2026-12-18 09:30',
    escort: '王强',
    approvalStatus: '已批准',
    accessStatus: '已离场'
  },
  {
    id: 'VB04',
    visitorNo: 'VIS-20261220-004',
    name: '罗成',
    company: '内部审计',
    visitTime: '2026-12-20 15:00',
    escort: '陈静',
    approvalStatus: '已批准',
    accessStatus: '已入场'
  }
];

// 采集任务与差异都是配置演示，不代表真实扫描结果，确认落库前不得当成资产事实。
export const discoveryTasks: DiscoveryTask[] = [
  {
    id: 'DT01',
    taskNo: 'DISC-SNMP-001',
    protocol: 'SNMP',
    targetRange: '10.20.1.0/24',
    interval: 30,
    status: '待接入采集器',
    lastScan: ''
  },
  {
    id: 'DT02',
    taskNo: 'DISC-LLDP-002',
    protocol: 'LLDP',
    targetRange: 'RK01,RK02 上联端口',
    interval: 15,
    status: '待接入采集器',
    lastScan: ''
  },
  {
    id: 'DT03',
    taskNo: 'DISC-SNMP-003',
    protocol: 'SNMP',
    targetRange: '10.30.0.0/16',
    interval: 60,
    status: '停用',
    lastScan: '2026-12-12 02:00（示意）'
  },
  {
    id: 'DT04',
    taskNo: 'DISC-LLDP-004',
    protocol: 'LLDP',
    targetRange: 'RK04 接入交换机',
    interval: 30,
    status: '待接入采集器',
    lastScan: ''
  }
];

export const discoveryDiffs: DiscoveryDiff[] = [
  {
    id: 'DD01',
    taskId: 'DT01',
    deviceId: 'DVC-0003',
    diffType: '新增',
    detail: 'SNMP 发现新设备：华为 CloudEngine S6730-H（示意）',
    confirmed: false
  },
  {
    id: 'DD02',
    taskId: 'DT01',
    deviceId: 'DVC-0001',
    diffType: '变更',
    detail: '端口速率由 10G 调整为 25G（示意）',
    confirmed: false
  },
  {
    id: 'DD03',
    taskId: 'DT02',
    deviceId: 'DVC-0004',
    diffType: '离线',
    detail: 'LLDP 邻居消失（示意）',
    confirmed: true
  },
  {
    id: 'DD04',
    taskId: 'DT03',
    deviceId: 'DVC-0016',
    diffType: '新增',
    detail: '灾备网段发现新设备（示意）',
    confirmed: false
  },
  {
    id: 'DD05',
    taskId: 'DT04',
    deviceId: 'DVC-0002',
    diffType: '变更',
    detail: '存储阵列型号变更（示意）',
    confirmed: true
  }
];

export const dcimReports: DcimReport[] = [
  {
    id: 'DRP01',
    reportType: '资产盘点',
    name: '2026-12 机房资产盘点汇总',
    generatedAt: '2026-12-19 09:00',
    summary: '共 16 台设备，覆盖 12 类品类，在架运行 9 台（演示数据）'
  },
  {
    id: 'DRP02',
    reportType: '维保到期',
    name: '维保到期清单（30 天内）',
    generatedAt: '2026-12-19 09:10',
    summary: '2 份合同将在 30 天内到期，1 份已到期'
  },
  {
    id: 'DRP03',
    reportType: '告警统计',
    name: '12 月告警闭环统计',
    generatedAt: '2026-12-19 10:30',
    summary: '累计 6 条告警，严重 1 条，已关闭 1 条（示意）'
  },
  {
    id: 'DRP04',
    reportType: 'SLA 达成率',
    name: 'DCIM 工单 SLA 达成率',
    generatedAt: '2026-12-19 11:00',
    summary: '5 条工单，超时 1 条，达成率 80%'
  },
  {
    id: 'DRP05',
    reportType: '容量预测',
    name: '机柜容量趋势预测',
    generatedAt: '2026-12-19 11:30',
    summary: '按当前 U 位增长率外推，RK04 预计 2027-03 用满（公式演示口径）'
  }
];
