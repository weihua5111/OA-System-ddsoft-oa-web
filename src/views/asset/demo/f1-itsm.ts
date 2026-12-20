// F1 三赛道演示种子出口：按赛道拆分子文件，调用方仍只从 ./f1 导入。
// 依赖：./f1-idc、./f1-mfg、./f1-itsm。被依赖：demo/index（并入 db）。
// 约束：导出名保持不变，主 agent 直接按这些名字挂载到 db。

import type { Change, CiRelation, SlaPolicy, SlaRecord } from './f1-types';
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
