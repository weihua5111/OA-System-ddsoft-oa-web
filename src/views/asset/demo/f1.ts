// F1 三赛道演示种子（IDC 机柜/IPAM/端口线缆/拓扑、制造 OEE/工时/定修/预算、ITSM SLA/CMDB）。
// 依赖：./f1-types。被依赖：demo/index（并入 db，随演示开关整体恢复/清空）。
// 约束：独立成文件避免 index.ts 超过行数上限；演示态写入只存当前会话，刷新即还原。

import type {
  Budget,
  BudgetItem,
  Cable,
  Change,
  CiRelation,
  Ip,
  Metric,
  OeeRecord,
  PmPlan,
  Port,
  Rack,
  RackUnit,
  SlaPolicy,
  SlaRecord,
  Subnet,
  TopoEdge,
  TopoNode
} from './f1-types';

/* ------------------------------ IDC 赛道 ------------------------------ */

export const racks: Rack[] = [
  {
    id: 'RK01',
    rackCode: 'A01',
    rackName: '核心机房 A 区机柜 01',
    locationId: 'LOC-IDC-A',
    uTotal: 42,
    powerLimitKw: 8,
    usedU: 28,
    status: '在线',
    remark: '核心业务主柜，双路供电'
  },
  {
    id: 'RK02',
    rackCode: 'A02',
    rackName: '核心机房 A 区机柜 02',
    locationId: 'LOC-IDC-A',
    uTotal: 42,
    powerLimitKw: 8,
    usedU: 34,
    status: '在线',
    remark: '存储与计算混合部署'
  },
  {
    id: 'RK03',
    rackCode: 'B01',
    rackName: '灾备机房 B 区机柜 01',
    locationId: 'LOC-IDC-B',
    uTotal: 48,
    powerLimitKw: 12,
    usedU: 12,
    status: '维护',
    remark: '制冷模块检修中'
  },
  {
    id: 'RK04',
    rackCode: 'B02',
    rackName: '灾备机房 B 区机柜 02',
    locationId: 'LOC-IDC-B',
    uTotal: 48,
    powerLimitKw: 12,
    usedU: 40,
    status: '在线',
    remark: '灾备业务主柜'
  }
];

export const rackUnits: RackUnit[] = [
  {
    id: 'RU01',
    rackId: 'RK01',
    uStart: 1,
    uCount: 2,
    assetId: 'SV-IDC-0001',
    deviceName: '核心交换机 SW-CORE-01',
    status: '已占用'
  },
  {
    id: 'RU02',
    rackId: 'RK01',
    uStart: 3,
    uCount: 4,
    assetId: 'SV-IDC-0002',
    deviceName: '刀片服务器 BLade-01',
    status: '已占用'
  },
  {
    id: 'RU03',
    rackId: 'RK01',
    uStart: 10,
    uCount: 2,
    assetId: 'SV-IDC-0003',
    deviceName: '边界防火墙 FW-01',
    status: '已占用'
  },
  {
    id: 'RU04',
    rackId: 'RK02',
    uStart: 1,
    uCount: 4,
    assetId: 'SV-IDC-0004',
    deviceName: '存储阵列 Storage-01',
    status: '已占用'
  },
  {
    id: 'RU05',
    rackId: 'RK03',
    uStart: 5,
    uCount: 2,
    assetId: 'SV-IDC-0005',
    deviceName: '备份服务器 Backup-01',
    status: '预留'
  }
];

export const subnets: Subnet[] = [
  {
    id: 'SN01',
    subnetCidr: '10.20.1.0/24',
    subnetName: '核心业务网段',
    gateway: '10.20.1.1',
    vlanId: 100,
    ipVersion: 'IPv4',
    status: '启用'
  },
  {
    id: 'SN02',
    subnetCidr: '10.20.2.0/24',
    subnetName: '带外管理网段',
    gateway: '10.20.2.1',
    vlanId: 200,
    ipVersion: 'IPv4',
    status: '启用'
  },
  {
    id: 'SN03',
    subnetCidr: '10.30.0.0/16',
    subnetName: '灾备业务网段',
    gateway: '10.30.0.1',
    vlanId: 300,
    ipVersion: 'IPv4',
    status: '启用'
  },
  {
    id: 'SN04',
    subnetCidr: '172.16.10.0/24',
    subnetName: '办公网段',
    gateway: '172.16.10.1',
    vlanId: 400,
    ipVersion: 'IPv4',
    status: '停用'
  }
];

export const ips: Ip[] = [
  {
    id: 'IP01',
    subnetId: 'SN01',
    ip: '10.20.1.10',
    mac: '00:1B:21:8C:01:0A',
    bindAssetId: 'SV-IDC-0001',
    bindPort: 'GE0/1',
    isPrimary: true,
    status: '已用'
  },
  {
    id: 'IP02',
    subnetId: 'SN01',
    ip: '10.20.1.11',
    mac: '00:1B:21:8C:01:0B',
    bindAssetId: 'SV-IDC-0002',
    bindPort: 'GE0/1',
    isPrimary: false,
    status: '已用'
  },
  {
    id: 'IP03',
    subnetId: 'SN01',
    ip: '10.20.1.20',
    mac: '',
    bindAssetId: '',
    bindPort: '',
    isPrimary: false,
    status: '空闲'
  },
  {
    id: 'IP04',
    subnetId: 'SN02',
    ip: '10.20.2.10',
    mac: '00:1B:21:8C:02:0A',
    bindAssetId: 'SV-IDC-0003',
    bindPort: 'MGMT',
    isPrimary: true,
    status: '已用'
  },
  {
    id: 'IP05',
    subnetId: 'SN03',
    ip: '10.30.0.8',
    mac: '',
    bindAssetId: '',
    bindPort: '',
    isPrimary: false,
    status: '预留'
  },
  {
    id: 'IP06',
    subnetId: 'SN01',
    ip: '10.20.1.11',
    mac: '',
    bindAssetId: '',
    bindPort: '',
    isPrimary: false,
    status: '冲突'
  }
];

export const ports: Port[] = [
  {
    id: 'PT01',
    assetId: 'SV-IDC-0001',
    portName: 'GE0/1',
    portType: '光口',
    speed: '10G',
    mac: '00:1B:21:8C:01:0A',
    status: '已连接'
  },
  {
    id: 'PT02',
    assetId: 'SV-IDC-0001',
    portName: 'GE0/2',
    portType: '光口',
    speed: '10G',
    mac: '00:1B:21:8C:01:0B',
    status: '已连接'
  },
  {
    id: 'PT03',
    assetId: 'SV-IDC-0002',
    portName: 'GE0/1',
    portType: '光口',
    speed: '25G',
    mac: '00:1B:21:8C:02:0A',
    status: '已连接'
  },
  {
    id: 'PT04',
    assetId: 'SV-IDC-0004',
    portName: 'GE0/3',
    portType: '电口',
    speed: '1G',
    mac: '00:1B:21:8C:04:03',
    status: '空闲'
  },
  {
    id: 'PT05',
    assetId: 'SV-IDC-0003',
    portName: 'GE0/1',
    portType: '电口',
    speed: '1G',
    mac: '00:1B:21:8C:03:01',
    status: '故障'
  }
];

export const cables: Cable[] = [
  { id: 'CB01', fromPortId: 'PT01', toPortId: 'PT03', cableType: '光纤', lengthM: 15, status: '在用' },
  { id: 'CB02', fromPortId: 'PT02', toPortId: 'PT04', cableType: '光纤', lengthM: 20, status: '在用' },
  { id: 'CB03', fromPortId: 'PT05', toPortId: 'PT01', cableType: '六类网线', lengthM: 8, status: '闲置' },
  { id: 'CB04', fromPortId: 'PT03', toPortId: 'PT02', cableType: '光纤', lengthM: 12, status: '在用' }
];

export const topoNodes: TopoNode[] = [
  { id: 'TN01', assetId: 'SV-IDC-0001', assetName: '核心交换机 SW-CORE-01', posX: 150, posY: 80, status: '在线' },
  { id: 'TN02', assetId: 'SV-IDC-0002', assetName: '刀片服务器 Blade-01', posX: 420, posY: 80, status: '在线' },
  { id: 'TN03', assetId: 'SV-IDC-0003', assetName: '边界防火墙 FW-01', posX: 690, posY: 80, status: '在线' },
  { id: 'TN04', assetId: 'SV-IDC-0004', assetName: '存储阵列 Storage-01', posX: 420, posY: 300, status: '在线' },
  { id: 'TN05', assetId: 'SV-IDC-0005', assetName: '备份服务器 Backup-01', posX: 150, posY: 300, status: '离线' },
  { id: 'TN06', assetId: 'SV-IDC-0006', assetName: '接入交换机 SW-ACC-01', posX: 690, posY: 300, status: '在线' }
];

export const topoEdges: TopoEdge[] = [
  { id: 'TE01', fromAssetId: 'SV-IDC-0001', toAssetId: 'SV-IDC-0002', edgeType: '业务', label: '10G 上联' },
  { id: 'TE02', fromAssetId: 'SV-IDC-0001', toAssetId: 'SV-IDC-0003', edgeType: '业务', label: '安全策略' },
  { id: 'TE03', fromAssetId: 'SV-IDC-0002', toAssetId: 'SV-IDC-0004', edgeType: '存储', label: 'iSCSI' },
  { id: 'TE04', fromAssetId: 'SV-IDC-0001', toAssetId: 'SV-IDC-0005', edgeType: '备份', label: '备份链路' },
  { id: 'TE05', fromAssetId: 'SV-IDC-0003', toAssetId: 'SV-IDC-0006', edgeType: '业务', label: '下联' },
  { id: 'TE06', fromAssetId: 'SV-IDC-0006', toAssetId: 'SV-IDC-0004', edgeType: '存储', label: '存储访问' }
];

/* ------------------------------ 制造赛道 ------------------------------ */

// OEE 四条效率值按引擎口径落库：时间利用率 0.9、性能 0.83、质量 0.98 时综合约 0.74。
export const oeeRecords: OeeRecord[] = [
  {
    id: 'OE01',
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    statDate: '2026-12-19',
    planMinutes: 480,
    runMinutes: 432,
    idealCycleSec: 40,
    outputQty: 540,
    defectQty: 8,
    availability: 0.9,
    performance: 0.8333,
    quality: 0.9852,
    oee: 0.7388
  },
  {
    id: 'OE02',
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    statDate: '2026-12-18',
    planMinutes: 480,
    runMinutes: 456,
    idealCycleSec: 40,
    outputQty: 620,
    defectQty: 5,
    availability: 0.95,
    performance: 0.9064,
    quality: 0.9919,
    oee: 0.854
  },
  {
    id: 'OE03',
    assetId: 'PL-MFG-2022-000002',
    assetName: 'SMT 贴片机 B',
    statDate: '2026-12-19',
    planMinutes: 480,
    runMinutes: 408,
    idealCycleSec: 45,
    outputQty: 480,
    defectQty: 12,
    availability: 0.85,
    performance: 0.8824,
    quality: 0.975,
    oee: 0.731
  },
  {
    id: 'OE04',
    assetId: 'PL-MFG-2023-000003',
    assetName: '回流焊炉',
    statDate: '2026-12-19',
    planMinutes: 480,
    runMinutes: 462,
    idealCycleSec: 60,
    outputQty: 420,
    defectQty: 3,
    availability: 0.9625,
    performance: 0.9091,
    quality: 0.9929,
    oee: 0.869
  },
  {
    id: 'OE05',
    assetId: 'PL-MFG-2023-000004',
    assetName: '波峰焊',
    statDate: '2026-12-18',
    planMinutes: 480,
    runMinutes: 360,
    idealCycleSec: 50,
    outputQty: 380,
    defectQty: 15,
    availability: 0.75,
    performance: 0.8796,
    quality: 0.9605,
    oee: 0.6335
  }
];

export const metrics: Metric[] = [
  {
    id: 'MT01',
    woId: 'WO-20261218-001',
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    responseMin: 8,
    repairMin: 45,
    downtimeMin: 52,
    hangMin: 7,
    partsChanged: 2,
    startTime: '2026-12-18 09:12',
    finishTime: '2026-12-18 10:04'
  },
  {
    id: 'MT02',
    woId: 'WO-20261217-003',
    assetId: 'PL-MFG-2022-000002',
    assetName: 'SMT 贴片机 B',
    responseMin: 12,
    repairMin: 90,
    downtimeMin: 105,
    hangMin: 15,
    partsChanged: 1,
    startTime: '2026-12-17 14:20',
    finishTime: '2026-12-17 16:05'
  },
  {
    id: 'MT03',
    woId: 'WO-20261216-002',
    assetId: 'PL-MFG-2023-000003',
    assetName: '回流焊炉',
    responseMin: 5,
    repairMin: 30,
    downtimeMin: 35,
    hangMin: 5,
    partsChanged: 0,
    startTime: '2026-12-16 11:00',
    finishTime: '2026-12-16 11:35'
  },
  {
    id: 'MT04',
    woId: 'WO-20261215-005',
    assetId: 'PL-MFG-2023-000004',
    assetName: '波峰焊',
    responseMin: 15,
    repairMin: 120,
    downtimeMin: 140,
    hangMin: 20,
    partsChanged: 3,
    startTime: '2026-12-15 08:30',
    finishTime: '2026-12-15 10:50'
  }
];

export const pmPlans: PmPlan[] = [
  {
    id: 'PM01',
    planNo: 'PM-PLAN-001',
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    planName: '月度保养与精度校验',
    cycleDays: 30,
    nextDueDate: '2026-12-28',
    inspectItemIds: 'II01,II02',
    status: '启用'
  },
  {
    id: 'PM02',
    planNo: 'PM-PLAN-002',
    assetId: 'PL-MFG-2022-000002',
    assetName: 'SMT 贴片机 B',
    planName: '周点检与清洁',
    cycleDays: 7,
    nextDueDate: '2026-12-22',
    inspectItemIds: 'II01',
    status: '启用'
  },
  {
    id: 'PM03',
    planNo: 'PM-PLAN-003',
    assetId: 'PL-MFG-2023-000003',
    assetName: '回流焊炉',
    planName: '温度曲线校验',
    cycleDays: 90,
    nextDueDate: '2027-01-15',
    inspectItemIds: 'II05,II06',
    status: '启用'
  },
  {
    id: 'PM04',
    planNo: 'PM-PLAN-004',
    assetId: 'PL-MFG-2023-000004',
    assetName: '波峰焊',
    planName: '季度定修',
    cycleDays: 90,
    nextDueDate: '2026-12-24',
    inspectItemIds: 'II03',
    status: '停用'
  }
];

export const budgets: Budget[] = [
  {
    id: 'BG01',
    budgetCode: 'BUD-2026-001',
    budgetName: '2026 年度设备改造预算',
    fiscalYear: '2026',
    totalAmount: 800000,
    usedAmount: 525000,
    status: '执行中'
  },
  {
    id: 'BG02',
    budgetCode: 'BUD-2026-002',
    budgetName: '2026 备件采购预算',
    fiscalYear: '2026',
    totalAmount: 300000,
    usedAmount: 268000,
    status: '执行中'
  },
  {
    id: 'BG03',
    budgetCode: 'BUD-2025-003',
    budgetName: '2025 年度设备更新预算',
    fiscalYear: '2025',
    totalAmount: 1200000,
    usedAmount: 1200000,
    status: '已关闭'
  },
  {
    id: 'BG04',
    budgetCode: 'BUD-2026-004',
    budgetName: '2026 机房扩容预算',
    fiscalYear: '2026',
    totalAmount: 500000,
    usedAmount: 90000,
    status: '执行中'
  }
];

export const budgetItems: BudgetItem[] = [
  {
    id: 'BI01',
    budgetId: 'BG01',
    bizType: '项目',
    bizId: 'PRJ-2026-01',
    bizName: 'SMT 产线自动化改造',
    amount: 320000,
    remark: '一期改造'
  },
  {
    id: 'BI02',
    budgetId: 'BG01',
    bizType: '物料',
    bizId: 'MAT-2026-11',
    bizName: '贴片机供料器 8 台',
    amount: 120000,
    remark: '备件到货'
  },
  {
    id: 'BI03',
    budgetId: 'BG01',
    bizType: '合同',
    bizId: 'CT-2026-07',
    bizName: '设备维保服务合同',
    amount: 85000,
    remark: '年度维保'
  },
  {
    id: 'BI04',
    budgetId: 'BG02',
    bizType: '物料',
    bizId: 'MAT-2026-15',
    bizName: '回流焊备件批次',
    amount: 268000,
    remark: '集中采购'
  },
  {
    id: 'BI05',
    budgetId: 'BG04',
    bizType: '合同',
    bizId: 'CT-2026-12',
    bizName: '机柜扩容施工合同',
    amount: 90000,
    remark: 'B 区扩容'
  }
];

/* ------------------------------ ITSM 赛道 ------------------------------ */

export const slaPolicies: SlaPolicy[] = [
  {
    id: 'SP01',
    policyName: '核心系统故障响应策略',
    priority: 'P1',
    site: '总部',
    bizLine: '生产系统',
    responseMin: 15,
    resolveMin: 120,
    escalateMin: 10,
    escalateTo: '运维总监',
    status: '启用'
  },
  {
    id: 'SP02',
    policyName: '一般故障响应策略',
    priority: 'P2',
    site: '总部',
    bizLine: '办公系统',
    responseMin: 30,
    resolveMin: 240,
    escalateMin: 20,
    escalateTo: '运维经理',
    status: '启用'
  },
  {
    id: 'SP03',
    policyName: '机房环境告警策略',
    priority: 'P3',
    site: '核心机房',
    bizLine: '基础设施',
    responseMin: 60,
    resolveMin: 480,
    escalateMin: 30,
    escalateTo: '机房主管',
    status: '启用'
  },
  {
    id: 'SP04',
    policyName: '变更咨询响应策略',
    priority: 'P4',
    site: '全部',
    bizLine: '通用服务',
    responseMin: 120,
    resolveMin: 960,
    escalateMin: 60,
    escalateTo: '服务台',
    status: '停用'
  }
];

export const slaRecords: SlaRecord[] = [
  {
    id: 'SR01',
    bizType: '故障',
    bizId: 'WO-20261219-001',
    policyId: 'SP01',
    policyName: '核心系统故障响应策略',
    startTime: '2026-12-19 08:10',
    responseDue: '2026-12-19 08:25',
    resolveDue: '2026-12-19 10:10',
    respondedAt: '2026-12-19 08:18',
    resolvedAt: '',
    breachFlag: false,
    escalateLevel: 0,
    status: '已响应'
  },
  {
    id: 'SR02',
    bizType: '故障',
    bizId: 'WO-20261219-002',
    policyId: 'SP01',
    policyName: '核心系统故障响应策略',
    startTime: '2026-12-19 09:30',
    responseDue: '2026-12-19 09:45',
    resolveDue: '2026-12-19 11:30',
    respondedAt: '2026-12-19 09:52',
    resolvedAt: '',
    breachFlag: true,
    escalateLevel: 1,
    status: '已超时'
  },
  {
    id: 'SR03',
    bizType: '告警',
    bizId: 'AL-20261219-003',
    policyId: 'SP03',
    policyName: '机房环境告警策略',
    startTime: '2026-12-19 10:05',
    responseDue: '2026-12-19 11:05',
    resolveDue: '2026-12-19 18:05',
    respondedAt: '',
    resolvedAt: '',
    breachFlag: false,
    escalateLevel: 0,
    status: '计时中'
  },
  {
    id: 'SR04',
    bizType: '变更',
    bizId: 'CH-20261218-001',
    policyId: 'SP04',
    policyName: '变更咨询响应策略',
    startTime: '2026-12-18 14:00',
    responseDue: '2026-12-18 16:00',
    resolveDue: '2026-12-19 06:00',
    respondedAt: '2026-12-18 15:20',
    resolvedAt: '2026-12-18 20:00',
    breachFlag: false,
    escalateLevel: 0,
    status: '已解决'
  },
  {
    id: 'SR05',
    bizType: '故障',
    bizId: 'WO-20261217-004',
    policyId: 'SP02',
    policyName: '一般故障响应策略',
    startTime: '2026-12-17 11:00',
    responseDue: '2026-12-17 11:30',
    resolveDue: '2026-12-17 15:00',
    respondedAt: '2026-12-17 11:22',
    resolvedAt: '2026-12-17 14:40',
    breachFlag: false,
    escalateLevel: 0,
    status: '已解决'
  }
];

// 依赖边语义：从资产出发，「依赖」指向其上游资产，影响分析沿此方向逐层遍历。
export const ciRelations: CiRelation[] = [
  {
    id: 'CR01',
    fromAssetId: 'SV-IDC-0001',
    fromAssetName: '核心交换机 SW-CORE-01',
    toAssetId: 'SV-IDC-0004',
    toAssetName: '存储阵列 Storage-01',
    relationType: '依赖',
    status: '有效'
  },
  {
    id: 'CR02',
    fromAssetId: 'SV-IDC-0002',
    fromAssetName: '刀片服务器 Blade-01',
    toAssetId: 'SV-IDC-0001',
    toAssetName: '核心交换机 SW-CORE-01',
    relationType: '依赖',
    status: '有效'
  },
  {
    id: 'CR03',
    fromAssetId: 'SV-IDC-0003',
    fromAssetName: '边界防火墙 FW-01',
    toAssetId: 'SV-IDC-0001',
    toAssetName: '核心交换机 SW-CORE-01',
    relationType: '依赖',
    status: '有效'
  },
  {
    id: 'CR04',
    fromAssetId: 'SV-IDC-0004',
    fromAssetName: '存储阵列 Storage-01',
    toAssetId: 'SV-IDC-0006',
    toAssetName: '接入交换机 SW-ACC-01',
    relationType: '依赖',
    status: '有效'
  },
  {
    id: 'CR05',
    fromAssetId: 'SV-IDC-0005',
    fromAssetName: '备份服务器 Backup-01',
    toAssetId: 'SV-IDC-0004',
    toAssetName: '存储阵列 Storage-01',
    relationType: '依赖',
    status: '有效'
  },
  {
    id: 'CR06',
    fromAssetId: 'SV-IDC-0005',
    fromAssetName: '备份服务器 Backup-01',
    toAssetId: 'SV-IDC-0006',
    toAssetName: '接入交换机 SW-ACC-01',
    relationType: '承载于',
    status: '有效'
  }
];

export const changes: Change[] = [
  {
    id: 'CH01',
    assetId: 'SV-IDC-0001',
    assetName: '核心交换机 SW-CORE-01',
    changeDesc: '核心交换机固件升级',
    impactLevel: '高',
    affectedAssetIds: 'SV-IDC-0002,SV-IDC-0003,SV-IDC-0004',
    status: '已评估'
  },
  {
    id: 'CH02',
    assetId: 'SV-IDC-0004',
    assetName: '存储阵列 Storage-01',
    changeDesc: '存储阵列扩容与固件升级',
    impactLevel: '中',
    affectedAssetIds: 'SV-IDC-0001,SV-IDC-0005',
    status: '已登记'
  },
  {
    id: 'CH03',
    assetId: 'SV-IDC-0003',
    assetName: '边界防火墙 FW-01',
    changeDesc: '防火墙策略变更',
    impactLevel: '中',
    affectedAssetIds: 'SV-IDC-0001',
    status: '已评估'
  },
  {
    id: 'CH04',
    assetId: 'SV-IDC-0006',
    assetName: '接入交换机 SW-ACC-01',
    changeDesc: '接入交换机端口调整',
    impactLevel: '低',
    affectedAssetIds: 'SV-IDC-0002',
    status: '已登记'
  }
];
