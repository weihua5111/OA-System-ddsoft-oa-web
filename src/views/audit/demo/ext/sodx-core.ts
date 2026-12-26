/**
 * 20261225-chenweihua：W38 SoD 补充演示内存库（不相容岗位清单库 + 年度自评 / 抽查 / HR 抄送台账）。
 * 既有 sod/conflict、sod/rule、sod/authority 页面与 process-sod 数据不在本文件范围内。
 * 演示态编辑、变更申请、自评提交、报告出具实时改写本内存库，resetSodxDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

/** 演示态写操作时间戳统一取真实当前时间（种子数据保持不变） */
function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export type CatalogStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type SelfEvalStatus = 'DRAFT' | 'SUBMITTED' | 'REPORTED';
export type SampleStatus = 'DONE' | 'RUNNING';

export interface SodGroup {
  id: string;
  name: string;
  code: string;
}

export interface CatalogEntry {
  id: string;
  serial: string;
  groupId: string;
  bizItem: string;
  requirement: string;
  duties: string[];
  clauseRef: string;
  riskLevel: RiskLevel;
  status: CatalogStatus;
  updatedAt: string;
  owner: string;
  remark: string;
}

export interface SelfEval {
  id: string;
  unit: string;
  coverage: number;
  designValid: number;
  conflictCount: number;
  closedCount: number;
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  status: SelfEvalStatus;
  owner: string;
  updatedAt: string;
  note: string;
}

export interface SampleTask {
  id: string;
  name: string;
  rule: string;
  units: string;
  issues: number;
  score: number;
  owner: string;
  status: SampleStatus;
  updatedAt: string;
}

export interface HrCopy {
  id: string;
  unit: string;
  score: number;
  grade: string;
  copiedAt: string;
  receiver: string;
  channel: string;
}

export const sodxState = reactive({
  version: { year: 2026, versionNo: 'V3.1', status: 'PUBLISHED' as CatalogStatus, updatedAt: '2026-11-30' },
  groups: [] as SodGroup[],
  entries: [] as CatalogEntry[],
  selfEvals: [] as SelfEval[],
  samples: [] as SampleTask[],
  hrCopies: [] as HrCopy[]
});

function seedGroups(): SodGroup[] {
  return [
    { id: 'g1', name: '资金管理', code: 'FUND' },
    { id: 'g2', name: '采购与付款', code: 'PROC' },
    { id: 'g3', name: '销售与收款', code: 'SALE' },
    { id: 'g4', name: '存货与仓储', code: 'STOCK' },
    { id: 'g5', name: '工程项目', code: 'PROJ' },
    { id: 'g6', name: '固定资产', code: 'ASSET' },
    { id: 'g7', name: '人力资源', code: 'HR' },
    { id: 'g8', name: '薪酬与考核', code: 'PAY' },
    { id: 'g9', name: '合同与法务', code: 'LAW' },
    { id: 'g10', name: '信息系统', code: 'IT' },
    { id: 'g11', name: '筹资与投资', code: 'FIN' },
    { id: 'g12', name: '担保与授权', code: 'GUAR' },
    { id: 'g13', name: '综合行政', code: 'ADMIN' }
  ];
}

function seedEntries(): CatalogEntry[] {
  return [
    {
      id: 'e01',
      serial: 'SOD-2026-01',
      groupId: 'g1',
      bizItem: '货币资金收付',
      requirement: '出纳不得兼任稽核、会计档案保管与收入费用债权债务账目登记工作',
      duties: ['出纳', '会计核算', '稽核'],
      clauseRef: '《企业内部控制基本规范》第 31 条；资金管理办法 §4.2',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-18',
      owner: '陈志远',
      remark: '银企对账由非出纳岗位完成'
    },
    {
      id: 'e02',
      serial: 'SOD-2026-02',
      groupId: 'g1',
      bizItem: '银行票据与印章管理',
      requirement: '票据保管、印章保管与银行预留印鉴使用不得由同一人承担',
      duties: ['票据保管', '印章保管', '印鉴使用审批'],
      clauseRef: '资金管理办法 §5.1；票据管理细则 §3',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-15',
      owner: '林晓梅',
      remark: '网银 U 盾分人保管'
    },
    {
      id: 'e03',
      serial: 'SOD-2026-03',
      groupId: 'g1',
      bizItem: '费用报销审核',
      requirement: '报销单据填制、审核与付款执行应由不同岗位完成',
      duties: ['报销经办人', '财务审核', '付款执行'],
      clauseRef: '费用报销管理办法 §3.4',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-10',
      owner: '王建国',
      remark: '大额报销附部门负责人审批'
    },
    {
      id: 'e04',
      serial: 'SOD-2026-04',
      groupId: 'g2',
      bizItem: '采购申请与审批',
      requirement: '采购需求提出、采购方式确定与合同审批不得由同一部门或岗位独立完成',
      duties: ['需求部门', '采购供应部', '法务合规部'],
      clauseRef: '采购管理办法 §3.2；授权审批手册 §6',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-20',
      owner: '黄慧',
      remark: '集采目录内事项走集中采购流程'
    },
    {
      id: 'e05',
      serial: 'SOD-2026-05',
      groupId: 'g2',
      bizItem: '供应商准入与评价',
      requirement: '供应商寻源、资质审核与年度评价应由不同岗位参与，不得单人决定准入',
      duties: ['寻源岗位', '资质审核', '绩效评价'],
      clauseRef: '供应商管理细则 §4.1、§6.2',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-12',
      owner: '周明',
      remark: '准入评审留痕归档'
    },
    {
      id: 'e06',
      serial: 'SOD-2026-06',
      groupId: 'g2',
      bizItem: '采购验收与付款',
      requirement: '货物验收、入库登记与应付账款核对不得由同一人承担',
      duties: ['验收岗位', '仓储登记', '应付会计'],
      clauseRef: '采购付款控制流程 §5；仓储管理办法 §4',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-08',
      owner: '刘一帆',
      remark: '验收单与入库单分离签字'
    },
    {
      id: 'e07',
      serial: 'SOD-2026-07',
      groupId: 'g3',
      bizItem: '销售定价与信用审批',
      requirement: '销售报价、客户信用额度审批与合同签订应由不同岗位完成',
      duties: ['销售岗位', '信用审批', '合同签订'],
      clauseRef: '销售管理办法 §4.3；信用管理细则 §2',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-16',
      owner: '吴倩',
      remark: '超信用额度需财务复核'
    },
    {
      id: 'e08',
      serial: 'SOD-2026-08',
      groupId: 'g3',
      bizItem: '收款与账务核销',
      requirement: '款项催收、到账确认与应收账款核销不得由同一人承担',
      duties: ['催收岗位', '出纳确认', '应收会计'],
      clauseRef: '销售收款控制流程 §6',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-05',
      owner: '赵雪',
      remark: '坏账核销走专项审批'
    },
    {
      id: 'e09',
      serial: 'SOD-2026-09',
      groupId: 'g3',
      bizItem: '退换货审批',
      requirement: '退换货申请、原因核实与退款审批应由不同岗位完成',
      duties: ['售后受理', '仓库核实', '退款审批'],
      clauseRef: '售后服务细则 §5',
      riskLevel: 'LOW',
      status: 'DRAFT',
      updatedAt: '2026-11-22',
      owner: '林晓梅',
      remark: '草稿待法务复核'
    },
    {
      id: 'e10',
      serial: 'SOD-2026-10',
      groupId: 'g4',
      bizItem: '出入库登记',
      requirement: '存货入库验收、出库审批与台账登记不得由同一人独立承担',
      duties: ['验收岗位', '出库审批', '台账登记'],
      clauseRef: '仓储管理办法 §3、§5',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-14',
      owner: '王建国',
      remark: '定期盘点由财务抽盘'
    },
    {
      id: 'e11',
      serial: 'SOD-2026-11',
      groupId: 'g4',
      bizItem: '存货盘点与差异处理',
      requirement: '盘点组织、账实差异认定与账务调整应由不同岗位完成',
      duties: ['盘点执行', '差异认定', '账务调整'],
      clauseRef: '存货盘点制度 §4、§6',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-09',
      owner: '陈志远',
      remark: '盘盈盘亏按金额分级审批'
    },
    {
      id: 'e12',
      serial: 'SOD-2026-12',
      groupId: 'g5',
      bizItem: '工程立项与招标',
      requirement: '项目立项、招标文件编制与评标定标不得由同一部门独立完成',
      duties: ['项目发起', '招标编制', '评标定标'],
      clauseRef: '工程建设管理办法 §3.1；招标细则 §4',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-19',
      owner: '黄慧',
      remark: '评标委员会组成留痕'
    },
    {
      id: 'e13',
      serial: 'SOD-2026-13',
      groupId: 'g5',
      bizItem: '工程变更与结算',
      requirement: '现场签证、变更审核与竣工结算审核应由不同岗位完成',
      duties: ['现场管理', '变更审核', '结算审核'],
      clauseRef: '工程项目控制流程 §6；造价管理细则 §3',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-11',
      owner: '刘一帆',
      remark: '重大变更上总经理办公会'
    },
    {
      id: 'e14',
      serial: 'SOD-2026-14',
      groupId: 'g6',
      bizItem: '固定资产处置',
      requirement: '资产使用、处置申请与处置审批、账务核销不得由同一人承担',
      duties: ['使用保管', '处置申请', '处置审批'],
      clauseRef: '固定资产管理办法 §6.2、§7',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-07',
      owner: '周明',
      remark: '处置收入全额入账'
    },
    {
      id: 'e15',
      serial: 'SOD-2026-15',
      groupId: 'g6',
      bizItem: '资产调拨登记',
      requirement: '调拨审批、实物交接与台账更新应由不同岗位完成',
      duties: ['调出部门', '资产管理员', '台账登记'],
      clauseRef: '固定资产管理办法 §5.4',
      riskLevel: 'LOW',
      status: 'PUBLISHED',
      updatedAt: '2026-10-30',
      owner: '吴倩',
      remark: '跨公司调拨附审批单'
    },
    {
      id: 'e16',
      serial: 'SOD-2026-16',
      groupId: 'g7',
      bizItem: '人员录用与试用考核',
      requirement: '招聘需求提出、录用审批与试用考核不得由同一人独立完成',
      duties: ['用人部门', '人力资源部', '考核评议'],
      clauseRef: '招聘录用管理办法 §4.2；试用期考核细则 §2',
      riskLevel: 'LOW',
      status: 'PUBLISHED',
      updatedAt: '2026-11-13',
      owner: '赵雪',
      remark: '关键岗位背景调查留痕'
    },
    {
      id: 'e17',
      serial: 'SOD-2026-17',
      groupId: 'g8',
      bizItem: '考勤与薪酬核算',
      requirement: '考勤统计、薪酬核算与薪酬发放审批应由不同岗位完成',
      duties: ['考勤统计', '薪酬核算', '发放审批'],
      clauseRef: '薪酬管理办法 §3.3；考勤管理制度 §4',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-17',
      owner: '林晓梅',
      remark: '考勤异常由部门负责人确认'
    },
    {
      id: 'e18',
      serial: 'SOD-2026-18',
      groupId: 'g8',
      bizItem: '绩效考核与结果应用',
      requirement: '考核指标制定、评分评议与绩效结果执行不得由同一人承担',
      duties: ['指标制定', '评分评议', '结果执行'],
      clauseRef: '绩效考核管理办法 §5、§7',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-04',
      owner: '王建国',
      remark: '申诉渠道独立于考核部门'
    },
    {
      id: 'e19',
      serial: 'SOD-2026-19',
      groupId: 'g9',
      bizItem: '合同拟定与审核',
      requirement: '业务合同起草、法务审核与用印审批不得由同一人独立完成',
      duties: ['业务经办', '法务审核', '用印审批'],
      clauseRef: '合同管理办法 §4.2；印章管理细则 §3',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-21',
      owner: '陈志远',
      remark: '标准合同范本内事项可简化流程'
    },
    {
      id: 'e20',
      serial: 'SOD-2026-20',
      groupId: 'g9',
      bizItem: '纠纷案件处理',
      requirement: '案件材料归集、诉讼策略确定与外部律师选聘应由不同岗位参与',
      duties: ['业务配合', '法务决策', '律师选聘'],
      clauseRef: '法律纠纷处理细则 §3',
      riskLevel: 'LOW',
      status: 'ARCHIVED',
      updatedAt: '2026-09-26',
      owner: '周明',
      remark: '旧版本条目，随制度修订归档'
    },
    {
      id: 'e21',
      serial: 'SOD-2026-21',
      groupId: 'g10',
      bizItem: '系统权限分配',
      requirement: '权限申请、权限审批与账号开通不得由同一人承担，关键权限双人复核',
      duties: ['业务申请', '权限审批', '账号开通'],
      clauseRef: '信息系统权限管理办法 §3.2；网络安全细则 §4',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-15',
      owner: '黄慧',
      remark: '离职账号当日停用'
    },
    {
      id: 'e22',
      serial: 'SOD-2026-22',
      groupId: 'g10',
      bizItem: '数据导出与变更',
      requirement: '敏感数据导出、数据变更申请与变更发布应由不同岗位完成',
      duties: ['数据使用', '变更申请', '发布执行'],
      clauseRef: '数据安全管理办法 §5.1；变更管理细则 §2',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-06',
      owner: '刘一帆',
      remark: '导出日志定期审计'
    },
    {
      id: 'e23',
      serial: 'SOD-2026-23',
      groupId: 'g11',
      bizItem: '融资方案与决策',
      requirement: '融资方案拟定、风险评估与决策审批不得由同一部门独立完成',
      duties: ['方案拟定', '风险评估', '决策审批'],
      clauseRef: '投融资管理办法 §4.1；授权决策手册 §5',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-10',
      owner: '陈志远',
      remark: '超额度事项报董事会'
    },
    {
      id: 'e24',
      serial: 'SOD-2026-24',
      groupId: 'g11',
      bizItem: '对外投资与投后管理',
      requirement: '投资尽调、决策评审与投后跟踪应由不同岗位完成',
      duties: ['尽职调查', '决策评审', '投后管理'],
      clauseRef: '对外投资管理办法 §3.3；投后管理细则 §2',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-03',
      owner: '吴倩',
      remark: '投后报告按季度提交'
    },
    {
      id: 'e25',
      serial: 'SOD-2026-25',
      groupId: 'g12',
      bizItem: '担保业务审批',
      requirement: '担保申请、风险评估与担保决策不得由同一部门或岗位独立完成',
      duties: ['担保申请', '风险评估', '担保决策'],
      clauseRef: '担保管理办法 §3.2；授权审批手册 §7',
      riskLevel: 'HIGH',
      status: 'PUBLISHED',
      updatedAt: '2026-11-19',
      owner: '林晓梅',
      remark: '不得为关联方违规担保'
    },
    {
      id: 'e26',
      serial: 'SOD-2026-26',
      groupId: 'g12',
      bizItem: '授权委托管理',
      requirement: '授权事项拟定、授权审批与被授权人执行留痕应分离',
      duties: ['事项拟定', '授权审批', '执行留痕'],
      clauseRef: '授权委托书管理细则 §2',
      riskLevel: 'MEDIUM',
      status: 'DRAFT',
      updatedAt: '2026-11-23',
      owner: '赵雪',
      remark: '草稿待法务合规部会签'
    },
    {
      id: 'e27',
      serial: 'SOD-2026-27',
      groupId: 'g13',
      bizItem: '印章使用与登记',
      requirement: '用印申请、用印审批与印章保管不得由同一人承担',
      duties: ['用印申请', '用印审批', '印章保管'],
      clauseRef: '印章管理细则 §3.1；公文处理办法 §5',
      riskLevel: 'MEDIUM',
      status: 'PUBLISHED',
      updatedAt: '2026-11-08',
      owner: '周明',
      remark: '用印登记簿逐月归档'
    },
    {
      id: 'e28',
      serial: 'SOD-2026-28',
      groupId: 'g13',
      bizItem: '行政采购与接待',
      requirement: '接待需求、行政采购与费用报销应由不同岗位完成',
      duties: ['需求提出', '行政采购', '费用报销'],
      clauseRef: '行政接待管理办法 §4.2；差旅细则 §3',
      riskLevel: 'LOW',
      status: 'PUBLISHED',
      updatedAt: '2026-10-29',
      owner: '吴倩',
      remark: '接待标准事前审批'
    }
  ];
}

function seedSelfEvals(): SelfEval[] {
  return [
    {
      id: 'se-01',
      unit: '集团总部机关',
      coverage: 96.2,
      designValid: 94.5,
      conflictCount: 12,
      closedCount: 11,
      score: 92.4,
      grade: 'A',
      status: 'SUBMITTED',
      owner: '陈志远',
      updatedAt: '2026-11-28',
      note: '剩余 1 项冲突已制定整改计划'
    },
    {
      id: 'se-02',
      unit: '华南区域公司',
      coverage: 93.8,
      designValid: 91.2,
      conflictCount: 18,
      closedCount: 16,
      score: 88.7,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '林晓梅',
      updatedAt: '2026-11-27',
      note: '采购岗位分离问题待四季度闭环'
    },
    {
      id: 'se-03',
      unit: '华东区域公司',
      coverage: 95.1,
      designValid: 93.6,
      conflictCount: 9,
      closedCount: 9,
      score: 91.2,
      grade: 'A',
      status: 'SUBMITTED',
      owner: '王建国',
      updatedAt: '2026-11-26',
      note: '冲突项已全部闭环'
    },
    {
      id: 'se-04',
      unit: '华北区域公司',
      coverage: 89.4,
      designValid: 86.8,
      conflictCount: 22,
      closedCount: 17,
      score: 82.5,
      grade: 'C',
      status: 'DRAFT',
      owner: '赵雪',
      updatedAt: '2026-11-25',
      note: '自评表尚未提交，需补全冲突整改台账'
    },
    {
      id: 'se-05',
      unit: '西南区域公司',
      coverage: 91.7,
      designValid: 89.3,
      conflictCount: 14,
      closedCount: 13,
      score: 86.9,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '刘一帆',
      updatedAt: '2026-11-24',
      note: '工程项目岗位分离待抽查复核'
    },
    {
      id: 'se-06',
      unit: '直属装备制造公司',
      coverage: 88.6,
      designValid: 85.1,
      conflictCount: 26,
      closedCount: 19,
      score: 79.8,
      grade: 'C',
      status: 'DRAFT',
      owner: '黄慧',
      updatedAt: '2026-11-23',
      note: '仓储与验收岗位兼任问题集中'
    },
    {
      id: 'se-07',
      unit: '贸易发展公司',
      coverage: 94.5,
      designValid: 92.4,
      conflictCount: 11,
      closedCount: 11,
      score: 90.6,
      grade: 'A',
      status: 'REPORTED',
      owner: '周明',
      updatedAt: '2026-11-22',
      note: '体检报告已出具并抄送人力资源部'
    },
    {
      id: 'se-08',
      unit: '工程建设公司',
      coverage: 90.2,
      designValid: 87.9,
      conflictCount: 17,
      closedCount: 14,
      score: 84.3,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '吴倩',
      updatedAt: '2026-11-21',
      note: '变更与结算岗位分离待强化'
    },
    {
      id: 'se-09',
      unit: '物流运输公司',
      coverage: 87.9,
      designValid: 84.6,
      conflictCount: 20,
      closedCount: 15,
      score: 78.9,
      grade: 'D',
      status: 'DRAFT',
      owner: '陈志远',
      updatedAt: '2026-11-20',
      note: '车队调度与费用核算兼任问题突出'
    },
    {
      id: 'se-10',
      unit: '新能源投资公司',
      coverage: 92.8,
      designValid: 90.5,
      conflictCount: 10,
      closedCount: 10,
      score: 89.5,
      grade: 'B',
      status: 'SUBMITTED',
      owner: '林晓梅',
      updatedAt: '2026-11-19',
      note: '投后管理岗位分离已复核'
    }
  ];
}

function seedSamples(): SampleTask[] {
  return [
    {
      id: 'st-01',
      name: '总部机关授权矩阵抽查',
      rule: '按权限层级分层抽取 120 项审批事项',
      units: '集团总部机关',
      issues: 5,
      score: 91.2,
      owner: '陈志远',
      status: 'DONE',
      updatedAt: '2026-12-08'
    },
    {
      id: 'st-02',
      name: '采购付款不相容岗位抽查',
      rule: '按供应商与岗位配对抽取 80 项付款记录',
      units: '采购供应部',
      issues: 7,
      score: 86.4,
      owner: '林晓梅',
      status: 'DONE',
      updatedAt: '2026-12-06'
    },
    {
      id: 'st-03',
      name: '销售收款职责分离抽查',
      rule: '按区域抽取 60 项销售与收款记录',
      units: '销售体系',
      issues: 4,
      score: 89.7,
      owner: '王建国',
      status: 'RUNNING',
      updatedAt: '2026-12-09'
    },
    {
      id: 'st-04',
      name: '工程项目审批权限抽查',
      rule: '按项目金额分层抽取 40 个工程项目',
      units: '工程建设公司',
      issues: 9,
      score: 81.5,
      owner: '赵雪',
      status: 'DONE',
      updatedAt: '2026-12-05'
    },
    {
      id: 'st-05',
      name: '信息系统权限抽查',
      rule: '按岗位角色抽取 100 个系统账号核对权限',
      units: '信息化部',
      issues: 6,
      score: 87.8,
      owner: '刘一帆',
      status: 'DONE',
      updatedAt: '2026-12-04'
    },
    {
      id: 'st-06',
      name: '筹资投资决策分离抽查',
      rule: '按决策事项抽取 30 项投融资事项',
      units: '风险管控部',
      issues: 3,
      score: 93.1,
      owner: '黄慧',
      status: 'RUNNING',
      updatedAt: '2026-12-09'
    },
    {
      id: 'st-07',
      name: '固定资产处置职责抽查',
      rule: '按处置批次抽取 50 项资产处置记录',
      units: '资产管理部',
      issues: 8,
      score: 79.6,
      owner: '周明',
      status: 'DONE',
      updatedAt: '2026-12-03'
    },
    {
      id: 'st-08',
      name: '薪酬考核执行分离抽查',
      rule: '按考核周期抽取 45 项考核与薪酬记录',
      units: '人力资源部',
      issues: 5,
      score: 85.2,
      owner: '吴倩',
      status: 'RUNNING',
      updatedAt: '2026-12-08'
    }
  ];
}

function seedHrCopies(): HrCopy[] {
  return [
    {
      id: 'hc-01',
      unit: '集团总部机关',
      score: 92.4,
      grade: 'A',
      copiedAt: '2026-12-05',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-02',
      unit: '华南区域公司',
      score: 88.7,
      grade: 'B',
      copiedAt: '2026-12-05',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-03',
      unit: '华东区域公司',
      score: 91.2,
      grade: 'A',
      copiedAt: '2026-12-06',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-04',
      unit: '西南区域公司',
      score: 86.9,
      grade: 'B',
      copiedAt: '2026-12-06',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-05',
      unit: '贸易发展公司',
      score: 90.6,
      grade: 'A',
      copiedAt: '2026-12-07',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-06',
      unit: '工程建设公司',
      score: 84.3,
      grade: 'B',
      copiedAt: '2026-12-07',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-07',
      unit: '新能源投资公司',
      score: 89.5,
      grade: 'B',
      copiedAt: '2026-12-08',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    },
    {
      id: 'hc-08',
      unit: '华北区域公司',
      score: 82.5,
      grade: 'C',
      copiedAt: '2026-12-08',
      receiver: '人力资源部',
      channel: 'SoD 考核抄送台账'
    }
  ];
}

export function resetSodxDemo(): void {
  sodxState.version = { year: 2026, versionNo: 'V3.1', status: 'PUBLISHED', updatedAt: '2026-11-30' };
  sodxState.groups = seedGroups();
  sodxState.entries = seedEntries();
  sodxState.selfEvals = seedSelfEvals();
  sodxState.samples = seedSamples();
  sodxState.hrCopies = seedHrCopies();
}

resetSodxDemo();

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 清单库 ----------------

export function catalogGroups(): Array<SodGroup & { count: number }> {
  return sodxState.groups.map(g => ({
    ...g,
    count: sodxState.entries.filter(e => e.groupId === g.id).length
  }));
}

export interface CatalogQuery {
  groupId?: string | null;
  keyword?: string;
  status?: CatalogStatus | null;
  riskLevel?: RiskLevel | null;
  pageNum?: number;
  pageSize?: number;
}

export function catalogPage(query: CatalogQuery): PageData<CatalogEntry> {
  const text = kw(query.keyword);
  const list = sodxState.entries.filter(e => {
    if (query.groupId && e.groupId !== query.groupId) return false;
    if (query.status && e.status !== query.status) return false;
    if (query.riskLevel && e.riskLevel !== query.riskLevel) return false;
    if (text && ![e.bizItem, e.requirement, e.serial, e.clauseRef, e.owner].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function catalogDetail(id: string): CatalogEntry {
  const e = sodxState.entries.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 清单条目不存在');
  return { ...e };
}

export interface CatalogCmd {
  bizItem: string;
  requirement: string;
  duties: string[];
  clauseRef: string;
  riskLevel: RiskLevel;
  remark: string;
}

export function catalogUpdate(id: string, cmd: CatalogCmd): void {
  const e = sodxState.entries.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 清单条目不存在');
  if (e.status === 'PUBLISHED') throw new Error('AUD-SODX-409 已发布条目需走变更申请流程');
  if (!cmd.bizItem.trim()) throw new Error('AUD-SODX-400 业务事项不能为空');
  e.bizItem = cmd.bizItem.trim();
  e.requirement = cmd.requirement;
  e.duties = cmd.duties.filter(Boolean);
  e.clauseRef = cmd.clauseRef;
  e.riskLevel = cmd.riskLevel;
  e.remark = cmd.remark;
  e.updatedAt = nowText();
}

export function catalogApplyChange(id: string, reason: string): void {
  const e = sodxState.entries.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 清单条目不存在');
  if (!reason.trim()) throw new Error('AUD-SODX-400 变更原因不能为空');
  e.status = 'DRAFT';
  e.remark = `${e.remark}；变更申请：${reason}`;
  e.updatedAt = nowText();
}

/** 清单版本信息（页面版本条与发布操作共用同一内存数据源） */
export function catalogVersion(): { year: number; versionNo: string; status: CatalogStatus; updatedAt: string } {
  return { ...sodxState.version };
}

/** 发布清单版本：草稿条目随版本生效，发布时间取真实当前时间并留痕 */
export function catalogPublish(): { year: number; versionNo: string; status: CatalogStatus; updatedAt: string } {
  const draftCount = sodxState.entries.filter(e => e.status === 'DRAFT').length;
  sodxState.entries.forEach(e => {
    if (e.status === 'DRAFT') e.status = 'PUBLISHED';
  });
  sodxState.version.status = 'PUBLISHED';
  sodxState.version.updatedAt = nowText();
  if (draftCount) {
    sodxState.version.versionNo = bumpVersion(sodxState.version.versionNo);
  }
  return { ...sodxState.version };
}

function bumpVersion(v: string): string {
  const m = /^V(\d+)\.(\d+)$/.exec(v);
  if (!m) return v;
  return `V${m[1]}.${Number(m[2]) + 1}`;
}

// ---------------- 自评 / 抽查 / 抄送 ----------------

export function selfEvalList(): SelfEval[] {
  return [...sodxState.selfEvals];
}

export function selfEvalSubmit(id: string): void {
  const e = sodxState.selfEvals.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 自评记录不存在');
  if (e.status !== 'DRAFT') throw new Error('AUD-SODX-409 仅未提交自评可提交');
  e.status = 'SUBMITTED';
  e.updatedAt = nowText();
}

export function selfEvalReport(id: string): void {
  const e = sodxState.selfEvals.find(x => x.id === id);
  if (!e) throw new Error('AUD-SODX-404 自评记录不存在');
  if (e.status !== 'SUBMITTED') throw new Error('AUD-SODX-409 已提交自评方可出具报告');
  e.status = 'REPORTED';
  e.updatedAt = nowText();
}

export function sampleTaskList(): SampleTask[] {
  return [...sodxState.samples];
}

export function hrCopyList(): HrCopy[] {
  return [...sodxState.hrCopies];
}

export function selfEvalSummary(): {
  units: number;
  submitted: number;
  reported: number;
  avgScore: number;
  openConflict: number;
  closedConflict: number;
} {
  const units = sodxState.selfEvals.length;
  const submitted = sodxState.selfEvals.filter(e => e.status !== 'DRAFT').length;
  const reported = sodxState.selfEvals.filter(e => e.status === 'REPORTED').length;
  const avgScore = units ? sodxState.selfEvals.reduce((s, e) => s + e.score, 0) / units : 0;
  const openConflict = sodxState.selfEvals.reduce((s, e) => s + (e.conflictCount - e.closedCount), 0);
  const closedConflict = sodxState.selfEvals.reduce((s, e) => s + e.closedCount, 0);
  return { units, submitted, reported, avgScore, openConflict, closedConflict };
}
