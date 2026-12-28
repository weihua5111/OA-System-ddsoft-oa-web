/**
 * 20261227：专项审计 2.0 —— 分区 C（投资与资本 + 战略与经营 + 境外与国际化）11 类专项方法链与台账种子。演示内存态，不改既有种子。
 *
 * 契约见 ./special-expansion-types.ts；本文件仅导出 SPECIAL_DATA_C，由 special-catalog.ts 统一注册。
 * 数据口径：超大型中央企业集团化经营场景，金额单位万元，项目与问题 ID 全局唯一，代码仅在类型内唯一。
 */
import type { SpecialTypeDef } from './special-expansion-types';

export const SPECIAL_DATA_C: SpecialTypeDef[] = [
  {
    key: 'special/inv',
    category: 'investment',
    name: '投资后评价',
    code: 'ZX-INV-01',
    priority: 'CORE',
    tagline: '投后绩效与决策偏差回溯评价',
    summary:
      '对已建成投产并运营满一定期限的固定资产投资与股权投资项目开展后评价，对照可研目标复核决策、建设、运营与回报全链条。重点揭示超概算、达产不及预期、回报低于基准及决策程序缺陷，为投资问责、整改闭环和后续投资决策提供依据。',
    objectives: [
      '复核项目立项、可研、决策与实施程序合规性，检查“三重一大”集体决策执行情况',
      '对比可研与实际在投资概算、工期、产能、收入成本及 IRR、NPV、回收期等方面的偏差并归因',
      '评价项目达产达标、财务效益、社会效益与持续经营能力',
      '检查概算调整、竣工验收、资产转固、资金支付与招投标等建设管理环节',
      '推动后评价发现问题整改与责任追究，完善投资决策闭环和成果运用机制'
    ],
    scope:
      '2023—2025 年完成竣工验收并投产运营满 12 个月的集团及二级企业固定资产投资项目、股权投资项目，重点覆盖投资额 1 亿元以上及超概算、达产滞后、回报不达预期项目；延伸核查设计、施工、监理、采购及运营等相关单位。',
    basis: [
      {
        name: '《中央企业投资监督管理办法》（国资委令第34号）',
        clause: '投资监管、年度投资计划、投资项目后评价、投资风险管控与责任追究相关条款',
        usage: '核查投资决策程序、计划执行、后评价制度建立与成果运用情况'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '投资并购、固定资产投资、转让产权等领域违规经营投资责任追究情形与认定标准',
        usage: '对未批先建、违规决策、超概失控等问题进行责任定性与追责建议'
      },
      {
        name: '《企业投资项目核准和备案管理条例》（国务院令第673号）',
        clause: '项目核准、备案、开工建设与竣工验收等合规要求相关条款',
        usage: '核查立项核准（备案）、规划用地与开工手续完整性'
      },
      {
        name: '《企业投资项目后评价管理办法》',
        clause: '后评价范围、评价时点、评价内容、方法程序与成果运用相关条款（按现行有效版本执行）',
        usage: '确定后评价时点、指标体系与报告框架，检查应评未评问题'
      },
      {
        name: '《企业国有资产交易监督管理办法》（国资委 财政部令第32号）',
        clause: '企业产权转让、增资、资产转让进场交易、信息披露与定价相关条款',
        usage: '核查股权投资退出、资产处置与产权转让的进场交易合规性'
      },
      {
        name: '《建设项目经济评价方法与参数（第三版）》（国家发展改革委、建设部）',
        clause: '财务评价指标、基准收益率、现金流与不确定性分析参数口径',
        usage: '复核 IRR、NPV、投资回收期等评价指标计算口径与参数选取'
      }
    ],
    risks: [
      {
        area: '决策合规',
        risk: '未批先建、越权决策或可研流于形式，“三重一大”集体决策记录缺失或倒签',
        level: 'HIGH',
        signal: '实际开工时间早于投资决策批复，会议纪要、审批单与合同时间相互矛盾',
        programCode: 'P-01',
        alert: true,
        hits: 3,
        amountWan: 128000
      },
      {
        area: '概算控制',
        risk: '超概算未履行调整审批，概算编制深度不足、虚增概算或概算外投资',
        level: 'HIGH',
        signal: '竣工决算超批复概算 10% 以上且无调整批复，概算外设备采购占比异常',
        programCode: 'P-03',
        alert: true,
        hits: 5,
        amountWan: 46200
      },
      {
        area: '投资效益',
        risk: '可研收益测算乐观，投产后 IRR 低于基准、产能利用率不足且长期不达预期',
        level: 'HIGH',
        signal: '连续两年产能利用率低于 60%，实际 IRR 低于可研值 30% 以上或低于行业基准',
        programCode: 'P-02',
        alert: true,
        hits: 6,
        amountWan: 89500
      },
      {
        area: '建设管理',
        risk: '工期严重拖延、未验先投、竣工决算与资产转固长期滞后',
        level: 'MID',
        signal: '实际工期超合同 20% 以上，投产 12 个月仍未完成竣工决算和转固',
        programCode: 'P-04',
        alert: false,
        hits: 4,
        amountWan: 18600
      },
      {
        area: '资金支付',
        risk: '工程款支付超工程进度，预付款、质保金与往来款管理不规范',
        level: 'MID',
        signal: '累计付款比例超过形象进度，预付账款长期挂账且无对应到货',
        programCode: 'P-06',
        alert: false,
        hits: 7,
        amountWan: 9300
      },
      {
        area: '采购招标',
        risk: '应招未招、围标串标线索，合同条款背离招投标文件或中标结果',
        level: 'MID',
        signal: '同一供应商在多标段连续中标，合同实质性条款与中标通知书不一致',
        programCode: 'P-07',
        alert: false,
        hits: 2,
        amountWan: 15400
      },
      {
        area: '股权回报',
        risk: '参股项目“只投不管”，长期不分红、股东履职缺位，退出定价不公允',
        level: 'MID',
        signal: '参股企业连续 3 年不分红，无董事委派、股东会决议或股权管理记录',
        programCode: 'P-09',
        alert: false,
        hits: 4,
        amountWan: 32000
      },
      {
        area: '评价闭环',
        risk: '后评价覆盖率低、评价发现问题整改不力，成果未应用于后续投资决策',
        level: 'LOW',
        signal: '应评未评项目清单与评价台账不一致，整改台账无闭环证据',
        programCode: 'P-08',
        alert: false,
        hits: 9,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '投资决策与“三重一大”合规性检查',
        method: '调取可研、立项、党委会/董事会决议、批复与授权台账，按决策链条逐环节比对时间、权限与表决记录',
        dataSource: 'OA 决策台账、投资管理系统、会议系统、档案系统',
        sample: '近三年投资额 5000 万元以上项目全量抽查，其余按 30% 抽样',
        risk: '未批先建、越权决策、决策程序缺失'
      },
      {
        code: 'P-02',
        name: '可研目标与实际绩效偏差分析',
        method: '建立可研指标与投后实际对照矩阵，计算投资偏差、产能、收入、成本、IRR、NPV、回收期偏差并归因',
        dataSource: '投资管理系统、财务系统、运营报表、可研报告',
        sample: '全部已完成后评价项目，重点项目逐项分析',
        risk: '可研失真、效益不达预期'
      },
      {
        code: 'P-03',
        name: '投资概算与建设成本复核',
        method: '对比批复概算、调整概算、合同结算与竣工决算，核查概算外支出、价差预备费与建设单位管理费',
        dataSource: '投资管理系统、财务系统、工程结算资料、决算报告',
        sample: '超概项目全查，其余按金额分层抽样',
        risk: '超概算失控、概算外投资'
      },
      {
        code: 'P-04',
        name: '工期、竣工验收与资产转固检查',
        method: '核对开竣工报告、验收记录、竣工决算与转固凭证，检查未验先投和长期在建工程挂账',
        dataSource: '工程管理系统、财务系统、固定资产系统',
        sample: '投产满 12 个月项目全量核对',
        risk: '未验先投、决算转固滞后'
      },
      {
        code: 'P-05',
        name: '运营达产与财务效益评价',
        method: '分析产能利用率、产销率、毛利率、现金流与 EVA，复核达产期、爬坡期假设实现情况',
        dataSource: '生产运营系统、财务系统、统计报表',
        sample: '重点项目连续 24 个月月度数据',
        risk: '达产不及预期、现金流风险'
      },
      {
        code: 'P-06',
        name: '投资资金来源与支付合规核查',
        method: '核查资本金到位、融资结构、资金挪用、工程款支付比例、预付款与质保金扣留',
        dataSource: '财务系统、资金系统、银行流水、合同台账',
        sample: '大额支付凭证抽样并追踪至收款方',
        risk: '资金挪用、超付与往来挂账'
      },
      {
        code: 'P-07',
        name: '招投标与合同履约抽查',
        method: '检查招标方式、招标文件、评标报告、中标通知与合同一致性，延伸核查供应商关联关系',
        dataSource: '采购招标系统、合同系统、供应商库、公共资源交易平台',
        sample: '施工合同与设备采购合同按金额抽 40%',
        risk: '应招未招、围串标、合同背离'
      },
      {
        code: 'P-08',
        name: '后评价制度执行与成果运用检查',
        method: '核对后评价年度计划、覆盖率、报告质量、问题整改与投资考核挂钩情况',
        dataSource: '投资管理系统、审计台账、整改台账、考核办法',
        sample: '近三年后评价报告及整改记录全量',
        risk: '评价走过场、成果不运用'
      },
      {
        code: 'P-09',
        name: '股权投资分红与退出回收核查',
        method: '核查参股公司治理履职、分红决议、股权估值、退出方案、进场交易与回收资金',
        dataSource: '产权登记系统、投资管理系统、财务系统、工商与司法公开信息',
        sample: '全部参股及退出项目',
        risk: '只投不管、退出定价不公允'
      },
      {
        code: 'P-10',
        name: '问题整改与责任追究跟踪',
        method: '建立后评价问题清单，跟踪整改证据、追责处理、制度修订与典型案例通报',
        dataSource: '审计整改系统、纪检监察台账、人力资源考核系统',
        sample: '全部审计发现问题逐项销号',
        risk: '整改不到位、问责宽松软'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '投资决策合规率',
        formula: '合规决策项目数 ÷ 抽查项目数 × 100%',
        target: '100%',
        actual: '90.5%',
        unit: '%',
        weight: 14,
        score: 90.5,
        level: 'A',
        trend: 'FLAT'
      },
      {
        code: 'I-02',
        name: '概算控制达标率',
        formula: '未超批复概算项目数 ÷ 评价项目数 × 100%',
        target: '≥95%',
        actual: '78.0%',
        unit: '%',
        weight: 14,
        score: 76.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '达产达标率',
        formula: '达到设计产能项目数 ÷ 应达产项目数 × 100%',
        target: '≥90%',
        actual: '68.5%',
        unit: '%',
        weight: 13,
        score: 66.0,
        level: 'D',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: 'IRR 目标达成率',
        formula: '实际 IRR ÷ 可研 IRR × 100%（低于基准按 0 计）',
        target: '≥90%',
        actual: '72.0%',
        unit: '%',
        weight: 13,
        score: 71.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-05',
        name: '竣工决算及时率',
        formula: '规定期限内完成决算项目数 ÷ 应决算项目数 × 100%',
        target: '100%',
        actual: '84.0%',
        unit: '%',
        weight: 12,
        score: 82.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '评价问题整改完成率',
        formula: '已闭环问题数 ÷ 应整改问题数 × 100%',
        target: '≥95%',
        actual: '81.0%',
        unit: '%',
        weight: 12,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '后评价计划覆盖率',
        formula: '已完成评价项目数 ÷ 应评价项目数 × 100%',
        target: '100%',
        actual: '88.0%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '投资回报达标率',
        formula: 'IRR 不低于基准收益率项目数 ÷ 评价项目数 × 100%',
        target: '≥85%',
        actual: '70.0%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: 'C',
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '决策程序类',
        symptom: '未批先建、越权审批，“三重一大”决策记录缺失、倒签或与实际执行不一致',
        basis:
          '《中央企业投资监督管理办法》（国资委令第34号）投资决策与监管相关条款；《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）相关情形',
        handling: '责令停止违规行为、补办审批或追责，依规移送责任追究，纳入企业负责人经营业绩考核',
        severity: 'HIGH'
      },
      {
        type: '可研质量类',
        symptom: '可研报告收益测算依据不足、盲目乐观，市场、技术与敏感性分析缺失，投后大幅偏差',
        basis: '《企业投资项目后评价管理办法》后评价内容与成果运用相关条款；建设项目经济评价方法与参数',
        handling: '核减虚增效益、重新评价，追究可研编制与评审责任，完善可研评审专家库和质量考核',
        severity: 'MID'
      },
      {
        type: '概算管理类',
        symptom: '超概算 10% 以上未履行调整审批，概算外支出、虚列工程建设其他费用',
        basis: '《中央企业投资监督管理办法》投资项目概算与风险管控相关条款；37 号令违规经营投资责任情形',
        handling: '责令限期补办概算调整，超概部分说明资金来源，对相关责任人问责',
        severity: 'HIGH'
      },
      {
        type: '建设程序类',
        symptom: '未竣工验收即投入使用，竣工决算和资产转固长期不办，在建工程长期挂账',
        basis: '《企业投资项目核准和备案管理条例》及建设项目竣工验收、财务决算相关规定',
        handling: '责令限期验收决算与转固，计提折旧并调整损益，纳入基建考核',
        severity: 'MID'
      },
      {
        type: '资金支付类',
        symptom: '工程款支付超形象进度，预付款无担保长期挂账，质保金未按规定扣留',
        basis: '企业资金管理、工程价款结算与内部控制相关制度',
        handling: '追回超付资金、补办担保与结算，完善支付复核和合同付款条款',
        severity: 'MID'
      },
      {
        type: '招投标采购类',
        symptom: '应招未招、化整为零规避招标，中标人与合同签订主体不一致，存在围标串标线索',
        basis: '《中华人民共和国招标投标法》及其实施条例；《企业国有资产交易监督管理办法》（32号令）相关条款',
        handling: '认定合同效力风险、移送招投标监管或纪检监察，追究采购与招标管理责任',
        severity: 'HIGH'
      },
      {
        type: '股权管理类',
        symptom: '参股企业“只投不管”，长期不分红、不派董事，股权被质押冻结或低价转让',
        basis: '《企业国有资产交易监督管理办法》（32号令）；《中央企业投资监督管理办法》参股投资管理相关条款',
        handling: '强化股东履职和分红管理，启动股权退出或减值测试，违规转让的追责并追损',
        severity: 'MID'
      },
      {
        type: '评价闭环类',
        symptom: '后评价覆盖率不足，报告问题无整改台账，评价结果未与考核、投资计划挂钩',
        basis: '《企业投资项目后评价管理办法》成果运用与整改跟踪相关条款',
        handling: '补评漏评项目，建立问题销号机制，将后评价结果纳入投资决策和考核约束',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '投资超概算偏差预警模型',
        logic:
          '竣工决算或预计总投资 ÷ 批复概算 > 110% 且无概算调整批复，或概算外合同金额占比 > 5% 时预警，按偏差率分级',
        source: '投资管理系统、财务系统、合同与结算系统、概算批复台账',
        hits: 5,
        amountWan: 46200
      },
      {
        name: '达产不及预期与 IRR 偏差模型',
        logic:
          '连续两年产能利用率 < 60%，或实际 IRR 低于可研值 30% 以上、低于行业基准，触发效益偏差预警并自动归集归因字段',
        source: '生产运营系统、财务系统、可研与后评价报告库',
        hits: 6,
        amountWan: 89500
      },
      {
        name: '投资资金异常支付模型',
        logic: '累计付款比例 > 工程形象进度 10 个百分点，或预付款账龄 > 12 个月无到货、收款方与中标人不一致时命中',
        source: '资金系统、财务系统、合同系统、银行流水',
        hits: 7,
        amountWan: 9300
      },
      {
        name: '参股企业“只投不管”识别模型',
        logic: '连续 3 年无现金分红、无董事/监事委派记录、无股东会决议，或股权存在质押冻结、工商异常的参股项目自动标记',
        source: '产权登记系统、投资管理系统、工商司法公开数据、财务系统',
        hits: 4,
        amountWan: 32000
      }
    ],
    templates: [
      { name: '投资后评价审计工作方案', phase: '计划', required: true },
      { name: '投资决策与审批合规核查表', phase: '现场', required: true },
      { name: '概算执行与竣工决算复核底稿', phase: '现场', required: true },
      { name: '可研目标与实际绩效对比分析表', phase: '现场', required: true },
      { name: '投资后评价报告（含问题与责任建议）', phase: '报告', required: true },
      { name: '后评价问题整改跟踪销号台账', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 12, findings: 38, amountWan: 186000 },
      { year: '2023', projects: 14, findings: 45, amountWan: 214000 },
      { year: '2024', projects: 16, findings: 52, amountWan: 268000 },
      { year: '2025', projects: 18, findings: 61, amountWan: 305000 },
      { year: '2026', projects: 15, findings: 47, amountWan: 242000 }
    ],
    projects: [
      {
        id: 'sp-inv-01',
        code: 'ZX-2026-101',
        name: '华南智能制造基地一期投资后评价',
        org: '华南制造板块（广州）',
        leader: '陈建国',
        period: '2026-03 至 2026-07',
        status: 'ONGOING',
        progress: 62,
        riskLevel: 'HIGH',
        findings: 5,
        amountWan: 128000,
        rectRate: 0,
        planEnd: '2026-09-30',
        teamSize: 7,
        scope: '总投资 12.8 亿元智能制造产线、配套厂房及设备采购，覆盖决策、建设、投产全周期'
      },
      {
        id: 'sp-inv-02',
        code: 'ZX-2026-102',
        name: '西南水电配套材料项目后评价',
        org: '西南建材有限公司',
        leader: '李慧敏',
        period: '2026-01 至 2026-05',
        status: 'REPORTING',
        progress: 88,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 46200,
        rectRate: 25,
        planEnd: '2026-08-31',
        teamSize: 5,
        scope: '年产 60 万吨水电配套建材项目，含概算执行、设备采购与达产评价'
      },
      {
        id: 'sp-inv-03',
        code: 'ZX-2026-103',
        name: '华东仓储物流园项目后评价',
        org: '华东物流事业部',
        leader: '王志强',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 78,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 89500,
        rectRate: 62,
        planEnd: '2026-12-20',
        teamSize: 8,
        scope: '一期仓储园 28 万平方米，重点评价达产、出租率、IRR 与竣工决算'
      },
      {
        id: 'sp-inv-04',
        code: 'ZX-2026-104',
        name: '参股新能源装备公司股权投资后评价',
        org: '集团投资部',
        leader: '赵晓岚',
        period: '2025-06 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 32000,
        rectRate: 100,
        planEnd: '2026-03-31',
        teamSize: 4,
        scope: '持股 22% 的新能源装备企业，评价股东履职、分红、估值与退出安排'
      },
      {
        id: 'sp-inv-05',
        code: 'ZX-2026-105',
        name: '华北风电运维中心项目后评价',
        org: '华北能源公司',
        leader: '孙鹏飞',
        period: '2026-11 至 2027-03',
        status: 'PLANNED',
        progress: 8,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 21500,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 6,
        scope: '风电运维中心及备件库建设项目，计划投产满一年后开展后评价'
      }
    ],
    findings: [
      {
        id: 'sf-inv-01',
        code: 'WT-2026-101',
        projectId: 'sp-inv-01',
        projectName: '华南智能制造基地一期投资后评价',
        title: '二期产线在可研批复前先行启动土建，决策审批时间与施工许可存在倒签迹象',
        basis:
          '《中央企业投资监督管理办法》（国资委令第34号）投资决策程序相关条款；《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        amountWan: 12800,
        severity: 'HIGH',
        owner: '华南制造板块投资管理部（周明）',
        dueDate: '2026-10-31',
        status: 'OPEN'
      },
      {
        id: 'sf-inv-02',
        code: 'WT-2026-102',
        projectId: 'sp-inv-02',
        projectName: '西南水电配套材料项目后评价',
        title: '项目竣工决算超批复概算 18.6%，其中 8600 万元概算外设备采购未履行调整审批',
        basis: '《中央企业投资监督管理办法》（国资委令第34号）概算管理相关条款；37 号令违规经营投资责任情形',
        amountWan: 8600,
        severity: 'HIGH',
        owner: '西南建材公司工程部（吴海）',
        dueDate: '2026-09-30',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-inv-03',
        code: 'WT-2026-103',
        projectId: 'sp-inv-03',
        projectName: '华东仓储物流园项目后评价',
        title: '投产后连续两年产能利用率不足 55%，实际 IRR 3.2% 远低于可研 9.8%，效益测算明显失真',
        basis: '《企业投资项目后评价管理办法》绩效评价相关条款；建设项目经济评价方法与参数',
        amountWan: 52000,
        severity: 'MID',
        owner: '华东物流事业部运营部（郑凯）',
        dueDate: '2026-11-30',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-inv-04',
        code: 'WT-2026-104',
        projectId: 'sp-inv-04',
        projectName: '参股新能源装备公司股权投资后评价',
        title: '参股公司连续三年未分红，集团未委派董事且无股东履职记录，股权管理“只投不管”',
        basis: '《企业国有资产交易监督管理办法》（32号令）；《中央企业投资监督管理办法》参股投资管理相关条款',
        amountWan: 32000,
        severity: 'MID',
        owner: '集团投资部股权管理处（冯莉）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-inv-05',
        code: 'WT-2026-105',
        projectId: 'sp-inv-03',
        projectName: '华东仓储物流园项目后评价',
        title: '项目投产 14 个月仍未完成竣工决算，2.4 亿元在建工程未及时转固，折旧计提不完整',
        basis: '企业财务通则及建设项目竣工财务决算管理相关规定；企业会计准则关于固定资产确认的要求',
        amountWan: 18600,
        severity: 'LOW',
        owner: '华东物流事业部财务部（许静）',
        dueDate: '2026-10-15',
        status: 'CLOSED'
      },
      {
        id: 'sf-inv-06',
        code: 'WT-2026-106',
        projectId: 'sp-inv-02',
        projectName: '西南水电配套材料项目后评价',
        title: '主要设备采购未按规定公开招标，合同实质性条款与中标通知书不一致，涉及金额 1.54 亿元',
        basis: '《中华人民共和国招标投标法》及其实施条例；《企业国有资产交易监督管理办法》（32号令）',
        amountWan: 15400,
        severity: 'MID',
        owner: '西南建材公司采购部（蒋涛）',
        dueDate: '2026-12-15',
        status: 'OPEN'
      },
      {
        id: 'sf-inv-07',
        code: 'WT-2026-107',
        projectId: 'sp-inv-01',
        projectName: '华南智能制造基地一期投资后评价',
        title: '工程进度款累计支付比例超形象进度 12 个百分点，3200 万元预付款长期挂账无到货',
        basis: '企业资金管理办法、工程价款结算办法及内部控制规范',
        amountWan: 9300,
        severity: 'LOW',
        owner: '华南制造板块财务部（韩雪）',
        dueDate: '2026-11-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/equity',
    category: 'investment',
    name: '股权投资与并购审计',
    code: 'ZX-INV-02',
    priority: 'CORE',
    tagline: '并购全流程与商誉减值穿透审计',
    summary:
      '围绕股权投资、并购重组、增资参股与退出全流程，审计尽职调查、估值定价、交易结构、决策审批、协议条款、交割整合与商誉减值。重点揭示高溢价并购、业绩承诺失真、利益输送、整合失控和国有资产流失风险，维护国有资本安全。',
    objectives: [
      '核查并购立项、尽职调查、估值定价、资产评估备案与“三重一大”决策程序合规性',
      '审查交易结构、支付方式、业绩对赌、回购担保、竞业限制等关键条款的风险敞口',
      '检查产权交易进场、信息披露、对价支付、股权交割与工商变更的真实性、完整性',
      '评价并购后整合、公司治理、业绩承诺完成、商誉减值测试与投后管理有效性',
      '核查股权退出、减值核销与责任追究，揭示利益输送和国有资产流失线索'
    ],
    scope:
      '2023—2026 年集团及各级子企业发起或实施的股权投资、并购重组、增资扩股、合资合作及股权退出项目，重点覆盖交易额 5 亿元以上、高溢价（增值率超 100%）、含业绩对赌、跨界并购及商誉余额较大的项目；延伸核查标的企业、中介机构与交易对手。',
    basis: [
      {
        name: '《中央企业投资监督管理办法》（国资委令第34号）',
        clause: '投资事前管理、投资决策、并购重组、投资风险管控与事后监督相关条款',
        usage: '核查并购投资计划、决策权限、风险管控与后评价要求落实'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '投资并购、改组改制、产权转让、资金管理等领域责任追究情形',
        usage: '对尽调失职、高估贱卖、违规担保、利益输送等问题定性追责'
      },
      {
        name: '《企业国有资产交易监督管理办法》（国资委 财政部令第32号）',
        clause: '企业产权转让、增资、资产转让的进场交易、信息披露、定价与结算条款',
        usage: '核查股权及资产交易是否进场、公开披露和公允定价'
      },
      {
        name: '《上市公司重大资产重组管理办法》（中国证监会令第166号修订）',
        clause: '重大资产重组认定、信息披露、发行股份购买资产、业绩承诺与减值补偿相关条款',
        usage: '审查上市公司平台并购重组合规性、业绩承诺与补偿执行'
      },
      {
        name: '《企业会计准则第20号——企业合并》《企业会计准则第8号——资产减值》',
        clause: '企业合并成本、商誉确认、减值测试与减值损失确认相关规定',
        usage: '复核商誉初始计量、年度减值测试参数与减值计提充分性'
      },
      {
        name: '《中华人民共和国公司法》（2023年修订）',
        clause: '对外投资、关联交易、董事监事高级管理人员忠实勤勉义务及股东权利相关条款',
        usage: '核查公司治理、关联并购与董监高履职责任'
      }
    ],
    risks: [
      {
        area: '尽调质量',
        risk: '尽职调查流于形式，未发现标的隐性负债、对外担保、诉讼税务与财务造假',
        level: 'HIGH',
        signal: '尽调报告与交割后发现重大事项差异显著，中介机构工作底稿缺失或结论模板化',
        programCode: 'P-01',
        alert: true,
        hits: 4,
        amountWan: 156000
      },
      {
        area: '估值定价',
        risk: '高溢价并购、评估增值率异常，收益法假设激进，评估机构选聘与备案不合规',
        level: 'HIGH',
        signal: '评估增值率超 200%，预测增长率显著高于行业，评估报告未按规定备案',
        programCode: 'P-02',
        alert: true,
        hits: 5,
        amountWan: 238000
      },
      {
        area: '决策审批',
        risk: '越权决策、拆分交易规避审批，未履行“三重一大”、国资监管报批或反垄断申报',
        level: 'HIGH',
        signal: '同一标的短期内拆分多笔交易，报批文件晚于协议签署或交割',
        programCode: 'P-03',
        alert: false,
        hits: 2,
        amountWan: 76000
      },
      {
        area: '协议条款',
        risk: '业绩对赌与回购条款设计缺陷，担保、反稀释、竞业限制缺失或无法执行',
        level: 'MID',
        signal: '对赌期短、补偿义务人与标的混同，回购条款未约定担保或履约保障',
        programCode: 'P-04',
        alert: true,
        hits: 6,
        amountWan: 94000
      },
      {
        area: '交易交割',
        risk: '未按约支付对价、股权未过户、印章证照与账户未交接，交割条件未落实',
        level: 'MID',
        signal: '付款进度与工商变更、资产移交脱节，标的仍由原股东控制印章账户',
        programCode: 'P-05',
        alert: false,
        hits: 3,
        amountWan: 41000
      },
      {
        area: '整合管控',
        risk: '并购后整合迟缓，治理缺位、财务并表失控、核心团队与客户流失',
        level: 'MID',
        signal: '交割满一年未完成章程修订与董事委派，标的预算、资金与内审未纳入集团体系',
        programCode: 'P-06',
        alert: false,
        hits: 5,
        amountWan: 68000
      },
      {
        area: '商誉减值',
        risk: '商誉减值测试不审慎，业绩承诺未达标仍不计提或延后计提减值',
        level: 'HIGH',
        signal: '标的连续两年未完成业绩承诺，商誉减值测试折现率与增长率假设未调整',
        programCode: 'P-07',
        alert: true,
        hits: 4,
        amountWan: 122000
      },
      {
        area: '退出与利益输送',
        risk: '股权退出低价转让、受让方关联化，违规提供担保、借款或利益输送',
        level: 'MID',
        signal: '退出评估值与成交价背离，受让方成立时间短、与原交易对手存在关联',
        programCode: 'P-09',
        alert: false,
        hits: 3,
        amountWan: 57000
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '并购尽职调查质量复核',
        method: '复核财务、法律、业务、税务、人力尽调报告与工作底稿，比对尽调发现与交割后实际差异，评估中介机构履职',
        dataSource: '尽调报告、中介工作底稿、标的财务与法律资料、交割后审计报告',
        sample: '交易额 5 亿元以上项目全查，其余抽 30%',
        risk: '隐性负债、造假与重大遗漏'
      },
      {
        code: 'P-02',
        name: '估值与资产评估定价审查',
        method: '复核评估方法、增值率、收益法关键假设、折现率与可比交易，检查评估机构选聘、备案与复核',
        dataSource: '评估报告、评估备案表、行业研究、产权交易平台成交数据',
        sample: '全部并购项目估值报告',
        risk: '高溢价、估值失真、定价不公允'
      },
      {
        code: 'P-03',
        name: '决策审批与监管程序检查',
        method: '沿立项、可研、党委会/董事会、国资报批、反垄断申报、上市公司披露链条核对权限与时点',
        dataSource: 'OA 决策台账、投资管理系统、监管批复、公告文件',
        sample: '全部并购项目决策档案',
        risk: '越权决策、规避审批、程序倒置'
      },
      {
        code: 'P-04',
        name: '交易协议关键条款审查',
        method: '审查对价调整、业绩承诺、补偿回购、担保、陈述保证、竞业禁止、僵局解决与违约责任条款',
        dataSource: '并购协议、补充协议、对赌协议、担保合同',
        sample: '全部含对赌或分期支付安排项目',
        risk: '条款缺陷、追偿无保障'
      },
      {
        code: 'P-05',
        name: '交割执行与对价支付核查',
        method: '核对交割先决条件、工商变更、印章证照、银行账户、资产与人员交接，追踪对价支付与资金监管',
        dataSource: '工商档案、交割清单、银行流水、产权登记系统',
        sample: '全部已交割项目',
        risk: '交割瑕疵、资金挪用、股权悬空'
      },
      {
        code: 'P-06',
        name: '并购后整合与治理评价',
        method: '评价章程修订、董监高委派、并表管理、资金集中、制度对接、文化整合与核心团队稳定',
        dataSource: '并购整合方案、董事会决议、财务并表数据、人力资源台账',
        sample: '交割满 12 个月项目',
        risk: '整合失控、治理缺位'
      },
      {
        code: 'P-07',
        name: '业绩承诺与商誉减值复核',
        method: '逐年核对承诺利润与实现数、补偿测算与履行，复核商誉减值测试参数、资产组划分与披露',
        dataSource: '标的审计报告、业绩承诺完成说明、减值测试报告、年报',
        sample: '全部存在业绩承诺或商誉余额项目',
        risk: '承诺失真、减值计提不充分'
      },
      {
        code: 'P-08',
        name: '并购资金来源与融资合规检查',
        method: '核查自有资金、并购贷款、债券、基金及配资结构，检查杠杆水平、担保与资金用途',
        dataSource: '财务系统、资金系统、贷款合同、融资台账',
        sample: '并购融资全量核查',
        risk: '高杠杆、资金挪用、违规担保'
      },
      {
        code: 'P-09',
        name: '股权退出与资产处置审计',
        method: '检查退出决策、评估进场、受让方关联关系、回收资金与核销审批，核查是否存在利益输送',
        dataSource: '产权登记系统、产权交易平台、财务系统、工商信息',
        sample: '近三年退出项目全查',
        risk: '低价转让、国有资产流失'
      },
      {
        code: 'P-10',
        name: '并购后评价与责任追究跟踪',
        method: '开展并购后评价，跟踪业绩补偿、减值问责、整改销号与中介机构责任追究',
        dataSource: '后评价报告、整改台账、责任追究台账',
        sample: '近三年并购项目',
        risk: '并购失败无人担责'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '并购决策合规率',
        formula: '合规决策项目数 ÷ 并购项目数 × 100%',
        target: '100%',
        actual: '93.0%',
        unit: '%',
        weight: 14,
        score: 91.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '评估增值率控制达标率',
        formula: '增值率低于管控阈值项目数 ÷ 评估项目数 × 100%',
        target: '≥90%',
        actual: '72.0%',
        unit: '%',
        weight: 14,
        score: 73.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '业绩承诺完成率',
        formula: '承诺期累计实现净利润 ÷ 累计承诺净利润 × 100%',
        target: '≥100%',
        actual: '84.0%',
        unit: '%',
        weight: 13,
        score: 82.0,
        level: 'B',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '商誉减值计提充分率',
        formula: '应计提减值项目中已充分计提项目数 ÷ 应计提项目数 × 100%',
        target: '100%',
        actual: '76.0%',
        unit: '%',
        weight: 13,
        score: 75.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '交割条件落实率',
        formula: '已落实交割先决条件数 ÷ 约定条件总数 × 100%',
        target: '100%',
        actual: '90.5%',
        unit: '%',
        weight: 12,
        score: 88.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '并购整合计划完成率',
        formula: '已完成整合里程碑数 ÷ 计划里程碑数 × 100%',
        target: '≥95%',
        actual: '78.5%',
        unit: '%',
        weight: 12,
        score: 77.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '业绩补偿收回率',
        formula: '已收回补偿金额 ÷ 应补偿金额 × 100%',
        target: '≥95%',
        actual: '68.0%',
        unit: '%',
        weight: 11,
        score: 67.5,
        level: 'D',
        trend: 'DOWN'
      },
      {
        code: 'I-08',
        name: '并购项目后评价覆盖率',
        formula: '已完成后评价项目数 ÷ 应评价并购项目数 × 100%',
        target: '100%',
        actual: '85.0%',
        unit: '%',
        weight: 11,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '尽调失真类',
        symptom: '尽调报告隐瞒标的对外担保、未决诉讼、税务欠缴、关联资金占用或财务造假线索',
        basis: '《中央企业违规经营投资责任追究实施办法（试行）》（37号令）投资并购责任情形；中介机构执业相关规定',
        handling: '补充审计与追溯调整，追究尽调机构及内部团队责任，涉嫌违法的移送线索',
        severity: 'HIGH'
      },
      {
        type: '估值高估类',
        symptom: '收益法预测增长率与行业趋势严重背离，评估增值率畸高且无合理解释，评估未备案',
        basis: '《企业国有资产交易监督管理办法》（32号令）；资产评估管理及备案相关规定',
        handling: '重新评估或调整交易对价，问责评估选聘与评审环节，涉嫌利益输送的立案核查',
        severity: 'HIGH'
      },
      {
        type: '程序违规类',
        symptom: '拆分交易规避审批，未履行“三重一大”、国资监管报批或经营者集中申报',
        basis: '《中央企业投资监督管理办法》（34号令）；《中华人民共和国反垄断法》经营者集中相关规定',
        handling: '补办程序并通报，对越权决策责任人追责，必要时暂停或撤销交易',
        severity: 'HIGH'
      },
      {
        type: '对赌失效类',
        symptom: '业绩承诺指标单一、补偿义务人无履约能力，回购条款未设担保，补偿长期不到位',
        basis: '并购协议、对赌协议及《中华人民共和国民法典》合同编相关规定；上市公司重组监管要求',
        handling: '补充担保与履约保障，启动仲裁诉讼追偿，将补偿执行纳入考核',
        severity: 'MID'
      },
      {
        type: '交割失控类',
        symptom: '股权未过户、印章证照与网银未交接，原股东继续控制标的，交割条件未落实即付款',
        basis: '股权转让协议、《中华人民共和国公司法》关于股东权利与变更登记的规定',
        handling: '限期完成交割与交接，冻结未付对价，必要时申请保全并追究违约责任',
        severity: 'MID'
      },
      {
        type: '整合失控类',
        symptom: '并购后未委派董事、未并表资金与制度，核心团队批量离职，客户与订单流失',
        basis: '《中央企业投资监督管理办法》投后管理相关条款；企业内部控制应用指引',
        handling: '启动整合整改专班，完善治理与管控嵌入，评估减值并追究整合责任',
        severity: 'MID'
      },
      {
        type: '商誉减值类',
        symptom: '标的业绩连续不达标，商誉减值测试仍采用激进假设，应减未减、延后减值',
        basis: '《企业会计准则第8号——资产减值》《企业会计准则第20号——企业合并》',
        handling: '审计调整计提减值，追溯更正财报，追究财务与评估责任',
        severity: 'HIGH'
      },
      {
        type: '退出输送类',
        symptom: '退出受让方与原交易对手关联，成交价显著低于评估值，违规提供借款或担保',
        basis: '《企业国有资产交易监督管理办法》（32号令）；37 号令产权转让与资金管理责任情形',
        handling: '进场重新公开交易、追损挽损，移送纪检监察或司法机关',
        severity: 'HIGH'
      }
    ],
    models: [
      {
        name: '并购高溢价与商誉减值预警模型',
        logic:
          '评估增值率 > 200% 或商誉/净资产 > 30%，且标的连续两年业绩承诺完成率 < 90% 时预警，自动推送减值测试复核清单',
        source: '评估报告、并购台账、标的审计报告、财务系统',
        hits: 4,
        amountWan: 122000
      },
      {
        name: '业绩承诺补偿缺口模型',
        logic: '按承诺净利润与实际净利润逐年计算补偿缺口，关联补偿义务人征信、担保与诉讼信息，识别补偿无法收回风险',
        source: '业绩承诺台账、标的财报、征信与司法公开数据',
        hits: 6,
        amountWan: 94000
      },
      {
        name: '并购交易关联关系与利益输送识别模型',
        logic: '穿透交易对手、受让方、中介机构与集团员工的工商、股权、资金往来，识别隐性关联和异常资金回流',
        source: '工商股权数据、银行流水、产权交易平台、OA 关联方库',
        hits: 3,
        amountWan: 57000
      },
      {
        name: '交割条件与付款进度偏离模型',
        logic: '付款比例高于交割条件落实比例，或股权过户、印章交接、工商变更逾期超过 30 天的项目自动预警',
        source: '并购合同台账、付款系统、工商登记信息、交割清单',
        hits: 3,
        amountWan: 41000
      }
    ],
    templates: [
      { name: '股权投资与并购审计方案', phase: '计划', required: true },
      { name: '并购尽职调查与中介报告复核底稿', phase: '现场', required: true },
      { name: '估值定价与评估备案核查表', phase: '现场', required: true },
      { name: '交易协议关键条款与交割核查表', phase: '现场', required: true },
      { name: '商誉减值与业绩承诺复核底稿', phase: '报告', required: true },
      { name: '并购问题整改与补偿追偿跟踪台账', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 9, findings: 31, amountWan: 420000 },
      { year: '2023', projects: 11, findings: 39, amountWan: 510000 },
      { year: '2024', projects: 13, findings: 48, amountWan: 635000 },
      { year: '2025', projects: 12, findings: 44, amountWan: 588000 },
      { year: '2026', projects: 10, findings: 36, amountWan: 402000 }
    ],
    projects: [
      {
        id: 'sp-equity-01',
        code: 'ZX-2026-111',
        name: '收购中科精密装备 60% 股权并购审计',
        org: '集团装备制造板块',
        leader: '秦海峰',
        period: '2026-02 至 2026-08',
        status: 'ONGOING',
        progress: 58,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 238000,
        rectRate: 0,
        planEnd: '2026-12-31',
        teamSize: 9,
        scope: '交易对价 23.8 亿元，含业绩对赌、商誉确认与交割整合全过程审计'
      },
      {
        id: 'sp-equity-02',
        code: 'ZX-2026-112',
        name: '合资设立新能源材料公司股权审计',
        org: '新材料产业公司',
        leader: '林婉清',
        period: '2026-01 至 2026-06',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 76000,
        rectRate: 30,
        planEnd: '2026-09-30',
        teamSize: 6,
        scope: '与外部方合资新设，集团持股 51%，审查出资、估值与治理安排'
      },
      {
        id: 'sp-equity-03',
        code: 'ZX-2026-113',
        name: '并购华东连锁商超股权后评价',
        org: '商贸流通事业部',
        leader: '高建军',
        period: '2025-08 至 2026-01',
        status: 'RECTIFYING',
        progress: 74,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 122000,
        rectRate: 55,
        planEnd: '2026-11-30',
        teamSize: 8,
        scope: '并购标的连续两年未完成业绩承诺，重点审计商誉减值与补偿追偿'
      },
      {
        id: 'sp-equity-04',
        code: 'ZX-2026-114',
        name: '转让全资子公司 100% 股权退出审计',
        org: '集团资本运营部',
        leader: '苏明玉',
        period: '2025-05 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 57000,
        rectRate: 100,
        planEnd: '2026-02-28',
        teamSize: 5,
        scope: '低效资产退出，审查评估、进场交易、受让方关联关系与回收资金'
      },
      {
        id: 'sp-equity-05',
        code: 'ZX-2026-115',
        name: '参股海外矿业公司增资项目审计',
        org: '国际业务部',
        leader: '何志刚',
        period: '2026-12 至 2027-05',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 94000,
        rectRate: 0,
        planEnd: '2027-06-30',
        teamSize: 7,
        scope: '拟增资 9.4 亿元参股境外矿业，重点审查尽调、估值与境外监管合规'
      }
    ],
    findings: [
      {
        id: 'sf-equity-01',
        code: 'WT-2026-111',
        projectId: 'sp-equity-01',
        projectName: '收购中科精密装备 60% 股权并购审计',
        title: '尽调报告未披露标的 2.3 亿元对外担保及 8600 万元未决诉讼，交割后风险暴露',
        basis: '《中央企业违规经营投资责任追究实施办法（试行）》（37号令）投资并购责任情形；尽职调查执业规范',
        amountWan: 23000,
        severity: 'HIGH',
        owner: '装备制造板块投资部（罗斌）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-equity-02',
        code: 'WT-2026-112',
        projectId: 'sp-equity-02',
        projectName: '合资设立新能源材料公司股权审计',
        title: '合资项目以实物出资评估增值率 218%，未按规定办理评估备案，出资资产权属存在瑕疵',
        basis: '《企业国有资产交易监督管理办法》（32号令）；国有资产评估管理相关规定',
        amountWan: 76000,
        severity: 'HIGH',
        owner: '新材料产业公司财务部（唐颖）',
        dueDate: '2026-10-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-equity-03',
        code: 'WT-2026-113',
        projectId: 'sp-equity-03',
        projectName: '并购华东连锁商超股权后评价',
        title: '标的连续两年业绩承诺完成率分别为 71%、64%，商誉 12.2 亿元未足额计提减值',
        basis: '《企业会计准则第8号——资产减值》《企业会计准则第20号——企业合并》',
        amountWan: 122000,
        severity: 'HIGH',
        owner: '商贸流通事业部财务部（邓超）',
        dueDate: '2026-12-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-equity-04',
        code: 'WT-2026-114',
        projectId: 'sp-equity-04',
        projectName: '转让全资子公司 100% 股权退出审计',
        title: '股权转让成交价较评估值低 18%，受让方成立仅 3 个月且与原交易对手存在资金往来',
        basis: '《企业国有资产交易监督管理办法》（32号令）；37 号令产权转让责任情形',
        amountWan: 57000,
        severity: 'MID',
        owner: '集团资本运营部（范冰）',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-equity-05',
        code: 'WT-2026-115',
        projectId: 'sp-equity-01',
        projectName: '收购中科精密装备 60% 股权并购审计',
        title: '业绩对赌补偿义务人仅为标的原股东，未设置股权质押或连带担保，补偿可执行性不足',
        basis: '并购协议、对赌协议及《中华人民共和国民法典》担保相关规定',
        amountWan: 94000,
        severity: 'MID',
        owner: '集团法律合规部（方静）',
        dueDate: '2026-10-20',
        status: 'OPEN'
      },
      {
        id: 'sf-equity-06',
        code: 'WT-2026-116',
        projectId: 'sp-equity-03',
        projectName: '并购华东连锁商超股权后评价',
        title: '交割满一年未完成董事会改组，标的资金未纳入集团集中管理，存在 1.8 亿元资金体外循环',
        basis: '《中央企业投资监督管理办法》（34号令）投后管理条款；企业内部控制应用指引',
        amountWan: 18000,
        severity: 'MID',
        owner: '商贸流通事业部运营部（石磊）',
        dueDate: '2026-11-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-equity-07',
        code: 'WT-2026-117',
        projectId: 'sp-equity-04',
        projectName: '转让全资子公司 100% 股权退出审计',
        title: '股权退出未按规定进场公开交易，采取协议转让方式且未取得国资监管机构批准',
        basis: '《企业国有资产交易监督管理办法》（32号令）企业产权转让相关条款',
        amountWan: 41000,
        severity: 'LOW',
        owner: '集团资本运营部（范冰）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/loss',
    category: 'investment',
    name: '亏损企业治理审计',
    code: 'ZX-INV-03',
    priority: 'COMMON',
    tagline: '亏损源穿透与扭亏治理问责',
    summary:
      '对连续亏损、资不抵债和“僵尸企业”开展亏损源穿透审计，区分经营性亏损、政策性亏损、投资性亏损与违规性亏损。核查扭亏方案、减亏措施、资产减值、资金链与担保风险，评价治理责任落实和出清处置成效，防止国有资产持续失血。',
    objectives: [
      '穿透分析亏损构成与根因，识别主业萎缩、成本失控、投资失误、减值计提和违规经营等亏损源',
      '核查亏损企业治理方案、“一企一策”扭亏措施及减亏目标完成情况',
      '审查资产减值、信用减值、预计负债和潜亏挂账的真实性、充分性',
      '检查资金链、债务担保、诉讼执行、工资总额与人员安置等风险管控',
      '评价合并重组、破产清算、股权退出等出清路径合规性及责任追究落实'
    ],
    scope:
      '集团及二级企业连续两年亏损、当年预计亏损超 5000 万元、资不抵债或被列为“僵尸企业”的子企业、分公司及参股企业；覆盖 2023—2026 年亏损治理台账、扭亏方案、财务报表、重大投资与担保事项，并延伸至相关交易对手和责任人员。',
    basis: [
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '风险管理、投资并购、购销管理、资金管理、转让产权等领域造成资产损失的责任追究情形',
        usage: '对亏损背后的违规经营投资行为进行责任认定与追责建议'
      },
      {
        name: '国资委关于中央企业亏损企业治理和“两金”管控的相关工作要求',
        clause: '亏损企业分类治理、“一企一策”、减亏扭亏、僵尸企业处置与考核挂钩相关要求（按现行有效文件执行）',
        usage: '评价亏损治理方案完整性、减亏目标与出清进度'
      },
      {
        name: '《企业会计准则第8号——资产减值》《企业会计准则第22号——金融工具确认和计量》',
        clause: '长期资产减值、应收款项预期信用损失、商誉减值与预计负债确认相关规定',
        usage: '核查亏损企业减值计提是否充分、是否存在潜亏挂账'
      },
      {
        name: '《中华人民共和国企业破产法》',
        clause: '破产原因、重整、和解、破产清算、出资人权益调整与职工债权清偿相关条款',
        usage: '审查破产重整与清算路径的合规性、资产处置和职工安置'
      },
      {
        name: '《中央企业工资总额管理办法》（国资委令第39号）',
        clause: '工资总额与经济效益联动、亏损企业工资总额管控与薪酬约束相关条款',
        usage: '核查亏损企业薪酬总额、负责人薪酬与减亏挂钩执行'
      },
      {
        name: '《国有企业管理人员处分条例》（2024年施行）',
        clause: '国有企业管理人员在经营管理、国有资产保护、财务与资金管理中的违规处分情形',
        usage: '对造成国有资产损失的管理人员提出处分建议依据'
      }
    ],
    risks: [
      {
        area: '亏损真实性',
        risk: '通过少计成本费用、延迟计提减值、关联交易调节等方式虚增利润、掩盖亏损',
        level: 'HIGH',
        signal: '年末集中冲回减值、费用跨期、关联采购定价异常，审计报告为非标意见',
        programCode: 'P-02',
        alert: true,
        hits: 4,
        amountWan: 38600
      },
      {
        area: '亏损源识别',
        risk: '亏损根因不清，将经营性亏损简单归因于市场，掩盖投资失误、管理失控和违规经营',
        level: 'HIGH',
        signal: '扭亏方案措施笼统、无量化目标，连续两年亏损额扩大且无有效举措',
        programCode: 'P-01',
        alert: true,
        hits: 6,
        amountWan: 152000
      },
      {
        area: '资金链风险',
        risk: '现金流持续为负、短贷长投、债务逾期，靠集团输血和新增借款维持周转',
        level: 'HIGH',
        signal: '货币资金受限比例高、有息负债/EBITDA 超 5 倍、票据与借款逾期、依赖集团资金拆借',
        programCode: 'P-05',
        alert: true,
        hits: 5,
        amountWan: 96000
      },
      {
        area: '担保与诉讼',
        risk: '违规对外担保、连带保证和未决诉讼形成或有负债，资产被查封冻结',
        level: 'MID',
        signal: '对外担保余额超净资产 50%，新增诉讼频发，核心账户或股权被冻结',
        programCode: 'P-06',
        alert: false,
        hits: 7,
        amountWan: 64000
      },
      {
        area: '减值与潜亏',
        risk: '存货、应收款、在建工程和长期股权投资减值计提不足，潜亏挂账',
        level: 'MID',
        signal: '库龄超 2 年存货、长账龄应收和停产项目仍按成本计量，减值计提比例低于同业',
        programCode: 'P-03',
        alert: false,
        hits: 8,
        amountWan: 47500
      },
      {
        area: '薪酬约束',
        risk: '亏损企业工资总额和负责人薪酬未与效益联动，仍发放奖金、福利和职务消费',
        level: 'MID',
        signal: '企业连续亏损但工资总额增长，负责人绩效薪酬未扣减，违规发放津贴补贴',
        programCode: 'P-07',
        alert: false,
        hits: 3,
        amountWan: 2600
      },
      {
        area: '出清处置',
        risk: '“僵尸企业”出清缓慢，破产清算、股权退出和资产处置程序不规范、贱卖资产',
        level: 'MID',
        signal: '已停产企业长期未注销，处置资产未评估进场，职工安置方案未落实',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 28900
      },
      {
        area: '治理责任',
        risk: '董事会、监事会履职失效，重大决策失误无人担责，整改责任悬空',
        level: 'LOW',
        signal: '亏损企业长期未召开规范董事会，整改报告无责任人和时限，追责事项未启动',
        programCode: 'P-09',
        alert: false,
        hits: 5,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '亏损源穿透分析',
        method:
          '按业务板块、产品线、客户和成本要素拆解利润表，结合量价利、产能利用率与期间费用定位亏损源，区分经营、投资、政策与违规因素',
        dataSource: '财务系统、管理报表、生产经营系统、预算与考核台账',
        sample: '全部亏损企业近三年月度数据',
        risk: '根因不清、治理措施错位'
      },
      {
        code: 'P-02',
        name: '亏损真实性与利润调节核查',
        method: '执行截止性测试、往来函证、存货监盘和关联交易核查，检查减值、费用、收入确认是否存在跨期或调节',
        dataSource: '财务系统、审计报告、合同与出入库记录、银行流水',
        sample: '亏损额前 10 户全查，其余抽 40%',
        risk: '虚增利润、掩盖亏损'
      },
      {
        code: 'P-03',
        name: '资产减值与潜亏挂账审查',
        method: '复核存货、应收、固定资产、在建工程、长投和商誉减值测试，关注停产闲置资产和长账龄款项',
        dataSource: '财务系统、资产台账、评估报告、账龄分析表',
        sample: '全部减值事项及余额前 20 项',
        risk: '减值不足、潜亏挂账'
      },
      {
        code: 'P-04',
        name: '扭亏方案与减亏目标评价',
        method: '审查“一企一策”方案的措施、量化目标、节点和资源保障，按月跟踪减亏进度并评价方案可行性',
        dataSource: '亏损治理台账、扭亏方案、经营分析会纪要',
        sample: '纳入治理名单企业全量',
        risk: '方案空转、减亏不及预期'
      },
      {
        code: 'P-05',
        name: '资金链与债务风险排查',
        method: '编制现金流量预测和债务到期表，核查银行借款、债券、租赁、票据、民间借贷及集团资金拆借',
        dataSource: '资金系统、征信报告、借款合同、银行流水',
        sample: '全部亏损企业债务与资金账户',
        risk: '债务违约、流动性危机'
      },
      {
        code: 'P-06',
        name: '对外担保与未决诉讼核查',
        method: '核对担保台账、征信、法院公告和律师函证，评估或有负债和资产查封冻结影响',
        dataSource: '担保台账、征信系统、裁判文书网、律师询证函',
        sample: '全部对外担保和重大诉讼',
        risk: '或有负债、资产被执行'
      },
      {
        code: 'P-07',
        name: '工资总额与负责人薪酬核查',
        method: '对照工资总额预算、效益联动公式和负责人薪酬办法，检查奖金、津贴、福利和职务消费',
        dataSource: '人力资源系统、薪酬台账、工资总额清算表',
        sample: '亏损企业全量',
        risk: '亏损仍涨薪、薪酬约束失效'
      },
      {
        code: 'P-08',
        name: '僵尸企业出清与处置合规检查',
        method: '检查合并重组、股权转让、破产重整/清算、注销出清的决策、评估、进场、职工安置和债务清偿',
        dataSource: '产权登记系统、破产文书、交易平台、职工安置台账',
        sample: '已启动出清程序企业全查',
        risk: '处置不规范、资产流失、稳定风险'
      },
      {
        code: 'P-09',
        name: '治理责任与整改问责跟踪',
        method: '检查“三会一层”履职、重大决策追溯、整改销号和责任追究处理结果',
        dataSource: '公司治理档案、整改台账、纪检追责台账',
        sample: '全部亏损治理企业',
        risk: '责任悬空、屡查屡犯'
      },
      {
        code: 'P-10',
        name: '集团帮扶与关联交易审计',
        method: '核查集团资金拆借、担保、采购销售、资产租赁和服务收费是否公允，是否存在向亏损企业输送利益',
        dataSource: '关联交易台账、资金系统、合同系统、定价资料',
        sample: '亏损企业与集团及关联方交易',
        risk: '利益输送、亏损转嫁'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '亏损企业治理覆盖率',
        formula: '纳入治理名单并制定方案企业数 ÷ 应治理亏损企业数 × 100%',
        target: '100%',
        actual: '96.0%',
        unit: '%',
        weight: 14,
        score: 93.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '年度减亏目标完成率',
        formula: '实际减亏额 ÷ 年度减亏目标额 × 100%',
        target: '≥100%',
        actual: '78.0%',
        unit: '%',
        weight: 14,
        score: 77.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '亏损企业扭亏率',
        formula: '当年实现扭亏企业数 ÷ 年初亏损企业数 × 100%',
        target: '≥40%',
        actual: '28.0%',
        unit: '%',
        weight: 13,
        score: 70.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '减值计提充分率',
        formula: '审计调整后充分计提项目数 ÷ 应计提项目数 × 100%',
        target: '100%',
        actual: '74.0%',
        unit: '%',
        weight: 13,
        score: 73.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '经营性现金流改善率',
        formula: '当年经营活动现金流净额改善额 ÷ 上年亏损额 × 100%',
        target: '≥30%',
        actual: '18.5%',
        unit: '%',
        weight: 12,
        score: 68.5,
        level: 'D',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '僵尸企业出清完成率',
        formula: '已完成出清企业数 ÷ 计划出清企业数 × 100%',
        target: '≥90%',
        actual: '65.0%',
        unit: '%',
        weight: 12,
        score: 66.0,
        level: 'D',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '亏损企业薪酬联动执行率',
        formula: '薪酬与效益联动到位企业数 ÷ 亏损企业数 × 100%',
        target: '100%',
        actual: '89.0%',
        unit: '%',
        weight: 11,
        score: 87.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '亏损问题整改闭环率',
        formula: '已闭环问题数 ÷ 亏损治理发现问题总数 × 100%',
        target: '≥95%',
        actual: '82.0%',
        unit: '%',
        weight: 11,
        score: 81.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '利润调节类',
        symptom: '年末集中转回减值、费用跨期入账、收入提前确认，以关联交易粉饰报表掩盖亏损',
        basis: '《企业会计准则》关于收入、资产减值和会计估计变更的规定；37 号令相关责任情形',
        handling: '审计调整并追溯重述，追究财务负责人和企业负责人责任，纳入业绩考核扣分',
        severity: 'HIGH'
      },
      {
        type: '决策失误类',
        symptom: '盲目扩张、跨界投资和高杠杆并购形成项目亏损，投资决策程序缺失或可行性研究严重失实',
        basis: '《中央企业投资监督管理办法》（34号令）；37 号令投资并购责任情形',
        handling: '启动投资后评价和责任追究，冻结新增投资，完善投资负面清单',
        severity: 'HIGH'
      },
      {
        type: '资金风险类',
        symptom: '债务逾期、票据违约、账户冻结，依赖集团拆借和借新还旧维持周转',
        basis: '企业资金管理、债务风险管控和担保管理相关制度；《中华人民共和国企业破产法》',
        handling: '制定债务重组和流动性救助方案，压缩担保与拆借，必要时启动破产程序',
        severity: 'HIGH'
      },
      {
        type: '减值不足类',
        symptom: '停产资产、长账龄应收和滞销存货未足额计提减值，长期股权投资按成本法虚增价值',
        basis: '《企业会计准则第8号——资产减值》《企业会计准则第22号——金融工具确认和计量》',
        handling: '补提减值并调整报表，建立减值测试季度复核机制',
        severity: 'MID'
      },
      {
        type: '违规担保类',
        symptom: '未经审批对外担保、为关联方融资提供保证，担保余额超净资产管控比例',
        basis: '《中华人民共和国民法典》担保制度；中央企业担保管理相关规定；37 号令资金管理责任情形',
        handling: '解除或置换担保、追偿损失，追究违规审批和经办人员责任',
        severity: 'MID'
      },
      {
        type: '薪酬失控类',
        symptom: '连续亏损仍发放绩效奖金、超标准福利和职务消费，负责人薪酬未按规定扣减',
        basis: '《中央企业工资总额管理办法》（39号令）；中央企业负责人薪酬制度改革相关规定',
        handling: '清退违规发放薪酬，核减工资总额和负责人绩效年薪，通报批评',
        severity: 'MID'
      },
      {
        type: '出清违规类',
        symptom: '僵尸企业长期“挂而不退”，资产处置未评估进场，职工安置和债务清偿方案不合规',
        basis: '《中华人民共和国企业破产法》；《企业国有资产交易监督管理办法》（32号令）；国企改革三年行动相关要求',
        handling: '规范破产清算或产权转让程序，落实职工安置，防止国有资产流失和稳定风险',
        severity: 'MID'
      },
      {
        type: '治理失效类',
        symptom: '“三会一层”长期不规范运作，亏损治理无专人负责，整改报告无时限和责任人',
        basis: '《中华人民共和国公司法》；中央企业公司治理和内部控制相关要求',
        handling: '改组董事会、派驻董事和财务负责人，建立亏损治理月度调度和销号机制',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '亏损源穿透归因模型',
        logic:
          '按产品、客户、费用、减值、投资收益五维拆解利润缺口，自动计算量差、价差、成本差和减值贡献，输出亏损源排序',
        source: '财务系统、管理报表、生产销售系统、预算系统',
        hits: 6,
        amountWan: 152000
      },
      {
        name: '连续亏损与资不抵债预警模型',
        logic: '连续两年净利润为负、资产负债率 > 100%、经营现金流连续为负或货币资金/短期债务 < 0.3 时分级预警',
        source: '财务系统、资金系统、征信报告、审计报告',
        hits: 9,
        amountWan: 248000
      },
      {
        name: '亏损企业利润调节识别模型',
        logic: '识别第四季度利润占比异常、减值集中转回、费用跨期、关联交易毛利率偏离同业等信号并评分',
        source: '财务系统、关联交易台账、审计调整分录、同业数据',
        hits: 4,
        amountWan: 38600
      },
      {
        name: '僵尸企业出清进度跟踪模型',
        logic: '对停产超过 12 个月、无在岗职工、无经营收入的企业自动标记，跟踪注销、破产、转让各节点超期情况',
        source: '工商登记、人力资源系统、产权登记系统、破产案件信息',
        hits: 4,
        amountWan: 28900
      }
    ],
    templates: [
      { name: '亏损企业治理专项审计方案', phase: '计划', required: true },
      { name: '亏损源穿透分析底稿（量价利拆解）', phase: '现场', required: true },
      { name: '减值与潜亏挂账复核表', phase: '现场', required: true },
      { name: '债务担保与资金链风险核查表', phase: '现场', required: true },
      { name: '亏损治理审计报告与问责建议', phase: '报告', required: true },
      { name: '扭亏减亏与出清整改跟踪台账', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 8, findings: 34, amountWan: 126000 },
      { year: '2023', projects: 10, findings: 42, amountWan: 158000 },
      { year: '2024', projects: 12, findings: 49, amountWan: 196000 },
      { year: '2025', projects: 13, findings: 53, amountWan: 214000 },
      { year: '2026', projects: 11, findings: 44, amountWan: 173000 }
    ],
    projects: [
      {
        id: 'sp-loss-01',
        code: 'ZX-2026-121',
        name: '华远钢铁连续亏损企业治理审计',
        org: '钢铁制造板块（唐山）',
        leader: '马立国',
        period: '2026-02 至 2026-07',
        status: 'ONGOING',
        progress: 60,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 152000,
        rectRate: 0,
        planEnd: '2026-10-31',
        teamSize: 8,
        scope: '连续三年亏损、资产负债率 96% 的钢铁子企业，穿透亏损源与资金链'
      },
      {
        id: 'sp-loss-02',
        code: 'ZX-2026-122',
        name: '江南化工资不抵债企业专项审计',
        org: '化工事业部',
        leader: '宋佳怡',
        period: '2026-01 至 2026-05',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 96000,
        rectRate: 20,
        planEnd: '2026-09-15',
        teamSize: 6,
        scope: '资不抵债且债务逾期企业，审查担保诉讼、减值与破产重整可行性'
      },
      {
        id: 'sp-loss-03',
        code: 'ZX-2026-123',
        name: '恒通贸易僵尸企业出清审计',
        org: '商贸流通事业部',
        leader: '罗建邦',
        period: '2025-10 至 2026-03',
        status: 'RECTIFYING',
        progress: 76,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 28900,
        rectRate: 58,
        planEnd: '2026-12-31',
        teamSize: 5,
        scope: '停业 4 年的贸易公司，审查清算注销、资产处置与职工安置'
      },
      {
        id: 'sp-loss-04',
        code: 'ZX-2026-124',
        name: '西部建材亏损治理回头看',
        org: '建材产业公司',
        leader: '唐晓峰',
        period: '2025-06 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 47500,
        rectRate: 100,
        planEnd: '2026-03-20',
        teamSize: 4,
        scope: '上一轮亏损治理整改验收，复核减亏措施与减值计提'
      },
      {
        id: 'sp-loss-05',
        code: 'ZX-2026-125',
        name: '北方煤机制造扭亏方案审计',
        org: '装备制造板块',
        leader: '董文斌',
        period: '2026-11 至 2027-04',
        status: 'PLANNED',
        progress: 6,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 36000,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 6,
        scope: '当年预计亏损超 5000 万元企业，审计“一企一策”扭亏方案可行性'
      }
    ],
    findings: [
      {
        id: 'sf-loss-01',
        code: 'WT-2026-121',
        projectId: 'sp-loss-01',
        projectName: '华远钢铁连续亏损企业治理审计',
        title: '连续三年亏损累计 15.2 亿元，其中 6.8 亿元为盲目扩产形成的资产减值与财务费用，亏损源未纳入考核',
        basis: '《中央企业违规经营投资责任追究实施办法（试行）》（37号令）；《中央企业投资监督管理办法》（34号令）',
        amountWan: 68000,
        severity: 'HIGH',
        owner: '钢铁制造板块经营管理部（马立国）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-loss-02',
        code: 'WT-2026-122',
        projectId: 'sp-loss-02',
        projectName: '江南化工资不抵债企业专项审计',
        title: '12 亿元银行借款逾期，违规为关联方提供 3.2 亿元担保，核心土地与账户被查封',
        basis: '《中华人民共和国民法典》担保制度；中央企业担保与债务风险管控规定；37 号令资金管理责任情形',
        amountWan: 32000,
        severity: 'HIGH',
        owner: '化工事业部财务部（宋佳怡）',
        dueDate: '2026-10-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-loss-03',
        code: 'WT-2026-123',
        projectId: 'sp-loss-03',
        projectName: '恒通贸易僵尸企业出清审计',
        title: '停业 4 年未注销，2.9 亿元应收款项长期挂账未清收，资产处置未评估进场',
        basis: '《企业国有资产交易监督管理办法》（32号令）；《中华人民共和国企业破产法》；国有资产处置管理规定',
        amountWan: 28900,
        severity: 'MID',
        owner: '商贸流通事业部资产部（罗建邦）',
        dueDate: '2026-12-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-loss-04',
        code: 'WT-2026-124',
        projectId: 'sp-loss-04',
        projectName: '西部建材亏损治理回头看',
        title: '存货跌价准备计提比例低于同业 12 个百分点，少计减值 4750 万元，审计调整后才补提',
        basis: '《企业会计准则第1号——存货》《企业会计准则第8号——资产减值》',
        amountWan: 4750,
        severity: 'MID',
        owner: '建材产业公司财务部（唐晓峰）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-loss-05',
        code: 'WT-2026-125',
        projectId: 'sp-loss-01',
        projectName: '华远钢铁连续亏损企业治理审计',
        title: '企业连续亏损但工资总额同比增长 6%，负责人绩效年薪未按亏损考核办法扣减',
        basis: '《中央企业工资总额管理办法》（国资委令第39号）；负责人经营业绩考核相关规定',
        amountWan: 2600,
        severity: 'MID',
        owner: '钢铁制造板块人力资源部（高媛）',
        dueDate: '2026-10-31',
        status: 'OPEN'
      },
      {
        id: 'sf-loss-06',
        code: 'WT-2026-126',
        projectId: 'sp-loss-02',
        projectName: '江南化工资不抵债企业专项审计',
        title: '年末通过关联采购定价和费用跨期调节利润 3860 万元，审计报告为保留意见',
        basis: '《企业会计准则》收入与关联方披露相关规定；37 号令财务造假责任情形',
        amountWan: 3860,
        severity: 'HIGH',
        owner: '江南化工财务部（白凯）',
        dueDate: '2026-09-30',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-loss-07',
        code: 'WT-2026-127',
        projectId: 'sp-loss-03',
        projectName: '恒通贸易僵尸企业出清审计',
        title: '职工安置方案未经职代会审议，拖欠职工工资及社保 1860 万元，存在稳定风险',
        basis: '《中华人民共和国企业破产法》职工债权清偿规定；国有企业职工安置相关政策',
        amountWan: 1860,
        severity: 'LOW',
        owner: '商贸流通事业部人力资源部（孟瑶）',
        dueDate: '2026-11-30',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'strategy/investment',
    category: 'investment',
    name: '投资审计',
    code: 'ZX-INV-04',
    priority: 'COMMON',
    tagline: '投资计划预算与全过程监督',
    summary:
      '立足集团投资战略与年度投资计划，对投资方向、结构、预算执行、投前评审和建设过程开展全过程审计。重点检查投资负面清单执行、主业聚焦、计划外投资、预算偏差和投资完成质量，推动投资资源向主业和战略性新兴产业集中。',
    objectives: [
      '审计年度投资计划编制、审批、执行与调整的合规性，核查计划外和超计划投资',
      '评价投资结构与主业聚焦度，检查非主业投资、负面清单和高风险投资管控',
      '审查投资预算编制、资金安排、招投标、合同与工程进度款支付的过程控制',
      '检查投资项目投前评审、可研论证、决策授权和资本金来源合规性',
      '跟踪投资完成率、预算偏差与在建工程状态，衔接投资后评价和责任追究'
    ],
    scope:
      '集团及二级企业 2025—2026 年度固定资产投资、股权投资、技改与数字化投资项目，覆盖年度投资计划台账、预算执行数据和投资额 3000 万元以上项目；重点抽查计划外投资、超预算项目、非主业项目和进度滞后项目。',
    basis: [
      {
        name: '《中央企业投资监督管理办法》（国资委令第34号）',
        clause: '年度投资计划、投资负面清单、投资事前事中事后管理、投资风险管控相关条款',
        usage: '核查投资计划与负面清单执行、投资监管系统数据质量'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '投资并购、固定资产投资、资金管理等违规情形与责任认定',
        usage: '对计划外投资、违规决策和超概失控问题定性'
      },
      {
        name: '《企业投资项目核准和备案管理条例》（国务院令第673号）',
        clause: '项目核准、备案、开工建设和在线监管相关条款',
        usage: '核查投资项目立项手续和监管平台报送'
      },
      {
        name: '《中央企业发展战略和规划管理办法》（国资委令第10号）',
        clause: '发展战略规划与投资计划衔接、规划执行评估相关条款',
        usage: '评价投资方向与战略规划、主业目录的一致性'
      },
      {
        name: '企业全面预算管理与投资管理制度',
        clause: '投资预算编制、调整、执行分析和考核相关章节（以集团现行制度为准）',
        usage: '核查投资预算约束和偏差分析整改'
      },
      {
        name: '《建设工程价款结算暂行办法》（财建〔2004〕369号）',
        clause: '工程价款结算、进度款支付、竣工结算与质量保证金相关规定',
        usage: '核查工程进度款支付和结算合规性'
      }
    ],
    risks: [
      {
        area: '计划管理',
        risk: '年度投资计划编制不科学，计划外投资和先干后批项目较多，计划约束力弱',
        level: 'HIGH',
        signal: '计划外项目投资额占比超 10%，部分项目开工后才补列计划',
        programCode: 'P-01',
        alert: true,
        hits: 5,
        amountWan: 68000
      },
      {
        area: '投资结构',
        risk: '非主业投资、高风险金融类投资和同质化重复建设偏离战略，负面清单执行不严',
        level: 'HIGH',
        signal: '非主业投资占比超管控目标，投向房地产、金融衍生品或产能过剩行业',
        programCode: 'P-02',
        alert: true,
        hits: 3,
        amountWan: 124000
      },
      {
        area: '预算执行',
        risk: '投资预算与实际偏差大，超预算未调整、预算执行进度前松后紧',
        level: 'MID',
        signal: '单项预算偏差超 15%，四季度集中支付占全年 40% 以上',
        programCode: 'P-03',
        alert: false,
        hits: 8,
        amountWan: 52000
      },
      {
        area: '投前评审',
        risk: '可研评审和风险评估流于形式，评审意见未落实即决策，资本金来源不合规',
        level: 'HIGH',
        signal: '评审专家意见雷同、否决建议未被采纳，资本金由债务性资金充当',
        programCode: 'P-04',
        alert: false,
        hits: 4,
        amountWan: 88000
      },
      {
        area: '建设过程',
        risk: '招投标、合同变更、现场签证和进度款支付控制失效，造成投资超概',
        level: 'MID',
        signal: '变更签证金额超合同 10%，进度款支付超形象进度',
        programCode: 'P-05',
        alert: true,
        hits: 7,
        amountWan: 39000
      },
      {
        area: '投资完成',
        risk: '投资完成率虚高，以预付款、设备采购款替代工程进度，统计数据失真',
        level: 'MID',
        signal: '投资完成额与工程形象进度、发票和付款不匹配',
        programCode: 'P-06',
        alert: false,
        hits: 6,
        amountWan: 21000
      },
      {
        area: '数字化投资',
        risk: '信息化与数字化项目重复建设、需求论证不足，外包开发和验收管理薄弱',
        level: 'MID',
        signal: '同类系统重复立项，验收文档缺失，付款与里程碑不挂钩',
        programCode: 'P-07',
        alert: false,
        hits: 5,
        amountWan: 18600
      },
      {
        area: '闭环管理',
        risk: '投资审计发现问题与后评价、考核问责脱节，屡审屡犯',
        level: 'LOW',
        signal: '同类问题连续三年出现，整改无问责记录',
        programCode: 'P-08',
        alert: false,
        hits: 9,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '投资计划编制与执行审计',
        method: '核对年度投资计划、调整批复、投资监管平台数据与实际项目台账，统计计划外和超计划投资',
        dataSource: '投资管理系统、国资委监管平台、OA 决策台账、计划文件',
        sample: '全部年度计划项目，计划外项目全查',
        risk: '计划约束弱化、未批先投'
      },
      {
        code: 'P-02',
        name: '投资方向与主业聚焦审计',
        method: '将项目投向对照战略规划、主业目录和投资负面清单，分析非主业、高风险和重复建设投资',
        dataSource: '战略规划、主业目录、负面清单、投资台账、行业数据',
        sample: '全部股权投资和 3000 万元以上固定资产项目',
        risk: '偏离战略、盲目多元化'
      },
      {
        code: 'P-03',
        name: '投资预算执行与偏差分析',
        method: '对比投资预算、合同、付款和决算，分析量价偏差、进度偏差和预算调整合规性',
        dataSource: '全面预算系统、财务系统、合同系统、项目台账',
        sample: '预算金额前 30 个项目及偏差超 15% 项目',
        risk: '预算软约束、超概'
      },
      {
        code: 'P-04',
        name: '投前评审与决策程序检查',
        method: '检查可研报告、专家评审、风险评估、法律意见、决策会议和资本金来源证明',
        dataSource: '投资管理系统、OA 决策台账、评审档案、银行流水',
        sample: '3000 万元以上项目全查',
        risk: '评审形式化、资本金不实'
      },
      {
        code: 'P-05',
        name: '招投标合同与工程支付审计',
        method: '抽查招标方式、评标、合同条款、变更签证、监理报告和进度款支付，核对工程量与付款',
        dataSource: '采购招标系统、合同系统、工程台账、资金系统',
        sample: '施工合同按金额抽 40%，变更签证全查',
        risk: '围串标、虚假签证、超付'
      },
      {
        code: 'P-06',
        name: '投资完成额真实性核查',
        method: '将投资完成额与形象进度、监理确认、发票、付款和入库单交叉核对，识别以款代投',
        dataSource: '统计报表、工程系统、财务系统、监理资料',
        sample: '季度投资完成额波动大的项目',
        risk: '统计造假、投资完成率虚高'
      },
      {
        code: 'P-07',
        name: '数字化与研发类投资审计',
        method: '审查信息化项目需求、立项、选型、外包合同、里程碑验收、知识产权和运维成本',
        dataSource: 'IT 项目管理系统、采购合同、验收报告、资产系统',
        sample: '500 万元以上数字化项目',
        risk: '重复建设、外包失控'
      },
      {
        code: 'P-08',
        name: '投资审计整改与后评价衔接',
        method: '建立审计问题、后评价发现和整改问责台账，检查结果在投资考核和计划安排中的运用',
        dataSource: '审计整改系统、后评价报告、考核系统',
        sample: '近三年投资审计项目',
        risk: '屡审屡犯、闭环不足'
      },
      {
        code: 'P-09',
        name: '投资统计与监管报送质量检查',
        method: '核对国资委投资监管平台、统计快报与财务账面数据，检查报送及时性、完整性和一致性',
        dataSource: '国资委监管平台、财务系统、统计台账',
        sample: '全部二级企业报送数据',
        risk: '漏报错报、数据失真'
      },
      {
        code: 'P-10',
        name: '在建工程与停缓建项目清理',
        method: '盘点在建工程状态，核查长期停缓建、超期未完工和已完工未转固项目，评估减值',
        dataSource: '工程系统、财务系统、固定资产系统、现场踏勘记录',
        sample: '工期超计划 12 个月项目全查',
        risk: '损失沉淀、资产闲置'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '年度投资计划完成率',
        formula: '实际完成投资 ÷ 年度计划投资 × 100%',
        target: '95%—105%',
        actual: '92.0%',
        unit: '%',
        weight: 14,
        score: 86.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-02',
        name: '计划外投资占比',
        formula: '计划外投资额 ÷ 年度投资总额 × 100%（逆向指标）',
        target: '≤5%',
        actual: '9.5%',
        unit: '%',
        weight: 14,
        score: 72.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '非主业投资占比',
        formula: '非主业投资额 ÷ 年度投资总额 × 100%（逆向指标）',
        target: '≤8%',
        actual: '12.0%',
        unit: '%',
        weight: 13,
        score: 68.5,
        level: 'D',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '投资预算偏差率',
        formula: '|实际投资－预算投资| ÷ 预算投资 × 100%（逆向指标）',
        target: '≤10%',
        actual: '16.8%',
        unit: '%',
        weight: 13,
        score: 70.5,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '投前评审覆盖率',
        formula: '完成评审项目数 ÷ 应评审项目数 × 100%',
        target: '100%',
        actual: '97.0%',
        unit: '%',
        weight: 12,
        score: 94.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '工程进度款支付合规率',
        formula: '合规支付笔数 ÷ 抽查支付笔数 × 100%',
        target: '≥98%',
        actual: '89.0%',
        unit: '%',
        weight: 12,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '投资审计问题整改率',
        formula: '已闭环问题数 ÷ 审计发现问题数 × 100%',
        target: '≥95%',
        actual: '83.5%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '在建工程转固及时率',
        formula: '按期转固项目数 ÷ 已完工应转固项目数 × 100%',
        target: '≥95%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '计划执行类',
        symptom: '无计划或超计划投资、先开工后补计划，投资计划调整频繁且无审批',
        basis: '《中央企业投资监督管理办法》（34号令）年度投资计划管理条款；集团投资管理制度',
        handling: '冻结计划外项目付款，补办计划调整，考核扣减并通报',
        severity: 'HIGH'
      },
      {
        type: '投向偏离类',
        symptom: '投资偏离主业和战略规划，违规投向负面清单行业、高风险金融产品或产能过剩领域',
        basis: '《中央企业投资监督管理办法》（34号令）投资负面清单与风险管控条款；37 号令责任情形',
        handling: '叫停或退出违规投资，追究决策责任，完善负面清单执行系统硬控制',
        severity: 'HIGH'
      },
      {
        type: '预算控制类',
        symptom: '投资预算编制粗、执行偏差大，超预算未履行调整程序，年末突击花钱',
        basis: '企业全面预算管理办法；投资预算管理相关制度',
        handling: '强化预算刚性约束，偏差超阈值预警，纳入企业负责人经营考核',
        severity: 'MID'
      },
      {
        type: '决策评审类',
        symptom: '可研论证不充分、专家评审走过场，资本金由债务性资金或股东借款充当',
        basis: '《中央企业投资监督管理办法》（34号令）；项目资本金制度相关规定',
        handling: '重新论证或暂停项目，核实资本金来源，追究评审与决策责任',
        severity: 'HIGH'
      },
      {
        type: '工程支付类',
        symptom: '虚假变更签证、超进度付款、质保金未扣留，合同与招投标结果不一致',
        basis: '《中华人民共和国招标投标法》；《建设工程价款结算暂行办法》（财建〔2004〕369号）',
        handling: '追回超付款项，核减不实签证，移送招标采购违规线索',
        severity: 'MID'
      },
      {
        type: '统计数据类',
        symptom: '以预付款和设备款虚增投资完成额，监管平台报送数据与财务账面不一致',
        basis: '固定资产投资统计制度；国资委投资监管平台报送要求',
        handling: '更正统计数据并通报，追究统计责任，建立业财数据校验',
        severity: 'MID'
      },
      {
        type: '数字化投资类',
        symptom: '信息化项目重复建设、需求蔓延，外包合同无里程碑验收和知识产权约定',
        basis: '企业信息化项目管理、采购与合同管理制度',
        handling: '统筹立项与架构评审，完善验收付款条件，开展系统资产盘点',
        severity: 'MID'
      },
      {
        type: '闭环问责类',
        symptom: '审计问题整改只停留在书面，同类问题反复发生，未与考核问责挂钩',
        basis: '审计整改和责任追究相关制度；37 号令',
        handling: '建立整改销号和回头看机制，对屡审屡犯单位约谈问责',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '计划外与超计划投资识别模型',
        logic: '项目开工时间早于计划批复、投资额超出年度计划 10% 且无调整文件时命中，按金额和时点评分',
        source: '投资管理系统、OA 决策台账、合同与付款系统',
        hits: 5,
        amountWan: 68000
      },
      {
        name: '投资负面清单命中模型',
        logic: '将项目行业代码、投资标的和交易结构与负面清单、主业目录、战略规划自动匹配，命中即预警',
        source: '投资台账、工商行业数据、负面清单库、战略规划库',
        hits: 3,
        amountWan: 124000
      },
      {
        name: '工程进度款超付模型',
        logic: '累计付款比例 > 监理确认形象进度 10 个百分点，或变更签证累计超合同价 10% 时预警',
        source: '工程系统、合同系统、资金系统、监理报告',
        hits: 7,
        amountWan: 39000
      },
      {
        name: '投资完成额真实性校验模型',
        logic: '投资完成额与发票、付款、入库、监理进度的匹配度低于阈值，或四季度占比异常时标记',
        source: '财务系统、统计报表、采购与工程系统',
        hits: 6,
        amountWan: 21000
      }
    ],
    templates: [
      { name: '年度投资审计工作方案', phase: '计划', required: true },
      { name: '投资计划与负面清单执行核查表', phase: '现场', required: true },
      { name: '投资预算偏差与支付复核底稿', phase: '现场', required: true },
      { name: '投前评审与决策程序核查表', phase: '现场', required: true },
      { name: '投资审计报告（含问题与建议）', phase: '报告', required: true },
      { name: '投资审计整改跟踪台账', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 14, findings: 41, amountWan: 235000 },
      { year: '2023', projects: 16, findings: 47, amountWan: 268000 },
      { year: '2024', projects: 18, findings: 55, amountWan: 312000 },
      { year: '2025', projects: 17, findings: 50, amountWan: 296000 },
      { year: '2026', projects: 15, findings: 43, amountWan: 248000 }
    ],
    projects: [
      {
        id: 'sp-stinv-01',
        code: 'ZX-2026-131',
        name: '集团 2026 年度固定资产投资计划执行审计',
        org: '集团投资管理部及 6 家二级企业',
        leader: '周慕白',
        period: '2026-04 至 2026-09',
        status: 'ONGOING',
        progress: 55,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 68000,
        rectRate: 0,
        planEnd: '2026-12-15',
        teamSize: 8,
        scope: '年度计划内 186 个项目及计划外项目，覆盖投资计划、预算与建设过程'
      },
      {
        id: 'sp-stinv-02',
        code: 'ZX-2026-132',
        name: '非主业投资与负面清单专项审计',
        org: '集团战略投资部',
        leader: '吴芷晴',
        period: '2026-02 至 2026-06',
        status: 'REPORTING',
        progress: 89,
        riskLevel: 'HIGH',
        findings: 5,
        amountWan: 124000,
        rectRate: 35,
        planEnd: '2026-09-30',
        teamSize: 6,
        scope: '近三年非主业股权投资、金融类投资和房地产相关投资'
      },
      {
        id: 'sp-stinv-03',
        code: 'ZX-2026-133',
        name: '华东区域技改项目预算执行审计',
        org: '华东制造基地',
        leader: '郑海峰',
        period: '2025-11 至 2026-04',
        status: 'RECTIFYING',
        progress: 80,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 52000,
        rectRate: 64,
        planEnd: '2026-11-30',
        teamSize: 5,
        scope: '12 个技改项目预算偏差、变更签证与进度款支付'
      },
      {
        id: 'sp-stinv-04',
        code: 'ZX-2026-134',
        name: '数字化投资项目全过程审计',
        org: '集团数字化中心',
        leader: '冯子轩',
        period: '2025-07 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 18600,
        rectRate: 100,
        planEnd: '2026-03-15',
        teamSize: 4,
        scope: '8 个 500 万元以上信息化项目立项、外包与验收'
      },
      {
        id: 'sp-stinv-05',
        code: 'ZX-2026-135',
        name: '华南新建产线投前评审专项检查',
        org: '华南制造板块',
        leader: '许文强',
        period: '2026-12 至 2027-03',
        status: 'PLANNED',
        progress: 4,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 88000,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 6,
        scope: '拟投资 8.8 亿元产线项目可研评审、资本金与决策程序'
      }
    ],
    findings: [
      {
        id: 'sf-stinv-01',
        code: 'WT-2026-131',
        projectId: 'sp-stinv-01',
        projectName: '集团 2026 年度固定资产投资计划执行审计',
        title: '抽查发现 11 个项目未列入年度投资计划先行开工，涉及投资 6.8 亿元，其中 3 个项目已支付进度款',
        basis: '《中央企业投资监督管理办法》（34号令）年度投资计划管理条款；集团投资管理制度',
        amountWan: 68000,
        severity: 'HIGH',
        owner: '集团投资管理部计划处（周慕白）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-stinv-02',
        code: 'WT-2026-132',
        projectId: 'sp-stinv-02',
        projectName: '非主业投资与负面清单专项审计',
        title: '某二级企业违规投资商业地产项目 4.2 亿元，未纳入负面清单管控且未履行报批程序',
        basis: '《中央企业投资监督管理办法》（34号令）投资负面清单与报批条款；37 号令责任情形',
        amountWan: 42000,
        severity: 'HIGH',
        owner: '某二级企业投资部（钱进）',
        dueDate: '2026-10-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-stinv-03',
        code: 'WT-2026-133',
        projectId: 'sp-stinv-03',
        projectName: '华东区域技改项目预算执行审计',
        title: '3 个技改项目预算超支 16.8% 未办理调整，变更签证累计 5200 万元缺乏监理确认',
        basis: '企业全面预算管理办法；《建设工程价款结算暂行办法》（财建〔2004〕369号）',
        amountWan: 5200,
        severity: 'MID',
        owner: '华东制造基地工程部（郑海峰）',
        dueDate: '2026-11-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-stinv-04',
        code: 'WT-2026-134',
        projectId: 'sp-stinv-04',
        projectName: '数字化投资项目全过程审计',
        title: '两个同类数据平台重复立项建设，外包合同未约定知识产权归属，验收缺少性能测试报告',
        basis: '企业信息化项目管理与采购合同管理制度',
        amountWan: 18600,
        severity: 'MID',
        owner: '集团数字化中心项目管理处（冯子轩）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-stinv-05',
        code: 'WT-2026-135',
        projectId: 'sp-stinv-01',
        projectName: '集团 2026 年度固定资产投资计划执行审计',
        title: '投资统计报表以设备预付款代替工程进度，三季度投资完成率虚高约 2.1 亿元',
        basis: '固定资产投资统计制度；国资委投资监管平台报送要求',
        amountWan: 21000,
        severity: 'MID',
        owner: '集团财务部统计处（蒋琳）',
        dueDate: '2026-10-20',
        status: 'OPEN'
      },
      {
        id: 'sf-stinv-06',
        code: 'WT-2026-136',
        projectId: 'sp-stinv-02',
        projectName: '非主业投资与负面清单专项审计',
        title: '3 只高风险金融产品投资余额 8.2 亿元，风险评估和止损机制缺失，浮亏 6800 万元',
        basis: '《中央企业投资监督管理办法》（34号令）风险管控条款；集团金融投资管理制度',
        amountWan: 82000,
        severity: 'HIGH',
        owner: '集团资本运营部（沈括）',
        dueDate: '2026-12-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-stinv-07',
        code: 'WT-2026-137',
        projectId: 'sp-stinv-03',
        projectName: '华东区域技改项目预算执行审计',
        title: '进度款支付超形象进度 12 个百分点，1800 万元质保金未按合同扣留',
        basis: '《建设工程价款结算暂行办法》（财建〔2004〕369号）；工程合同约定',
        amountWan: 3900,
        severity: 'LOW',
        owner: '华东制造基地财务部（韩雪）',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'strategy/value',
    category: 'investment',
    name: '价值审计',
    code: 'ZX-INV-05',
    priority: 'COMMON',
    tagline: 'EVA 与价值创造贡献认定',
    summary:
      '以经济增加值（EVA）和价值创造能力为核心，审计利润真实性、资本成本、资产周转、降本增效与价值贡献认定。重点核查价值指标口径、调整事项、贡献归属和奖励兑现，防止“账面利润、价值毁损”，引导企业从规模扩张转向质量效益。',
    objectives: [
      '复核 EVA、ROIC、自由现金流等价值指标计算口径、资本成本率与会计调整事项',
      '审计价值创造来源，评价主业盈利、资产周转、资本结构和研发投入产出效率',
      '核查降本增效、管理提升和价值贡献项目的真实性、可验证性与贡献归属',
      '检查价值考核结果与绩效薪酬、评优评先的挂钩兑现情况',
      '揭示减值、低效资产和非经常性损益对价值创造的掩盖，提出价值提升建议'
    ],
    scope:
      '集团及二级企业 2024—2026 年度价值创造指标、EVA 考核台账、降本增效专项和价值贡献奖励项目；覆盖主要利润中心、上市平台和重大投资并购项目，延伸核查财务报表、管理报表、业务台账与奖励发放记录。',
    basis: [
      {
        name: '《关于中央企业加快建设世界一流财务管理体系的指导意见》（国资发评价规〔2022〕23号）',
        clause: '强化价值创造、资本回报、现金流管理、成本管控和财务数字化相关要求',
        usage: '评价价值管理体系、EVA 应用和世界一流财务建设成效'
      },
      {
        name: '《中央企业负责人经营业绩考核办法》（国资委令第40号）',
        clause: '利润总额、净利润、经济增加值、资产负债率等考核指标与计分、薪酬挂钩条款',
        usage: '复核 EVA 考核结果和负责人绩效兑现'
      },
      {
        name: '《中央企业负责人经营业绩考核办法》配套 EVA 考核细则',
        clause: '经济增加值计算、会计调整、资本成本率和行业差异化参数相关规定（按现行版本执行）',
        usage: '核查 EVA 计算口径和调整事项合规性'
      },
      {
        name: '《企业会计准则》及财务报表列报相关规定',
        clause: '收入、资产减值、政府补助、非经常性损益和公允价值计量相关条款',
        usage: '识别利润虚增和价值毁损事项'
      },
      {
        name: '《管理会计基本指引》及应用指引（财政部）',
        clause: '绩效管理、成本管理、投融资管理和价值管理相关工具方法',
        usage: '评价价值管理工具应用和责任中心核算'
      },
      {
        name: '《提高央企控股上市公司质量工作方案》（国资发改革〔2022〕40号）',
        clause: '提升上市公司价值创造能力、回报股东、市值管理和规范运作相关要求',
        usage: '审计上市平台价值创造与投资者回报'
      }
    ],
    risks: [
      {
        area: '指标口径',
        risk: 'EVA 计算随意调整会计项，资本成本率和研发费用调整口径不一致，指标不可比',
        level: 'HIGH',
        signal: '同一集团不同企业调整事项口径差异大，考核期末集中调整研发费用和减值',
        programCode: 'P-01',
        alert: true,
        hits: 4,
        amountWan: 0
      },
      {
        area: '利润质量',
        risk: '依靠政府补助、资产处置、公允价值变动等非经常性损益美化利润，主业价值创造不足',
        level: 'HIGH',
        signal: '扣非净利润持续为负，非经常性损益占利润总额超 30%',
        programCode: 'P-02',
        alert: true,
        hits: 6,
        amountWan: 42000
      },
      {
        area: '资本效率',
        risk: '资产周转缓慢、低效无效资产占用大，ROIC 低于加权资本成本，价值毁损',
        level: 'HIGH',
        signal: 'ROIC 连续两年低于 WACC，应收账款和存货周转天数持续上升',
        programCode: 'P-03',
        alert: true,
        hits: 8,
        amountWan: 186000
      },
      {
        area: '降本增效',
        risk: '降本增效成果虚增，以费用递延、裁员减投和口径调整代替真实成本改善',
        level: 'MID',
        signal: '降本金额与采购降价、费用明细和业务量变化不匹配，奖励先行兑现',
        programCode: 'P-04',
        alert: false,
        hits: 7,
        amountWan: 12800
      },
      {
        area: '贡献认定',
        risk: '价值贡献项目重复申报、归属不清，奖励分配向管理层倾斜',
        level: 'MID',
        signal: '同一降本项目在多个单位重复计奖，奖励名单与实际贡献团队不一致',
        programCode: 'P-05',
        alert: false,
        hits: 5,
        amountWan: 3600
      },
      {
        area: '现金流',
        risk: '利润有现金无，经营现金流与净利润长期背离，应收账款和票据占用增加',
        level: 'MID',
        signal: '净现比连续两年低于 0.7，应收票据及账款增速高于收入增速',
        programCode: 'P-06',
        alert: false,
        hits: 6,
        amountWan: 73000
      },
      {
        area: '研发投入',
        risk: '研发费用资本化比例偏高、研发投入产出不匹配，存在以研发名义套取政策资金',
        level: 'MID',
        signal: '资本化率显著高于同业，研发项目无成果转化和专利产出',
        programCode: 'P-07',
        alert: false,
        hits: 3,
        amountWan: 9800
      },
      {
        area: '薪酬挂钩',
        risk: '价值考核结果未与薪酬硬挂钩，EVA 改善奖励未兑现或超额兑现',
        level: 'LOW',
        signal: '考核为 C/D 级但负责人绩效薪酬未下降，奖励发放无审计认定',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: 'EVA 与价值指标口径复核',
        method: '按考核办法复算 NOPAT、资本占用、资本成本率和会计调整项，比对各企业口径一致性',
        dataSource: '财务报表、考核台账、EVA 计算表、资本成本参数文件',
        sample: '全部二级企业年度 EVA 计算表',
        risk: '口径操纵、指标失真'
      },
      {
        code: 'P-02',
        name: '利润质量与非经常性损益审计',
        method: '分析扣非净利润、政府补助、资产处置、公允价值变动和减值对利润的影响，核查业务实质',
        dataSource: '财务系统、附注、政府补助文件、资产处置合同',
        sample: '利润总额前 20 户及非经常损益超 30% 企业',
        risk: '利润虚增、主业不盈利'
      },
      {
        code: 'P-03',
        name: '资本回报与资产效率分析',
        method: '计算 ROIC、ROE、WACC、总资产周转率和两金周转，识别低于资本成本的业务和资产',
        dataSource: '财务系统、资产台账、业务管理报表',
        sample: '全部利润中心和主要资产板块',
        risk: '价值毁损、低效占用'
      },
      {
        code: 'P-04',
        name: '降本增效成果真实性核查',
        method: '将降本项目与采购价格、能耗、人工、费用明细和业务量交叉验证，区分结构性与一次性因素',
        dataSource: '降本增效台账、采购系统、财务明细、生产报表',
        sample: '申报奖励金额前 30 个项目',
        risk: '成果虚增、重复计算'
      },
      {
        code: 'P-05',
        name: '价值贡献认定与奖励审计',
        method: '审查贡献申报、评审、公示和奖励分配，核对项目归属、团队名单和发放凭证',
        dataSource: '价值贡献管理办法、申报评审材料、薪酬发放表',
        sample: '近三年价值奖励项目全量',
        risk: '重复计奖、分配不公'
      },
      {
        code: 'P-06',
        name: '现金流与营运资本审计',
        method: '分析经营现金流、净现比、应收应付和存货周转，核查票据、保理和供应链融资出表安排',
        dataSource: '现金流量表、应收应付台账、保理合同、资金系统',
        sample: '现金流异常企业全查',
        risk: '利润无现金、隐性杠杆'
      },
      {
        code: 'P-07',
        name: '研发投入与创新产出评价',
        method: '核查研发费用归集、资本化、加计扣除和成果转化，评价研发投入回报',
        dataSource: '研发辅助账、立项验收资料、专利与新产品收入数据',
        sample: '研发投入前 15 户',
        risk: '研发注水、资本化激进'
      },
      {
        code: 'P-08',
        name: '价值考核与薪酬兑现检查',
        method: '核对 EVA 等价值指标考核等级、绩效年薪、任期激励和奖励发放的一致性',
        dataSource: '考核结果文件、薪酬台账、清算表',
        sample: '全部二级企业负责人',
        risk: '考核与薪酬脱节'
      },
      {
        code: 'P-09',
        name: '低效无效资产与减值审计',
        method: '识别闲置、停用、亏损和残值低的资产，复核减值计提、处置回收和“两金”压降',
        dataSource: '资产台账、减值测试、处置评估、产权交易数据',
        sample: '单项账面值 5000 万元以上低效资产',
        risk: '资产沉淀、减值不足'
      },
      {
        code: 'P-10',
        name: '上市平台价值管理评价',
        method: '评价上市公司分红、市值管理、信息披露、投资者关系和再融资回报',
        dataSource: '上市公司公告、分红方案、市值与估值数据',
        sample: '集团控股上市公司',
        risk: '回报不足、市值偏离'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: 'EVA 目标完成率',
        formula: '实际 EVA ÷ 目标 EVA × 100%',
        target: '≥100%',
        actual: '86.0%',
        unit: '%',
        weight: 14,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: 'ROIC 与资本成本差',
        formula: 'ROIC－WACC（百分点）',
        target: '≥2.0pct',
        actual: '0.8pct',
        unit: 'pct',
        weight: 14,
        score: 72.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '扣非净利润占比',
        formula: '扣非归母净利润 ÷ 归母净利润 × 100%',
        target: '≥80%',
        actual: '67.0%',
        unit: '%',
        weight: 13,
        score: 70.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '净现比',
        formula: '经营活动现金流量净额 ÷ 净利润',
        target: '≥1.0',
        actual: '0.82',
        unit: '倍',
        weight: 13,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '总资产周转率',
        formula: '营业收入 ÷ 平均资产总额',
        target: '≥0.8 次',
        actual: '0.63 次',
        unit: '次',
        weight: 12,
        score: 74.5,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '降本增效成果核验率',
        formula: '审计确认降本金额 ÷ 申报降本金额 × 100%',
        target: '≥95%',
        actual: '88.0%',
        unit: '%',
        weight: 12,
        score: 86.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '价值奖励兑现合规率',
        formula: '合规兑现奖励项目数 ÷ 抽查奖励项目数 × 100%',
        target: '100%',
        actual: '91.0%',
        unit: '%',
        weight: 11,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '低效资产处置完成率',
        formula: '已处置低效资产账面值 ÷ 计划处置账面值 × 100%',
        target: '≥90%',
        actual: '76.0%',
        unit: '%',
        weight: 11,
        score: 75.5,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: 'EVA 口径类',
        symptom: '随意调整研发费用、减值和非经常项，资本成本率参数不统一，EVA 结果人为调节',
        basis: '中央企业负责人经营业绩考核办法及 EVA 考核细则；集团价值管理办法',
        handling: '统一计算口径并追溯调整，将口径操纵纳入考核扣分',
        severity: 'HIGH'
      },
      {
        type: '利润质量类',
        symptom: '依赖补助、处置和公允价值变动维持利润，扣非利润持续为负',
        basis: '《企业会计准则》关于非经常性损益和政府补助的规定；业绩考核办法',
        handling: '考核以扣非和 EVA 为准，核实补助可持续性，挤掉利润水分',
        severity: 'HIGH'
      },
      {
        type: '资本效率类',
        symptom: 'ROIC 低于 WACC 仍持续投资，两金占用高、资产周转慢，价值毁损',
        basis: '世界一流财务管理体系指导意见；企业价值管理和投资管理制度',
        handling: '建立资本回报门槛和低效资产退出机制，优化资本配置',
        severity: 'HIGH'
      },
      {
        type: '降本虚增类',
        symptom: '降本成果与业务量、价格和费用明细不匹配，以递延费用和裁员充数',
        basis: '企业降本增效管理办法；管理会计应用指引',
        handling: '审计核减虚假成果，完善降本项目台账和验证证据链',
        severity: 'MID'
      },
      {
        type: '奖励分配类',
        symptom: '价值贡献重复申报、归属不清，奖励向管理层集中且未公示',
        basis: '企业价值贡献奖励和薪酬分配制度',
        handling: '追回违规奖励，规范评审公示和分配比例',
        severity: 'MID'
      },
      {
        type: '现金流类',
        symptom: '净利润与经营现金流长期背离，通过保理和票据美化现金流',
        basis: '《企业会计准则》金融工具列报和现金流量表准则；世界一流财务体系要求',
        handling: '穿透核查保理出表和票据融资，纳入资金风险监控',
        severity: 'MID'
      },
      {
        type: '研发投入类',
        symptom: '研发资本化率异常偏高，研发项目无成果，加计扣除资料不完整',
        basis: '《企业会计准则第6号——无形资产》；研发费用加计扣除政策',
        handling: '调整资本化金额，规范研发辅助账和项目验收',
        severity: 'MID'
      },
      {
        type: '薪酬挂钩类',
        symptom: '价值考核结果未与绩效薪酬和任期激励硬挂钩，奖惩不对称',
        basis: '中央企业负责人经营业绩考核办法（40号令）；薪酬制度改革要求',
        handling: '严格考核兑现，建立价值创造与薪酬联动的刚性机制',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: 'EVA 价值毁损识别模型',
        logic: 'ROIC < WACC 且 EVA 连续两年为负的业务单元、资产和投资项目自动列入价值毁损清单',
        source: '财务系统、考核台账、资本成本参数、资产台账',
        hits: 8,
        amountWan: 186000
      },
      {
        name: '利润含金量预警模型',
        logic: '净现比 < 0.7、扣非净利润占比 < 70%、非经常性损益占比 > 30% 任一命中即预警',
        source: '财务报表、现金流量表、非经常性损益明细',
        hits: 6,
        amountWan: 42000
      },
      {
        name: '降本增效成果核验模型',
        logic: '将申报降本额与采购价差、能耗、人工、费用和业务量数据匹配，偏离度 > 15% 转人工复核',
        source: '降本台账、采购与生产系统、财务明细',
        hits: 7,
        amountWan: 12800
      },
      {
        name: '两金占用与周转预警模型',
        logic: '应收账款和存货周转天数同比增加超 15 天，或两金占流动资产比重超管控目标时预警',
        source: '财务系统、应收应付台账、存货系统',
        hits: 9,
        amountWan: 73000
      }
    ],
    templates: [
      { name: '价值审计工作方案', phase: '计划', required: true },
      { name: 'EVA 与资本成本复核底稿', phase: '现场', required: true },
      { name: '利润质量与非经常性损益核查表', phase: '现场', required: true },
      { name: '降本增效与价值贡献认定底稿', phase: '现场', required: true },
      { name: '价值审计报告（含奖励兑现建议）', phase: '报告', required: true },
      { name: '价值提升建议整改跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 8, findings: 26, amountWan: 98000 },
      { year: '2023', projects: 10, findings: 33, amountWan: 124000 },
      { year: '2024', projects: 12, findings: 41, amountWan: 156000 },
      { year: '2025', projects: 13, findings: 46, amountWan: 178000 },
      { year: '2026', projects: 11, findings: 38, amountWan: 142000 }
    ],
    projects: [
      {
        id: 'sp-value-01',
        code: 'ZX-2026-141',
        name: '集团 2025 年度 EVA 考核与价值创造审计',
        org: '集团财务部及 8 家二级企业',
        leader: '顾云舟',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 57,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 186000,
        rectRate: 0,
        planEnd: '2026-12-20',
        teamSize: 7,
        scope: 'EVA 计算口径、资本成本、价值创造来源与考核兑现'
      },
      {
        id: 'sp-value-02',
        code: 'ZX-2026-142',
        name: '降本增效专项成果真实性审计',
        org: '集团经营管理部',
        leader: '孟繁星',
        period: '2026-01 至 2026-05',
        status: 'REPORTING',
        progress: 91,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 12800,
        rectRate: 30,
        planEnd: '2026-09-20',
        teamSize: 5,
        scope: '2025 年度申报降本奖励的 30 个重点项目'
      },
      {
        id: 'sp-value-03',
        code: 'ZX-2026-143',
        name: '上市平台价值创造与回报审计',
        org: '集团资本运营部',
        leader: '林芷若',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 73,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 73000,
        rectRate: 60,
        planEnd: '2026-11-30',
        teamSize: 6,
        scope: '两家控股上市公司分红、市值、现金流与信息披露'
      },
      {
        id: 'sp-value-04',
        code: 'ZX-2026-144',
        name: '低效无效资产处置价值审计',
        org: '集团资产运营部',
        leader: '高志远',
        period: '2025-05 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 42000,
        rectRate: 100,
        planEnd: '2026-02-28',
        teamSize: 4,
        scope: '账面值 5000 万元以上低效资产处置与减值'
      },
      {
        id: 'sp-value-05',
        code: 'ZX-2026-145',
        name: '研发投入产出与资本化专项审计',
        org: '集团科技部',
        leader: '苏婉清',
        period: '2026-12 至 2027-04',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 9800,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 5,
        scope: '研发费用归集、资本化、加计扣除与成果转化'
      }
    ],
    findings: [
      {
        id: 'sf-value-01',
        code: 'WT-2026-141',
        projectId: 'sp-value-01',
        projectName: '集团 2025 年度 EVA 考核与价值创造审计',
        title: '3 家二级企业 EVA 计算中违规将研发费用全额资本化调整，虚增 EVA 合计 1.26 亿元',
        basis: '中央企业负责人经营业绩考核办法及 EVA 考核细则；《企业会计准则第6号——无形资产》',
        amountWan: 12600,
        severity: 'HIGH',
        owner: '集团财务部考核处（顾云舟）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-value-02',
        code: 'WT-2026-142',
        projectId: 'sp-value-02',
        projectName: '降本增效专项成果真实性审计',
        title: '某采购降本项目申报 3800 万元，审计核实其中 1600 万元为原材料市场降价的外部因素',
        basis: '企业降本增效管理办法；管理会计应用指引',
        amountWan: 1600,
        severity: 'MID',
        owner: '集团经营管理部（孟繁星）',
        dueDate: '2026-10-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-value-03',
        code: 'WT-2026-143',
        projectId: 'sp-value-03',
        projectName: '上市平台价值创造与回报审计',
        title: '某上市公司连续两年扣非净利润为负，仍通过资产处置收益维持盈利，分红率低于监管引导要求',
        basis: '《提高央企控股上市公司质量工作方案》；上市公司监管与分红相关规则',
        amountWan: 42000,
        severity: 'HIGH',
        owner: '集团资本运营部（林芷若）',
        dueDate: '2026-12-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-value-04',
        code: 'WT-2026-144',
        projectId: 'sp-value-04',
        projectName: '低效无效资产处置价值审计',
        title: '两处闲置资产未按规定评估进场，协议转让价格低于评估值 12%，涉及 8600 万元',
        basis: '《企业国有资产交易监督管理办法》（32号令）；国有资产评估管理规定',
        amountWan: 8600,
        severity: 'MID',
        owner: '集团资产运营部（高志远）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-value-05',
        code: 'WT-2026-145',
        projectId: 'sp-value-01',
        projectName: '集团 2025 年度 EVA 考核与价值创造审计',
        title: '8 家企业 ROIC 低于 WACC，其中 3 家连续两年价值毁损，仍新增投资 18.6 亿元',
        basis: '世界一流财务管理体系指导意见；集团投资与价值管理办法',
        amountWan: 186000,
        severity: 'HIGH',
        owner: '集团投资管理部（周慕白）',
        dueDate: '2026-12-31',
        status: 'OPEN'
      },
      {
        id: 'sf-value-06',
        code: 'WT-2026-146',
        projectId: 'sp-value-02',
        projectName: '降本增效专项成果真实性审计',
        title: '同一物流降本项目在两个事业部重复申报奖励 420 万元，奖励分配未公示',
        basis: '企业价值贡献奖励与薪酬分配制度',
        amountWan: 420,
        severity: 'MID',
        owner: '集团人力资源部（秦悦）',
        dueDate: '2026-09-30',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-value-07',
        code: 'WT-2026-147',
        projectId: 'sp-value-03',
        projectName: '上市平台价值创造与回报审计',
        title: '通过无追索权保理终止确认应收账款 2.3 亿元，实质承担回购义务，现金流质量被美化',
        basis: '《企业会计准则第23号——金融资产转移》；金融工具列报准则',
        amountWan: 23000,
        severity: 'LOW',
        owner: '上市公司财务部（许晴）',
        dueDate: '2026-10-31',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'strategy/audit',
    category: 'strategy',
    name: '战略审计',
    code: 'ZX-STR-01',
    priority: 'COMMON',
    tagline: '战略制定执行与调整全过程审计',
    summary:
      '对发展战略、中长期规划、年度经营计划和重大战略举措的制定、分解、执行与调整开展审计。重点评价战略方向科学性、主业聚焦度、举措落地率和战略风险管控，揭示战略与执行“两张皮”、盲目多元化和规划调整不规范问题。',
    objectives: [
      '评价战略规划制定程序、外部环境分析、战略目标和主业定位的科学性与合规性',
      '检查战略目标向年度计划、预算、绩效考核和重大项目的分解衔接情况',
      '跟踪重大战略举措里程碑、资源保障、执行偏差和战略调整审批',
      '评估战略风险识别、预警和应对机制，以及重大投资并购与战略一致性',
      '推动战略审计成果运用于规划修订、考核问责和资源配置优化'
    ],
    scope:
      '集团及重要二级企业 2024—2026 年发展战略与五年规划、年度经营计划、重大战略举措清单和战略调整事项；覆盖战略管理部门、主要业务板块、重大投资项目和并购重组事项，并延伸核查战略执行的财务与业务数据。',
    basis: [
      {
        name: '《中央企业发展战略和规划管理办法》（国资委令第10号）',
        clause: '发展战略和规划编制、审议、发布、实施、评估与调整相关条款',
        usage: '核查战略规划管理程序、报送审核和中期评估'
      },
      {
        name: '《关于中央企业加快建设世界一流财务管理体系的指导意见》（国资发评价规〔2022〕23号）',
        clause: '战略财务、全面预算、资源配置和风险管控相关要求',
        usage: '评价战略与预算、资金、考核的协同'
      },
      {
        name: '《中央企业合规管理办法》（国资委令第42号）',
        clause: '重大决策合规审查、合规风险识别和重点领域合规管理条款',
        usage: '检查战略决策合规审查和战略风险管控'
      },
      {
        name: '《中央企业投资监督管理办法》（国资委令第34号）',
        clause: '投资方向与战略规划、主业目录和负面清单衔接相关条款',
        usage: '核查重大投资并购与战略一致性'
      },
      {
        name: '《中华人民共和国公司法》（2023年修订）',
        clause: '股东会、董事会在经营计划、投资方案和重大决策中的职权与责任条款',
        usage: '核查战略决策治理程序和董监高履职'
      },
      {
        name: '企业发展战略管理与规划评估制度',
        clause: '战略调研、编制、评审、解码、评估、调整和考核相关章节（以集团现行制度为准）',
        usage: '评价战略闭环管理和内部制度执行'
      }
    ],
    risks: [
      {
        area: '战略制定',
        risk: '外部环境与行业趋势分析不足，战略目标脱离实际，缺乏论证和合规审查',
        level: 'HIGH',
        signal: '规划目标显著高于行业增速，可行性研究和专家论证记录缺失，未履行董事会审议',
        programCode: 'P-01',
        alert: true,
        hits: 3,
        amountWan: 0
      },
      {
        area: '战略聚焦',
        risk: '主业不突出，盲目多元化和跨界扩张，资源分散，与主业协同不足',
        level: 'HIGH',
        signal: '非主业投资和新设公司数量快速增加，战略举措与主业目录不一致',
        programCode: 'P-02',
        alert: true,
        hits: 4,
        amountWan: 132000
      },
      {
        area: '解码落地',
        risk: '战略目标未有效分解到年度计划、预算和考核，举措责任不清、里程碑虚化',
        level: 'HIGH',
        signal: '战略举措无责任人、无里程碑，预算与战略项目不匹配，考核指标与战略脱节',
        programCode: 'P-03',
        alert: true,
        hits: 7,
        amountWan: 0
      },
      {
        area: '执行偏差',
        risk: '重大举措进度滞后、资源不到位，偏差分析和纠偏机制缺失',
        level: 'MID',
        signal: '里程碑逾期率超 30%，重大项目连续两年未达节点且无调整说明',
        programCode: 'P-04',
        alert: false,
        hits: 6,
        amountWan: 58000
      },
      {
        area: '战略调整',
        risk: '战略调整随意，未履行评估和审批程序，规划“翻烧饼”、连续性差',
        level: 'MID',
        signal: '三年内战略方向重大调整两次以上，调整无评估报告和审批记录',
        programCode: 'P-05',
        alert: false,
        hits: 2,
        amountWan: 0
      },
      {
        area: '风险管控',
        risk: '战略风险识别不充分，对政策、市场、技术和地缘风险缺乏预案',
        level: 'MID',
        signal: '重大战略项目无风险清单和应急预案，风险事件发生后应对迟缓',
        programCode: 'P-06',
        alert: false,
        hits: 5,
        amountWan: 46000
      },
      {
        area: '协同联动',
        risk: '战略、预算、投资、考核和人力系统各自为政，战略执行缺乏资源保障',
        level: 'MID',
        signal: '战略项目预算保障率低，关键人才和数字化能力未同步配置',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '评估闭环',
        risk: '战略中期评估和后评估流于形式，审计发现问题未纳入规划修订',
        level: 'LOW',
        signal: '评估报告无问题清单和改进措施，审计建议无反馈记录',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '战略制定程序与科学性审计',
        method: '检查战略调研、环境分析、论证评审、合规审查、董事会审议和监管报送程序，评价目标合理性',
        dataSource: '战略规划文本、会议纪要、评审意见、监管报送记录',
        sample: '集团及全部二级企业规划',
        risk: '决策程序缺失、目标脱离实际'
      },
      {
        code: 'P-02',
        name: '战略方向与主业一致性审计',
        method: '将战略举措、投资项目、新设企业和业务布局对照主业目录、负面清单和行业趋势',
        dataSource: '战略规划、投资台账、产权登记、主业目录',
        sample: '近三年重大投资和并购项目',
        risk: '盲目多元化、战略漂移'
      },
      {
        code: 'P-03',
        name: '战略解码与目标分解检查',
        method: '核查战略目标到年度经营计划、全面预算、绩效责任书和重点项目的分解矩阵',
        dataSource: '年度计划、预算系统、绩效责任书、战略举措台账',
        sample: '集团及 6 家二级企业',
        risk: '战略与执行“两张皮”'
      },
      {
        code: 'P-04',
        name: '战略举措执行跟踪审计',
        method: '按里程碑核对进度、交付物、资源投入和偏差原因，评价举措达成质量',
        dataSource: '战略举措台账、项目管理系统、经营分析报告',
        sample: '全部重大战略举措',
        risk: '落地滞后、形式主义'
      },
      {
        code: 'P-05',
        name: '战略调整与规划评估审计',
        method: '检查中期评估、规划修订、战略调整的触发条件、论证和审批程序',
        dataSource: '评估报告、调整方案、董事会决议',
        sample: '近五年规划调整事项',
        risk: '随意调整、连续性差'
      },
      {
        code: 'P-06',
        name: '战略风险与应急预案评价',
        method: '审查战略风险清单、压力测试、应急预案和重大风险事件处置记录',
        dataSource: '全面风险管理报告、风险台账、应急演练记录',
        sample: '重大战略项目和境外业务',
        risk: '风险准备不足'
      },
      {
        code: 'P-07',
        name: '战略资源保障与协同审计',
        method: '分析战略项目预算、资本开支、人才、数字化和组织架构配置匹配度',
        dataSource: '预算系统、人力资源系统、IT 规划、组织架构文件',
        sample: '重点战略工程',
        risk: '资源错配、保障不足'
      },
      {
        code: 'P-08',
        name: '战略审计成果运用检查',
        method: '跟踪审计建议、评估结论在规划修订、考核和问责中的应用',
        dataSource: '审计报告、整改台账、规划修订记录',
        sample: '近三年战略审计项目',
        risk: '审计闭环不足'
      },
      {
        code: 'P-09',
        name: '战略绩效指标体系评价',
        method: '评价战略地图、平衡计分卡或关键指标体系的因果关系、权重和数据来源',
        dataSource: '绩效指标库、战略地图、考核办法',
        sample: '集团及重点板块',
        risk: '指标失真、导向偏差'
      },
      {
        code: 'P-10',
        name: '对标世界一流与行业标杆分析',
        method: '选取行业标杆，对比规模、盈利、效率、创新和国际化指标，评价战略差距',
        dataSource: '行业研究、上市公司年报、国资委对标数据',
        sample: '主要业务板块',
        risk: '战略定位缺乏标杆参照'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '战略规划程序合规率',
        formula: '履行完整程序规划数 ÷ 应履行规划数 × 100%',
        target: '100%',
        actual: '95.0%',
        unit: '%',
        weight: 14,
        score: 92.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '战略举措里程碑达成率',
        formula: '按期达成里程碑数 ÷ 计划里程碑数 × 100%',
        target: '≥90%',
        actual: '74.0%',
        unit: '%',
        weight: 14,
        score: 75.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '战略目标预算保障率',
        formula: '战略项目实际预算 ÷ 战略解码预算 × 100%',
        target: '≥95%',
        actual: '86.0%',
        unit: '%',
        weight: 13,
        score: 83.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '主业投资集中度',
        formula: '主业投资额 ÷ 投资总额 × 100%',
        target: '≥85%',
        actual: '79.0%',
        unit: '%',
        weight: 13,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '战略举措责任落实率',
        formula: '明确责任人与里程碑举措数 ÷ 战略举措总数 × 100%',
        target: '100%',
        actual: '93.0%',
        unit: '%',
        weight: 12,
        score: 90.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '战略风险预案覆盖率',
        formula: '已制定预案重大风险数 ÷ 识别重大风险数 × 100%',
        target: '100%',
        actual: '88.0%',
        unit: '%',
        weight: 12,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '战略审计问题整改率',
        formula: '已闭环问题数 ÷ 战略审计发现问题数 × 100%',
        target: '≥95%',
        actual: '81.0%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '战略评估按期完成率',
        formula: '按期完成评估规划数 ÷ 应评估规划数 × 100%',
        target: '100%',
        actual: '90.0%',
        unit: '%',
        weight: 11,
        score: 88.0,
        level: 'B',
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '战略制定类',
        symptom: '规划编制调研不充分、目标简单拔高，未履行专家论证、合规审查和董事会审议程序',
        basis: '《中央企业发展战略和规划管理办法》（国资委令第10号）；《中华人民共和国公司法》',
        handling: '补正程序、重新论证，对规划质量和决策责任进行通报',
        severity: 'HIGH'
      },
      {
        type: '战略聚焦类',
        symptom: '盲目进入非主业和高风险领域，并购投资与战略协同弱，资源分散',
        basis: '《中央企业投资监督管理办法》（34号令）主业与负面清单要求；37 号令责任情形',
        handling: '制定退出和整合计划，严格非主业投资审批，追究决策责任',
        severity: 'HIGH'
      },
      {
        type: '战略解码类',
        symptom: '战略目标未分解到年度计划、预算和绩效，举措无责任人、无节点、无资源',
        basis: '世界一流财务管理体系指导意见；企业战略管理和全面预算制度',
        handling: '建立战略地图和解码矩阵，将战略举措纳入预算与考核',
        severity: 'HIGH'
      },
      {
        type: '执行落地类',
        symptom: '重大举措长期滞后，里程碑逾期无纠偏，汇报材料与实际进展不符',
        basis: '企业战略执行和经营分析制度；项目管理规范',
        handling: '开展专项督办和纠偏，调整资源配置，纳入负责人考核',
        severity: 'MID'
      },
      {
        type: '战略调整类',
        symptom: '战略方向频繁调整且无评估审批，规划缺乏连续性和严肃性',
        basis: '《中央企业发展战略和规划管理办法》（10号令）规划调整相关条款',
        handling: '规范调整触发条件和审批程序，重大调整重新履行审议',
        severity: 'MID'
      },
      {
        type: '风险应急类',
        symptom: '重大战略风险无识别清单和应急预案，风险事件处置被动',
        basis: '《中央企业合规管理办法》（42号令）；全面风险管理相关要求',
        handling: '完善风险清单、压力测试和应急预案并演练',
        severity: 'MID'
      },
      {
        type: '协同保障类',
        symptom: '战略、预算、投资、人力和数字化规划不衔接，关键资源保障不足',
        basis: '世界一流财务管理体系指导意见；企业一体化管理要求',
        handling: '建立战略—预算—绩效联动机制和跨部门协同专班',
        severity: 'MID'
      },
      {
        type: '评估闭环类',
        symptom: '战略评估和审计建议未用于规划修订和考核，问题屡查屡犯',
        basis: '战略规划管理办法关于评估与成果运用的条款；审计整改制度',
        handling: '建立评估—审计—整改—修订闭环并跟踪销号',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '战略举措里程碑偏差模型',
        logic: '比对计划与实际里程碑日期、交付物和预算，逾期 > 30 天或完成率 < 60% 的举措自动预警',
        source: '战略举措台账、项目管理系统、OA 督办系统',
        hits: 6,
        amountWan: 58000
      },
      {
        name: '战略一致性投资筛选模型',
        logic: '将投资项目行业、标的和区域与战略规划、主业目录、负面清单做语义匹配，输出偏离度评分',
        source: '投资台账、战略规划库、主业目录、工商行业数据',
        hits: 4,
        amountWan: 132000
      },
      {
        name: '战略目标—预算—考核联动校验模型',
        logic: '校验战略目标是否在年度预算、绩效责任书和考核指标中均有对应，缺失项自动列示',
        source: '战略解码表、预算系统、绩效系统',
        hits: 7,
        amountWan: 0
      },
      {
        name: '战略风险事件传导模型',
        logic: '汇聚政策、市场、舆情、制裁和诉讼事件，按业务敞口和传导路径评估对战略目标影响',
        source: '舆情库、风险台账、境外机构报表、外部风险数据',
        hits: 5,
        amountWan: 46000
      }
    ],
    templates: [
      { name: '战略审计工作方案', phase: '计划', required: true },
      { name: '战略规划程序与决策合规核查表', phase: '现场', required: true },
      { name: '战略解码与举措执行分析底稿', phase: '现场', required: true },
      { name: '战略一致性与投资投向核查表', phase: '现场', required: true },
      { name: '战略审计报告（含调整建议）', phase: '报告', required: true },
      { name: '战略审计整改与规划修订跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 6, findings: 22, amountWan: 64000 },
      { year: '2023', projects: 8, findings: 28, amountWan: 88000 },
      { year: '2024', projects: 9, findings: 33, amountWan: 112000 },
      { year: '2025', projects: 10, findings: 37, amountWan: 126000 },
      { year: '2026', projects: 9, findings: 31, amountWan: 104000 }
    ],
    projects: [
      {
        id: 'sp-stra-01',
        code: 'ZX-2026-151',
        name: '集团“十五五”战略规划编制审计',
        org: '集团战略发展部',
        leader: '沈静怡',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 60,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2026-11-30',
        teamSize: 6,
        scope: '规划编制程序、目标论证、主业定位与监管报送'
      },
      {
        id: 'sp-stra-02',
        code: 'ZX-2026-152',
        name: '2025 年度战略举措落地审计',
        org: '集团经营管理部',
        leader: '韩东君',
        period: '2026-01 至 2026-05',
        status: 'REPORTING',
        progress: 88,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 58000,
        rectRate: 25,
        planEnd: '2026-09-30',
        teamSize: 7,
        scope: '28 项重大战略举措里程碑、资源保障与偏差纠偏'
      },
      {
        id: 'sp-stra-03',
        code: 'ZX-2026-153',
        name: '二级企业战略与主业一致性专项审计',
        org: '审计部及 4 家二级企业',
        leader: '曹颖',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 75,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 132000,
        rectRate: 55,
        planEnd: '2026-12-15',
        teamSize: 8,
        scope: '非主业投资、跨界并购和新设公司战略协同'
      },
      {
        id: 'sp-stra-04',
        code: 'ZX-2026-154',
        name: '战略规划中期评估回头看',
        org: '集团战略发展部',
        leader: '彭于晏',
        period: '2025-05 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 3,
        amountWan: 0,
        rectRate: 100,
        planEnd: '2026-02-20',
        teamSize: 4,
        scope: '上一轮规划中期评估问题整改与规划修订'
      },
      {
        id: 'sp-stra-05',
        code: 'ZX-2026-155',
        name: '境外业务战略风险专项审计',
        org: '国际业务部',
        leader: '严屹宽',
        period: '2026-12 至 2027-04',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 46000,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 6,
        scope: '境外战略布局、地缘风险与应急预案'
      }
    ],
    findings: [
      {
        id: 'sf-stra-01',
        code: 'WT-2026-151',
        projectId: 'sp-stra-01',
        projectName: '集团“十五五”战略规划编制审计',
        title: '规划目标未充分论证行业增速与产能周期，部分指标直接沿用“十四五”增速，专家论证记录缺失',
        basis: '《中央企业发展战略和规划管理办法》（国资委令第10号）规划编制相关条款',
        amountWan: 0,
        severity: 'MID',
        owner: '集团战略发展部规划处（沈静怡）',
        dueDate: '2026-10-31',
        status: 'OPEN'
      },
      {
        id: 'sf-stra-02',
        code: 'WT-2026-152',
        projectId: 'sp-stra-02',
        projectName: '2025 年度战略举措落地审计',
        title: '28 项重大举措中 9 项里程碑逾期，3 项连续两年未达节点且无纠偏方案，涉及投入 5.8 亿元',
        basis: '企业战略执行与经营分析管理制度；战略解码与绩效考核要求',
        amountWan: 58000,
        severity: 'HIGH',
        owner: '集团经营管理部督办处（韩东君）',
        dueDate: '2026-11-30',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-stra-03',
        code: 'WT-2026-153',
        projectId: 'sp-stra-03',
        projectName: '二级企业战略与主业一致性专项审计',
        title: '某二级企业三年内新设 12 家非主业公司，对外投资 13.2 亿元，与主业协同不足且多数亏损',
        basis: '《中央企业投资监督管理办法》（34号令）主业与负面清单要求；37 号令责任情形',
        amountWan: 132000,
        severity: 'HIGH',
        owner: '某二级企业战略部（侯亮）',
        dueDate: '2026-12-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-stra-04',
        code: 'WT-2026-154',
        projectId: 'sp-stra-04',
        projectName: '战略规划中期评估回头看',
        title: '中期评估提出的 6 项调整建议中 3 项未纳入规划修订，评估闭环管理不到位',
        basis: '《中央企业发展战略和规划管理办法》（10号令）评估与调整条款',
        amountWan: 0,
        severity: 'LOW',
        owner: '集团战略发展部（彭于晏）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-stra-05',
        code: 'WT-2026-155',
        projectId: 'sp-stra-02',
        projectName: '2025 年度战略举措落地审计',
        title: '战略举措预算保障率仅 86%，重点数字化工程因资金未落实延期 6 个月',
        basis: '全面预算管理与战略资源配置相关制度',
        amountWan: 12000,
        severity: 'MID',
        owner: '集团财务部预算处（罗敏）',
        dueDate: '2026-10-20',
        status: 'OPEN'
      },
      {
        id: 'sf-stra-06',
        code: 'WT-2026-156',
        projectId: 'sp-stra-03',
        projectName: '二级企业战略与主业一致性专项审计',
        title: '重大跨界并购未开展战略协同评估，整合方案缺失，交割后核心团队流失率达 35%',
        basis: '《中央企业投资监督管理办法》（34号令）投后管理条款；企业并购管理办法',
        amountWan: 46000,
        severity: 'MID',
        owner: '集团投资部（周慕白）',
        dueDate: '2026-11-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-stra-07',
        code: 'WT-2026-157',
        projectId: 'sp-stra-01',
        projectName: '集团“十五五”战略规划编制审计',
        title: '战略风险清单未覆盖地缘政治与供应链安全，境外重大项目缺少应急预案',
        basis: '《中央企业合规管理办法》（42号令）；全面风险管理相关要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '集团风控合规部（高翔）',
        dueDate: '2026-12-01',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'strategy/performance',
    category: 'strategy',
    name: '经营绩效审计',
    code: 'ZX-STR-02',
    priority: 'COMMON',
    tagline: '考核指标真实性与薪酬联动',
    summary:
      '围绕企业负责人经营业绩考核和内部绩效评价，审计目标设定、指标完成、数据真实性、计分评级与薪酬兑现。重点揭示指标调节、虚增业绩、考核宽松软和薪酬激励约束不对称，推动考核“指挥棒”真实有效。',
    objectives: [
      '评价年度经营业绩考核目标的科学性、挑战性和与战略预算的衔接',
      '核查利润总额、净利润、EVA、营收、两金、负债率等考核数据的真实性',
      '检查考核计分、等级评定、加分扣分和任期激励的合规性',
      '审计绩效薪酬、工资总额与考核结果的联动兑现及违规发放问题',
      '分析绩效偏差原因，提出指标体系优化和激励约束改进建议'
    ],
    scope:
      '集团及二级企业 2024—2026 年度经营业绩考核、内部 KPI 评价、工资总额清算和负责人薪酬兑现；覆盖考核责任书、财务决算、绩效台账、薪酬发放和奖励文件，重点抽查考核等级较高、利润波动大及薪酬增长快的企业。',
    basis: [
      {
        name: '《中央企业负责人经营业绩考核办法》（国资委令第40号）',
        clause: '年度与任期考核指标、目标值、计分、等级、考核结果运用和薪酬挂钩相关条款',
        usage: '核查考核程序、计分评级和薪酬兑现合规性'
      },
      {
        name: '《中央企业综合绩效评价管理暂行办法》（国资委令第14号）',
        clause: '盈利能力、资产质量、债务风险、经营增长等评价指标与综合计分方法',
        usage: '评价综合绩效评价体系和打分口径'
      },
      {
        name: '《中央企业工资总额管理办法》（国资委令第39号）',
        clause: '工资总额预算、效益联动、清算和亏损企业工资总额管控条款',
        usage: '核查工资总额与效益、考核结果联动'
      },
      {
        name: '《关于中央企业加快建设世界一流财务管理体系的指导意见》（国资发评价规〔2022〕23号）',
        clause: '强化预算约束、业绩考核、成本管控和财务监督相关要求',
        usage: '评价绩效财务数据质量和考核闭环'
      },
      {
        name: '《企业会计准则》及财务决算管理规定',
        clause: '收入确认、资产减值、费用计提、合并报表和决算审计相关要求',
        usage: '核实考核财务数据真实性'
      },
      {
        name: '中央企业负责人薪酬制度改革相关政策',
        clause: '基本年薪、绩效年薪、任期激励和限高、追索扣回相关规定',
        usage: '审计负责人薪酬结构、兑现和追索机制'
      }
    ],
    risks: [
      {
        area: '目标设定',
        risk: '考核目标偏低、“一刀切”或与战略预算脱节，存在“棘轮效应”和谈判博弈',
        level: 'MID',
        signal: '目标值显著低于上年实际，预算与考核目标差异大，目标调整频繁',
        programCode: 'P-01',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '数据真实性',
        risk: '通过收入提前确认、费用跨期、减值调节、关联交易等方式虚增考核利润',
        level: 'HIGH',
        signal: '考核利润与决算审计调整差异大，年末突击确认收入或冲回减值',
        programCode: 'P-02',
        alert: true,
        hits: 5,
        amountWan: 68000
      },
      {
        area: '指标口径',
        risk: '考核指标口径随意变更，加分项滥用，非标调整事项缺乏依据',
        level: 'HIGH',
        signal: '同一指标年度间口径不一致，加分事项无文件依据，考核评分表修改留痕缺失',
        programCode: 'P-03',
        alert: true,
        hits: 4,
        amountWan: 0
      },
      {
        area: '薪酬兑现',
        risk: '考核等级与绩效年薪、任期激励不匹配，亏损企业仍发放高额绩效薪酬',
        level: 'HIGH',
        signal: '考核 C/D 级但薪酬未下降，亏损企业负责人薪酬增长，奖励超规定标准',
        programCode: 'P-04',
        alert: true,
        hits: 4,
        amountWan: 8600
      },
      {
        area: '工资总额',
        risk: '工资总额预算执行超支，效益下降但工资总额增长，违规发放津贴补贴',
        level: 'MID',
        signal: '工资总额增速高于利润和劳动生产率增速，表外发放奖金福利',
        programCode: 'P-05',
        alert: false,
        hits: 7,
        amountWan: 12400
      },
      {
        area: '任期激励',
        risk: '任期考核与年度考核脱节，任期激励提前兑现，未建立薪酬追索扣回机制',
        level: 'MID',
        signal: '任期未结束即兑现激励，后续审计发现问题未追索已发薪酬',
        programCode: 'P-06',
        alert: false,
        hits: 3,
        amountWan: 5200
      },
      {
        area: '绩效偏差',
        risk: '考核结果运用不足，未与任免、评优、培训和整改挂钩',
        level: 'LOW',
        signal: '考核靠后企业负责人未调整，绩效改进计划缺失',
        programCode: 'P-07',
        alert: false,
        hits: 5,
        amountWan: 0
      },
      {
        area: '指标体系',
        risk: '指标过多过细、重财务轻战略和风险，导致短期行为和数据博弈',
        level: 'MID',
        signal: '指标超过 20 项，无风险、合规和创新类指标，基层填报负担重',
        programCode: 'P-08',
        alert: false,
        hits: 6,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '考核目标设定与责任书审计',
        method: '比对考核目标、预算目标、战略目标和历史完成值，评价目标挑战性和分解合理性',
        dataSource: '经营业绩责任书、预算报告、战略规划、历史考核台账',
        sample: '全部二级企业年度责任书',
        risk: '目标松弛、博弈谈判'
      },
      {
        code: 'P-02',
        name: '考核财务数据真实性核查',
        method: '将考核数据与决算审计报告、明细账、银行流水和合并抵销核对，检查收入、成本、减值和关联交易',
        dataSource: '财务系统、决算报告、审计调整分录、考核报送表',
        sample: '考核利润前 15 户及审计调整大的企业',
        risk: '虚增业绩、数据失真'
      },
      {
        code: 'P-03',
        name: '考核计分与调整事项复核',
        method: '复算指标得分、加分扣分和非标调整，检查口径变更依据和审批留痕',
        dataSource: '考核办法、评分表、调整批复、考核委员会纪要',
        sample: '全部考核等级为 A/B 的企业',
        risk: '计分随意、加分滥用'
      },
      {
        code: 'P-04',
        name: '负责人薪酬兑现审计',
        method: '核对考核等级、绩效年薪、任期激励、递延支付和限高执行，检查薪酬发放凭证',
        dataSource: '薪酬台账、考核结果文件、银行代发记录',
        sample: '全部二级企业负责人',
        risk: '薪酬与业绩脱节'
      },
      {
        code: 'P-05',
        name: '工资总额预算与清算审计',
        method: '审查工资总额预算、效益联动公式、清算结果和表外发放，核对社保公积金和福利',
        dataSource: '工资总额预算与清算表、人力资源系统、财务费用明细',
        sample: '全部二级企业',
        risk: '超发滥发、联动失效'
      },
      {
        code: 'P-06',
        name: '任期激励与追索扣回检查',
        method: '检查任期考核、激励兑现、递延和追索扣回制度执行，跟踪审计问题对应的薪酬追回',
        dataSource: '任期考核文件、激励方案、追索台账',
        sample: '近三年离任和受处分负责人',
        risk: '激励前置、追索缺失'
      },
      {
        code: 'P-07',
        name: '考核结果运用评价',
        method: '检查考核结果在薪酬、任免、评优、培训和整改中的运用，访谈干部员工',
        dataSource: '干部任免、评优文件、整改台账',
        sample: '考核靠后企业',
        risk: '考核“走过场”'
      },
      {
        code: 'P-08',
        name: '绩效指标体系与对标评价',
        method: '评价指标完整性、权重、数据来源和行业对标，分析短期行为导向',
        dataSource: '绩效指标库、行业对标数据、考核办法',
        sample: '集团及重点板块',
        risk: '指标失衡、短期化'
      },
      {
        code: 'P-09',
        name: '专项奖励与评优审计',
        method: '核查专项奖、董事长奖、超额利润分享等激励的条件、测算、公示和发放',
        dataSource: '奖励办法、申报评审材料、发放表',
        sample: '近三年专项奖励项目',
        risk: '重复奖励、分配不公'
      },
      {
        code: 'P-10',
        name: '绩效整改与改进计划跟踪',
        method: '跟踪绩效偏差企业改进计划、扭亏减亏和管理提升措施落地',
        dataSource: '绩效反馈报告、整改台账、经营分析会纪要',
        sample: '考核 C/D 级企业',
        risk: '偏差无整改'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '考核目标与预算一致率',
        formula: '考核目标与预算目标一致指标数 ÷ 考核指标总数 × 100%',
        target: '≥95%',
        actual: '88.0%',
        unit: '%',
        weight: 14,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '考核数据审计差异率',
        formula: '决算审计调整额绝对值 ÷ 考核利润 × 100%（逆向指标）',
        target: '≤3%',
        actual: '5.6%',
        unit: '%',
        weight: 14,
        score: 74.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '考核计分复核准确率',
        formula: '复核无误计分事项数 ÷ 抽查计分事项数 × 100%',
        target: '≥98%',
        actual: '91.0%',
        unit: '%',
        weight: 13,
        score: 88.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '薪酬绩效联动率',
        formula: '薪酬随考核等级联动兑现企业数 ÷ 应联动企业数 × 100%',
        target: '100%',
        actual: '90.0%',
        unit: '%',
        weight: 13,
        score: 87.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '工资总额预算执行偏差率',
        formula: '|清算工资总额－预算工资总额| ÷ 预算工资总额 × 100%（逆向指标）',
        target: '≤5%',
        actual: '8.2%',
        unit: '%',
        weight: 12,
        score: 76.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '绩效薪酬追索扣回率',
        formula: '已追索扣回金额 ÷ 应追索金额 × 100%',
        target: '≥90%',
        actual: '64.0%',
        unit: '%',
        weight: 12,
        score: 65.5,
        level: 'D',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '考核结果运用率',
        formula: '考核结果有效运用事项数 ÷ 应运用事项数 × 100%',
        target: '≥95%',
        actual: '83.0%',
        unit: '%',
        weight: 11,
        score: 81.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '绩效改进计划完成率',
        formula: '完成改进措施数 ÷ 计划改进措施数 × 100%',
        target: '≥90%',
        actual: '77.0%',
        unit: '%',
        weight: 11,
        score: 76.5,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '目标松弛类',
        symptom: '考核目标显著低于预算和历史水平，通过压目标、留余地换取考核高分',
        basis: '《中央企业负责人经营业绩考核办法》（40号令）目标值确定相关条款；预算管理要求',
        handling: '结合行业对标和战略要求重新核定目标，完善目标谈判和论证机制',
        severity: 'MID'
      },
      {
        type: '数据造假类',
        symptom: '提前确认收入、延后费用、调节减值和关联交易，考核利润与决算审计差异大',
        basis: '《企业会计准则》；40 号令考核数据真实性要求；37 号令责任情形',
        handling: '审计调整并更正考核结果，追回超发薪酬，追责问责',
        severity: 'HIGH'
      },
      {
        type: '计分违规类',
        symptom: '考核口径随意变更、加分无依据、评分表事后修改，非标调整缺乏审批',
        basis: '经营业绩考核办法及考核细则；考核委员会工作规则',
        handling: '撤销违规加分、重新计分，规范考核留痕和委员会审议',
        severity: 'HIGH'
      },
      {
        type: '薪酬脱节类',
        symptom: '考核 C/D 级企业负责人薪酬未降，亏损企业仍发放绩效年薪和专项奖励',
        basis: '40 号令薪酬挂钩条款；中央企业负责人薪酬制度改革政策；39 号令',
        handling: '核减违规薪酬并追回，严格执行绩效年薪和任期激励递延',
        severity: 'HIGH'
      },
      {
        type: '工资总额类',
        symptom: '工资总额超预算清算，效益下降但人均工资增长，表外发放福利和奖金',
        basis: '《中央企业工资总额管理办法》（39号令）；企业工资总额预算管理办法',
        handling: '清算核减、追回超发部分，规范表外薪酬列支',
        severity: 'MID'
      },
      {
        type: '追索缺失类',
        symptom: '任期激励提前兑现，审计发现重大问题后未启动薪酬追索扣回',
        basis: '负责人薪酬制度改革关于追索扣回的规定；任期激励管理办法',
        handling: '建立追索扣回台账，对违规获取薪酬予以追回',
        severity: 'MID'
      },
      {
        type: '结果运用类',
        symptom: '考核结果仅用于发奖金，未与任免、评优和整改挂钩，激励约束不对称',
        basis: '40 号令考核结果运用条款；干部管理相关规定',
        handling: '强化考核结果在干部管理和改进计划中的运用',
        severity: 'LOW'
      },
      {
        type: '指标失衡类',
        symptom: '指标过多、重短期财务轻风险合规，诱发冲业绩和数据博弈',
        basis: '世界一流财务管理体系指导意见；绩效评价管理暂行办法（14号令）',
        handling: '精简指标、增加质量与风险维度，建立行业对标和差异化考核',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '考核利润调节识别模型',
        logic: '扫描年末收入占比、减值转回、费用跨期、关联交易和审计调整，对考核利润进行还原评分',
        source: '财务系统、决算审计报告、考核报送表、关联交易台账',
        hits: 5,
        amountWan: 68000
      },
      {
        name: '薪酬业绩背离预警模型',
        logic: '考核等级、利润增速与负责人薪酬、工资总额增速背离，或亏损企业薪酬增长时预警',
        source: '考核结果、薪酬台账、工资总额清算表、财务决算',
        hits: 4,
        amountWan: 8600
      },
      {
        name: '考核目标松弛度模型',
        logic: '比较考核目标、预算目标、上年实际和行业增速，目标显著偏低的企业列入复核清单',
        source: '责任书、预算系统、历史考核数据、行业数据',
        hits: 6,
        amountWan: 0
      },
      {
        name: '薪酬追索扣回跟踪模型',
        logic: '将审计、巡视、纪检发现问题与已发绩效薪酬、任期激励关联，自动计算应追索金额和期限',
        source: '审计问题台账、薪酬发放表、追责台账',
        hits: 3,
        amountWan: 5200
      }
    ],
    templates: [
      { name: '经营绩效审计工作方案', phase: '计划', required: true },
      { name: '考核目标与责任书核查表', phase: '现场', required: true },
      { name: '考核数据真实性复核底稿', phase: '现场', required: true },
      { name: '薪酬与工资总额兑现核查表', phase: '现场', required: true },
      { name: '经营绩效审计报告', phase: '报告', required: true },
      { name: '绩效整改与薪酬追索台账', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 9, findings: 30, amountWan: 76000 },
      { year: '2023', projects: 11, findings: 36, amountWan: 92000 },
      { year: '2024', projects: 12, findings: 43, amountWan: 108000 },
      { year: '2025', projects: 13, findings: 48, amountWan: 121000 },
      { year: '2026', projects: 11, findings: 39, amountWan: 96000 }
    ],
    projects: [
      {
        id: 'sp-strperf-01',
        code: 'ZX-2026-161',
        name: '2025 年度负责人经营业绩考核审计',
        org: '集团组织部、财务部及 10 家二级企业',
        leader: '方思远',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 63,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 68000,
        rectRate: 0,
        planEnd: '2026-12-10',
        teamSize: 8,
        scope: '考核目标、数据真实性、计分评级和薪酬兑现'
      },
      {
        id: 'sp-strperf-02',
        code: 'ZX-2026-162',
        name: '工资总额与负责人薪酬专项审计',
        org: '集团人力资源部',
        leader: '孟婉清',
        period: '2026-02 至 2026-06',
        status: 'REPORTING',
        progress: 87,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 12400,
        rectRate: 35,
        planEnd: '2026-09-30',
        teamSize: 6,
        scope: '工资总额清算、绩效年薪、任期激励和表外发放'
      },
      {
        id: 'sp-strperf-03',
        code: 'ZX-2026-163',
        name: '亏损企业薪酬约束执行审计',
        org: '审计部及 5 家亏损企业',
        leader: '侯明轩',
        period: '2025-10 至 2026-03',
        status: 'RECTIFYING',
        progress: 72,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 8600,
        rectRate: 50,
        planEnd: '2026-11-30',
        teamSize: 5,
        scope: '亏损企业负责人薪酬和工资总额联动、违规奖励清退'
      },
      {
        id: 'sp-strperf-04',
        code: 'ZX-2026-164',
        name: '任期激励与薪酬追索回头看',
        org: '集团人力资源部、审计部',
        leader: '秦朗',
        period: '2025-06 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 5200,
        rectRate: 100,
        planEnd: '2026-03-10',
        teamSize: 4,
        scope: '近三年离任负责人任期激励和追索扣回'
      },
      {
        id: 'sp-strperf-05',
        code: 'ZX-2026-165',
        name: '内部 KPI 体系与专项奖励审计',
        org: '集团经营管理部',
        leader: '许知意',
        period: '2026-12 至 2027-04',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-05-20',
        teamSize: 5,
        scope: 'KPI 指标体系、专项奖和超额利润分享合规性'
      }
    ],
    findings: [
      {
        id: 'sf-strperf-01',
        code: 'WT-2026-161',
        projectId: 'sp-strperf-01',
        projectName: '2025 年度负责人经营业绩考核审计',
        title: '某二级企业通过年末提前确认收入 2.8 亿元、冲回减值 1.2 亿元虚增考核利润，考核等级由 C 升为 B',
        basis: '《企业会计准则》收入与资产减值规定；《中央企业负责人经营业绩考核办法》（40号令）',
        amountWan: 40000,
        severity: 'HIGH',
        owner: '某二级企业财务部（白凯）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-strperf-02',
        code: 'WT-2026-162',
        projectId: 'sp-strperf-02',
        projectName: '工资总额与负责人薪酬专项审计',
        title: '3 家企业工资总额清算超预算 8.2%，其中 6800 万元通过外包和劳务费表外列支',
        basis: '《中央企业工资总额管理办法》（39号令）；工资总额预算管理规定',
        amountWan: 6800,
        severity: 'MID',
        owner: '集团人力资源部薪酬处（孟婉清）',
        dueDate: '2026-10-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-strperf-03',
        code: 'WT-2026-163',
        projectId: 'sp-strperf-03',
        projectName: '亏损企业薪酬约束执行审计',
        title: '两家连续亏损企业负责人绩效年薪未按办法扣减，仍发放专项奖励合计 1860 万元',
        basis: '《中央企业负责人经营业绩考核办法》（40号令）；中央企业负责人薪酬改革政策；39号令',
        amountWan: 1860,
        severity: 'HIGH',
        owner: '相关亏损企业人力资源部（高媛）',
        dueDate: '2026-11-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-strperf-04',
        code: 'WT-2026-164',
        projectId: 'sp-strperf-04',
        projectName: '任期激励与薪酬追索回头看',
        title: '某负责人离任后审计发现重大投资损失，已兑现任期激励 520 万元未启动追索',
        basis: '负责人薪酬追索扣回相关规定；任期激励管理办法',
        amountWan: 520,
        severity: 'MID',
        owner: '集团人力资源部（秦朗）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-strperf-05',
        code: 'WT-2026-165',
        projectId: 'sp-strperf-01',
        projectName: '2025 年度负责人经营业绩考核审计',
        title: '考核加分事项 12 项缺乏文件依据，考核委员会会议纪要与评分表修改痕迹不一致',
        basis: '经营业绩考核办法及考核委员会工作规则',
        amountWan: 0,
        severity: 'HIGH',
        owner: '集团考核办（方思远）',
        dueDate: '2026-10-20',
        status: 'OPEN'
      },
      {
        id: 'sf-strperf-06',
        code: 'WT-2026-166',
        projectId: 'sp-strperf-02',
        projectName: '工资总额与负责人薪酬专项审计',
        title: '负责人绩效年薪递延支付比例不足 30%，任期激励在任期考核前提前兑现',
        basis: '中央企业负责人薪酬制度改革政策；任期激励管理办法',
        amountWan: 3600,
        severity: 'MID',
        owner: '集团人力资源部（孟婉清）',
        dueDate: '2026-12-01',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-strperf-07',
        code: 'WT-2026-167',
        projectId: 'sp-strperf-03',
        projectName: '亏损企业薪酬约束执行审计',
        title: '亏损企业以“人才保留”名义违规发放津贴补贴 940 万元，未纳入工资总额管理',
        basis: '《中央企业工资总额管理办法》（39号令）；津补贴管理规定',
        amountWan: 940,
        severity: 'LOW',
        owner: '相关企业人力资源部（马丽）',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'strategy/management',
    category: 'strategy',
    name: '管理审计',
    code: 'ZX-STR-03',
    priority: 'COMMON',
    tagline: '内控流程与组织效能审计',
    summary:
      '面向组织治理、授权体系、内部控制、业务流程、制度建设和风险管理开展管理审计，评价管理体系的健全性、有效性和执行效率。重点揭示控制缺陷、流程冗余、授权失控和管理漏洞，推动管理提升与缺陷闭环整改。',
    objectives: [
      '评价公司治理、组织架构、授权审批和职责分离的合理性与有效性',
      '审计内部控制体系建设、风险评估、控制活动和缺陷整改闭环',
      '评估核心业务流程效率、制度执行一致性和跨部门协同水平',
      '检查合规管理、全面风险管理和内部审计监督的协同与覆盖面',
      '识别管理缺陷并提出可落地的流程、制度和数字化改进建议'
    ],
    scope:
      '集团总部及重点二级企业的治理与管理体系，覆盖战略、投资、采购、销售、资金、合同、人力、IT 等核心流程；以 2025—2026 年内控评价、风险评估、制度修订和审计整改资料为基础，选取高风险流程开展穿行测试和控制测试。',
    basis: [
      {
        name: '《企业内部控制基本规范》（财会〔2008〕7号）',
        clause: '内部控制目标、原则、要素、内部环境、风险评估、控制活动、信息与沟通、内部监督相关条款',
        usage: '评价内控体系设计与运行有效性'
      },
      {
        name: '《企业内部控制配套指引》（财会〔2010〕11号）',
        clause: '组织架构、发展战略、资金活动、采购业务、销售业务、资产管理、合同管理、信息系统等应用指引',
        usage: '按业务循环开展控制测试和缺陷认定'
      },
      {
        name: '《中央企业合规管理办法》（国资委令第42号）',
        clause: '合规管理职责、制度建设、风险识别、合规审查、违规问责和信息化保障条款',
        usage: '评价合规管理体系与内控、风控、法务协同'
      },
      {
        name: '《中央企业全面风险管理指引》（国资发改革〔2006〕108号）',
        clause: '风险识别、评估、策略、解决方案、监督改进和风险管理组织体系相关条款',
        usage: '检查全面风险管理机制运行'
      },
      {
        name: '《企业内部控制审计指引》（财会〔2010〕11号）',
        clause: '内部控制审计、缺陷认定、评价和报告相关要求',
        usage: '规范管理审计缺陷分级和报告口径'
      },
      {
        name: '《中华人民共和国公司法》（2023年修订）',
        clause: '三会一层职权、关联交易、内部控制和董监高勤勉义务相关条款',
        usage: '评价治理结构和授权体系'
      }
    ],
    risks: [
      {
        area: '治理授权',
        risk: '“三会一层”权责边界不清，授权手册缺失或执行不到位，越权审批和一支笔现象',
        level: 'HIGH',
        signal: '重大事项未按权限上会，授权委托书过期，审批流存在越级和逆程序',
        programCode: 'P-01',
        alert: true,
        hits: 5,
        amountWan: 0
      },
      {
        area: '控制设计',
        risk: '关键控制点缺失或设计不合理，职责未分离，制度与实际流程“两张皮”',
        level: 'HIGH',
        signal: '出纳兼管对账、采购与验收未分离，制度十年未修订且与系统流程不一致',
        programCode: 'P-02',
        alert: true,
        hits: 8,
        amountWan: 0
      },
      {
        area: '流程效率',
        risk: '审批链条长、环节冗余，跨部门流程断点多，业务办理时效低',
        level: 'MID',
        signal: '合同平均审批超 15 天，存在线下绕行和重复提交，流程周期同比上升',
        programCode: 'P-03',
        alert: false,
        hits: 12,
        amountWan: 0
      },
      {
        area: '资金控制',
        risk: '资金审批、印章网银、票据和银行账户管理存在控制缺陷',
        level: 'HIGH',
        signal: 'U 盾与密码未分人保管，银行对账由出纳完成，长期未盘点票据',
        programCode: 'P-04',
        alert: true,
        hits: 4,
        amountWan: 26000
      },
      {
        area: '采购销售',
        risk: '供应商准入、定价、验收和客户信用管理控制薄弱，存在舞弊和损失风险',
        level: 'MID',
        signal: '供应商集中且关联，客户信用额度超期未冻结，验收与采购为同一人',
        programCode: 'P-05',
        alert: false,
        hits: 7,
        amountWan: 38000
      },
      {
        area: '合同管理',
        risk: '合同评审、用印、归档和履约跟踪不规范，条款风险和纠纷高发',
        level: 'MID',
        signal: '先履行后签合同，合同台账与用印记录不一致，纠纷案件未及时报告',
        programCode: 'P-06',
        alert: false,
        hits: 9,
        amountWan: 15000
      },
      {
        area: '风险合规',
        risk: '风险评估和合规审查流于形式，三道防线职责重叠或缺失，问题整改闭环差',
        level: 'MID',
        signal: '年度风险评估无更新，重大合同未经合规审查，审计整改重复发生',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '信息控制',
        risk: '信息系统权限、主数据和接口控制薄弱，手工台账多、数据不一致',
        level: 'MID',
        signal: '离职账号未停用，共享账号普遍，财务与业务系统主数据不一致',
        programCode: 'P-08',
        alert: false,
        hits: 8,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '治理结构与授权体系审计',
        method: '检查“三会一层”议事规则、授权手册、审批权限和会议记录，穿行测试重大事项决策',
        dataSource: '治理文件、授权台账、OA 审批流、会议纪要',
        sample: '集团总部及 5 家二级企业',
        risk: '越权决策、治理失效'
      },
      {
        code: 'P-02',
        name: '内控体系设计与运行测试',
        method: '按业务循环绘制流程图和风险控制矩阵，执行穿行测试、控制测试和缺陷评价',
        dataSource: '内控手册、风险控制矩阵、制度库、测试底稿',
        sample: '资金、采购、销售、合同、投资五大循环',
        risk: '控制缺失或无效'
      },
      {
        code: 'P-03',
        name: '流程效率与组织效能评价',
        method: '采集流程时效、审批节点、退回率和线下绕行数据，开展瓶颈分析和对标',
        dataSource: 'BPM/OA 流程日志、工单系统、访谈记录',
        sample: '20 个高频核心流程',
        risk: '流程冗余、效率低下'
      },
      {
        code: 'P-04',
        name: '资金活动控制审计',
        method: '测试资金审批、印鉴网银、银行对账、票据、账户和融资担保控制',
        dataSource: '资金系统、银行对账单、印鉴台账、票据登记簿',
        sample: '全部银行账户和大额资金支付',
        risk: '资金舞弊、挪用'
      },
      {
        code: 'P-05',
        name: '采购与销售循环控制审计',
        method: '检查供应商准入、招标比价、合同验收、客户信用、发货收款和退换货控制',
        dataSource: '采购与销售系统、ERP、供应商和客户主数据',
        sample: '前 30 大供应商和客户',
        risk: '舞弊、坏账、利益输送'
      },
      {
        code: 'P-06',
        name: '合同全生命周期管理审计',
        method: '检查合同起草、评审、用印、归档、履约、变更和纠纷处理，核对合同与台账',
        dataSource: '合同系统、用印记录、档案、诉讼台账',
        sample: '金额 500 万元以上合同',
        risk: '合同风险、归档缺失'
      },
      {
        code: 'P-07',
        name: '风险合规与三道防线评价',
        method: '评价风险评估、合规审查、内控自评、内部审计和纪检监督的协同与整改闭环',
        dataSource: '风险与合规报告、审计整改台账、内控评价报告',
        sample: '集团及重点子企业',
        risk: '监督割裂、整改无效'
      },
      {
        code: 'P-08',
        name: '信息系统一般控制审计',
        method: '检查账号权限、变更发布、备份恢复、接口和主数据管理，测试关键系统控制',
        dataSource: 'IAM、运维平台、ERP 权限表、接口日志',
        sample: '财务、采购、资金、HR 系统',
        risk: '权限滥用、数据失真'
      },
      {
        code: 'P-09',
        name: '制度体系与执行一致性检查',
        method: '梳理制度立改废释，检查制度与监管要求、系统流程和实际执行的一致性',
        dataSource: '制度库、监管文件、流程文件、审计发现',
        sample: '近三年新发和修订制度',
        risk: '制度滞后、执行走样'
      },
      {
        code: 'P-10',
        name: '管理缺陷整改与提升跟踪',
        method: '建立缺陷台账，跟踪整改措施、责任人和验证证据，开展整改后评价',
        dataSource: '内控缺陷台账、整改系统、复核记录',
        sample: '全部重大和重要缺陷',
        risk: '缺陷重复发生'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '重大事项决策合规率',
        formula: '合规决策事项数 ÷ 抽查重大事项数 × 100%',
        target: '100%',
        actual: '94.0%',
        unit: '%',
        weight: 14,
        score: 91.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '关键控制有效率',
        formula: '测试有效关键控制数 ÷ 测试关键控制总数 × 100%',
        target: '≥95%',
        actual: '86.0%',
        unit: '%',
        weight: 14,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '内控缺陷整改率',
        formula: '已整改缺陷数 ÷ 应整改缺陷数 × 100%',
        target: '≥95%',
        actual: '82.5%',
        unit: '%',
        weight: 13,
        score: 81.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '合同线上评审率',
        formula: '线上评审合同数 ÷ 合同总数 × 100%',
        target: '≥95%',
        actual: '88.0%',
        unit: '%',
        weight: 13,
        score: 87.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '核心流程平均审批时长',
        formula: '核心流程平均端到端审批天数（逆向指标）',
        target: '≤7 天',
        actual: '12.6 天',
        unit: '天',
        weight: 12,
        score: 70.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '制度更新及时率',
        formula: '及时修订制度数 ÷ 应修订制度数 × 100%',
        target: '≥90%',
        actual: '76.0%',
        unit: '%',
        weight: 12,
        score: 75.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '合规审查覆盖率',
        formula: '经合规审查重大事项数 ÷ 应审查事项数 × 100%',
        target: '100%',
        actual: '92.0%',
        unit: '%',
        weight: 11,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '系统权限定期复核率',
        formula: '完成复核系统数 ÷ 应复核系统数 × 100%',
        target: '100%',
        actual: '78.0%',
        unit: '%',
        weight: 11,
        score: 77.0,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '授权治理类',
        symptom: '授权手册缺失或过期，重大事项越权审批、逆程序审批，会议决策留痕不全',
        basis: '《中华人民共和国公司法》；《企业内部控制基本规范》内部环境与控制活动要求',
        handling: '修订授权手册、固化系统审批流，追责越权行为',
        severity: 'HIGH'
      },
      {
        type: '控制缺陷类',
        symptom: '关键岗位未分离、控制活动缺失，制度与系统流程不一致，内控评价走过场',
        basis: '《企业内部控制基本规范》及配套指引；《企业内部控制审计指引》',
        handling: '补齐控制点、修订制度并在系统中固化，缺陷分级整改',
        severity: 'HIGH'
      },
      {
        type: '流程效率类',
        symptom: '审批环节冗余、线下绕行普遍，流程时效长且无量化监控',
        basis: '企业流程管理和数字化转型相关要求；管理会计应用指引',
        handling: '开展流程再造和 RPA 自动化，建立流程时效指标',
        severity: 'MID'
      },
      {
        type: '资金控制类',
        symptom: '印鉴网银未分管、银行对账不独立、票据和账户管理混乱',
        basis: '《企业内部控制应用指引第6号——资金活动》；支付结算制度',
        handling: '立即整改不相容岗位分离，开展账户和票据专项盘点',
        severity: 'HIGH'
      },
      {
        type: '采购销售类',
        symptom: '供应商准入和客户信用控制失效，验收与采购不分离，关联交易未审批',
        basis: '《企业内部控制应用指引第7号——采购业务》《第9号——销售业务》',
        handling: '完善准入、信用和验收控制，核查利益输送线索',
        severity: 'MID'
      },
      {
        type: '合同管理类',
        symptom: '先履行后签约、合同评审形式化、用印和归档不一致，履约纠纷高发',
        basis: '《企业内部控制应用指引第16号——合同管理》；《中华人民共和国民法典》合同编',
        handling: '推行合同全生命周期系统管理，落实评审和用印控制',
        severity: 'MID'
      },
      {
        type: '风险合规类',
        symptom: '风险评估和合规审查未常态化，三道防线协同不足，整改重复发生',
        basis: '《中央企业合规管理办法》（42号令）；全面风险管理指引',
        handling: '建立风险合规内控一体化机制和整改闭环',
        severity: 'MID'
      },
      {
        type: '信息控制类',
        symptom: '共享账号、离职权限未回收、主数据不一致，系统控制依赖人工',
        basis: '《企业内部控制应用指引第18号——信息系统》；网络安全和数据合规要求',
        handling: '开展权限复核和主数据治理，强化系统自动控制',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '授权审批异常识别模型',
        logic: '识别越权金额、逆程序、越级审批、同一账号多人使用和集中审批等异常并评分',
        source: 'OA/BPM 审批日志、授权手册、组织架构',
        hits: 5,
        amountWan: 0
      },
      {
        name: '流程时效瓶颈分析模型',
        logic: '按节点统计停留时长、退回率和绕行率，自动定位平均时长 Top10 瓶颈流程',
        source: 'BPM 流程日志、工单系统、OA',
        hits: 12,
        amountWan: 0
      },
      {
        name: '资金不相容岗位与印鉴异常模型',
        logic: '比对岗位、U 盾、印鉴保管人和对账人，识别未分离组合及异常支付时段、对手方',
        source: 'HR 系统、资金系统、印鉴台账、银行流水',
        hits: 4,
        amountWan: 26000
      },
      {
        name: '合同与用印一致性校验模型',
        logic: '核对合同系统、用印记录、归档编号和付款信息，识别先签后批、无合同付款和版本不一致',
        source: '合同系统、用印系统、财务付款系统、档案系统',
        hits: 9,
        amountWan: 15000
      }
    ],
    templates: [
      { name: '管理审计工作方案', phase: '计划', required: true },
      { name: '流程风险控制矩阵与穿行测试底稿', phase: '现场', required: true },
      { name: '授权审批与治理结构核查表', phase: '现场', required: true },
      { name: '资金/采购/合同循环控制测试表', phase: '现场', required: true },
      { name: '管理审计报告与缺陷认定表', phase: '报告', required: true },
      { name: '管理缺陷整改跟踪台账', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 7, findings: 38, amountWan: 42000 },
      { year: '2023', projects: 9, findings: 45, amountWan: 51000 },
      { year: '2024', projects: 10, findings: 52, amountWan: 63000 },
      { year: '2025', projects: 11, findings: 57, amountWan: 71000 },
      { year: '2026', projects: 10, findings: 49, amountWan: 58000 }
    ],
    projects: [
      {
        id: 'sp-mgmt-01',
        code: 'ZX-2026-171',
        name: '集团总部授权体系与内控有效性审计',
        org: '集团审计部、董事会办公室',
        leader: '程立雪',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 58,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 26000,
        rectRate: 0,
        planEnd: '2026-12-15',
        teamSize: 7,
        scope: '总部授权、三会一层、资金与采购循环控制测试'
      },
      {
        id: 'sp-mgmt-02',
        code: 'ZX-2026-172',
        name: '核心业务流程效率专项管理审计',
        org: '集团运营管理部',
        leader: '白展堂',
        period: '2026-01 至 2026-05',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'MID',
        findings: 12,
        amountWan: 0,
        rectRate: 30,
        planEnd: '2026-09-25',
        teamSize: 6,
        scope: '20 个高频流程时效、瓶颈与数字化改进'
      },
      {
        id: 'sp-mgmt-03',
        code: 'ZX-2026-173',
        name: '二级企业合同与采购管理审计',
        org: '华东、华南两家二级企业',
        leader: '佟湘玉',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 76,
        riskLevel: 'MID',
        findings: 9,
        amountWan: 53000,
        rectRate: 61,
        planEnd: '2026-11-30',
        teamSize: 5,
        scope: '合同全生命周期、供应商准入和采购验收控制'
      },
      {
        id: 'sp-mgmt-04',
        code: 'ZX-2026-174',
        name: '内控缺陷整改回头看',
        org: '集团审计部',
        leader: '郭芙蓉',
        period: '2025-05 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 6,
        amountWan: 15000,
        rectRate: 100,
        planEnd: '2026-02-28',
        teamSize: 4,
        scope: '近三年内控重大缺陷整改验证'
      },
      {
        id: 'sp-mgmt-05',
        code: 'ZX-2026-175',
        name: '信息系统一般控制与权限审计',
        org: '集团数字化中心',
        leader: '吕秀才',
        period: '2026-12 至 2027-04',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 5,
        scope: '财务、资金、采购系统权限与主数据控制'
      }
    ],
    findings: [
      {
        id: 'sf-mgmt-01',
        code: 'WT-2026-171',
        projectId: 'sp-mgmt-01',
        projectName: '集团总部授权体系与内控有效性审计',
        title: '授权手册中 12 类事项权限与最新“三重一大”制度不一致，3 笔超权限资金支付未上会',
        basis: '《企业内部控制基本规范》控制活动要求；《中华人民共和国公司法》；“三重一大”决策制度',
        amountWan: 26000,
        severity: 'HIGH',
        owner: '集团董事会办公室（程立雪）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-mgmt-02',
        code: 'WT-2026-172',
        projectId: 'sp-mgmt-02',
        projectName: '核心业务流程效率专项管理审计',
        title: '合同审批平均时长 12.6 天，其中法务和财务节点平均停留 4.8 天，存在线下绕行',
        basis: '企业流程管理与数字化转型相关要求',
        amountWan: 0,
        severity: 'MID',
        owner: '集团运营管理部流程处（白展堂）',
        dueDate: '2026-10-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-mgmt-03',
        code: 'WT-2026-173',
        projectId: 'sp-mgmt-03',
        projectName: '二级企业合同与采购管理审计',
        title: '抽查 60 份合同中 11 份先履行后签批，4 份合同用印版本与评审版本不一致',
        basis: '《企业内部控制应用指引第16号——合同管理》；《中华人民共和国民法典》',
        amountWan: 15000,
        severity: 'MID',
        owner: '华东公司法务合同部（佟湘玉）',
        dueDate: '2026-11-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-mgmt-04',
        code: 'WT-2026-174',
        projectId: 'sp-mgmt-04',
        projectName: '内控缺陷整改回头看',
        title: '出纳兼管银行存款余额调节表的控制缺陷整改后仍有 2 家企业未分离岗位',
        basis: '《企业内部控制应用指引第6号——资金活动》',
        amountWan: 0,
        severity: 'HIGH',
        owner: '相关企业财务部（郭芙蓉）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-mgmt-05',
        code: 'WT-2026-175',
        projectId: 'sp-mgmt-01',
        projectName: '集团总部授权体系与内控有效性审计',
        title: '网银 U 盾与密码由同一人保管，银行对账单由出纳领取并编制余额调节表',
        basis: '《企业内部控制应用指引第6号——资金活动》；支付结算内部控制要求',
        amountWan: 26000,
        severity: 'HIGH',
        owner: '集团资金中心（钱掌柜）',
        dueDate: '2026-10-20',
        status: 'OPEN'
      },
      {
        id: 'sf-mgmt-06',
        code: 'WT-2026-176',
        projectId: 'sp-mgmt-03',
        projectName: '二级企业合同与采购管理审计',
        title: '前 30 大供应商中 5 家成立时间不足一年即中标，验收与采购岗位未分离',
        basis: '《企业内部控制应用指引第7号——采购业务》；招投标相关法规',
        amountWan: 38000,
        severity: 'MID',
        owner: '华南公司采购部（李大嘴）',
        dueDate: '2026-12-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-mgmt-07',
        code: 'WT-2026-177',
        projectId: 'sp-mgmt-02',
        projectName: '核心业务流程效率专项管理审计',
        title: '20 个高频流程中 6 个仍依赖纸质签批，流程数据无法量化监控',
        basis: '企业数字化转型与流程管理要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '集团数字化中心（吕秀才）',
        dueDate: '2027-01-31',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'strategy/diagnosis',
    category: 'strategy',
    name: '战略诊断',
    code: 'ZX-STR-04',
    priority: 'COMMON',
    tagline: '四维经营诊断与根因改进',
    summary:
      '运用财务、客户、运营、成长四维指标体系和行业对标，对企业经营状态进行系统性诊断，定位深层次问题与根因。诊断结果形成改进建议清单并跟踪闭环，为战略调整、管理提升和资源配置提供决策支持。',
    objectives: [
      '构建财务、客户、运营、成长四维诊断指标体系并开展量化评分',
      '通过行业对标和趋势分析识别经营短板、风险点和改善机会',
      '运用根因分析方法区分表象问题与机制性、结构性原因',
      '形成可执行的改进建议、责任分工和优先级排序',
      '跟踪诊断建议落地效果，建立“诊断—改进—复评”闭环'
    ],
    scope:
      '集团及主要二级企业、业务板块和重点子公司，覆盖 2023—2026 年经营数据、客户与市场数据、运营指标和创新投入；以年度综合诊断和专项诊断（亏损、现金流、客户流失、产能利用）为主，延伸访谈管理层和一线团队。',
    basis: [
      {
        name: '《关于中央企业加快建设世界一流财务管理体系的指导意见》（国资发评价规〔2022〕23号）',
        clause: '财务数据治理、经营分析、价值创造、风险预警和数字化管控相关要求',
        usage: '构建财务诊断维度和预警阈值'
      },
      {
        name: '《中央企业综合绩效评价管理暂行办法》（国资委令第14号）',
        clause: '盈利能力、资产质量、债务风险、经营增长四类评价指标与权重',
        usage: '校准财务维度诊断指标和评分标准'
      },
      {
        name: '《企业内部控制基本规范》及配套指引（财会〔2008〕7号、财会〔2010〕11号）',
        clause: '内部环境、风险评估、控制活动和信息沟通相关要求',
        usage: '诊断运营与管理维度的控制短板'
      },
      {
        name: '《中央企业发展战略和规划管理办法》（国资委令第10号）',
        clause: '规划实施评估、中期评估和动态调整相关条款',
        usage: '将诊断结果用于战略评估和调整'
      },
      {
        name: '平衡计分卡与战略地图管理方法（卡普兰、诺顿）',
        clause: '财务、客户、内部流程、学习与成长四维因果关系框架',
        usage: '搭建四维诊断模型和战略因果分析'
      },
      {
        name: '企业经营分析与对标管理相关制度',
        clause: '经营分析会、行业对标、问题清单和改进跟踪相关章节（以集团现行制度为准）',
        usage: '规范诊断流程、报告和闭环管理'
      }
    ],
    risks: [
      {
        area: '诊断方法',
        risk: '指标体系堆砌、权重主观，诊断停留在数据罗列，缺乏根因分析和因果验证',
        level: 'MID',
        signal: '报告只有指标对比无原因分析，建议笼统不可执行，诊断评分与实际经营明显背离',
        programCode: 'P-01',
        alert: false,
        hits: 4,
        amountWan: 0
      },
      {
        area: '财务维度',
        risk: '盈利能力下滑、现金流紧张、债务结构脆弱，财务风险向经营风险传导',
        level: 'HIGH',
        signal: '毛利率连续下滑、经营现金流为负、资产负债率超管控线、短债占比过高',
        programCode: 'P-02',
        alert: true,
        hits: 7,
        amountWan: 148000
      },
      {
        area: '客户维度',
        risk: '客户集中度高、满意度下降、流失率上升，市场份额和品牌竞争力弱化',
        level: 'HIGH',
        signal: '前五大客户收入占比超 50%，核心客户流失，投诉率上升且回款周期拉长',
        programCode: 'P-03',
        alert: true,
        hits: 5,
        amountWan: 62000
      },
      {
        area: '运营维度',
        risk: '产能利用率低、交付周期长、库存周转慢、质量成本高，运营效率落后标杆',
        level: 'MID',
        signal: '产能利用率低于 70%，存货周转天数上升，一次合格率下降，订单交付及时率低',
        programCode: 'P-04',
        alert: false,
        hits: 8,
        amountWan: 45000
      },
      {
        area: '成长维度',
        risk: '研发投入不足、人才流失、数字化能力弱，增长后劲不足',
        level: 'MID',
        signal: '研发强度低于行业均值，关键岗位离职率高，数字化项目延期率高',
        programCode: 'P-05',
        alert: false,
        hits: 6,
        amountWan: 18000
      },
      {
        area: '数据质量',
        risk: '诊断数据口径不一、主数据缺失，业务与财务数据不一致，影响结论可靠性',
        level: 'MID',
        signal: '同一指标多系统数值不同，手工台账占比高，数据获取依赖临时报送',
        programCode: 'P-06',
        alert: false,
        hits: 9,
        amountWan: 0
      },
      {
        area: '改进闭环',
        risk: '诊断建议未分解到责任人和计划，整改无跟踪、无复评，诊断报告束之高阁',
        level: 'HIGH',
        signal: '建议清单无责任部门和时限，上年诊断问题重复出现，复评率低',
        programCode: 'P-07',
        alert: true,
        hits: 6,
        amountWan: 0
      },
      {
        area: '战略协同',
        risk: '诊断发现与战略调整、预算配置和考核导向脱节，改进资源不到位',
        level: 'LOW',
        signal: '改进项目未纳入预算和绩效，战略复盘未引用诊断结论',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '四维诊断指标体系构建与评分',
        method: '按财务、客户、运营、成长四维建立指标库、权重、阈值和评分模型，统一数据口径',
        dataSource: '绩效指标库、财务系统、业务系统、行业标准值',
        sample: '全部诊断对象',
        risk: '方法不科学、评分失真'
      },
      {
        code: 'P-02',
        name: '财务健康度与盈利质量诊断',
        method: '分析盈利、现金流、偿债、营运和成长能力，开展杜邦分析、压力测试和同行业对标',
        dataSource: '财务报表、管理报表、征信数据、行业年报',
        sample: '全部二级企业及重点子公司',
        risk: '财务风险识别不足'
      },
      {
        code: 'P-03',
        name: '客户与市场竞争力诊断',
        method: '分析客户结构、满意度、留存率、市场份额、价格与回款，开展客户访谈和 NPS 分析',
        dataSource: 'CRM、销售系统、客户问卷、市场研究报告',
        sample: '前 50 大客户及主要产品线',
        risk: '客户流失、市场弱化'
      },
      {
        code: 'P-04',
        name: '运营效率与供应链诊断',
        method: '分析产能、交付、库存、质量、采购和物流指标，绘制价值流并识别浪费和瓶颈',
        dataSource: 'ERP/MES、WMS、质量系统、采购系统',
        sample: '主要生产基地和供应链环节',
        risk: '效率低、成本高'
      },
      {
        code: 'P-05',
        name: '成长能力与创新人才诊断',
        method: '评价研发投入产出、专利成果、人才结构、关键岗位稳定和数字化成熟度',
        dataSource: '研发台账、HR 系统、IT 资产与项目数据',
        sample: '科技型企业和重点板块',
        risk: '增长后劲不足'
      },
      {
        code: 'P-06',
        name: '诊断数据质量与口径治理',
        method: '核对业财数据一致性，检查主数据、指标定义和报送流程，评估数据可用性',
        dataSource: '数据中台、财务与业务系统、指标字典',
        sample: '诊断涉及的全部核心指标',
        risk: '数据失真、结论不可靠'
      },
      {
        code: 'P-07',
        name: '根因分析与改进建议评审',
        method: '运用 5Why、鱼骨图和因果链分析定位根因，组织管理层评审建议的可行性和优先级',
        dataSource: '诊断底稿、访谈记录、经营分析会纪要',
        sample: '全部重大问题',
        risk: '建议空泛、无法落地'
      },
      {
        code: 'P-08',
        name: '改进清单跟踪与复评',
        method: '将建议转为改进项目，明确责任人、里程碑和验收标准，按季度跟踪并在下年度复评',
        dataSource: '改进台账、项目管理系统、绩效系统',
        sample: '全部诊断改进事项',
        risk: '闭环缺失、问题重复'
      },
      {
        code: 'P-09',
        name: '行业对标与标杆管理',
        method: '选取国内外标杆企业，对比关键指标和管理实践，形成差距清单和追赶路线',
        dataSource: '上市公司年报、行业协会、第三方研究',
        sample: '主要业务板块',
        risk: '缺乏外部参照'
      },
      {
        code: 'P-10',
        name: '诊断报告与战略复盘衔接',
        method: '将诊断结论纳入战略评估、预算编制和考核指标修订，跟踪资源配置调整',
        dataSource: '诊断报告、战略评估报告、预算与考核文件',
        sample: '年度综合诊断对象',
        risk: '诊断与管理决策脱节'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '四维诊断覆盖率',
        formula: '完成四维诊断企业数 ÷ 应诊断企业数 × 100%',
        target: '100%',
        actual: '92.0%',
        unit: '%',
        weight: 14,
        score: 90.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '财务健康度平均得分',
        formula: '财务维度加权评分（百分制）',
        target: '≥80 分',
        actual: '72.5 分',
        unit: '分',
        weight: 14,
        score: 72.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '核心客户留存率',
        formula: '期末留存核心客户数 ÷ 期初核心客户数 × 100%',
        target: '≥92%',
        actual: '84.0%',
        unit: '%',
        weight: 13,
        score: 80.0,
        level: 'B',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '产能利用率',
        formula: '实际产量 ÷ 设计产能 × 100%',
        target: '≥80%',
        actual: '68.5%',
        unit: '%',
        weight: 13,
        score: 70.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '存货周转天数',
        formula: '平均存货 ÷ 营业成本 × 360（逆向指标）',
        target: '≤90 天',
        actual: '118 天',
        unit: '天',
        weight: 12,
        score: 68.5,
        level: 'D',
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '研发投入强度',
        formula: '研发费用 ÷ 营业收入 × 100%',
        target: '≥3.5%',
        actual: '2.6%',
        unit: '%',
        weight: 12,
        score: 74.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '诊断建议落地率',
        formula: '已落地建议数 ÷ 诊断建议总数 × 100%',
        target: '≥85%',
        actual: '66.0%',
        unit: '%',
        weight: 11,
        score: 67.5,
        level: 'D',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '诊断问题复评改善率',
        formula: '复评改善问题数 ÷ 上年诊断问题数 × 100%',
        target: '≥80%',
        actual: '71.0%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '诊断方法类',
        symptom: '指标堆砌、权重主观，缺少根因分析和行业对标，建议空泛不可执行',
        basis: '企业经营分析与对标管理制度；平衡计分卡方法；世界一流财务体系指导意见',
        handling: '统一诊断模型和评分标准，强化根因验证和建议评审',
        severity: 'MID'
      },
      {
        type: '财务健康类',
        symptom: '毛利率和现金流下滑、债务结构短期化、减值压力大，财务风险传导至经营',
        basis: '《中央企业综合绩效评价管理暂行办法》（14号令）；企业财务风险管理制度',
        handling: '制定现金流和债务风险化解方案，优化资本结构，纳入重点监控',
        severity: 'HIGH'
      },
      {
        type: '客户市场类',
        symptom: '客户集中度过高、核心客户流失、满意度下降，应收账款回款变慢',
        basis: '《企业内部控制应用指引第9号——销售业务》；客户信用管理规定',
        handling: '实施客户多元化和留存计划，强化信用额度和回款考核',
        severity: 'HIGH'
      },
      {
        type: '运营效率类',
        symptom: '产能闲置、库存高企、交付延迟、质量成本上升，运营指标落后标杆',
        basis: '《企业内部控制应用指引》采购、资产管理和生产相关指引；精益管理要求',
        handling: '开展价值流改善和供应链协同，设定运营提升专项',
        severity: 'MID'
      },
      {
        type: '成长创新类',
        symptom: '研发强度低、成果转化少、关键人才流失、数字化能力不足',
        basis: '创新驱动发展和世界一流企业建设相关要求；企业研发与人才管理制度',
        handling: '加大研发和人才投入，完善创新激励和数字化路线图',
        severity: 'MID'
      },
      {
        type: '数据质量类',
        symptom: '业财数据不一致、指标口径不统一，诊断依赖临时报送',
        basis: '世界一流财务管理体系指导意见关于财务数字化和数据治理要求',
        handling: '建设指标字典和数据中台，统一主数据和报送口径',
        severity: 'MID'
      },
      {
        type: '改进闭环类',
        symptom: '建议无责任人、无时限、无验收，上年问题重复出现',
        basis: '企业经营分析和审计整改闭环管理制度',
        handling: '改进事项项目化管理，季度跟踪、年度复评并纳入考核',
        severity: 'HIGH'
      },
      {
        type: '战略协同类',
        symptom: '诊断结论未用于战略调整、预算配置和考核修订',
        basis: '《中央企业发展战略和规划管理办法》（10号令）评估条款',
        handling: '建立诊断—战略—预算—考核联动机制',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '四维经营健康度评分模型',
        logic: '按财务、客户、运营、成长四维指标加权评分，结合行业分位值输出红黄绿健康等级和短板雷达图',
        source: '财务系统、CRM、ERP/MES、HR 与研发系统、行业对标库',
        hits: 12,
        amountWan: 0
      },
      {
        name: '现金流与债务风险预警模型',
        logic: '经营现金流/流动负债 < 0.1、短债占比 > 60%、货币资金/短期债务 < 0.5 时分级预警',
        source: '财务系统、资金系统、征信报告',
        hits: 7,
        amountWan: 148000
      },
      {
        name: '客户流失与信用风险模型',
        logic: '核心客户采购额同比下降 > 20%、投诉增加、逾期账款超信用期时输出流失和坏账风险评分',
        source: 'CRM、销售系统、应收台账、客户投诉系统',
        hits: 5,
        amountWan: 62000
      },
      {
        name: '运营效率瓶颈诊断模型',
        logic: '整合产能利用率、周转天数、交付及时率、一次合格率，识别瓶颈工序和库存积压节点',
        source: 'MES、WMS、ERP、质量系统',
        hits: 8,
        amountWan: 45000
      }
    ],
    templates: [
      { name: '战略诊断工作方案与指标口径表', phase: '计划', required: true },
      { name: '四维诊断数据采集与对标底稿', phase: '现场', required: true },
      { name: '根因分析与访谈记录模板', phase: '现场', required: true },
      { name: '诊断报告（含改进建议清单）', phase: '报告', required: true },
      { name: '改进建议项目化跟踪台账', phase: '整改', required: true },
      { name: '年度诊断复评报告模板', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 6, findings: 24, amountWan: 58000 },
      { year: '2023', projects: 8, findings: 31, amountWan: 74000 },
      { year: '2024', projects: 9, findings: 36, amountWan: 92000 },
      { year: '2025', projects: 10, findings: 40, amountWan: 105000 },
      { year: '2026', projects: 9, findings: 35, amountWan: 88000 }
    ],
    projects: [
      {
        id: 'sp-diag-01',
        code: 'ZX-2026-181',
        name: '集团二级企业年度综合经营诊断',
        org: '集团经营管理部、审计部',
        leader: '欧阳明',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 64,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 148000,
        rectRate: 0,
        planEnd: '2026-12-20',
        teamSize: 8,
        scope: '10 家二级企业四维诊断、对标和改进清单'
      },
      {
        id: 'sp-diag-02',
        code: 'ZX-2026-182',
        name: '装备制造板块客户与市场专项诊断',
        org: '装备制造板块',
        leader: '司马南',
        period: '2026-01 至 2026-05',
        status: 'REPORTING',
        progress: 89,
        riskLevel: 'HIGH',
        findings: 5,
        amountWan: 62000,
        rectRate: 25,
        planEnd: '2026-09-30',
        teamSize: 5,
        scope: '核心客户流失、集中度、满意度与回款诊断'
      },
      {
        id: 'sp-diag-03',
        code: 'ZX-2026-183',
        name: '华东工厂运营效率与库存诊断',
        org: '华东制造基地',
        leader: '诸葛瑾',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 74,
        riskLevel: 'MID',
        findings: 8,
        amountWan: 45000,
        rectRate: 58,
        planEnd: '2026-11-30',
        teamSize: 6,
        scope: '产能、交付、库存、质量和供应链瓶颈'
      },
      {
        id: 'sp-diag-04',
        code: 'ZX-2026-184',
        name: '科技企业成长能力诊断回头看',
        org: '集团科技部',
        leader: '上官婉',
        period: '2025-05 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 4,
        amountWan: 18000,
        rectRate: 100,
        planEnd: '2026-02-28',
        teamSize: 4,
        scope: '研发投入、人才和数字化成熟度改进复评'
      },
      {
        id: 'sp-diag-05',
        code: 'ZX-2026-185',
        name: '亏损企业现金流与债务专项诊断',
        org: '集团财务部',
        leader: '夏侯渊',
        period: '2026-12 至 2027-04',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 148000,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 6,
        scope: '高负债亏损企业现金流、债务结构和风险化解'
      }
    ],
    findings: [
      {
        id: 'sf-diag-01',
        code: 'WT-2026-181',
        projectId: 'sp-diag-01',
        projectName: '集团二级企业年度综合经营诊断',
        title: '3 家企业财务健康度低于 70 分，其中 1 家经营现金流连续两年为负、短债占比 68%',
        basis: '《中央企业综合绩效评价管理暂行办法》（14号令）；世界一流财务管理体系指导意见',
        amountWan: 148000,
        severity: 'HIGH',
        owner: '相关企业财务部（欧阳明）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-diag-02',
        code: 'WT-2026-182',
        projectId: 'sp-diag-02',
        projectName: '装备制造板块客户与市场专项诊断',
        title: '前五大客户收入占比 58%，两家核心客户采购额同比下降 26%，客户留存率降至 84%',
        basis: '《企业内部控制应用指引第9号——销售业务》；客户信用与市场管理要求',
        amountWan: 62000,
        severity: 'HIGH',
        owner: '装备板块营销中心（司马南）',
        dueDate: '2026-10-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-diag-03',
        code: 'WT-2026-183',
        projectId: 'sp-diag-03',
        projectName: '华东工厂运营效率与库存诊断',
        title: '存货周转天数 118 天、高于标杆 42 天，两个瓶颈工序导致订单交付及时率仅 76%',
        basis: '精益管理与供应链运营相关制度；《企业内部控制应用指引第8号——资产管理》',
        amountWan: 45000,
        severity: 'MID',
        owner: '华东工厂运营部（诸葛瑾）',
        dueDate: '2026-11-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-diag-04',
        code: 'WT-2026-184',
        projectId: 'sp-diag-04',
        projectName: '科技企业成长能力诊断回头看',
        title: '研发强度 2.6% 低于行业均值 3.5%，关键算法岗位离职率 18%，成果转化项目不足',
        basis: '创新驱动发展相关政策；企业研发与人才管理制度',
        amountWan: 18000,
        severity: 'MID',
        owner: '科技公司科技部（上官婉）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-diag-05',
        code: 'WT-2026-185',
        projectId: 'sp-diag-01',
        projectName: '集团二级企业年度综合经营诊断',
        title: '诊断建议 42 项中仅 28 项明确责任人和时限，建议落地率 66%，缺少季度跟踪机制',
        basis: '企业经营分析与审计整改闭环管理制度',
        amountWan: 0,
        severity: 'HIGH',
        owner: '集团经营管理部（欧阳明）',
        dueDate: '2026-10-15',
        status: 'OPEN'
      },
      {
        id: 'sf-diag-06',
        code: 'WT-2026-186',
        projectId: 'sp-diag-02',
        projectName: '装备制造板块客户与市场专项诊断',
        title: '客户投诉率同比上升 35%，质量问题响应平均时长 9 天，回款逾期金额增加 1.2 亿元',
        basis: '销售业务内控指引；客户服务与信用管理制度',
        amountWan: 12000,
        severity: 'MID',
        owner: '装备板块客服中心（东方白）',
        dueDate: '2026-12-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-diag-07',
        code: 'WT-2026-187',
        projectId: 'sp-diag-03',
        projectName: '华东工厂运营效率与库存诊断',
        title: '诊断发现业财库存口径差异 3200 万元，主数据未统一，影响经营分析准确性',
        basis: '世界一流财务管理体系指导意见关于数据治理要求；企业主数据管理办法',
        amountWan: 3200,
        severity: 'LOW',
        owner: '华东工厂信息部（令狐冲）',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/overseas',
    category: 'global',
    name: '境外审计',
    code: 'ZX-GLB-01',
    priority: 'CORE',
    tagline: '境外机构财务合规与资产安全审计',
    summary:
      '对境外子企业、分支机构、项目部和对外承包工程开展财务收支、资金税务、采购分包、合规经营和资产安全审计。重点揭示境外资金挪用、税务风险、制裁合规、资料缺失和外派人员管理问题，强化境外国有资产监督。',
    objectives: [
      '审计境外机构财务收支、会计核算、资金管理和税务申报的真实合规性',
      '检查境外投资、工程承包、采购分包、合同履约和回款风险管控',
      '评价反商业贿赂、制裁与出口管制、数据合规等合规体系运行',
      '核查境外资产产权、账户、印章、单证和外派人员安全管理',
      '推动境外审计资料归集、问题整改和境内外审计协同闭环'
    ],
    scope:
      '集团及二级企业在境外设立的子公司、分公司、代表处、项目部和对外承包工程项目，覆盖 2024—2026 年财务报表、资金流水、纳税申报、合同台账、合规检查和安全事件；重点覆盖“一带一路”重点国别、投资额大、亏损或高风险地区机构。',
    basis: [
      {
        name: '《企业境外投资管理办法》（国家发展改革委令第11号）',
        clause: '境外投资核准/备案、敏感类项目、投资实施、监测报告和违规责任相关条款',
        usage: '核查境外投资决策、核准备案和事中事后报告合规性'
      },
      {
        name: '《中央企业境外投资监督管理办法》（国资委令第35号）',
        clause: '境外投资监管、风险管控、产权管理、境外审计、责任追究和报告制度相关条款',
        usage: '评价境外投资监督、境外审计覆盖和资产保值增值'
      },
      {
        name: '《对外承包工程管理条例》（国务院令第527号修订）',
        clause: '对外承包工程资格、投标、合同、质量安全、人员管理和境外安全相关条款',
        usage: '审计境外工程承包项目履约、分包和安全管理'
      },
      {
        name: '《境外中资企业机构和人员安全管理规定》（商合发〔2010〕313号）',
        clause: '境外安全风险防范、应急预案、人员培训、安保投入和事件报告相关条款',
        usage: '检查境外机构和人员安全管理及应急演练'
      },
      {
        name: '《联合国反腐败公约》及中央企业境外合规经营指引',
        clause: '反贿赂、反不正当竞争、账簿记录、内控和举报保护相关要求（含各国反商业贿赂法）',
        usage: '评价境外反商业贿赂合规和第三方尽调'
      },
      {
        name: '《中华人民共和国外汇管理条例》及跨境资金管理规定',
        clause: '经常项目与资本项目外汇收支、跨境担保、境外账户和资金回流相关条款',
        usage: '核查境外资金往来、结售汇和跨境担保合规'
      }
    ],
    risks: [
      {
        area: '境外资金',
        risk: '境外账户和资金管理失控，存在挪用、体外循环、私设账户和大额现金交易',
        level: 'HIGH',
        signal: '境外账户未纳入集团资金系统，大额对私付款、现金存取频繁，银行对账由同一人完成',
        programCode: 'P-01',
        alert: true,
        hits: 5,
        amountWan: 86000
      },
      {
        area: '税务合规',
        risk: '境外税务申报不实、转让定价不合规，面临补税、罚款和双重征税风险',
        level: 'HIGH',
        signal: '当地税率与集团税负差异大，关联交易定价文档缺失，长期亏损仍持续经营',
        programCode: 'P-02',
        alert: true,
        hits: 4,
        amountWan: 32000
      },
      {
        area: '合规制裁',
        risk: '违反反商业贿赂、制裁与出口管制、数据跨境和当地劳动法，面临罚款和声誉风险',
        level: 'HIGH',
        signal: '第三方代理商佣金异常、交易对手在制裁名单，合规培训和尽调记录缺失',
        programCode: 'P-03',
        alert: true,
        hits: 3,
        amountWan: 28000
      },
      {
        area: '工程承包',
        risk: '境外项目低价中标、分包管理薄弱、变更索赔和回款失控，形成亏损和坏账',
        level: 'MID',
        signal: '项目毛利率为负，分包商关联且无招标，业主回款逾期，索赔证据不足',
        programCode: 'P-04',
        alert: false,
        hits: 6,
        amountWan: 124000
      },
      {
        area: '资产产权',
        risk: '境外资产产权登记不全，土地、设备和股权代持，印章证照和单证管理混乱',
        level: 'MID',
        signal: '境外资产未在产权登记系统登记，存在个人代持，印章由当地雇员保管',
        programCode: 'P-05',
        alert: false,
        hits: 4,
        amountWan: 57000
      },
      {
        area: '资料归集',
        risk: '境外审计资料不完整、取数困难，凭证合同和纳税资料无法及时归集',
        level: 'MID',
        signal: '审计资料提交率低于 70%，电子档案缺失，现场审计受签证和安全限制',
        programCode: 'P-06',
        alert: false,
        hits: 8,
        amountWan: 0
      },
      {
        area: '安全人员',
        risk: '境外安全预案和安保投入不足，外派人员签证、社保和薪酬管理不规范',
        level: 'MID',
        signal: '高风险国别无应急预案，安保费用未列支，外派人员未经安全培训',
        programCode: 'P-07',
        alert: false,
        hits: 5,
        amountWan: 6800
      },
      {
        area: '汇率与融资',
        risk: '外币敞口未对冲，汇率剧烈波动侵蚀利润，境外融资和担保结构复杂',
        level: 'LOW',
        signal: '外币应收和负债期限错配，未开展套期保值，跨境担保未登记',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 41000
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '境外资金与账户管理审计',
        method: '核对境外账户清单、银行流水、资金归集和支付审批，穿行测试大额付款和现金交易',
        dataSource: '资金系统、境外银行对账单、OA 审批、银行函证',
        sample: '全部境外账户，大额支付全查',
        risk: '资金挪用、体外循环'
      },
      {
        code: 'P-02',
        name: '境外税务与转让定价审计',
        method: '复核纳税申报、税收优惠、代扣代缴、关联交易定价和税务争议，评估税务风险敞口',
        dataSource: '境外纳税申报表、审计报告、转让定价文档、税务顾问意见',
        sample: '全部境外法人机构',
        risk: '补税罚款、转让定价调整'
      },
      {
        code: 'P-03',
        name: '反贿赂制裁与合规审计',
        method: '检查第三方尽调、佣金代理费、礼品招待、制裁名单筛查、出口管制和合规培训',
        dataSource: '合规系统、第三方库、制裁名单库、合同与付款凭证',
        sample: '高风险国别和代理商全查',
        risk: '贿赂、制裁违规'
      },
      {
        code: 'P-04',
        name: '境外工程承包与回款审计',
        method: '审查投标报价、合同条款、分包采购、变更索赔、工程结算和业主回款',
        dataSource: '项目台账、工程合同、分包合同、结算与回款记录',
        sample: '合同额 5000 万元以上项目',
        risk: '项目亏损、坏账'
      },
      {
        code: 'P-05',
        name: '境外资产产权与印章单证检查',
        method: '核对产权登记、土地房产权属、设备资产、股权代持、印章证照和提单信用证管理',
        dataSource: '产权登记系统、境外权属证明、印章台账、单证档案',
        sample: '全部境外机构',
        risk: '产权不清、资产流失'
      },
      {
        code: 'P-06',
        name: '境外审计资料归集与数字化审计',
        method: '建立资料清单和提交率考核，远程调取财务业务数据，验证电子档案完整性',
        dataSource: '审计资料平台、境外 ERP、档案系统',
        sample: '全部被审计机构',
        risk: '审计证据不足'
      },
      {
        code: 'P-07',
        name: '境外安全与外派人员审计',
        method: '检查安全风险评估、应急预案、安保投入、培训演练、签证用工和人员薪酬',
        dataSource: '安全管理台账、HR 系统、安保合同、应急演练记录',
        sample: '高风险国别机构',
        risk: '安全事件、用工违规'
      },
      {
        code: 'P-08',
        name: '汇率敞口与跨境融资担保审计',
        method: '分析外币敞口、套保安排、境外融资、跨境担保和资金回流，核查外汇登记',
        dataSource: '资金系统、衍生品台账、外汇登记、担保合同',
        sample: '外币敞口较大机构',
        risk: '汇率损失、违规担保'
      },
      {
        code: 'P-09',
        name: '境外财务报告与并表审计',
        method: '复核境外报表折算、合并抵销、会计政策差异和审计师意见，检查决算质量',
        dataSource: '境外审计报告、合并报表、折算底稿',
        sample: '全部境外子企业',
        risk: '报表失真、并表不完整'
      },
      {
        code: 'P-10',
        name: '境外问题整改与问责跟踪',
        method: '建立境外问题台账，跟踪整改证据、追责和制度修订，开展整改回头看',
        dataSource: '审计整改系统、纪检台账、境外审计报告',
        sample: '近三年境外审计问题',
        risk: '整改不到位'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '境外机构审计覆盖率',
        formula: '近三年已审计境外机构数 ÷ 应审计机构数 × 100%',
        target: '≥90%',
        actual: '78.0%',
        unit: '%',
        weight: 14,
        score: 77.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '境外账户资金集中度',
        formula: '纳入集团资金系统账户资金 ÷ 境外账户资金总额 × 100%',
        target: '≥90%',
        actual: '72.0%',
        unit: '%',
        weight: 14,
        score: 73.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '境外审计资料提交率',
        formula: '按期完整提交资料项数 ÷ 清单资料项数 × 100%',
        target: '≥95%',
        actual: '81.0%',
        unit: '%',
        weight: 13,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '境外项目回款率',
        formula: '当年实际回款 ÷ 当年应回款 × 100%',
        target: '≥90%',
        actual: '76.0%',
        unit: '%',
        weight: 13,
        score: 75.5,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '境外合规检查覆盖率',
        formula: '完成合规检查机构数 ÷ 应检查机构数 × 100%',
        target: '100%',
        actual: '88.0%',
        unit: '%',
        weight: 12,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '境外资产产权登记率',
        formula: '已登记境外资产项数 ÷ 应登记资产项数 × 100%',
        target: '100%',
        actual: '91.0%',
        unit: '%',
        weight: 12,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '境外问题整改闭环率',
        formula: '已闭环问题数 ÷ 境外审计问题总数 × 100%',
        target: '≥95%',
        actual: '79.0%',
        unit: '%',
        weight: 11,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '高风险国别应急预案覆盖率',
        formula: '已制定预案高风险机构数 ÷ 高风险机构总数 × 100%',
        target: '100%',
        actual: '83.0%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '资金管理类',
        symptom: '境外账户未归集、大额对私付款和现金交易异常，银行对账不独立，存在资金挪用',
        basis: '《中央企业境外投资监督管理办法》（35号令）资金与产权管理条款；外汇管理规定',
        handling: '清理账户、集中资金、追回资金并追责，必要时移送司法',
        severity: 'HIGH'
      },
      {
        type: '税务合规类',
        symptom: '境外申报不实、转让定价文档缺失、长期亏损但持续经营，面临补税罚款',
        basis: '《中华人民共和国企业所得税法》特别纳税调整；境外当地税法；35 号令',
        handling: '补充申报和定价文档，评估税负敞口，完善税务管理',
        severity: 'HIGH'
      },
      {
        type: '反贿赂制裁类',
        symptom: '代理商佣金异常、第三方未尽调、交易对手命中制裁名单，培训记录缺失',
        basis: '《联合国反腐败公约》；《中央企业合规管理办法》（42号令）；相关国家反贿赂与制裁法律',
        handling: '暂停可疑交易、开展内部调查、完善第三方和名单筛查控制',
        severity: 'HIGH'
      },
      {
        type: '工程承包类',
        symptom: '低价中标后索赔不足、分包不招标、变更签证缺失、回款逾期形成坏账',
        basis: '《对外承包工程管理条例》；境外工程合同与当地法律',
        handling: '加强项目全周期管控和索赔管理，计提减值并追责',
        severity: 'MID'
      },
      {
        type: '资产产权类',
        symptom: '境外资产未登记、个人代持股权、印章证照由当地雇员控制',
        basis: '《中央企业境外投资监督管理办法》（35号令）产权管理条款；国有资产产权登记规定',
        handling: '补办产权登记、解除代持、集中印章证照管理',
        severity: 'MID'
      },
      {
        type: '资料证据类',
        symptom: '审计资料提交率低、电子档案缺失、远程取数困难，审计证据不充分',
        basis: '内部审计准则关于审计证据和境外审计的要求',
        handling: '建立资料清单、远程审计平台和境外机构资料责任机制',
        severity: 'MID'
      },
      {
        type: '安全人员类',
        symptom: '高风险国别无应急预案、安保投入不足、外派人员未培训和参保',
        basis: '《境外中资企业机构和人员安全管理规定》（商合发〔2010〕313号）',
        handling: '完善预案、安保和保险，开展演练和安全培训',
        severity: 'MID'
      },
      {
        type: '汇率担保类',
        symptom: '外币敞口未套保、跨境担保未登记、资金回流渠道不合规',
        basis: '《中华人民共和国外汇管理条例》；跨境担保外汇管理规定',
        handling: '补办外汇登记，优化套保和资金回流安排',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '境外资金异常交易模型',
        logic: '识别未归集账户、大额对私付款、频繁现金存取、交易对手与员工关联、非工作时间交易等异常',
        source: '境外银行流水、资金系统、HR 与供应商主数据',
        hits: 5,
        amountWan: 86000
      },
      {
        name: '境外税务风险与转让定价模型',
        logic: '比对境内外利润率、关联交易定价、税收优惠和申报数据，识别长期亏损和税负异常机构',
        source: '境外纳税申报、审计报告、关联交易台账、行业数据库',
        hits: 4,
        amountWan: 32000
      },
      {
        name: '制裁与反贿赂筛查模型',
        logic: '对交易对手、代理商、最终受益人进行制裁名单和政治公众人物筛查，结合佣金比例和付款路径评分',
        source: '制裁名单库、合规系统、合同与付款数据、工商数据',
        hits: 3,
        amountWan: 28000
      },
      {
        name: '境外项目回款与亏损预警模型',
        logic: '跟踪项目毛利率、回款逾期、变更索赔和分包付款，逾期超 90 天或毛利率为负时预警',
        source: '项目管理系统、财务系统、合同台账',
        hits: 6,
        amountWan: 124000
      }
    ],
    templates: [
      { name: '境外审计工作方案（含国别风险评估）', phase: '计划', required: true },
      { name: '境外资金账户与支付核查底稿', phase: '现场', required: true },
      { name: '境外税务与合规检查底稿', phase: '现场', required: true },
      { name: '境外资产产权与印章单证检查表', phase: '现场', required: true },
      { name: '境外审计报告（含风险与整改建议）', phase: '报告', required: true },
      { name: '境外问题整改与资料归集台账', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 7, findings: 32, amountWan: 168000 },
      { year: '2023', projects: 9, findings: 41, amountWan: 214000 },
      { year: '2024', projects: 11, findings: 48, amountWan: 268000 },
      { year: '2025', projects: 12, findings: 54, amountWan: 295000 },
      { year: '2026', projects: 10, findings: 43, amountWan: 231000 }
    ],
    projects: [
      {
        id: 'sp-ovs-01',
        code: 'ZX-2026-191',
        name: '东南亚某国制造业子公司境外审计',
        org: '国际业务部（新加坡平台）',
        leader: '陆远舟',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 57,
        riskLevel: 'HIGH',
        findings: 6,
        amountWan: 86000,
        rectRate: 0,
        planEnd: '2026-12-20',
        teamSize: 7,
        scope: '境外子公司资金、税务、合规、资产和人员全流程审计'
      },
      {
        id: 'sp-ovs-02',
        code: 'ZX-2026-192',
        name: '中东对外承包工程项目审计',
        org: '国际工程公司',
        leader: '铁中棠',
        period: '2026-01 至 2026-06',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 124000,
        rectRate: 20,
        planEnd: '2026-09-30',
        teamSize: 8,
        scope: '合同额 12.4 亿元电站项目，分包、回款、索赔和安全'
      },
      {
        id: 'sp-ovs-03',
        code: 'ZX-2026-193',
        name: '非洲矿业公司境外资产与税务审计',
        org: '海外矿业板块',
        leader: '赫连铮',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 73,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 89000,
        rectRate: 56,
        planEnd: '2026-12-15',
        teamSize: 6,
        scope: '矿权、产权登记、转让定价、资金回流和安全管理'
      },
      {
        id: 'sp-ovs-04',
        code: 'ZX-2026-194',
        name: '欧洲研发中心合规与资金审计',
        org: '集团欧洲研发中心',
        leader: '顾曼桢',
        period: '2025-06 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 32000,
        rectRate: 100,
        planEnd: '2026-03-20',
        teamSize: 4,
        scope: '研发费用、数据合规、跨境资金和当地用工'
      },
      {
        id: 'sp-ovs-05',
        code: 'ZX-2026-195',
        name: '中亚国别境外机构例行审计',
        org: '国际业务部',
        leader: '慕容白',
        period: '2026-12 至 2027-05',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 41000,
        rectRate: 0,
        planEnd: '2027-06-30',
        teamSize: 6,
        scope: '新建分公司财务、税务、合规和安全体系审计'
      }
    ],
    findings: [
      {
        id: 'sf-ovs-01',
        code: 'WT-2026-191',
        projectId: 'sp-ovs-01',
        projectName: '东南亚某国制造业子公司境外审计',
        title: '3 个境外银行账户未纳入集团资金系统，存在 8600 万元大额对私付款且无完整审批',
        basis: '《中央企业境外投资监督管理办法》（35号令）资金管理条款；外汇管理规定',
        amountWan: 8600,
        severity: 'HIGH',
        owner: '东南亚子公司财务部（陆远舟）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-ovs-02',
        code: 'WT-2026-192',
        projectId: 'sp-ovs-02',
        projectName: '中东对外承包工程项目审计',
        title: '项目分包给关联当地公司未招标，变更索赔资料缺失，业主回款逾期 1.24 亿元',
        basis: '《对外承包工程管理条例》；境外工程合同及当地法律',
        amountWan: 12400,
        severity: 'HIGH',
        owner: '国际工程公司项目部（铁中棠）',
        dueDate: '2026-12-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ovs-03',
        code: 'WT-2026-193',
        projectId: 'sp-ovs-03',
        projectName: '非洲矿业公司境外资产与税务审计',
        title: '境外矿权和设备未办理产权登记，2.8 亿元关联交易定价文档缺失，存在转让定价调整风险',
        basis: '《中央企业境外投资监督管理办法》（35号令）；企业所得税特别纳税调整规定',
        amountWan: 28000,
        severity: 'HIGH',
        owner: '海外矿业板块财务部（赫连铮）',
        dueDate: '2026-12-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ovs-04',
        code: 'WT-2026-194',
        projectId: 'sp-ovs-04',
        projectName: '欧洲研发中心合规与资金审计',
        title: '研发数据跨境传输未完成当地合规评估，跨境担保未办理外汇登记',
        basis: '数据跨境合规相关法律；《中华人民共和国外汇管理条例》',
        amountWan: 32000,
        severity: 'MID',
        owner: '欧洲研发中心合规部（顾曼桢）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-ovs-05',
        code: 'WT-2026-195',
        projectId: 'sp-ovs-01',
        projectName: '东南亚某国制造业子公司境外审计',
        title: '代理商佣金比例达合同额 12% 且无尽职调查记录，交易对手命中制裁名单预警',
        basis: '《联合国反腐败公约》；《中央企业合规管理办法》（42号令）；相关国家反贿赂法律',
        amountWan: 2800,
        severity: 'HIGH',
        owner: '国际业务部合规处（白菲菲）',
        dueDate: '2026-10-31',
        status: 'OPEN'
      },
      {
        id: 'sf-ovs-06',
        code: 'WT-2026-196',
        projectId: 'sp-ovs-02',
        projectName: '中东对外承包工程项目审计',
        title: '高风险国别项目应急预案未演练，安保费用未足额列支，2 名外派人员未完成安全培训',
        basis: '《境外中资企业机构和人员安全管理规定》（商合发〔2010〕313号）',
        amountWan: 680,
        severity: 'MID',
        owner: '国际工程公司安全部（安世耿）',
        dueDate: '2026-11-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ovs-07',
        code: 'WT-2026-197',
        projectId: 'sp-ovs-03',
        projectName: '非洲矿业公司境外资产与税务审计',
        title: '境外印章和网银 U 盾由当地雇员一人保管，银行对账未独立执行',
        basis: '《中央企业境外投资监督管理办法》（35号令）；资金内部控制规范',
        amountWan: 5700,
        severity: 'LOW',
        owner: '非洲矿业公司综合部（赫连铮）',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'governance/overseas',
    category: 'global',
    name: '境外经营审计',
    code: 'ZX-GLB-02',
    priority: 'COMMON',
    tagline: '境外治理体系与属地化经营审计',
    summary:
      '从公司治理和经营管控视角审计境外机构治理结构、授权决策、国别风险、合规体系、属地化运营和 ESG 表现。重点评价境外董事会运作、外派人员管理、风险报告和跨境协同，推动境外经营规范化、可持续发展。',
    objectives: [
      '评价境外子企业治理结构、董事监事委派、授权体系和“三重一大”决策运行',
      '审计国别风险评估、境外风险预警和突发事件应急治理机制',
      '检查境外合规管理、内控体系、内审监督和违规问责的有效性',
      '评价属地化经营、供应链、用工、社区关系和 ESG 管理表现',
      '推动境外经营考核、资源配置和境内外协同机制完善'
    ],
    scope:
      '集团及二级企业境外法人机构、境外平台公司和重点项目公司，覆盖治理档案、授权手册、风险与合规报告、经营考核、ESG 报告和属地化运营数据；重点抽查治理不规范、风险等级高、经营亏损和舆情多发的境外机构。',
    basis: [
      {
        name: '《中央企业境外投资监督管理办法》（国资委令第35号）',
        clause: '境外投资治理、风险管控、产权管理、境外审计、责任追究和重大事项报告相关条款',
        usage: '评价境外经营治理和监督体系'
      },
      {
        name: '《中央企业合规管理办法》（国资委令第42号）',
        clause: '境外合规管理、重点领域合规、合规审查、风险应对和合规信息化条款',
        usage: '检查境外合规管理体系和运行'
      },
      {
        name: '《企业境外经营合规管理指引》（发改外资〔2018〕1916号）',
        clause: '境外经营合规管理架构、制度、风险评估、第三方管理和合规保障相关要求',
        usage: '评价境外合规管理架构和属地合规'
      },
      {
        name: '《中华人民共和国公司法》（2023年修订）及境外机构所在地公司法',
        clause: '公司治理、董事义务、股东权利、信息披露和关联交易相关规定',
        usage: '核查境外董事会和股东权利行使'
      },
      {
        name: '《境外中资企业机构和人员安全管理规定》（商合发〔2010〕313号）',
        clause: '境外安全风险防控、安保体系、人员管理和应急处置条款',
        usage: '评价境外经营安全治理'
      },
      {
        name: '中央企业 ESG 管理与可持续发展相关指引',
        clause: '环境、社会、治理（ESG）信息披露、绿色低碳、社区责任和供应链责任相关要求',
        usage: '审计境外 ESG 治理和披露质量'
      }
    ],
    risks: [
      {
        area: '治理结构',
        risk: '境外董事会虚化、董事委派不到位，重大事项决策未按章程和授权执行',
        level: 'HIGH',
        signal: '董事会长期不召开、决议倒签，外派董事未按集团意见表决，授权清单缺失',
        programCode: 'P-01',
        alert: true,
        hits: 4,
        amountWan: 0
      },
      {
        area: '授权管控',
        risk: '境外机构授权过大或授权不清，印章、账户和合同审批缺乏总部管控',
        level: 'HIGH',
        signal: '授权书未设金额上限和期限，境外自行对外担保、借款和投资',
        programCode: 'P-02',
        alert: true,
        hits: 3,
        amountWan: 74000
      },
      {
        area: '国别风险',
        risk: '国别风险评估更新不及时，地缘政治、汇率、制裁和社会安全风险预案不足',
        level: 'HIGH',
        signal: '高风险国别无评级和预案，风险事件报告滞后，保险覆盖不足',
        programCode: 'P-03',
        alert: true,
        hits: 5,
        amountWan: 96000
      },
      {
        area: '合规体系',
        risk: '境外合规官缺位，反贿赂、出口管制、数据和税务合规体系不健全',
        level: 'MID',
        signal: '未设合规负责人，合规培训覆盖率低，第三方尽调流于形式',
        programCode: 'P-04',
        alert: false,
        hits: 6,
        amountWan: 21000
      },
      {
        area: '属地经营',
        risk: '属地化程度低、用工和社区关系紧张，供应链集中且合规风险高',
        level: 'MID',
        signal: '本地员工占比低，发生劳工诉讼或社区抗议，供应商未通过合规审查',
        programCode: 'P-05',
        alert: false,
        hits: 4,
        amountWan: 18000
      },
      {
        area: '外派治理',
        risk: '外派人员选派、考核、轮岗、薪酬和问责机制不健全，关键岗位长期不轮换',
        level: 'MID',
        signal: '同一关键岗位任职超 6 年，外派考核与境外经营结果不挂钩，离任未审计',
        programCode: 'P-06',
        alert: false,
        hits: 7,
        amountWan: 0
      },
      {
        area: 'ESG 披露',
        risk: '境外环境、劳工、安全和社区责任管理薄弱，ESG 数据和披露不完整',
        level: 'LOW',
        signal: '无 ESG 报告，环保处罚和安全事故未披露，碳排放数据缺失',
        programCode: 'P-07',
        alert: false,
        hits: 3,
        amountWan: 6800
      },
      {
        area: '考核协同',
        risk: '境外经营考核偏重规模和利润，忽视风险、合规和可持续发展，境内外协同不足',
        level: 'MID',
        signal: '考核指标无合规风险权重，境外数据与集团系统未打通，协同项目无核算',
        programCode: 'P-08',
        alert: false,
        hits: 5,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '境外公司治理与董事履职审计',
        method: '检查章程、董事监事委派、董事会和股东会决议、重大事项决策及外派董事履职记录',
        dataSource: '境外公司章程、董事会档案、产权登记、外派董事报告',
        sample: '全部境外法人机构',
        risk: '治理虚化、决策失控'
      },
      {
        code: 'P-02',
        name: '授权体系与印章账户管控审计',
        method: '审查授权委托书、审批权限、印章证照、银行账户和对外担保借款权限',
        dataSource: '授权台账、印章系统、银行账户清单、合同台账',
        sample: '全部境外机构',
        risk: '越权决策、表外风险'
      },
      {
        code: 'P-03',
        name: '国别风险与应急治理评价',
        method: '评价国别风险评级、风险清单、应急预案、保险安排和事件报告机制',
        dataSource: '国别风险报告、应急预案、保险单、事件台账',
        sample: '高风险国别和重点项目',
        risk: '风险应对不足'
      },
      {
        code: 'P-04',
        name: '境外合规管理体系审计',
        method: '检查合规组织、制度、培训、审查、第三方尽调、举报调查和合规问责',
        dataSource: '合规系统、培训记录、尽调报告、案件台账',
        sample: '高风险机构和代理商',
        risk: '合规失效、处罚风险'
      },
      {
        code: 'P-05',
        name: '属地化经营与供应链审计',
        method: '分析本地用工、采购、社区关系、劳工合规和供应商 ESG 表现',
        dataSource: 'HR 系统、采购系统、社区与诉讼档案、ESG 数据',
        sample: '运营满 2 年境外机构',
        risk: '属地冲突、供应链风险'
      },
      {
        code: 'P-06',
        name: '外派人员管理与离任审计',
        method: '检查选派、任期、轮岗、考核、薪酬、保密和离任经济责任审计',
        dataSource: '外派人员台账、考核表、薪酬记录、离任审计报告',
        sample: '境外关键岗位人员',
        risk: '长期任职、监督缺位'
      },
      {
        code: 'P-07',
        name: 'ESG 与可持续发展审计',
        method: '核查环境许可、碳排放、安全事故、劳工权益、社区投入和 ESG 披露',
        dataSource: 'ESG 报告、环保与安全台账、当地处罚记录',
        sample: '境外生产型机构',
        risk: 'ESG 违规、声誉风险'
      },
      {
        code: 'P-08',
        name: '境外经营考核与协同评价',
        method: '评价境外经营责任书、考核指标、风险权重、境内外协同和数字化对接',
        dataSource: '经营责任书、考核结果、集团系统、协同项目台账',
        sample: '全部境外经营单元',
        risk: '考核导向偏差'
      },
      {
        code: 'P-09',
        name: '境外内控与内审监督评价',
        method: '检查境外内控自评、内审覆盖、缺陷整改和三道防线协同',
        dataSource: '内控评价报告、境外审计报告、整改台账',
        sample: '近三年境外审计机构',
        risk: '监督薄弱、整改低效'
      },
      {
        code: 'P-10',
        name: '境外重大事项报告与信息披露检查',
        method: '核对重大投资、担保、诉讼、安全事件和舆情的报告时限、内容与披露合规',
        dataSource: '重大事项报告台账、公告、舆情监测',
        sample: '全部境外机构',
        risk: '瞒报迟报、披露违规'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '境外治理规范率',
        formula: '治理规范机构数 ÷ 境外法人机构总数 × 100%',
        target: '≥95%',
        actual: '84.0%',
        unit: '%',
        weight: 14,
        score: 83.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '授权体系覆盖率',
        formula: '建立有效授权清单机构数 ÷ 应授权机构数 × 100%',
        target: '100%',
        actual: '89.0%',
        unit: '%',
        weight: 14,
        score: 87.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '国别风险评估覆盖率',
        formula: '完成年度风险评估国别数 ÷ 经营国别总数 × 100%',
        target: '100%',
        actual: '93.0%',
        unit: '%',
        weight: 13,
        score: 91.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '境外合规培训覆盖率',
        formula: '完成培训员工数 ÷ 境外员工总数 × 100%',
        target: '≥95%',
        actual: '82.0%',
        unit: '%',
        weight: 13,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '本地员工占比',
        formula: '本地员工数 ÷ 境外员工总数 × 100%',
        target: '≥70%',
        actual: '61.0%',
        unit: '%',
        weight: 12,
        score: 76.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '关键岗位轮岗率',
        formula: '按期轮岗关键岗位数 ÷ 应轮岗岗位数 × 100%',
        target: '≥80%',
        actual: '58.0%',
        unit: '%',
        weight: 12,
        score: 64.0,
        level: 'D',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '境外审计整改闭环率',
        formula: '已闭环问题数 ÷ 境外经营审计问题总数 × 100%',
        target: '≥95%',
        actual: '80.0%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: 'ESG 信息披露完整率',
        formula: '完整披露 ESG 指标机构数 ÷ 应披露机构数 × 100%',
        target: '≥90%',
        actual: '68.0%',
        unit: '%',
        weight: 11,
        score: 69.0,
        level: 'D',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '治理虚化类',
        symptom: '境外董事会不规范运作，外派董事未按集团意见表决，决议倒签',
        basis: '《中央企业境外投资监督管理办法》（35号令）；境外公司章程及当地公司法',
        handling: '改组董事会、完善议事规则和董事履职报告，追究失职董事责任',
        severity: 'HIGH'
      },
      {
        type: '授权失控类',
        symptom: '境外机构授权无金额上限和期限，违规对外担保、借款或投资，印章账户失控',
        basis: '35 号令；《中央企业合规管理办法》（42号令）；企业授权管理制度',
        handling: '重签授权书、收回高风险权限，核查越权事项并追责',
        severity: 'HIGH'
      },
      {
        type: '国别风险类',
        symptom: '高风险国别无风险评级、预案和保险，事件报告迟报瞒报',
        basis: '35 号令重大事项报告条款；《境外中资企业机构和人员安全管理规定》',
        handling: '完善国别风险动态评估、应急预案和保险安排，严格报告纪律',
        severity: 'HIGH'
      },
      {
        type: '合规体系类',
        symptom: '境外合规负责人缺位，反贿赂、制裁、数据和税务合规培训与尽调不足',
        basis: '《企业境外经营合规管理指引》（发改外资〔2018〕1916号）；42 号令',
        handling: '建立境外合规组织和制度，开展第三方尽调与专项培训',
        severity: 'MID'
      },
      {
        type: '属地经营类',
        symptom: '本地用工和采购比例低，劳工诉讼、社区冲突和供应链合规问题多发',
        basis: '境外当地劳动与环保法律；ESG 与供应链责任相关指引',
        handling: '推进属地化经营和社区共建，开展供应商 ESG 审查',
        severity: 'MID'
      },
      {
        type: '外派管理类',
        symptom: '关键岗位长期不轮岗，外派考核与经营结果脱节，离任未审计',
        basis: '中央企业外派人员管理和经济责任审计相关规定',
        handling: '落实轮岗、任期考核和离任审计，完善薪酬与问责',
        severity: 'MID'
      },
      {
        type: 'ESG 披露类',
        symptom: '环境处罚、安全事故和碳排放数据未披露，ESG 管理基础薄弱',
        basis: '中央企业 ESG 管理与可持续发展相关指引；境外当地监管要求',
        handling: '建立 ESG 数据采集和披露机制，整改环保安全问题',
        severity: 'LOW'
      },
      {
        type: '考核协同类',
        symptom: '境外考核重规模轻风险，境内外系统和业务协同不足',
        basis: '中央企业负责人经营业绩考核办法；世界一流财务管理体系指导意见',
        handling: '优化考核指标权重，打通境外数据和协同核算',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '境外治理合规评分模型',
        logic: '从董事会运作、授权、董事履职、重大事项报告和印章管控五维评分，输出治理风险等级',
        source: '治理档案、授权台账、OA 审批、董事报告',
        hits: 4,
        amountWan: 0
      },
      {
        name: '国别风险预警模型',
        logic: '汇聚政治、经济、汇率、制裁、安全和舆情数据，按国别输出风险指数并关联机构敞口',
        source: '外部风险数据库、舆情库、境外报表、保险与事件台账',
        hits: 5,
        amountWan: 96000
      },
      {
        name: '境外授权越权识别模型',
        logic: '将实际合同、付款、担保和投资金额与授权矩阵、章程权限比对，识别越权和超期授权',
        source: '合同系统、资金系统、授权台账、章程',
        hits: 3,
        amountWan: 74000
      },
      {
        name: '外派关键岗位轮岗预警模型',
        logic: '按任职年限、岗位风险和离任审计状态识别超期未轮岗、未审计人员',
        source: 'HR 外派台账、审计系统、纪检台账',
        hits: 7,
        amountWan: 0
      }
    ],
    templates: [
      { name: '境外经营审计工作方案', phase: '计划', required: true },
      { name: '境外治理与授权核查底稿', phase: '现场', required: true },
      { name: '国别风险与合规体系评价表', phase: '现场', required: true },
      { name: '属地经营与 ESG 检查底稿', phase: '现场', required: false },
      { name: '境外经营审计报告', phase: '报告', required: true },
      { name: '境外治理整改跟踪台账', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 5, findings: 21, amountWan: 88000 },
      { year: '2023', projects: 7, findings: 27, amountWan: 112000 },
      { year: '2024', projects: 8, findings: 33, amountWan: 138000 },
      { year: '2025', projects: 9, findings: 38, amountWan: 156000 },
      { year: '2026', projects: 8, findings: 31, amountWan: 127000 }
    ],
    projects: [
      {
        id: 'sp-govovs-01',
        code: 'ZX-2026-201',
        name: '境外平台公司治理与授权专项审计',
        org: '国际业务部境外平台',
        leader: '苏佩瑶',
        period: '2026-03 至 2026-08',
        status: 'ONGOING',
        progress: 61,
        riskLevel: 'HIGH',
        findings: 5,
        amountWan: 74000,
        rectRate: 0,
        planEnd: '2026-12-20',
        teamSize: 6,
        scope: '境外平台董事会、授权矩阵、印章账户和重大决策'
      },
      {
        id: 'sp-govovs-02',
        code: 'ZX-2026-202',
        name: '高风险国别经营治理审计',
        org: '国际业务部及 3 家境外机构',
        leader: '叶开泰',
        period: '2026-01 至 2026-06',
        status: 'REPORTING',
        progress: 88,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 96000,
        rectRate: 25,
        planEnd: '2026-09-30',
        teamSize: 7,
        scope: '国别风险、应急治理、合规体系和重大事项报告'
      },
      {
        id: 'sp-govovs-03',
        code: 'ZX-2026-203',
        name: '境外属地化经营与 ESG 审计',
        org: '东南亚、非洲运营机构',
        leader: '阮明薇',
        period: '2025-09 至 2026-02',
        status: 'RECTIFYING',
        progress: 72,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 24800,
        rectRate: 57,
        planEnd: '2026-11-30',
        teamSize: 5,
        scope: '本地用工采购、社区关系、环保安全和 ESG 披露'
      },
      {
        id: 'sp-govovs-04',
        code: 'ZX-2026-204',
        name: '外派关键岗位管理回头看',
        org: '集团人力资源部',
        leader: '钟离昧',
        period: '2025-05 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 0,
        rectRate: 100,
        planEnd: '2026-02-28',
        teamSize: 4,
        scope: '外派选派、轮岗、考核、薪酬和离任审计'
      },
      {
        id: 'sp-govovs-05',
        code: 'ZX-2026-205',
        name: '欧洲境外机构合规治理审计',
        org: '欧洲区域总部',
        leader: '林诗音',
        period: '2026-12 至 2027-04',
        status: 'PLANNED',
        progress: 5,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 21000,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 5,
        scope: '欧盟合规、数据、税务和 ESG 治理'
      }
    ],
    findings: [
      {
        id: 'sf-govovs-01',
        code: 'WT-2026-201',
        projectId: 'sp-govovs-01',
        projectName: '境外平台公司治理与授权专项审计',
        title: '境外平台董事会 14 个月未召开，3 笔重大投资决议倒签，外派董事未按集团意见表决',
        basis: '《中央企业境外投资监督管理办法》（35号令）；境外公司章程及当地公司法',
        amountWan: 74000,
        severity: 'HIGH',
        owner: '国际业务部治理处（苏佩瑶）',
        dueDate: '2026-11-30',
        status: 'OPEN'
      },
      {
        id: 'sf-govovs-02',
        code: 'WT-2026-202',
        projectId: 'sp-govovs-02',
        projectName: '高风险国别经营治理审计',
        title: '某高风险国别机构未开展年度风险评估，政变和外汇管制事件后应急预案缺失，保险覆盖不足',
        basis: '《中央企业境外投资监督管理办法》（35号令）；《境外中资企业机构和人员安全管理规定》',
        amountWan: 96000,
        severity: 'HIGH',
        owner: '国际业务部风控处（叶开泰）',
        dueDate: '2026-12-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govovs-03',
        code: 'WT-2026-203',
        projectId: 'sp-govovs-03',
        projectName: '境外属地化经营与 ESG 审计',
        title: '非洲项目本地员工占比 38%，发生两起劳工诉讼和社区抗议，环保处罚未纳入 ESG 披露',
        basis: '境外当地劳动环保法律；中央企业 ESG 管理相关指引',
        amountWan: 18000,
        severity: 'MID',
        owner: '非洲运营机构综合部（阮明薇）',
        dueDate: '2026-11-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govovs-04',
        code: 'WT-2026-204',
        projectId: 'sp-govovs-04',
        projectName: '外派关键岗位管理回头看',
        title: '7 名境外财务和采购关键岗位任职超 6 年未轮岗，2 人离任未开展经济责任审计',
        basis: '中央企业外派人员管理和经济责任审计相关规定',
        amountWan: 0,
        severity: 'MID',
        owner: '集团人力资源部外派处（钟离昧）',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-govovs-05',
        code: 'WT-2026-205',
        projectId: 'sp-govovs-01',
        projectName: '境外平台公司治理与授权专项审计',
        title: '授权书未设金额上限和期限，境外机构自行对外提供担保 1.2 亿元未报总部批准',
        basis: '《中央企业合规管理办法》（42号令）；企业授权与担保管理制度',
        amountWan: 12000,
        severity: 'HIGH',
        owner: '国际业务部（苏佩瑶）',
        dueDate: '2026-10-31',
        status: 'OPEN'
      },
      {
        id: 'sf-govovs-06',
        code: 'WT-2026-206',
        projectId: 'sp-govovs-02',
        projectName: '高风险国别经营治理审计',
        title: '境外合规负责人长期空缺，第三方代理商尽调覆盖率仅 45%，合规培训覆盖率 62%',
        basis: '《企业境外经营合规管理指引》（发改外资〔2018〕1916号）；42 号令',
        amountWan: 21000,
        severity: 'MID',
        owner: '国际业务部合规处（白菲菲）',
        dueDate: '2026-12-10',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-govovs-07',
        code: 'WT-2026-207',
        projectId: 'sp-govovs-03',
        projectName: '境外属地化经营与 ESG 审计',
        title: '境外生产机构碳排放和安全事故数据未采集，ESG 报告完整率不足 70%',
        basis: '中央企业 ESG 管理与可持续发展相关指引；境外环保监管要求',
        amountWan: 6800,
        severity: 'LOW',
        owner: '东南亚运营机构安环部（阮明薇）',
        dueDate: '2027-01-15',
        status: 'CLOSED'
      }
    ]
  }
];
