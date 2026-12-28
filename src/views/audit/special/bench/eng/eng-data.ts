/**
 * 20261227：AUDIT-TOP-TIER 3.0 L1「工程审计」差异化标杆（bench/eng）演示数据层。
 *
 * 边界：
 * - 仅服务 src/views/audit/special/bench/eng/ 下组件，全部为前端演示内存态数据，刷新复位；
 * - 新增演示 ID 统一使用 `engb-` 前缀，不改动既有 demo ID 与跨模块引用；
 * - 口径分离（禁止混用）：
 *   1) 项目涉及金额：四算台账（概算 / 合同 / 变更 / 送审 / 审定），项目口径；
 *   2) 签证扫描命中涉及金额：风险模型扫描口径，跨规则 / 同事项可能重叠，不是审定问题金额；
 *   3) 初步风险敞口：命中事项的演示测算拟核减上限，非最终审计结论；
 *   4) 结算核减金额：送审结算 − 审定结算，结算审核口径。
 * - 全平台方法链（名称 / 依据 / 程序 / 指标）仍以 special-catalog 的 getSpecialType('special/eng') 为唯一来源。
 */
import { escapeHtml, nowText } from '../../../demo/ext/depth-C10';
import { getSpecialType } from '../../../demo/ext/special-catalog';

export const ENG_BENCH_KEY = 'special/eng';

/* ---------------------------------- 通用工具 ---------------------------------- */

export function fmtWan(n: number): string {
  return (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
}

export function rateOf(part: number, total: number, digits = 2): number {
  if (!total) return 0;
  return Math.round((part / total) * 100 * 10 ** digits) / 10 ** digits;
}

export function pctText(n: number, digits = 2): string {
  return `${(Math.round(n * 10 ** digits) / 10 ** digits).toFixed(digits)}%`;
}

/* ---------------------------------- 四算项目台账 ---------------------------------- */

export interface EngProjectCost {
  id: string;
  code: string;
  name: string;
  org: string;
  category: string;
  progress: number;
  /** 概算批复（万元） */
  estimateWan: number;
  /** 签约合同价（万元） */
  contractWan: number;
  /** 变更签证累计净额（万元，含索赔与材料价差） */
  changeWan: number;
  /** 送审结算（万元） */
  submittedWan: number;
  /** 审定结算（万元） */
  approvedWan: number;
}

export const ENG_PROJECTS: EngProjectCost[] = [
  {
    id: 'engb-pj-01',
    code: 'ZX-2026-101',
    name: '华南智能制造基地一期工程',
    org: '华南建设投资有限公司',
    category: '房屋建筑',
    progress: 68,
    estimateWan: 48000,
    contractWan: 45600,
    changeWan: 2380,
    submittedWan: 49980,
    approvedWan: 47120
  },
  {
    id: 'engb-pj-02',
    code: 'ZX-2025-208',
    name: '肇庆高新区市政道路二期工程',
    org: '肇庆高新建设发展有限公司',
    category: '市政工程',
    progress: 82,
    estimateWan: 12600,
    contractWan: 11880,
    changeWan: 2140,
    submittedWan: 14620,
    approvedWan: 13980
  },
  {
    id: 'engb-pj-03',
    code: 'ZX-2026-315',
    name: '集团总部大楼装修改造工程',
    org: '集团行政后勤部（建设单位）',
    category: '装饰装修',
    progress: 91,
    estimateWan: 3200,
    contractWan: 3050,
    changeWan: 860,
    submittedWan: 4010,
    approvedWan: 3860
  },
  {
    id: 'engb-pj-04',
    code: 'ZX-2026-118',
    name: '数据中心机房机电安装工程',
    org: '华南数智科技有限公司',
    category: '安装工程',
    progress: 74,
    estimateWan: 8600,
    contractWan: 8320,
    changeWan: 420,
    submittedWan: 8960,
    approvedWan: 8720
  },
  {
    id: 'engb-pj-05',
    code: 'ZX-2025-276',
    name: '老旧小区改造配套管网工程',
    org: '肇庆市住房保障中心',
    category: '市政工程',
    progress: 88,
    estimateWan: 5400,
    contractWan: 5120,
    changeWan: 760,
    submittedWan: 5980,
    approvedWan: 5560
  },
  {
    id: 'engb-pj-06',
    code: 'ZX-2026-229',
    name: '智慧园区信息化一期工程',
    org: '华南智慧园区运营有限公司',
    category: '信息化工程',
    progress: 63,
    estimateWan: 2800,
    contractWan: 2680,
    changeWan: 180,
    submittedWan: 2940,
    approvedWan: 2790
  }
];

export interface EngCostTotals {
  estimateWan: number;
  contractWan: number;
  changeWan: number;
  submittedWan: number;
  approvedWan: number;
  reductionWan: number;
  reductionRate: number;
  execRate: number;
  overEstimateCount: number;
  changeOverContractCount: number;
}

export function sumCost(rows: EngProjectCost[]): EngCostTotals {
  const t = rows.reduce(
    (acc, r) => {
      acc.estimateWan += r.estimateWan;
      acc.contractWan += r.contractWan;
      acc.changeWan += r.changeWan;
      acc.submittedWan += r.submittedWan;
      acc.approvedWan += r.approvedWan;
      return acc;
    },
    {
      estimateWan: 0,
      contractWan: 0,
      changeWan: 0,
      submittedWan: 0,
      approvedWan: 0
    }
  );
  const reductionWan = t.submittedWan - t.approvedWan;
  return {
    ...t,
    reductionWan,
    reductionRate: rateOf(reductionWan, t.submittedWan),
    execRate: rateOf(t.approvedWan, t.estimateWan),
    overEstimateCount: rows.filter(r => rateOf(r.approvedWan, r.estimateWan) > 110).length,
    changeOverContractCount: rows.filter(r => rateOf(r.changeWan, r.contractWan) > 10).length
  };
}

/** 概算执行率（审定结算 / 概算批复），返回百分数数值 */
export function execRateOf(r: EngProjectCost): number {
  return rateOf(r.approvedWan, r.estimateWan);
}

/** 变更占合同价比例 */
export function changeRateOf(r: EngProjectCost): number {
  return rateOf(r.changeWan, r.contractWan);
}

/* ---------------------------------- 量价偏差 Top ---------------------------------- */

export interface EngQtyPriceDev {
  id: string;
  projectId: string;
  projectName: string;
  item: string;
  unit: string;
  qtyContract: number;
  qtySettle: number;
  qtyDiffPct: number;
  priceContract: number;
  priceSettle: number;
  priceDiffPct: number;
  /** 量价偏差金额（万元，绝对值参与排行） */
  amountWan: number;
  direction: 'UP' | 'DOWN';
  reason: string;
}

export const ENG_QP_DEVIATIONS: EngQtyPriceDev[] = [
  {
    id: 'engb-qp-01',
    projectId: 'engb-pj-01',
    projectName: '华南智能制造基地一期工程',
    item: 'HRB400 钢筋 Φ12–25',
    unit: 't',
    qtyContract: 11200,
    qtySettle: 12163,
    qtyDiffPct: 8.6,
    priceContract: 4180,
    priceSettle: 4314,
    priceDiffPct: 3.2,
    amountWan: 386,
    direction: 'UP',
    reason: '设计变更增加配筋，结算未附完整钢筋翻样与隐蔽验收比对'
  },
  {
    id: 'engb-qp-02',
    projectId: 'engb-pj-03',
    projectName: '集团总部大楼装修改造工程',
    item: '精装石材地面（含铺贴）',
    unit: '㎡',
    qtyContract: 8600,
    qtySettle: 10526,
    qtyDiffPct: 22.4,
    priceContract: 385,
    priceSettle: 431,
    priceDiffPct: 12.1,
    amountWan: 238,
    direction: 'UP',
    reason: '材料品牌替换与范围扩大，缺少甲方认价单与变更审批'
  },
  {
    id: 'engb-qp-03',
    projectId: 'engb-pj-01',
    projectName: '华南智能制造基地一期工程',
    item: 'C30 商品混凝土',
    unit: 'm³',
    qtyContract: 38600,
    qtySettle: 41071,
    qtyDiffPct: 6.4,
    priceContract: 486,
    priceSettle: 477,
    priceDiffPct: -1.8,
    amountWan: 214,
    direction: 'UP',
    reason: '工程量增加，量差需与浇筑记录、配合比通知单核对'
  },
  {
    id: 'engb-qp-04',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    item: '土方开挖（综合）',
    unit: 'm³',
    qtyContract: 126000,
    qtySettle: 148932,
    qtyDiffPct: 18.2,
    priceContract: 28.5,
    priceSettle: 27.4,
    priceDiffPct: -4.0,
    amountWan: 162,
    direction: 'UP',
    reason: '软基处理开挖增加，签证与地勘报告、方格网测量成果不一致'
  },
  {
    id: 'engb-qp-05',
    projectId: 'engb-pj-04',
    projectName: '数据中心机房机电安装工程',
    item: '离心式冷水机组',
    unit: '台',
    qtyContract: 4,
    qtySettle: 4,
    qtyDiffPct: 0,
    priceContract: 1680000,
    priceSettle: 1942080,
    priceDiffPct: 15.6,
    amountWan: 132,
    direction: 'UP',
    reason: '设备调价缺少招标采购与甲方认价依据，疑似按信息价上限计取'
  },
  {
    id: 'engb-qp-06',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    item: 'AC-13 沥青混凝土路面',
    unit: '㎡',
    qtyContract: 186000,
    qtySettle: 204228,
    qtyDiffPct: 9.8,
    priceContract: 96,
    priceSettle: 98.5,
    priceDiffPct: 2.6,
    amountWan: 145,
    direction: 'UP',
    reason: '路面厚度与面积结算量需与竣工图、压实度检测报告复核'
  },
  {
    id: 'engb-qp-07',
    projectId: 'engb-pj-04',
    projectName: '数据中心机房机电安装工程',
    item: '电力电缆 YJV-0.6/1kV 4×185',
    unit: 'm',
    qtyContract: 24000,
    qtySettle: 21048,
    qtyDiffPct: -12.3,
    priceContract: 218,
    priceSettle: 239,
    priceDiffPct: 9.5,
    amountWan: 178,
    direction: 'DOWN',
    reason: '量减价增，需核对电缆敷设记录与材料进场验收，防止以次充好'
  },
  {
    id: 'engb-qp-08',
    projectId: 'engb-pj-06',
    projectName: '智慧园区信息化一期工程',
    item: '视频监控点位（含摄像机）',
    unit: '个',
    qtyContract: 1200,
    qtySettle: 1572,
    qtyDiffPct: 31.0,
    priceContract: 4680,
    priceSettle: 4287,
    priceDiffPct: -8.4,
    amountWan: 96,
    direction: 'UP',
    reason: '点位大幅增加但无变更审批，需与点位表、平台接入清单核对'
  }
];

/* ---------------------------------- 造价指标库 ---------------------------------- */

export interface EngCostIndicator {
  id: string;
  name: string;
  unit: string;
  scope: string;
  value: number;
  benchLow: number;
  benchHigh: number;
  benchAvg: number;
  note: string;
}

export const ENG_COST_INDICATORS: EngCostIndicator[] = [
  {
    id: 'engb-ci-01',
    name: '房屋建筑土建单方造价',
    unit: '元/㎡',
    scope: '华南智能制造基地一期（厂房）',
    value: 3280,
    benchLow: 2800,
    benchHigh: 3400,
    benchAvg: 3100,
    note: '处于行业区间内，高于均值 5.8%，需结合装配式比例分析'
  },
  {
    id: 'engb-ci-02',
    name: '钢筋含量',
    unit: 'kg/㎡',
    scope: '华南智能制造基地一期（厂房）',
    value: 52.6,
    benchLow: 45,
    benchHigh: 55,
    benchAvg: 50,
    note: '接近区间上限，与结构形式及抗震设防烈度相关'
  },
  {
    id: 'engb-ci-03',
    name: '混凝土含量',
    unit: 'm³/㎡',
    scope: '华南智能制造基地一期（厂房）',
    value: 0.42,
    benchLow: 0.36,
    benchHigh: 0.45,
    benchAvg: 0.4,
    note: '处于合理区间'
  },
  {
    id: 'engb-ci-04',
    name: '市政道路单方造价',
    unit: '万元/km',
    scope: '肇庆高新区市政道路二期',
    value: 1860,
    benchLow: 1500,
    benchHigh: 2000,
    benchAvg: 1750,
    note: '高于均值 6.3%，软基处理占比偏高，需专项核查'
  },
  {
    id: 'engb-ci-05',
    name: '装饰装修单方造价',
    unit: '元/㎡',
    scope: '集团总部大楼装修改造',
    value: 2140,
    benchLow: 1600,
    benchHigh: 2200,
    benchAvg: 1850,
    note: '接近区间上限，材料认价与变更审批为核查重点'
  },
  {
    id: 'engb-ci-06',
    name: '机电安装单方造价',
    unit: '元/㎡',
    scope: '数据中心机房机电安装',
    value: 860,
    benchLow: 700,
    benchHigh: 950,
    benchAvg: 820,
    note: '处于合理区间，设备价格为主要偏差来源'
  },
  {
    id: 'engb-ci-07',
    name: '信息化点位综合造价',
    unit: '元/点',
    scope: '智慧园区信息化一期',
    value: 4820,
    benchLow: 4000,
    benchHigh: 5500,
    benchAvg: 4650,
    note: '处于合理区间，点位数量真实性需核验'
  }
];

export type EngIndicatorVerdict = 'HIGH' | 'NORMAL' | 'LOW';

export function indicatorVerdict(i: EngCostIndicator): EngIndicatorVerdict {
  if (i.value > i.benchHigh) return 'HIGH';
  if (i.value < i.benchLow) return 'LOW';
  return 'NORMAL';
}

/* ---------------------------------- 变更签证穿透模型 ---------------------------------- */

export type EngVisaLevel = 'HIGH' | 'MID' | 'LOW';

export interface EngVisaRuleDef {
  code: string;
  name: string;
  short: string;
  logic: string;
  basis: string;
  procedure: string;
  catalogCode: string;
}

export const ENG_VISA_RULES: EngVisaRuleDef[] = [
  {
    code: 'R1',
    name: '先签后干 / 后补签证',
    short: '先签后干',
    logic: '签证签认日期晚于隐蔽验收或施工记录日期且间隔超过 15 天（演示阈值，以集团制度为准），识别事后补签。',
    basis: '集团《工程建设项目管理办法》变更签证时限要求、《建设工程价款结算暂行办法》（财建〔2004〕369号）',
    procedure:
      '调取施工日志、监理日志、隐蔽验收记录与现场影像核实实际完工时间；要求建设单位书面说明补签原因，无现场依据的签证不予计价，并追究签认责任。',
    catalogCode: 'P-06'
  },
  {
    code: 'R2',
    name: '重复签证（同一部位多次）',
    short: '重复签证',
    logic: '同一项目、同一部位、同一清单子目在多份签证中重复计列工程量或费用。',
    basis: '施工合同结算条款、集团《工程造价咨询管理办法》关于不得重复计价的规定',
    procedure:
      '按部位 + 子目 + 签证编号聚类，比对签证工程量与竣工图、BIM 算量及隐蔽记录，重复部分全额核减并追溯已付进度款。',
    catalogCode: 'P-06'
  },
  {
    code: 'R3',
    name: '超比例签证（变更超合同价 10%）',
    short: '超比例签证',
    logic: '项目变更签证累计净额超过签约合同价 10%（演示红线）且未见相应变更审批或概算调整程序。',
    basis: '集团《工程建设项目管理办法》变更审批权限、概算调整管理要求；超概算 10% 须履行调概程序',
    procedure:
      '测算变更占合同价比例与概算执行率，核查变更审批权限与调概批复；超红线部分暂停计量支付，补办审批并纳入问题清单。',
    catalogCode: 'P-01'
  },
  {
    code: 'R4',
    name: '大额签证拆分规避审批',
    short: '大额拆分',
    logic: '同一事项在相近日期拆分为多笔签证，单笔金额低于审批权限阈值而合计超过阈值，疑似化整为零。',
    basis: '集团变更签证分级审批权限、《招标投标法》禁止化整为零规避招标的相关规定',
    procedure:
      '按项目 + 部位 + 事项 + 时间窗（30 天）聚类合并测算；对拆分签证合并审批，核查是否存在规避招标与越权审批。',
    catalogCode: 'P-06'
  },
  {
    code: 'R5',
    name: '签证与隐蔽验收记录不一致',
    short: '隐蔽不一致',
    logic: '签证工程量 / 部位与隐蔽工程验收记录、监理旁站记录或现场影像不一致，或缺失隐蔽验收资料。',
    basis: '《建设工程质量管理条例》隐蔽工程验收规定、监理规范及施工合同计量条款',
    procedure:
      '逐项交叉核对签证、隐蔽验收、监理日志与影像资料，必要时现场开挖 / 丈量；不一致部分不予计量并核查监理履职。',
    catalogCode: 'P-05'
  },
  {
    code: 'R6',
    name: '结算前集中补签',
    short: '集中补签',
    logic: '结算报审前 30 天内集中签认的签证份数与金额占比异常偏高，疑似结算阶段突击补资料。',
    basis: '集团变更签证管理细则关于签证时效性的要求、结算审核操作规程',
    procedure: '统计结算前 30 天签证密度与金额占比，逐份核查时效性与佐证材料，无原始记录支撑的退回并在结算审核中核减。',
    catalogCode: 'P-08'
  }
];

export interface EngVisaHit {
  id: string;
  ruleCode: string;
  projectId: string;
  projectName: string;
  visaNo: string;
  part: string;
  title: string;
  /** 命中事项涉及金额（万元，扫描口径，跨规则可能重叠） */
  amountWan: number;
  /** 初步风险敞口（万元，演示测算拟核减上限，非最终结论） */
  exposureWan: number;
  level: EngVisaLevel;
  visaDate: string;
  eventDate: string;
  evidence: string[];
  suggestion: string;
}

export const ENG_VISA_HITS: EngVisaHit[] = [
  {
    id: 'engb-vh-001',
    ruleCode: 'R1',
    projectId: 'engb-pj-03',
    projectName: '集团总部大楼装修改造工程',
    visaNo: 'QZ-2026-031',
    part: '3F 大堂吊顶',
    title: '大堂吊顶拆除及重新安装签证（后补 55 天）',
    amountWan: 86.5,
    exposureWan: 62.0,
    level: 'HIGH',
    visaDate: '2026-03-18',
    eventDate: '2026-01-22',
    evidence: [
      '签证单 QZ-2026-031 签认日期 2026-03-18，监理与建设单位签章齐全',
      '隐蔽验收记录 YB-2026-011 显示吊顶龙骨已于 2026-01-22 验收',
      '监理日志 2026-01-20 至 01-24 无拆除返工记录',
      '现场影像拍摄时间为 2026-03-15（补拍）',
      '施工合同专用条款第 9.2 条：签证应在事件发生后 7 日内申报'
    ],
    suggestion:
      '按先签后干核查补签原因，要求提供拆除前影像与工程量计算书；无法佐证的 62.0 万元暂不予计量，移送工程管理部门追责。'
  },
  {
    id: 'engb-vh-002',
    ruleCode: 'R1',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    visaNo: 'QZ-2025-118',
    part: 'K2+300–K2+680 路基',
    title: '软基换填处理签证（后补 75 天）',
    amountWan: 142.0,
    exposureWan: 142.0,
    level: 'HIGH',
    visaDate: '2025-11-02',
    eventDate: '2025-08-19',
    evidence: [
      '签证单 QZ-2025-118 签认日期 2025-11-02',
      '路基隐蔽验收记录 YB-2025-076 于 2025-08-19 签认，换填已覆盖',
      '地勘报告与设计图纸未载明该段软基处理方案',
      '监理旁站记录缺失换填材料进场与碾压遍数',
      '与命中 engb-vh-009（拆分签证）为同一事项，扫描口径存在重叠'
    ],
    suggestion:
      '暂停该签证计量支付，调取施工、监理、检测三方原始资料并现场钻探复核；核实前 142.0 万元全额暂挂，查实后按实核减或补办审批。'
  },
  {
    id: 'engb-vh-003',
    ruleCode: 'R1',
    projectId: 'engb-pj-01',
    projectName: '华南智能制造基地一期工程',
    visaNo: 'QZ-2026-009',
    part: '基坑北侧支护',
    title: '基坑支护增补锚杆签证（后补 21 天）',
    amountWan: 58.2,
    exposureWan: 31.5,
    level: 'MID',
    visaDate: '2026-02-11',
    eventDate: '2026-01-21',
    evidence: [
      '签证单 QZ-2026-009 签认日期 2026-02-11',
      '锚杆施工记录与张拉记录日期为 2026-01-21',
      '设计变更通知单 BG-2026-004 签发于 2026-02-08（晚于施工）',
      '锚杆抗拔试验报告日期 2026-01-28'
    ],
    suggestion:
      '核查先施工后补设计变更的合规性，按合同约定补充审批；工程量以抗拔试验与隐蔽记录为准，核减无依据部分 31.5 万元。'
  },
  {
    id: 'engb-vh-004',
    ruleCode: 'R2',
    projectId: 'engb-pj-01',
    projectName: '华南智能制造基地一期工程',
    visaNo: 'QZ-2026-021 / 027 / 033',
    part: '地下室 B 区底板',
    title: '同一部位防水堵漏三次签证重复计列',
    amountWan: 76.8,
    exposureWan: 76.8,
    level: 'HIGH',
    visaDate: '2026-03-05',
    eventDate: '2026-03-05',
    evidence: [
      'QZ-2026-021、027、033 均指向地下室 B 区底板后浇带渗漏处理',
      '三份签证子目均为“高压注浆堵漏”，工程量分别为 1,260m、1,180m、1,050m',
      '堵漏方案与验收记录仅一套（YB-2026-031）',
      '竣工图仅标注一次堵漏处理范围',
      '结算书将三份签证分别计入变更造价'
    ],
    suggestion: '按同一部位同一事项合并计量，重复计列的 76.8 万元全额核减；核查是否存在重复支付进度款并追回。'
  },
  {
    id: 'engb-vh-005',
    ruleCode: 'R2',
    projectId: 'engb-pj-03',
    projectName: '集团总部大楼装修改造工程',
    visaNo: 'QZ-2026-035 / 038',
    part: '3F–5F 公共走道',
    title: '墙面铲除抹灰重复签证',
    amountWan: 23.4,
    exposureWan: 23.4,
    level: 'MID',
    visaDate: '2026-03-22',
    eventDate: '2026-03-22',
    evidence: [
      'QZ-2026-035 与 QZ-2026-038 部位、子目、工程量高度重合',
      '现场影像显示走道墙面仅施工一次',
      '监理确认单仅有一份'
    ],
    suggestion: '合并签证并核减重复部分 23.4 万元，要求施工单位说明重复申报原因。'
  },
  {
    id: 'engb-vh-006',
    ruleCode: 'R3',
    projectId: 'engb-pj-03',
    projectName: '集团总部大楼装修改造工程',
    visaNo: '变更签证汇总（11 份）',
    part: '项目整体',
    title: '变更签证累计 860 万元，占合同价 28.2%（超 10% 红线）',
    amountWan: 860.0,
    exposureWan: 555.0,
    level: 'HIGH',
    visaDate: '2026-04-30',
    eventDate: '2026-04-30',
    evidence: [
      '合同价 3,050 万元，变更签证累计净额 860 万元，占比 28.20%',
      '超合同价 10% 红线部分为 555.0 万元（演示测算口径）',
      '未见集团变更管理委员会集体决策记录',
      '概算 3,200 万元，审定结算 3,860 万元，超概算 20.63%，未见调概批复'
    ],
    suggestion:
      '暂停超红线部分计量支付，补办变更与概算调整审批；对未批先建、超标准装修问题移交责任认定，纳入审计报告问题清单。'
  },
  {
    id: 'engb-vh-007',
    ruleCode: 'R3',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    visaNo: '变更签证汇总（14 份）',
    part: '项目整体',
    title: '变更签证累计 2,140 万元，占合同价 18.0%（超 10% 红线）',
    amountWan: 2140.0,
    exposureWan: 952.0,
    level: 'HIGH',
    visaDate: '2026-05-12',
    eventDate: '2026-05-12',
    evidence: [
      '合同价 11,880 万元，变更签证累计 2,140 万元，占比 18.01%',
      '超 10% 红线部分 952.0 万元（演示测算口径）',
      '软基处理、土方、路面三项变更占变更总额 71%',
      '概算 12,600 万元，审定结算 13,980 万元，超概算 10.95%，调概程序缺失'
    ],
    suggestion: '结合 engb-vh-002/009 穿透核查软基与土方真实性；超红线变更补办审批并追责，结算审核从严核减。'
  },
  {
    id: 'engb-vh-008',
    ruleCode: 'R3',
    projectId: 'engb-pj-05',
    projectName: '老旧小区改造配套管网工程',
    visaNo: '变更签证汇总（9 份）',
    part: '项目整体',
    title: '变更签证累计 760 万元，占合同价 14.8%（超 10% 红线）',
    amountWan: 760.0,
    exposureWan: 248.0,
    level: 'MID',
    visaDate: '2026-05-20',
    eventDate: '2026-05-20',
    evidence: [
      '合同价 5,120 万元，变更签证累计 760 万元，占比 14.84%',
      '超红线部分 248.0 万元（演示测算口径）',
      '管网迁改与管沟回填签证占比较高，部分缺少权属单位确认'
    ],
    suggestion: '补充管网迁改权属确认与现场计量资料，超红线部分补办审批；无佐证签证不予结算。'
  },
  {
    id: 'engb-vh-009',
    ruleCode: 'R4',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    visaNo: 'QZ-2025-118A / B / C / D',
    part: 'K2+300–K2+680 路基',
    title: '同一软基换填事项拆分为 4 笔签证（合计 342 万元）',
    amountWan: 342.0,
    exposureWan: 342.0,
    level: 'HIGH',
    visaDate: '2025-10-28',
    eventDate: '2025-08-19',
    evidence: [
      'QZ-2025-118A–D 同日申报，金额分别为 92、88、84、78 万元，均低于 100 万元分级审批阈值',
      '四份签证部位、事由、施工单位完全相同，合计 342 万元',
      '与 QZ-2025-118（engb-vh-002）为同一事项',
      '审批流显示四笔均由项目分管领导一人审批，未上集体决策'
    ],
    suggestion: '合并为同一事项按总额重新履行审批与招标采购程序；核查是否存在规避招标与越权审批，相关签证暂缓结算。'
  },
  {
    id: 'engb-vh-010',
    ruleCode: 'R4',
    projectId: 'engb-pj-06',
    projectName: '智慧园区信息化一期工程',
    visaNo: 'QZ-2026-229A–F',
    part: '园区二期周界与车库',
    title: '监控点位扩容拆分为 6 笔签证（合计 312 万元）',
    amountWan: 312.0,
    exposureWan: 312.0,
    level: 'MID',
    visaDate: '2026-04-15',
    eventDate: '2026-03-28',
    evidence: [
      '6 笔签证金额 48–58 万元，均低于 60 万元审批阈值，申报日期集中在 7 天内',
      '点位扩容无立项变更与设计变更文件',
      '平台接入清单与签证点位数量不一致（相差 136 个）'
    ],
    suggestion: '合并核查变更必要性与点位真实性，按平台实际接入数量计量，拆分审批问题移送项目管理部门。'
  },
  {
    id: 'engb-vh-011',
    ruleCode: 'R5',
    projectId: 'engb-pj-01',
    projectName: '华南智能制造基地一期工程',
    visaNo: 'QZ-2026-016',
    part: '地下室底板钢筋',
    title: '签证钢筋量 1,280t 与隐蔽验收 1,196t 相差 84t',
    amountWan: 41.6,
    exposureWan: 41.6,
    level: 'HIGH',
    visaDate: '2026-01-15',
    eventDate: '2025-12-28',
    evidence: [
      '签证 QZ-2026-016 申报底板钢筋增量 1,280t',
      '隐蔽验收记录 YB-2025-102 附钢筋隐蔽图与配料单，合计 1,196t',
      '钢筋进场报验单与复试报告可追溯总量',
      '差额 84t 对应金额约 41.6 万元（演示测算）'
    ],
    suggestion: '以隐蔽验收记录与进场台账为准核减 84t 对应价款，核查钢筋翻样与下料记录，必要时现场盘点。'
  },
  {
    id: 'engb-vh-012',
    ruleCode: 'R5',
    projectId: 'engb-pj-04',
    projectName: '数据中心机房机电安装工程',
    visaNo: 'QZ-2026-044',
    part: '3F–4F 弱电井管线',
    title: '管线预埋签证长度 12,600m 与隐蔽记录 10,980m 不符',
    amountWan: 36.4,
    exposureWan: 36.4,
    level: 'MID',
    visaDate: '2026-03-08',
    eventDate: '2026-02-26',
    evidence: [
      '签证申报线管敷设 12,600m',
      '隐蔽工程验收记录与影像显示 10,980m',
      '监理旁站记录未覆盖全部楼层',
      '材料领用台账与签证量基本匹配，需进一步核实'
    ],
    suggestion: '按隐蔽验收与材料领用双口径复核，差额 1,620m 对应 36.4 万元暂不计量，督促监理补全旁站资料。'
  },
  {
    id: 'engb-vh-013',
    ruleCode: 'R5',
    projectId: 'engb-pj-05',
    projectName: '老旧小区改造配套管网工程',
    visaNo: 'QZ-2026-061',
    part: '小区东门管沟',
    title: '管沟回填土方 8,400m³ 无隐蔽验收记录',
    amountWan: 18.9,
    exposureWan: 18.9,
    level: 'MID',
    visaDate: '2026-04-02',
    eventDate: '2026-03-20',
    evidence: [
      '签证申报回填土方 8,400m³，无对应隐蔽验收记录',
      '监理日志记载回填段存在但未记录方量',
      '无土方外运与取土场凭证，压实度检测报告缺失'
    ],
    suggestion: '要求补充测量成果与检测报告，无法补充的 18.9 万元不予结算；核查监理履职与现场签证流程。'
  },
  {
    id: 'engb-vh-014',
    ruleCode: 'R6',
    projectId: 'engb-pj-03',
    projectName: '集团总部大楼装修改造工程',
    visaNo: '结算前集中签认 11 份',
    part: '项目整体',
    title: '结算报审前 30 天集中签认 11 份合计 412 万元',
    amountWan: 412.0,
    exposureWan: 128.0,
    level: 'MID',
    visaDate: '2026-05-28',
    eventDate: '2026-05-28',
    evidence: [
      '结算报审日 2026-06-27，前 30 天内签认签证 11 份、金额 412 万元，占变更签证总额 47.9%',
      '其中 4 份签证缺现场影像与监理日志佐证',
      '多份签证日期集中在 5 月 25–28 日'
    ],
    suggestion: '逐份核查时效性与原始佐证，缺证部分 128.0 万元在结算审核中核减，并通报事后补签行为。'
  },
  {
    id: 'engb-vh-015',
    ruleCode: 'R6',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    visaNo: '结算前集中签认 8 份',
    part: '项目整体',
    title: '结算报审前 30 天集中签认 8 份合计 268 万元',
    amountWan: 268.0,
    exposureWan: 76.0,
    level: 'LOW',
    visaDate: '2026-06-02',
    eventDate: '2026-06-02',
    evidence: [
      '结算报审日 2026-07-01，前 30 天签认 8 份、金额 268 万元',
      '其中 2 份资料不完整，涉及 76.0 万元',
      '其余签证具备隐蔽记录与影像，暂未发现重复'
    ],
    suggestion: '补充完善资料后正常审核，资料缺失部分 76.0 万元暂缓计量，纳入结算复核底稿。'
  }
];

export const ENG_VISA_RULE_MAP: Record<string, EngVisaRuleDef> = Object.fromEntries(
  ENG_VISA_RULES.map(r => [r.code, r])
);

export interface EngVisaTotals {
  count: number;
  amountWan: number;
  exposureWan: number;
  high: number;
  mid: number;
  low: number;
  byRule: Record<string, { count: number; amountWan: number; exposureWan: number }>;
}

export function sumVisaHits(rows: EngVisaHit[]): EngVisaTotals {
  const byRule: EngVisaTotals['byRule'] = {};
  for (const r of ENG_VISA_RULES) byRule[r.code] = { count: 0, amountWan: 0, exposureWan: 0 };
  const t: EngVisaTotals = { count: rows.length, amountWan: 0, exposureWan: 0, high: 0, mid: 0, low: 0, byRule };
  for (const h of rows) {
    t.amountWan += h.amountWan;
    t.exposureWan += h.exposureWan;
    if (h.level === 'HIGH') t.high += 1;
    if (h.level === 'MID') t.mid += 1;
    if (h.level === 'LOW') t.low += 1;
    const bucket = byRule[h.ruleCode];
    if (bucket) {
      bucket.count += 1;
      bucket.amountWan += h.amountWan;
      bucket.exposureWan += h.exposureWan;
    }
  }
  return t;
}

/* ---------------------------------- 结算审核 ---------------------------------- */

export type EngReviewMode = 'OUT' | 'SELF';

export interface EngSettleExtra {
  projectId: string;
  reviewerOrg: string;
  reviewMode: EngReviewMode;
  /** 委外 / 初审审定金额（万元） */
  initialApprovedWan: number;
  /** 审计复核差异（初审审定 − 复核审定，万元） */
  recheckDiffWan: number;
  qualityScore: number;
  recheckSampled: boolean;
}

export const ENG_SETTLE_EXTRA: EngSettleExtra[] = [
  {
    projectId: 'engb-pj-01',
    reviewerOrg: '华南造价咨询有限公司',
    reviewMode: 'OUT',
    initialApprovedWan: 47680,
    recheckDiffWan: 560,
    qualityScore: 88,
    recheckSampled: true
  },
  {
    projectId: 'engb-pj-02',
    reviewerOrg: '肇庆公正造价咨询有限公司',
    reviewMode: 'OUT',
    initialApprovedWan: 14120,
    recheckDiffWan: 140,
    qualityScore: 82,
    recheckSampled: true
  },
  {
    projectId: 'engb-pj-03',
    reviewerOrg: '广东建科工程咨询有限公司',
    reviewMode: 'OUT',
    initialApprovedWan: 3920,
    recheckDiffWan: 60,
    qualityScore: 74,
    recheckSampled: true
  },
  {
    projectId: 'engb-pj-04',
    reviewerOrg: '集团审计部（自审）',
    reviewMode: 'SELF',
    initialApprovedWan: 8720,
    recheckDiffWan: 0,
    qualityScore: 92,
    recheckSampled: false
  },
  {
    projectId: 'engb-pj-05',
    reviewerOrg: '肇庆衡信工程造价咨询有限公司',
    reviewMode: 'OUT',
    initialApprovedWan: 5720,
    recheckDiffWan: 160,
    qualityScore: 77,
    recheckSampled: true
  },
  {
    projectId: 'engb-pj-06',
    reviewerOrg: '集团审计部（自审）',
    reviewMode: 'SELF',
    initialApprovedWan: 2790,
    recheckDiffWan: 0,
    qualityScore: 93,
    recheckSampled: false
  }
];

export interface EngSettleRow extends EngProjectCost {
  reductionWan: number;
  reductionRate: number;
  reviewerOrg: string;
  reviewMode: EngReviewMode;
  initialApprovedWan: number;
  recheckDiffWan: number;
  qualityScore: number;
  recheckSampled: boolean;
}

export function buildSettleRows(): EngSettleRow[] {
  return ENG_PROJECTS.map(p => {
    const extra = ENG_SETTLE_EXTRA.find(e => e.projectId === p.id);
    const reductionWan = p.submittedWan - p.approvedWan;
    return {
      ...p,
      reductionWan,
      reductionRate: rateOf(reductionWan, p.submittedWan),
      reviewerOrg: extra?.reviewerOrg || '未委托',
      reviewMode: extra?.reviewMode || 'SELF',
      initialApprovedWan: extra?.initialApprovedWan ?? p.approvedWan,
      recheckDiffWan: extra?.recheckDiffWan ?? 0,
      qualityScore: extra?.qualityScore ?? 0,
      recheckSampled: extra?.recheckSampled ?? false
    };
  });
}

export interface EngDispute {
  id: string;
  projectId: string;
  projectName: string;
  matter: string;
  claimWan: number;
  auditOpinion: string;
  involvedWan: number;
  status: 'PENDING' | 'NEGOTIATING' | 'SETTLED' | 'HOLD';
  basis: string;
}

export const ENG_DISPUTES: EngDispute[] = [
  {
    id: 'engb-dp-01',
    projectId: 'engb-pj-01',
    projectName: '华南智能制造基地一期工程',
    matter: '钢筋材料价差调整口径（信息价 ±5% 风险幅度）',
    claimWan: 386.0,
    auditOpinion: '按合同专用条款约定的风险幅度调整，超幅部分演示测算核减 214.0 万元',
    involvedWan: 386.0,
    status: 'NEGOTIATING',
    basis: '施工合同专用条款第 12.1 条、施工期造价信息价'
  },
  {
    id: 'engb-dp-02',
    projectId: 'engb-pj-02',
    projectName: '肇庆高新区市政道路二期工程',
    matter: '软基处理签证真实性（关联 engb-vh-002 / engb-vh-009）',
    claimWan: 142.0,
    auditOpinion: '资料缺失且涉嫌拆分，核查完成前暂不计量',
    involvedWan: 142.0,
    status: 'PENDING',
    basis: '隐蔽验收记录、地勘报告、监理旁站记录'
  },
  {
    id: 'engb-dp-03',
    projectId: 'engb-pj-03',
    projectName: '集团总部大楼装修改造工程',
    matter: '精装修石材品牌替换价差',
    claimWan: 96.0,
    auditOpinion: '已达成一致：缺少甲方认价部分核减 58.0 万元',
    involvedWan: 96.0,
    status: 'SETTLED',
    basis: '材料认价单、采购合同、市场询价记录'
  },
  {
    id: 'engb-dp-04',
    projectId: 'engb-pj-05',
    projectName: '老旧小区改造配套管网工程',
    matter: '土方外运运距签证（申报 12km，实测约 8km）',
    claimWan: 42.0,
    auditOpinion: '暂缓认定，待 GPS 轨迹、弃土场凭证与运输联单补齐后复核',
    involvedWan: 42.0,
    status: 'HOLD',
    basis: '签证单 QZ-2026-058、运输车辆 GPS 数据、弃土场签收单'
  },
  {
    id: 'engb-dp-05',
    projectId: 'engb-pj-04',
    projectName: '数据中心机房机电安装工程',
    matter: '机房系统调试费计取费率',
    claimWan: 28.0,
    auditOpinion: '已达成一致：按安装工程定额调试费率下调，核减 12.0 万元',
    involvedWan: 28.0,
    status: 'SETTLED',
    basis: '安装工程费用定额、合同计价条款'
  }
];

export interface EngReductionReason {
  id: string;
  category: string;
  amountWan: number;
  count: number;
  note: string;
}

export const ENG_REDUCTION_REASONS: EngReductionReason[] = [
  {
    id: 'engb-rr-01',
    category: '工程量虚增',
    amountWan: 1700,
    count: 38,
    note: '多计工程量、重复计量、与竣工图及隐蔽记录不符'
  },
  {
    id: 'engb-rr-02',
    category: '高套定额 / 单价',
    amountWan: 990,
    count: 21,
    note: '高套子目、换算错误、综合单价偏离信息价与历史中标价'
  },
  {
    id: 'engb-rr-03',
    category: '材料价差不实',
    amountWan: 770,
    count: 17,
    note: '未按合同风险幅度调整、认价单缺失、以次充好'
  },
  {
    id: 'engb-rr-04',
    category: '签证变更依据不足',
    amountWan: 530,
    count: 14,
    note: '事后补签、重复签证、无隐蔽验收与影像佐证'
  },
  {
    id: 'engb-rr-05',
    category: '未扣甲供材及预付款',
    amountWan: 310,
    count: 9,
    note: '甲供材、预付款抵扣、质保金扣留不到位'
  },
  {
    id: 'engb-rr-06',
    category: '取费及其他',
    amountWan: 160,
    count: 6,
    note: '取费基数、税金、规费与索赔费用计取不合规'
  }
];

export interface EngReviewerQuality {
  id: string;
  org: string;
  mode: EngReviewMode;
  projectCount: number;
  submittedWan: number;
  initialReductionRate: number;
  recheckDiffRate: number;
  sampleRate: number;
  score: number;
  grade: 'A' | 'B' | 'C';
  issue: string;
}

export const ENG_REVIEWER_QUALITY: EngReviewerQuality[] = [
  {
    id: 'engb-qc-01',
    org: '华南造价咨询有限公司',
    mode: 'OUT',
    projectCount: 1,
    submittedWan: 49980,
    initialReductionRate: 4.6,
    recheckDiffRate: 1.17,
    sampleRate: 100,
    score: 88,
    grade: 'B',
    issue: '成果底稿较完整，复核差异主要为钢筋价差口径，建议统一信息价风险幅度执行口径'
  },
  {
    id: 'engb-qc-02',
    org: '肇庆公正造价咨询有限公司',
    mode: 'OUT',
    projectCount: 1,
    submittedWan: 14620,
    initialReductionRate: 3.42,
    recheckDiffRate: 0.99,
    sampleRate: 100,
    score: 82,
    grade: 'B',
    issue: '软基处理签证核实不充分，初审未识别拆分签证风险'
  },
  {
    id: 'engb-qc-03',
    org: '广东建科工程咨询有限公司',
    mode: 'OUT',
    projectCount: 1,
    submittedWan: 4010,
    initialReductionRate: 2.24,
    recheckDiffRate: 1.53,
    sampleRate: 100,
    score: 74,
    grade: 'C',
    issue: '初审核减率偏低、复审差异率偏高，精装修材料询价与认价底稿不足，建议扣减咨询费并加强复核'
  },
  {
    id: 'engb-qc-04',
    org: '肇庆衡信工程造价咨询有限公司',
    mode: 'OUT',
    projectCount: 1,
    submittedWan: 5980,
    initialReductionRate: 4.35,
    recheckDiffRate: 2.8,
    sampleRate: 100,
    score: 77,
    grade: 'C',
    issue: '土方运距与签证核实不到位，复审差异率最高，建议纳入委外机构重点跟踪名单'
  },
  {
    id: 'engb-qc-05',
    org: '集团审计部（自审）',
    mode: 'SELF',
    projectCount: 2,
    submittedWan: 11900,
    initialReductionRate: 3.28,
    recheckDiffRate: 0,
    sampleRate: 100,
    score: 92,
    grade: 'A',
    issue: '自审项目复核到位；需保持独立性，重大项目仍应引入外部造价咨询交叉复核'
  }
];

export interface EngRecheckSample {
  id: string;
  org: string;
  projectName: string;
  initialWan: number;
  recheckWan: number;
  diffWan: number;
  conclusion: string;
}

export const ENG_RECHECK_SAMPLES: EngRecheckSample[] = [
  {
    id: 'engb-qcr-01',
    org: '华南造价咨询有限公司',
    projectName: '华南智能制造基地一期工程',
    initialWan: 47680,
    recheckWan: 47120,
    diffWan: 560,
    conclusion: '维持复核核减：钢筋价差与工程量'
  },
  {
    id: 'engb-qcr-02',
    org: '肇庆公正造价咨询有限公司',
    projectName: '肇庆高新区市政道路二期工程',
    initialWan: 14120,
    recheckWan: 13980,
    diffWan: 140,
    conclusion: '核减：软基签证证据不足部分'
  },
  {
    id: 'engb-qcr-03',
    org: '广东建科工程咨询有限公司',
    projectName: '集团总部大楼装修改造工程',
    initialWan: 3920,
    recheckWan: 3860,
    diffWan: 60,
    conclusion: '退回补充询价后核减'
  },
  {
    id: 'engb-qcr-04',
    org: '肇庆衡信工程造价咨询有限公司',
    projectName: '老旧小区改造配套管网工程',
    initialWan: 5720,
    recheckWan: 5560,
    diffWan: 160,
    conclusion: '核减：土方运距与回填方量'
  },
  {
    id: 'engb-qcr-05',
    org: '集团审计部（自审）',
    projectName: '数据中心机房机电安装工程',
    initialWan: 8720,
    recheckWan: 8720,
    diffWan: 0,
    conclusion: '维持初审结论'
  }
];

/* ---------------------------------- 专属审计程序清单 ---------------------------------- */

export interface EngCheckItem {
  id: string;
  phase: '计划准备' | '现场实施' | '结算审核' | '报告整改';
  catalogCode: string;
  name: string;
  procedure: string;
  evidence: string;
  risk: string;
}

export const ENG_CHECKLIST: EngCheckItem[] = [
  {
    id: 'engb-cl-01',
    phase: '计划准备',
    catalogCode: 'P-01',
    name: '立项与概算执行审计',
    procedure: '收集可研、概算批复、初步设计与调概文件，编制概算—合同—变更—结算四算对比，测算超概率并核查调概程序。',
    evidence: '可研与概算批复、四算对比表、调概审批文件、投资计划',
    risk: '决策失误、概算失控、未批先建'
  },
  {
    id: 'engb-cl-02',
    phase: '计划准备',
    catalogCode: 'P-02',
    name: '建设程序与资料完整性检查',
    procedure: '按立项、用地、规划、施工许可、质监安监、竣工验收时序逐项核对手续与日期。',
    evidence: '证照台账、报批报建文件、竣工验收备案表',
    risk: '未批先建、建设程序缺失'
  },
  {
    id: 'engb-cl-03',
    phase: '计划准备',
    catalogCode: 'P-03',
    name: '招投标过程审计',
    procedure: '施工估算价 400 万元以上项目全查招标公告、文件、评标报告、中标通知书与合同，核查围标串标特征。',
    evidence: '招标文件、投标文件、评标资料、中标通知书、电子采购平台日志',
    risk: '规避招标、围标串标、明招暗定'
  },
  {
    id: 'engb-cl-04',
    phase: '现场实施',
    catalogCode: 'P-04',
    name: '合同条款与履约审计',
    procedure: '审查价款、结算方式、变更调价、违约条款与招投标文件一致性，排查黑白合同与条款背离。',
    evidence: '施工合同及补充协议、招投标文件、履约台账',
    risk: '黑白合同、条款背离、索赔失控'
  },
  {
    id: 'engb-cl-05',
    phase: '现场实施',
    catalogCode: 'P-05',
    name: '监理履职与隐蔽工程检查',
    procedure: '核对监理日志、旁站记录、材料报验与隐蔽验收资料，结合现场影像与踏勘核实工程实体。',
    evidence: '监理日志、旁站记录、隐蔽验收记录、材料报验单、现场影像',
    risk: '监理失职、质量隐患、签证失真'
  },
  {
    id: 'engb-cl-06',
    phase: '现场实施',
    catalogCode: 'P-06',
    name: '变更签证穿透核查（六类规则）',
    procedure: '运行先签后干、重复签证、超比例、拆分、隐蔽不一致、集中补签模型，逐笔下钻证据链并编制核查底稿。',
    evidence: '签证台账、审批流、影像、隐蔽记录、监理日志、BIM 算量',
    risk: '虚假签证、重复计价、违规变更'
  },
  {
    id: 'engb-cl-07',
    phase: '现场实施',
    catalogCode: 'P-07',
    name: '进度款与资金支付审计',
    procedure: '按合同与已完合格工程量复核累计付款比例、预付款抵扣、质保金与履约保证金扣留。',
    evidence: '付款流水、进度报表、发票、预付款台账、质保金台账',
    risk: '超付进度款、资金损失'
  },
  {
    id: 'engb-cl-08',
    phase: '结算审核',
    catalogCode: 'P-08',
    name: '竣工结算审核',
    procedure: '复核工程量计算书、定额套用、材料价格、取费标准与甲供材扣回，必要时现场丈量，形成核减台账与争议清单。',
    evidence: '结算书、工程量计算书、造价信息价、认价单、BIM 算量模型',
    risk: '高估冒算、结算虚增'
  },
  {
    id: 'engb-cl-09',
    phase: '结算审核',
    catalogCode: 'P-09',
    name: '委外审与造价咨询质量复核',
    procedure: '复核机构选聘、咨询合同、审核底稿与复审差异，按不低于 40% 比例抽检并评价成果质量与收费。',
    evidence: '采购与选聘资料、咨询合同、初审底稿、复审记录、质量评价表',
    risk: '中介机构履职不到位、复审差异大'
  },
  {
    id: 'engb-cl-10',
    phase: '结算审核',
    catalogCode: 'P-10',
    name: '竣工验收与竣工决算审计',
    procedure: '核查验收程序、专项验收、竣工决算报表与交付资产清单一致性，关注未验先投与决算滞后。',
    evidence: '验收报告、专项验收文件、决算报表、资产移交清单',
    risk: '未验先投、决算滞后、资产漏记'
  },
  {
    id: 'engb-cl-11',
    phase: '报告整改',
    catalogCode: 'P-11',
    name: '投资效益后评价',
    procedure: '对比可研预期产能、工期、投资与实际运营指标，分析偏差原因并评价投资效益。',
    evidence: '可研报告、运营报表、财务决算、后评价底稿',
    risk: '投资浪费、效益低下'
  },
  {
    id: 'engb-cl-12',
    phase: '报告整改',
    catalogCode: 'P-08',
    name: '问题定性与审计底稿',
    procedure: '对照法规依据与专项问题定性库，一事一底稿，记录事实、证据、依据、金额与定性意见。',
    evidence: '审计底稿、证据清单、法规条款摘录、被审计单位说明',
    risk: '定性不准、证据不足'
  },
  {
    id: 'engb-cl-13',
    phase: '报告整改',
    catalogCode: 'P-10',
    name: '审计报告与征求意见',
    procedure: '汇总四算、签证、结算与外协复核结果形成报告草稿，就争议事项征求被审计单位意见并留存交换记录。',
    evidence: '报告草稿、征求意见稿、反馈意见与采纳说明',
    risk: '报告失实、争议未闭环'
  },
  {
    id: 'engb-cl-14',
    phase: '报告整改',
    catalogCode: 'P-11',
    name: '整改跟踪与核减款项回收',
    procedure: '建立问题整改清单，明确责任人与期限，跟踪核减款项回收、追责建议落实与制度修订。',
    evidence: '整改台账、回款凭证、追责文件、制度修订记录',
    risk: '整改不到位、损失未追回'
  }
];

export interface EngCheckState {
  checked: boolean;
  executor: string;
  conclusion: string;
  executedAt: string;
}

export function createInitialCheckState(): Record<string, EngCheckState> {
  const map: Record<string, EngCheckState> = {};
  for (const item of ENG_CHECKLIST) {
    map[item.id] = { checked: false, executor: '', conclusion: '', executedAt: '' };
  }
  return map;
}

/* ---------------------------------- 本地 AI 研判（确定性规则） ---------------------------------- */

export interface EngAiRisk {
  level: EngVisaLevel;
  title: string;
  detail: string;
}

export interface EngAiEvidence {
  item: string;
  status: 'READY' | 'TODO';
  source: string;
}

export interface EngAiOutlineSection {
  heading: string;
  points: string[];
}

export interface EngAiSnapshot {
  generatedAt: string;
  catalogName: string;
  risks: EngAiRisk[];
  evidence: EngAiEvidence[];
  outline: EngAiOutlineSection[];
}

export function engLevelText(level: EngVisaLevel): string {
  if (level === 'HIGH') return '高';
  if (level === 'MID') return '中';
  return '低';
}

export function disputeStatusText(status: EngDispute['status']): string {
  if (status === 'SETTLED') return '已达成';
  if (status === 'HOLD') return '暂缓';
  if (status === 'NEGOTIATING') return '协商中';
  return '待核查';
}

export function evidenceStatusText(status: EngAiEvidence['status']): string {
  return status === 'READY' ? '已具备' : '待补充';
}

export function buildEngAiSnapshot(): EngAiSnapshot {
  const cost = sumCost(ENG_PROJECTS);
  const visa = sumVisaHits(ENG_VISA_HITS);
  const settleRows = buildSettleRows();
  const topRate = [...settleRows].sort((a, b) => b.reductionRate - a.reductionRate)[0];
  const cGrades = ENG_REVIEWER_QUALITY.filter(q => q.grade === 'C');
  const overRows = ENG_PROJECTS.filter(p => execRateOf(p) > 110);
  const overText = overRows
    .map(
      p =>
        `${p.name}（审定 ${fmtWan(p.approvedWan)} 万元 / 概算 ${fmtWan(p.estimateWan)} 万元，超概 ${pctText(execRateOf(p) - 100)}）`
    )
    .join('；');

  const risks: EngAiRisk[] = [
    {
      level: 'HIGH',
      title: `超概算项目 ${overRows.length} 个，需核查调概程序`,
      detail: `按审定结算口径，${overText}；合计概算 ${fmtWan(overRows.reduce((s, p) => s + p.estimateWan, 0))} 万元、审定结算 ${fmtWan(overRows.reduce((s, p) => s + p.approvedWan, 0))} 万元（项目涉及金额口径，非问题金额）。`
    },
    {
      level: 'HIGH',
      title: `变更签证模型命中 ${visa.count} 条，高风险 ${visa.high} 条`,
      detail: `扫描命中涉及金额合计 ${fmtWan(visa.amountWan)} 万元（扫描口径，跨规则与同事项可能重叠，不能直接相加为问题金额）；演示测算初步风险敞口合计 ${fmtWan(visa.exposureWan)} 万元，其中高风险 ${visa.high} 条、中风险 ${visa.mid} 条、低风险 ${visa.low} 条，需逐笔下钻取证后认定。`
    },
    {
      level: 'HIGH',
      title: `结算综合核减率 ${pctText(cost.reductionRate)}，${topRate.name} 核减率最高`,
      detail: `送审结算 ${fmtWan(cost.submittedWan)} 万元、审定 ${fmtWan(cost.approvedWan)} 万元、核减 ${fmtWan(cost.reductionWan)} 万元（结算审核口径）；核减率最高为 ${topRate.name} ${pctText(topRate.reductionRate)}，争议事项 ${ENG_DISPUTES.length} 项（待核查 / 协商 / 暂缓 ${ENG_DISPUTES.filter(d => d.status !== 'SETTLED').length} 项）。`
    },
    {
      level: 'MID',
      title: `变更超合同价 10% 红线项目 ${cost.changeOverContractCount} 个`,
      detail: `集团总部大楼装修改造工程变更占合同价 28.20%、肇庆高新区市政道路二期 18.01%、老旧小区配套管网 14.84%，均未见完整变更审批与调概程序。`
    },
    {
      level: 'MID',
      title: `委外协审质量评价 ${cGrades.length} 家 C 级机构`,
      detail: `${cGrades.map(q => `${q.org}（评分 ${q.score}，复审差异率 ${q.recheckDiffRate}%）`).join('；')}；建议按合同扣减咨询费并纳入重点跟踪，复核抽检比例不低于 40%。`
    }
  ];

  const evidence: EngAiEvidence[] = [
    { item: '概算—合同—变更—结算四算台账（6 个项目）', status: 'READY', source: '本页 engb 演示数据 ENG_PROJECTS' },
    {
      item: '变更签证穿透命中明细与证据链索引（15 条）',
      status: 'READY',
      source: 'ENG_VISA_HITS（含签证单 / 隐蔽记录 / 监理日志编号）'
    },
    {
      item: '送审—审定—核减结算台账与审减原因分类',
      status: 'READY',
      source: 'ENG_PROJECTS + ENG_SETTLE_EXTRA + ENG_REDUCTION_REASONS'
    },
    { item: '委外协审质量评价与复核抽检记录', status: 'READY', source: 'ENG_REVIEWER_QUALITY / ENG_RECHECK_SAMPLES' },
    { item: '专项目录方法链（依据 / 程序 / 指标）', status: 'READY', source: "getSpecialType('special/eng')" },
    { item: '超概项目概算调整批复与决策会议纪要', status: 'TODO', source: '需向投资计划 / 工程管理部门调取' },
    { item: '签证事项现场影像、施工与监理日志原件', status: 'TODO', source: '需现场审计组核验并归档' },
    { item: '甲供材领用、预付款抵扣与质保金扣留明细', status: 'TODO', source: '需向司库 / 供应链 / 财务部门调取' },
    { item: '争议事项协商纪要、GPS 运距与弃土场凭证', status: 'TODO', source: '需补充取证并由被审计单位确认' },
    { item: '委外审咨询合同、初审底稿与收费记录', status: 'TODO', source: '需向采购与造价管理部门调取' }
  ];

  const outline: EngAiOutlineSection[] = [
    {
      heading: '一、审计概况',
      points: [
        `审计依据：以《招标投标法》《建设工程价款结算暂行办法》及集团工程、造价、变更签证管理制度为基础（目录口径 ${getSpecialType(ENG_BENCH_KEY)?.basis.length ?? 0} 项）。`,
        `审计范围：${getSpecialType(ENG_BENCH_KEY)?.scope ?? '集团及所属企业工程建设项目'}`,
        `审计程序：按目录 ${getSpecialType(ENG_BENCH_KEY)?.programs.length ?? 0} 项程序与本页 14 项专属 checklist 实施，演示数据覆盖 6 个项目。`
      ]
    },
    {
      heading: '二、四算对比与概算执行情况',
      points: [
        `概算合计 ${fmtWan(cost.estimateWan)} 万元、合同价合计 ${fmtWan(cost.contractWan)} 万元、变更签证累计 ${fmtWan(cost.changeWan)} 万元、审定结算合计 ${fmtWan(cost.approvedWan)} 万元（项目涉及金额口径）。`,
        `超概算 10% 以上项目 ${overRows.length} 个：${overText}。`,
        '概算执行率与超概预警、量价偏差 Top 详见造价穿透看板。'
      ]
    },
    {
      heading: '三、变更签证穿透核查发现',
      points: [
        `六类规则共命中 ${visa.count} 条（高 ${visa.high} / 中 ${visa.mid} / 低 ${visa.low}），扫描涉及金额 ${fmtWan(visa.amountWan)} 万元，初步风险敞口 ${fmtWan(visa.exposureWan)} 万元（均为演示测算，需逐笔取证认定）。`,
        '典型问题：先签后干、同一部位重复签证、变更超合同价 10%、大额签证拆分、签证与隐蔽验收不一致、结算前集中补签。',
        '逐笔证据链、建议程序与核查状态见「变更签证穿透模型」。'
      ]
    },
    {
      heading: '四、竣工结算审核情况',
      points: [
        `送审 ${fmtWan(cost.submittedWan)} 万元、审定 ${fmtWan(cost.approvedWan)} 万元、核减 ${fmtWan(cost.reductionWan)} 万元，综合核减率 ${pctText(cost.reductionRate)}。`,
        `核减原因结构：${ENG_REDUCTION_REASONS.map(r => `${r.category} ${fmtWan(r.amountWan)} 万元`).join('、')}。`,
        `争议事项 ${ENG_DISPUTES.length} 项，其中未达成一致 ${ENG_DISPUTES.filter(d => d.status !== 'SETTLED').length} 项，需在报告中披露并跟踪。`
      ]
    },
    {
      heading: '五、委外协审质量评价',
      points: [
        `评价委外 / 自审机构 ${ENG_REVIEWER_QUALITY.length} 家，C 级 ${cGrades.length} 家：${cGrades.map(q => q.org).join('、') || '无'}。`,
        '复审抽检差异与咨询费扣减建议见结算审核模块。'
      ]
    },
    {
      heading: '六、审计发现、定性与处理建议',
      points: risks.map(r => `【${engLevelText(r.level)}风险】${r.title}：${r.detail}`)
    },
    {
      heading: '七、整改跟踪与附件',
      points: [
        '建立问题整改清单，明确责任人、期限与核减款项回收安排；',
        '附件：四算对比表、签证命中明细、结算核减台账、争议事项清单、外协质量评价表、审计程序执行记录（演示内存态）。'
      ]
    }
  ];

  return {
    generatedAt: nowText(),
    catalogName: getSpecialType(ENG_BENCH_KEY)?.name ?? '工程审计',
    risks,
    evidence,
    outline
  };
}

/* ---------------------------------- Word 草稿 HTML ---------------------------------- */

function tableHtml(headers: string[], rows: Array<Array<string | number>>): string {
  const head = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** 审计报告草稿正文（供 downloadWord 导出 .doc） */
export function buildEngReportBodyHtml(): string {
  const snap = buildEngAiSnapshot();
  const cost = sumCost(ENG_PROJECTS);
  const visa = sumVisaHits(ENG_VISA_HITS);
  const settleRows = buildSettleRows();
  const catalog = getSpecialType(ENG_BENCH_KEY);

  const sections: string[] = [];
  sections.push(
    `<p class="meta">报告生成时间：${escapeHtml(snap.generatedAt)}（前端演示数据，刷新后复位；本报告为 AI 依据本页确定性规则生成的草稿，AI 只给建议、不修改业务事实，正式报告须经审计组复核取证）</p>`
  );

  sections.push('<h2>一、审计概况</h2>');
  sections.push(
    `<p>专项名称：${escapeHtml(snap.catalogName)}（目录编号 ${escapeHtml(catalog?.code ?? '—')}）。${escapeHtml(catalog?.summary ?? '')}</p>`
  );
  sections.push(`<p>审计范围：${escapeHtml(catalog?.scope ?? '—')}</p>`);
  sections.push(
    `<p>审计依据：${(catalog?.basis ?? []).map(b => `${escapeHtml(b.name)}（${escapeHtml(b.clause)}）`).join('；')}。</p>`
  );

  sections.push('<h2>二、四算对比与概算执行</h2>');
  sections.push(
    tableHtml(
      ['项目编号', '项目名称', '概算(万元)', '合同(万元)', '变更(万元)', '送审(万元)', '审定(万元)', '概算执行率'],
      ENG_PROJECTS.map(p => [
        p.code,
        p.name,
        fmtWan(p.estimateWan),
        fmtWan(p.contractWan),
        fmtWan(p.changeWan),
        fmtWan(p.submittedWan),
        fmtWan(p.approvedWan),
        pctText(execRateOf(p))
      ])
    )
  );
  sections.push(
    `<p>合计（项目涉及金额口径）：概算 ${fmtWan(cost.estimateWan)} 万元、合同 ${fmtWan(cost.contractWan)} 万元、变更 ${fmtWan(cost.changeWan)} 万元、送审 ${fmtWan(cost.submittedWan)} 万元、审定 ${fmtWan(cost.approvedWan)} 万元；超概算 10% 以上项目 ${cost.overEstimateCount} 个。</p>`
  );

  sections.push('<h2>三、变更签证穿透核查</h2>');
  sections.push(
    tableHtml(
      ['规则', '命中数', '涉及金额(万元，扫描口径)', '初步风险敞口(万元，测算)'],
      ENG_VISA_RULES.map(r => [
        r.name,
        visa.byRule[r.code]?.count ?? 0,
        fmtWan(visa.byRule[r.code]?.amountWan ?? 0),
        fmtWan(visa.byRule[r.code]?.exposureWan ?? 0)
      ])
    )
  );
  sections.push(
    `<p>合计命中 ${visa.count} 条（高 ${visa.high} / 中 ${visa.mid} / 低 ${visa.low}），扫描涉及金额 ${fmtWan(visa.amountWan)} 万元（跨规则、同事项可能重叠，非审定问题金额），初步风险敞口 ${fmtWan(visa.exposureWan)} 万元（演示测算，非最终结论）。</p>`
  );
  sections.push(
    tableHtml(
      ['命中编号', '规则', '项目', '签证/事项', '涉及金额', '敞口', '等级', '建议程序'],
      ENG_VISA_HITS.map(h => [
        h.id,
        ENG_VISA_RULE_MAP[h.ruleCode]?.short ?? h.ruleCode,
        h.projectName,
        h.title,
        fmtWan(h.amountWan),
        fmtWan(h.exposureWan),
        engLevelText(h.level),
        h.suggestion
      ])
    )
  );

  sections.push('<h2>四、竣工结算审核</h2>');
  sections.push(
    tableHtml(
      ['项目', '送审(万元)', '审定(万元)', '核减(万元)', '核减率', '委外/自审', '初审审定', '复核差异', '质量评分'],
      settleRows.map(r => [
        r.name,
        fmtWan(r.submittedWan),
        fmtWan(r.approvedWan),
        fmtWan(r.reductionWan),
        pctText(r.reductionRate),
        r.reviewerOrg,
        fmtWan(r.initialApprovedWan),
        fmtWan(r.recheckDiffWan),
        String(r.qualityScore)
      ])
    )
  );
  sections.push(
    `<p>综合核减率 ${pctText(cost.reductionRate)}（核减 ${fmtWan(cost.reductionWan)} 万元，结算审核口径）。审减原因分类：</p>`
  );
  sections.push(
    tableHtml(
      ['原因分类', '核减金额(万元)', '项数', '说明'],
      ENG_REDUCTION_REASONS.map(r => [r.category, fmtWan(r.amountWan), r.count, r.note])
    )
  );
  sections.push('<h3>争议事项</h3>');
  sections.push(
    tableHtml(
      ['项目', '争议事项', '主张金额(万元)', '审计初步意见', '状态'],
      ENG_DISPUTES.map(d => [d.projectName, d.matter, fmtWan(d.claimWan), d.auditOpinion, disputeStatusText(d.status)])
    )
  );

  sections.push('<h2>五、委外协审质量评价</h2>');
  sections.push(
    tableHtml(
      ['机构', '模式', '项目数', '送审金额(万元)', '初审核减率', '复审差异率', '抽检比例', '评分', '等级', '主要问题'],
      ENG_REVIEWER_QUALITY.map(q => [
        q.org,
        q.mode === 'OUT' ? '委外' : '自审',
        q.projectCount,
        fmtWan(q.submittedWan),
        `${q.initialReductionRate}%`,
        `${q.recheckDiffRate}%`,
        `${q.sampleRate}%`,
        String(q.score),
        q.grade,
        q.issue
      ])
    )
  );

  sections.push('<h2>六、AI 研判风险提示（确定性本地规则，仅供审计组参考）</h2>');
  sections.push(
    `<ul>${snap.risks
      .map(r => `<li><b>【${engLevelText(r.level)}】${escapeHtml(r.title)}</b>：${escapeHtml(r.detail)}</li>`)
      .join('')}</ul>`
  );

  sections.push('<h2>七、审计程序执行与证据核验</h2>');
  sections.push(
    tableHtml(
      ['程序编号', '程序名称', '阶段', '执行要点', '应取证据'],
      ENG_CHECKLIST.map(c => [c.catalogCode, c.name, c.phase, c.procedure, c.evidence])
    )
  );
  sections.push(
    `<p>证据核验清单：</p><ul>${snap.evidence
      .map(e => `<li>[${evidenceStatusText(e.status)}] ${escapeHtml(e.item)}（来源：${escapeHtml(e.source)}）</li>`)
      .join('')}</ul>`
  );

  sections.push('<h2>八、整改跟踪建议</h2>');
  sections.push(
    `<ol>
      <li>对超概算与超比例变更项目暂停后续计量支付，限期补办调概与变更审批；</li>
      <li>对签证命中明细逐笔取证，重复、虚假及无依据签证按规定核减并追回超付款；</li>
      <li>对 C 级委外机构按合同扣减咨询费、纳入重点跟踪，复审差异大的项目重新复核；</li>
      <li>争议事项形成协商纪要，未达成一致的在报告中如实披露；</li>
      <li>建立整改台账，跟踪核减款项回收、责任追究与制度修订。</li>
    </ol>`
  );

  return sections.join('');
}

/** 底稿提纲草稿正文（供 downloadWord 导出 .doc） */
export function buildEngOutlineBodyHtml(): string {
  const snap = buildEngAiSnapshot();
  const blocks: string[] = [];
  blocks.push(
    `<p class="meta">生成时间：${escapeHtml(snap.generatedAt)}（前端演示数据，刷新复位；提纲为 AI 确定性规则草稿，不替代正式审计底稿）</p>`
  );
  for (const sec of snap.outline) {
    blocks.push(`<h2>${escapeHtml(sec.heading)}</h2>`);
    blocks.push(`<ul>${sec.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`);
  }
  blocks.push('<h2>附：底稿索引建议</h2>');
  blocks.push(
    `<ol>${ENG_CHECKLIST.map(
      c => `<li>底稿 ${c.id}｜${escapeHtml(c.catalogCode)} ${escapeHtml(c.name)}：${escapeHtml(c.evidence)}</li>`
    ).join('')}</ol>`
  );
  return blocks.join('');
}
