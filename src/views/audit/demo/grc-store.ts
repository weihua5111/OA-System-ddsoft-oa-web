/**
 * 20261225-chenweihua：内控审计 V3.1（W32–W36）+ 指标×风险联动 + 穿透式监管 演示内存库。
 * 依赖：无网络；口径由 constants.calcLevel（风险等级）与 ./grc-store 的 lightOf 统一计算。
 * 被依赖：api-grc.ts（演示态唯一数据源）；后端上线后由 /audit/v1/** 同名形状接口替换。
 * 约束：亮灯/阈值/评级只在 lightOf 等纯函数里判定，页面不得重写阈值；AI 解读仅文本建议，不改写任何事实字段。
 */
import { reactive } from 'vue';
import type {
  AppraiseRow,
  BudgetRow,
  DebtItem,
  DocItem,
  EnterpriseProfile,
  EvaRun,
  IndicatorRiskLink,
  IntelEvent,
  InventoryData,
  InvestProject,
  LetterRow,
  Light,
  PartnerCredit,
  PatrolTicket,
  PenetrationNode,
  ReportRow,
  StrategyTarget,
  ThresholdRow
} from '../types-grc';

const RISK_LEVEL_DIM = '高负债扩张';

/** 20261225-chenweihua：黄/红判定口径（W28-03 规则库）：HIGH_BAD 越高越差，LOW_BAD 越低越差 */
// eslint-disable-next-line max-params -- 演示数据构造器按字段位置传参可读性更好，仅本文件内使用
function lightOf(value: number, yellowAt: number, redAt: number, direction: 'HIGH_BAD' | 'LOW_BAD'): Light {
  if (direction === 'HIGH_BAD') {
    if (value >= redAt) return 'RED';
    if (value >= yellowAt) return 'YELLOW';
    return 'GREEN';
  }
  if (value <= redAt) return 'RED';
  if (value <= yellowAt) return 'YELLOW';
  return 'GREEN';
}

// eslint-disable-next-line max-params -- 演示数据构造器按字段位置传参可读性更好，仅本文件内使用
function link(
  id: string,
  indicatorCode: string,
  indicatorName: string,
  unit: string,
  value: number,
  direction: 'HIGH_BAD' | 'LOW_BAD',
  yellowAt: number,
  redAt: number,
  rest: Omit<
    IndicatorRiskLink,
    'id' | 'indicatorCode' | 'indicatorName' | 'unit' | 'value' | 'direction' | 'yellowAt' | 'redAt' | 'light'
  >
): IndicatorRiskLink {
  return {
    id,
    indicatorCode,
    indicatorName,
    unit,
    value,
    direction,
    yellowAt,
    redAt,
    light: lightOf(value, yellowAt, redAt, direction),
    ...rest
  };
}

const indicatorLinks: IndicatorRiskLink[] = [
  link('IL-01', 'M-W28-0041', '资产负债率', '%', 78.4, 'HIGH_BAD', 70, 75, {
    period: '2026Q4',
    linkedRiskCode: 'R-FIN-012',
    linkedRiskName: `财务风险·${RISK_LEVEL_DIM}风险`,
    riskLevel: 'HIGH',
    controlCode: 'C-FIN-021',
    controlName: '融资预算与负债率上限审批',
    orgName: '华南城市建设投资集团',
    owner: '财务部 · 陈国栋',
    trend: [68, 70.2, 71.5, 73.1, 75.4, 78.4],
    riskScore: 86,
    warnTicketNo: 'WN-202612-0181',
    metricContract: 'spec/metric/M-W28-0041 v2'
  }),
  link('IL-02', 'M-W28-0042', '带息负债率', '%', 63.2, 'HIGH_BAD', 55, 62, {
    period: '2026Q4',
    linkedRiskCode: 'R-FIN-012',
    linkedRiskName: `财务风险·${RISK_LEVEL_DIM}风险`,
    riskLevel: 'HIGH',
    controlCode: 'C-FIN-021',
    controlName: '融资预算与负债率上限审批',
    orgName: '华南城市建设投资集团',
    owner: '财务部 · 陈国栋',
    trend: [51, 53.4, 56.2, 58.8, 61.0, 63.2],
    riskScore: 84,
    warnTicketNo: 'WN-202612-0182',
    metricContract: 'spec/metric/M-W28-0042 v2'
  }),
  link('IL-03', 'M-W28-0043', '担保净资产比', '%', 48.6, 'HIGH_BAD', 45, 60, {
    period: '2026Q4',
    linkedRiskCode: 'R-FIN-018',
    linkedRiskName: '法律合规风险·违规担保与代偿风险',
    riskLevel: 'MEDIUM',
    controlCode: 'C-COM-014',
    controlName: '对外担保审批与额度控制',
    orgName: '华南城市建设投资集团',
    owner: '法务合规部 · 周敏',
    trend: [36, 38.5, 41.2, 44.0, 46.8, 48.6],
    riskScore: 68,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0043 v1'
  }),
  link('IL-04', 'M-W28-0044', '流动比率', '倍', 1.06, 'LOW_BAD', 1.2, 1.0, {
    period: '2026Q4',
    linkedRiskCode: 'R-FIN-020',
    linkedRiskName: '财务风险·短期偿债流动性风险',
    riskLevel: 'MEDIUM',
    controlCode: 'C-FIN-025',
    controlName: '月度资金计划与头寸调度',
    orgName: '临高滨海旅游开发公司',
    owner: '财务部 · 林志远',
    trend: [1.42, 1.35, 1.28, 1.2, 1.12, 1.06],
    riskScore: 61,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0044 v1'
  }),
  link('IL-05', 'M-W28-0045', '逾期债务率', '%', 1.1, 'HIGH_BAD', 2, 5, {
    period: '2026Q4',
    linkedRiskCode: 'R-FIN-024',
    linkedRiskName: '财务风险·债务违约风险',
    riskLevel: 'LOW',
    controlCode: 'C-FIN-027',
    controlName: '到期债务台账与提前 30 日提醒',
    orgName: '华南城市建设投资集团',
    owner: '财务部 · 陈国栋',
    trend: [2.6, 2.1, 1.8, 1.5, 1.2, 1.1],
    riskScore: 24,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0045 v1'
  }),
  link('IL-06', 'M-W28-0051', '存货周转天数', '天', 96, 'HIGH_BAD', 60, 90, {
    period: '2026Q4',
    linkedRiskCode: 'R-OPS-031',
    linkedRiskName: '运营风险·存货积压与跌价风险',
    riskLevel: 'HIGH',
    controlCode: 'C-OPS-033',
    controlName: '库存水位与长账龄物资预警',
    orgName: '华南新能源装备制造公司',
    owner: '供应链部 · 吴海峰',
    trend: [62, 68, 74, 81, 88, 96],
    riskScore: 80,
    warnTicketNo: 'WN-202612-0206',
    metricContract: 'spec/metric/M-W28-0051 v1'
  }),
  link('IL-07', 'M-W28-0052', '应收账款周转天数', '天', 88, 'HIGH_BAD', 75, 100, {
    period: '2026Q4',
    linkedRiskCode: 'R-OPS-035',
    linkedRiskName: '运营风险·应收账款回收风险',
    riskLevel: 'MEDIUM',
    controlCode: 'C-OPS-037',
    controlName: '客户信用额度与账龄催收',
    orgName: '华南新能源装备制造公司',
    owner: '营销中心 · 何雪',
    trend: [71, 73, 78, 82, 85, 88],
    riskScore: 64,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0052 v1'
  }),
  link('IL-08', 'M-W28-0063', '预算执行偏差率', '%', 12.5, 'HIGH_BAD', 8, 15, {
    period: '2026Q4',
    linkedRiskCode: 'R-STR-006',
    linkedRiskName: '战略风险·预算目标偏离风险',
    riskLevel: 'MEDIUM',
    controlCode: 'C-STR-009',
    controlName: '预算滚动预测与安全边界复核',
    orgName: '华南城市建设投资集团',
    owner: '战略投资部 · 赵文博',
    trend: [5.2, 6.0, 7.4, 9.1, 10.8, 12.5],
    riskScore: 62,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0063 v1'
  }),
  link('IL-09', 'M-W28-0064', '成本费用利润率', '%', 7.8, 'LOW_BAD', 6, 4, {
    period: '2026Q4',
    linkedRiskCode: 'R-FIN-030',
    linkedRiskName: '财务风险·盈利能力下降风险',
    riskLevel: 'LOW',
    controlCode: 'C-FIN-031',
    controlName: '成本费用预算执行分析',
    orgName: '临高滨海旅游开发公司',
    owner: '财务部 · 林志远',
    trend: [6.2, 6.4, 6.9, 7.1, 7.5, 7.8],
    riskScore: 30,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0064 v1'
  }),
  link('IL-10', 'M-W28-0077', '供应商集中度 CR3', '%', 52, 'HIGH_BAD', 45, 60, {
    period: '2026Q4',
    linkedRiskCode: 'R-OPS-042',
    linkedRiskName: '运营风险·供应商集中与断供风险',
    riskLevel: 'MEDIUM',
    controlCode: 'C-OPS-044',
    controlName: '供应商准入评级与备选供应商管理',
    orgName: '华南新能源装备制造公司',
    owner: '采购部 · 郑凯',
    trend: [40, 42, 44, 47, 49, 52],
    riskScore: 66,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0077 v1'
  }),
  link('IL-11', 'M-W28-0081', '合同履约逾期率', '%', 7.4, 'HIGH_BAD', 3, 6, {
    period: '2026Q4',
    linkedRiskCode: 'R-COM-015',
    linkedRiskName: '法律合规风险·合同履约违约风险',
    riskLevel: 'HIGH',
    controlCode: 'C-COM-018',
    controlName: '合同履约节点跟踪与预警',
    orgName: '华南城市建设投资集团',
    owner: '合约管理部 · 苏婉',
    trend: [2.1, 2.8, 3.6, 4.9, 6.0, 7.4],
    riskScore: 78,
    warnTicketNo: 'WN-202612-0199',
    metricContract: 'spec/metric/M-W28-0081 v1'
  }),
  link('IL-12', 'M-W28-0090', '数据质量异常率', '%', 1.4, 'HIGH_BAD', 2, 5, {
    period: '2026Q4',
    linkedRiskCode: 'R-IT-008',
    linkedRiskName: '信息科技风险·数据质量失真风险',
    riskLevel: 'LOW',
    controlCode: 'C-IT-011',
    controlName: '指标口径校验与数据质量规则监控',
    orgName: '华南城市建设投资集团',
    owner: '数字化中心 · 梁宇',
    trend: [3.2, 2.6, 2.2, 1.9, 1.6, 1.4],
    riskScore: 26,
    warnTicketNo: '',
    metricContract: 'spec/metric/M-W28-0090 v1'
  })
];

// eslint-disable-next-line max-params -- 演示数据构造器按字段位置传参可读性更好，仅本文件内使用
function pNode(
  id: string,
  name: string,
  level: PenetrationNode['level'],
  orgName: string,
  riskScore: number,
  riskLevel: string,
  metrics: PenetrationNode['metrics'],
  issues: PenetrationNode['issues'],
  children: PenetrationNode[] = []
): PenetrationNode {
  return { id, name, level, orgName, riskScore, riskLevel, metrics, issues, children };
}

const penetrationTree: PenetrationNode = pNode(
  'P-ROOT',
  '华南城投集团（合并口径）',
  '集团',
  '华南城市建设投资集团',
  63,
  '较大',
  [
    { name: '合并资金池余额', value: '42.6 亿元', light: 'YELLOW' },
    { name: '对外担保余额/净资产', value: '48.6%', light: 'YELLOW' },
    { name: '重大投资 12 项', value: '86.4 亿元', light: 'GREEN' },
    { name: '三重一大备案率', value: '96.2%', light: 'GREEN' }
  ],
  [
    {
      id: 'PI-01',
      title: '2 家三级公司担保未履行集团备案',
      severity: 'HIGH',
      status: '整改中',
      owner: '法务合规部 · 周敏',
      due: '2027-01-15'
    },
    {
      id: 'PI-02',
      title: '1 个在建项目资金支付超进度 7.2%',
      severity: 'MID',
      status: '核查中',
      owner: '工程管理部 · 王磊',
      due: '2026-12-31'
    }
  ],
  [
    pNode(
      'P-A',
      '城市开发板块',
      '板块',
      '华南城投城市开发公司',
      71,
      '较大',
      [
        { name: '资产负债率', value: '78.4%', light: 'RED' },
        { name: '带息负债率', value: '63.2%', light: 'RED' },
        { name: '担保净资产比', value: '48.6%', light: 'YELLOW' }
      ],
      [
        {
          id: 'PI-03',
          title: '子公司超负债率上限新增融资 1.8 亿元',
          severity: 'HIGH',
          status: '已下发提示函',
          owner: '财务部 · 陈国栋',
          due: '2026-12-31'
        }
      ],
      [
        pNode(
          'P-A1',
          '华南置业有限公司',
          '子公司',
          '华南置业有限公司',
          79,
          '重大',
          [
            { name: '资产负债率', value: '81.2%', light: 'RED' },
            { name: '一年内到期债务', value: '12.4 亿元', light: 'RED' },
            { name: '对外担保', value: '6.8 亿元', light: 'YELLOW' },
            { name: '股权质押比例', value: '34.5%', light: 'YELLOW' }
          ],
          [
            {
              id: 'PI-04',
              title: '一年内到期债务集中兑付缺口约 2.3 亿元',
              severity: 'HIGH',
              status: '化解方案审核中',
              owner: '华南置业 · 李强',
              due: '2027-01-20'
            },
            {
              id: 'PI-05',
              title: '关联方资金拆借未计息',
              severity: 'MID',
              status: '已整改',
              owner: '华南置业 · 财务部',
              due: '2026-12-10'
            }
          ],
          [
            pNode(
              'P-A1-P1',
              '滨江城市更新项目（一期）',
              '项目',
              '华南置业有限公司',
              74,
              '较大',
              [
                { name: '项目总投资', value: '18.6 亿元', light: 'YELLOW' },
                { name: '进度偏差', value: '-6.8%', light: 'YELLOW' },
                { name: '资金支付超进度', value: '7.2%', light: 'RED' }
              ],
              [
                {
                  id: 'PI-06',
                  title: '工程款支付超形象进度 7.2%',
                  severity: 'HIGH',
                  status: '现场核查中',
                  owner: '项目部 · 冯涛',
                  due: '2027-01-10'
                }
              ]
            )
          ]
        ),
        pNode(
          'P-A2',
          '华南物业管理公司',
          '子公司',
          '华南物业管理公司',
          34,
          '低',
          [
            { name: '资产负债率', value: '41.3%', light: 'GREEN' },
            { name: '收入完成率', value: '98.2%', light: 'GREEN' }
          ],
          []
        )
      ]
    ),
    pNode(
      'P-B',
      '产业投资板块',
      '板块',
      '华南城投产投集团',
      58,
      '较大',
      [
        { name: '投资退出回款率', value: '62.5%', light: 'YELLOW' },
        { name: '被投企业亏损面', value: '18.0%', light: 'YELLOW' }
      ],
      [
        {
          id: 'PI-07',
          title: '2 个股权投资项目投后评价逾期未完成',
          severity: 'MID',
          status: '督办中',
          owner: '战略投资部 · 赵文博',
          due: '2026-12-31'
        }
      ],
      [
        pNode(
          'P-B1',
          '华南新能源装备制造公司',
          '子公司',
          '华南新能源装备制造公司',
          66,
          '较大',
          [
            { name: '存货周转天数', value: '96 天', light: 'RED' },
            { name: '应收账款周转天数', value: '88 天', light: 'YELLOW' },
            { name: '供应商集中度', value: '52%', light: 'YELLOW' }
          ],
          [
            {
              id: 'PI-08',
              title: '长账龄库存 2.1 亿元，跌价准备计提不足',
              severity: 'HIGH',
              status: '整改中',
              owner: '供应链部 · 吴海峰',
              due: '2027-02-15'
            }
          ]
        )
      ]
    ),
    pNode(
      'P-C',
      '金融服务板块',
      '板块',
      '华南融资租赁有限公司',
      47,
      '一般',
      [
        { name: '不良租赁资产率', value: '1.9%', light: 'YELLOW' },
        { name: '租赁集中度', value: '31%', light: 'GREEN' }
      ],
      []
    ),
    pNode(
      'P-D',
      '资产运营板块',
      '板块',
      '临高滨海旅游开发公司',
      49,
      '一般',
      [
        { name: '流动比率', value: '1.06', light: 'YELLOW' },
        { name: '成本费用利润率', value: '7.8%', light: 'GREEN' }
      ],
      [
        {
          id: 'PI-09',
          title: '景区改造项目预算执行偏差 12.5%',
          severity: 'MID',
          status: '核查中',
          owner: '临高滨海 · 林志远',
          due: '2026-12-31'
        }
      ]
    )
  ]
);

const enterpriseProfiles: EnterpriseProfile[] = [
  {
    id: 'E-01',
    name: '华南城市建设投资集团',
    creditCode: '91440000MA5XXXXX1K',
    legalPerson: '李建国',
    regStatus: '存续（在营）',
    industry: '城市基础设施投资与运营',
    regCapital: '50 亿元',
    foundDate: '2009-06-18',
    address: '广州市天河区珠江西路 XX 号',
    intro: '以城市更新、基础设施投资建设、资产运营为主业的国有资本投资运营集团，下辖 4 大板块 22 家子企业。',
    scope: '城市基础设施投资、房地产开发经营、股权投资、资产管理、物业管理等。',
    shareholding: [
      { holder: '市国资委', ratio: 70 },
      { holder: '省财政厅产业基金', ratio: 15 },
      { holder: '国开基金', ratio: 10 },
      { holder: '员工持股平台', ratio: 5 }
    ],
    orgStructure: [
      { dept: '战略投资部', head: '赵文博', headcount: 18 },
      { dept: '财务资金部', head: '陈国栋', headcount: 32 },
      { dept: '法务合规部', head: '周敏', headcount: 12 },
      { dept: '审计监督部', head: '黄志明', headcount: 15 },
      { dept: '数字化中心', head: '梁宇', headcount: 21 }
    ],
    scorecard: [
      { year: '2023', revenue: 128.5, profit: 9.8, assetScale: 486.2, tax: 8.9, preserveRate: 103.2 },
      { year: '2024', revenue: 142.1, profit: 10.4, assetScale: 521.6, tax: 9.6, preserveRate: 102.4 },
      { year: '2025', revenue: 156.4, profit: 10.9, assetScale: 562.8, tax: 10.3, preserveRate: 101.8 },
      { year: '2026E', revenue: 168.0, profit: 11.2, assetScale: 604.5, tax: 10.9, preserveRate: 101.2 }
    ],
    overview: {
      totalAsset: 604.5,
      totalLiability: 474.0,
      revenue: 168.0,
      cost: 149.2,
      profit: 11.2,
      netProfit: 8.4,
      investTotal: 86.4,
      investReturn: 5.6,
      projects: [
        { name: '滨江城市更新（一期）', amount: 18.6, region: '广州', industry: '城市更新' },
        { name: '临高滨海文旅综合体', amount: 12.4, region: '海南', industry: '文旅' },
        { name: '新能源储能装备基地', amount: 9.8, region: '肇庆', industry: '新能源' },
        { name: '产业园标准厂房', amount: 7.2, region: '佛山', industry: '产业园' },
        { name: '市政道路改扩建', amount: 6.5, region: '广州', industry: '基础设施' }
      ]
    },
    checkup: {
      score: 52.6,
      grade: '关注',
      red: 5,
      yellow: 11,
      green: 28,
      concerns: [
        '资产负债率 78.4% 超红线',
        '带息负债率 63.2% 超红线',
        '合同履约逾期率 7.4% 超红线',
        '华南置业一年内到期债务集中'
      ]
    },
    leaders: [
      {
        name: '李建国',
        position: '董事长',
        tags: [
          { dim: '业绩', tag: '稳增长达标', score: 82 },
          { dim: '素质', tag: '合规意识强', score: 88 },
          { dim: '能力', tag: '投融资经验丰富', score: 85 },
          { dim: '廉洁', tag: '无信访举报', score: 95 }
        ]
      },
      {
        name: '陈国栋',
        position: '总会计师',
        tags: [
          { dim: '业绩', tag: '降杠杆进度偏慢', score: 61 },
          { dim: '素质', tag: '专业胜任', score: 84 },
          { dim: '能力', tag: '资金调度', score: 78 },
          { dim: '廉洁', tag: '无异常', score: 92 }
        ]
      }
    ],
    esg: {
      employment: '员工 6,240 人，年新增就业 320 人',
      tax: '年纳税 10.9 亿元',
      charity: '公益投入 1,860 万元',
      safetyAccident: 1,
      envPenalty: 0,
      energy: '单位产值能耗同比 -3.2%'
    },
    kaleidoscope: [
      { label: '重点任务', value: '国企改革深化提升行动 9 项任务，完成率 88%' },
      { label: '战略', value: '“一核两翼”城市运营战略' },
      { label: '改革动态', value: '完成 2 家子企业混改' },
      { label: '重要资产', value: '持有经营性物业 186 万㎡' },
      { label: '科技创新', value: '研发投入 3.1 亿元，专利 214 件' },
      { label: '网络舆情', value: '近 90 天中性为主，无重大负面' },
      { label: '遵纪守法', value: '行政处罚 0 起，诉讼 3 起' },
      { label: '业绩考核', value: '2025 年度考核 B 级' }
    ]
  },
  {
    id: 'E-02',
    name: '临高滨海旅游开发公司',
    creditCode: '91469000MA5XXXXX2Y',
    legalPerson: '林志远',
    regStatus: '存续（在营）',
    industry: '旅游景区开发与运营',
    regCapital: '8 亿元',
    foundDate: '2015-03-09',
    address: '海南省临高县临城镇滨海大道 XX 号',
    intro: '承担滨海旅游度假区基础设施建设与景区运营的国有控股企业，资产运营板块核心子企业。',
    scope: '旅游项目开发经营、酒店管理、景区运营、水上运输等。',
    shareholding: [
      { holder: '华南城市建设投资集团', ratio: 65 },
      { holder: '临高县国资公司', ratio: 20 },
      { holder: '产业基金', ratio: 15 }
    ],
    orgStructure: [
      { dept: '运营管理部', head: '王敏', headcount: 26 },
      { dept: '财务部', head: '林志远', headcount: 9 },
      { dept: '工程部', head: '陈涛', headcount: 14 }
    ],
    scorecard: [
      { year: '2024', revenue: 6.8, profit: 0.42, assetScale: 32.4, tax: 0.36, preserveRate: 100.6 },
      { year: '2025', revenue: 7.4, profit: 0.51, assetScale: 35.1, tax: 0.41, preserveRate: 100.9 }
    ],
    overview: {
      totalAsset: 38.6,
      totalLiability: 24.1,
      revenue: 7.4,
      cost: 6.4,
      profit: 0.51,
      netProfit: 0.39,
      investTotal: 12.4,
      investReturn: 0.6,
      projects: [{ name: '临高滨海文旅综合体', amount: 12.4, region: '海南', industry: '文旅' }]
    },
    checkup: {
      score: 61.8,
      grade: '健康',
      red: 0,
      yellow: 3,
      green: 36,
      concerns: ['流动比率 1.06 低于黄线', '预算执行偏差 12.5%']
    },
    leaders: [
      {
        name: '林志远',
        position: '总经理',
        tags: [
          { dim: '业绩', tag: '收入增长 8.8%', score: 79 },
          { dim: '素质', tag: '专业胜任', score: 81 },
          { dim: '能力', tag: '运营管理', score: 76 },
          { dim: '廉洁', tag: '无异常', score: 90 }
        ]
      }
    ],
    esg: {
      employment: '员工 812 人，旺季带动当地就业 1,200 人次',
      tax: '年纳税 0.41 亿元',
      charity: '公益投入 320 万元',
      safetyAccident: 0,
      envPenalty: 0,
      energy: '景区单位接待能耗同比 -1.8%'
    },
    kaleidoscope: [
      { label: '重点任务', value: '文旅综合体建设 1 项，进度 72%' },
      { label: '重要资产', value: '景区经营性资产 9.6 亿元' },
      { label: '科技创新', value: '智慧景区系统 1 套' },
      { label: '网络舆情', value: '近 90 天正面为主' },
      { label: '遵纪守法', value: '无行政处罚' }
    ]
  },
  {
    id: 'E-03',
    name: '华南新能源装备制造公司',
    creditCode: '91441200MA5XXXXX3M',
    legalPerson: '吴海峰',
    regStatus: '存续（在营）',
    industry: '新能源装备制造',
    regCapital: '12 亿元',
    foundDate: '2018-11-22',
    address: '广东省肇庆市高新区工业大道 XX 号',
    intro: '产业投资板块核心制造子企业，储能与输变电装备制造商。',
    scope: '储能设备、输变电设备研发制造与销售、进出口贸易。',
    shareholding: [
      { holder: '华南城投产投集团', ratio: 72 },
      { holder: '战略投资者 A', ratio: 18 },
      { holder: '员工持股', ratio: 10 }
    ],
    orgStructure: [
      { dept: '供应链部', head: '吴海峰', headcount: 24 },
      { dept: '营销中心', head: '何雪', headcount: 30 },
      { dept: '采购部', head: '郑凯', headcount: 12 }
    ],
    scorecard: [
      { year: '2024', revenue: 24.5, profit: 1.62, assetScale: 36.8, tax: 1.18, preserveRate: 101.4 },
      { year: '2025', revenue: 27.8, profit: 1.45, assetScale: 41.2, tax: 1.25, preserveRate: 100.8 }
    ],
    overview: {
      totalAsset: 43.6,
      totalLiability: 27.8,
      revenue: 27.8,
      cost: 24.9,
      profit: 1.45,
      netProfit: 1.12,
      investTotal: 9.8,
      investReturn: 0.8,
      projects: [{ name: '新能源储能装备基地', amount: 9.8, region: '肇庆', industry: '新能源' }]
    },
    checkup: {
      score: 48.9,
      grade: '关注',
      red: 2,
      yellow: 4,
      green: 24,
      concerns: ['存货周转天数 96 天超红线', '供应商集中度 52%', '应收账款周转 88 天']
    },
    leaders: [
      {
        name: '吴海峰',
        position: '总经理',
        tags: [
          { dim: '业绩', tag: '利润同比下降 10.5%', score: 58 },
          { dim: '素质', tag: '专业胜任', score: 80 },
          { dim: '能力', tag: '供应链管理待提升', score: 63 },
          { dim: '廉洁', tag: '无异常', score: 91 }
        ]
      }
    ],
    esg: {
      employment: '员工 1,860 人',
      tax: '年纳税 1.25 亿元',
      charity: '公益投入 280 万元',
      safetyAccident: 0,
      envPenalty: 1,
      energy: '单位产品能耗同比 -2.4%'
    },
    kaleidoscope: [
      { label: '重点任务', value: '产能扩建项目 1 项' },
      { label: '科技创新', value: '研发投入 1.6 亿元，专利 86 件' },
      { label: '遵纪守法', value: '环保处罚 1 起（已整改）' },
      { label: '业绩考核', value: '2025 年度考核 C 级' }
    ]
  }
];

const healthThresholds: ThresholdRow[] = [
  {
    id: 'HT-01',
    indicator: '资产负债率',
    unit: '%',
    latest: 78.4,
    refs: [
      { type: '监管要求', value: 75, source: '国资负债率管控线', effectiveFrom: '2026-01-01' },
      { type: '内部预算', value: 72, source: '2026 年度预算批复', effectiveFrom: '2026-01-01' },
      { type: '外部对标', value: 68.5, source: '行业上市公司中位数', effectiveFrom: '2026-06-30' }
    ],
    volatilityPct: 4.1,
    volatilityLimit: 3,
    light: 'RED',
    note: '越线 + 波动率超限'
  },
  {
    id: 'HT-02',
    indicator: '带息负债率',
    unit: '%',
    latest: 63.2,
    refs: [
      { type: '监管要求', value: 62, source: '带息负债管控要求', effectiveFrom: '2026-01-01' },
      { type: '内部预算', value: 58, source: '2026 年度预算批复', effectiveFrom: '2026-01-01' },
      { type: '外部对标', value: 54.2, source: '行业对标库', effectiveFrom: '2026-06-30' }
    ],
    volatilityPct: 3.6,
    volatilityLimit: 4,
    light: 'RED',
    note: '超过监管线 1.2pct'
  },
  {
    id: 'HT-03',
    indicator: '担保净资产比',
    unit: '%',
    latest: 48.6,
    refs: [
      { type: '监管要求', value: 60, source: '对外担保管控上限', effectiveFrom: '2026-01-01' },
      { type: '内部预算', value: 45, source: '2026 年度预算批复', effectiveFrom: '2026-01-01' },
      { type: '外部对标', value: 36.0, source: '行业对标库', effectiveFrom: '2026-06-30' }
    ],
    volatilityPct: 3.8,
    volatilityLimit: 4,
    light: 'YELLOW',
    note: '超内部预算，未触监管线'
  },
  {
    id: 'HT-04',
    indicator: '流动比率',
    unit: '倍',
    latest: 1.06,
    refs: [
      { type: '监管要求', value: 1.0, source: '短期偿债底线', effectiveFrom: '2026-01-01' },
      { type: '内部预算', value: 1.2, source: '2026 年度预算批复', effectiveFrom: '2026-01-01' },
      { type: '外部对标', value: 1.35, source: '行业对标库', effectiveFrom: '2026-06-30' }
    ],
    volatilityPct: -5.4,
    volatilityLimit: 5,
    light: 'YELLOW',
    note: '低于内部预算，波动率超限'
  },
  {
    id: 'HT-05',
    indicator: '经营现金流净额',
    unit: '亿元',
    latest: 6.8,
    refs: [
      { type: '监管要求', value: 0, source: '经营活动现金流为正底线', effectiveFrom: '2026-01-01' },
      { type: '内部预算', value: 9.5, source: '2026 年度预算批复', effectiveFrom: '2026-01-01' },
      { type: '外部对标', value: 8.2, source: '行业对标库', effectiveFrom: '2026-06-30' }
    ],
    volatilityPct: -18.2,
    volatilityLimit: 10,
    light: 'RED',
    note: '预算缺口 2.7 亿元且波动超限'
  },
  {
    id: 'HT-06',
    indicator: '成本费用利润率',
    unit: '%',
    latest: 7.8,
    refs: [
      { type: '内部预算', value: 6.5, source: '2026 年度预算批复', effectiveFrom: '2026-01-01' },
      { type: '外部对标', value: 8.1, source: '行业对标库', effectiveFrom: '2026-06-30' }
    ],
    volatilityPct: 2.8,
    volatilityLimit: 5,
    light: 'GREEN',
    note: '高于内部预算，运行平稳'
  }
];

const intelEvents: IntelEvent[] = [
  {
    id: 'IE-01',
    no: 'INT-20261218-01',
    category: '监管处罚',
    orgName: '华南新能源装备制造公司',
    title: '环保部门行政处罚（废水排放超标）',
    content: '市生态环境局对该公司废水排放超标行为作出罚款 35 万元处罚决定，责令限期整改。',
    eventDate: '2026-12-18',
    amount: '35 万元',
    impactScore: 58,
    severity: 'MID',
    verifyStatus: 'VALID',
    aiSummary: '环保合规处罚，涉及生产合规与 ESG 评价，建议联动环保处罚风险项并跟进整改验证。',
    aiConfidence: 0.88,
    source: '信用中国（适配器：creditchina）',
    linkedRisk: 'R-OPS-051 环保合规风险'
  },
  {
    id: 'IE-02',
    no: 'INT-20261215-02',
    category: '法律诉讼',
    orgName: '华南置业有限公司',
    title: '建设工程施工合同纠纷被诉',
    content: '某建筑公司就滨江城市更新项目工程款结算纠纷起诉，标的金额 2,860 万元，一审已受理。',
    eventDate: '2026-12-15',
    amount: '2,860 万元',
    impactScore: 72,
    severity: 'HIGH',
    verifyStatus: 'VALID',
    aiSummary: '重大诉讼且与重大项目重叠，可能形成或有负债，建议同步债务风险事项与合同履约复核。',
    aiConfidence: 0.91,
    source: '裁判文书网（适配器：wenshu）',
    linkedRisk: 'R-COM-015 合同履约违约风险'
  },
  {
    id: 'IE-03',
    no: 'INT-20261212-03',
    category: '对外担保',
    orgName: '华南城市建设投资集团',
    title: '为参股公司提供连带责任担保 1.2 亿元',
    content: '为参股企业新增流动资金贷款提供连带责任保证担保，期限 3 年，被担保方资产负债率 76.4%。',
    eventDate: '2026-12-12',
    amount: '1.2 亿元',
    impactScore: 66,
    severity: 'HIGH',
    verifyStatus: 'VALID',
    aiSummary: '隐性债务新增，被担保方杠杆偏高，建议纳入担保净资产比监测并核查审批备案链条。',
    aiConfidence: 0.86,
    source: '公告抓取（适配器：announce）',
    linkedRisk: 'R-FIN-018 违规担保与代偿风险'
  },
  {
    id: 'IE-04',
    no: 'INT-20261210-04',
    category: '债务违约',
    orgName: '某合作供应商（肇庆某材料公司）',
    title: '商业承兑汇票逾期未兑付',
    content: '该供应商 2 笔商票合计 640 万元逾期未兑付，已被列入关注名单。',
    eventDate: '2026-12-10',
    amount: '640 万元',
    impactScore: 54,
    severity: 'MID',
    verifyStatus: 'VALID',
    aiSummary: '供应商信用恶化信号，建议下调合作评级并核查在途订单与预付款风险敞口。',
    aiConfidence: 0.83,
    source: '票据信息披露平台',
    linkedRisk: 'R-OPS-042 供应商集中与断供风险'
  },
  {
    id: 'IE-05',
    no: 'INT-20261208-05',
    category: '股权交易',
    orgName: '华南城投产投集团',
    title: '转让参股基金份额 3,200 万元',
    content: '通过产权交易所公开挂牌转让所持产业基金份额，评估值 3,200 万元。',
    eventDate: '2026-12-08',
    amount: '3,200 万元',
    impactScore: 31,
    severity: 'LOW',
    verifyStatus: 'VALID',
    aiSummary: '常规股权处置，需核对评估备案与进场交易程序合规性。',
    aiConfidence: 0.79,
    source: '产权交易所公告',
    linkedRisk: 'R-STR-006 预算目标偏离风险'
  },
  {
    id: 'IE-06',
    no: 'INT-20261205-06',
    category: '公共危机',
    orgName: '临高滨海旅游开发公司',
    title: '网络舆情：游客投诉景区收费争议',
    content: '社交媒体出现景区二次收费争议帖文，48 小时内转发 1,200 次，媒体已跟进。',
    eventDate: '2026-12-05',
    amount: '—',
    impactScore: 47,
    severity: 'MID',
    verifyStatus: 'VALID',
    aiSummary: '声誉风险苗头，建议客服与合规联合回应，并复核收费项目合规依据。',
    aiConfidence: 0.74,
    source: '舆情监测（适配器：opinion）',
    linkedRisk: 'R-COM-022 声誉风险'
  },
  {
    id: 'IE-07',
    no: 'INT-20261222-07',
    category: '监管处罚',
    orgName: '某二级子公司（待核实）',
    title: '网传税务行政处罚 120 万元（待核实）',
    content: '自媒体称该子公司因发票问题被处罚 120 万元，尚未在税务官网检索到对应公示。',
    eventDate: '2026-12-22',
    amount: '120 万元',
    impactScore: 61,
    severity: 'MID',
    verifyStatus: 'PENDING',
    aiSummary: '来源为自媒体，证据不足，建议核实后再决定是否转预警。',
    aiConfidence: 0.52,
    source: '公开网络采集',
    linkedRisk: 'R-COM-006 税务合规风险'
  },
  {
    id: 'IE-08',
    no: 'INT-20261223-08',
    category: '法律诉讼',
    orgName: '华南新能源装备制造公司',
    title: '买卖合同纠纷（已调解结案）',
    content: '与客户就设备尾款诉讼达成调解，对方已按期支付，无损失。',
    eventDate: '2026-12-23',
    amount: '180 万元',
    impactScore: 22,
    severity: 'LOW',
    verifyStatus: 'PENDING',
    aiSummary: '已结案且无损失，影响有限，可标记无效或仅留档。',
    aiConfidence: 0.68,
    source: '裁判文书网（适配器：wenshu）',
    linkedRisk: 'R-OPS-035 应收账款回收风险'
  }
];

const debtItems: DebtItem[] = [
  {
    id: 'D-01',
    orgName: '华南城市建设投资集团',
    parentOrg: '华南城投集团',
    groupLevel: '集团',
    debtClass: 'EXPLICIT',
    category: '中长期借款',
    counterparty: '国开行广东省分行',
    principal: 180000,
    rate: 3.45,
    startDate: '2024-03-01',
    endDate: '2031-03-01',
    overdue: false,
    riskWeight: 1.0,
    assetLiabilityRatio: 72.6
  },
  {
    id: 'D-02',
    orgName: '华南城市建设投资集团',
    parentOrg: '华南城投集团',
    groupLevel: '集团',
    debtClass: 'EXPLICIT',
    category: '公司债券',
    counterparty: '银行间市场',
    principal: 120000,
    rate: 3.12,
    startDate: '2025-06-15',
    endDate: '2028-06-15',
    overdue: false,
    riskWeight: 1.0,
    assetLiabilityRatio: 72.6
  },
  {
    id: 'D-03',
    orgName: '华南置业有限公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'EXPLICIT',
    category: '短期借款',
    counterparty: '工商银行广州分行',
    principal: 42000,
    rate: 3.85,
    startDate: '2026-02-10',
    endDate: '2027-02-10',
    overdue: false,
    riskWeight: 1.2,
    assetLiabilityRatio: 81.2
  },
  {
    id: 'D-04',
    orgName: '华南置业有限公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'EXPLICIT',
    category: '融资租赁',
    counterparty: '华南融资租赁有限公司',
    principal: 18000,
    rate: 4.6,
    startDate: '2025-09-01',
    endDate: '2029-09-01',
    overdue: false,
    riskWeight: 1.3,
    assetLiabilityRatio: 81.2
  },
  {
    id: 'D-05',
    orgName: '华南置业有限公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'EXPLICIT',
    category: '短期借款',
    counterparty: '某城商行',
    principal: 6000,
    rate: 4.2,
    startDate: '2025-12-20',
    endDate: '2026-12-20',
    overdue: true,
    riskWeight: 1.5,
    assetLiabilityRatio: 81.2
  },
  {
    id: 'D-06',
    orgName: '华南城市建设投资集团',
    parentOrg: '华南城投集团',
    groupLevel: '集团',
    debtClass: 'IMPLICIT',
    category: '对外担保',
    counterparty: '参股公司 A（文旅项目公司）',
    principal: 12000,
    rate: 0,
    startDate: '2026-12-12',
    endDate: '2029-12-12',
    overdue: false,
    riskWeight: 1.4,
    assetLiabilityRatio: 72.6,
    penetration: {
      target: '参股公司 A',
      ratio: 76.4,
      warnLine: 70,
      note: '被担保方资产负债率 76.4% 超预警线，已触发代偿敞口测算'
    }
  },
  {
    id: 'D-07',
    orgName: '华南置业有限公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'IMPLICIT',
    category: '股权质押',
    counterparty: '某信托公司',
    principal: 68000,
    rate: 5.2,
    startDate: '2025-11-01',
    endDate: '2027-11-01',
    overdue: false,
    riskWeight: 1.6,
    assetLiabilityRatio: 81.2,
    penetration: {
      target: '滨江项目公司 51% 股权',
      ratio: 34.5,
      warnLine: 30,
      note: '质押股数占持股 34.5%，接近平仓预警线'
    }
  },
  {
    id: 'D-08',
    orgName: '临高滨海旅游开发公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'EXPLICIT',
    category: '长期借款',
    counterparty: '农业银行海南省分行',
    principal: 56000,
    rate: 3.6,
    startDate: '2024-06-01',
    endDate: '2034-06-01',
    overdue: false,
    riskWeight: 1.0,
    assetLiabilityRatio: 62.4
  },
  {
    id: 'D-09',
    orgName: '华南新能源装备制造公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'EXPLICIT',
    category: '短期借款',
    counterparty: '招商银行肇庆分行',
    principal: 14000,
    rate: 3.7,
    startDate: '2026-05-01',
    endDate: '2027-05-01',
    overdue: false,
    riskWeight: 1.1,
    assetLiabilityRatio: 63.8
  },
  {
    id: 'D-10',
    orgName: '华南新能源装备制造公司',
    parentOrg: '华南城投集团',
    groupLevel: '公司',
    debtClass: 'IMPLICIT',
    category: '明股实债',
    counterparty: '某产业基金',
    principal: 8000,
    rate: 6.0,
    startDate: '2025-03-01',
    endDate: '2030-03-01',
    overdue: false,
    riskWeight: 1.5,
    assetLiabilityRatio: 63.8,
    penetration: { target: '产业基金优先级份额', ratio: 18.0, warnLine: 15, note: '约定回购义务，实质为带息负债' }
  }
];

const debtIndex = {
  orgName: '华南城市建设投资集团（合并）',
  period: '2026Q4',
  total: 3.46,
  fullMark: 5,
  prev: 3.12,
  level: '关注（中高风险）',
  parts: [
    { name: '显性债务', score: 3.8, max: 5 },
    { name: '隐性债务', score: 3.9, max: 5 },
    { name: '偿债能力', score: 3.3, max: 5 },
    { name: '盈利能力', score: 2.8, max: 5 },
    { name: '债务结构', score: 3.1, max: 5 },
    { name: '担保风险', score: 3.7, max: 5 },
    { name: '诉讼与监管', score: 3.2, max: 5 }
  ],
  params: 'W33-05 规则模型 v1（权重：规模15/结构15/偿债20/盈利15/担保15/诉讼监管20）'
};

const documents: DocItem[] = [
  {
    id: 'DOC-01',
    name: '华南置业流动资金贷款合同（2026）',
    docType: '合同',
    scene: 'contract_compare',
    classifiedType: '借款合同',
    classifyConfidence: 0.96,
    status: 'PARSED',
    fields: [
      {
        key: 'contract_no',
        label: '合同编号',
        value: 'HNZY-JK-2026-018',
        confidence: 0.99,
        snippet: '合同编号：HNZY-JK-2026-018',
        confirmed: true
      },
      {
        key: 'amount',
        label: '借款金额',
        value: '42,000 万元',
        confidence: 0.97,
        snippet: '第一条 借款金额：人民币肆亿贰仟万元整',
        confirmed: true
      },
      {
        key: 'rate',
        label: '借款利率',
        value: 'LPR+95BP（约 3.85%）',
        confidence: 0.91,
        snippet: '第二条 利率按全国银行间同业拆借中心公布的一年期 LPR 加 95 个基点',
        confirmed: false
      },
      {
        key: 'term',
        label: '借款期限',
        value: '12 个月（2026-02-10 至 2027-02-10）',
        confidence: 0.95,
        snippet: '第三条 借款期限自首次提款日起 12 个月',
        confirmed: true
      }
    ],
    reviews: [
      {
        code: 'CR-01',
        rule: '利率不得高于集团融资成本上限 4.2%',
        level: 'MUST',
        hit: false,
        snippet: 'LPR+95BP ≈ 3.85%',
        suggestion: '符合',
        disposed: true
      },
      {
        code: 'CR-02',
        rule: '须约定提前还款与罚息条款',
        level: 'MUST',
        hit: true,
        snippet: '未检索到“提前还款”“逾期罚息”条款',
        suggestion: '补充提前还款违约金与逾期罚息标准',
        disposed: false
      },
      {
        code: 'CR-03',
        rule: '须列明提款前提条件（担保/质押登记）',
        level: 'WARN',
        hit: true,
        snippet: '第五条 提款前提：质押合同生效',
        suggestion: '核对质押登记证明是否齐备',
        disposed: false
      }
    ]
  },
  {
    id: 'DOC-02',
    name: '出口信用证 SWIFT 报文 MT700（东南亚客户）',
    docType: '信用证',
    scene: 'lc_check',
    classifiedType: '信用证',
    classifyConfidence: 0.94,
    status: 'PARSED',
    fields: [
      {
        key: 'lc_no',
        label: '信用证号',
        value: 'LC2026VN00581',
        confidence: 0.98,
        snippet: '40A: IRREVOCABLE / LC2026VN00581',
        confirmed: true
      },
      {
        key: 'amount',
        label: '信用证金额',
        value: 'USD 1,260,000.00',
        confidence: 0.97,
        snippet: '32B: USD 1,260,000.00',
        confirmed: true
      },
      {
        key: 'expiry',
        label: '到期日',
        value: '2027-03-31 越南河内',
        confidence: 0.93,
        snippet: '31D: DATE 270331 PLACE HANOI',
        confirmed: false
      },
      {
        key: 'shipment',
        label: '最迟装运日',
        value: '2027-02-28',
        confidence: 0.95,
        snippet: '44C: 270228',
        confirmed: true
      }
    ],
    reviews: [
      {
        code: 'LC-01',
        rule: '必备字段完整性（40A/32B/31D/44C/45A）',
        level: 'MUST',
        hit: false,
        snippet: '5 个必备字段均已识别',
        suggestion: '符合',
        disposed: true
      },
      {
        code: 'LC-02',
        rule: '信用证到期日须晚于最迟装运日 21 天以上',
        level: 'MUST',
        hit: false,
        snippet: '到期日 2027-03-31 − 装运日 2027-02-28 = 31 天',
        suggestion: '符合',
        disposed: true
      },
      {
        code: 'LC-03',
        rule: '软条款检测（需开证申请人检验证书生效）',
        level: 'MUST',
        hit: true,
        snippet: '46A 要求提交“由开证申请人签署的检验证书”',
        suggestion: '软条款，建议改由第三方检验机构出具',
        disposed: false
      }
    ]
  },
  {
    id: 'DOC-03',
    name: '银行履约保函（滨江项目）',
    docType: '银行保函',
    scene: 'bank_guarantee_compare',
    classifiedType: '独立保函',
    classifyConfidence: 0.89,
    status: 'CONFIRMED',
    fields: [
      {
        key: 'guarantee_no',
        label: '保函编号',
        value: 'BG2026-GZ-0092',
        confidence: 0.97,
        snippet: '保函编号：BG2026-GZ-0092',
        confirmed: true
      },
      {
        key: 'amount',
        label: '担保金额',
        value: '2,600 万元',
        confidence: 0.96,
        snippet: '担保金额不超过人民币贰仟陆佰万元',
        confirmed: true
      },
      {
        key: 'expiry',
        label: '有效期',
        value: '2027-06-30',
        confidence: 0.92,
        snippet: '有效期至 2027 年 6 月 30 日',
        confirmed: true
      }
    ],
    reviews: [
      {
        code: 'BG-01',
        rule: '开立行须为集团认可银行清单内',
        level: 'MUST',
        hit: false,
        snippet: '开立行：工商银行广州分行（清单内）',
        suggestion: '符合',
        disposed: true
      },
      {
        code: 'BG-02',
        rule: '须见索即付、不可撤销',
        level: 'MUST',
        hit: true,
        snippet: '未识别到“见索即付”“不可撤销”表述',
        suggestion: '补充独立性条款，避免从属性争议',
        disposed: true
      }
    ]
  },
  {
    id: 'DOC-04',
    name: '临高滨海文旅综合体 PPP 合作协议',
    docType: 'PPP 协议',
    scene: 'ppp_doc_project',
    classifiedType: 'PPP 项目协议',
    classifyConfidence: 0.92,
    status: 'PARSED',
    fields: [
      {
        key: 'project',
        label: '项目名称',
        value: '临高滨海文旅综合体（PPP）',
        confidence: 0.96,
        snippet: '第一条 项目名称：临高滨海文旅综合体',
        confirmed: true
      },
      {
        key: 'spv',
        label: '项目公司',
        value: '临高滨海文旅运营有限公司',
        confidence: 0.94,
        snippet: '乙方与政府方出资代表共同设立项目公司',
        confirmed: true
      },
      {
        key: 'return',
        label: '回报机制',
        value: '可行性缺口补助',
        confidence: 0.9,
        snippet: '第四条 回报机制：可行性缺口补助',
        confirmed: false
      },
      {
        key: 'term',
        label: '合作期限',
        value: '20 年（建设期 3 年 + 运营期 17 年）',
        confidence: 0.93,
        snippet: '第五条 合作期限 20 年',
        confirmed: true
      }
    ],
    reviews: [
      {
        code: 'PPP-01',
        rule: '须明确绩效考核与付费挂钩比例',
        level: 'MUST',
        hit: false,
        snippet: '运营补贴与年度运营绩效考核结果挂钩，挂钩比例 30%',
        suggestion: '符合',
        disposed: true
      },
      {
        code: 'PPP-02',
        rule: '须约定政府方支出责任纳入中长期财政规划',
        level: 'WARN',
        hit: true,
        snippet: '未检索到“中长期财政规划”表述',
        suggestion: '补充财政支出责任确认与预算安排条款',
        disposed: false
      }
    ]
  }
];

const partners: PartnerCredit[] = [
  {
    id: 'PT-01',
    name: '华南建材贸易有限公司',
    industry: '建材贸易',
    orgScale: '中型',
    dims: [
      { name: '财务能力', score: 62, weight: 27 },
      { name: '履约表现', score: 58, weight: 23 },
      { name: '合规与处罚', score: 45, weight: 18 },
      { name: '运营风险', score: 60, weight: 14 },
      { name: '创新能力', score: 55, weight: 8 },
      { name: '行业前景', score: 52, weight: 10 }
    ],
    totalScore: 56.2,
    grade: 'B',
    validTo: '2027-06-30',
    limit: 8000,
    used: 6200,
    inTransit: 1600,
    exceeded: false,
    actionStatus: '正常',
    peers: [
      { name: '粤东建材集团', score: 78.2, grade: 'A', similarity: 0.91 },
      { name: '珠江材料科技', score: 71.5, grade: 'A', similarity: 0.87 },
      { name: '南粤钢构供应链', score: 66.0, grade: 'BBB', similarity: 0.83 }
    ],
    contagion: {
      prob: 0.12,
      migration: 'B → CCC（未来两期）',
      horizon: '6 个月',
      factors: ['供应商商票逾期 640 万元', '关联方涉诉 2 起']
    },
    reportSteps: [
      { step: '名单导入', status: 'DONE' },
      { step: '模型运行', status: 'DONE' },
      { step: '数据清洗与多维框架', status: 'DONE' },
      { step: '差异沟通', status: 'DONE' },
      { step: '人工核查', status: 'DOING' },
      { step: '生成报告', status: 'TODO' },
      { step: '审核导出', status: 'TODO' }
    ],
    reportType: '触发式',
    reportPeriod: '2026-12-10'
  },
  {
    id: 'PT-02',
    name: '华南新能源装备制造公司',
    industry: '新能源装备',
    orgScale: '中型',
    dims: [
      { name: '财务能力', score: 70, weight: 27 },
      { name: '履约表现', score: 82, weight: 23 },
      { name: '合规与处罚', score: 66, weight: 18 },
      { name: '运营风险', score: 68, weight: 14 },
      { name: '创新能力', score: 86, weight: 8 },
      { name: '行业前景', score: 70, weight: 10 }
    ],
    totalScore: 73,
    grade: 'A',
    validTo: '2027-06-30',
    limit: 12000,
    used: 5000,
    inTransit: 900,
    exceeded: false,
    actionStatus: '正常',
    peers: [
      { name: '粤储能科技', score: 76.1, grade: 'A', similarity: 0.93 },
      { name: '南网装备', score: 80.4, grade: 'A', similarity: 0.89 }
    ],
    contagion: {
      prob: 0.05,
      migration: 'A → A（稳定）',
      horizon: '6 个月',
      factors: ['环保处罚 1 起', '利润同比 -10.5%']
    },
    reportSteps: [
      { step: '名单导入', status: 'DONE' },
      { step: '模型运行', status: 'DONE' },
      { step: '数据清洗与多维框架', status: 'DONE' },
      { step: '差异沟通', status: 'TODO' },
      { step: '人工核查', status: 'TODO' },
      { step: '生成报告', status: 'TODO' },
      { step: '审核导出', status: 'TODO' }
    ],
    reportType: '定期',
    reportPeriod: '2026H2'
  },
  {
    id: 'PT-03',
    name: '某信托公司（股权质押对手方）',
    industry: '信托',
    orgScale: '大型',
    dims: [
      { name: '财务能力', score: 84, weight: 27 },
      { name: '履约表现', score: 88, weight: 23 },
      { name: '合规与处罚', score: 78, weight: 18 },
      { name: '运营风险', score: 72, weight: 14 },
      { name: '创新能力', score: 75, weight: 8 },
      { name: '行业前景', score: 76, weight: 10 }
    ],
    totalScore: 80.6,
    grade: 'AA',
    validTo: '2027-12-31',
    limit: 20000,
    used: 6800,
    inTransit: 0,
    exceeded: false,
    actionStatus: '正常',
    peers: [{ name: '某信托 B', score: 79.0, grade: 'AA', similarity: 0.9 }],
    contagion: { prob: 0.02, migration: 'AA → AA（稳定）', horizon: '6 个月', factors: ['质押股数接近预警线'] },
    reportSteps: [
      { step: '名单导入', status: 'DONE' },
      { step: '模型运行', status: 'DONE' },
      { step: '数据清洗与多维框架', status: 'DONE' },
      { step: '差异沟通', status: 'DONE' },
      { step: '人工核查', status: 'DONE' },
      { step: '生成报告', status: 'DONE' },
      { step: '审核导出', status: 'DONE' }
    ],
    reportType: '定期',
    reportPeriod: '2026H2'
  },
  {
    id: 'PT-04',
    name: '某建筑劳务分包公司',
    industry: '建筑劳务',
    orgScale: '小型',
    dims: [
      { name: '财务能力', score: 46, weight: 27 },
      { name: '履约表现', score: 42, weight: 23 },
      { name: '合规与处罚', score: 38, weight: 18 },
      { name: '运营风险', score: 44, weight: 14 },
      { name: '创新能力', score: 40, weight: 8 },
      { name: '行业前景', score: 44, weight: 10 }
    ],
    totalScore: 42.7,
    grade: 'CCC',
    validTo: '2027-03-31',
    limit: 1500,
    used: 900,
    inTransit: 700,
    exceeded: true,
    actionStatus: '已冻结（超限处置中）',
    peers: [{ name: '南粤人力集团', score: 61.2, grade: 'BBB', similarity: 0.86 }],
    contagion: {
      prob: 0.38,
      migration: 'CCC → D（未来两期）',
      horizon: '6 个月',
      factors: ['2 起劳动争议败诉', '税务处罚 1 起']
    },
    reportSteps: [
      { step: '名单导入', status: 'DONE' },
      { step: '模型运行', status: 'DONE' },
      { step: '数据清洗与多维框架', status: 'DOING' },
      { step: '差异沟通', status: 'TODO' },
      { step: '人工核查', status: 'TODO' },
      { step: '生成报告', status: 'TODO' },
      { step: '审核导出', status: 'TODO' }
    ],
    reportType: '触发式',
    reportPeriod: '2026-12-20'
  },
  {
    id: 'PT-05',
    name: '粤东建材集团',
    industry: '建材制造',
    orgScale: '大型',
    dims: [
      { name: '财务能力', score: 78, weight: 27 },
      { name: '履约表现', score: 80, weight: 23 },
      { name: '合规与处罚', score: 76, weight: 18 },
      { name: '运营风险', score: 74, weight: 14 },
      { name: '创新能力', score: 72, weight: 8 },
      { name: '行业前景', score: 78, weight: 10 }
    ],
    totalScore: 77.1,
    grade: 'A',
    validTo: '2027-09-30',
    limit: 15000,
    used: 6800,
    inTransit: 1200,
    exceeded: false,
    actionStatus: '正常',
    peers: [{ name: '华南建材贸易', score: 57.6, grade: 'B', similarity: 0.91 }],
    contagion: { prob: 0.04, migration: 'A → A（稳定）', horizon: '6 个月', factors: ['涉诉 1 起（已和解）'] },
    reportSteps: [
      { step: '名单导入', status: 'DONE' },
      { step: '模型运行', status: 'DONE' },
      { step: '数据清洗与多维框架', status: 'DONE' },
      { step: '差异沟通', status: 'DONE' },
      { step: '人工核查', status: 'DONE' },
      { step: '生成报告', status: 'DONE' },
      { step: '审核导出', status: 'DONE' }
    ],
    reportType: '定期',
    reportPeriod: '2026H2'
  },
  {
    id: 'PT-06',
    name: '国开基金（合作出资方）',
    industry: '基金',
    orgScale: '大型',
    dims: [
      { name: '财务能力', score: 90, weight: 27 },
      { name: '履约表现', score: 86, weight: 23 },
      { name: '合规与处罚', score: 88, weight: 18 },
      { name: '运营风险', score: 82, weight: 14 },
      { name: '创新能力', score: 70, weight: 8 },
      { name: '行业前景', score: 80, weight: 10 }
    ],
    totalScore: 85,
    grade: 'AA',
    validTo: '2027-12-31',
    limit: 30000,
    used: 12000,
    inTransit: 0,
    exceeded: false,
    actionStatus: '正常',
    peers: [{ name: '省财政产业基金', score: 82.0, grade: 'AA', similarity: 0.88 }],
    contagion: { prob: 0.01, migration: 'AA → AA（稳定）', horizon: '6 个月', factors: ['无重大风险事件'] },
    reportSteps: [
      { step: '名单导入', status: 'DONE' },
      { step: '模型运行', status: 'DONE' },
      { step: '数据清洗与多维框架', status: 'DONE' },
      { step: '差异沟通', status: 'DONE' },
      { step: '人工核查', status: 'DONE' },
      { step: '生成报告', status: 'DONE' },
      { step: '审核导出', status: 'DONE' }
    ],
    reportType: '定期',
    reportPeriod: '2026H2'
  }
];

const inventoryData: InventoryData = {
  mape: 0.062,
  forecast: [
    { month: '2027-01', p50: 6.85, p90: 7.42, riskIndex: 58 },
    { month: '2027-02', p50: 6.72, p90: 7.35, riskIndex: 57 },
    { month: '2027-03', p50: 6.96, p90: 7.68, riskIndex: 60 },
    { month: '2027-04', p50: 7.18, p90: 7.95, riskIndex: 63 },
    { month: '2027-05', p50: 7.05, p90: 7.86, riskIndex: 62 },
    { month: '2027-06', p50: 6.88, p90: 7.7, riskIndex: 59 },
    { month: '2027-07', p50: 7.24, p90: 8.1, riskIndex: 65 },
    { month: '2027-08', p50: 7.46, p90: 8.38, riskIndex: 68 },
    { month: '2027-09', p50: 7.12, p90: 8.05, riskIndex: 63 },
    { month: '2027-10', p50: 6.94, p90: 7.84, riskIndex: 60 },
    { month: '2027-11', p50: 7.3, p90: 8.24, riskIndex: 67 },
    { month: '2027-12', p50: 7.58, p90: 8.56, riskIndex: 71 }
  ],
  factors: [
    {
      id: 'F-01',
      name: '项目进度延期比例',
      stage: '规划',
      dim: '管理',
      value: 18.0,
      contributionPct: 22.4,
      sensitivity: 0.86,
      targetMin: 8,
      targetMax: 12
    },
    {
      id: 'F-02',
      name: '项目周期',
      stage: '规划',
      dim: '时间',
      value: 24.0,
      contributionPct: 15.6,
      sensitivity: 0.71,
      targetMin: 18,
      targetMax: 22
    },
    {
      id: 'F-03',
      name: '物资用量',
      stage: '采购',
      dim: '用量',
      value: 12800.0,
      contributionPct: 13.8,
      sensitivity: 0.64,
      targetMin: 11200,
      targetMax: 12000
    },
    {
      id: 'F-04',
      name: '采购提前天数',
      stage: '采购',
      dim: '时间',
      value: 45.0,
      contributionPct: 7.2,
      sensitivity: 0.41,
      targetMin: 30,
      targetMax: 38
    },
    {
      id: 'F-05',
      name: '在途时间',
      stage: '入库',
      dim: '时间',
      value: 12.0,
      contributionPct: 5.4,
      sensitivity: 0.33,
      targetMin: 7,
      targetMax: 9
    },
    {
      id: 'F-06',
      name: '入库验收周期',
      stage: '入库',
      dim: '时间',
      value: 6.0,
      contributionPct: 3.1,
      sensitivity: 0.22,
      targetMin: 4,
      targetMax: 5
    },
    {
      id: 'F-07',
      name: '领用周期',
      stage: '领用出库',
      dim: '时间',
      value: 19.0,
      contributionPct: 8.6,
      sensitivity: 0.48,
      targetMin: 14,
      targetMax: 16
    },
    {
      id: 'F-08',
      name: '规定领用期限超期占比',
      stage: '领用出库',
      dim: '管理',
      value: 14.0,
      contributionPct: 6.8,
      sensitivity: 0.39,
      targetMin: 6,
      targetMax: 10
    },
    {
      id: 'F-09',
      name: '长账龄遗留比例',
      stage: '领用出库',
      dim: '管理',
      value: 11.5,
      contributionPct: 5.9,
      sensitivity: 0.35,
      targetMin: 4,
      targetMax: 7
    },
    {
      id: 'F-10',
      name: '退库率',
      stage: '退库',
      dim: '管理',
      value: 9.2,
      contributionPct: 4.1,
      sensitivity: 0.27,
      targetMin: 5,
      targetMax: 7
    },
    {
      id: 'F-11',
      name: '退库处理天数',
      stage: '退库',
      dim: '时间',
      value: 15.0,
      contributionPct: 3.6,
      sensitivity: 0.24,
      targetMin: 7,
      targetMax: 10
    },
    {
      id: 'F-12',
      name: '寄售比例',
      stage: '采购',
      dim: '管理',
      value: 6.0,
      contributionPct: 3.5,
      sensitivity: 0.21,
      targetMin: 10,
      targetMax: 15
    }
  ],
  scenario: [
    { name: '基准情景（不采取措施）', baseline: 7.58, shocked: 7.58, deltaPct: 0 },
    { name: '压降项目延期比例至 10%', baseline: 7.58, shocked: 6.71, deltaPct: -11.5 },
    { name: '提高寄售比例至 15% + 退库提速至 8 天', baseline: 7.58, shocked: 6.42, deltaPct: -15.3 }
  ]
};

const evaRun: EvaRun = {
  period: '2027E',
  p50: 12.6,
  p90: 15.4,
  range: '8.9 ~ 15.4 亿元（P10–P90）',
  iterations: 100000,
  costMs: 4180,
  factors: [
    { name: '营业总收入', weight: 0.32, contributionPct: 31.5, kri: '收入完成率', threshold: '≥ 96%' },
    { name: '营业成本率', weight: 0.26, contributionPct: 25.8, kri: '成本费用利润率', threshold: '≥ 6.5%' },
    { name: '带息负债规模', weight: 0.18, contributionPct: 17.2, kri: '带息负债率', threshold: '≤ 58%' },
    { name: '平均融资成本', weight: 0.12, contributionPct: 12.4, kri: '综合融资成本率', threshold: '≤ 4.0%' },
    { name: '营运资金占用', weight: 0.12, contributionPct: 13.1, kri: '存货+应收周转天数', threshold: '≤ 150 天' }
  ],
  thresholds: [
    {
      name: '营业总收入',
      value: 96,
      unit: '%',
      suggestion: '预测分布 P15 对应 95.2%，建议由 95% 上调至 95.5%',
      approved: false
    },
    { name: '资产负债率', value: 75, unit: '%', suggestion: '维持监管红线 75% 不变', approved: true },
    {
      name: '带息负债率',
      value: 58,
      unit: '%',
      suggestion: '预测 P80 对应 60.1%，建议启用预警线 58% + 红线 62%',
      approved: false
    }
  ]
};

const strategyTargets: StrategyTarget[] = [
  {
    id: 'ST-01',
    name: '稳增长目标：营业收入 168 亿元',
    target: '2027E 营业收入 ≥ 168 亿元',
    owner: '战略投资部 · 赵文博',
    limits: [
      { node: '集团', kpi: '营业收入', limit: '168 亿元', threshold: '预警 ≤ 96% 完成率', light: 'YELLOW' },
      { node: '城市开发板块', kpi: '营业收入', limit: '62 亿元', threshold: '预警 ≤ 95%', light: 'YELLOW' },
      { node: '产业投资板块', kpi: '营业收入', limit: '48 亿元', threshold: '预警 ≤ 92%', light: 'RED' }
    ]
  },
  {
    id: 'ST-02',
    name: '降杠杆目标：资产负债率 ≤ 75%',
    target: '2027E 合并资产负债率 ≤ 75%',
    owner: '财务资金部 · 陈国栋',
    limits: [
      { node: '集团', kpi: '资产负债率', limit: '≤ 75%', threshold: '黄线 70%', light: 'RED' },
      { node: '华南置业', kpi: '资产负债率', limit: '≤ 78%', threshold: '黄线 74%', light: 'RED' }
    ]
  },
  {
    id: 'ST-03',
    name: '提质增效：EVA ≥ 12 亿元',
    target: '2027E EVA ≥ 12 亿元',
    owner: '战略投资部 · 赵文博',
    limits: [{ node: '集团', kpi: 'EVA', limit: '≥ 12 亿元', threshold: 'P50 低于目标即预警', light: 'GREEN' }]
  }
];

const investProjects: InvestProject[] = [
  {
    id: 'INV-01',
    name: '滨江城市更新项目（一期）',
    stage: '建设期',
    totalInvest: 18.6,
    npv: 2.4,
    irr: 8.6,
    riskLoss: 0.62,
    adjustedValue: 1.78,
    delayDays: 42,
    progress: 61,
    planProgress: 68,
    riskLevel: 'HIGH'
  },
  {
    id: 'INV-02',
    name: '临高滨海文旅综合体',
    stage: '决策期',
    totalInvest: 12.4,
    npv: 1.1,
    irr: 6.9,
    riskLoss: 0.48,
    adjustedValue: 0.62,
    delayDays: 0,
    progress: 0,
    planProgress: 0,
    riskLevel: 'MEDIUM'
  },
  {
    id: 'INV-03',
    name: '新能源储能装备基地',
    stage: '运营期',
    totalInvest: 9.8,
    npv: 1.9,
    irr: 10.2,
    riskLoss: 0.21,
    adjustedValue: 1.69,
    delayDays: 12,
    progress: 100,
    planProgress: 100,
    riskLevel: 'MEDIUM'
  }
];

const budgetRows: BudgetRow[] = [
  {
    indicator: 'EVA（亿元）',
    target: 13.0,
    forecastP50: 12.6,
    boundaryMin: 11.2,
    boundaryMax: 15.0,
    hit: '临界',
    evalScore: 78,
    grade: 'B'
  },
  {
    indicator: '利润总额（亿元）',
    target: 11.2,
    forecastP50: 11.6,
    boundaryMin: 9.8,
    boundaryMax: 12.6,
    hit: '安全',
    evalScore: 86,
    grade: 'A'
  },
  {
    indicator: '资产负债率（%）',
    target: 75.0,
    forecastP50: 77.6,
    boundaryMin: 68.0,
    boundaryMax: 75.0,
    hit: '越界',
    evalScore: 58,
    grade: 'C'
  },
  {
    indicator: '营业总收入（亿元）',
    target: 168.0,
    forecastP50: 164.2,
    boundaryMin: 152.0,
    boundaryMax: 176.0,
    hit: '临界',
    evalScore: 74,
    grade: 'B'
  }
];

const reports: ReportRow[] = [
  {
    id: 'RP-01',
    no: 'GRC-RPT-2026-12',
    title: '2026 年 12 月 GRC 一体化管理报告',
    type: '一体化 GRC 报告',
    period: '2026-12',
    status: 'PUBLISHED',
    owner: '审计监督部 · 黄志明',
    authScope: '董事会/审计与风险委员会',
    schedule: '每月 5 日自动固化',
    updatedAt: '2026-12-24 10:20'
  },
  {
    id: 'RP-02',
    no: 'GRC-RPT-2026-Q4',
    title: '2026 年第四季度内控评价报告',
    type: '内控评价报告',
    period: '2026Q4',
    status: 'REVIEW',
    owner: '审计监督部 · 黄志明',
    authScope: '经理层/审计与风险委员会',
    schedule: '每季末',
    updatedAt: '2026-12-23 16:08'
  },
  {
    id: 'RP-03',
    no: 'GRC-RPT-2026-12-B',
    title: '2026 年 12 月风险监测报告（指标预警专报）',
    type: '风险监测报告',
    period: '2026-12',
    status: 'DRAFT',
    owner: '风险管理部 · 沈琳',
    authScope: '经理层',
    schedule: '每月 3 日',
    updatedAt: '2026-12-22 09:45'
  },
  {
    id: 'RP-04',
    no: 'GRC-RPT-2026-12-C',
    title: '2026 年 12 月风险瞭望台周报',
    type: '瞭望台周报',
    period: '2026-W51',
    status: 'PUBLISHED',
    owner: '数字化中心 · 梁宇',
    authScope: '风险条线全员',
    schedule: '每周一',
    updatedAt: '2026-12-21 08:30'
  },
  {
    id: 'RP-05',
    no: 'GRC-RPT-2026-12-D',
    title: '债务风险专项监测报告（华南置业）',
    type: '专项报告',
    period: '2026-12',
    status: 'PUBLISHED',
    owner: '财务资金部 · 陈国栋',
    authScope: '经理层/财务条线',
    schedule: '触发式',
    updatedAt: '2026-12-19 14:12'
  }
];

const letters: LetterRow[] = [
  {
    id: 'LT-01',
    no: 'TISHI-2026-018',
    targetOrg: '华南置业有限公司',
    subject: '资产负债率、带息负债率超红线及到期债务集中提示',
    sourceType: '指标预警 WN-202612-0181',
    deadline: '2026-12-31',
    status: 'FEEDBACK'
  },
  {
    id: 'LT-02',
    no: 'TISHI-2026-019',
    targetOrg: '华南新能源装备制造公司',
    subject: '存货周转超红线及长账龄库存计提不足提示',
    sourceType: '指标预警 WN-202612-0206',
    deadline: '2027-01-15',
    status: 'SIGNED'
  },
  {
    id: 'LT-03',
    no: 'TISHI-2026-020',
    targetOrg: '华南城投产投集团',
    subject: '股权投资项目投后评价逾期督办提示',
    sourceType: '督查督办任务',
    deadline: '2027-01-10',
    status: 'SENT'
  },
  {
    id: 'LT-04',
    no: 'TISHI-2026-021',
    targetOrg: '临高滨海旅游开发公司',
    subject: '预算执行偏差超黄线提示',
    sourceType: '指标预警',
    deadline: '2027-01-20',
    status: 'DRAFT'
  },
  {
    id: 'LT-05',
    no: 'TISHI-2026-015',
    targetOrg: '华南城市建设投资集团（工程管理部）',
    subject: '在建项目资金支付超形象进度整改提示',
    sourceType: '穿透监管线索 PI-06',
    deadline: '2026-12-20',
    status: 'CLOSED'
  }
];

const patrolTickets: PatrolTicket[] = [
  {
    id: 'PTK-01',
    no: 'XC-202612-031',
    ruleName: '指标突破红线自动巡检',
    target: '华南置业 · 资产负债率',
    severity: 'HIGH',
    status: 'HANDLING',
    autoClosed: false,
    suggestion: '建议核对新增融资审批链条，制定降杠杆时间表（建议态）',
    runAt: '2026-12-25 08:00'
  },
  {
    id: 'PTK-02',
    no: 'XC-202612-032',
    ruleName: '指标突破红线自动巡检',
    target: '华南新能源 · 存货周转天数',
    severity: 'HIGH',
    status: 'ASSIGNED',
    autoClosed: false,
    suggestion: '建议核查长账龄库存跌价准备计提（建议态）',
    runAt: '2026-12-25 08:00'
  },
  {
    id: 'PTK-03',
    no: 'XC-202612-033',
    ruleName: '数据质量异常巡检',
    target: '带息负债率（口径断供 1 个）',
    severity: 'MID',
    status: 'VERIFIED',
    autoClosed: false,
    suggestion: '数据修正后复检通过则自动闭环',
    runAt: '2026-12-25 08:05'
  },
  {
    id: 'PTK-04',
    no: 'XC-202612-034',
    ruleName: '控制测试超期巡检',
    target: 'C-FIN-021 融资预算审批测试超期 5 天',
    severity: 'MID',
    status: 'CLOSED',
    autoClosed: true,
    suggestion: '复检通过，规则自动闭环',
    runAt: '2026-12-24 08:00'
  },
  {
    id: 'PTK-05',
    no: 'XC-202612-035',
    ruleName: '整改任务超期巡检',
    target: '关联方资金拆借未计息整改超期',
    severity: 'LOW',
    status: 'CLOSED',
    autoClosed: false,
    suggestion: '已整改完毕，人工关闭',
    runAt: '2026-12-20 08:00'
  }
];

const appraiseRows: AppraiseRow[] = [
  {
    id: 'AP-01',
    orgName: '华南城市建设投资集团',
    selfScore: 82.0,
    superiorScore: 79.5,
    finalScore: 80.4,
    grade: '良好',
    status: 'PUBLISHED'
  },
  {
    id: 'AP-02',
    orgName: '华南置业有限公司',
    selfScore: 71.5,
    superiorScore: 64.0,
    finalScore: 66.8,
    grade: '合格',
    status: 'PUBLISHED'
  },
  {
    id: 'AP-03',
    orgName: '华南新能源装备制造公司',
    selfScore: 68.0,
    superiorScore: 62.5,
    finalScore: 64.4,
    grade: '合格',
    status: 'REVIEWED'
  },
  {
    id: 'AP-04',
    orgName: '临高滨海旅游开发公司',
    selfScore: 76.0,
    superiorScore: 74.5,
    finalScore: 75.1,
    grade: '良好',
    status: 'SUPERIOR_REVIEWING'
  },
  {
    id: 'AP-05',
    orgName: '华南城投产投集团',
    selfScore: 74.0,
    superiorScore: 0,
    finalScore: 0,
    grade: '待评',
    status: 'SELF_REVIEWING'
  }
];

// ================= 20261227 C06 深度补齐：可维护配置种子（演示内存态，刷新复位） =================

export interface PenRule {
  id: string;
  name: string;
  target: string;
  metric: string;
  threshold: string;
  enabled: boolean;
  updatedAt: string;
}

const penRules: PenRule[] = [
  {
    id: 'PR-01',
    name: '资金流向穿透规则',
    target: '大额资金往来 / 关联方资金拆借',
    metric: '单笔 ≥ 5000 万元或累计 ≥ 1 亿元',
    threshold: 'T+1 预警',
    enabled: true,
    updatedAt: '2026-12-20 10:00'
  },
  {
    id: 'PR-02',
    name: '对外担保穿透规则',
    target: '对参股及表外主体担保',
    metric: '担保余额 / 净资产 > 30%',
    threshold: '红灯预警',
    enabled: true,
    updatedAt: '2026-12-20 10:05'
  },
  {
    id: 'PR-03',
    name: '股权投资穿透规则',
    target: '多层嵌套股权投资',
    metric: '嵌套层级 ≥ 3 层且无实际经营',
    threshold: '黄灯关注',
    enabled: true,
    updatedAt: '2026-12-21 09:30'
  },
  {
    id: 'PR-04',
    name: '采购招标穿透规则',
    target: '大宗采购与招投标',
    metric: '中标率异常 / 围标串标嫌疑',
    threshold: '线索转稽查',
    enabled: true,
    updatedAt: '2026-12-21 14:10'
  },
  {
    id: 'PR-05',
    name: '资产处置穿透规则',
    target: '重大资产转让 / 评估减值',
    metric: '转让价低于评估值 10% 以上',
    threshold: '红灯预警',
    enabled: true,
    updatedAt: '2026-12-22 16:20'
  },
  {
    id: 'PR-06',
    name: '债务违约穿透规则',
    target: '债券 / 借款逾期与交叉违约',
    metric: '逾期本金 ≥ 1000 万元',
    threshold: 'T+0 预警',
    enabled: false,
    updatedAt: '2026-12-22 17:00'
  }
];

export interface PlatformPlugin {
  id: string;
  name: string;
  category: string;
  version: string;
  vendor: string;
  enabled: boolean;
  desc: string;
}

const platformPlugins: PlatformPlugin[] = [
  {
    id: 'PLG-01',
    name: '审计底稿自动归集插件',
    category: '审计作业',
    version: '2.4.1',
    vendor: 'DDSOFT',
    enabled: true,
    desc: '按项目自动归集底稿、凭证与函证材料'
  },
  {
    id: 'PLG-02',
    name: '穿透式监管数据连接器',
    category: '数据接入',
    version: '1.8.0',
    vendor: 'DDSOFT',
    enabled: true,
    desc: '对接资金、担保、股权、采购、资产六类源系统'
  },
  {
    id: 'PLG-03',
    name: '风险预警规则引擎',
    category: '风险预警',
    version: '3.1.2',
    vendor: 'DDSOFT',
    enabled: true,
    desc: '阈值 / 趋势 / 关联规则可视化编排'
  },
  {
    id: 'PLG-04',
    name: '文档 AI 抽取 OCR',
    category: 'AI 能力',
    version: '5.0.3',
    vendor: '合规智能',
    enabled: false,
    desc: '合同、发票、函证图像字段抽取（待升级）'
  }
];

export interface PlatformModel {
  id: string;
  name: string;
  provider: string;
  model: string;
  // r3：可选的 WorkAI 后台已持久化模型 ID；填写后平台页可走真实连通性测试接口。
  remoteId?: string;
  scene: string;
  enabled: boolean;
  status: 'CONNECTED' | 'UNTESTED' | 'ERROR';
  lastTestAt: string;
}

const platformModels: PlatformModel[] = [
  {
    id: 'MDL-01',
    name: '审计 Copilot 主模型',
    provider: 'OpenAI 兼容',
    model: 'ddsoft-audit-pro',
    scene: '审计问答 / 底稿生成',
    enabled: true,
    status: 'CONNECTED',
    lastTestAt: '2026-12-26 09:12'
  },
  {
    id: 'MDL-02',
    name: '文档抽取模型',
    provider: '本地推理',
    model: 'doc-extractor-v3',
    scene: '合同 / 函证字段抽取',
    enabled: true,
    status: 'CONNECTED',
    lastTestAt: '2026-12-26 09:15'
  },
  {
    id: 'MDL-03',
    name: '风险情报摘要模型',
    provider: 'OpenAI 兼容',
    model: 'qwen-plus',
    scene: '外部情报摘要 / 分类',
    enabled: false,
    status: 'UNTESTED',
    lastTestAt: ''
  }
];

export interface DocScene {
  key: string;
  name: string;
  enabled: boolean;
}

const docScenes: DocScene[] = [
  { key: 'CONTRACT', name: '合同审查', enabled: true },
  { key: 'INVOICE', name: '发票核验', enabled: true },
  { key: 'LETTER', name: '函证回函', enabled: true },
  { key: 'REPORT', name: '审计报告', enabled: true },
  { key: 'VOUCHER', name: '会计凭证', enabled: false }
];

export const grcState = reactive({
  docScenes,
  indicatorLinks,
  penetrationTree,
  enterpriseProfiles,
  healthThresholds,
  intelEvents,
  debtItems,
  debtIndex,
  documents,
  partners,
  inventoryData,
  evaRun,
  strategyTargets,
  investProjects,
  budgetRows,
  reports,
  letters,
  patrolTickets,
  appraiseRows,
  penRules,
  platformPlugins,
  platformModels
});

/** 20261225-chenweihua：演示态动作（与后端应用服务同名语义，仅改演示内存） */
export function verifyIntel(id: string, valid: boolean): void {
  const row = grcState.intelEvents.find(e => e.id === id);
  if (row) row.verifyStatus = valid ? 'VALID' : 'INVALID';
}

export function confirmDocField(docId: string, key: string): void {
  const doc = grcState.documents.find(d => d.id === docId);
  const field = doc?.fields.find(f => f.key === key);
  if (field) field.confirmed = true;
}

export function disposeReview(docId: string, code: string): void {
  const doc = grcState.documents.find(d => d.id === docId);
  const review = doc?.reviews.find(r => r.code === code);
  if (review) review.disposed = true;
}

export function confirmDoc(docId: string): boolean {
  const doc = grcState.documents.find(d => d.id === docId);
  if (!doc) return false;
  // 20261225-chenweihua：对应 R-DOCAI-003：MUST 级命中项未处置不得通过
  const blocked = doc.reviews.some(r => r.level === 'MUST' && r.hit && !r.disposed);
  if (blocked) return false;
  doc.status = 'CONFIRMED';
  return true;
}

export function sendLetter(id: string): void {
  const row = grcState.letters.find(l => l.id === id);
  if (row && row.status === 'DRAFT') row.status = 'SENT';
}

export function advanceLetter(id: string): void {
  const row = grcState.letters.find(l => l.id === id);
  if (!row) return;
  const next: Record<string, LetterRow['status']> = { SENT: 'SIGNED', SIGNED: 'FEEDBACK', FEEDBACK: 'CLOSED' };
  if (next[row.status]) row.status = next[row.status];
}

export function publishReport(id: string): void {
  const row = grcState.reports.find(r => r.id === id);
  if (row && row.status === 'REVIEW') row.status = 'PUBLISHED';
}

export function dispatchTicket(id: string): void {
  const row = grcState.patrolTickets.find(t => t.id === id);
  if (row && row.status === 'OPEN') row.status = 'ASSIGNED';
}

export function verifyTicket(id: string): void {
  const row = grcState.patrolTickets.find(t => t.id === id);
  if (row && row.status === 'HANDLING') row.status = 'VERIFIED';
}

export function closeTicket(id: string): void {
  const row = grcState.patrolTickets.find(t => t.id === id);
  if (row) row.status = 'CLOSED';
}

export function approveThreshold(name: string): void {
  const row = grcState.evaRun.thresholds.find(t => t.name === name);
  if (row) row.approved = true;
}

/** 20261225-chenweihua：指标→风险 联动汇总（用于联动中心/驾驶舱，全部基于已登记映射计算） */
export function linkageSummary(): {
  red: number;
  yellow: number;
  green: number;
  warningCount: number;
  mappedRisks: number;
} {
  const list = grcState.indicatorLinks;
  return {
    red: list.filter(i => i.light === 'RED').length,
    yellow: list.filter(i => i.light === 'YELLOW').length,
    green: list.filter(i => i.light === 'GREEN').length,
    warningCount: list.filter(i => Boolean(i.warnTicketNo)).length,
    mappedRisks: new Set(list.map(i => i.linkedRiskCode)).size
  };
}

/** 20261225-chenweihua：穿透树扁平化 + 统计 */
export function flattenPenetration(node: PenetrationNode = grcState.penetrationTree): PenetrationNode[] {
  return [node, ...node.children.flatMap(c => flattenPenetration(c))];
}

// ================= 20261227 C06 深度补齐：可维护对象写操作（演示内存态，刷新复位） =================

function c06Now(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function c06Id(prefix: string, len: number): string {
  return `${prefix}-${Date.now().toString(36)}-${len + 1}`;
}

function linkRiskScore(light: Light): number {
  if (light === 'RED') return 82;
  if (light === 'YELLOW') return 56;
  return 22;
}

// ---------- 指标 × 风险 联动映射维护 ----------

export type LinkCmd = Omit<
  IndicatorRiskLink,
  'id' | 'light' | 'trend' | 'riskScore' | 'warnTicketNo' | 'metricContract'
> & { metricContract?: string };

export function linkageCreate(cmd: LinkCmd): IndicatorRiskLink {
  if (!cmd.indicatorCode.trim() || !cmd.indicatorName.trim()) throw new Error('联动映射：指标编码与名称必填');
  if (!cmd.linkedRiskCode.trim()) throw new Error('联动映射：关联风险编码必填');
  if (!(cmd.redAt > cmd.yellowAt) && cmd.direction === 'HIGH_BAD') {
    throw new Error('HIGH_BAD 方向要求红灯阈值大于黄灯阈值');
  }
  if (!(cmd.redAt < cmd.yellowAt) && cmd.direction === 'LOW_BAD') {
    throw new Error('LOW_BAD 方向要求红灯阈值小于黄灯阈值');
  }
  const light = lightOf(cmd.value, cmd.yellowAt, cmd.redAt, cmd.direction);
  const row: IndicatorRiskLink = {
    ...cmd,
    id: c06Id('IL', grcState.indicatorLinks.length),
    light,
    trend: [],
    riskScore: linkRiskScore(light),
    warnTicketNo: '',
    metricContract: cmd.metricContract || 'C06-MANUAL'
  };
  grcState.indicatorLinks.unshift(row);
  return row;
}

export function linkageUpdate(id: string, patch: Partial<LinkCmd>): void {
  const row = grcState.indicatorLinks.find(x => x.id === id);
  if (!row) throw new Error('联动映射不存在');
  Object.assign(row, patch);
  const light = lightOf(row.value, row.yellowAt, row.redAt, row.direction);
  row.light = light;
  row.riskScore = linkRiskScore(light);
}

export function linkageRemove(id: string): void {
  const idx = grcState.indicatorLinks.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('联动映射不存在');
  grcState.indicatorLinks.splice(idx, 1);
}

// ---------- 穿透规则维护 ----------

export function penRuleSave(cmd: Partial<PenRule> & { name: string }): PenRule {
  if (!cmd.name.trim()) throw new Error('规则名称必填');
  if (cmd.id) {
    const row = grcState.penRules.find(r => r.id === cmd.id);
    if (!row) throw new Error('穿透规则不存在');
    Object.assign(row, cmd, { updatedAt: c06Now() });
    return row;
  }
  const row: PenRule = {
    id: c06Id('PR', grcState.penRules.length),
    name: cmd.name,
    target: cmd.target ?? '',
    metric: cmd.metric ?? '',
    threshold: cmd.threshold ?? '',
    enabled: cmd.enabled ?? true,
    updatedAt: c06Now()
  };
  grcState.penRules.unshift(row);
  return row;
}

export function penRuleToggle(id: string, enabled: boolean): void {
  const row = grcState.penRules.find(r => r.id === id);
  if (row) {
    row.enabled = enabled;
    row.updatedAt = c06Now();
  }
}

export function penRuleRemove(id: string): void {
  const idx = grcState.penRules.findIndex(r => r.id === id);
  if (idx >= 0) grcState.penRules.splice(idx, 1);
}

// ---------- 穿透树节点 / 线索维护 ----------

function findNodeWithParent(
  root: PenetrationNode,
  id: string,
  parent: PenetrationNode | null = null
): { node: PenetrationNode; parent: PenetrationNode | null; index: number } | null {
  if (root.id === id) return { node: root, parent, index: -1 };
  for (let i = 0; i < root.children.length; i += 1) {
    const hit = findNodeWithParent(root.children[i], id, root);
    if (hit) return hit;
  }
  return null;
}

export function penAddNode(
  parentId: string | null,
  cmd: { name: string; level: PenetrationNode['level']; orgName: string }
): PenetrationNode {
  if (!cmd.name.trim()) throw new Error('节点名称必填');
  const node: PenetrationNode = {
    id: c06Id('PEN', flattenPenetration().length),
    name: cmd.name,
    level: cmd.level,
    orgName: cmd.orgName || cmd.name,
    riskScore: 0,
    riskLevel: '未评级',
    metrics: [],
    issues: [],
    children: []
  };
  if (!parentId) {
    grcState.penetrationTree.children.push(node);
  } else {
    const hit = findNodeWithParent(grcState.penetrationTree, parentId);
    if (!hit) throw new Error('父节点不存在');
    hit.node.children.push(node);
  }
  return node;
}

export function penUpdateNode(id: string, patch: Partial<Pick<PenetrationNode, 'name' | 'level' | 'orgName'>>): void {
  const hit = findNodeWithParent(grcState.penetrationTree, id);
  if (!hit) throw new Error('穿透节点不存在');
  Object.assign(hit.node, patch);
}

export function penRemoveNode(id: string): void {
  if (id === grcState.penetrationTree.id) throw new Error('集团根节点不可删除');
  const hit = findNodeWithParent(grcState.penetrationTree, id);
  if (!hit || !hit.parent) throw new Error('穿透节点不存在');
  const idx = hit.parent.children.findIndex(c => c.id === id);
  if (idx >= 0) hit.parent.children.splice(idx, 1);
}

export function penAddIssue(
  nodeId: string,
  cmd: { title: string; severity: PenetrationNode['issues'][number]['severity']; owner: string; due: string }
): void {
  const hit = findNodeWithParent(grcState.penetrationTree, nodeId);
  if (!hit) throw new Error('穿透节点不存在');
  if (!cmd.title.trim()) throw new Error('线索标题必填');
  hit.node.issues.push({
    id: c06Id('PIS', hit.node.issues.length),
    title: cmd.title,
    severity: cmd.severity,
    status: '待核查',
    owner: cmd.owner || '穿透监管岗',
    due: cmd.due || '待定'
  });
}

export function penUpdateIssueStatus(nodeId: string, issueId: string, status: string): void {
  const hit = findNodeWithParent(grcState.penetrationTree, nodeId);
  const issue = hit?.node.issues.find(i => i.id === issueId);
  if (!issue) throw new Error('线索不存在');
  issue.status = status;
}

export function penRemoveIssue(nodeId: string, issueId: string): void {
  const hit = findNodeWithParent(grcState.penetrationTree, nodeId);
  if (!hit) return;
  const idx = hit.node.issues.findIndex(i => i.id === issueId);
  if (idx >= 0) hit.node.issues.splice(idx, 1);
}

// ---------- 企业画像：标签 / 关注点维护 ----------

export function entTagAdd(entId: string, leaderName: string, tag: { dim: string; tag: string; score: number }): void {
  const ent = grcState.enterpriseProfiles.find(e => e.id === entId);
  const leader = ent?.leaders.find(l => l.name === leaderName);
  if (!leader) throw new Error('领导画像不存在');
  if (!tag.tag.trim()) throw new Error('标签内容必填');
  leader.tags.push({ dim: tag.dim || '综合', tag: tag.tag.trim(), score: Number(tag.score) || 0 });
}

export function entTagRemove(entId: string, leaderName: string, tagIndex: number): void {
  const leader = grcState.enterpriseProfiles.find(e => e.id === entId)?.leaders.find(l => l.name === leaderName);
  if (leader && tagIndex >= 0 && tagIndex < leader.tags.length) leader.tags.splice(tagIndex, 1);
}

export function entConcernAdd(entId: string, text: string): void {
  const ent = grcState.enterpriseProfiles.find(e => e.id === entId);
  if (!ent) throw new Error('企业画像不存在');
  if (!text.trim()) throw new Error('关注事项内容必填');
  ent.checkup.concerns.push(text.trim());
  ent.checkup.yellow += 1;
}

export function entConcernRemove(entId: string, index: number): void {
  const ent = grcState.enterpriseProfiles.find(e => e.id === entId);
  if (ent && index >= 0 && index < ent.checkup.concerns.length) {
    ent.checkup.concerns.splice(index, 1);
    ent.checkup.yellow = Math.max(0, ent.checkup.yellow - 1);
  }
}

// ---------- 健康度阈值维护 ----------

export function thresholdUpdate(id: string, patch: Partial<ThresholdRow>): void {
  const row = grcState.healthThresholds.find(t => t.id === id);
  if (!row) throw new Error('阈值指标不存在');
  Object.assign(row, patch);
  if (patch.volatilityPct !== undefined || patch.volatilityLimit !== undefined) {
    const pct = Number(row.volatilityPct) || 0;
    const limit = Number(row.volatilityLimit) || 0;
    if (limit > 0) {
      if (pct >= limit) row.light = 'RED';
      else if (pct >= limit * 0.8) row.light = 'YELLOW';
      else row.light = 'GREEN';
    }
  }
}

// ---------- 外部情报事件维护 + 转预警 ----------

export type IntelCmd = Omit<IntelEvent, 'id' | 'no' | 'verifyStatus' | 'aiSummary' | 'aiConfidence'> &
  Partial<Pick<IntelEvent, 'aiSummary' | 'aiConfidence'>>;

export function intelCreate(cmd: IntelCmd): IntelEvent {
  if (!cmd.title.trim() || !cmd.orgName.trim()) throw new Error('情报标题与主体必填');
  const row: IntelEvent = {
    ...cmd,
    id: c06Id('INT', grcState.intelEvents.length),
    no: `QB-2026-${String(grcState.intelEvents.length + 1).padStart(3, '0')}`,
    verifyStatus: 'PENDING',
    aiSummary: cmd.aiSummary || '人工录入情报，待 AI 摘要与核验。',
    aiConfidence: cmd.aiConfidence ?? 0
  };
  grcState.intelEvents.unshift(row);
  return row;
}

export function intelUpdate(id: string, patch: Partial<IntelCmd>): void {
  const row = grcState.intelEvents.find(e => e.id === id);
  if (!row) throw new Error('情报事件不存在');
  Object.assign(row, patch);
}

export function intelRemove(id: string): void {
  const idx = grcState.intelEvents.findIndex(e => e.id === id);
  if (idx >= 0) grcState.intelEvents.splice(idx, 1);
}

export function intelToWarning(id: string): string {
  const row = grcState.intelEvents.find(e => e.id === id);
  if (!row) throw new Error('情报事件不存在');
  if (row.warnTicketNo) return row.warnTicketNo;
  row.warnTicketNo = `YJ-${Date.now().toString(36).toUpperCase()}`;
  return row.warnTicketNo;
}

// ---------- 债务台账维护 ----------

export type DebtCmd = Omit<DebtItem, 'id'>;

export function debtCreate(cmd: DebtCmd): DebtItem {
  if (!cmd.orgName.trim() || !cmd.category.trim()) throw new Error('债务主体与类别必填');
  const row: DebtItem = { ...cmd, id: c06Id('DEBT', grcState.debtItems.length) };
  grcState.debtItems.unshift(row);
  return row;
}

export function debtUpdate(id: string, patch: Partial<DebtCmd>): void {
  const row = grcState.debtItems.find(d => d.id === id);
  if (!row) throw new Error('债务记录不存在');
  Object.assign(row, patch);
}

export function debtRemove(id: string): void {
  const idx = grcState.debtItems.findIndex(d => d.id === id);
  if (idx >= 0) grcState.debtItems.splice(idx, 1);
}

// ---------- 文档 AI 抽取任务维护 ----------

export function docCreate(cmd: { name: string; docType: string; scene: string }): DocItem {
  if (!cmd.name.trim()) throw new Error('文档名称必填');
  const row: DocItem = {
    id: c06Id('DOC', grcState.documents.length),
    name: cmd.name,
    docType: cmd.docType || '合同',
    scene: cmd.scene || '合同审查',
    classifiedType: cmd.docType || '待分类',
    classifyConfidence: 0,
    status: 'PARSED',
    fields: [],
    reviews: []
  };
  grcState.documents.unshift(row);
  return row;
}

export function docRemove(id: string): void {
  const idx = grcState.documents.findIndex(d => d.id === id);
  if (idx >= 0) grcState.documents.splice(idx, 1);
}

export function docFieldUpdate(docId: string, key: string, value: string): void {
  const field = grcState.documents.find(d => d.id === docId)?.fields.find(f => f.key === key);
  if (field) {
    field.value = value;
    field.confirmed = false;
  }
}

export function docSceneToggle(key: string, enabled: boolean): void {
  const scene = grcState.docScenes.find(s => s.key === key);
  if (scene) scene.enabled = enabled;
}

// ---------- 合作方信用评级维护 ----------

export type PartnerCmd = Omit<PartnerCredit, 'id' | 'dims' | 'peers' | 'contagion' | 'reportSteps'> &
  Partial<Pick<PartnerCredit, 'dims' | 'peers' | 'contagion' | 'reportSteps'>>;

function defaultReportSteps(): PartnerCredit['reportSteps'] {
  return [
    { step: '评级初评', status: 'DONE' },
    { step: '风险复核', status: 'DOING' },
    { step: '评审委员会审议', status: 'TODO' },
    { step: '评级发布与额度联动', status: 'TODO' }
  ];
}

export function partnerCreate(cmd: PartnerCmd): PartnerCredit {
  if (!cmd.name.trim()) throw new Error('合作方名称必填');
  const row: PartnerCredit = {
    id: c06Id('PTR', grcState.partners.length),
    name: cmd.name,
    industry: cmd.industry || '—',
    orgScale: cmd.orgScale || '中型',
    dims: cmd.dims ?? [
      { name: '财务状况', score: 70, weight: 30 },
      { name: '履约记录', score: 75, weight: 30 },
      { name: '治理与合规', score: 72, weight: 20 },
      { name: '外部环境', score: 70, weight: 20 }
    ],
    totalScore: cmd.totalScore ?? 72,
    grade: cmd.grade || 'BBB',
    validTo: cmd.validTo || '2027-12-31',
    limit: cmd.limit ?? 0,
    used: cmd.used ?? 0,
    inTransit: cmd.inTransit ?? 0,
    exceeded: cmd.exceeded ?? false,
    actionStatus: cmd.actionStatus || '正常合作',
    peers: cmd.peers ?? [],
    contagion: cmd.contagion ?? { prob: 0, migration: '无', horizon: '12 个月', factors: [] },
    reportSteps: cmd.reportSteps ?? defaultReportSteps(),
    reportType: cmd.reportType || '定期',
    reportPeriod: cmd.reportPeriod || '2026 年度'
  };
  grcState.partners.unshift(row);
  return row;
}

export function partnerUpdate(id: string, patch: Partial<PartnerCmd>): void {
  const row = grcState.partners.find(p => p.id === id);
  if (!row) throw new Error('合作方不存在');
  Object.assign(row, patch);
}

export function partnerRemove(id: string): void {
  const idx = grcState.partners.findIndex(p => p.id === id);
  if (idx >= 0) grcState.partners.splice(idx, 1);
}

export function partnerAdvanceStep(id: string): void {
  const row = grcState.partners.find(p => p.id === id);
  if (!row) return;
  const doing = row.reportSteps.find(s => s.status === 'DOING');
  if (doing) {
    doing.status = 'DONE';
    const next = row.reportSteps.find(s => s.status === 'TODO');
    if (next) next.status = 'DOING';
  } else {
    const first = row.reportSteps.find(s => s.status === 'TODO');
    if (first) first.status = 'DOING';
  }
}

// ---------- 库存情景模拟维护 ----------

export function inventoryScenarioAdd(cmd: { name: string; baseline: number; shocked: number }): void {
  if (!cmd.name.trim()) throw new Error('情景名称必填');
  if (!(cmd.baseline > 0)) throw new Error('基准库存必须大于 0');
  const deltaPct = Math.round(((cmd.shocked - cmd.baseline) / cmd.baseline) * 1000) / 10;
  grcState.inventoryData.scenario.push({
    name: cmd.name.trim(),
    baseline: Number(cmd.baseline),
    shocked: Number(cmd.shocked),
    deltaPct
  });
}

export function inventoryScenarioRemove(index: number): void {
  if (index >= 0 && index < grcState.inventoryData.scenario.length) {
    grcState.inventoryData.scenario.splice(index, 1);
  }
}

// ---------- 战略投资项目维护 / 阈值校准 ----------

export type InvestCmd = Omit<InvestProject, 'id'>;

export function investCreate(cmd: InvestCmd): InvestProject {
  if (!cmd.name.trim()) throw new Error('项目名称必填');
  const row: InvestProject = { ...cmd, id: c06Id('INV', grcState.investProjects.length) };
  grcState.investProjects.unshift(row);
  return row;
}

export function investUpdate(id: string, patch: Partial<InvestCmd>): void {
  const row = grcState.investProjects.find(p => p.id === id);
  if (!row) throw new Error('投资项目不存在');
  Object.assign(row, patch);
}

export function investRemove(id: string): void {
  const idx = grcState.investProjects.findIndex(p => p.id === id);
  if (idx >= 0) grcState.investProjects.splice(idx, 1);
}

export function evaThresholdUpdate(name: string, patch: { value?: number; suggestion?: string }): void {
  const row = grcState.evaRun.thresholds.find(t => t.name === name);
  if (!row) throw new Error('阈值不存在');
  if (patch.value !== undefined && Number.isFinite(patch.value)) row.value = patch.value;
  if (patch.suggestion !== undefined) row.suggestion = patch.suggestion;
}

// ---------- 平台中心：报告 / 提示函 / 巡检工单维护 ----------

export function reportCreate(cmd: Omit<ReportRow, 'id' | 'no' | 'updatedAt'>): ReportRow {
  if (!cmd.title.trim()) throw new Error('报告标题必填');
  const row: ReportRow = {
    ...cmd,
    id: c06Id('RPT', grcState.reports.length),
    no: `BG-2026-${String(grcState.reports.length + 1).padStart(3, '0')}`,
    updatedAt: c06Now()
  };
  grcState.reports.unshift(row);
  return row;
}

export function letterCreate(cmd: Omit<LetterRow, 'id' | 'no'>): LetterRow {
  if (!cmd.subject.trim() || !cmd.targetOrg.trim()) throw new Error('提示函主题与接收单位必填');
  const row: LetterRow = {
    ...cmd,
    id: c06Id('LTR', grcState.letters.length),
    no: `TS-2026-${String(grcState.letters.length + 1).padStart(3, '0')}`
  };
  grcState.letters.unshift(row);
  return row;
}

export function ticketCreate(cmd: Omit<PatrolTicket, 'id' | 'no' | 'runAt'>): PatrolTicket {
  if (!cmd.ruleName.trim() || !cmd.target.trim()) throw new Error('巡检规则与对象必填');
  const row: PatrolTicket = {
    ...cmd,
    id: c06Id('PTK', grcState.patrolTickets.length),
    no: `XC-202612-${String(grcState.patrolTickets.length + 36).padStart(3, '0')}`,
    runAt: c06Now()
  };
  grcState.patrolTickets.unshift(row);
  return row;
}

// ---------- 平台插件 / 模型配置维护 ----------

export function pluginSave(cmd: Partial<PlatformPlugin> & { name: string }): PlatformPlugin {
  if (!cmd.name.trim()) throw new Error('插件名称必填');
  if (cmd.id) {
    const row = grcState.platformPlugins.find(p => p.id === cmd.id);
    if (!row) throw new Error('插件不存在');
    Object.assign(row, cmd);
    return row;
  }
  const row: PlatformPlugin = {
    id: c06Id('PLG', grcState.platformPlugins.length),
    name: cmd.name,
    category: cmd.category || '其他',
    version: cmd.version || '1.0.0',
    vendor: cmd.vendor || 'DDSOFT',
    enabled: cmd.enabled ?? true,
    desc: cmd.desc || ''
  };
  grcState.platformPlugins.push(row);
  return row;
}

export function pluginToggle(id: string, enabled: boolean): void {
  const row = grcState.platformPlugins.find(p => p.id === id);
  if (row) row.enabled = enabled;
}

export function pluginRemove(id: string): void {
  const idx = grcState.platformPlugins.findIndex(p => p.id === id);
  if (idx >= 0) grcState.platformPlugins.splice(idx, 1);
}

export function modelSave(cmd: Partial<PlatformModel> & { name: string; model: string }): PlatformModel {
  if (!cmd.name.trim() || !cmd.model.trim()) throw new Error('模型名称与模型标识必填');
  if (cmd.id) {
    const row = grcState.platformModels.find(m => m.id === cmd.id);
    if (!row) throw new Error('模型配置不存在');
    Object.assign(row, cmd);
    return row;
  }
  const row: PlatformModel = {
    id: c06Id('MDL', grcState.platformModels.length),
    name: cmd.name,
    provider: cmd.provider || 'OpenAI 兼容',
    model: cmd.model,
    remoteId: cmd.remoteId || '',
    scene: cmd.scene || '通用',
    enabled: cmd.enabled ?? true,
    status: 'UNTESTED',
    lastTestAt: ''
  };
  grcState.platformModels.push(row);
  return row;
}

export function modelToggle(id: string, enabled: boolean): void {
  const row = grcState.platformModels.find(m => m.id === id);
  if (row) row.enabled = enabled;
}

export function modelRemove(id: string): void {
  const idx = grcState.platformModels.findIndex(m => m.id === id);
  if (idx >= 0) grcState.platformModels.splice(idx, 1);
}

export function modelTest(id: string): string {
  const row = grcState.platformModels.find(m => m.id === id);
  if (!row) throw new Error('模型配置不存在');
  // 演示态校验：仅做配置完整性检查并回写状态，不发起真实网络请求（真实测试需配置 remoteId 走 /workai 接口）
  if (!row.provider || !row.model) {
    row.status = 'ERROR';
    throw new Error('模型提供方或模型标识不完整');
  }
  row.status = 'CONNECTED';
  row.lastTestAt = c06Now();
  return row.lastTestAt;
}
