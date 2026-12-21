// 制造效能演示域模型（20261220-chenweihua）：设备档案、OEE 对标目标、点检项标准、定修执行记录、预算责任元数据与派生告警。
// 依赖：vue、demo/f1-types。被依赖：mfg.vue、MfgEquipmentDrawer.vue。
// 约束：仅在演示态提供扩展档案 / 执行记录；后台态页面不读取本文件的演示种子，缺省字段展示「—」不编造。
import { reactive } from 'vue';
import type { OeeRecord, PmPlan } from './f1-types';

export type Criticality = '关键' | '重要' | '一般';

export interface MfgEquipment {
  assetId: string;
  assetName: string;
  workshop: string;
  line: string;
  process: string;
  model: string;
  vendor: string;
  criticality: Criticality;
  owner: string;
  team: string;
  commissionDate: string;
  ratedCph: number;
  status: '运行' | '待机' | '维修' | '停用';
}

export interface InspectItem {
  id: string;
  name: string;
  method: string;
  standard: string;
  tool: string;
  cycle: string;
  assetScope: string;
}

export interface PmExecution {
  id: string;
  planId: string;
  planNo: string;
  planName: string;
  assetId: string;
  assetName: string;
  plannedDate: string;
  executedAt: string;
  executor: string;
  result: '正常' | '发现异常' | '待复检';
  durationMin: number;
  woNo: string;
  remark: string;
}

export interface BudgetMeta {
  budgetId: string;
  owner: string;
  dept: string;
  category: string;
  period: string;
}

/** 效能目标（TPM / 维保 KPI 基线），页面对标线、告警阈值统一引用此口径 */
export const MFG_TARGETS = {
  oee: 0.85,
  availability: 0.95,
  performance: 0.95,
  quality: 0.99,
  mtbfH: 12,
  mttrH: 1.5,
  responseMin: 15,
  repairMin: 120,
  pmCompliance: 0.95,
  budgetWarn: 0.85
} as const;

export const mfgEquipment: Record<string, MfgEquipment> = {
  'PL-MFG-2022-000001': {
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    workshop: '电子装配车间',
    line: 'SMT-01 一线',
    process: '高速贴片',
    model: 'ASM SIPLACE SX4',
    vendor: 'ASM Assembly Systems',
    criticality: '关键',
    owner: '李强',
    team: '设备动力组',
    commissionDate: '2022-03-18',
    ratedCph: 90,
    status: '运行'
  },
  'PL-MFG-2022-000002': {
    assetId: 'PL-MFG-2022-000002',
    assetName: 'SMT 贴片机 B',
    workshop: '电子装配车间',
    line: 'SMT-01 一线',
    process: '高速贴片',
    model: 'ASM SIPLACE TX2',
    vendor: 'ASM Assembly Systems',
    criticality: '关键',
    owner: '赵磊',
    team: '设备动力组',
    commissionDate: '2022-06-09',
    ratedCph: 80,
    status: '运行'
  },
  'PL-MFG-2023-000003': {
    assetId: 'PL-MFG-2023-000003',
    assetName: '回流焊炉',
    workshop: '电子装配车间',
    line: 'SMT-01 一线',
    process: '回流焊接',
    model: 'Heller 1913 MK5',
    vendor: 'Heller Industries',
    criticality: '关键',
    owner: '王敏',
    team: '设备动力组',
    commissionDate: '2023-01-12',
    ratedCph: 60,
    status: '运行'
  },
  'PL-MFG-2023-000004': {
    assetId: 'PL-MFG-2023-000004',
    assetName: '波峰焊',
    workshop: '电子装配车间',
    line: 'DIP-02 二线',
    process: '波峰焊接',
    model: 'ERSA Powerflow 3020',
    vendor: 'ERSA GmbH',
    criticality: '重要',
    owner: '周鹏',
    team: '设备动力组',
    commissionDate: '2023-04-26',
    ratedCph: 72,
    status: '运行'
  }
};

export const inspectCatalog: InspectItem[] = [
  {
    id: 'II01',
    name: '吸嘴与贴装头检查',
    method: '目视 + 真空压力检测',
    standard: '吸嘴无磨损堵塞，真空压力 ≤ -80 kPa',
    tool: '放大镜 / 真空表',
    cycle: '日 / 周',
    assetScope: 'SMT 贴片机'
  },
  {
    id: 'II02',
    name: '供料器与飞达检查',
    method: '手动送料 / 步距验证',
    standard: '送料步距准确，无卡料与异响',
    tool: '游标卡尺',
    cycle: '周',
    assetScope: 'SMT 贴片机'
  },
  {
    id: 'II03',
    name: '导轨与丝杠润滑',
    method: '目视 + 油枪加注',
    standard: '导轨无干摩擦，油位位于刻度区间',
    tool: '锂基润滑脂',
    cycle: '周 / 月',
    assetScope: '贴片机 / 焊接设备'
  },
  {
    id: 'II04',
    name: '锡炉与加热管检测',
    method: '测温 + 绝缘电阻测试',
    standard: '炉温偏差 ≤ ±3℃，绝缘电阻 ≥ 5 MΩ',
    tool: '测温仪 / 兆欧表',
    cycle: '双周',
    assetScope: '波峰焊'
  },
  {
    id: 'II05',
    name: '温区与热电偶校验',
    method: '多点炉温曲线测试',
    standard: '各温区偏差 ≤ ±2℃，曲线符合工艺窗口',
    tool: '炉温测试仪',
    cycle: '季',
    assetScope: '回流焊炉'
  },
  {
    id: 'II06',
    name: '炉膛与排风清洁',
    method: '目视 + 吸尘清理',
    standard: '无积碳，助焊剂残留厚度 < 0.2 mm',
    tool: '吸尘器 / 内窥镜',
    cycle: '季',
    assetScope: '回流焊炉 / 波峰焊'
  },
  {
    id: 'II07',
    name: '电气与控制柜检查',
    method: '紧固检查 + 红外测温',
    standard: '端子无松动，关键点温升 ≤ 15 K',
    tool: '扭矩扳手 / 热像仪',
    cycle: '月',
    assetScope: '全部设备'
  },
  {
    id: 'II08',
    name: '安全联锁与急停测试',
    method: '功能测试',
    standard: '急停、光栅、门锁联锁响应正常',
    tool: '测试工装',
    cycle: '月',
    assetScope: '全部设备'
  }
];

export const budgetMeta: Record<string, BudgetMeta> = {
  BG01: { budgetId: 'BG01', owner: '李强', dept: '设备动力部', category: '技术改造', period: '2026-01 ~ 2026-12' },
  BG02: { budgetId: 'BG02', owner: '赵敏', dept: '采购部', category: '备件采购', period: '2026-01 ~ 2026-12' },
  BG03: { budgetId: 'BG03', owner: '陈伟华', dept: '设备动力部', category: '设备更新', period: '2025-01 ~ 2025-12' },
  BG04: { budgetId: 'BG04', owner: '王敏', dept: '信息中心', category: '基础设施', period: '2026-03 ~ 2026-12' }
};

const seedExecutions: PmExecution[] = [
  {
    id: 'PE01',
    planId: 'PM01',
    planNo: 'PM-PLAN-001',
    planName: '月度保养与精度校验',
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    plannedDate: '2026-11-28',
    executedAt: '2026-11-27 14:20',
    executor: '李强',
    result: '正常',
    durationMin: 95,
    woNo: 'WO-20261127-001',
    remark: '精度校验合格，贴装偏移 ≤ 0.03 mm'
  },
  {
    id: 'PE02',
    planId: 'PM02',
    planNo: 'PM-PLAN-002',
    planName: '周点检与清洁',
    assetId: 'PL-MFG-2022-000002',
    assetName: 'SMT 贴片机 B',
    plannedDate: '2026-12-08',
    executedAt: '2026-12-08 09:05',
    executor: '赵磊',
    result: '正常',
    durationMin: 35,
    woNo: 'WO-20261208-002',
    remark: '清洁吸嘴与供料器'
  },
  {
    id: 'PE03',
    planId: 'PM05',
    planNo: 'PM-PLAN-005',
    planName: '周点检与导轨润滑',
    assetId: 'PL-MFG-2022-000001',
    assetName: 'SMT 贴片机 A',
    plannedDate: '2026-12-16',
    executedAt: '2026-12-16 16:10',
    executor: '李强',
    result: '正常',
    durationMin: 45,
    woNo: 'WO-20261216-004',
    remark: '润滑导轨并更换 2 个吸嘴'
  },
  {
    id: 'PE04',
    planId: 'PM02',
    planNo: 'PM-PLAN-002',
    planName: '周点检与清洁',
    assetId: 'PL-MFG-2022-000002',
    assetName: 'SMT 贴片机 B',
    plannedDate: '2026-12-15',
    executedAt: '2026-12-15 08:30',
    executor: '赵磊',
    result: '正常',
    durationMin: 40,
    woNo: 'WO-20261215-001',
    remark: '供料器清洁完成'
  },
  {
    id: 'PE05',
    planId: 'PM06',
    planNo: 'PM-PLAN-006',
    planName: '锡炉与加热管检测',
    assetId: 'PL-MFG-2023-000004',
    assetName: '波峰焊',
    plannedDate: '2026-12-04',
    executedAt: '2026-12-04 10:15',
    executor: '周鹏',
    result: '正常',
    durationMin: 60,
    woNo: 'WO-20261204-002',
    remark: '加热管绝缘电阻 12 MΩ'
  },
  {
    id: 'PE06',
    planId: 'PM07',
    planNo: 'PM-PLAN-007',
    planName: '炉膛与排风月度清洁',
    assetId: 'PL-MFG-2023-000003',
    assetName: '回流焊炉',
    plannedDate: '2026-11-30',
    executedAt: '2026-11-29 15:00',
    executor: '王敏',
    result: '正常',
    durationMin: 80,
    woNo: 'WO-20261129-002',
    remark: '炉膛积碳清理，排风顺畅'
  },
  {
    id: 'PE07',
    planId: 'PM03',
    planNo: 'PM-PLAN-003',
    planName: '温度曲线校验',
    assetId: 'PL-MFG-2023-000003',
    assetName: '回流焊炉',
    plannedDate: '2026-10-17',
    executedAt: '2026-10-19 09:40',
    executor: '王敏',
    result: '发现异常',
    durationMin: 120,
    woNo: 'WO-20261019-003',
    remark: '2 号温区热电偶偏差 3.5℃，已更换并复测合格（逾期 2 天）'
  },
  {
    id: 'PE08',
    planId: 'PM04',
    planNo: 'PM-PLAN-004',
    planName: '季度定修',
    assetId: 'PL-MFG-2023-000004',
    assetName: '波峰焊',
    plannedDate: '2026-09-25',
    executedAt: '2026-09-24 13:00',
    executor: '周鹏',
    result: '正常',
    durationMin: 150,
    woNo: 'WO-20260924-001',
    remark: '季度定修完成，锡炉除渣'
  }
];

/** 定修执行记录为演示态能力；后台接口未提供执行历史，页面在后台态置空 */
export const mfgDemo = reactive({ pmExecutions: [...seedExecutions] });

export interface EquipmentReliability {
  mtbf: number;
  mttr: number;
  availability: number;
  count: number;
  downtime: number;
  parts: number;
}

export interface EquipmentAlert {
  level: 'error' | 'warning' | 'info';
  text: string;
}

export type OeeGrade = 'A' | 'B' | 'C' | 'D';
export function oeeGrade(rate: number): OeeGrade {
  if (rate >= MFG_TARGETS.oee) return 'A';
  if (rate >= 0.75) return 'B';
  if (rate >= 0.65) return 'C';
  return 'D';
}

export const GRADE_TONE: Record<OeeGrade, 'success' | 'info' | 'warning' | 'error'> = {
  A: 'success',
  B: 'info',
  C: 'warning',
  D: 'error'
};

export function inspectNames(ids: string): string {
  return ids
    .split(',')
    .map(v => v.trim())
    .filter(Boolean)
    .map(id => inspectCatalog.find(i => i.id === id)?.name ?? id)
    .join('、');
}

/** 依据当前点检到期日计算状态（配合真实日期） */
export function pmDueState(plan: PmPlan, today: string): '逾期' | '临期' | '正常' | '停用' {
  if (plan.status === '停用') return '停用';
  if (!plan.nextDueDate) return '正常';
  if (plan.nextDueDate < today) return '逾期';
  const diff = (Date.parse(plan.nextDueDate) - Date.parse(today)) / 86400000;
  return diff <= 7 ? '临期' : '正常';
}

export interface OeeLossSummary {
  plan: number;
  run: number;
  downtime: number;
  speed: number;
  quality: number;
  good: number;
  oee: number;
}

/** 按记录汇总 OEE 损失结构（分钟）：计划工时 = 停机损失 + 速度损失 + 质量损失 + 有效产出工时 */
export function summarizeLoss(rows: OeeRecord[]): OeeLossSummary {
  let plan = 0;
  let run = 0;
  let speed = 0;
  let quality = 0;
  let good = 0;
  rows.forEach(r => {
    plan += r.planMinutes;
    run += r.runMinutes;
    const idealMin = (r.idealCycleSec * r.outputQty) / 60;
    speed += Math.max(0, r.runMinutes - idealMin);
    quality += (r.defectQty * r.idealCycleSec) / 60;
    good += ((r.outputQty - r.defectQty) * r.idealCycleSec) / 60;
  });
  const downtime = Math.max(0, plan - run);
  return {
    plan,
    run,
    downtime: Number(downtime.toFixed(1)),
    speed: Number(speed.toFixed(1)),
    quality: Number(quality.toFixed(1)),
    good: Number(good.toFixed(1)),
    oee: plan ? Number((good / plan).toFixed(4)) : 0
  };
}
