// F1 三赛道演示种子出口：按赛道拆分子文件，调用方仍只从 ./f1 导入。
// 依赖：./f1-idc、./f1-mfg、./f1-itsm。被依赖：demo/index（并入 db）。
// 约束：导出名保持不变，主 agent 直接按这些名字挂载到 db。

import type { Budget, BudgetItem, Metric, OeeRecord, PmPlan } from './f1-types';
/* ------------------------------ MFG 赛道 ------------------------------ */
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
