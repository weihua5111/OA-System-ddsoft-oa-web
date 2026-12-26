// 20261219-chenweihua：财务期间、折旧明细与价值变动演示数据。
// 依赖：./types。被依赖：demo/index、finance/dashboard/ledger 页。
// 约束：折旧口径遵循 03 册（当月增加次月起提、当月减少当月仍提、尾差调整、提足即停）。

import type { Depreciation, Period, ValueChange } from './types';

// 20261225-workbuddy：补齐 202601~202606 并校准计提资产数，使工作台折旧趋势覆盖近 12 期且与扩充后的资产规模匹配
export const periods: Period[] = [
  {
    period: '202601',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-02-03 10:05',
    depAmount: 84200,
    assetCount: 46
  },
  {
    period: '202602',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-03-02 09:30',
    depAmount: 84650,
    assetCount: 46
  },
  {
    period: '202603',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-04-03 11:15',
    depAmount: 85120,
    assetCount: 47
  },
  {
    period: '202604',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-05-06 10:40',
    depAmount: 86740,
    assetCount: 48
  },
  {
    period: '202605',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-06-03 09:55',
    depAmount: 87480,
    assetCount: 49
  },
  {
    period: '202606',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-07-03 14:20',
    depAmount: 88960,
    assetCount: 50
  },
  {
    period: '202607',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-08-03 10:12',
    depAmount: 90120,
    assetCount: 51
  },
  {
    period: '202608',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-09-02 09:40',
    depAmount: 91380,
    assetCount: 52
  },
  {
    period: '202609',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-10-08 14:25',
    depAmount: 92250,
    assetCount: 53
  },
  {
    period: '202610',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-11-03 11:02',
    depAmount: 93180,
    assetCount: 54
  },
  {
    period: '202611',
    status: '已结账',
    closedBy: '孙丽',
    closedTime: '2026-12-02 16:30',
    depAmount: 92640,
    assetCount: 55
  },
  { period: '202612', status: '进行中', depAmount: 93860, assetCount: 56 },
  { period: '202701', status: '未开始' }
];

export const depreciations: Depreciation[] = [
  {
    id: 'D001',
    assetNo: 'SV-HQ-2024-000018',
    assetName: '应用服务器 R750',
    period: '202612',
    method: 'DOUBLE_DECLINING',
    openingNet: 77500,
    amount: 3100,
    accumulatedAfter: 111600,
    closingNet: 74400,
    remainingMonths: 13,
    status: '正常'
  },
  {
    id: 'D002',
    assetNo: 'SV-HQ-2023-000007',
    assetName: '存储阵列 ME5024',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 14800,
    amount: 5200,
    accumulatedAfter: 310400,
    closingNet: 9600,
    remainingMonths: 6,
    status: '正常'
  },
  {
    id: 'D003',
    assetNo: 'NW-HQ-2024-000003',
    assetName: '核心交换机 S6730',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 52586,
    amount: 1626,
    accumulatedAfter: 47040,
    closingNet: 50960,
    remainingMonths: 26,
    status: '正常'
  },
  {
    id: 'D004',
    assetNo: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片生产线 A 线',
    period: '202612',
    method: 'DOUBLE_DECLINING',
    openingNet: 2025000,
    amount: 81000,
    accumulatedAfter: 2916000,
    closingNet: 1944000,
    remainingMonths: 39,
    status: '正常'
  },
  {
    id: 'D005',
    assetNo: 'PL-MFG-2023-000002',
    assetName: 'SMT 贴片生产线 B 线',
    period: '202612',
    method: 'DOUBLE_DECLINING',
    openingNet: 2997000,
    amount: 81000,
    accumulatedAfter: 1944000,
    closingNet: 2916000,
    remainingMonths: 55,
    status: '正常'
  },
  {
    id: 'D006',
    assetNo: 'QC-QC-2024-000011',
    assetName: '三坐标测量机',
    period: '202612',
    method: 'SUM_OF_YEARS',
    openingNet: 554667,
    amount: 42667,
    accumulatedAfter: 768000,
    closingNet: 512000,
    remainingMonths: 14,
    status: '正常'
  },
  {
    id: 'D007',
    assetNo: 'QC-QC-2021-000004',
    assetName: '恒温恒湿试验箱',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 7800,
    amount: 0,
    accumulatedAfter: 252200,
    closingNet: 7800,
    remainingMonths: 0,
    status: '尾差调整'
  },
  {
    id: 'D008',
    assetNo: 'VH-ADM-2023-000002',
    assetName: '商务车 GL8',
    period: '202612',
    method: 'UNITS',
    openingNet: 218000,
    amount: 4400,
    accumulatedAfter: 142400,
    closingNet: 213600,
    remainingMonths: 41,
    status: '正常'
  },
  {
    id: 'D009',
    assetNo: 'FK-MFG-2022-000005',
    assetName: '电动叉车 3T',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 85750,
    amount: 1750,
    accumulatedAfter: 84000,
    closingNet: 84000,
    remainingMonths: 45,
    status: '正常'
  },
  {
    id: 'D010',
    assetNo: 'AC-FAC-2021-000009',
    assetName: '中央空调主机 1#',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 389433,
    amount: 6733,
    accumulatedAfter: 507300,
    closingNet: 382700,
    remainingMonths: 54,
    status: '正常'
  },
  {
    id: 'D011',
    assetNo: 'EL-FAC-2020-000002',
    assetName: '客梯 2#',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 390764,
    amount: 3264,
    accumulatedAfter: 232500,
    closingNet: 387500,
    remainingMonths: 99,
    status: '正常'
  },
  {
    id: 'D012',
    assetNo: 'PC-HQ-2025-000103',
    assetName: '台式机 OptiPlex 7010',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 3714,
    amount: 178,
    accumulatedAfter: 3264,
    closingNet: 3536,
    remainingMonths: 26,
    status: '正常'
  },
  {
    id: 'D013',
    assetNo: 'PC-HQ-2022-000041',
    assetName: '笔记本电脑 Latitude 5420',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 0,
    amount: 0,
    accumulatedAfter: 7200,
    closingNet: 0,
    remainingMonths: 0,
    status: '尾差调整'
  },
  {
    id: 'D014',
    assetNo: 'FN-ADM-2023-000021',
    assetName: '办公桌 1.4m',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 19960,
    amount: 760,
    accumulatedAfter: 28800,
    closingNet: 19200,
    remainingMonths: 33,
    status: '正常'
  },
  {
    id: 'D015',
    assetNo: 'FN-ADM-2024-000008',
    assetName: '人体工学椅',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 24018,
    amount: 618,
    accumulatedAfter: 15600,
    closingNet: 23400,
    remainingMonths: 40,
    status: '正常'
  },
  {
    id: 'D016',
    assetNo: 'CR-MFG-2023-000003',
    assetName: '行车起重机 5T',
    period: '202612',
    method: 'STRAIGHT',
    openingNet: 276333,
    amount: 3333,
    accumulatedAfter: 147000,
    closingNet: 273000,
    remainingMonths: 76,
    status: '正常'
  },
  {
    id: 'D017',
    assetNo: 'PC-HQ-2021-000012',
    assetName: '笔记本电脑 Latitude 5410',
    period: '202609',
    method: 'STRAIGHT',
    openingNet: 0,
    amount: 0,
    accumulatedAfter: 6500,
    closingNet: 0,
    remainingMonths: 0,
    status: '正常'
  },
  {
    id: 'D018',
    assetNo: 'SV-HQ-2024-000018',
    assetName: '应用服务器 R750',
    period: '202611',
    method: 'DOUBLE_DECLINING',
    openingNet: 80600,
    amount: 3100,
    accumulatedAfter: 108500,
    closingNet: 77500,
    remainingMonths: 14,
    status: '已冲回'
  }
];

export const valueChanges: ValueChange[] = [
  {
    id: 'V001',
    assetNo: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片生产线 A 线',
    type: '改良增值',
    amount: 180000,
    before: 4860000,
    after: 5040000,
    period: '202606',
    approver: '孙丽',
    reason: '贴片头升级改造，延长使用寿命',
    time: '2026-06-25 10:20'
  },
  {
    id: 'V002',
    assetNo: 'QC-QC-2021-000004',
    assetName: '恒温恒湿试验箱',
    type: '减值',
    amount: 36000,
    before: 0,
    after: 36000,
    period: '202608',
    approver: '孙丽',
    reason: '压缩机损坏，可收回金额低于账面价值',
    time: '2026-08-18 15:05'
  },
  {
    id: 'V003',
    assetNo: 'PC-HQ-2020-000003',
    assetName: '一体机 OptiPlex 7070',
    type: '处置',
    amount: 320,
    before: 0,
    after: 0,
    period: '202610',
    approver: '孙丽',
    reason: '报废回收，处置收入 320 元，费用 0 元',
    time: '2026-10-22 15:48'
  },
  {
    id: 'V004',
    assetNo: 'FN-ADM-2022-000030',
    assetName: '文件柜 4 抽',
    type: '盘亏',
    amount: 4128,
    before: 4128,
    after: 0,
    period: '202611',
    approver: '待审批',
    reason: '滚动盘点盘亏 8 组，净值转入待处理财产损溢',
    time: '2026-11-30 17:05'
  },
  {
    id: 'V005',
    assetNo: 'QC-QC-2026-000019',
    assetName: '光学影像测量仪',
    type: '调整',
    amount: 268000,
    before: 0,
    after: 268000,
    period: '202612',
    approver: '待审批',
    reason: '暂估入账转正式入账（发票到齐）',
    time: '2026-12-10 10:12'
  },
  {
    id: 'V006',
    assetNo: 'SV-HQ-2023-000007',
    assetName: '存储阵列 ME5024',
    type: '重估',
    amount: 0,
    before: 320000,
    after: 320000,
    period: '202605',
    approver: '孙丽',
    reason: '年度评估，评估值与账面一致，不调整折旧基数',
    time: '2026-05-20 10:35'
  }
];
