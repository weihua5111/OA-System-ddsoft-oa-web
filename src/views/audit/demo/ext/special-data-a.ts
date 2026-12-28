/**
 * 20261227：专项审计 2.0 —— 分区 A（责任与治理 + 财务与收支）12 类专项方法链与台账种子。演示内存态，不改既有种子。
 * 契约见 ./special-expansion-types.ts；由 ./special-catalog.ts 聚合注册，仅前端演示数据。
 */
import type { SpecialTypeDef } from './special-expansion-types';

export const SPECIAL_DATA_A: SpecialTypeDef[] = [
  {
    key: 'special/econ-resp',
    category: 'accountability',
    name: '经济责任审计',
    code: 'ZX-ACC-01',
    priority: 'CORE',
    tagline: '评责任履行，督权力运行',
    summary:
      '对国有企业主要领导人员任期内经济责任履行情况进行审计监督，重点评价重大经济决策、经营业绩、资产保值增值、廉洁从业与整改落实。审计结果作为干部考核、任免和奖惩的重要依据，并与任期薪酬、递延激励兑现挂钩。',
    objectives: [
      '核实任期财务收支及经营业绩的真实性、合法性和效益性',
      '评价重大经济决策程序合规性与决策效果，界定直接责任、主管责任和领导责任',
      '检查国有资产保值增值、重大投资担保和资金风险管控情况',
      '核查职务消费、薪酬激励与廉洁从业规定执行情况',
      '督促以往审计、巡视巡察发现问题整改并推动责任追究'
    ],
    scope:
      '覆盖集团本部及二级、三级企业法定代表人或主要负责人任期经济责任，审计期间一般为任职期间（重点为最近三个会计年度），重大事项可追溯至以前年度或延伸至离任后相关事项；对象包括被审计领导人员本人及其所在单位。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '关于经济责任审计、审计机关权限、审计程序与审计结果运用的相关条款',
        usage: '审计立项、取证、报告出具与结果移送的根本法律依据'
      },
      {
        name: '《党政主要领导干部和国有企事业单位主要领导人员经济责任审计规定》',
        clause: '关于审计内容、责任界定（直接责任、主管责任、领导责任）、评价与结果运用的相关章节',
        usage: '确定审计重点、责任划分口径与经济责任评价框架'
      },
      {
        name: '《中央企业负责人经营业绩考核办法》',
        clause: '年度与任期经营业绩考核指标、考核计分、奖惩及扣分处理相关条款',
        usage: '复核任期考核目标完成值与绩效年薪、任期激励兑现'
      },
      {
        name: '《中央企业工资总额管理办法》',
        clause: '工资总额预算编制、清算、超发处理与负责人薪酬管理相关条款',
        usage: '核查工资总额执行、负责人薪酬及违规发放津贴补贴'
      },
      {
        name: '《中央八项规定及其实施细则精神》',
        clause: '公务接待、公务用车、差旅、会议、礼品礼金和兼职取酬等纪律要求',
        usage: '职务消费、廉洁从业事项的审计定性依据'
      },
      {
        name: '《企业内部控制基本规范》及其配套指引',
        clause: '内部环境、风险评估、控制活动、信息与沟通、内部监督五要素相关要求',
        usage: '评价被审计单位内部控制设计与运行有效性'
      }
    ],
    risks: [
      {
        area: '三重一大决策',
        risk: '重大决策、重要人事任免、重大项目安排和大额资金运作未经集体决策，或以传签、圈阅替代会议决策',
        level: 'HIGH',
        signal: 'OA 审批流先执行后补会、会议纪要缺失、决策事项与会议记录数量不一致',
        programCode: 'P-01',
        alert: true,
        hits: 12,
        amountWan: 46000
      },
      {
        area: '经营业绩真实性',
        risk: '通过提前确认收入、少计成本费用、关联交易非公允定价等方式调节任期利润和考核指标',
        level: 'HIGH',
        signal: '年末收入集中确认、次年大额冲回、毛利率显著偏离同行业、考核指标与报表数据不一致',
        programCode: 'P-02',
        alert: true,
        hits: 9,
        amountWan: 3260.5
      },
      {
        area: '国有资产保值增值',
        risk: '资产处置未评估、未进场交易，低价转让、无偿划转或盘亏报废未追责造成国有资产流失',
        level: 'MID',
        signal: '处置价格低于评估值、受让方为关联方、盘亏长期挂账、产权登记与实物不符',
        programCode: 'P-03',
        alert: false,
        hits: 6,
        amountWan: 540
      },
      {
        area: '职务消费与廉洁从业',
        risk: '超标准接待、虚列会议费培训费套取资金、违规报销个人费用、违规兼职取酬',
        level: 'HIGH',
        signal: '招待费人均超标、连号发票、节假日大额报销、会议费与酒店清单不匹配',
        programCode: 'P-04',
        alert: true,
        hits: 23,
        amountWan: 186.4
      },
      {
        area: '内控与风险管理',
        risk: '资金、采购、销售、投资等关键流程内控缺陷突出，不相容职务未分离，关键岗位长期未轮岗',
        level: 'MID',
        signal: '同一人完成申请审批付款全流程、银行 U 盾与印章一人保管、缺陷整改率低',
        programCode: 'P-05',
        alert: false,
        hits: 15,
        amountWan: 0
      },
      {
        area: '任期目标完成',
        risk: '任期经营责任书指标完成口径不一致，规避减利因素，考核数据未经审计核实',
        level: 'MID',
        signal: '考核口径年中调整、非经常性损益未剔除、重大资产减值未反映',
        programCode: 'P-06',
        alert: false,
        hits: 8,
        amountWan: 0
      },
      {
        area: '离任交接',
        risk: '离任未完整移交印章、合同、银行账户、未决诉讼和档案资料，责任边界不清',
        level: 'LOW',
        signal: '交接清单缺项、银行账户未销户、合同台账与实物不符、未决事项无说明',
        programCode: 'P-07',
        alert: false,
        hits: 5,
        amountWan: 120
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '三重一大决策程序穿行测试',
        method: '穿行测试、抽样检查、文件检查',
        dataSource: '党委会 OA、总经理办公会系统、三重一大决策台账、会议纪要库',
        sample: '任期内全部重大决策事项清单，重点抽取金额前 20%、涉及关联方及举报线索事项',
        risk: '三重一大决策'
      },
      {
        code: 'P-02',
        name: '经营业绩数据真实性核查',
        method: '重新计算、数据分析、函证',
        dataSource: 'ERP、财务共享平台、合并报表系统、经营业绩考核系统',
        sample: '任期各年度财务报表与考核指标，抽取年末大额收入、成本费用及关联交易凭证',
        risk: '经营业绩真实性'
      },
      {
        code: 'P-03',
        name: '资产处置与保值增值审计',
        method: '现场核查、重新计算、函证',
        dataSource: '资产管理系统、产权登记系统、司库系统、评估机构报告',
        sample: '任期内全部资产处置、划转、报废事项，重点核查评估与进场交易合规性',
        risk: '国有资产保值增值'
      },
      {
        code: 'P-04',
        name: '职务消费与廉洁从业核查',
        method: '数据分析、抽样检查、访谈',
        dataSource: '费控报销系统、公务卡系统、发票池、HR 薪酬系统',
        sample: '招待、差旅、用车、会议、培训、礼品礼金科目全量分析，异常凭证逐笔抽查',
        risk: '职务消费与廉洁从业'
      },
      {
        code: 'P-05',
        name: '内部控制与风险管理评价',
        method: '访谈、穿行测试、控制测试',
        dataSource: '内控矩阵、风险信息库、制度库、内控评价报告',
        sample: '资金、采购、销售、投资、担保、合同六大重点流程，每个流程抽取 3-5 个关键控制',
        risk: '内控与风险管理'
      },
      {
        code: 'P-06',
        name: '任期目标与考核指标复核',
        method: '重新计算、分析性复核',
        dataSource: '经营业绩考核系统、全面预算系统、统计台账、责任书',
        sample: '对照任期经营责任书逐项复核年度及任期完成值、计分与奖惩兑现',
        risk: '任期目标完成'
      },
      {
        code: 'P-07',
        name: '离任交接完整性检查',
        method: '现场核查、访谈、清单核对',
        dataSource: '离任交接清单、合同系统、印章台账、银行账户清单、档案系统',
        sample: '离任交接全量清单与系统台账、实物逐一核对',
        risk: '离任交接'
      },
      {
        code: 'P-08',
        name: '重大投资担保与资金拆借审计',
        method: '检查、函证、穿透核查',
        dataSource: '投资管理系统、担保台账、司库系统、合同系统、工商信息数据',
        sample: '任期内重大投资、并购、担保、拆借项目全覆盖，穿透至最终用款方',
        risk: '重大经营决策'
      },
      {
        code: 'P-09',
        name: '薪酬激励与权责兑现核查',
        method: '重新计算、函证、数据分析',
        dataSource: 'HR 系统、薪酬发放表、年金与股权激励台账、工资总额清算表',
        sample: '被审计领导人员任期薪酬、绩效年薪、任期激励、递延支付及兼职取酬全量核查',
        risk: '薪酬与激励'
      },
      {
        code: 'P-10',
        name: '经济责任界定与责任划分',
        method: '底稿复核、访谈、会议纪要比对',
        dataSource: '会议纪要、审批流、合同协议、审计工作底稿、整改台账',
        sample: '对每个审计发现事项按直接责任、主管责任、领导责任取证界定',
        risk: '责任界定'
      },
      {
        code: 'P-11',
        name: '以往审计整改结果运用检查',
        method: '抽样检查、跟踪核查',
        dataSource: '审计整改系统、巡视巡察台账、纪检监察移交台账',
        sample: '任期内历次审计、巡视、巡察发现问题整改情况逐项核验',
        risk: '整改落实'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '三重一大决策合规率',
        formula: '合规决策事项数÷抽查决策事项数×100%',
        target: '≥98%',
        actual: '91.2%',
        unit: '%',
        weight: 12,
        score: 92.5,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '经营业绩数据真实率',
        formula: '无重大失真报表年度数÷审计年度数×100%',
        target: '≥99%',
        actual: '96.8%',
        unit: '%',
        weight: 12,
        score: 88.0,
        level: 'B',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '国有资产保值增值率',
        formula: '期末国有权益÷期初国有权益×100%（剔除客观增减因素）',
        target: '≥105%',
        actual: '103.6%',
        unit: '%',
        weight: 11,
        score: 84.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '职务消费合规率',
        formula: '合规职务消费金额÷抽查职务消费金额×100%',
        target: '≥98%',
        actual: '94.1%',
        unit: '%',
        weight: 11,
        score: 81.0,
        level: 'B',
        trend: 'DOWN'
      },
      {
        code: 'I-05',
        name: '内控缺陷整改完成率',
        formula: '已完成整改缺陷数÷认定缺陷总数×100%',
        target: '≥95%',
        actual: '88.4%',
        unit: '%',
        weight: 11,
        score: 78.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '任期考核目标完成度',
        formula: '考核指标实际完成得分÷目标分值×100%',
        target: '100%',
        actual: '92.7%',
        unit: '%',
        weight: 11,
        score: 76.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: '审计发现问题整改率',
        formula: '已闭环问题数÷应整改问题总数×100%',
        target: '≥90%',
        actual: '82.3%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '离任交接完整率',
        formula: '已完整交接事项数÷应交接事项总数×100%',
        target: '100%',
        actual: '87.5%',
        unit: '%',
        weight: 11,
        score: 72.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-09',
        name: '廉洁从业管控有效性',
        formula: '廉洁问题发生数与重大违纪案件数综合评价',
        target: '零重大案件',
        actual: '2 起苗头性问题',
        unit: '项',
        weight: 10,
        score: 89.0,
        level: 'B',
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '决策程序类',
        symptom: '三重一大事项以传签、圈阅或事后补会替代集体决策，会议记录要素不全、表态记录缺失',
        basis: '《经济责任审计规定》及企业三重一大决策制度相关条款',
        handling: '责令补正决策程序、约谈提醒；造成资产损失的依规追究决策责任',
        severity: 'HIGH'
      },
      {
        type: '业绩真实性类',
        symptom: '通过提前确认收入、少计成本费用、随意变更会计估计调节任期利润和考核结果',
        basis: '《中华人民共和国会计法》《企业会计准则》关于会计核算真实性的规定',
        handling: '审计调账、考核扣分、追回或扣减绩效年薪与任期激励',
        severity: 'HIGH'
      },
      {
        type: '资产处置类',
        symptom: '国有资产转让未评估、未进场交易，低价转让或向关联方输送利益',
        basis: '《中华人民共和国企业国有资产法》及企业国有资产交易监督管理制度',
        handling: '追缴损失、确认交易无效线索，移送纪检监察或国资监管机构',
        severity: 'HIGH'
      },
      {
        type: '职务消费类',
        symptom: '超标准接待、虚列会议费培训费套取资金，用于送礼、福利或个人消费',
        basis: '《中央八项规定及其实施细则精神》及企业商务招待管理办法',
        handling: '退赔违规款项，依规依纪给予组织处理或处分',
        severity: 'HIGH'
      },
      {
        type: '资金管理类',
        symptom: '违规对外拆借资金、违规提供担保，未经集体决策和审批',
        basis: '企业资金管理、对外担保管理及司库体系建设相关制度',
        handling: '限期收回资金、解除违规担保，追究决策与审批责任',
        severity: 'HIGH'
      },
      {
        type: '薪酬激励类',
        symptom: '超工资总额发放薪酬、违规发放津贴补贴、兼职取酬未按规定上缴',
        basis: '《中央企业工资总额管理办法》及负责人薪酬制度改革相关规定',
        handling: '清退违规发放部分，相应核减工资总额与负责人薪酬',
        severity: 'MID'
      },
      {
        type: '内控管理类',
        symptom: '关键岗位长期未轮岗、不相容职务未分离、印章 U 盾分管失效',
        basis: '《企业内部控制基本规范》及配套指引',
        handling: '限期完善控制措施，纳入内部控制评价与考核',
        severity: 'MID'
      },
      {
        type: '离任交接类',
        symptom: '离任未移交印章、合同、银行账户、档案及未决诉讼事项，交接清单无双方确认',
        basis: '经济责任审计规定关于离任交接的相关要求',
        handling: '责令限期移交并出具书面交接确认，明确后续责任',
        severity: 'MID'
      },
      {
        type: '整改落实类',
        symptom: '以往审计巡视问题虚假整改、纸面整改，或边改边犯、屡查屡犯',
        basis: '审计整改管理及审计结果运用相关制度',
        handling: '通报批评、重复追责、纳入领导班子和领导人员考核',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '三重一大决策异常识别模型',
        logic: '将决策事项清单与会议纪要、OA 审批流比对，识别应上会未上会、先执行后补会、记录缺失、表决人数不足等异常',
        source: '党委会 OA、总经理办公会系统、三重一大台账',
        hits: 12,
        amountWan: 46000
      },
      {
        name: '任期利润调节疑点模型',
        logic: '识别年末收入集中确认、次年大额冲回、成本费用跨期、关联交易毛利率偏离阈值、减值计提不充分等特征',
        source: 'ERP、财务共享平台、合并报表系统',
        hits: 9,
        amountWan: 3260.5
      },
      {
        name: '职务消费异常识别模型',
        logic: '招待费人均超标准、同票连号、节假日大额报销、会议费与酒店入住清单不匹配、公务卡异常商户等规则组合',
        source: '费控系统、公务卡系统、增值税发票池',
        hits: 23,
        amountWan: 186.4
      },
      {
        name: '资金拆借与担保穿透模型',
        logic: '资金流出至非关联方、担保无反担保措施、担保余额超净资产比例、被担保方与交易对手关联等穿透识别',
        source: '司库系统、担保台账、合同系统、工商信息数据',
        hits: 6,
        amountWan: 23000
      },
      {
        name: '离任交接完整性校验模型',
        logic: '将交接清单与合同、印章、银行账户、档案、未决事项系统数据自动比对，输出缺失与不一致项',
        source: '离任交接清单、合同系统、印章台账、账户清单',
        hits: 14,
        amountWan: 540
      }
    ],
    templates: [
      { name: '经济责任审计通知书（任期/离任）', phase: '计划', required: true },
      { name: '三重一大决策事项核查表', phase: '现场', required: true },
      { name: '任期经营业绩复核工作底稿', phase: '现场', required: true },
      { name: '经济责任审计报告（征求意见稿）', phase: '报告', required: true },
      { name: '经济责任审计发现问题整改台账', phase: '整改', required: true },
      { name: '经济责任审计责任界定表', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 4, findings: 18, amountWan: 1280 },
      { year: '2023', projects: 5, findings: 22, amountWan: 1640 },
      { year: '2024', projects: 6, findings: 27, amountWan: 2130 },
      { year: '2025', projects: 6, findings: 24, amountWan: 1980 },
      { year: '2026', projects: 7, findings: 31, amountWan: 2460 }
    ],
    projects: [
      {
        id: 'sp-econ-01',
        code: 'ZX-2026-101',
        name: '集团本部原总经理陈国栋任期经济责任审计',
        org: '集团总部',
        leader: '罗静',
        period: '2023-01 至 2025-12',
        status: 'ONGOING',
        progress: 65,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 3260.5,
        rectRate: 35,
        planEnd: '2027-01-20',
        teamSize: 7,
        scope: '集团本部及 3 家核心子企业，覆盖重大决策、经营业绩、职务消费与整改情况'
      },
      {
        id: 'sp-econ-02',
        code: 'ZX-2026-102',
        name: '华南区域公司原董事长林慧敏任期经济责任审计',
        org: '华南区域总部',
        leader: '高翔',
        period: '2021-06 至 2025-06',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 1480,
        rectRate: 70,
        planEnd: '2026-12-30',
        teamSize: 5,
        scope: '华南区域总部及广州、深圳、南宁 3 家下属公司任期经济责任'
      },
      {
        id: 'sp-econ-03',
        code: 'ZX-2026-103',
        name: '华东供应链公司原总经理赵启明离任审计',
        org: '华东供应链有限公司',
        leader: '周敏',
        period: '2022-03 至 2026-03',
        status: 'RECTIFYING',
        progress: 80,
        riskLevel: 'HIGH',
        findings: 11,
        amountWan: 5210.8,
        rectRate: 55,
        planEnd: '2027-03-15',
        teamSize: 8,
        scope: '供应链采购、仓储物流、贸易业务及资产处置事项，延伸 6 家供应商'
      },
      {
        id: 'sp-econ-04',
        code: 'ZX-2026-104',
        name: '西部能源公司原党委书记周建华任期审计',
        org: '西部能源有限公司',
        leader: '孙磊',
        period: '2020-01 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 860.2,
        rectRate: 100,
        planEnd: '2026-10-31',
        teamSize: 6,
        scope: '煤炭、电力板块经营业绩、投资项目与安全生产投入'
      },
      {
        id: 'sp-econ-05',
        code: 'ZX-2026-105',
        name: '财务共享中心原主任黄敏任期经济责任审计',
        org: '集团财务共享中心',
        leader: '陈曦',
        period: '2022-01 至 2026-08',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-06-30',
        teamSize: 4,
        scope: '共享中心会计核算、资金结算、系统权限与服务质量考核'
      },
      {
        id: 'sp-econ-06',
        code: 'ZX-2026-106',
        name: '海外发展公司原总裁吴凯任期经济责任审计（暂停）',
        org: '海外发展有限公司',
        leader: '郑海',
        period: '2021-05 至 2026-05',
        status: 'SUSPENDED',
        progress: 40,
        riskLevel: 'HIGH',
        findings: 4,
        amountWan: 2150,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 6,
        scope: '东南亚、中东境外项目佣金、代理协议与外汇资金，待境外资料补齐后恢复'
      }
    ],
    findings: [
      {
        id: 'sf-econ-01',
        code: 'WT-2026-101',
        projectId: 'sp-econ-01',
        projectName: '集团本部原总经理陈国栋任期经济责任审计',
        title: '12 次三重一大事项未见完整会议记录，涉及投资及担保事项金额 46,000 万元',
        basis: '《经济责任审计规定》及集团三重一大决策制度相关条款',
        amountWan: 46000,
        severity: 'HIGH',
        owner: '集团办公室',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-econ-02',
        code: 'WT-2026-102',
        projectId: 'sp-econ-03',
        projectName: '华东供应链公司原总经理赵启明离任审计',
        title: '3,860 万元仓储工程未公开招标即指定施工单位，且存在先施工后补合同',
        basis: '《中华人民共和国招标投标法》及集团采购管理制度相关规定',
        amountWan: 3860,
        severity: 'HIGH',
        owner: '华东供应链公司采购部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-econ-03',
        code: 'WT-2026-103',
        projectId: 'sp-econ-02',
        projectName: '华南区域公司原董事长林慧敏任期经济责任审计',
        title: '向关联房企拆借资金 2,300 万元未经集体决策，截至审计日仍有 800 万元未收回',
        basis: '集团资金管理与对外担保管理制度、《企业内部控制基本规范》',
        amountWan: 2300,
        severity: 'HIGH',
        owner: '华南区域公司财务部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-econ-04',
        code: 'WT-2026-104',
        projectId: 'sp-econ-01',
        projectName: '集团本部原总经理陈国栋任期经济责任审计',
        title: '业务招待费超年度预算 18.6%，部分接待陪餐人数超过规定标准',
        basis: '《中央八项规定及其实施细则精神》及集团商务招待管理办法',
        amountWan: 86.4,
        severity: 'MID',
        owner: '集团行政部',
        dueDate: '2027-03-15',
        status: 'OPEN'
      },
      {
        id: 'sf-econ-05',
        code: 'WT-2026-105',
        projectId: 'sp-econ-04',
        projectName: '西部能源公司原党委书记周建华任期审计',
        title: '离任交接资料不完整，14 份重大合同、3 个银行账户及 2 枚印章未列入交接清单',
        basis: '经济责任审计规定关于离任交接的相关要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '西部能源公司综合管理部',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-econ-06',
        code: 'WT-2026-106',
        projectId: 'sp-econ-03',
        projectName: '华东供应链公司原总经理赵启明离任审计',
        title: '一批叉车及监控设备盘亏原值 540 万元，长期挂账未追责且未取得保险理赔',
        basis: '《企业会计准则》及集团资产管理制度',
        amountWan: 540,
        severity: 'MID',
        owner: '华东供应链公司资产管理部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-econ-07',
        code: 'WT-2026-107',
        projectId: 'sp-econ-06',
        projectName: '海外发展公司原总裁吴凯任期经济责任审计（暂停）',
        title: '境外项目佣金 1,280 万元支付依据不足，未见中介服务成果与合规审查记录',
        basis: '集团境外业务合规管理办法及反商业贿赂相关规定',
        amountWan: 1280,
        severity: 'HIGH',
        owner: '海外发展公司合规部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/policy',
    category: 'accountability',
    name: '政策落实跟踪审计',
    code: 'ZX-ACC-02',
    priority: 'CORE',
    tagline: '跟踪政策落地，督助令行禁止',
    summary:
      '围绕国家重大政策措施和集团战略部署落实情况开展持续跟踪审计，聚焦稳增长、惠民生、防风险、科技创新、乡村振兴等重点任务，揭示政策执行堵点、资金沉淀闲置和敷衍整改问题。审计坚持边审计、边整改、边规范，推动政策红利直达基层和项目。',
    objectives: [
      '检查国家重大政策措施及集团部署在所属单位的分解、执行与见效情况',
      '核查政策相关资金、项目和指标的真实性、合规性与绩效',
      '揭示政策执行中的不作为、慢作为、乱作为及制度性堵点',
      '跟踪政策落实问题整改，推动完善配套制度和执行机制',
      '形成政策落实审计报告与疑点线索，服务管理层决策'
    ],
    scope:
      '覆盖集团本部及承担政策任务的二三级企业，重点审计专项债项目、减税降费、科技创新、稳岗就业、乡村振兴、能源保供、供应链安全等政策落实事项；审计期间以当年为主，重大事项追溯以前年度。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '审计机关对国家重大政策措施落实情况进行审计监督的相关规定',
        usage: '政策跟踪审计立项、取证与报告依据'
      },
      {
        name: '《国务院关于加强审计工作的意见》',
        clause: '持续组织开展对国家重大政策措施落实情况跟踪审计的相关要求',
        usage: '确定跟踪审计频次、重点和结果报告口径'
      },
      {
        name: '《中华人民共和国预算法》及其实施条例',
        clause: '预算执行、转移支付、专项债务和预算绩效管理相关条款',
        usage: '核查政策资金分配、拨付、使用与绩效'
      },
      {
        name: '《政府投资条例》',
        clause: '政府投资项目决策、建设实施、资金安排和监督管理相关规定',
        usage: '审计专项债及财政资金投资项目落地情况'
      },
      {
        name: '《关于进一步深化预算管理制度改革的意见》',
        clause: '强化预算约束、盘活存量资金、项目库管理和绩效管理相关要求',
        usage: '评价资金沉淀、项目储备和绩效目标完成'
      },
      {
        name: '集团重大决策部署督查督办管理办法',
        clause: '政策任务分解、台账管理、督查通报和考核问责相关条款',
        usage: '核对集团内部政策任务台账与落实证据'
      }
    ],
    risks: [
      {
        area: '政策任务分解',
        risk: '政策任务未分解到岗、无台账无时限，以文件落实文件',
        level: 'MID',
        signal: '任务台账缺责任人和节点、转发文件后无执行证据',
        programCode: 'P-01',
        alert: false,
        hits: 8,
        amountWan: 0
      },
      {
        area: '专项资金使用',
        risk: '政策资金拨付滞后、沉淀闲置，或挤占挪用至一般性支出',
        level: 'HIGH',
        signal: '资金到账超 6 个月未使用、年末突击花钱、专款未专用',
        programCode: 'P-02',
        alert: true,
        hits: 11,
        amountWan: 8600
      },
      {
        area: '专项债项目',
        risk: '专项债项目储备不实、收益覆盖不足、资金闲置或挪用，项目进度严重滞后',
        level: 'HIGH',
        signal: '项目开工率低、债券资金趴账、收益测算与实际偏差大',
        programCode: 'P-03',
        alert: true,
        hits: 7,
        amountWan: 12400
      },
      {
        area: '减税降费执行',
        risk: '违规征收过头税费、应享未享政策红利，或虚增减免数据',
        level: 'MID',
        signal: '退税办理超时、收费项目仍在征收、减免台账与税务系统不一致',
        programCode: 'P-04',
        alert: false,
        hits: 5,
        amountWan: 320
      },
      {
        area: '科技创新政策',
        risk: '研发加计扣除、科研补助申报材料不实，政策资金未用于研发',
        level: 'HIGH',
        signal: '研发人员工时与项目不匹配、补助资金用于日常经费、重复申报',
        programCode: 'P-05',
        alert: true,
        hits: 6,
        amountWan: 1750
      },
      {
        area: '乡村振兴与民生',
        risk: '帮扶资金、稳岗补贴、民生保障资金发放不到位或被截留',
        level: 'HIGH',
        signal: '补贴名单重复、发放延迟、帮扶项目收益未分红',
        programCode: 'P-06',
        alert: true,
        hits: 9,
        amountWan: 980
      },
      {
        area: '整改与长效机制',
        risk: '政策跟踪审计发现问题整改敷衍，同类问题反复发生，配套制度未完善',
        level: 'MID',
        signal: '整改报告无佐证、追责不到位、制度修订滞后',
        programCode: 'P-07',
        alert: false,
        hits: 13,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '政策任务台账与落实机制检查',
        method: '文件检查、访谈、台账核对',
        dataSource: '督查督办系统、OA 收发文、政策任务分解台账',
        sample: '选取年度重点政策任务清单，逐项核对分解文件、责任人、节点与佐证材料',
        risk: '政策任务分解'
      },
      {
        code: 'P-02',
        name: '政策资金分配拨付使用审计',
        method: '数据分析、重新计算、函证',
        dataSource: '预算系统、财务共享、司库系统、财政支付系统',
        sample: '覆盖全部政策专项资金，抽取金额前 30% 及长期沉淀资金逐笔核查',
        risk: '专项资金使用'
      },
      {
        code: 'P-03',
        name: '专项债与政府投资项目跟踪',
        method: '现场核查、进度比对、收益复算',
        dataSource: '专项债项目库、投资管理系统、工程台账、银行监管账户',
        sample: '在建专项债项目全覆盖，重点核查开工、投资完成、资金使用与收益实现',
        risk: '专项债项目'
      },
      {
        code: 'P-04',
        name: '减税降费与惠企政策核查',
        method: '数据分析、抽样检查、函证',
        dataSource: '税务系统、发票系统、社保系统、收费目录清单',
        sample: '按税种和费种抽取减免退税记录，延伸核查缴费企业与政策享受主体',
        risk: '减税降费执行'
      },
      {
        code: 'P-05',
        name: '科技创新政策落实审计',
        method: '数据分析、穿行测试、现场核查',
        dataSource: '科研管理系统、研发辅助账、加计扣除申报系统、HR 工时系统',
        sample: '抽查研发项目及补助项目，核对立项、工时、领料、成果与资金流向',
        risk: '科技创新政策'
      },
      {
        code: 'P-06',
        name: '乡村振兴与民生资金审计',
        method: '数据分析、入户核查、函证',
        dataSource: '乡村振兴资金台账、社保发放系统、帮扶项目库、银行代发数据',
        sample: '补贴对象名单全量比对，抽取一定比例受益对象电话或入户核实',
        risk: '乡村振兴与民生'
      },
      {
        code: 'P-07',
        name: '政策问题整改与制度完善跟踪',
        method: '跟踪检查、抽样验证、访谈',
        dataSource: '审计整改系统、督查通报、制度库',
        sample: '历次跟踪审计问题逐项核验整改证据与制度修订情况',
        risk: '整改与长效机制'
      },
      {
        code: 'P-08',
        name: '能源保供与供应链安全政策核查',
        method: '数据分析、现场核查',
        dataSource: '生产调度系统、库存系统、采购合同系统、长协台账',
        sample: '重点能源品种库存、长协履约和保供任务完成情况',
        risk: '保供与供应链安全'
      },
      {
        code: 'P-09',
        name: '政策绩效目标评价',
        method: '绩效评价、对比分析、问卷调查',
        dataSource: '预算绩效系统、业务统计系统、第三方评价报告',
        sample: '选取政策资金规模大、社会关注度高的 5-8 个项目开展绩效评价',
        risk: '政策绩效'
      },
      {
        code: 'P-10',
        name: '政策落实舆情与举报线索核查',
        method: '线索核查、访谈、延伸审计',
        dataSource: '信访举报系统、舆情监测平台、12345 工单',
        sample: '审计期间涉及政策落实的举报和舆情线索逐项核查',
        risk: '政策执行堵点'
      },
      {
        code: 'P-11',
        name: '跨部门政策协同机制评价',
        method: '访谈、流程穿行、文件分析',
        dataSource: '联席会议纪要、联合发文、协同办公流程',
        sample: '选取需要多部门协同的政策事项，评价职责边界、数据共享和联动效率',
        risk: '协同机制'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '政策任务分解覆盖率',
        formula: '已分解到岗任务数÷应分解任务总数×100%',
        target: '100%',
        actual: '96.4%',
        unit: '%',
        weight: 12,
        score: 90.0,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '政策资金拨付及时率',
        formula: '按期拨付资金笔数÷应拨付笔数×100%',
        target: '≥98%',
        actual: '91.7%',
        unit: '%',
        weight: 12,
        score: 83.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '政策资金闲置率',
        formula: '沉淀超 6 个月资金÷政策资金总额×100%',
        target: '≤3%',
        actual: '7.8%',
        unit: '%',
        weight: 11,
        score: 74.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '专项债项目开工率',
        formula: '已开工项目数÷已发行债券项目数×100%',
        target: '≥95%',
        actual: '88.9%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '惠企政策应享尽享率',
        formula: '实际享受优惠主体数÷符合条件主体数×100%',
        target: '≥97%',
        actual: '93.2%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '民生资金发放准确率',
        formula: '准确发放金额÷发放总额×100%',
        target: '≥99.5%',
        actual: '98.1%',
        unit: '%',
        weight: 11,
        score: 87.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '政策问题整改完成率',
        formula: '已整改问题数÷跟踪审计发现问题数×100%',
        target: '≥90%',
        actual: '84.6%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '政策绩效目标达成率',
        formula: '绩效目标达标指标数÷评价指标总数×100%',
        target: '≥90%',
        actual: '85.3%',
        unit: '%',
        weight: 11,
        score: 78.5,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-09',
        name: '政策线索移送与成案率',
        formula: '成案线索数÷移送线索数×100%',
        target: '≥60%',
        actual: '66.7%',
        unit: '%',
        weight: 10,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '落实不到位类',
        symptom: '以会议落实会议、以文件落实文件，任务无台账、无时限、无责任人，执行证据缺失',
        basis: '国务院关于加强审计工作的意见及集团督查督办制度',
        handling: '通报约谈、责令限期分解落实，纳入绩效考核',
        severity: 'MID'
      },
      {
        type: '资金闲置类',
        symptom: '政策资金到账后长期趴账、项目储备不足，年末突击花钱或被统筹用于一般性支出',
        basis: '《预算法》及财政资金管理、盘活存量资金相关规定',
        handling: '收回统筹、调整项目库，追究资金管理责任',
        severity: 'HIGH'
      },
      {
        type: '项目进度类',
        symptom: '专项债项目未按期开工、投资完成率低，收益测算虚高、债券资金挪作他用',
        basis: '《政府投资条例》及地方政府专项债券管理相关规定',
        handling: '督促加快建设、调整债券用途，涉嫌违规的移送处理',
        severity: 'HIGH'
      },
      {
        type: '税费征收类',
        symptom: '违规征收过头税费、集中清欠，或对符合条件企业拖延办理退税减税',
        basis: '《税收征收管理法》及减税降费政策相关规定',
        handling: '责令退付、纠正征收行为，追究执法责任',
        severity: 'HIGH'
      },
      {
        type: '科研政策类',
        symptom: '虚构研发项目和人员工时骗取加计扣除或财政补助，补助资金用于日常经营',
        basis: '研发费用加计扣除政策及中央财政科研项目资金管理规定',
        handling: '追缴税款和补助、取消申报资格，移送税务或纪检',
        severity: 'HIGH'
      },
      {
        type: '民生资金类',
        symptom: '补贴名单重复享受、冒领截留，帮扶项目收益未按约定分红到户',
        basis: '乡村振兴衔接资金管理办法及社会救助相关规定',
        handling: '追回资金、补发到位，移交问题线索',
        severity: 'HIGH'
      },
      {
        type: '数据造假类',
        symptom: '虚报政策落实数据、伪造受益对象和项目进度，考核材料与系统记录不符',
        basis: '《中华人民共和国统计法》及政绩考核相关纪律要求',
        handling: '纠正数据、通报批评，依规追责问责',
        severity: 'HIGH'
      },
      {
        type: '整改敷衍类',
        symptom: '跟踪审计问题虚假整改、边改边犯，未完善制度机制导致同类问题重复发生',
        basis: '审计整改及结果运用相关制度',
        handling: '挂牌督办、重复追责，约谈单位主要负责人',
        severity: 'MID'
      },
      {
        type: '协同梗阻类',
        symptom: '跨部门政策事项职责不清、数据不共享，企业办事多头跑、政策兑现周期长',
        basis: '优化营商环境及政务服务相关规定',
        handling: '提出审计建议、推动流程再造和数据共享',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '政策资金沉淀闲置识别模型',
        logic: '按资金到账日与支付日计算闲置天数，识别超 6 个月未使用、年末集中支付、支付用途与政策方向不符的资金',
        source: '预算系统、财务共享、司库系统',
        hits: 11,
        amountWan: 8600
      },
      {
        name: '专项债项目进度偏离模型',
        logic: '比对债券发行、项目开工、投资完成、资金支付和收益实现曲线，识别进度滞后与收益覆盖不足项目',
        source: '专项债项目库、投资系统、监管账户流水',
        hits: 7,
        amountWan: 12400
      },
      {
        name: '惠企政策应享未享匹配模型',
        logic: '将税务登记、社保缴纳、研发投入数据与优惠政策条件规则匹配，输出符合条件但未申报主体清单',
        source: '税务系统、社保系统、ERP 研发模块',
        hits: 15,
        amountWan: 2100
      },
      {
        name: '民生补贴重复冒领模型',
        logic: '对身份证号、银行卡号、联系方式进行跨批次、跨地区比对，识别重复享受、死亡冒领和关系人代领',
        source: '补贴发放系统、公安民政数据、银行代发流水',
        hits: 9,
        amountWan: 980
      },
      {
        name: '政策落实舆情热点模型',
        logic: '归集 12345 工单、信访举报和舆情文本，按政策主题聚类，识别高频投诉和潜在堵点',
        source: '工单系统、信访系统、舆情平台',
        hits: 26,
        amountWan: 0
      }
    ],
    templates: [
      { name: '政策落实跟踪审计实施方案', phase: '计划', required: true },
      { name: '政策任务分解与落实情况检查表', phase: '现场', required: true },
      { name: '政策资金使用核查底稿', phase: '现场', required: true },
      { name: '跟踪审计报告（阶段性/年度）', phase: '报告', required: true },
      { name: '政策落实问题整改台账', phase: '整改', required: true },
      { name: '政策绩效评价指标评分表', phase: '报告', required: false }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 14, amountWan: 6200 },
      { year: '2023', projects: 4, findings: 19, amountWan: 9800 },
      { year: '2024', projects: 5, findings: 23, amountWan: 13500 },
      { year: '2025', projects: 5, findings: 21, amountWan: 11200 },
      { year: '2026', projects: 6, findings: 28, amountWan: 15600 }
    ],
    projects: [
      {
        id: 'sp-policy-01',
        code: 'ZX-2026-111',
        name: '集团稳增长与专项债项目落实跟踪审计',
        org: '集团总部及 6 家二级单位',
        leader: '罗静',
        period: '2026-01 至 2026-12',
        status: 'ONGOING',
        progress: 70,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 12400,
        rectRate: 40,
        planEnd: '2027-01-31',
        teamSize: 8,
        scope: '12 个专项债项目、8.6 亿元政策资金及重大投资项目进度'
      },
      {
        id: 'sp-policy-02',
        code: 'ZX-2026-112',
        name: '减税降费与惠企政策落实专项审计',
        org: '财务共享中心、税务管理部',
        leader: '唐悦',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 92,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 320,
        rectRate: 65,
        planEnd: '2026-12-25',
        teamSize: 5,
        scope: '增值税留抵退税、研发加计扣除、社保降费等政策执行'
      },
      {
        id: 'sp-policy-03',
        code: 'ZX-2026-113',
        name: '科技创新政策资金落实审计',
        org: '科技与数字化部、3 家研究院',
        leader: '许文',
        period: '2026-02 至 2026-10',
        status: 'RECTIFYING',
        progress: 82,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 1750,
        rectRate: 50,
        planEnd: '2027-02-28',
        teamSize: 6,
        scope: '科研补助、加计扣除、首台套政策及研发项目真实性'
      },
      {
        id: 'sp-policy-04',
        code: 'ZX-2026-114',
        name: '乡村振兴帮扶资金与项目审计',
        org: '乡村振兴办公室、定点帮扶县',
        leader: '梁军',
        period: '2025-11 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 980,
        rectRate: 100,
        planEnd: '2026-09-20',
        teamSize: 5,
        scope: '定点帮扶资金、产业帮扶项目、消费帮扶和就业帮扶'
      },
      {
        id: 'sp-policy-05',
        code: 'ZX-2026-115',
        name: '能源保供与供应链安全政策跟踪审计',
        org: '能源事业部、采购中心',
        leader: '韩冰',
        period: '2026-06 至 2027-01',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-31',
        teamSize: 4,
        scope: '煤炭天然气保供、长协履约、关键原材料库存与替代供应'
      },
      {
        id: 'sp-policy-06',
        code: 'ZX-2026-116',
        name: '民生保障政策落实回头看（暂停）',
        org: '人力资源部、工会',
        leader: '冯丽',
        period: '2026-04 至 2026-11',
        status: 'SUSPENDED',
        progress: 35,
        riskLevel: 'LOW',
        findings: 3,
        amountWan: 120,
        rectRate: 30,
        planEnd: '2027-01-20',
        teamSize: 3,
        scope: '稳岗补贴、困难帮扶、农民工工资支付保障，待社保数据接口开通恢复'
      }
    ],
    findings: [
      {
        id: 'sf-policy-01',
        code: 'WT-2026-111',
        projectId: 'sp-policy-01',
        projectName: '集团稳增长与专项债项目落实跟踪审计',
        title: '3 个专项债项目债券资金 12,400 万元到账超 8 个月未使用，项目开工率不足 60%',
        basis: '专项债券管理及预算执行相关规定',
        amountWan: 12400,
        severity: 'HIGH',
        owner: '投资管理部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-policy-02',
        code: 'WT-2026-112',
        projectId: 'sp-policy-02',
        projectName: '减税降费与惠企政策落实专项审计',
        title: '对 12 户企业违规收取非税收入 320 万元，未按规定办理退费',
        basis: '《税收征收管理法》及减税降费政策相关规定',
        amountWan: 320,
        severity: 'HIGH',
        owner: '税务管理部',
        dueDate: '2026-12-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-policy-03',
        code: 'WT-2026-113',
        projectId: 'sp-policy-03',
        projectName: '科技创新政策资金落实审计',
        title: '2 个研发项目虚构人员工时申报加计扣除，涉及税额及补助 1,750 万元',
        basis: '研发费用加计扣除政策及科研资金管理规定',
        amountWan: 1750,
        severity: 'HIGH',
        owner: '科技与数字化部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-policy-04',
        code: 'WT-2026-114',
        projectId: 'sp-policy-04',
        projectName: '乡村振兴帮扶资金与项目审计',
        title: '帮扶产业项目收益 186 万元未按约定分红，5 名村干部亲属违规享受补贴',
        basis: '衔接推进乡村振兴补助资金管理办法',
        amountWan: 186,
        severity: 'HIGH',
        owner: '乡村振兴办公室',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-policy-05',
        code: 'WT-2026-117',
        projectId: 'sp-policy-01',
        projectName: '集团稳增长与专项债项目落实跟踪审计',
        title: '2 个项目收益测算虚高，预计年收益覆盖倍数仅 0.7 倍，存在偿债风险',
        basis: '专项债券项目收益与融资自求平衡相关要求',
        amountWan: 0,
        severity: 'MID',
        owner: '计划财务部',
        dueDate: '2027-03-15',
        status: 'OPEN'
      },
      {
        id: 'sf-policy-06',
        code: 'WT-2026-115',
        projectId: 'sp-policy-01',
        projectName: '集团稳增长与专项债项目落实跟踪审计',
        title: '3 个专项债项目绩效目标未量化，绩效运行监控表填报不完整',
        basis: '预算绩效管理及专项债管理相关要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '投资管理部',
        dueDate: '2027-03-15',
        status: 'OPEN'
      },
      {
        id: 'sf-policy-07',
        code: 'WT-2026-116',
        projectId: 'sp-policy-06',
        projectName: '民生保障政策落实回头看（暂停）',
        title: '稳岗补贴 120 万元发放名单与参保人员不一致，疑似重复申领',
        basis: '稳岗返还政策及社保基金管理规定',
        amountWan: 120,
        severity: 'MID',
        owner: '人力资源部',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/performance',
    category: 'accountability',
    name: '绩效审计',
    code: 'ZX-ACC-03',
    priority: 'COMMON',
    tagline: '评投入产出，促提质增效',
    summary:
      '围绕经济性、效率性、效果性和公平性，对预算支出、重大项目、政策实施和企业经营活动开展绩效审计，评价绩效目标合理性、执行监控有效性和产出效益真实性。审计结果与预算安排、资源配置和考核问责挂钩，推动从“花钱必问效”向“无效必问责”转变。',
    objectives: [
      '评价绩效目标设置的科学性、指标可量化性和目标与预算的匹配度',
      '核查绩效运行监控、绩效自评和第三方评价的真实性与规范性',
      '衡量资源投入、产出和效果，揭示损失浪费、低效无效和闲置沉淀',
      '分析绩效偏差原因，提出改进流程、优化资源配置的审计建议',
      '推动绩效结果与预算安排、考核奖惩和政策调整挂钩'
    ],
    scope:
      '覆盖集团本部及二级单位年度预算支出、重大投资与技改项目、专项经费、政策补贴和重点业务板块，重点选择资金量大、社会影响广、绩效目标明确的项目；审计期间以当年预算年度为主，重大项目延伸全周期。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '审计机关对财政收支、财务收支的真实、合法和效益进行审计监督的相关条款',
        usage: '绩效审计的法律依据和效益评价边界'
      },
      {
        name: '《中华人民共和国预算法》及其实施条例',
        clause: '预算绩效管理、绩效目标、绩效评价和评价结果应用相关规定',
        usage: '评价预算编制、执行与绩效结果应用'
      },
      {
        name: '《中共中央 国务院关于全面实施预算绩效管理的意见》',
        clause: '全方位、全过程、全覆盖预算绩效管理体系及绩效结果刚性约束要求',
        usage: '构建绩效审计评价框架和问题定性口径'
      },
      {
        name: '《项目支出绩效评价管理办法》',
        clause: '绩效评价原则、指标体系、评价方法、结果分级和应用相关条款',
        usage: '开展项目支出绩效评价与评分复核'
      },
      {
        name: '《中央企业负责人经营业绩考核办法》',
        clause: '效益效率、创新驱动、风险管控等考核指标与计分规则',
        usage: '将绩效审计发现与经营业绩考核衔接'
      },
      {
        name: '集团全面预算管理与绩效评价管理制度',
        clause: '绩效目标申报、运行监控、自评复核、结果应用和问责相关规定',
        usage: '核对集团内部绩效管理制度执行情况'
      }
    ],
    risks: [
      {
        area: '绩效目标管理',
        risk: '绩效目标虚化、指标不可量化，目标与预算资金不匹配，年中随意调整',
        level: 'MID',
        signal: '指标全部为定性描述、目标值明显偏低、调整无审批',
        programCode: 'P-01',
        alert: false,
        hits: 10,
        amountWan: 0
      },
      {
        area: '预算执行效率',
        risk: '预算执行率低、资金沉淀，年末突击花钱，项目延期交付',
        level: 'HIGH',
        signal: '三季度执行率低于 50%、12 月支出占比超 35%、验收延期',
        programCode: 'P-02',
        alert: true,
        hits: 14,
        amountWan: 7600
      },
      {
        area: '产出与效果',
        risk: '项目产出数量质量不达标，经济效益和社会效益未实现，绩效自评失真',
        level: 'HIGH',
        signal: '验收报告与现场不符、满意度调查样本集中、效益测算无依据',
        programCode: 'P-03',
        alert: true,
        hits: 8,
        amountWan: 4300
      },
      {
        area: '成本经济性',
        risk: '采购价格偏高、人员与运维成本超支、重复建设和资源闲置',
        level: 'MID',
        signal: '同类采购价格偏离市场均价、设备利用率低、系统重复建设',
        programCode: 'P-04',
        alert: false,
        hits: 12,
        amountWan: 2100
      },
      {
        area: '绩效监控',
        risk: '运行监控流于形式，偏差未预警、未纠偏，绩效评价第三方机构质量失控',
        level: 'MID',
        signal: '监控表长期“正常”、评价机构与被评单位存在关联',
        programCode: 'P-05',
        alert: false,
        hits: 6,
        amountWan: 380
      },
      {
        area: '结果应用',
        risk: '绩效评价结果未与预算安排、考核和问责挂钩，同类问题反复出现',
        level: 'LOW',
        signal: '低效项目次年仍获预算、评价结果未公开通报',
        programCode: 'P-06',
        alert: false,
        hits: 5,
        amountWan: 0
      },
      {
        area: '政策与项目公平性',
        risk: '补贴和资源分配向特定对象倾斜，受益面窄，公平性和可持续性不足',
        level: 'MID',
        signal: '补贴集中度异常、申报门槛排他、受益对象满意度低',
        programCode: 'P-07',
        alert: true,
        hits: 4,
        amountWan: 1500
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '绩效目标与预算匹配性审查',
        method: '文件检查、重新计算、访谈',
        dataSource: '预算系统、绩效目标库、项目库、责任书',
        sample: '抽取预算金额前 30% 项目，逐项审查产出、效益、满意度指标及目标值',
        risk: '绩效目标管理'
      },
      {
        code: 'P-02',
        name: '预算执行进度与资金效益分析',
        method: '数据分析、趋势分析、重新计算',
        dataSource: '预算系统、财务共享、司库系统、项目管理系统',
        sample: '按季度分析执行率，对沉淀资金和年末突击支出项目逐笔核查',
        risk: '预算执行效率'
      },
      {
        code: 'P-03',
        name: '项目产出与效果现场评价',
        method: '现场核查、问卷调查、对比分析',
        dataSource: '验收报告、业务系统、设备台账、满意度调查数据',
        sample: '选取 6-10 个重点项目开展现场核验和受益对象访谈',
        risk: '产出与效果'
      },
      {
        code: 'P-04',
        name: '成本经济性与采购价格审计',
        method: '比价分析、重新计算、函证',
        dataSource: '采购系统、合同系统、价格库、ERP',
        sample: '抽取主要物资和服务采购，与历史价、市场价和电商价比对',
        risk: '成本经济性'
      },
      {
        code: 'P-05',
        name: '绩效运行监控与自评质量复核',
        method: '穿行测试、复核计算、访谈',
        dataSource: '绩效监控表、自评报告、第三方评价底稿',
        sample: '复核全部重点项目自评数据，抽查第三方评价工作底稿和机构独立性',
        risk: '绩效监控'
      },
      {
        code: 'P-06',
        name: '绩效结果应用与整改跟踪',
        method: '抽样检查、跟踪核查',
        dataSource: '预算安排文件、考核系统、整改台账',
        sample: '检查上年绩效评价结果在预算、考核、问责中的应用情况',
        risk: '结果应用'
      },
      {
        code: 'P-07',
        name: '政策公平性与可持续性评价',
        method: '数据分析、问卷调查、访谈',
        dataSource: '补贴发放系统、受益对象台账、行业统计数据',
        sample: '对补贴类、帮扶类政策开展受益结构和公平性分析',
        risk: '政策与项目公平性'
      },
      {
        code: 'P-08',
        name: '资产与资源利用效率审计',
        method: '现场核查、数据分析',
        dataSource: '资产管理系统、设备物联网、房产台账、IT 资产台账',
        sample: '抽查闲置设备、房产、系统和数据资源利用率',
        risk: '资源闲置浪费'
      },
      {
        code: 'P-09',
        name: '绩效管理信息化支撑评价',
        method: '系统穿行、数据校验',
        dataSource: '预算绩效一体化系统、BI 看板',
        sample: '测试指标库、监控预警、评价打分和结果应用功能闭环',
        risk: '绩效信息化'
      },
      {
        code: 'P-10',
        name: '绩效审计指标体系与评分复核',
        method: '重新计算、专家论证',
        dataSource: '绩效评价指标库、评分表、佐证材料',
        sample: '对审计组评分逐项复算，核对评分依据和扣分证据',
        risk: '评价质量'
      },
      {
        code: 'P-11',
        name: '低效无效项目退出机制检查',
        method: '对比分析、访谈',
        dataSource: '项目库、预算调整文件、退出清单',
        sample: '检查连续两年绩效低下项目的压减、调整和退出情况',
        risk: '结果应用'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '绩效目标编报完整率',
        formula: '已编报量化目标项目数÷应编报项目数×100%',
        target: '100%',
        actual: '95.8%',
        unit: '%',
        weight: 12,
        score: 88.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '预算执行均衡率',
        formula: '各季度执行进度与时间进度偏差在 ±10% 内的项目占比',
        target: '≥85%',
        actual: '72.4%',
        unit: '%',
        weight: 12,
        score: 76.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-03',
        name: '重点项目绩效目标达成率',
        formula: '达标绩效指标数÷设定指标总数×100%',
        target: '≥90%',
        actual: '81.6%',
        unit: '%',
        weight: 11,
        score: 79.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '资金沉淀率',
        formula: '年末结余结转资金÷年度预算总额×100%',
        target: '≤5%',
        actual: '9.3%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-05',
        name: '采购成本节约率',
        formula: '（预算价-中标价）÷预算价×100%',
        target: '≥8%',
        actual: '6.1%',
        unit: '%',
        weight: 11,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '项目验收一次通过率',
        formula: '一次验收通过项目数÷验收项目总数×100%',
        target: '≥90%',
        actual: '84.2%',
        unit: '%',
        weight: 11,
        score: 82.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '绩效自评真实率',
        formula: '复核无重大偏差自评项目数÷复核项目数×100%',
        target: '≥95%',
        actual: '86.7%',
        unit: '%',
        weight: 11,
        score: 80.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-08',
        name: '绩效结果应用率',
        formula: '评价结果应用于预算调整/考核的项目数÷评价项目总数×100%',
        target: '≥80%',
        actual: '68.9%',
        unit: '%',
        weight: 11,
        score: 74.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '受益对象满意度',
        formula: '满意度调查满意及以上样本占比',
        target: '≥90%',
        actual: '87.3%',
        unit: '%',
        weight: 10,
        score: 85.5,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '目标虚设类',
        symptom: '绩效目标以定性描述为主、指标不可衡量，目标值照搬上年或明显偏低，与预算规模不匹配',
        basis: '《项目支出绩效评价管理办法》及全面实施预算绩效管理意见',
        handling: '退回重编目标、压减低效预算，通报批评',
        severity: 'MID'
      },
      {
        type: '执行低效类',
        symptom: '预算执行率低、资金大量结转沉淀，年末突击花钱，项目延期且无正当理由',
        basis: '《预算法》关于预算执行和结余资金管理的规定',
        handling: '收回沉淀资金、调整预算，约谈项目负责人',
        severity: 'HIGH'
      },
      {
        type: '产出不实类',
        symptom: '项目数量、质量指标未完成却自评满分，验收材料造假，设备采购后长期闲置',
        basis: '《项目支出绩效评价管理办法》及财务资产管理规定',
        handling: '调减绩效评分、追回资金，追究弄虚作假责任',
        severity: 'HIGH'
      },
      {
        type: '效益低下类',
        symptom: '项目建成后利用率低、营收和回收期达不到可研预测，重复建设造成资源浪费',
        basis: '投资管理与绩效评价相关制度',
        handling: '纳入低效资产处置、责任追溯和投资后评价',
        severity: 'HIGH'
      },
      {
        type: '成本失控类',
        symptom: '采购价格明显高于市场公允价，运维费、人员费超概算，存在利益输送嫌疑',
        basis: '《招标投标法》《政府采购法》及集团采购制度',
        handling: '重新核价、追责索赔，线索移送纪检监察',
        severity: 'HIGH'
      },
      {
        type: '监控失效类',
        symptom: '绩效运行监控表长期填报“正常”，出现重大偏差未预警、未纠偏',
        basis: '预算绩效管理全过程监控相关要求',
        handling: '责令完善监控机制，纳入绩效考核扣分',
        severity: 'MID'
      },
      {
        type: '评价失真类',
        symptom: '第三方评价机构未独立取证，自评与评价报告数据矛盾，评价结果“走过场”',
        basis: '第三方绩效评价机构管理相关规定',
        handling: '更换评价机构、扣减服务费用，通报评价质量问题',
        severity: 'MID'
      },
      {
        type: '结果不用类',
        symptom: '绩效评价结果未与下年预算、考核和问责挂钩，低效项目持续获得资金',
        basis: '全面实施预算绩效管理意见关于结果刚性约束的要求',
        handling: '强制挂钩预算安排，建立低效项目退出机制',
        severity: 'MID'
      },
      {
        type: '分配不公类',
        symptom: '补贴资金分配标准不透明、受益集中于少数对象，存在排他性门槛',
        basis: '财政资金分配管理及公平竞争审查相关规定',
        handling: '完善分配办法、公开公示，纠正违规分配',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '预算执行进度异常模型',
        logic: '按月计算执行率与时间进度偏差，识别三季度执行率低于阈值、12 月支出占比异常、结转资金超期等特征',
        source: '预算系统、财务共享、司库系统',
        hits: 14,
        amountWan: 7600
      },
      {
        name: '项目产出绩效偏离模型',
        logic: '比对可研目标、合同约定、验收结果与实际业务数据，识别产出数量质量不达标和效益偏差超 30% 项目',
        source: '项目管理系统、验收系统、业务系统',
        hits: 8,
        amountWan: 4300
      },
      {
        name: '采购价格公允性模型',
        logic: '将采购中标价与历史成交价、电商价、行业价格库比对，偏离率超 15% 触发疑点',
        source: '采购系统、价格库、电商平台数据',
        hits: 12,
        amountWan: 2100
      },
      {
        name: '资产闲置利用率模型',
        logic: '结合资产台账、物联网开机率、房产出租率和系统访问日志，识别闲置超 6 个月资产',
        source: '资产管理系统、IoT 平台、IT 资产系统',
        hits: 19,
        amountWan: 3400
      },
      {
        name: '绩效自评数据一致性模型',
        logic: '自动比对自评报告、绩效监控表、财务账和业务系统指标值，输出不一致清单',
        source: '绩效一体化系统、财务系统、业务系统',
        hits: 23,
        amountWan: 0
      }
    ],
    templates: [
      { name: '绩效审计实施方案与指标体系', phase: '计划', required: true },
      { name: '绩效目标与预算匹配审查表', phase: '现场', required: true },
      { name: '项目绩效现场评价底稿', phase: '现场', required: true },
      { name: '绩效审计报告（含问题清单）', phase: '报告', required: true },
      { name: '绩效问题整改与结果应用台账', phase: '整改', required: true },
      { name: '受益对象满意度调查问卷模板', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 4, findings: 16, amountWan: 5400 },
      { year: '2023', projects: 5, findings: 20, amountWan: 6900 },
      { year: '2024', projects: 6, findings: 24, amountWan: 8800 },
      { year: '2025', projects: 6, findings: 22, amountWan: 7900 },
      { year: '2026', projects: 7, findings: 26, amountWan: 9600 }
    ],
    projects: [
      {
        id: 'sp-perf-01',
        code: 'ZX-2026-121',
        name: '2026 年度重点预算项目绩效审计',
        org: '集团财务部及 8 家二级单位',
        leader: '罗静',
        period: '2026-01 至 2026-12',
        status: 'ONGOING',
        progress: 60,
        riskLevel: 'MID',
        findings: 8,
        amountWan: 7600,
        rectRate: 30,
        planEnd: '2027-02-28',
        teamSize: 7,
        scope: '预算金额 500 万元以上项目 42 个，覆盖资本性支出和专项经费'
      },
      {
        id: 'sp-perf-02',
        code: 'ZX-2026-122',
        name: '智能制造技改项目绩效审计',
        org: '制造事业部、3 家工厂',
        leader: '高翔',
        period: '2024-06 至 2026-06',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 4300,
        rectRate: 60,
        planEnd: '2026-12-31',
        teamSize: 6,
        scope: '12 个技改项目投资完成、产能利用、达产达效与回收期'
      },
      {
        id: 'sp-perf-03',
        code: 'ZX-2026-123',
        name: '信息化建设与数字化投入绩效审计',
        org: '科技与数字化部',
        leader: '许文',
        period: '2025-01 至 2026-09',
        status: 'RECTIFYING',
        progress: 78,
        riskLevel: 'MID',
        findings: 9,
        amountWan: 2100,
        rectRate: 45,
        planEnd: '2027-01-31',
        teamSize: 5,
        scope: '38 个信息系统项目的重复建设、利用率和运维成本'
      },
      {
        id: 'sp-perf-04',
        code: 'ZX-2026-124',
        name: '市场推广与品牌费用绩效审计',
        org: '市场部、品牌中心',
        leader: '唐悦',
        period: '2026-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 1500,
        rectRate: 100,
        planEnd: '2026-10-15',
        teamSize: 4,
        scope: '广告投放、展会、渠道补贴的投入产出与公平性'
      },
      {
        id: 'sp-perf-05',
        code: 'ZX-2026-125',
        name: '科研专项资金绩效评价',
        org: '科技与数字化部、研究院',
        leader: '陈曦',
        period: '2026-03 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 4,
        scope: '重点研发计划项目经费使用与成果转化绩效'
      },
      {
        id: 'sp-perf-06',
        code: 'ZX-2026-126',
        name: '海外营销网络建设绩效审计（暂停）',
        org: '海外发展公司',
        leader: '郑海',
        period: '2025-06 至 2026-10',
        status: 'SUSPENDED',
        progress: 45,
        riskLevel: 'HIGH',
        findings: 4,
        amountWan: 980,
        rectRate: 25,
        planEnd: '2027-03-31',
        teamSize: 5,
        scope: '境外 16 个办事处和展厅投入产出，待境外数据核对恢复'
      }
    ],
    findings: [
      {
        id: 'sf-perf-01',
        code: 'WT-2026-121',
        projectId: 'sp-perf-01',
        projectName: '2026 年度重点预算项目绩效审计',
        title: '11 个项目预算执行率低于 50%，沉淀资金 7,600 万元，其中 4 个项目年末突击支出',
        basis: '《预算法》及结余结转资金管理规定',
        amountWan: 7600,
        severity: 'HIGH',
        owner: '集团财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-perf-02',
        code: 'WT-2026-122',
        projectId: 'sp-perf-02',
        projectName: '智能制造技改项目绩效审计',
        title: '3 条产线达产率不足 60%，可研预测收益偏差超过 40%，涉及投资 4,300 万元',
        basis: '投资项目绩效评价及投资后评价制度',
        amountWan: 4300,
        severity: 'HIGH',
        owner: '制造事业部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-perf-03',
        code: 'WT-2026-123',
        projectId: 'sp-perf-03',
        projectName: '信息化建设与数字化投入绩效审计',
        title: '7 个系统功能重复建设，年均运维费 2,100 万元，部分系统月活率不足 10%',
        basis: '信息化项目管理及数字资产管理制度',
        amountWan: 2100,
        severity: 'MID',
        owner: '科技与数字化部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-perf-04',
        code: 'WT-2026-124',
        projectId: 'sp-perf-04',
        projectName: '市场推广与品牌费用绩效审计',
        title: '渠道补贴 1,500 万元分配标准不透明，前 5 家经销商占比 72%',
        basis: '市场费用管理及公平竞争相关规定',
        amountWan: 1500,
        severity: 'MID',
        owner: '市场部',
        dueDate: '2026-09-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-perf-05',
        code: 'WT-2026-125',
        projectId: 'sp-perf-01',
        projectName: '2026 年度重点预算项目绩效审计',
        title: '重点预算项目绩效目标中 6 项指标为定性描述，无法量化考核，目标值与预算测算脱节',
        basis: '《项目支出绩效评价管理办法》',
        amountWan: 0,
        severity: 'LOW',
        owner: '集团财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-perf-06',
        code: 'WT-2026-126',
        projectId: 'sp-perf-06',
        projectName: '海外营销网络建设绩效审计（暂停）',
        title: '境外办事处 16 个中 5 个连续两年未实现销售目标，累计投入 980 万元',
        basis: '境外机构管理及投资后评价制度',
        amountWan: 980,
        severity: 'MID',
        owner: '海外发展公司',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-perf-07',
        code: 'WT-2026-127',
        projectId: 'sp-perf-01',
        projectName: '2026 年度重点预算项目绩效审计',
        title: '第三方绩效评价报告与自评数据存在 23 处重大不一致，评价底稿未附原始证据',
        basis: '第三方绩效评价机构管理规定',
        amountWan: 380,
        severity: 'MID',
        owner: '集团财务部',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/followup',
    category: 'accountability',
    name: '整改回头看审计',
    code: 'ZX-ACC-04',
    priority: 'COMMON',
    tagline: '核验整改闭环，根治屡查屡犯',
    summary:
      '对历年审计、巡视巡察、监管检查发现问题的整改情况开展“回头看”，核验整改措施真实性、资金退缴与追责问责到位情况，揭露虚假整改、纸面整改和边改边犯，推动标本兼治和制度完善。审计坚持“整改不到位不销号、责任不落实不松手”。',
    objectives: [
      '逐项核验问题整改措施、佐证材料和整改结果的真实完整性',
      '检查整改资金退缴、账务调整、追责问责和制度修订到位情况',
      '识别虚假整改、选择性整改、整改反弹和屡查屡犯问题',
      '评价整改责任体系和长效机制建设运行有效性',
      '形成回头看报告和未整改问题清单，推动挂牌督办与销号管理'
    ],
    scope:
      '覆盖近三个年度内部审计、国家审计、巡视巡察、国资监管和纪检监察移送问题的整改情况，重点核查金额大、风险高、反复发生和已销号问题；对整改责任单位、配合单位和相关责任人进行延伸核查。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '审计机关对审计决定执行和整改情况进行检查、督促整改的相关条款',
        usage: '整改回头看的法定依据和结果运用'
      },
      {
        name: '《审计署关于内部审计工作的规定》',
        clause: '内部审计机构对审计发现问题整改情况进行跟踪检查的相关要求',
        usage: '内部审计整改跟踪与回头看职责依据'
      },
      {
        name: '《党政主要领导干部和国有企事业单位主要领导人员经济责任审计规定》',
        clause: '审计结果运用、整改责任和责任追究相关条款',
        usage: '将整改情况纳入经济责任评价和干部考核'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法》',
        clause: '违规经营投资责任追究范围、方式和整改问责相关规定',
        usage: '对整改中发现的失职渎职行为追责'
      },
      {
        name: '集团审计整改管理办法',
        clause: '整改台账、销号标准、挂账督办、通报约谈和考核挂钩相关条款',
        usage: '判断整改是否达标、销号是否合规'
      },
      {
        name: '集团巡视巡察整改和成果运用实施办法',
        clause: '巡视巡察反馈问题整改、专项检查和成果运用相关要求',
        usage: '统筹审计与巡视巡察整改贯通协同'
      }
    ],
    risks: [
      {
        area: '整改真实性',
        risk: '以说明代替整改、以会议纪要代替措施，伪造整改佐证，虚假销号',
        level: 'HIGH',
        signal: '整改报告无原始凭证、佐证日期集中、责任人和经办人签字雷同',
        programCode: 'P-01',
        alert: true,
        hits: 10,
        amountWan: 3200
      },
      {
        area: '资金退缴与调账',
        risk: '应退缴资金未退、应调账未调、应追回损失未追回，整改金额不实',
        level: 'HIGH',
        signal: '退缴凭证缺失、往来款长期挂账、调账分录无依据',
        programCode: 'P-02',
        alert: true,
        hits: 8,
        amountWan: 5600
      },
      {
        area: '追责问责',
        risk: '该追责未追责、以组织处理代替纪律处分，问责偏轻偏软',
        level: 'MID',
        signal: '问题线索未移送、处理决定与问题性质不匹配、责任人仍在原岗',
        programCode: 'P-03',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '制度完善',
        risk: '只改具体问题不建制度，同类问题屡查屡犯，制度修订未落地',
        level: 'HIGH',
        signal: '同一问题连续三年出现、新制度与旧流程冲突、培训不到位',
        programCode: 'P-04',
        alert: true,
        hits: 17,
        amountWan: 0
      },
      {
        area: '整改责任体系',
        risk: '整改责任悬空，牵头部门与配合部门推诿，领导班子未专题研究',
        level: 'MID',
        signal: '台账责任人为基层员工、无班子会议记录、整改超期无说明',
        programCode: 'P-05',
        alert: false,
        hits: 9,
        amountWan: 0
      },
      {
        area: '销号管理',
        risk: '未达销号标准提前销号，销号审批不完整，已销号问题反弹',
        level: 'MID',
        signal: '销号资料缺验收意见、销号后同类业务再次发生',
        programCode: 'P-06',
        alert: true,
        hits: 7,
        amountWan: 1400
      },
      {
        area: '整改成果运用',
        risk: '整改结果未纳入考核、预算和干部评价，审计建议未采纳',
        level: 'LOW',
        signal: '考核表无整改扣分、审计建议回复无落实措施',
        programCode: 'P-07',
        alert: false,
        hits: 5,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '整改台账逐项核验',
        method: '核对、抽样检查、现场验证',
        dataSource: '审计整改系统、历次审计报告、整改台账、销号审批单',
        sample: '近三年全部问题清单，按金额和风险抽取不低于 40% 逐项核验，已销号问题重点抽查',
        risk: '整改真实性'
      },
      {
        code: 'P-02',
        name: '退缴调账与资金追回核查',
        method: '重新计算、函证、流水核查',
        dataSource: '财务共享、司库系统、银行流水、税务申报记录',
        sample: '全部涉及资金的整改事项，核对退缴、调账、追回和罚款入库凭证',
        risk: '资金退缴与调账'
      },
      {
        code: 'P-03',
        name: '追责问责落实检查',
        method: '文件检查、访谈、线索台账核对',
        dataSource: '纪检监察台账、人事处理决定、问责文件',
        sample: '应追责问题清单与处理决定逐一比对，核查处分执行和影响期',
        risk: '追责问责'
      },
      {
        code: 'P-04',
        name: '制度修订与长效机制评价',
        method: '穿行测试、文件比对、访谈',
        dataSource: '制度库、修订记录、培训记录、OA 流程配置',
        sample: '针对反复发生问题的制度，检查修订发布、流程固化和执行证据',
        risk: '制度完善'
      },
      {
        code: 'P-05',
        name: '整改责任体系运行评价',
        method: '访谈、会议记录检查',
        dataSource: '党委会/总办会纪要、整改方案、责任清单',
        sample: '重点单位整改组织架构、专题会议、督办和考核记录',
        risk: '整改责任体系'
      },
      {
        code: 'P-06',
        name: '销号合规性与反弹检查',
        method: '抽样检查、数据分析、现场核查',
        dataSource: '销号台账、整改系统、业务系统',
        sample: '已销号问题按 20% 比例回头看，通过业务数据验证是否反弹',
        risk: '销号管理'
      },
      {
        code: 'P-07',
        name: '整改成果运用检查',
        method: '文件检查、数据分析',
        dataSource: '绩效考核系统、预算系统、干部任免档案',
        sample: '整改结果在考核扣分、预算约束、干部评价中的应用记录',
        risk: '整改成果运用'
      },
      {
        code: 'P-08',
        name: '审计建议采纳与落地跟踪',
        method: '跟踪核查、访谈',
        dataSource: '审计建议函、回复函、采纳证明材料',
        sample: '近三年审计建议清单，逐条核查采纳情况和实施效果',
        risk: '建议落实'
      },
      {
        code: 'P-09',
        name: '巡视巡察审计整改贯通核查',
        method: '联合比对、交叉检查',
        dataSource: '巡视整改台账、审计整改台账、监管检查清单',
        sample: '同一单位多轮监督发现问题合并比对，检查统筹整改情况',
        risk: '重复监督'
      },
      {
        code: 'P-10',
        name: '整改满意度与群众评价',
        method: '问卷调查、访谈、信访核查',
        dataSource: '问卷平台、信访举报系统、职工代表意见',
        sample: '涉及职工和客户利益的整改事项开展满意度调查',
        risk: '整改效果'
      },
      {
        code: 'P-11',
        name: '整改信息化预警有效性评估',
        method: '系统测试、数据分析',
        dataSource: '审计整改系统、预警规则库',
        sample: '测试超期预警、重复问题识别、销号校验等控制有效性',
        risk: '数字化整改'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '问题整改完成率',
        formula: '已完成整改问题数÷应整改问题总数×100%',
        target: '≥95%',
        actual: '88.6%',
        unit: '%',
        weight: 12,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '整改销号合规率',
        formula: '合规销号问题数÷抽查销号问题数×100%',
        target: '≥98%',
        actual: '91.4%',
        unit: '%',
        weight: 12,
        score: 80.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-03',
        name: '整改资金到位率',
        formula: '已退缴追回金额÷应退缴追回金额×100%',
        target: '≥95%',
        actual: '83.2%',
        unit: '%',
        weight: 11,
        score: 76.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '追责问责到位率',
        formula: '已处理问题数÷应追责问题数×100%',
        target: '100%',
        actual: '87.0%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '重复问题发生率',
        formula: '同类问题再次发生数÷已整改问题数×100%',
        target: '≤5%',
        actual: '12.8%',
        unit: '%',
        weight: 11,
        score: 68.0,
        level: 'D',
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '制度修订完成率',
        formula: '已完成修订制度数÷应修订制度数×100%',
        target: '≥90%',
        actual: '78.5%',
        unit: '%',
        weight: 11,
        score: 74.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '整改超期率',
        formula: '超期未整改问题数÷在改问题总数×100%',
        target: '≤5%',
        actual: '11.3%',
        unit: '%',
        weight: 11,
        score: 72.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-08',
        name: '审计建议采纳率',
        formula: '已采纳建议数÷审计建议总数×100%',
        target: '≥90%',
        actual: '86.7%',
        unit: '%',
        weight: 11,
        score: 83.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '整改满意度',
        formula: '满意及以上评价样本占比',
        target: '≥90%',
        actual: '85.1%',
        unit: '%',
        weight: 10,
        score: 81.0,
        level: 'B',
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '虚假整改类',
        symptom: '以情况说明、会议纪要代替实际整改，佐证材料事后补造，整改后问题依旧',
        basis: '审计整改管理办法及审计法关于整改检查的规定',
        handling: '撤销销号、挂牌督办、通报问责，涉嫌造假的移交纪检',
        severity: 'HIGH'
      },
      {
        type: '资金未清类',
        symptom: '应退缴资金长期未退、应调账未调账、损失未追回，整改金额与账面不符',
        basis: '《会计法》《税收征收管理法》及资金管理规定',
        handling: '限期退缴调账、加收滞纳金，追责资金管理责任',
        severity: 'HIGH'
      },
      {
        type: '问责不力类',
        symptom: '问题线索未移送、处理偏轻偏软，以批评教育代替党纪政务处分',
        basis: '违规经营投资责任追究实施办法及党纪处分条例',
        handling: '重新核查问责，纠正处理决定并通报',
        severity: 'MID'
      },
      {
        type: '屡查屡犯类',
        symptom: '同一领域、同一性质问题连续多年重复发生，制度漏洞未修补',
        basis: '审计结果运用和长效机制建设相关要求',
        handling: '专项治理、制度重塑，对单位主要负责人约谈',
        severity: 'HIGH'
      },
      {
        type: '销号违规类',
        symptom: '未完成整改措施即提前销号，销号审批缺少验收意见和佐证附件',
        basis: '集团审计整改销号管理标准',
        handling: '退回销号、重新验收，追究销号审批责任',
        severity: 'MID'
      },
      {
        type: '责任悬空类',
        symptom: '整改责任全部下压基层，牵头部门不统筹，班子未专题研究整改',
        basis: '审计整改责任制相关规定',
        handling: '压实主体责任，纳入领导班子考核',
        severity: 'MID'
      },
      {
        type: '整改反弹类',
        symptom: '已销号问题在新业务、新系统中以新形式出现，整改成果未固化到流程',
        basis: '内部控制与信息系统管控相关要求',
        handling: '系统固化控制、持续监测，重新纳入整改台账',
        severity: 'HIGH'
      },
      {
        type: '建议空转类',
        symptom: '审计建议回复“已采纳”但无制度、流程和系统落地证据',
        basis: '审计建议办理及结果运用制度',
        handling: '跟踪督办、退回重办，纳入审计质量评价',
        severity: 'LOW'
      },
      {
        type: '协同不足类',
        symptom: '审计、巡视、监管检查整改各自为政，重复要求报送材料，整改标准不一',
        basis: '监督贯通协同相关工作要求',
        handling: '建立统筹台账、信息共享和联合验收机制',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '整改佐证真实性识别模型',
        logic: '检查佐证材料日期逻辑、文件编号连续性、签章雷同和系统操作日志，识别事后补造和复制粘贴',
        source: '审计整改系统、OA 日志、档案系统',
        hits: 10,
        amountWan: 3200
      },
      {
        name: '整改资金闭环核查模型',
        logic: '将整改台账金额与财务凭证、银行流水、税务入库数据比对，识别未退缴、未调账和金额差异',
        source: '财务共享、司库、税务系统',
        hits: 8,
        amountWan: 5600
      },
      {
        name: '屡查屡犯问题聚类模型',
        logic: '对近五年审计发现问题按单位、领域、性质和金额聚类，识别重复发生超过 2 次的问题簇',
        source: '审计问题库、整改系统、巡视台账',
        hits: 17,
        amountWan: 0
      },
      {
        name: '销号后反弹监测模型',
        logic: '对已销号问题对应的业务规则在 ERP、费控、采购系统中持续监测，触发阈值自动预警',
        source: '审计整改系统、ERP、费控系统',
        hits: 7,
        amountWan: 1400
      },
      {
        name: '整改超期预警模型',
        logic: '按整改期限、责任单位和历史超期率计算超期风险，对临期 30 天和超期问题分级预警',
        source: '审计整改系统、督办系统',
        hits: 21,
        amountWan: 0
      }
    ],
    templates: [
      { name: '整改回头看实施方案', phase: '计划', required: true },
      { name: '审计发现问题整改核验表（逐项）', phase: '现场', required: true },
      { name: '整改资金退缴调账核查底稿', phase: '现场', required: true },
      { name: '回头看审计报告及未整改清单', phase: '报告', required: true },
      { name: '整改销号审批与验收表', phase: '整改', required: true },
      { name: '屡查屡犯问题专项分析表', phase: '报告', required: false }
    ],
    trend: [
      { year: '2022', projects: 3, findings: 21, amountWan: 4200 },
      { year: '2023', projects: 4, findings: 25, amountWan: 5100 },
      { year: '2024', projects: 5, findings: 29, amountWan: 6300 },
      { year: '2025', projects: 5, findings: 27, amountWan: 5800 },
      { year: '2026', projects: 6, findings: 33, amountWan: 7200 }
    ],
    projects: [
      {
        id: 'sp-follow-01',
        code: 'ZX-2026-131',
        name: '近三年审计发现问题整改回头看',
        org: '集团审计部及 12 家二级单位',
        leader: '罗静',
        period: '2026-02 至 2026-12',
        status: 'ONGOING',
        progress: 68,
        riskLevel: 'HIGH',
        findings: 12,
        amountWan: 5600,
        rectRate: 52,
        planEnd: '2027-01-31',
        teamSize: 9,
        scope: '2023-2025 年 186 项审计问题整改情况，重点核查已销号项目'
      },
      {
        id: 'sp-follow-02',
        code: 'ZX-2026-132',
        name: '巡视巡察反馈问题整改专项核查',
        org: '党委巡视办、审计部',
        leader: '高翔',
        period: '2026-03 至 2026-10',
        status: 'REPORTING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 3200,
        rectRate: 72,
        planEnd: '2026-12-28',
        teamSize: 7,
        scope: '3 轮巡视反馈 94 项问题及 28 项审计移交线索'
      },
      {
        id: 'sp-follow-03',
        code: 'ZX-2026-133',
        name: '费用与采购类问题整改销号复核',
        org: '财务共享中心、采购中心',
        leader: '周敏',
        period: '2026-05 至 2026-11',
        status: 'RECTIFYING',
        progress: 83,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 1400,
        rectRate: 60,
        planEnd: '2027-01-20',
        teamSize: 5,
        scope: '费用报销、招标采购领域已销号问题 63 项反弹核查'
      },
      {
        id: 'sp-follow-04',
        code: 'ZX-2026-134',
        name: '境外审计问题整改回头看',
        org: '海外发展公司',
        leader: '郑海',
        period: '2025-12 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 860,
        rectRate: 100,
        planEnd: '2026-09-10',
        teamSize: 4,
        scope: '境外项目佣金、资金、税务问题整改及制度完善'
      },
      {
        id: 'sp-follow-05',
        code: 'ZX-2026-135',
        name: '整改长效机制与制度执行评价',
        org: '审计部、法务合规部',
        leader: '陈曦',
        period: '2026-09 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'LOW',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 4,
        scope: '近五年反复发生问题对应的 24 项制度修订与流程固化'
      },
      {
        id: 'sp-follow-06',
        code: 'ZX-2026-136',
        name: '子企业整改责任落实专项检查（暂停）',
        org: '华东供应链公司等 4 家单位',
        leader: '孙磊',
        period: '2026-04 至 2026-12',
        status: 'SUSPENDED',
        progress: 42,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 430,
        rectRate: 25,
        planEnd: '2027-02-28',
        teamSize: 5,
        scope: '整改责任体系、超期问题和追责问责，待人事资料调取后恢复'
      }
    ],
    findings: [
      {
        id: 'sf-follow-01',
        code: 'WT-2026-131',
        projectId: 'sp-follow-01',
        projectName: '近三年审计发现问题整改回头看',
        title: '10 项已销号问题佐证材料系事后补造，涉及金额 3,200 万元，整改实际未完成',
        basis: '集团审计整改管理办法及销号标准',
        amountWan: 3200,
        severity: 'HIGH',
        owner: '相关二级单位',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-follow-02',
        code: 'WT-2026-132',
        projectId: 'sp-follow-02',
        projectName: '巡视巡察反馈问题整改专项核查',
        title: '8 项应退缴资金 5,600 万元未退缴，其中 3 笔仍在往来款科目挂账',
        basis: '《会计法》及巡视整改要求',
        amountWan: 5600,
        severity: 'HIGH',
        owner: '集团财务部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-follow-03',
        code: 'WT-2026-133',
        projectId: 'sp-follow-03',
        projectName: '费用与采购类问题整改销号复核',
        title: '3 家单位同一类拆单规避招标问题整改后再次发生，涉及合同 1,400 万元',
        basis: '《招标投标法》及采购管理制度',
        amountWan: 1400,
        severity: 'HIGH',
        owner: '采购中心',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-follow-04',
        code: 'WT-2026-134',
        projectId: 'sp-follow-04',
        projectName: '境外审计问题整改回头看',
        title: '境外佣金 860 万元已追回并完善代理准入制度，整改资料完整',
        basis: '境外业务合规管理办法',
        amountWan: 860,
        severity: 'MID',
        owner: '海外发展公司合规部',
        dueDate: '2026-08-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-follow-05',
        code: 'WT-2026-135',
        projectId: 'sp-follow-01',
        projectName: '近三年审计发现问题整改回头看',
        title: '17 类问题连续三年重复出现，相关制度未修订或未嵌入系统流程',
        basis: '审计结果运用和长效机制建设要求',
        amountWan: 0,
        severity: 'HIGH',
        owner: '法务合规部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-follow-06',
        code: 'WT-2026-136',
        projectId: 'sp-follow-06',
        projectName: '子企业整改责任落实专项检查（暂停）',
        title: '4 家单位整改台账责任人均为基层员工，领导班子未专题研究整改',
        basis: '审计整改责任制相关规定',
        amountWan: 0,
        severity: 'LOW',
        owner: '华东供应链公司',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-follow-07',
        code: 'WT-2026-137',
        projectId: 'sp-follow-01',
        projectName: '近三年审计发现问题整改回头看',
        title: '6 项问题追责问责不到位，2 名责任人仍在原关键岗位任职',
        basis: '违规经营投资责任追究实施办法',
        amountWan: 0,
        severity: 'MID',
        owner: '纪检监察组、人力资源部',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/finance',
    category: 'finance',
    name: '财务收支审计',
    code: 'ZX-FIN-01',
    priority: 'CORE',
    tagline: '核账实相符，守真实合法',
    summary:
      '对被审计单位财务收支的真实性、合法性和效益性进行审计，覆盖收入、成本费用、资产负债、所有者权益及合并报表，核查会计核算合规性和财务报告质量。审计以风险导向和数据分析为基础，推动账务规范、信息真实和资产安全。',
    objectives: [
      '核实收入、成本、费用和利润的真实完整，防止虚增虚减和跨期调节',
      '检查资产、负债和所有者权益的存在性、完整性和计价准确性',
      '评价会计政策、会计估计和合并报表编制的合规性',
      '核查资金收支合规性，揭示“小金库”、账外账和资金挪用风险',
      '促进财务基础规范、内控完善和财务信息质量提升'
    ],
    scope:
      '覆盖集团本部及二级、三级企业法定财务报表及相关账簿、凭证、银行账户和业务台账，审计期间一般为最近三个会计年度，重大事项可追溯或延伸；合并范围包括纳入合并报表的全部子企业及重要联营合营企业。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '对财政收支、财务收支真实合法效益进行审计监督的相关条款',
        usage: '财务收支审计立项与报告依据'
      },
      {
        name: '《中华人民共和国会计法》',
        clause: '会计核算、会计监督、会计资料真实完整和法律责任相关条款',
        usage: '定性会计差错、造假和违规核算'
      },
      {
        name: '《企业会计准则》及应用指南',
        clause: '收入、存货、固定资产、金融工具、资产减值、合并财务报表等具体准则',
        usage: '复核会计确认、计量、列报和合并抵销'
      },
      {
        name: '《企业内部控制基本规范》及其配套指引',
        clause: '资金活动、采购业务、销售业务、资产管理、财务报告等控制指引',
        usage: '评价财务相关内部控制'
      },
      {
        name: '《中华人民共和国税收征收管理法》',
        clause: '纳税申报、发票管理、税款征收和法律责任相关条款',
        usage: '核查涉税收支和发票合规'
      },
      {
        name: '集团会计核算办法与财务管理制度',
        clause: '科目使用、报销审批、资金支付、报表合并和往来管理规定',
        usage: '核对集团统一会计政策执行'
      }
    ],
    risks: [
      {
        area: '收入确认',
        risk: '提前或延后确认收入、虚开发票空转贸易、总额法净额法误用，虚增收入规模',
        level: 'HIGH',
        signal: '年末大额收入次年冲回、毛利率异常、客户与供应商关联、物流单据缺失',
        programCode: 'P-01',
        alert: true,
        hits: 14,
        amountWan: 18600
      },
      {
        area: '成本费用',
        risk: '成本费用跨期、少计减值、虚列费用套取资金，资本化与费用化混淆',
        level: 'HIGH',
        signal: '年末费用突增、在建工程长期不转固、费用报销连号',
        programCode: 'P-02',
        alert: true,
        hits: 11,
        amountWan: 4200
      },
      {
        area: '资产质量',
        risk: '应收款项、存货、长账龄资产减值计提不足，资产盘亏和呆滞未处理',
        level: 'HIGH',
        signal: '坏账准备计提比例低于同行业、存货周转下降、长期挂账往来款',
        programCode: 'P-03',
        alert: true,
        hits: 9,
        amountWan: 8900
      },
      {
        area: '资金管理',
        risk: '银行账户未纳管、公款私存、出租出借账户、资金被挪用或占用',
        level: 'HIGH',
        signal: '个人账户代收货款、大额现金存取、对账差异长期未达',
        programCode: 'P-04',
        alert: true,
        hits: 6,
        amountWan: 3300
      },
      {
        area: '负债与表外',
        risk: '未入账借款、担保、诉讼和票据贴现，表外负债和或有事项披露不完整',
        level: 'MID',
        signal: '征信报告与账面借款不一致、担保台账缺失、律师函未入账',
        programCode: 'P-05',
        alert: false,
        hits: 7,
        amountWan: 12000
      },
      {
        area: '合并报表',
        risk: '合并范围不完整、内部交易抵销不充分、商誉减值测试不审慎',
        level: 'MID',
        signal: '合并范围与股权结构不符、内部往来差异大、商誉占净资产比例高',
        programCode: 'P-06',
        alert: false,
        hits: 5,
        amountWan: 6800
      },
      {
        area: '税务合规',
        risk: '少缴增值税、企业所得税，发票不合规，视同销售未申报',
        level: 'MID',
        signal: '税负率偏低、进项发票异常、纳税调整事项未处理',
        programCode: 'P-07',
        alert: true,
        hits: 8,
        amountWan: 1600
      },
      {
        area: '财务基础',
        risk: '往来款长期挂账、银行存款余额调节表编制不规范、会计档案缺失',
        level: 'LOW',
        signal: '其他应收款挂股东及员工、凭证附件不全、对账签章缺失',
        programCode: 'P-08',
        alert: false,
        hits: 18,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '收入确认与循环审计',
        method: '函证、截止测试、数据分析、穿行测试',
        dataSource: 'ERP、财务共享、合同系统、发票池、物流系统',
        sample: '全年收入按客户和金额分层，抽取前 30% 及年末前后 15 天交易，函证主要客户',
        risk: '收入确认'
      },
      {
        code: 'P-02',
        name: '成本费用与资本化审计',
        method: '重新计算、截止测试、抽样检查',
        dataSource: 'ERP 成本模块、费控系统、在建工程台账、合同系统',
        sample: '抽取主要成本费用科目大额及异常凭证，核查资本化条件和跨期事项',
        risk: '成本费用'
      },
      {
        code: 'P-03',
        name: '资产减值与账实核对',
        method: '重新计算、监盘、函证、分析性复核',
        dataSource: '应收/存货/固定资产模块、盘点表、账龄表、评估报告',
        sample: '大额应收函证、存货和固定资产监盘、减值测试复核',
        risk: '资产质量'
      },
      {
        code: 'P-04',
        name: '资金收支与账户审计',
        method: '银行函证、流水分析、现场检查',
        dataSource: '司库系统、银行对账单、网银日志、现金日记账',
        sample: '全部银行账户函证，大额资金流水逐笔核查，现金监盘',
        risk: '资金管理'
      },
      {
        code: 'P-05',
        name: '负债与或有事项完整性检查',
        method: '函证、检查、访谈',
        dataSource: '征信报告、借款合同、担保台账、诉讼台账、律师询证函',
        sample: '全部借款、票据、担保、诉讼事项与账面及披露核对',
        risk: '负债与表外'
      },
      {
        code: 'P-06',
        name: '合并报表与关联交易审计',
        method: '重新计算、抵销复核、函证',
        dataSource: '合并报表系统、股权结构表、关联交易台账',
        sample: '复核合并范围、内部往来与交易抵销、商誉减值测试',
        risk: '合并报表'
      },
      {
        code: 'P-07',
        name: '涉税事项与发票核查',
        method: '数据分析、重新计算、发票查验',
        dataSource: '税务申报系统、增值税发票综合服务平台、税务稽查结论',
        sample: '主要税种申报复核，异常发票全量查验，抽取纳税调整事项',
        risk: '税务合规'
      },
      {
        code: 'P-08',
        name: '财务基础规范检查',
        method: '抽样检查、现场查看',
        dataSource: '会计凭证、账簿、银行余额调节表、会计档案',
        sample: '按月抽取凭证及附件，检查审批、签章、装订和档案保管',
        risk: '财务基础'
      },
      {
        code: 'P-09',
        name: '财务报表分析与异常波动识别',
        method: '分析性复核、比率分析、趋势分析',
        dataSource: '财务报表、管理报表、行业对标数据',
        sample: '对三大报表及关键比率执行年度和月度波动分析',
        risk: '报表整体错报'
      },
      {
        code: 'P-10',
        name: '关联方及关联交易审计',
        method: '穿透核查、函证、工商数据比对',
        dataSource: '关联方清单、合同系统、工商信息、资金流水',
        sample: '识别未披露关联方，核查交易定价公允性和资金往来',
        risk: '关联交易'
      },
      {
        code: 'P-11',
        name: '财务系统权限与数据完整性测试',
        method: '系统测试、IT 审计配合',
        dataSource: 'ERP 权限表、操作日志、主数据管理系统',
        sample: '测试制单审核分离、关键主数据变更和后台改数审批',
        risk: '财务数据安全'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '收入真实完整率',
        formula: '审计调整后真实收入÷账面收入×100%',
        target: '≥99%',
        actual: '97.2%',
        unit: '%',
        weight: 12,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '成本费用核算准确率',
        formula: '无重大差错科目数÷抽查科目数×100%',
        target: '≥98%',
        actual: '94.6%',
        unit: '%',
        weight: 12,
        score: 82.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-03',
        name: '资产减值计提充分率',
        formula: '审计认可减值准备÷应计提减值准备×100%',
        target: '≥95%',
        actual: '88.9%',
        unit: '%',
        weight: 11,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '银行账户纳管率',
        formula: '已纳管账户数÷全部账户数×100%',
        target: '100%',
        actual: '96.8%',
        unit: '%',
        weight: 11,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '往来款清理完成率',
        formula: '已清理往来金额÷年初往来余额×100%',
        target: '≥90%',
        actual: '76.4%',
        unit: '%',
        weight: 11,
        score: 73.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '合并抵销准确率',
        formula: '复核无差异抵销分录数÷抵销分录总数×100%',
        target: '≥99%',
        actual: '95.3%',
        unit: '%',
        weight: 11,
        score: 84.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: '纳税申报准确率',
        formula: '无重大调整税种数÷申报税种数×100%',
        target: '≥98%',
        actual: '93.7%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '审计调整分录落实率',
        formula: '已入账调整分录数÷审计建议调整数×100%',
        target: '100%',
        actual: '87.5%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '财务报告无保留意见达成率',
        formula: '标准无保留意见报告数÷审计报告总数×100%',
        target: '100%',
        actual: '91.7%',
        unit: '%',
        weight: 10,
        score: 88.0,
        level: 'B',
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '收入虚增类',
        symptom: '无真实物流和服务交付的空转贸易、循环交易确认收入，年末集中确认次年冲回',
        basis: '《企业会计准则第 14 号——收入》及会计法',
        handling: '审计调减收入、追究造假责任，涉嫌违法移送',
        severity: 'HIGH'
      },
      {
        type: '成本跨期类',
        symptom: '已发生费用未入账、在建工程长期挂账不转固，调节当期利润',
        basis: '《企业会计准则》关于权责发生制和固定资产的规定',
        handling: '补提折旧费用、调整报表，考核扣分',
        severity: 'HIGH'
      },
      {
        type: '减值不足类',
        symptom: '长账龄应收、滞销存货和亏损资产未足额计提减值，资产虚增',
        basis: '金融工具、存货、资产减值等具体准则',
        handling: '补提减值准备，夯实资产质量',
        severity: 'HIGH'
      },
      {
        type: '资金违规类',
        symptom: '个人账户代收货款、出租出借银行账户、公款私存和大额现金支付',
        basis: '《人民币银行结算账户管理办法》及资金内控要求',
        handling: '收回资金、销户整改，移交纪检或监管',
        severity: 'HIGH'
      },
      {
        type: '表外负债类',
        symptom: '未入账借款、对外担保、票据贴现和未决诉讼，披露不完整',
        basis: '《企业会计准则第 13 号——或有事项》及合并报表准则',
        handling: '补记负债、完善披露，追究披露责任',
        severity: 'HIGH'
      },
      {
        type: '合并不实类',
        symptom: '合并范围遗漏子企业、内部交易抵销不充分、商誉减值测试随意',
        basis: '合并财务报表准则',
        handling: '调整合并范围和抵销分录，重新测试减值',
        severity: 'MID'
      },
      {
        type: '发票税务类',
        symptom: '取得不合规发票列支成本、视同销售未计税、进项抵扣不符合规定',
        basis: '《税收征收管理法》《发票管理办法》及增值税规定',
        handling: '补税滞纳金、调整账务，移交税务稽查',
        severity: 'MID'
      },
      {
        type: '往来挂账类',
        symptom: '股东及员工借款长期挂账、往来款对不上、坏账长期不核销',
        basis: '会计法及往来款项管理制度',
        handling: '限期清理、追责催收，规范核销审批',
        severity: 'MID'
      },
      {
        type: '财务基础类',
        symptom: '凭证附件不全、审核签章缺失、银行余额调节表长期未编制',
        basis: '会计基础工作规范',
        handling: '限期整改、纳入财务考核和内控评价',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '收入截止与冲回异常模型',
        logic: '筛选资产负债表日前后 15 天收入及次年冲回记录，结合物流、签收和回款数据识别虚增收入',
        source: 'ERP、财务共享、物流系统、司库',
        hits: 14,
        amountWan: 18600
      },
      {
        name: '成本费用跨期模型',
        logic: '比对费用发生、报销、入账时间和合同付款节点，识别年末未入账、提前摊销和资本化异常',
        source: '费控系统、合同系统、ERP',
        hits: 11,
        amountWan: 4200
      },
      {
        name: '应收款坏账风险模型',
        logic: '按账龄、客户信用、逾期天数和回款记录迁徙率计算预期信用损失，识别计提不足客户',
        source: '应收模块、CRM、司库回款',
        hits: 9,
        amountWan: 8900
      },
      {
        name: '账户与资金异常模型',
        logic: '识别未纳管账户、个人账户往来、大额现金、夜间交易和与供应商无关的资金流出',
        source: '司库系统、银行流水、网银日志',
        hits: 6,
        amountWan: 3300
      },
      {
        name: '合并抵销差异模型',
        logic: '自动比对内部交易双方余额、内部往来和未实现利润，输出抵销差异和合并范围异常',
        source: '合并报表系统、ERP 多主体数据',
        hits: 5,
        amountWan: 6800
      }
    ],
    templates: [
      { name: '财务收支审计方案与资料清单', phase: '计划', required: true },
      { name: '收入循环审计工作底稿', phase: '现场', required: true },
      { name: '货币资金函证与监盘底稿', phase: '现场', required: true },
      { name: '财务收支审计报告', phase: '报告', required: true },
      { name: '审计调整分录汇总与落实台账', phase: '整改', required: true },
      { name: '财务报表分析复核表', phase: '报告', required: false }
    ],
    trend: [
      { year: '2022', projects: 6, findings: 34, amountWan: 21000 },
      { year: '2023', projects: 7, findings: 38, amountWan: 24800 },
      { year: '2024', projects: 8, findings: 42, amountWan: 27600 },
      { year: '2025', projects: 8, findings: 39, amountWan: 25400 },
      { year: '2026', projects: 9, findings: 45, amountWan: 29800 }
    ],
    projects: [
      {
        id: 'sp-finance-01',
        code: 'ZX-2026-201',
        name: '集团本部 2026 年度财务收支审计',
        org: '集团总部',
        leader: '罗静',
        period: '2026-01 至 2026-12',
        status: 'ONGOING',
        progress: 72,
        riskLevel: 'HIGH',
        findings: 12,
        amountWan: 18600,
        rectRate: 38,
        planEnd: '2027-02-28',
        teamSize: 9,
        scope: '本部及合并范围内 12 家重点子企业财务收支与报表'
      },
      {
        id: 'sp-finance-02',
        code: 'ZX-2026-202',
        name: '华南区域公司财务收支专项审计',
        org: '华南区域总部',
        leader: '高翔',
        period: '2024-01 至 2026-06',
        status: 'REPORTING',
        progress: 93,
        riskLevel: 'MID',
        findings: 8,
        amountWan: 4200,
        rectRate: 66,
        planEnd: '2026-12-30',
        teamSize: 6,
        scope: '收入确认、成本费用、往来款和银行账户'
      },
      {
        id: 'sp-finance-03',
        code: 'ZX-2026-203',
        name: '华东供应链公司财务收支审计',
        org: '华东供应链有限公司',
        leader: '周敏',
        period: '2025-01 至 2026-09',
        status: 'RECTIFYING',
        progress: 80,
        riskLevel: 'HIGH',
        findings: 10,
        amountWan: 8900,
        rectRate: 52,
        planEnd: '2027-02-15',
        teamSize: 7,
        scope: '贸易业务收入、存货减值、应收款项和资金拆借'
      },
      {
        id: 'sp-finance-04',
        code: 'ZX-2026-204',
        name: '西部能源公司财务收支审计',
        org: '西部能源有限公司',
        leader: '孙磊',
        period: '2025-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 1600,
        rectRate: 100,
        planEnd: '2026-10-20',
        teamSize: 5,
        scope: '成本核算、资产减值、税务和资金管理'
      },
      {
        id: 'sp-finance-05',
        code: 'ZX-2026-205',
        name: '海外发展公司财务收支审计',
        org: '海外发展有限公司',
        leader: '郑海',
        period: '2025-01 至 2027-01',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-05-31',
        teamSize: 6,
        scope: '境外主体报表合并、外币折算、当地税务和资金回流'
      },
      {
        id: 'sp-finance-06',
        code: 'ZX-2026-206',
        name: '财务共享中心核算质量专项检查（暂停）',
        org: '集团财务共享中心',
        leader: '陈曦',
        period: '2026-03 至 2026-11',
        status: 'SUSPENDED',
        progress: 35,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 380,
        rectRate: 20,
        planEnd: '2027-01-31',
        teamSize: 4,
        scope: '凭证质量、主数据、对账和系统权限，待共享系统日志导出恢复'
      }
    ],
    findings: [
      {
        id: 'sf-finance-01',
        code: 'WT-2026-201',
        projectId: 'sp-finance-01',
        projectName: '集团本部 2026 年度财务收支审计',
        title: '年末确认贸易收入 18,600 万元无实物流转，次年 1 月全额冲回，涉嫌空转贸易',
        basis: '《企业会计准则第 14 号——收入》及会计法',
        amountWan: 18600,
        severity: 'HIGH',
        owner: '集团财务部、贸易事业部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-finance-02',
        code: 'WT-2026-202',
        projectId: 'sp-finance-02',
        projectName: '华南区域公司财务收支专项审计',
        title: '12 月少计运输及仓储费用 4,200 万元，以跨期方式虚增利润',
        basis: '权责发生制及《企业会计准则》',
        amountWan: 4200,
        severity: 'HIGH',
        owner: '华南区域公司财务部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-finance-03',
        code: 'WT-2026-203',
        projectId: 'sp-finance-03',
        projectName: '华东供应链公司财务收支审计',
        title: '账龄超 3 年应收款 8,900 万元未足额计提坏账，前三大客户占比 61%',
        basis: '金融工具确认和计量准则',
        amountWan: 8900,
        severity: 'HIGH',
        owner: '华东供应链公司财务部',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-finance-04',
        code: 'WT-2026-204',
        projectId: 'sp-finance-04',
        projectName: '西部能源公司财务收支审计',
        title: '取得不合规发票 1,600 万元列支成本，未作纳税调整',
        basis: '《发票管理办法》《税收征收管理法》',
        amountWan: 1600,
        severity: 'MID',
        owner: '西部能源公司财务部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-finance-05',
        code: 'WT-2026-205',
        projectId: 'sp-finance-01',
        projectName: '集团本部 2026 年度财务收支审计',
        title: '境外 3 家子公司未纳入合并范围，少计负债及损益合计 12,000 万元',
        basis: '合并财务报表准则',
        amountWan: 12000,
        severity: 'HIGH',
        owner: '集团财务部',
        dueDate: '2027-05-31',
        status: 'OPEN'
      },
      {
        id: 'sf-finance-06',
        code: 'WT-2026-206',
        projectId: 'sp-finance-06',
        projectName: '财务共享中心核算质量专项检查（暂停）',
        title: '8 个银行账户未纳入司库统一管理，其中 2 个账户存在个人账户往来',
        basis: '银行账户管理及司库体系制度',
        amountWan: 3300,
        severity: 'HIGH',
        owner: '财务共享中心资金组',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-finance-07',
        code: 'WT-2026-207',
        projectId: 'sp-finance-01',
        projectName: '集团本部 2026 年度财务收支审计',
        title: '商誉减值测试关键假设未附依据，涉及商誉账面原值 6,800 万元',
        basis: '资产减值准则及合并报表规定',
        amountWan: 6800,
        severity: 'MID',
        owner: '集团财务部',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-finance-08',
        code: 'WT-2026-208',
        projectId: 'sp-finance-01',
        projectName: '集团本部 2026 年度财务收支审计',
        title: '部分银行存款余额调节表未按月编制，23 笔未达账项超过 3 个月未清理',
        basis: '会计基础工作规范及资金内控要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '财务共享中心',
        dueDate: '2027-03-31',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/budget',
    category: 'finance',
    name: '预算执行审计',
    code: 'ZX-FIN-02',
    priority: 'CORE',
    tagline: '审预算硬约束，查执行偏差',
    summary:
      '对全面预算编制、批复、执行、调整、决算和绩效开展全过程审计，重点检查无预算超预算支出、挤占挪用、预算调整不合规、结转结余管理不规范等问题。审计推动预算刚性约束和业财融合，促进预算与战略、资源和绩效挂钩。',
    objectives: [
      '评价预算编制的科学性、完整性和与战略目标、业务计划的衔接',
      '核查预算执行的合规性、均衡性和收支真实性',
      '检查预算调整、追加和调剂的审批程序与依据',
      '审查决算报表真实性及结转结余资金管理',
      '评价预算绩效目标完成和预算管理闭环运行'
    ],
    scope:
      '覆盖集团本部及全部预算责任中心的年度预算执行和决算，包括经营预算、资本预算、筹资预算和财务预算，重点审计金额大、偏差大、调整频繁的单位和科目；审计期间为预算年度，重大事项延伸以前年度。',
    basis: [
      {
        name: '《中华人民共和国预算法》及其实施条例',
        clause: '预算编制、执行、调整、决算、监督和法律责任相关条款',
        usage: '预算执行审计的根本依据'
      },
      {
        name: '《中华人民共和国审计法》',
        clause: '对预算执行情况和决算进行审计监督的相关规定',
        usage: '审计监督权限与报告依据'
      },
      {
        name: '《中共中央 国务院关于全面实施预算绩效管理的意见》',
        clause: '预算绩效一体化、绩效结果应用和硬化约束要求',
        usage: '绩效与预算联动评价'
      },
      {
        name: '《企业内部控制基本规范》及其配套指引',
        clause: '预算业务控制、资金活动控制相关要求',
        usage: '评价预算内控设计运行'
      },
      {
        name: '集团全面预算管理办法',
        clause: '预算编制、审批、执行、分析、调整、考核和决算相关规定',
        usage: '核对集团内部预算管理合规性'
      },
      {
        name: '集团预算调整与追加审批管理细则',
        clause: '调整情形、权限、流程和材料要求',
        usage: '判定预算调整程序合规性'
      }
    ],
    risks: [
      {
        area: '预算编制',
        risk: '预算编制粗放、基数法固化，收支预测脱离实际，专项预算未细化到项目',
        level: 'MID',
        signal: '预算与实际偏差连续超 20%、项目库储备不足、代编预算比例高',
        programCode: 'P-01',
        alert: false,
        hits: 9,
        amountWan: 0
      },
      {
        area: '无预算超预算支出',
        risk: '无预算、超预算列支成本费用和资本性支出，先支后批',
        level: 'HIGH',
        signal: '费控系统预算占用不足仍审批、年末集中追加、合同签订早于预算批复',
        programCode: 'P-02',
        alert: true,
        hits: 13,
        amountWan: 6800
      },
      {
        area: '预算调剂与调整',
        risk: '擅自改变资金用途、科目间随意调剂，预算调整未履行审批',
        level: 'HIGH',
        signal: '调剂金额大且频繁、调整依据不足、项目间挪用专项资金',
        programCode: 'P-03',
        alert: true,
        hits: 8,
        amountWan: 4200
      },
      {
        area: '收入预算执行',
        risk: '收入未足额入账、隐瞒截留收入，或虚增收入完成预算',
        level: 'HIGH',
        signal: '收入与业务量背离、往来款藏收入、年末冲回',
        programCode: 'P-04',
        alert: true,
        hits: 7,
        amountWan: 2600
      },
      {
        area: '结转结余',
        risk: '结转结余资金规模大、长期沉淀，未按规定收回统筹',
        level: 'MID',
        signal: '超两年结转、结余资金与项目进度不匹配',
        programCode: 'P-05',
        alert: false,
        hits: 11,
        amountWan: 9300
      },
      {
        area: '决算管理',
        risk: '决算报表与账面不一致、账表不符，决算编制不及时',
        level: 'MID',
        signal: '决算调整分录多、汇总抵销差异大、批复问题未整改',
        programCode: 'P-06',
        alert: false,
        hits: 6,
        amountWan: 0
      },
      {
        area: '预算绩效',
        risk: '绩效目标与预算不同步、监控不到位、评价结果不应用',
        level: 'MID',
        signal: '绩效目标事后补编、自评满分但实际偏差大',
        programCode: 'P-07',
        alert: false,
        hits: 10,
        amountWan: 0
      },
      {
        area: '预算系统控制',
        risk: '预算系统控制规则缺失，超预算预警可被绕过，数据孤岛影响分析',
        level: 'LOW',
        signal: '手工调整预算占用、系统外支付、预算与报销数据不一致',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '预算编制科学性审查',
        method: '分析性复核、访谈、重新计算',
        dataSource: '预算系统、战略规划、业务计划、历史执行数据',
        sample: '选取主要收入成本和资本开支科目，复核预测假设和编制依据',
        risk: '预算编制'
      },
      {
        code: 'P-02',
        name: '预算执行合规性审计',
        method: '数据分析、抽样检查、穿行测试',
        dataSource: '预算系统、费控系统、ERP、合同系统、司库',
        sample: '全部大额支出与预算占用比对，抽取超预算和无预算支出凭证',
        risk: '无预算超预算支出'
      },
      {
        code: 'P-03',
        name: '预算调整与调剂核查',
        method: '文件检查、审批流追溯',
        dataSource: '预算调整单、OA 审批流、会议纪要',
        sample: '审计年度全部预算调整和大额调剂事项逐笔核查',
        risk: '预算调剂与调整'
      },
      {
        code: 'P-04',
        name: '收入预算完成真实性审计',
        method: '数据分析、函证、截止测试',
        dataSource: 'ERP 收入模块、财务共享、合同与开票系统',
        sample: '主要收入来源与预算、业务量、回款三方比对',
        risk: '收入预算执行'
      },
      {
        code: 'P-05',
        name: '结转结余资金专项清理',
        method: '数据分析、重新计算',
        dataSource: '预算系统、财务账、项目台账',
        sample: '全部结转结余资金按项目和年限分析，核查收回统筹情况',
        risk: '结转结余'
      },
      {
        code: 'P-06',
        name: '决算报表真实性复核',
        method: '重新计算、账表核对、抵销复核',
        dataSource: '决算报表、总账、合并报表系统',
        sample: '决算报表与审计后财务报表、预算执行表逐项核对',
        risk: '决算管理'
      },
      {
        code: 'P-07',
        name: '预算绩效一体化评价',
        method: '绩效评价、对比分析、访谈',
        dataSource: '绩效目标库、监控表、评价报告',
        sample: '选取重点项目核查目标编报、运行监控和结果应用',
        risk: '预算绩效'
      },
      {
        code: 'P-08',
        name: '预算系统控制有效性测试',
        method: '系统测试、穿行测试',
        dataSource: '全面预算系统、费控系统、主数据',
        sample: '测试预算控制规则、预警拦截、调整审批和数据接口',
        risk: '预算系统控制'
      },
      {
        code: 'P-09',
        name: '“三公”经费与重点费用预算审计',
        method: '数据分析、抽样检查',
        dataSource: '费控系统、公务卡、发票池、车辆管理系统',
        sample: '三公经费预算与决算对比，异常凭证逐笔抽查',
        risk: '重点费用控制'
      },
      {
        code: 'P-10',
        name: '预算执行分析与预警机制评价',
        method: '访谈、数据分析',
        dataSource: '预算分析报告、BI 看板、预警台账',
        sample: '检查月度/季度分析报告质量和预警处置闭环',
        risk: '预算分析'
      },
      {
        code: 'P-11',
        name: '下属单位预算管理延伸审计',
        method: '抽样审计、访谈',
        dataSource: '二级单位预算账套、审批资料',
        sample: '按风险选取 3-5 家二级单位开展延伸审计',
        risk: '基层预算执行'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '预算编制准确率',
        formula: '（1-|实际-预算|÷预算）×100%，主要科目加权',
        target: '≥90%',
        actual: '82.4%',
        unit: '%',
        weight: 12,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '预算执行率',
        formula: '实际支出÷批复预算×100%（剔除不可比因素）',
        target: '95%-100%',
        actual: '89.6%',
        unit: '%',
        weight: 12,
        score: 80.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-03',
        name: '无预算超预算支出占比',
        formula: '无预算超预算支出金额÷支出总额×100%',
        target: '≤1%',
        actual: '3.8%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '预算调整合规率',
        formula: '合规调整事项数÷调整事项总数×100%',
        target: '100%',
        actual: '92.9%',
        unit: '%',
        weight: 11,
        score: 81.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '收入预算完成率',
        formula: '实际收入÷预算收入×100%',
        target: '≥100%',
        actual: '96.7%',
        unit: '%',
        weight: 11,
        score: 83.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '结转结余资金占比',
        formula: '年末结转结余÷年度预算×100%',
        target: '≤5%',
        actual: '10.2%',
        unit: '%',
        weight: 11,
        score: 70.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-07',
        name: '决算账表一致率',
        formula: '一致报表项目数÷报表项目总数×100%',
        target: '100%',
        actual: '97.8%',
        unit: '%',
        weight: 11,
        score: 88.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '绩效目标覆盖率',
        formula: '编报绩效目标项目数÷预算项目数×100%',
        target: '100%',
        actual: '94.5%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '预算预警处置率',
        formula: '已处置预警数÷预警总数×100%',
        target: '≥95%',
        actual: '84.1%',
        unit: '%',
        weight: 10,
        score: 77.5,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '无预算支出类',
        symptom: '未批先支、超预算列支，合同签订和付款早于预算批复，系统外手工报销',
        basis: '《预算法》及集团预算管理办法',
        handling: '追回资金、补办审批、追究责任，纳入考核',
        severity: 'HIGH'
      },
      {
        type: '挤占挪用类',
        symptom: '专项资金、项目预算被调剂用于一般性支出或其他项目，改变资金用途',
        basis: '预算法关于专款专用和预算调整的规定',
        handling: '归位资金、调整账目，严肃问责',
        severity: 'HIGH'
      },
      {
        type: '调整违规类',
        symptom: '预算调整未经规定程序审批，以追加申请替代法定调整，调剂依据不充分',
        basis: '《预算法》及集团预算调整细则',
        handling: '撤销违规调整、规范审批流程',
        severity: 'MID'
      },
      {
        type: '收入不实类',
        symptom: '截留、隐瞒收入或虚增收入完成预算，往来款和个人账户藏收入',
        basis: '《会计法》《税收征收管理法》',
        handling: '补记收入、补缴税费，追责问责',
        severity: 'HIGH'
      },
      {
        type: '资金沉淀类',
        symptom: '项目进度慢导致资金长期结转，超两年结余未收回统筹，年末突击花钱',
        basis: '预算法及结余结转资金管理规定',
        handling: '收回统筹、压减下年预算',
        severity: 'MID'
      },
      {
        type: '决算失真类',
        symptom: '决算报表与账簿不符、汇总抵销不充分，决算编制拖延',
        basis: '预算法实施条例及决算管理规定',
        handling: '重新编制决算、通报批评',
        severity: 'MID'
      },
      {
        type: '绩效虚化类',
        symptom: '绩效目标事后补编、指标不可量化，自评结果与实际偏差大且不应用',
        basis: '全面实施预算绩效管理意见',
        handling: '核减预算、通报绩效质量问题',
        severity: 'MID'
      },
      {
        type: '三公失控类',
        symptom: '三公经费超预算、变相列支会议费培训费，公务用车和接待管理不严',
        basis: '中央八项规定精神及三公经费管理规定',
        handling: '退赔违规费用、核减预算',
        severity: 'HIGH'
      },
      {
        type: '系统绕过类',
        symptom: '预算控制规则被后台绕过，超预算预警不拦截，预算与核算数据不一致',
        basis: '内部控制基本规范及信息系统管理要求',
        handling: '修复系统控制、追查后台操作',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '无预算超预算支出识别模型',
        logic: '将报销、合同、付款与预算占用实时比对，识别无预算、超预算、先支后批和化整为零规避控制',
        source: '预算系统、费控、合同、司库',
        hits: 13,
        amountWan: 6800
      },
      {
        name: '预算执行进度偏离模型',
        logic: '按月计算执行率与时间进度偏差，识别前低后高、年末突击和长期无执行项目',
        source: '预算系统、财务共享',
        hits: 16,
        amountWan: 9300
      },
      {
        name: '预算调剂异常模型',
        logic: '分析调剂频次、金额、科目方向和审批层级，识别频繁调剂、专款挪用和年末调增',
        source: '预算系统、OA 审批流',
        hits: 8,
        amountWan: 4200
      },
      {
        name: '结转结余沉淀模型',
        logic: '按项目计算资金闲置月数和结转年限，结合项目进度识别应收回统筹资金',
        source: '预算系统、项目管理系统、司库',
        hits: 11,
        amountWan: 9300
      },
      {
        name: '收入预算背离模型',
        logic: '将收入、开票、回款、业务量和预算进行多维度比对，识别截留和虚增收入',
        source: 'ERP、发票池、司库、CRM',
        hits: 7,
        amountWan: 2600
      }
    ],
    templates: [
      { name: '预算执行审计实施方案', phase: '计划', required: true },
      { name: '预算执行与调整核查底稿', phase: '现场', required: true },
      { name: '结转结余资金清理表', phase: '现场', required: true },
      { name: '预算执行审计报告', phase: '报告', required: true },
      { name: '预算问题整改与预算调整台账', phase: '整改', required: true },
      { name: '预算绩效评价复核表', phase: '报告', required: false }
    ],
    trend: [
      { year: '2022', projects: 5, findings: 26, amountWan: 8600 },
      { year: '2023', projects: 6, findings: 30, amountWan: 10200 },
      { year: '2024', projects: 7, findings: 33, amountWan: 11800 },
      { year: '2025', projects: 7, findings: 29, amountWan: 9900 },
      { year: '2026', projects: 8, findings: 35, amountWan: 12600 }
    ],
    projects: [
      {
        id: 'sp-budget-01',
        code: 'ZX-2026-211',
        name: '集团 2026 年度预算执行审计',
        org: '集团财务部及全部预算责任中心',
        leader: '罗静',
        period: '2026-01 至 2026-12',
        status: 'ONGOING',
        progress: 70,
        riskLevel: 'HIGH',
        findings: 11,
        amountWan: 6800,
        rectRate: 33,
        planEnd: '2027-02-28',
        teamSize: 9,
        scope: '经营、资本、筹资预算执行及决算编制'
      },
      {
        id: 'sp-budget-02',
        code: 'ZX-2026-212',
        name: '资本性支出预算执行专项审计',
        org: '投资管理部、工程管理部',
        leader: '高翔',
        period: '2026-01 至 2026-10',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 4200,
        rectRate: 62,
        planEnd: '2026-12-31',
        teamSize: 6,
        scope: '技改、基建和信息化资本开支预算与项目进度'
      },
      {
        id: 'sp-budget-03',
        code: 'ZX-2026-213',
        name: '专项资金预算执行与调剂审计',
        org: '相关业务事业部',
        leader: '周敏',
        period: '2026-03 至 2026-11',
        status: 'RECTIFYING',
        progress: 78,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 9300,
        rectRate: 48,
        planEnd: '2027-01-31',
        teamSize: 6,
        scope: '科研、技改、帮扶等专项资金预算执行和调剂'
      },
      {
        id: 'sp-budget-04',
        code: 'ZX-2026-214',
        name: '三家二级单位预算管理延伸审计',
        org: '华南、华东、西部公司',
        leader: '孙磊',
        period: '2025-01 至 2026-09',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 2600,
        rectRate: 100,
        planEnd: '2026-10-25',
        teamSize: 5,
        scope: '基层预算编制、执行、调整和决算'
      },
      {
        id: 'sp-budget-05',
        code: 'ZX-2026-215',
        name: '“三公”经费预算执行专项审计',
        org: '行政部、财务共享中心',
        leader: '唐悦',
        period: '2026-06 至 2027-01',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-31',
        teamSize: 4,
        scope: '因公出国、公务接待、公务用车预算与实际支出'
      },
      {
        id: 'sp-budget-06',
        code: 'ZX-2026-216',
        name: '预算绩效一体化运行检查（暂停）',
        org: '集团财务部、绩效办',
        leader: '陈曦',
        period: '2026-04 至 2026-12',
        status: 'SUSPENDED',
        progress: 40,
        riskLevel: 'LOW',
        findings: 4,
        amountWan: 0,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '绩效目标、监控、评价和结果应用，待绩效系统升级后恢复'
      }
    ],
    findings: [
      {
        id: 'sf-budget-01',
        code: 'WT-2026-211',
        projectId: 'sp-budget-01',
        projectName: '集团 2026 年度预算执行审计',
        title: '13 笔无预算、超预算支出合计 6,800 万元，其中 5 笔先付款后补预算',
        basis: '《预算法》及集团预算管理办法',
        amountWan: 6800,
        severity: 'HIGH',
        owner: '集团财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-budget-02',
        code: 'WT-2026-212',
        projectId: 'sp-budget-02',
        projectName: '资本性支出预算执行专项审计',
        title: '4 个基建项目超概算 4,200 万元，预算调整未按权限审批',
        basis: '预算调整及投资管理相关制度',
        amountWan: 4200,
        severity: 'HIGH',
        owner: '工程管理部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-budget-03',
        code: 'WT-2026-213',
        projectId: 'sp-budget-03',
        projectName: '专项资金预算执行与调剂审计',
        title: '专项资金 9,300 万元结转超两年未使用，其中 1,800 万元被调剂用于日常经费',
        basis: '预算法及专项资金管理规定',
        amountWan: 9300,
        severity: 'HIGH',
        owner: '相关业务事业部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-budget-04',
        code: 'WT-2026-214',
        projectId: 'sp-budget-04',
        projectName: '三家二级单位预算管理延伸审计',
        title: '2 家单位隐瞒场地租赁收入 2,600 万元未纳入预算和账内核算',
        basis: '《会计法》《预算法》',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '华南区域公司',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-budget-05',
        code: 'WT-2026-215',
        projectId: 'sp-budget-01',
        projectName: '集团 2026 年度预算执行审计',
        title: '公务接待费超预算 21%，部分接待费以会议费、培训费名义列支',
        basis: '中央八项规定精神及三公经费管理规定',
        amountWan: 186,
        severity: 'MID',
        owner: '行政部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-budget-06',
        code: 'WT-2026-216',
        projectId: 'sp-budget-06',
        projectName: '预算绩效一体化运行检查（暂停）',
        title: '38 个项目绩效目标事后补编，12 个项目自评得分与实际指标偏差超过 20 分',
        basis: '全面实施预算绩效管理意见',
        amountWan: 0,
        severity: 'MID',
        owner: '绩效办',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-budget-07',
        code: 'WT-2026-217',
        projectId: 'sp-budget-01',
        projectName: '集团 2026 年度预算执行审计',
        title: '决算报表与总账存在 23 处差异，合并抵销分录未附依据',
        basis: '决算编制及合并报表准则',
        amountWan: 0,
        severity: 'LOW',
        owner: '集团财务部',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/expense',
    category: 'finance',
    name: '费用资金审计',
    code: 'ZX-FIN-03',
    priority: 'CORE',
    tagline: '盯紧报销支付，守住资金关口',
    summary:
      '对费用报销、资金支付、银行账户和往来对账开展常态化审计，依托规则引擎和数据模型识别虚假发票、拆分报销、违规支付和资金挪用。审计与既有费用规则库、银行账户台账和对账批次联动，推动费用合规和资金安全闭环管理。',
    objectives: [
      '检查费用报销真实性、合规性和审批完整性，遏制虚列费用和套取资金',
      '核查资金支付审批、收款账户和合同发票一致性，防范支付欺诈',
      '检查银行账户管理、银企对账和未达账项清理',
      '评价公务卡、备用金和借款管理及“小金库”风险',
      '推动费用规则库迭代、预警处置和整改闭环'
    ],
    scope:
      '覆盖集团本部及下属单位全部费用报销、资金支付、银行账户、公务卡和备用金业务，重点关注招待费、会议费、差旅费、培训费、咨询服务费和大额对私支付；审计期间以最近 12 个月为主，异常事项追溯以前年度。',
    basis: [
      {
        name: '《中华人民共和国会计法》',
        clause: '会计核算、原始凭证真实性和资金监督相关条款',
        usage: '费用列支和凭证合规定性'
      },
      {
        name: '《中华人民共和国发票管理办法》',
        clause: '发票开具、取得、查验和违规处罚相关规定',
        usage: '虚假、不合规发票认定'
      },
      {
        name: '《人民币银行结算账户管理办法》',
        clause: '银行账户开立、使用、变更、撤销和资金收付管理',
        usage: '账户合规与公款私存核查'
      },
      {
        name: '《中央八项规定及其实施细则精神》',
        clause: '公务接待、差旅、会议、培训、用车和礼品礼金纪律要求',
        usage: '职务消费类费用审计定性'
      },
      {
        name: '《企业内部控制应用指引第 6 号——资金活动》',
        clause: '资金营运、筹资、投资和支付审批控制要求',
        usage: '资金支付内控评价'
      },
      {
        name: '集团费用报销管理办法与资金支付审批制度',
        clause: '报销标准、审批权限、支付方式、备用金和对账要求',
        usage: '判断内部制度执行偏差'
      }
    ],
    risks: [
      {
        area: '虚假发票与虚列费用',
        risk: '取得虚开、变造发票或用不合规票据报销，虚列会议费、咨询费套取资金',
        level: 'HIGH',
        signal: '发票查验不符、销方注销、连号发票、会议费无清单、咨询费无成果',
        programCode: 'P-01',
        alert: true,
        hits: 26,
        amountWan: 1280
      },
      {
        area: '拆分报销规避审批',
        risk: '将同一事项拆分为多笔低于审批权限或招标限额的报销',
        level: 'HIGH',
        signal: '同日期同商户多笔单据、金额贴近审批阈值、报销人集中',
        programCode: 'P-02',
        alert: true,
        hits: 18,
        amountWan: 860
      },
      {
        area: '资金支付欺诈',
        risk: '收款账户被篡改、伪造合同和验收，向陌生账户或个人账户付款',
        level: 'HIGH',
        signal: '供应商账户与历史不一致、付款前紧急变更、对私大额支付',
        programCode: 'P-03',
        alert: true,
        hits: 5,
        amountWan: 3400
      },
      {
        area: '银行账户与对账',
        risk: '账户未纳管、长期不动户未清理，银企对账不及时、差异长期挂账',
        level: 'MID',
        signal: '对账单未签章、余额调节表差异超 3 个月、网银 U 盾分管失效',
        programCode: 'P-04',
        alert: false,
        hits: 12,
        amountWan: 0
      },
      {
        area: '公务卡与备用金',
        risk: '公务卡违规套现、备用金长期挂账、借款不还且未冲账',
        level: 'MID',
        signal: '大额整数消费、同一商户多次提现、员工借款超期、离职未清',
        programCode: 'P-05',
        alert: true,
        hits: 15,
        amountWan: 420
      },
      {
        area: '三公经费与职务消费',
        risk: '超标准接待、超范围陪餐、公车私用、差旅费虚报冒领',
        level: 'HIGH',
        signal: '人均接待费超标、行程与发票不符、节假日异常报销',
        programCode: 'P-06',
        alert: true,
        hits: 21,
        amountWan: 268
      },
      {
        area: '供应商与付款一致性',
        risk: '合同、发票、付款、验收“四流”不一致，重复付款',
        level: 'MID',
        signal: '同一发票多次报销、付款金额与合同不符、收款方与开票方不一致',
        programCode: 'P-07',
        alert: false,
        hits: 9,
        amountWan: 730
      },
      {
        area: '费用预算控制',
        risk: '费用超预算列支、预算外支出未审批，年末突击花钱',
        level: 'LOW',
        signal: '预算占用不足仍提交、12 月报销占比高',
        programCode: 'P-08',
        alert: false,
        hits: 14,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '发票合规性全量查验',
        method: '数据分析、发票查验、抽样检查',
        dataSource: '发票池、费控系统、税务发票查验平台',
        sample: '审计期全部进项发票自动查验，异常发票和大额费用凭证逐笔复核',
        risk: '虚假发票与虚列费用'
      },
      {
        code: 'P-02',
        name: '拆分报销与阈值规避识别',
        method: '数据分析、穿行测试',
        dataSource: '费控系统、OA 审批流、商户与支付数据',
        sample: '按报销人、商户、日期和金额聚类，识别阈值附近拆单',
        risk: '拆分报销规避审批'
      },
      {
        code: 'P-03',
        name: '资金支付与账户一致性核查',
        method: '函证、流水分析、现场检查',
        dataSource: '司库系统、网银流水、供应商主数据、合同系统',
        sample: '大额支付和账户变更全量核查，抽样函证供应商余额',
        risk: '资金支付欺诈'
      },
      {
        code: 'P-04',
        name: '银行账户与银企对账审计',
        method: '函证、重新计算、现场检查',
        dataSource: '银行账户台账、对账单、余额调节表、司库',
        sample: '全部账户函证，抽查对账批次和未达账项清理',
        risk: '银行账户与对账'
      },
      {
        code: 'P-05',
        name: '公务卡与备用金专项检查',
        method: '数据分析、抽样检查、函证',
        dataSource: '公务卡系统、备用金台账、员工借款表',
        sample: '全部备用金和超期借款，公务卡异常交易逐笔核查',
        risk: '公务卡与备用金'
      },
      {
        code: 'P-06',
        name: '三公经费与差旅会议审计',
        method: '数据分析、凭证抽查、现场核查',
        dataSource: '费控系统、车辆管理、酒店与机票数据、会议系统',
        sample: '招待、差旅、会议、培训费用全量分析，异常单据抽查附件',
        risk: '三公经费与职务消费'
      },
      {
        code: 'P-07',
        name: '四流一致与重复付款核查',
        method: '数据分析、重新计算、函证',
        dataSource: '合同、发票、验收、付款系统',
        sample: '大额采购付款按合同—发票—验收—付款匹配，查重发票和付款',
        risk: '供应商与付款一致性'
      },
      {
        code: 'P-08',
        name: '费用预算与审批控制测试',
        method: '穿行测试、控制测试',
        dataSource: '预算系统、费控系统、审批权限表',
        sample: '选取各费用类型典型流程测试预算校验和审批权限',
        risk: '费用预算控制'
      },
      {
        code: 'P-09',
        name: '“小金库”与账外资金排查',
        method: '数据分析、访谈、突击盘点',
        dataSource: '银行流水、收据存根、工会与食堂账、电商收款',
        sample: '重点单位工会、食堂、协会和网点收入与支出核查',
        risk: '小金库'
      },
      {
        code: 'P-10',
        name: '费用规则库有效性评估',
        method: '规则回测、数据分析',
        dataSource: '费用规则引擎、命中明细、处置记录',
        sample: '对现有规则命中率、误报率和处置闭环进行回测',
        risk: '规则引擎有效性'
      },
      {
        code: 'P-11',
        name: '费用报销满意度与流程效率评价',
        method: '问卷调查、流程分析',
        dataSource: '费控系统流程时长、员工满意度调查',
        sample: '报销周期、退回率和退单原因分析',
        risk: '报销流程效率'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '发票合规率',
        formula: '合规发票份数÷查验发票总份数×100%',
        target: '≥99%',
        actual: '96.2%',
        unit: '%',
        weight: 12,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '费用报销合规率',
        formula: '合规报销笔数÷抽查报销笔数×100%',
        target: '≥98%',
        actual: '93.5%',
        unit: '%',
        weight: 12,
        score: 81.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '异常支付拦截率',
        formula: '系统拦截异常支付笔数÷识别异常笔数×100%',
        target: '≥95%',
        actual: '88.6%',
        unit: '%',
        weight: 11,
        score: 82.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '银行对账及时率',
        formula: '按期完成对账账户数÷应对账账户数×100%',
        target: '100%',
        actual: '94.8%',
        unit: '%',
        weight: 11,
        score: 87.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '备用金清理率',
        formula: '已清理备用金余额÷期初余额×100%',
        target: '≥90%',
        actual: '78.3%',
        unit: '%',
        weight: 11,
        score: 74.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '三公经费预算执行偏差率',
        formula: '|实际-预算|÷预算×100%',
        target: '≤5%',
        actual: '12.6%',
        unit: '%',
        weight: 11,
        score: 70.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-07',
        name: '重复付款率',
        formula: '重复付款金额÷付款总额×100%',
        target: '≤0.1%',
        actual: '0.42%',
        unit: '%',
        weight: 11,
        score: 76.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '预警处置闭环率',
        formula: '已闭环预警数÷预警总数×100%',
        target: '≥90%',
        actual: '82.7%',
        unit: '%',
        weight: 11,
        score: 78.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '报销平均周期',
        formula: '报销单提交至付款完成平均工作日',
        target: '≤5 个工作日',
        actual: '7.8 天',
        unit: '天',
        weight: 10,
        score: 80.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '虚假发票类',
        symptom: '发票查验不符、销方走逃注销，以办公用品、会议费、咨询费名义虚列支出',
        basis: '《发票管理办法》《会计法》',
        handling: '剔除列支、追缴税款、追责，涉嫌虚开移送',
        severity: 'HIGH'
      },
      {
        type: '拆分报销类',
        symptom: '同一事项拆单规避审批权限或招标限额，单据时间、商户、金额高度雷同',
        basis: '集团费用审批与采购管理制度',
        handling: '合并认定、补办审批、通报批评',
        severity: 'HIGH'
      },
      {
        type: '支付欺诈类',
        symptom: '供应商收款账户临时变更、付款至个人账户，伪造合同验收资料',
        basis: '资金活动内控指引及资金支付制度',
        handling: '冻结付款、追赃挽损，移送公安或纪检',
        severity: 'HIGH'
      },
      {
        type: '账户管理类',
        symptom: '银行账户未纳入司库、长期不动户未撤销，对账不及时、调节表无复核',
        basis: '银行账户管理办法及司库制度',
        handling: '限期纳管销户、补作对账、追责',
        severity: 'MID'
      },
      {
        type: '备用金类',
        symptom: '备用金长期挂账、员工借款离职未清，公务卡大额整数消费疑似套现',
        basis: '备用金和公务卡管理办法',
        handling: '限期归还、停卡冻结，纳入离职会签',
        severity: 'MID'
      },
      {
        type: '三公消费类',
        symptom: '超标准接待、无公函接待、陪餐人数超标，公车私用、虚报差旅',
        basis: '中央八项规定精神及三公经费管理制度',
        handling: '退赔费用、依规处理、核减预算',
        severity: 'HIGH'
      },
      {
        type: '重复付款类',
        symptom: '同一发票或同一合同节点重复付款，收款方与开票方不一致',
        basis: '会计核算与资金支付内控要求',
        handling: '追回重复款项、完善校验规则',
        severity: 'MID'
      },
      {
        type: '小金库类',
        symptom: '虚列支出套取资金转入工会、食堂或个人账户，用于违规福利和招待',
        basis: '会计法及“小金库”治理相关规定',
        handling: '收缴资金、追责问责，移送纪检',
        severity: 'HIGH'
      },
      {
        type: '流程效率类',
        symptom: '报销退回率高、审批链条长、线下单据重复录入',
        basis: '费用报销管理与数字化建设要求',
        handling: '优化流程、推广电子发票和自动校验',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '虚开发票与异常商户模型',
        logic: '发票查验状态、销方风险画像、品名与经营范围、连号和开具时间等规则组合评分',
        source: '发票池、税务查验、工商数据',
        hits: 26,
        amountWan: 1280
      },
      {
        name: '拆单规避审批模型',
        logic: '按报销人、商户、日期、项目聚类，识别同日多笔且金额贴近审批阈值的单据',
        source: '费控系统、OA',
        hits: 18,
        amountWan: 860
      },
      {
        name: '收款账户变更欺诈模型',
        logic: '付款前账户变更、新账户首次付款、账户与供应商主数据不一致等风险信号预警',
        source: '司库、供应商主数据、网银',
        hits: 5,
        amountWan: 3400
      },
      {
        name: '公务卡套现识别模型',
        logic: '大额整数消费、商户类型异常、消费时间与差旅不符、还款来源为公司账户等特征',
        source: '公务卡系统、银联数据、费控',
        hits: 15,
        amountWan: 420
      },
      {
        name: '重复付款查重模型',
        logic: '以发票号、合同号、金额、收款方和付款节点多维匹配，识别重复报销和重复付款',
        source: '费控、应付、司库、发票池',
        hits: 9,
        amountWan: 730
      }
    ],
    templates: [
      { name: '费用资金审计实施方案', phase: '计划', required: true },
      { name: '费用报销抽查与发票查验底稿', phase: '现场', required: true },
      { name: '银行账户函证与对账核查表', phase: '现场', required: true },
      { name: '费用资金审计报告', phase: '报告', required: true },
      { name: '预警命中处置与整改台账', phase: '整改', required: true },
      { name: '公务卡与备用金专项检查表', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 6, findings: 38, amountWan: 2600 },
      { year: '2023', projects: 7, findings: 44, amountWan: 3100 },
      { year: '2024', projects: 8, findings: 49, amountWan: 3600 },
      { year: '2025', projects: 8, findings: 46, amountWan: 3300 },
      { year: '2026', projects: 9, findings: 52, amountWan: 4100 }
    ],
    projects: [
      {
        id: 'sp-expense-01',
        code: 'ZX-2026-221',
        name: '集团本部费用报销与资金支付专项审计',
        org: '集团总部',
        leader: '罗静',
        period: '2026-01 至 2026-12',
        status: 'ONGOING',
        progress: 66,
        riskLevel: 'HIGH',
        findings: 13,
        amountWan: 1280,
        rectRate: 40,
        planEnd: '2027-02-28',
        teamSize: 8,
        scope: '本部及共享中心费用报销、大额支付和银行账户'
      },
      {
        id: 'sp-expense-02',
        code: 'ZX-2026-222',
        name: '华南区域公司费用资金审计',
        org: '华南区域总部',
        leader: '高翔',
        period: '2026-01 至 2026-09',
        status: 'REPORTING',
        progress: 92,
        riskLevel: 'MID',
        findings: 9,
        amountWan: 860,
        rectRate: 68,
        planEnd: '2026-12-30',
        teamSize: 5,
        scope: '招待差旅会议费、公务卡和备用金'
      },
      {
        id: 'sp-expense-03',
        code: 'ZX-2026-223',
        name: '华东供应链公司资金支付与对账审计',
        org: '华东供应链有限公司',
        leader: '周敏',
        period: '2026-02 至 2026-10',
        status: 'RECTIFYING',
        progress: 81,
        riskLevel: 'HIGH',
        findings: 10,
        amountWan: 3400,
        rectRate: 55,
        planEnd: '2027-01-31',
        teamSize: 6,
        scope: '供应商付款、账户变更、银企对账和票据'
      },
      {
        id: 'sp-expense-04',
        code: 'ZX-2026-224',
        name: '西部能源公司三公经费专项检查',
        org: '西部能源有限公司',
        leader: '孙磊',
        period: '2026-03 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 268,
        rectRate: 100,
        planEnd: '2026-10-15',
        teamSize: 4,
        scope: '公务接待、公车、差旅和会议培训费用'
      },
      {
        id: 'sp-expense-05',
        code: 'ZX-2026-225',
        name: '工会食堂账外资金排查',
        org: '集团工会、行政部',
        leader: '唐悦',
        period: '2026-09 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 4,
        scope: '工会、食堂、协会和网点收支及小金库风险'
      },
      {
        id: 'sp-expense-06',
        code: 'ZX-2026-226',
        name: '费用规则引擎有效性回测（暂停）',
        org: '审计部、财务共享中心',
        leader: '陈曦',
        period: '2026-05 至 2026-12',
        status: 'SUSPENDED',
        progress: 45,
        riskLevel: 'LOW',
        findings: 3,
        amountWan: 0,
        rectRate: 25,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '现有 48 条费用规则命中率、误报率和处置闭环，待规则平台接口恢复'
      }
    ],
    findings: [
      {
        id: 'sf-expense-01',
        code: 'WT-2026-221',
        projectId: 'sp-expense-01',
        projectName: '集团本部费用报销与资金支付专项审计',
        title: '26 份发票查验不符，涉及会议费、咨询费 1,280 万元，其中 4 家销方已注销',
        basis: '《发票管理办法》《会计法》',
        amountWan: 1280,
        severity: 'HIGH',
        owner: '财务共享中心',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-expense-02',
        code: 'WT-2026-222',
        projectId: 'sp-expense-02',
        projectName: '华南区域公司费用资金审计',
        title: '同一酒店同日 18 笔拆单报销 860 万元，规避分管领导审批权限',
        basis: '集团费用审批管理制度',
        amountWan: 860,
        severity: 'HIGH',
        owner: '华南区域公司行政部',
        dueDate: '2027-01-20',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-expense-03',
        code: 'WT-2026-223',
        projectId: 'sp-expense-03',
        projectName: '华东供应链公司资金支付与对账审计',
        title: '供应商付款账户在付款前 2 天变更，3,400 万元支付至异地个人账户后转出',
        basis: '资金活动内控指引及支付管理制度',
        amountWan: 3400,
        severity: 'HIGH',
        owner: '华东供应链公司财务部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-expense-04',
        code: 'WT-2026-224',
        projectId: 'sp-expense-04',
        projectName: '西部能源公司三公经费专项检查',
        title: '超标准接待及无公函接待涉及 268 万元，部分以会议费列支',
        basis: '中央八项规定精神及接待管理办法',
        amountWan: 268,
        severity: 'HIGH',
        owner: '西部能源公司综合部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-expense-05',
        code: 'WT-2026-225',
        projectId: 'sp-expense-01',
        projectName: '集团本部费用报销与资金支付专项审计',
        title: '食堂承包费及小卖部收入 420 万元未入账，存入个人账户用于员工福利',
        basis: '会计法及“小金库”治理规定',
        amountWan: 420,
        severity: 'HIGH',
        owner: '集团工会',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-expense-06',
        code: 'WT-2026-226',
        projectId: 'sp-expense-06',
        projectName: '费用规则引擎有效性回测（暂停）',
        title: '48 条规则中 11 条连续 6 个月零命中，3 条误报率超过 40%',
        basis: '费用审计规则库管理要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '审计部数字化组',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-expense-07',
        code: 'WT-2026-227',
        projectId: 'sp-expense-01',
        projectName: '集团本部费用报销与资金支付专项审计',
        title: '员工备用金 730 万元超期未清理，其中 12 名离职人员借款未收回',
        basis: '备用金管理办法',
        amountWan: 730,
        severity: 'MID',
        owner: '财务共享中心',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/receivable',
    category: 'finance',
    name: '收入与应收审计',
    code: 'ZX-FIN-04',
    priority: 'COMMON',
    tagline: '核收入质量，清应收风险',
    summary:
      '对营业收入、合同资产、应收账款、应收票据和回款管理开展审计，核查收入确认合规性、信用政策执行、坏账计提和催收有效性，揭示虚增收入、回款滞后、客户信用恶化和坏账损失风险。审计以客户、合同、发票、回款全链路穿透为核心。',
    objectives: [
      '核实收入确认时点、金额和总额净额法运用的合规性',
      '检查应收账款、合同资产和应收票据的真实性、可回收性',
      '评价客户信用管理、授信审批和催收机制运行有效性',
      '核查坏账准备计提、核销和回款入账的合规性',
      '推动收入质量提升和应收款项压降，防范资金占用'
    ],
    scope:
      '覆盖集团及下属单位主营业务收入、其他业务收入、应收账款、合同资产、应收票据、预收款项和合同负债，重点覆盖前 20 大客户、长账龄款项、关联方应收和逾期客户；审计期间为最近三个会计年度。',
    basis: [
      { name: '《中华人民共和国审计法》', clause: '财务收支真实合法效益审计监督相关条款', usage: '收入应收审计依据' },
      {
        name: '《企业会计准则第 14 号——收入》',
        clause: '五步法收入确认、控制权转移、时点与时段、总额净额和合同成本相关规定',
        usage: '收入确认审计定性'
      },
      {
        name: '《企业会计准则第 22 号——金融工具确认和计量》',
        clause: '应收款项预期信用损失、坏账准备和终止确认相关规定',
        usage: '坏账计提与票据审计'
      },
      { name: '《中华人民共和国会计法》', clause: '会计核算真实性和原始凭证要求', usage: '收入与往来核算合规检查' },
      {
        name: '《中华人民共和国发票管理办法》',
        clause: '发票开具与收入确认、纳税义务发生时间相关要求',
        usage: '开票与收入差异核查'
      },
      {
        name: '集团客户信用与应收账款管理制度',
        clause: '客户授信、账期、催收、坏账核销和考核相关规定',
        usage: '评价信用与回款管理'
      }
    ],
    risks: [
      {
        area: '收入确认',
        risk: '未满足控制权转移即确认收入、时段法依据不足、总额净额误用虚增规模',
        level: 'HIGH',
        signal: '签收单缺失、验收周期异常、代理商库存积压、毛利率与同行偏离',
        programCode: 'P-01',
        alert: true,
        hits: 12,
        amountWan: 15200
      },
      {
        area: '应收账款回收',
        risk: '长账龄应收占比高、客户逾期严重，回款计划未执行，形成坏账',
        level: 'HIGH',
        signal: '账龄迁徙恶化、逾期客户集中、催收记录缺失、以房抵债',
        programCode: 'P-02',
        alert: true,
        hits: 16,
        amountWan: 23800
      },
      {
        area: '信用管理',
        risk: '客户授信流于形式、超信用额度发货、信用额度审批无依据',
        level: 'HIGH',
        signal: '超额度订单未冻结、新客户大额赊销、信用评级长期不更新',
        programCode: 'P-03',
        alert: true,
        hits: 9,
        amountWan: 7600
      },
      {
        area: '坏账准备',
        risk: '坏账计提比例偏低、应核销未核销、核销后回款未入账',
        level: 'MID',
        signal: '计提比例低于账龄组合、核销审批不全、收回款项挂往来',
        programCode: 'P-04',
        alert: false,
        hits: 7,
        amountWan: 4300
      },
      {
        area: '应收票据',
        risk: '票据台账与实物不符、商业承兑汇票风险高、贴现背书未终止确认',
        level: 'MID',
        signal: '商票逾期、票据背书无真实交易、贴现追索权未披露',
        programCode: 'P-05',
        alert: false,
        hits: 5,
        amountWan: 3200
      },
      {
        area: '合同与对账',
        risk: '合同条款与收入确认、回款条件不一致，长期未与客户对账',
        level: 'MID',
        signal: '无合同发货、对账函证差异大、微信邮件确认替代盖章',
        programCode: 'P-06',
        alert: false,
        hits: 11,
        amountWan: 0
      },
      {
        area: '关联方往来',
        risk: '关联方应收长期挂账、通过关联客户虚增收入或资金占用',
        level: 'HIGH',
        signal: '关联客户无实际经营、回款来自第三方、期末集中回款',
        programCode: 'P-07',
        alert: true,
        hits: 6,
        amountWan: 5800
      },
      {
        area: '回款与舞弊',
        risk: '业务员代收货款、回款不入账、挪用回款资金',
        level: 'HIGH',
        signal: '客户付款至个人账户、回款与发票客户不一致、现金收款',
        programCode: 'P-08',
        alert: true,
        hits: 4,
        amountWan: 960
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '收入确认穿行与截止测试',
        method: '穿行测试、截止测试、函证、数据分析',
        dataSource: 'ERP 销售模块、合同系统、发货与签收系统、发票池',
        sample: '前 20 大客户及年末前后 15 天交易全量抽查，函证交易额和余额',
        risk: '收入确认'
      },
      {
        code: 'P-02',
        name: '应收款项账龄与回款分析',
        method: '数据分析、重新计算、函证',
        dataSource: '应收模块、账龄表、司库回款流水、催收系统',
        sample: '全部应收款项账龄分析，长账龄和逾期客户逐户核查',
        risk: '应收账款回收'
      },
      {
        code: 'P-03',
        name: '客户信用与授信审批审计',
        method: '检查、穿行测试、访谈',
        dataSource: 'CRM、信用管理系统、授信审批单、客户征信',
        sample: '前 50 大客户授信额度、账期和审批记录抽查',
        risk: '信用管理'
      },
      {
        code: 'P-04',
        name: '坏账准备与核销核查',
        method: '重新计算、检查、函证',
        dataSource: '坏账政策、账龄迁徙表、核销审批、诉讼台账',
        sample: '大额坏账计提和全部核销事项复核，检查核销后回款',
        risk: '坏账准备'
      },
      {
        code: 'P-05',
        name: '应收票据与合同资产审计',
        method: '监盘、函证、重新计算',
        dataSource: '票据台账、票据池、合同资产明细、贴现合同',
        sample: '库存票据监盘、主要承兑人函证、贴现背书终止确认测试',
        risk: '应收票据'
      },
      {
        code: 'P-06',
        name: '合同条款与客户对账检查',
        method: '文件检查、函证',
        dataSource: '合同系统、对账单、销售台账',
        sample: '抽取主要销售合同核查付款、验收、退货条款，发函对账',
        risk: '合同与对账'
      },
      {
        code: 'P-07',
        name: '关联客户与资金回流穿透',
        method: '穿透核查、工商数据比对、流水分析',
        dataSource: '关联方清单、工商信息、司库、银行流水',
        sample: '关联方及可疑客户交易穿透至最终用户和资金来源',
        risk: '关联方往来'
      },
      {
        code: 'P-08',
        name: '回款合规与舞弊排查',
        method: '流水分析、函证、访谈',
        dataSource: '司库流水、收款账户清单、发票与客户主数据',
        sample: '客户回款账户与主数据比对，异常代收和现金收款核查',
        risk: '回款与舞弊'
      },
      {
        code: 'P-09',
        name: '退货、折扣与返利审计',
        method: '数据分析、抽样检查',
        dataSource: 'ERP 退货模块、返利协议、红字发票',
        sample: '大额退货和返利计提、兑付凭证抽查',
        risk: '销售折让'
      },
      {
        code: 'P-10',
        name: '应收账款考核与催收机制评价',
        method: '访谈、数据分析',
        dataSource: '绩效考核系统、催收记录、法务诉讼台账',
        sample: '销售考核是否挂钩回款，逾期催收和诉讼时效管理',
        risk: '催收机制'
      },
      {
        code: 'P-11',
        name: '收入与应收数据一致性校验',
        method: '数据分析、IT 测试',
        dataSource: 'ERP、CRM、发票、司库、总账',
        sample: '收入、开票、回款、应收四方数据自动核对',
        risk: '数据一致性'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '收入确认合规率',
        formula: '合规确认收入金额÷抽查收入金额×100%',
        target: '≥98%',
        actual: '94.3%',
        unit: '%',
        weight: 12,
        score: 83.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '应收账款周转率',
        formula: '营业收入÷应收账款平均余额（次）',
        target: '≥6 次',
        actual: '4.8 次',
        unit: '次',
        weight: 12,
        score: 74.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '逾期应收占比',
        formula: '逾期应收余额÷应收总额×100%',
        target: '≤15%',
        actual: '24.6%',
        unit: '%',
        weight: 11,
        score: 68.5,
        level: 'D',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '长账龄应收占比',
        formula: '1 年以上应收÷应收总额×100%',
        target: '≤10%',
        actual: '17.2%',
        unit: '%',
        weight: 11,
        score: 70.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '坏账准备计提充分率',
        formula: '审计认可准备÷应计提准备×100%',
        target: '≥95%',
        actual: '87.8%',
        unit: '%',
        weight: 11,
        score: 77.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '客户授信覆盖率',
        formula: '已授信客户交易额÷赊销总额×100%',
        target: '100%',
        actual: '91.5%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '客户对账完成率',
        formula: '已对账客户数÷应对账客户数×100%',
        target: '≥95%',
        actual: '83.9%',
        unit: '%',
        weight: 11,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '回款率',
        formula: '当期实际回款÷当期应收发生额×100%',
        target: '≥90%',
        actual: '84.7%',
        unit: '%',
        weight: 11,
        score: 79.5,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-09',
        name: '应收票据逾期率',
        formula: '逾期票据金额÷票据余额×100%',
        target: '≤2%',
        actual: '5.3%',
        unit: '%',
        weight: 10,
        score: 76.0,
        level: 'C',
        trend: 'DOWN'
      }
    ],
    questions: [
      {
        type: '提前确认收入类',
        symptom: '货物未交付、验收未完成即确认收入，期末压货确认、期后退货',
        basis: '《企业会计准则第 14 号——收入》',
        handling: '审计调减收入和应收，考核追责',
        severity: 'HIGH'
      },
      {
        type: '总额净额误用类',
        symptom: '代理或贸易业务按总额法确认收入，虚增营业收入规模',
        basis: '收入准则关于主要责任人与代理人判断',
        handling: '改按净额法列报，调整考核口径',
        severity: 'HIGH'
      },
      {
        type: '应收坏账类',
        symptom: '长账龄应收长期不催收、不计提坏账，客户已失联仍挂账',
        basis: '金融工具减值准则及资产减值规定',
        handling: '补提坏账、启动法律催收和核销',
        severity: 'HIGH'
      },
      {
        type: '信用失控类',
        symptom: '超授信额度发货、新客户大额赊销无审批，信用评级长期不更新',
        basis: '客户信用管理制度和内控指引',
        handling: '冻结超额订单、完善授信审批',
        severity: 'HIGH'
      },
      {
        type: '票据风险类',
        symptom: '收受大量商业承兑汇票且承兑人信用差，贴现背书未终止确认',
        basis: '金融工具准则及票据法',
        handling: '计提减值、完善票据准入和披露',
        severity: 'MID'
      },
      {
        type: '对账缺失类',
        symptom: '长期未与客户书面对账，差异无人处理，债权诉讼时效临近',
        basis: '会计基础工作规范和债权管理要求',
        handling: '限期函证对账、中断诉讼时效',
        severity: 'MID'
      },
      {
        type: '关联占款类',
        symptom: '关联方应收长期挂账无真实交易，或通过关联客户虚增收入',
        basis: '关联交易披露准则及会计法',
        handling: '清理占款、调整收入、追责',
        severity: 'HIGH'
      },
      {
        type: '回款舞弊类',
        symptom: '业务员代收货款、客户付款至非合同账户，回款被挪用',
        basis: '资金内控和反舞弊相关规定',
        handling: '追赃挽损、移交纪检公安',
        severity: 'HIGH'
      },
      {
        type: '返利折让类',
        symptom: '销售返利、折扣和退货未按规定计提，收入和负债不实',
        basis: '收入准则及增值税规定',
        handling: '补提返利、调整收入和税金',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '收入截止异常模型',
        logic: '识别月末年末集中确认、期后冲回、签收与开票时间倒置、无物流签收收入',
        source: 'ERP、发票池、物流系统',
        hits: 12,
        amountWan: 15200
      },
      {
        name: '应收账龄迁徙预警模型',
        logic: '按客户计算账龄迁徙率、逾期天数和回款记录，预测预期信用损失并预警',
        source: '应收模块、司库、CRM',
        hits: 16,
        amountWan: 23800
      },
      {
        name: '超信用额度发货模型',
        logic: '订单金额+未结应收与授信额度实时比对，识别超额、超账期和冻结客户发货',
        source: 'CRM、ERP、信用系统',
        hits: 9,
        amountWan: 7600
      },
      {
        name: '客户资金回流穿透模型',
        logic: '比对客户付款账户、开票客户、合同方和关联方，识别第三方代付与资金循环',
        source: '司库、工商数据、合同系统',
        hits: 6,
        amountWan: 5800
      },
      {
        name: '票据风险评分模型',
        logic: '按承兑人类型、逾期记录、保证金比例和背书链条对商票风险评分',
        source: '票据池、上海票据交易所数据',
        hits: 5,
        amountWan: 3200
      }
    ],
    templates: [
      { name: '收入与应收审计方案', phase: '计划', required: true },
      { name: '收入确认穿行测试底稿', phase: '现场', required: true },
      { name: '应收款项函证及账龄分析表', phase: '现场', required: true },
      { name: '收入与应收审计报告', phase: '报告', required: true },
      { name: '应收催收与坏账整改台账', phase: '整改', required: true },
      { name: '客户信用与授信检查表', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 5, findings: 24, amountWan: 18600 },
      { year: '2023', projects: 6, findings: 28, amountWan: 21400 },
      { year: '2024', projects: 7, findings: 31, amountWan: 24800 },
      { year: '2025', projects: 7, findings: 29, amountWan: 22600 },
      { year: '2026', projects: 8, findings: 34, amountWan: 26900 }
    ],
    projects: [
      {
        id: 'sp-recv-01',
        code: 'ZX-2026-231',
        name: '集团主营业务收入与应收款项专项审计',
        org: '集团营销中心及 6 家销售子公司',
        leader: '罗静',
        period: '2024-01 至 2026-12',
        status: 'ONGOING',
        progress: 64,
        riskLevel: 'HIGH',
        findings: 12,
        amountWan: 15200,
        rectRate: 35,
        planEnd: '2027-02-28',
        teamSize: 8,
        scope: '前 20 大客户收入确认、应收和信用管理'
      },
      {
        id: 'sp-recv-02',
        code: 'ZX-2026-232',
        name: '华南区域应收账款清收审计',
        org: '华南区域总部',
        leader: '高翔',
        period: '2025-01 至 2026-09',
        status: 'REPORTING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 23800,
        rectRate: 58,
        planEnd: '2026-12-31',
        teamSize: 6,
        scope: '长账龄和逾期应收、催收及坏账'
      },
      {
        id: 'sp-recv-03',
        code: 'ZX-2026-233',
        name: '华东贸易业务收入真实性审计',
        org: '华东供应链有限公司',
        leader: '周敏',
        period: '2025-01 至 2026-10',
        status: 'RECTIFYING',
        progress: 79,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 5800,
        rectRate: 44,
        planEnd: '2027-02-15',
        teamSize: 6,
        scope: '大宗商品贸易总额净额法、关联客户和资金回流'
      },
      {
        id: 'sp-recv-04',
        code: 'ZX-2026-234',
        name: '西部能源客户信用与票据审计',
        org: '西部能源有限公司',
        leader: '孙磊',
        period: '2026-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 3200,
        rectRate: 100,
        planEnd: '2026-10-20',
        teamSize: 4,
        scope: '信用授信、商票和应收票据'
      },
      {
        id: 'sp-recv-05',
        code: 'ZX-2026-235',
        name: '海外应收账款与外汇回款审计',
        org: '海外发展公司',
        leader: '郑海',
        period: '2026-06 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 5,
        scope: '境外客户信用、信用证、汇率和回款路径'
      },
      {
        id: 'sp-recv-06',
        code: 'ZX-2026-236',
        name: '销售回款舞弊专项排查（暂停）',
        org: '审计部、营销中心',
        leader: '唐悦',
        period: '2026-04 至 2026-12',
        status: 'SUSPENDED',
        progress: 38,
        riskLevel: 'HIGH',
        findings: 4,
        amountWan: 960,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 4,
        scope: '代收货款、第三方回款和客户主数据，待银行流水授权恢复'
      }
    ],
    findings: [
      {
        id: 'sf-recv-01',
        code: 'WT-2026-231',
        projectId: 'sp-recv-01',
        projectName: '集团主营业务收入与应收款项专项审计',
        title: '12 笔收入 15,200 万元在签收前确认，期后退货及冲回 8,600 万元',
        basis: '收入准则控制权转移规定',
        amountWan: 15200,
        severity: 'HIGH',
        owner: '营销中心、财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-recv-02',
        code: 'WT-2026-232',
        projectId: 'sp-recv-02',
        projectName: '华南区域应收账款清收审计',
        title: '逾期应收 23,800 万元，其中 6 家客户账龄超 3 年且无有效催收记录',
        basis: '金融工具减值准则及信用管理制度',
        amountWan: 23800,
        severity: 'HIGH',
        owner: '华南区域营销部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-recv-03',
        code: 'WT-2026-233',
        projectId: 'sp-recv-03',
        projectName: '华东贸易业务收入真实性审计',
        title: '3 家关联客户无实际经营，通过第三方资金循环确认贸易收入 5,800 万元',
        basis: '收入准则、关联交易及会计法',
        amountWan: 5800,
        severity: 'HIGH',
        owner: '华东供应链公司',
        dueDate: '2027-02-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-recv-04',
        code: 'WT-2026-234',
        projectId: 'sp-recv-04',
        projectName: '西部能源客户信用与票据审计',
        title: '收受商业承兑汇票 3,200 万元，其中 1,100 万元已逾期且未计提减值',
        basis: '金融工具准则及票据管理规定',
        amountWan: 3200,
        severity: 'MID',
        owner: '西部能源公司财务部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-recv-05',
        code: 'WT-2026-235',
        projectId: 'sp-recv-01',
        projectName: '集团主营业务收入与应收款项专项审计',
        title: '前 20 大客户中 3 家超信用额度发货涉及 7,600 万元，无信用保险和担保',
        basis: '客户信用管理及境外业务风控要求',
        amountWan: 7600,
        severity: 'HIGH',
        owner: '海外发展公司',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-recv-06',
        code: 'WT-2026-236',
        projectId: 'sp-recv-06',
        projectName: '销售回款舞弊专项排查（暂停）',
        title: '4 名业务员指定客户付款至个人账户，涉及回款 960 万元',
        basis: '资金内控及反舞弊规定',
        amountWan: 960,
        severity: 'HIGH',
        owner: '纪检监察组',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-recv-07',
        code: 'WT-2026-237',
        projectId: 'sp-recv-01',
        projectName: '集团主营业务收入与应收款项专项审计',
        title: '前 20 大客户中 7 家未完成年度书面对账，差异金额 4,300 万元',
        basis: '会计基础工作规范',
        amountWan: 4300,
        severity: 'MID',
        owner: '财务共享中心',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-recv-08',
        code: 'WT-2026-238',
        projectId: 'sp-recv-01',
        projectName: '集团主营业务收入与应收款项专项审计',
        title: '12 家客户对账函证未回函，部分对账差异未及时查明处理',
        basis: '会计基础工作规范及债权管理要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '财务共享中心',
        dueDate: '2027-03-31',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/tax',
    category: 'finance',
    name: '税务与发票审计',
    code: 'ZX-FIN-05',
    priority: 'COMMON',
    tagline: '查涉税风险，护发票合规',
    summary:
      '对增值税、企业所得税、个人所得税及财产行为税申报缴纳和发票管理开展审计，核查税收优惠适用、关联交易定价、税务筹划合规和发票全流程风险。审计依托税务数据模型和发票池，推动依法纳税、应享尽享和税务风险前置管控。',
    objectives: [
      '核实各税种申报计税依据、适用税率和应纳税额的准确性',
      '检查发票开具、取得、保管和红冲的合规性',
      '评价税收优惠、研发加计扣除和重组筹划适用的合规性',
      '核查关联交易转让定价、跨境支付和代扣代缴义务',
      '推动税务风险清单管理和税务内控体系完善'
    ],
    scope:
      '覆盖集团本部及全部境内外子公司各税种纳税申报、发票和税务台账，重点审计增值税进销项、企业所得税汇算清缴、个人所得税代扣代缴、印花税及房产税；审计期间一般为最近三个纳税年度，重大事项追溯。',
    basis: [
      {
        name: '《中华人民共和国税收征收管理法》',
        clause: '税务登记、申报征收、发票管理、稽查和法律责任相关条款',
        usage: '税务审计根本依据'
      },
      {
        name: '《中华人民共和国增值税暂行条例》及其实施细则',
        clause: '征税范围、税率、销项进项、视同销售和纳税义务时间',
        usage: '增值税核查'
      },
      {
        name: '《中华人民共和国企业所得税法》及其实施条例',
        clause: '收入确认、税前扣除、资产税务处理、优惠和特别纳税调整',
        usage: '企业所得税核查'
      },
      {
        name: '《中华人民共和国个人所得税法》及其实施条例',
        clause: '综合所得、股权激励、劳务报酬和代扣代缴规定',
        usage: '个税与薪酬税务核查'
      },
      {
        name: '《中华人民共和国发票管理办法》',
        clause: '发票印制、领购、开具、取得、保管和检查处罚规定',
        usage: '发票合规审计'
      },
      {
        name: '《中华人民共和国印花税法》及相关财产行为税规定',
        clause: '应税凭证、税目税率、计税依据和申报期限',
        usage: '小税种核查'
      }
    ],
    risks: [
      {
        area: '增值税',
        risk: '销项漏计视同销售、进项违规抵扣、留抵退税资料不实、纳税义务时间滞后',
        level: 'HIGH',
        signal: '税负率明显偏低、进项品名与销项背离、红冲异常、运费抵扣异常',
        programCode: 'P-01',
        alert: true,
        hits: 13,
        amountWan: 2860
      },
      {
        area: '企业所得税',
        risk: '成本费用扣除凭证不合规、资产损失资料不全、纳税调整遗漏、优惠适用条件不满足',
        level: 'HIGH',
        signal: '汇算清缴调整异常、研发加计归集混乱、白条入账、亏损弥补超期',
        programCode: 'P-02',
        alert: true,
        hits: 10,
        amountWan: 3400
      },
      {
        area: '个人所得税',
        risk: '工资薪金、年终奖、股权激励和劳务报酬未足额代扣代缴，福利性收入未计税',
        level: 'MID',
        signal: '个税申报与工资总额差异、外部专家劳务费未扣税、股权激励未备案',
        programCode: 'P-03',
        alert: false,
        hits: 8,
        amountWan: 460
      },
      {
        area: '发票管理',
        risk: '虚开、接受虚开发票，发票重复报销、红冲不规范、电子发票重复入账',
        level: 'HIGH',
        signal: '销方走逃、发票查验不符、大额咨询费、连号发票、重复 PDF',
        programCode: 'P-04',
        alert: true,
        hits: 18,
        amountWan: 1980
      },
      {
        area: '税收优惠',
        risk: '高新技术企业、研发加计、西部大开发等优惠条件不满足仍享受，留存资料缺失',
        level: 'HIGH',
        signal: '研发人员占比不达标、高新收入占比不足、优惠备案资料不全',
        programCode: 'P-05',
        alert: true,
        hits: 6,
        amountWan: 5200
      },
      {
        area: '关联交易与跨境税务',
        risk: '转让定价不公允、关联劳务和特许权使用费支付不合规、跨境所得未代扣代缴',
        level: 'HIGH',
        signal: '关联利润率偏离独立交易区间、对外支付无合同备案、受益所有人存疑',
        programCode: 'P-06',
        alert: true,
        hits: 5,
        amountWan: 6800
      },
      {
        area: '财产行为税',
        risk: '印花税合同漏缴、房产税计税原值不实、土地使用税申报错误',
        level: 'LOW',
        signal: '合同台账与印花税申报差异大、房产原值与固定资产不符',
        programCode: 'P-07',
        alert: false,
        hits: 12,
        amountWan: 320
      },
      {
        area: '税务内控',
        risk: '税务岗位不相容未分离、政策更新不及时、税务风险评估和复核缺失',
        level: 'MID',
        signal: '申报无复核、税务争议未评估、稽查问题重复发生',
        programCode: 'P-08',
        alert: false,
        hits: 7,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '增值税申报与进销项核查',
        method: '数据分析、重新计算、抽样检查',
        dataSource: '增值税申报表、发票池、ERP、税务台账',
        sample: '审计期全部申报表复核，异常进销项和视同销售逐笔核查',
        risk: '增值税'
      },
      {
        code: 'P-02',
        name: '企业所得税汇算清缴复核',
        method: '重新计算、纳税调整复核、抽样检查',
        dataSource: '所得税申报表、汇算底稿、财务账、扣除凭证',
        sample: '主要纳税调整事项和大额扣除凭证逐项复核',
        risk: '企业所得税'
      },
      {
        code: 'P-03',
        name: '个人所得税与薪酬税务审计',
        method: '数据分析、重新计算',
        dataSource: 'HR 薪酬系统、个税申报系统、股权激励台账、劳务合同',
        sample: '工资、奖金、股权、劳务和福利性收入全量比对',
        risk: '个人所得税'
      },
      {
        code: 'P-04',
        name: '发票全流程合规检查',
        method: '发票查验、数据分析、抽样检查',
        dataSource: '发票池、税务数字账户、费控系统、合同系统',
        sample: '全部进项发票查验，异常发票和大额费用发票重点抽查',
        risk: '发票管理'
      },
      {
        code: 'P-05',
        name: '税收优惠适用合规性核查',
        method: '穿行测试、重新计算、资料检查',
        dataSource: '优惠备案资料、研发辅助账、高新指标表、项目台账',
        sample: '全部享受优惠主体逐项核查条件和留存备查资料',
        risk: '税收优惠'
      },
      {
        code: 'P-06',
        name: '关联交易与跨境税务审计',
        method: '转让定价分析、函证、合同审查',
        dataSource: '关联交易台账、同期资料、对外支付备案、外汇数据',
        sample: '大额关联交易和跨境支付全覆盖，可比性分析复核',
        risk: '关联交易与跨境税务'
      },
      {
        code: 'P-07',
        name: '财产行为税申报核查',
        method: '重新计算、台账比对',
        dataSource: '合同台账、固定资产卡片、土地房产台账、申报表',
        sample: '印花税、房产税、土地使用税、车船税全量复核',
        risk: '财产行为税'
      },
      {
        code: 'P-08',
        name: '税务内控与风险管理评价',
        method: '访谈、穿行测试、控制测试',
        dataSource: '税务管理制度、申报复核记录、稽查结论、风险清单',
        sample: '税务申报、发票、优惠和争议处理关键控制测试',
        risk: '税务内控'
      },
      {
        code: 'P-09',
        name: '税务稽查与争议事项跟踪',
        method: '文件检查、访谈',
        dataSource: '税务稽查报告、处理处罚决定、行政复议资料',
        sample: '近三年稽查、评估、风险提示事项整改情况',
        risk: '税务争议'
      },
      {
        code: 'P-10',
        name: '税收筹划方案合规性评审',
        method: '方案评审、政策比对、案例分析',
        dataSource: '筹划方案、重组协议、税务意见书',
        sample: '重大重组、架构调整和优惠申请方案逐案评审',
        risk: '税务筹划'
      },
      {
        code: 'P-11',
        name: '税务数据一致性校验',
        method: '数据分析、IT 测试',
        dataSource: 'ERP、税务系统、发票池、HR、司库',
        sample: '财务账、申报表、发票和业务系统数据自动核对',
        risk: '税务数据质量'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '增值税申报准确率',
        formula: '无重大调整申报期数÷申报期总数×100%',
        target: '≥98%',
        actual: '93.6%',
        unit: '%',
        weight: 12,
        score: 81.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '企业所得税调整合规率',
        formula: '合规调整事项数÷复核调整事项数×100%',
        target: '≥97%',
        actual: '90.2%',
        unit: '%',
        weight: 12,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '个税代扣代缴准确率',
        formula: '准确申报人数÷应申报人数×100%',
        target: '≥99%',
        actual: '95.8%',
        unit: '%',
        weight: 11,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '发票合规率',
        formula: '合规发票份数÷查验发票份数×100%',
        target: '≥99%',
        actual: '95.4%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '税收优惠条件达标率',
        formula: '达标优惠事项数÷享受优惠事项数×100%',
        target: '100%',
        actual: '91.7%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '关联交易定价合规率',
        formula: '符合独立交易原则交易金额÷关联交易总额×100%',
        target: '≥95%',
        actual: '86.3%',
        unit: '%',
        weight: 11,
        score: 77.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '小税种申报准确率',
        formula: '准确申报税种次数÷申报总次数×100%',
        target: '≥98%',
        actual: '94.1%',
        unit: '%',
        weight: 11,
        score: 83.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '税务风险预警处置率',
        formula: '已处置预警数÷预警总数×100%',
        target: '≥90%',
        actual: '81.6%',
        unit: '%',
        weight: 11,
        score: 76.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '税务稽查问题重复率',
        formula: '重复发生问题数÷稽查问题总数×100%',
        target: '≤5%',
        actual: '9.8%',
        unit: '%',
        weight: 10,
        score: 73.5,
        level: 'C',
        trend: 'DOWN'
      }
    ],
    questions: [
      {
        type: '增值税违规类',
        symptom: '视同销售未计销项、违规抵扣进项、留抵退税资料不实、纳税义务发生时间错误',
        basis: '增值税暂行条例及征管法',
        handling: '补税滞纳金、调整申报，涉嫌偷税移送',
        severity: 'HIGH'
      },
      {
        type: '所得税扣除类',
        symptom: '不合规凭证列支成本、资产损失资料不全、超标准扣除和纳税调整遗漏',
        basis: '企业所得税法及税前扣除凭证管理办法',
        handling: '纳税调增、补税罚款，规范凭证管理',
        severity: 'HIGH'
      },
      {
        type: '个税扣缴类',
        symptom: '年终奖和股权激励未按规定计税，外部劳务和福利性收入未代扣代缴',
        basis: '个人所得税法及扣缴申报规定',
        handling: '补扣补缴、处以罚款，完善薪酬税务流程',
        severity: 'MID'
      },
      {
        type: '虚开发票类',
        symptom: '接受走逃企业发票、无真实交易开票、发票重复报销和电子发票重复入账',
        basis: '发票管理办法及刑法相关规定',
        handling: '进项转出、追缴税款，线索移送稽查公安',
        severity: 'HIGH'
      },
      {
        type: '优惠滥用类',
        symptom: '高新和研发加计条件不满足仍享受，留存备查资料缺失，研发费用归集混乱',
        basis: '高新技术企业及研发费用加计扣除政策',
        handling: '补缴税款及滞纳金，取消优惠资格',
        severity: 'HIGH'
      },
      {
        type: '转让定价类',
        symptom: '关联交易定价偏离独立交易原则，跨境服务费和特许权使用费无实质',
        basis: '企业所得税法特别纳税调整及转让定价规定',
        handling: '特别纳税调整、准备同期资料',
        severity: 'HIGH'
      },
      {
        type: '跨境扣缴类',
        symptom: '向境外支付股息、利息、特许权使用费未代扣代缴增值税和所得税',
        basis: '非居民企业所得税及跨境支付税收规定',
        handling: '补扣补缴、办理对外支付税务备案',
        severity: 'HIGH'
      },
      {
        type: '小税种漏缴类',
        symptom: '印花税应税合同漏报、房产税计税原值与房产不符、土地使用税申报错误',
        basis: '印花税法、房产税暂行条例等',
        handling: '补申报补税，建立合同涉税台账',
        severity: 'LOW'
      },
      {
        type: '税务内控类',
        symptom: '申报无复核、税务岗位未分离、稽查问题重复发生、政策跟踪不及时',
        basis: '税务内控与税收风险管理要求',
        handling: '完善制度和复核机制，纳入考核',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '增值税税负异常模型',
        logic: '按行业和同期比较税负率，结合进销项品名背离、红冲率和留抵变化识别风险',
        source: '增值税申报表、发票池、ERP',
        hits: 13,
        amountWan: 2860
      },
      {
        name: '企业所得税扣除凭证模型',
        logic: '识别不合规发票、大额咨询费、白条、超标准费用和无资料资产损失',
        source: '所得税底稿、发票池、费控',
        hits: 10,
        amountWan: 3400
      },
      {
        name: '发票虚开风险模型',
        logic: '销方走逃失联、进销品名背离、发票开具后作废红冲、资金回流等特征评分',
        source: '发票池、税务数字账户、资金流水',
        hits: 18,
        amountWan: 1980
      },
      {
        name: '研发加计归集异常模型',
        logic: '比对研发人员工时、领料、折旧和项目立项，识别非研发费用混入加计扣除',
        source: '研发辅助账、HR、ERP、科研系统',
        hits: 6,
        amountWan: 5200
      },
      {
        name: '关联交易定价偏离模型',
        logic: '将关联交易利润率与可比企业区间比对，识别利润转移和跨境支付异常',
        source: '关联交易台账、同期资料、外部数据库',
        hits: 5,
        amountWan: 6800
      }
    ],
    templates: [
      { name: '税务与发票审计实施方案', phase: '计划', required: true },
      { name: '各税种申报复核底稿', phase: '现场', required: true },
      { name: '发票查验与异常发票核查表', phase: '现场', required: true },
      { name: '税务审计报告及风险清单', phase: '报告', required: true },
      { name: '税务问题整改与补税台账', phase: '整改', required: true },
      { name: '税收优惠适用符合性检查表', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 4, findings: 22, amountWan: 5200 },
      { year: '2023', projects: 5, findings: 26, amountWan: 6100 },
      { year: '2024', projects: 6, findings: 30, amountWan: 7400 },
      { year: '2025', projects: 6, findings: 27, amountWan: 6800 },
      { year: '2026', projects: 7, findings: 32, amountWan: 8900 }
    ],
    projects: [
      {
        id: 'sp-tax-01',
        code: 'ZX-2026-241',
        name: '集团 2024-2025 年度税务合规审计',
        org: '集团税务管理部及 8 家子公司',
        leader: '罗静',
        period: '2024-01 至 2026-12',
        status: 'ONGOING',
        progress: 62,
        riskLevel: 'HIGH',
        findings: 11,
        amountWan: 2860,
        rectRate: 30,
        planEnd: '2027-03-31',
        teamSize: 7,
        scope: '增值税、企业所得税、个税和发票全税种'
      },
      {
        id: 'sp-tax-02',
        code: 'ZX-2026-242',
        name: '研发费用加计扣除专项审计',
        org: '科技与数字化部、研究院',
        leader: '许文',
        period: '2024-01 至 2026-09',
        status: 'REPORTING',
        progress: 88,
        riskLevel: 'HIGH',
        findings: 7,
        amountWan: 5200,
        rectRate: 55,
        planEnd: '2026-12-30',
        teamSize: 5,
        scope: '研发项目、人员工时、费用归集和优惠资料'
      },
      {
        id: 'sp-tax-03',
        code: 'ZX-2026-243',
        name: '发票管理与虚开风险专项检查',
        org: '财务共享中心、采购中心',
        leader: '周敏',
        period: '2026-01 至 2026-10',
        status: 'RECTIFYING',
        progress: 82,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 1980,
        rectRate: 48,
        planEnd: '2027-01-31',
        teamSize: 6,
        scope: '进项发票查验、异常商户和电子发票重复入账'
      },
      {
        id: 'sp-tax-04',
        code: 'ZX-2026-244',
        name: '跨境关联交易税务审计',
        org: '海外发展公司、税务管理部',
        leader: '郑海',
        period: '2025-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 6800,
        rectRate: 100,
        planEnd: '2026-10-15',
        teamSize: 5,
        scope: '转让定价、对外支付和跨境代扣代缴'
      },
      {
        id: 'sp-tax-05',
        code: 'ZX-2026-245',
        name: '个人所得税与薪酬税务专项检查',
        org: '人力资源部、财务共享中心',
        leader: '唐悦',
        period: '2026-06 至 2027-02',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-31',
        teamSize: 4,
        scope: '工资奖金、股权激励、劳务报酬和福利计税'
      },
      {
        id: 'sp-tax-06',
        code: 'ZX-2026-246',
        name: '小税种申报合规检查（暂停）',
        org: '集团财务部',
        leader: '陈曦',
        period: '2026-04 至 2026-11',
        status: 'SUSPENDED',
        progress: 35,
        riskLevel: 'LOW',
        findings: 3,
        amountWan: 320,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '印花税、房产税、土地使用税，待合同台账接口恢复'
      }
    ],
    findings: [
      {
        id: 'sf-tax-01',
        code: 'WT-2026-241',
        projectId: 'sp-tax-01',
        projectName: '集团 2024-2025 年度税务合规审计',
        title: '13 个纳税期增值税税负率低于行业预警值，涉及少缴增值税 2,860 万元',
        basis: '增值税暂行条例及征管法',
        amountWan: 2860,
        severity: 'HIGH',
        owner: '税务管理部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-tax-02',
        code: 'WT-2026-242',
        projectId: 'sp-tax-02',
        projectName: '研发费用加计扣除专项审计',
        title: '6 个研发项目费用归集不实，违规加计扣除涉及企业所得税 5,200 万元',
        basis: '研发费用加计扣除政策',
        amountWan: 5200,
        severity: 'HIGH',
        owner: '科技与数字化部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-tax-03',
        code: 'WT-2026-243',
        projectId: 'sp-tax-03',
        projectName: '发票管理与虚开风险专项检查',
        title: '18 份发票涉及走逃企业，金额 1,980 万元，已抵扣进项需转出',
        basis: '发票管理办法及增值税规定',
        amountWan: 1980,
        severity: 'HIGH',
        owner: '财务共享中心',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-tax-04',
        code: 'WT-2026-244',
        projectId: 'sp-tax-04',
        projectName: '跨境关联交易税务审计',
        title: '向境外关联方支付服务费 6,800 万元缺乏受益性证据，未代扣代缴税款',
        basis: '非居民企业所得税及特别纳税调整规定',
        amountWan: 6800,
        severity: 'HIGH',
        owner: '海外发展公司',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-tax-05',
        code: 'WT-2026-245',
        projectId: 'sp-tax-01',
        projectName: '集团 2024-2025 年度税务合规审计',
        title: '年度奖金及股权激励未按规定代扣个税，涉及 460 万元',
        basis: '个人所得税法',
        amountWan: 460,
        severity: 'MID',
        owner: '人力资源部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-tax-06',
        code: 'WT-2026-246',
        projectId: 'sp-tax-06',
        projectName: '小税种申报合规检查（暂停）',
        title: '12 类应税合同未申报印花税，涉及税额 320 万元',
        basis: '印花税法',
        amountWan: 320,
        severity: 'LOW',
        owner: '集团财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-tax-07',
        code: 'WT-2026-247',
        projectId: 'sp-tax-01',
        projectName: '集团 2024-2025 年度税务合规审计',
        title: '企业所得税汇算清缴中 10 项扣除凭证不合规，涉及应纳税所得额 3,400 万元',
        basis: '税前扣除凭证管理办法',
        amountWan: 3400,
        severity: 'MID',
        owner: '集团财务部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/rd',
    category: 'finance',
    name: '科研经费审计',
    code: 'ZX-FIN-06',
    priority: 'COMMON',
    tagline: '管好科研钱，护好创新力',
    summary:
      '对财政科研项目和企业研发投入经费的预算、支出、外协、劳务和结题验收开展审计，重点核查经费挤占挪用、虚列劳务、违规采购和成果转化不规范等问题。审计兼顾科研活动规律，推动经费使用合规、高效、透明，服务科技创新。',
    objectives: [
      '核实科研项目预算执行和经费支出的真实、合规与相关性',
      '检查劳务费、专家咨询费、外协费和设备采购的合规性',
      '评价科研项目经费管理、报销审批和资产形成管理',
      '核查结题验收、结余资金处理和科技成果转化收益管理',
      '推动科研经费“放管服”政策落地与内控完善'
    ],
    scope:
      '覆盖国家、地方财政科研项目、集团重点研发计划和企业自筹研发项目，重点审计经费规模大、外协占比高、劳务支出集中的项目；审计期间为项目执行期及结题后规定年度，延伸至外协单位和参与人员。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '财政资金收支真实合法效益审计监督相关条款',
        usage: '科研经费审计依据'
      },
      {
        name: '《中华人民共和国科学技术进步法》',
        clause: '科研项目管理、经费使用、成果转化和科研诚信相关规定',
        usage: '科研管理与成果转化定性'
      },
      {
        name: '《中央财政科研项目资金管理有关规定》',
        clause: '预算编制、调剂、直接费用与间接费用、劳务和绩效支出管理要求',
        usage: '财政科研经费合规核查'
      },
      {
        name: '《国家重点研发计划资金管理办法》',
        clause: '资金开支范围、预算调剂、结余资金和监督检查相关条款',
        usage: '重点研发项目审计'
      },
      {
        name: '《企业会计准则》关于研究与开发支出的规定',
        clause: '研究阶段费用化、开发阶段资本化条件和无形资产计量',
        usage: '企业研发投入核算审计'
      },
      {
        name: '集团科研项目与研发经费管理办法',
        clause: '立项、预算、采购、外协、报销、结题和成果转化制度',
        usage: '内部制度执行检查'
      }
    ],
    risks: [
      {
        area: '预算与调剂',
        risk: '预算编制不合理，未经审批调剂科目，资金用于与项目无关支出',
        level: 'MID',
        signal: '预算与实际偏差大、调剂频繁、设备费与材料费串用',
        programCode: 'P-01',
        alert: false,
        hits: 8,
        amountWan: 620
      },
      {
        area: '劳务费与专家费',
        risk: '虚列人员名单、虚构工时冒领劳务费，专家咨询费超标准发放',
        level: 'HIGH',
        signal: '领取人身份与项目无关、同卡集中提现、工时表事后补签',
        programCode: 'P-02',
        alert: true,
        hits: 14,
        amountWan: 860
      },
      {
        area: '外协外包',
        risk: '虚构外协业务、关联方外协、外协单位转包或利益输送',
        level: 'HIGH',
        signal: '外协单位成立时间短、无交付成果、报价异常、与项目组关联',
        programCode: 'P-03',
        alert: true,
        hits: 7,
        amountWan: 2400
      },
      {
        area: '设备与材料采购',
        risk: '科研设备采购未招标、虚增价格，材料采购无入库领用，设备挪作他用',
        level: 'HIGH',
        signal: '采购拆分、设备验收流于形式、材料领用与实验记录不符',
        programCode: 'P-04',
        alert: true,
        hits: 9,
        amountWan: 1750
      },
      {
        area: '差旅会议国际合作',
        risk: '虚列差旅会议、借科研名义旅游，国际合作交流支出不合规',
        level: 'MID',
        signal: '会议无通知纪要、差旅行程与项目无关、发票与日程不符',
        programCode: 'P-05',
        alert: false,
        hits: 11,
        amountWan: 280
      },
      {
        area: '研发核算与加计扣除',
        risk: '研发费用归集不准确，资本化不审慎，加计扣除资料与实际不符',
        level: 'HIGH',
        signal: '生产与研发人员混用、领料无研发标识、资本化时点依据不足',
        programCode: 'P-06',
        alert: true,
        hits: 10,
        amountWan: 5200
      },
      {
        area: '结题与结余资金',
        risk: '结题验收前突击花钱，结余资金未按规定处理，项目资产未入账',
        level: 'MID',
        signal: '结题前集中报销、资产账外、成果与经费不匹配',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 430
      },
      {
        area: '成果转化与诚信',
        risk: '成果转化收益分配不规范，科研失信、重复申报和虚假成果',
        level: 'MID',
        signal: '转化合同定价不公允、收益未入账、论文专利与项目无关',
        programCode: 'P-08',
        alert: false,
        hits: 4,
        amountWan: 980
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '科研预算与调剂合规审查',
        method: '文件检查、重新计算、访谈',
        dataSource: '科研管理系统、预算系统、项目任务书、调剂审批',
        sample: '全部在研项目预算及调剂记录，重点抽查偏差超 20% 项目',
        risk: '预算与调剂'
      },
      {
        code: 'P-02',
        name: '劳务费与专家咨询费核查',
        method: '数据分析、函证、抽样检查',
        dataSource: '科研系统、HR、薪酬与代发系统、个税申报',
        sample: '全部劳务和专家费发放清单，抽样核实人员、工时、标准和签收',
        risk: '劳务费与专家费'
      },
      {
        code: 'P-03',
        name: '外协外包业务审计',
        method: '穿行测试、函证、现场核查',
        dataSource: '合同系统、采购系统、外协单位台账、成果交付记录',
        sample: '大额外协合同全覆盖，延伸核查外协单位和交付成果',
        risk: '外协外包'
      },
      {
        code: 'P-04',
        name: '科研设备材料采购审计',
        method: '现场盘点、比价、抽样检查',
        dataSource: '采购系统、资产系统、库存与领用系统、招投标平台',
        sample: '大额设备采购和材料领用抽查，设备现场盘点',
        risk: '设备与材料采购'
      },
      {
        code: 'P-05',
        name: '差旅会议与国际合作审计',
        method: '数据分析、凭证抽查、行程核对',
        dataSource: '费控系统、机票酒店数据、会议系统、外事审批',
        sample: '科研类差旅会议全量分析，异常单据抽查附件',
        risk: '差旅会议国际合作'
      },
      {
        code: 'P-06',
        name: '研发支出核算与加计扣除复核',
        method: '重新计算、穿行测试、数据分析',
        dataSource: '研发辅助账、ERP、工时系统、加计扣除申报',
        sample: '研发项目归集、人员工时、领料和折旧分摊复核',
        risk: '研发核算与加计扣除'
      },
      {
        code: 'P-07',
        name: '结题验收与结余资金审计',
        method: '检查、重新计算、访谈',
        dataSource: '结题报告、验收意见、财务决算、资产清单',
        sample: '近三年结题项目全覆盖，核查突击支出和结余处理',
        risk: '结题与结余资金'
      },
      {
        code: 'P-08',
        name: '成果转化与收益管理审计',
        method: '合同审查、评估复核、函证',
        dataSource: '成果转化系统、评估报告、转化合同、收益台账',
        sample: '近三年转化项目和收益分配逐笔核查',
        risk: '成果转化与诚信'
      },
      {
        code: 'P-09',
        name: '科研项目内控与经费包干制评价',
        method: '访谈、穿行测试、控制测试',
        dataSource: '科研经费制度、审批流、诚信档案',
        sample: '经费包干、负面清单和科研助理等新机制执行情况',
        risk: '科研管理机制'
      },
      {
        code: 'P-10',
        name: '科研经费数据模型分析',
        method: '数据分析、模型筛查',
        dataSource: '科研、财务、HR、采购、发票数据',
        sample: '全量经费数据跑模型，疑点逐笔核实',
        risk: '异常支出识别'
      },
      {
        code: 'P-11',
        name: '科研项目绩效与成果评价',
        method: '绩效评价、对比分析、专家评审',
        dataSource: '科研管理系统、专利论文库、成果转化数据',
        sample: '重点项目投入产出和成果质量评价',
        risk: '科研绩效'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '科研预算执行偏差率',
        formula: '|实际支出-预算|÷预算×100%（按项目加权）',
        target: '≤15%',
        actual: '22.6%',
        unit: '%',
        weight: 12,
        score: 75.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '劳务费发放合规率',
        formula: '合规发放人次÷抽查人次×100%',
        target: '≥98%',
        actual: '91.8%',
        unit: '%',
        weight: 12,
        score: 80.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '外协业务合规率',
        formula: '合规外协项目数÷抽查外协项目数×100%',
        target: '≥95%',
        actual: '86.4%',
        unit: '%',
        weight: 11,
        score: 77.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '科研采购规范率',
        formula: '合规采购笔数÷抽查采购笔数×100%',
        target: '≥97%',
        actual: '90.2%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '研发费用归集准确率',
        formula: '审计认可归集金额÷申报归集金额×100%',
        target: '≥95%',
        actual: '88.6%',
        unit: '%',
        weight: 11,
        score: 78.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '科研设备账实相符率',
        formula: '账实相符设备数÷盘点设备数×100%',
        target: '100%',
        actual: '96.3%',
        unit: '%',
        weight: 11,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '结题项目按时完成率',
        formula: '按时结题项目数÷应结题项目数×100%',
        target: '≥90%',
        actual: '82.7%',
        unit: '%',
        weight: 11,
        score: 80.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-08',
        name: '结余资金规范处理率',
        formula: '规范处理结余项目数÷结题项目数×100%',
        target: '100%',
        actual: '89.5%',
        unit: '%',
        weight: 11,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '成果转化收益入账率',
        formula: '已入账转化收益÷应收转化收益×100%',
        target: '100%',
        actual: '93.1%',
        unit: '%',
        weight: 10,
        score: 84.5,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '挤占挪用类',
        symptom: '科研经费用于日常运营、福利和与项目无关支出，科目间违规调剂',
        basis: '科研项目资金管理办法及预算管理规定',
        handling: '归位资金、调账整改，追究项目负责人责任',
        severity: 'HIGH'
      },
      {
        type: '虚列劳务类',
        symptom: '虚构科研助理和专家人员、冒领劳务费，工时和签收资料造假',
        basis: '科研资金管理及个人所得税相关规定',
        handling: '追回资金、追缴个税，纳入科研诚信记录',
        severity: 'HIGH'
      },
      {
        type: '虚假外协类',
        symptom: '外协单位无真实交付、关联交易未披露、转包分包和利益输送',
        basis: '合同法、采购制度及科研经费管理规定',
        handling: '终止合同、追回款项，移送纪检监察',
        severity: 'HIGH'
      },
      {
        type: '违规采购类',
        symptom: '设备材料采购未招标、化整为零、验收走过场，资产未入账或被占用',
        basis: '招标投标法、政府采购和资产管理规定',
        handling: '补办采购程序、盘点入账、追责',
        severity: 'HIGH'
      },
      {
        type: '虚列差旅会议类',
        symptom: '虚增会议费、差旅行程与科研任务无关，借调研名义旅游',
        basis: '中央八项规定精神及科研经费管理规定',
        handling: '退赔费用、通报批评',
        severity: 'MID'
      },
      {
        type: '研发核算类',
        symptom: '生产研发费用混同、资本化时点随意，加计扣除资料不实',
        basis: '企业会计准则及研发费用加计扣除政策',
        handling: '调整账务和申报、补缴税款',
        severity: 'HIGH'
      },
      {
        type: '突击花钱类',
        symptom: '结题前集中报销、突击采购，结余资金未按规定退回或留用',
        basis: '科研项目结余资金管理规定',
        handling: '收回结余、规范结题决算',
        severity: 'MID'
      },
      {
        type: '成果转化类',
        symptom: '成果转化未评估、定价不公允，收益未入账或违规分配',
        basis: '促进科技成果转化法及国资管理规定',
        handling: '补评估、追收收益、规范分配',
        severity: 'MID'
      },
      {
        type: '科研诚信类',
        symptom: '重复申报项目、伪造实验数据和成果，虚报绩效',
        basis: '科研诚信建设相关规定',
        handling: '撤销项目、追回经费、限制申报',
        severity: 'HIGH'
      }
    ],
    models: [
      {
        name: '科研劳务费异常发放模型',
        logic: '识别领取人身份异常、同一账户集中收款、金额贴近免税阈值、工时与项目周期不匹配等特征',
        source: '科研系统、HR、代发流水、个税',
        hits: 14,
        amountWan: 860
      },
      {
        name: '外协虚假交易识别模型',
        logic: '结合外协单位成立时间、股东关联、交付成果、报价偏离和付款节奏识别虚假外协',
        source: '合同、采购、工商数据、科研系统',
        hits: 7,
        amountWan: 2400
      },
      {
        name: '科研采购拆单模型',
        logic: '按项目、供应商、时间和金额聚类，识别化整为零规避招标和单一来源采购',
        source: '采购系统、招投标平台、合同系统',
        hits: 9,
        amountWan: 1750
      },
      {
        name: '研发费用混同归集模型',
        logic: '比对人员工时、设备使用、领料记录与生产工单，识别生产费用混入研发',
        source: '研发辅助账、MES、HR、ERP',
        hits: 10,
        amountWan: 5200
      },
      {
        name: '结题突击支出模型',
        logic: '监测结题前 60 天报销和采购集中度，识别突击花钱和虚假合同',
        source: '费控、采购、科研项目系统',
        hits: 6,
        amountWan: 430
      }
    ],
    templates: [
      { name: '科研经费审计实施方案', phase: '计划', required: true },
      { name: '科研项目预算执行核查表', phase: '现场', required: true },
      { name: '劳务费与外协费核查底稿', phase: '现场', required: true },
      { name: '科研经费审计报告', phase: '报告', required: true },
      { name: '科研问题整改与资金追回台账', phase: '整改', required: true },
      { name: '科研设备材料盘点表', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 4, findings: 19, amountWan: 3200 },
      { year: '2023', projects: 5, findings: 23, amountWan: 4100 },
      { year: '2024', projects: 6, findings: 27, amountWan: 5600 },
      { year: '2025', projects: 6, findings: 25, amountWan: 5100 },
      { year: '2026', projects: 7, findings: 30, amountWan: 6800 }
    ],
    projects: [
      {
        id: 'sp-rd-01',
        code: 'ZX-2026-251',
        name: '集团重点研发计划经费专项审计',
        org: '科技与数字化部、3 家研究院',
        leader: '许文',
        period: '2024-01 至 2026-12',
        status: 'ONGOING',
        progress: 67,
        riskLevel: 'HIGH',
        findings: 11,
        amountWan: 2400,
        rectRate: 36,
        planEnd: '2027-02-28',
        teamSize: 8,
        scope: '18 个在研重点项目预算、劳务、外协与采购'
      },
      {
        id: 'sp-rd-02',
        code: 'ZX-2026-252',
        name: '财政科研项目资金审计',
        org: '研究院、财务部',
        leader: '陈曦',
        period: '2023-01 至 2026-09',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 860,
        rectRate: 60,
        planEnd: '2026-12-31',
        teamSize: 6,
        scope: '6 项国家及省级财政科研项目'
      },
      {
        id: 'sp-rd-03',
        code: 'ZX-2026-253',
        name: '研发费用加计扣除与核算审计',
        org: '集团财务部、税务管理部',
        leader: '罗静',
        period: '2024-01 至 2026-10',
        status: 'RECTIFYING',
        progress: 80,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 5200,
        rectRate: 50,
        planEnd: '2027-01-31',
        teamSize: 6,
        scope: '研发归集、资本化和加计扣除资料'
      },
      {
        id: 'sp-rd-04',
        code: 'ZX-2026-254',
        name: '科研外协与设备采购专项检查',
        org: '采购中心、研究院',
        leader: '周敏',
        period: '2026-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 1750,
        rectRate: 100,
        planEnd: '2026-10-20',
        teamSize: 5,
        scope: '外协合同、科研设备和材料采购'
      },
      {
        id: 'sp-rd-05',
        code: 'ZX-2026-255',
        name: '科技成果转化收益专项审计',
        org: '成果转化中心、法务部',
        leader: '唐悦',
        period: '2026-06 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 4,
        scope: '专利转让、作价入股和收益分配'
      },
      {
        id: 'sp-rd-06',
        code: 'ZX-2026-256',
        name: '科研经费包干制试点评价（暂停）',
        org: '科技与数字化部',
        leader: '高翔',
        period: '2026-03 至 2026-12',
        status: 'SUSPENDED',
        progress: 40,
        riskLevel: 'LOW',
        findings: 3,
        amountWan: 280,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '包干制项目负面清单和报销便利度，待科研系统改造后恢复'
      }
    ],
    findings: [
      {
        id: 'sf-rd-01',
        code: 'WT-2026-251',
        projectId: 'sp-rd-01',
        projectName: '集团重点研发计划经费专项审计',
        title: '14 名劳务人员身份与项目无关，虚列劳务费 860 万元',
        basis: '科研项目资金管理规定',
        amountWan: 860,
        severity: 'HIGH',
        owner: '相关研究院',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-rd-02',
        code: 'WT-2026-252',
        projectId: 'sp-rd-02',
        projectName: '财政科研项目资金审计',
        title: '2 个项目虚构外协合同 2,400 万元，外协单位无实际交付成果',
        basis: '财政科研项目资金管理办法',
        amountWan: 2400,
        severity: 'HIGH',
        owner: '研究院科研管理部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-rd-03',
        code: 'WT-2026-253',
        projectId: 'sp-rd-03',
        projectName: '研发费用加计扣除与核算审计',
        title: '生产与研发人员工时混同，违规加计扣除涉及税额 5,200 万元',
        basis: '研发费用加计扣除政策',
        amountWan: 5200,
        severity: 'HIGH',
        owner: '集团财务部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-rd-04',
        code: 'WT-2026-254',
        projectId: 'sp-rd-04',
        projectName: '科研外协与设备采购专项检查',
        title: '9 笔科研设备采购化整为零规避招标，涉及 1,750 万元',
        basis: '招标投标法及采购制度',
        amountWan: 1750,
        severity: 'HIGH',
        owner: '采购中心',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-rd-05',
        code: 'WT-2026-255',
        projectId: 'sp-rd-01',
        projectName: '集团重点研发计划经费专项审计',
        title: '3 项专利转让未评估，成交价格低于评估值 980 万元',
        basis: '促进科技成果转化法及国资交易规定',
        amountWan: 980,
        severity: 'MID',
        owner: '成果转化中心',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-rd-06',
        code: 'WT-2026-256',
        projectId: 'sp-rd-06',
        projectName: '科研经费包干制试点评价（暂停）',
        title: '包干制项目差旅会议费 280 万元缺少明细，存在超范围开支',
        basis: '科研经费包干制管理要求',
        amountWan: 280,
        severity: 'LOW',
        owner: '科技与数字化部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-rd-07',
        code: 'WT-2026-257',
        projectId: 'sp-rd-01',
        projectName: '集团重点研发计划经费专项审计',
        title: '6 个结题项目前 60 天集中报销 430 万元，部分设备未入固定资产账',
        basis: '科研项目结题及资产管理规定',
        amountWan: 430,
        severity: 'MID',
        owner: '相关项目组',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      }
    ]
  },
  {
    key: 'special/funds',
    category: 'finance',
    name: '专项资金审计',
    code: 'ZX-FIN-07',
    priority: 'COMMON',
    tagline: '专款必须专用，资金务求实效',
    summary:
      '对财政专项资金、集团专项补贴和政策性资金的分配、拨付、使用、管理和绩效开展审计，重点揭示挤占挪用、虚报冒领、拨付滞后、闲置沉淀和绩效低下等问题。审计坚持资金流、项目流、业务流贯通核查，确保专项资金安全规范高效。',
    objectives: [
      '核查专项资金分配依据、申报评审和拨付流程的合规性',
      '检查资金使用是否符合规定用途，防止挤占挪用和虚报冒领',
      '评价项目实施进度、资金支付和绩效目标完成情况',
      '检查专项资金结余、结转和资产形成管理',
      '推动专项资金管理制度完善和绩效结果运用'
    ],
    scope:
      '覆盖财政贴息、技改专项、节能减排、乡村振兴、稳岗就业、科技创新和集团内部专项奖励等资金，重点审计金额大、惠及主体多、社会关注度高的专项；审计期间为资金下达年度及项目执行期，延伸至受益单位和个人。',
    basis: [
      {
        name: '《中华人民共和国审计法》',
        clause: '对财政资金收支真实合法效益进行审计监督的相关条款',
        usage: '专项资金审计依据'
      },
      {
        name: '《中华人民共和国预算法》及其实施条例',
        clause: '专项转移支付、专款专用、预算执行和绩效评价相关规定',
        usage: '资金分配拨付与使用审计'
      },
      {
        name: '《财政专项资金管理办法》及各专项管理细则',
        clause: '资金支持范围、申报条件、分配方式、拨付和监督检查要求',
        usage: '具体专项合规性定性'
      },
      { name: '《中华人民共和国会计法》', clause: '专项资金会计核算和原始凭证真实性要求', usage: '账务与凭证核查' },
      {
        name: '《财政违法行为处罚处分条例》',
        clause: '虚报冒领、截留挪用财政资金的处理处罚规定',
        usage: '违规问题处理依据'
      },
      {
        name: '集团专项资金管理办法',
        clause: '内部专项设立、预算、审批、使用、验收和绩效规定',
        usage: '集团专项检查口径'
      }
    ],
    risks: [
      {
        area: '申报分配',
        risk: '虚构项目和申报材料骗取专项，分配标准不透明、人情项目和重复申报',
        level: 'HIGH',
        signal: '申报材料雷同、项目主体成立时间短、重复享受、评审记录缺失',
        programCode: 'P-01',
        alert: true,
        hits: 9,
        amountWan: 3600
      },
      {
        area: '资金拨付',
        risk: '拨付滞后影响项目进度，或超进度、超合同提前拨付',
        level: 'MID',
        signal: '资金到账超 6 个月未支付、预付款比例过高、拨付与进度不符',
        programCode: 'P-02',
        alert: false,
        hits: 8,
        amountWan: 5400
      },
      {
        area: '挤占挪用',
        risk: '专项资金用于一般性支出、偿还债务、发放福利或其他项目',
        level: 'HIGH',
        signal: '资金流向与申报用途不符、关联方往来、公款私存',
        programCode: 'P-03',
        alert: true,
        hits: 11,
        amountWan: 7200
      },
      {
        area: '虚报冒领',
        risk: '虚报工程量、虚假采购、虚构受益对象套取资金',
        level: 'HIGH',
        signal: '验收资料造假、受益名单重复、工程结算超概算、发票异常',
        programCode: 'P-04',
        alert: true,
        hits: 13,
        amountWan: 2800
      },
      {
        area: '项目实施',
        risk: '项目进度滞后、擅自变更建设内容和地点，配套资金不到位',
        level: 'MID',
        signal: '开工率低、变更无审批、配套资金缺口、验收延期',
        programCode: 'P-05',
        alert: false,
        hits: 10,
        amountWan: 0
      },
      {
        area: '资金沉淀',
        risk: '专项资金结转结余大、长期闲置，未按规定收回或统筹',
        level: 'MID',
        signal: '超两年结转、项目完工未清算、年末突击支付',
        programCode: 'P-06',
        alert: true,
        hits: 7,
        amountWan: 8900
      },
      {
        area: '资产管理',
        risk: '专项形成资产未入账、被侵占或闲置，产权归属不清',
        level: 'MID',
        signal: '资产台账缺失、设备去向不明、公益资产被占用',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 1500
      },
      {
        area: '绩效与公开',
        risk: '绩效目标虚化、评价走过场，资金分配和结果未公开',
        level: 'LOW',
        signal: '自评满分无佐证、公示投诉多、受益对象不知情',
        programCode: 'P-08',
        alert: false,
        hits: 5,
        amountWan: 0
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '专项申报与分配合规审查',
        method: '资料审查、数据分析、访谈',
        dataSource: '专项申报系统、评审专家库、立项文件、公示记录',
        sample: '全部立项项目材料复核，抽取金额前 30% 和新设立主体重点核查',
        risk: '申报分配'
      },
      {
        code: 'P-02',
        name: '资金拨付与支付核查',
        method: '重新计算、流水分析、函证',
        dataSource: '预算系统、国库/财政支付系统、司库、银行流水',
        sample: '全部专项资金拨付凭证和大额支付逐笔核查',
        risk: '资金拨付'
      },
      {
        code: 'P-03',
        name: '资金用途穿透核查',
        method: '穿透分析、流水追踪、现场检查',
        dataSource: '专项账套、司库、合同、发票、工程结算',
        sample: '按资金流向追踪至最终收款人，识别挪用和回流',
        risk: '挤占挪用'
      },
      {
        code: 'P-04',
        name: '虚报冒领与受益对象核查',
        method: '数据分析、入户核查、函证',
        dataSource: '受益对象台账、社保/工商/民政数据、验收资料',
        sample: '补贴类名单全量比对，抽取不低于 10% 入户或电话核实',
        risk: '虚报冒领'
      },
      {
        code: 'P-05',
        name: '项目实施进度与变更审计',
        method: '现场核查、进度比对、资料检查',
        dataSource: '项目管理系统、监理报告、工程台账、变更审批',
        sample: '重点项目现场核查，核对形象进度、投资完成和变更',
        risk: '项目实施'
      },
      {
        code: 'P-06',
        name: '结转结余与清算审计',
        method: '数据分析、重新计算',
        dataSource: '专项账、项目决算、结余资金台账',
        sample: '全部结转结余资金和完工项目清算情况核查',
        risk: '资金沉淀'
      },
      {
        code: 'P-07',
        name: '专项资产形成与管理检查',
        method: '盘点、产权核查、现场查看',
        dataSource: '资产系统、竣工决算、产权登记、捐赠协议',
        sample: '专项形成的设备、房产和公益资产抽查盘点',
        risk: '资产管理'
      },
      {
        code: 'P-08',
        name: '专项资金绩效评价',
        method: '绩效评价、问卷调查、对比分析',
        dataSource: '绩效目标、评价报告、业务统计、满意度调查',
        sample: '选取资金量大、惠及面广的专项开展绩效评价',
        risk: '绩效与公开'
      },
      {
        code: 'P-09',
        name: '专项政策执行与配套资金核查',
        method: '文件检查、重新计算',
        dataSource: '政策文件、配套资金承诺、到位凭证',
        sample: '检查地方和企业配套资金到位及政策兑现',
        risk: '配套资金'
      },
      {
        code: 'P-10',
        name: '专项审计整改跟踪',
        method: '跟踪检查、抽样验证',
        dataSource: '整改台账、处理处罚决定、资金追缴凭证',
        sample: '以往专项审计和检查问题整改逐项核验',
        risk: '整改落实'
      },
      {
        code: 'P-11',
        name: '专项资金数据模型分析',
        method: '数据分析、模型筛查',
        dataSource: '财政、财务、项目、社保、工商等数据',
        sample: '全量数据跑模型，疑点线索逐一核实',
        risk: '异常识别'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '专项申报合规率',
        formula: '合规申报项目数÷抽查项目数×100%',
        target: '≥98%',
        actual: '92.4%',
        unit: '%',
        weight: 12,
        score: 81.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '资金拨付及时率',
        formula: '按期拨付金额÷应拨付金额×100%',
        target: '≥95%',
        actual: '87.6%',
        unit: '%',
        weight: 12,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '专项资金挪用率',
        formula: '挪用金额÷专项总额×100%',
        target: '0',
        actual: '1.8%',
        unit: '%',
        weight: 11,
        score: 72.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '虚报冒领识别率',
        formula: '查实违规金额÷疑点金额×100%',
        target: '≥80%',
        actual: '84.2%',
        unit: '%',
        weight: 11,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '项目开工率',
        formula: '已开工项目数÷应开工项目数×100%',
        target: '≥95%',
        actual: '86.7%',
        unit: '%',
        weight: 11,
        score: 79.5,
        level: 'C',
        trend: 'FLAT'
      },
      {
        code: 'I-06',
        name: '资金支付进度匹配率',
        formula: '支付进度与项目进度匹配项目占比',
        target: '≥90%',
        actual: '78.3%',
        unit: '%',
        weight: 11,
        score: 75.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '结余资金清理率',
        formula: '已清理结余资金÷应清理结余×100%',
        target: '≥90%',
        actual: '71.6%',
        unit: '%',
        weight: 11,
        score: 70.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '专项资产入账率',
        formula: '已入账资产金额÷形成资产总额×100%',
        target: '100%',
        actual: '93.8%',
        unit: '%',
        weight: 11,
        score: 83.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '绩效目标达成率',
        formula: '达标绩效指标数÷设定指标数×100%',
        target: '≥90%',
        actual: '83.5%',
        unit: '%',
        weight: 10,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '虚报骗取类',
        symptom: '虚构项目、伪造申报和验收材料，重复申报专项补贴',
        basis: '《财政违法行为处罚处分条例》及专项管理办法',
        handling: '追回资金、取消资格，移送纪检或司法',
        severity: 'HIGH'
      },
      {
        type: '挤占挪用类',
        symptom: '专项资金用于发放福利、偿还债务、日常经费或其他项目',
        basis: '预算法及专款专用规定',
        handling: '归位资金、调账追责，追回财政资金',
        severity: 'HIGH'
      },
      {
        type: '拨付滞后类',
        symptom: '资金下达后长期滞留，项目等资金，或无依据提前拨付',
        basis: '专项资金拨付管理要求',
        handling: '加快拨付、问责拖延单位',
        severity: 'MID'
      },
      {
        type: '虚报冒领类',
        symptom: '虚假工程量、虚假采购和虚构受益对象套取资金',
        basis: '财政违法行为处罚处分条例',
        handling: '追缴资金、处罚处分，涉嫌犯罪移送',
        severity: 'HIGH'
      },
      {
        type: '项目变更类',
        symptom: '擅自变更建设内容、地点和规模，重大变更未审批',
        basis: '政府投资项目和专项资金管理规定',
        handling: '责令整改、调整预算，追究责任',
        severity: 'MID'
      },
      {
        type: '资金沉淀类',
        symptom: '项目完工后结余资金长期不清算，结转资金被统筹挪用',
        basis: '结余资金管理规定',
        handling: '收回统筹、限期清算',
        severity: 'MID'
      },
      {
        type: '资产流失类',
        symptom: '专项形成资产不入账、被侵占或违规处置，产权不清',
        basis: '国有资产管理和专项资金管理规定',
        handling: '补登资产、追回处置收入',
        severity: 'HIGH'
      },
      {
        type: '配套不到位类',
        symptom: '承诺配套资金不落实，项目建设标准和进度受影响',
        basis: '专项申报承诺及配套资金管理要求',
        handling: '督促到位、取消后续支持',
        severity: 'MID'
      },
      {
        type: '绩效虚化类',
        symptom: '绩效目标事后补编、自评无佐证，资金效益未实现',
        basis: '全面实施预算绩效管理意见',
        handling: '核减后续预算、通报评价结果',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '专项申报材料雷同模型',
        logic: '对申报文本、联系人、银行账户、项目主体和佐证材料进行相似度与关联比对，识别包装申报',
        source: '专项申报系统、工商数据、档案库',
        hits: 9,
        amountWan: 3600
      },
      {
        name: '专项资金流向穿透模型',
        logic: '追踪专项账户资金至最终收款人，识别回流申报主体、关联方和非税支出',
        source: '司库、银行流水、财政支付系统',
        hits: 11,
        amountWan: 7200
      },
      {
        name: '受益对象重复冒领模型',
        logic: '身份证、银行卡、手机号跨专项和跨地区比对，结合死亡、失信和工商数据筛查',
        source: '补贴台账、民政社保数据、银行代发',
        hits: 13,
        amountWan: 2800
      },
      {
        name: '项目进度资金匹配模型',
        logic: '比对资金支付、监理进度、工程结算和合同节点，识别超付、滞后和虚假进度',
        source: '项目系统、工程台账、司库',
        hits: 10,
        amountWan: 5400
      },
      {
        name: '结余沉淀预警模型',
        logic: '按项目完工时间、结余年限和支付活跃度识别应清算收回资金',
        source: '专项账、项目库、预算系统',
        hits: 7,
        amountWan: 8900
      }
    ],
    templates: [
      { name: '专项资金审计实施方案', phase: '计划', required: true },
      { name: '专项申报与分配核查表', phase: '现场', required: true },
      { name: '专项资金流向穿透底稿', phase: '现场', required: true },
      { name: '专项资金审计报告', phase: '报告', required: true },
      { name: '违规资金追缴与整改台账', phase: '整改', required: true },
      { name: '专项绩效评价表', phase: '报告', required: false }
    ],
    trend: [
      { year: '2022', projects: 5, findings: 25, amountWan: 9800 },
      { year: '2023', projects: 6, findings: 29, amountWan: 11600 },
      { year: '2024', projects: 7, findings: 33, amountWan: 13200 },
      { year: '2025', projects: 7, findings: 30, amountWan: 12100 },
      { year: '2026', projects: 8, findings: 36, amountWan: 14800 }
    ],
    projects: [
      {
        id: 'sp-funds-01',
        code: 'ZX-2026-261',
        name: '财政技改专项资金审计',
        org: '投资管理部、制造事业部',
        leader: '罗静',
        period: '2025-01 至 2026-12',
        status: 'ONGOING',
        progress: 63,
        riskLevel: 'HIGH',
        findings: 10,
        amountWan: 7200,
        rectRate: 32,
        planEnd: '2027-02-28',
        teamSize: 8,
        scope: '15 个技改专项项目资金申报、使用和绩效'
      },
      {
        id: 'sp-funds-02',
        code: 'ZX-2026-262',
        name: '乡村振兴帮扶专项资金审计',
        org: '乡村振兴办公室',
        leader: '梁军',
        period: '2025-06 至 2026-09',
        status: 'REPORTING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 8,
        amountWan: 2800,
        rectRate: 64,
        planEnd: '2026-12-30',
        teamSize: 6,
        scope: '帮扶资金、产业项目和受益对象核查'
      },
      {
        id: 'sp-funds-03',
        code: 'ZX-2026-263',
        name: '节能减排与环保专项审计',
        org: '安全环保部、能源事业部',
        leader: '韩冰',
        period: '2026-01 至 2026-10',
        status: 'RECTIFYING',
        progress: 77,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 5400,
        rectRate: 46,
        planEnd: '2027-01-31',
        teamSize: 5,
        scope: '节能改造、环保治理补贴和专项奖励'
      },
      {
        id: 'sp-funds-04',
        code: 'ZX-2026-264',
        name: '稳岗就业与培训补贴审计',
        org: '人力资源部',
        leader: '冯丽',
        period: '2026-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 5,
        amountWan: 1500,
        rectRate: 100,
        planEnd: '2026-10-15',
        teamSize: 4,
        scope: '稳岗返还、技能培训和就业补贴'
      },
      {
        id: 'sp-funds-05',
        code: 'ZX-2026-265',
        name: '科技创新专项资金审计',
        org: '科技与数字化部',
        leader: '许文',
        period: '2026-06 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 5,
        scope: '科研补助、首台套和创新平台专项'
      },
      {
        id: 'sp-funds-06',
        code: 'ZX-2026-266',
        name: '专项资金结余清理专项检查（暂停）',
        org: '集团财务部',
        leader: '陈曦',
        period: '2026-04 至 2026-12',
        status: 'SUSPENDED',
        progress: 36,
        riskLevel: 'MID',
        findings: 4,
        amountWan: 8900,
        rectRate: 22,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '超两年结转专项结余和完工项目清算，待财政对账数据恢复'
      }
    ],
    findings: [
      {
        id: 'sf-funds-01',
        code: 'WT-2026-261',
        projectId: 'sp-funds-01',
        projectName: '财政技改专项资金审计',
        title: '3 个项目虚构设备采购套取专项 3,600 万元，资金回流至申报单位关联方',
        basis: '财政专项资金管理办法及财政违法行为处罚处分条例',
        amountWan: 3600,
        severity: 'HIGH',
        owner: '制造事业部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-funds-02',
        code: 'WT-2026-262',
        projectId: 'sp-funds-02',
        projectName: '乡村振兴帮扶专项资金审计',
        title: '13 名受益对象重复领取补贴，虚增帮扶项目工程量 2,800 万元',
        basis: '衔接乡村振兴补助资金管理办法',
        amountWan: 2800,
        severity: 'HIGH',
        owner: '乡村振兴办公室',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-funds-03',
        code: 'WT-2026-263',
        projectId: 'sp-funds-03',
        projectName: '节能减排与环保专项审计',
        title: '环保专项 7,200 万元被挪用于日常运维和偿还贷款',
        basis: '预算法及专项资金专款专用规定',
        amountWan: 7200,
        severity: 'HIGH',
        owner: '安全环保部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-funds-04',
        code: 'WT-2026-264',
        projectId: 'sp-funds-04',
        projectName: '稳岗就业与培训补贴审计',
        title: '虚构培训学员 1,500 人次套取培训补贴 1,500 万元',
        basis: '职业技能培训补贴管理规定',
        amountWan: 1500,
        severity: 'HIGH',
        owner: '人力资源部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-funds-05',
        code: 'WT-2026-265',
        projectId: 'sp-funds-01',
        projectName: '财政技改专项资金审计',
        title: '2 个技改项目申报材料雷同，重复申请财政补助 980 万元',
        basis: '科技创新专项资金管理办法',
        amountWan: 980,
        severity: 'MID',
        owner: '科技与数字化部',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-funds-06',
        code: 'WT-2026-266',
        projectId: 'sp-funds-06',
        projectName: '专项资金结余清理专项检查（暂停）',
        title: '7 个完工项目结余资金 8,900 万元长期挂账未清算收回',
        basis: '结余资金管理规定',
        amountWan: 8900,
        severity: 'MID',
        owner: '集团财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-funds-07',
        code: 'WT-2026-267',
        projectId: 'sp-funds-01',
        projectName: '财政技改专项资金审计',
        title: '专项形成的 1,500 万元设备未入固定资产账，其中 2 台被关联单位占用',
        basis: '国有资产管理规定',
        amountWan: 1500,
        severity: 'MID',
        owner: '投资管理部',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-funds-08',
        code: 'WT-2026-268',
        projectId: 'sp-funds-01',
        projectName: '财政技改专项资金审计',
        title: '3 个专项项目绩效自评表佐证材料不完整，绩效指标未按要求公开',
        basis: '预算绩效管理及专项资金信息公开要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '投资管理部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/comp',
    category: 'finance',
    name: '薪酬与三公经费审计',
    code: 'ZX-FIN-08',
    priority: 'COMMON',
    tagline: '规范薪酬分配，严管三公消费',
    summary:
      '对工资总额、负责人薪酬、绩效激励、福利补贴和因公出国、公务接待、公务用车等三公经费开展审计，核查超发滥发、违规福利、职务消费和铺张浪费问题。审计落实中央八项规定精神和薪酬监管要求，推动收入分配规范透明、三公经费只减不增。',
    objectives: [
      '核查工资总额预算执行、清算和负责人薪酬兑现合规性',
      '检查绩效年薪、任期激励、股权激励和递延支付管理',
      '审查福利费、工会经费、津贴补贴和社保公积金缴纳',
      '核查三公经费预算、审批、报销和公务用车管理',
      '揭示违规发放、变相福利和职务消费问题并推动退赔整改'
    ],
    scope:
      '覆盖集团本部及全部子企业薪酬总额、负责人薪酬、福利费用和三公经费，重点关注工资总额超预算、高管薪酬与考核不匹配、劳务派遣和外包用工薪酬、境外人员薪酬；审计期间为最近三个年度。',
    basis: [
      {
        name: '《中央企业工资总额管理办法》',
        clause: '工资总额预算编制、执行、清算、超发处理和备案相关条款',
        usage: '工资总额审计核心依据'
      },
      {
        name: '《中央企业负责人薪酬管理办法》及薪酬制度改革相关规定',
        clause: '基本年薪、绩效年薪、任期激励、限制性股票和延期支付要求',
        usage: '负责人薪酬合规审计'
      },
      {
        name: '《中央八项规定及其实施细则精神》',
        clause: '公务接待、公务用车、因公出国、会议培训和礼品礼金纪律',
        usage: '三公经费与职务消费定性'
      },
      {
        name: '《党政机关厉行节约反对浪费条例》及企业商务招待管理规定',
        clause: '接待标准、陪餐人数、用车和出国经费管理要求',
        usage: '费用标准核查'
      },
      {
        name: '《中华人民共和国个人所得税法》',
        clause: '工资薪金、股权激励和福利性收入代扣代缴规定',
        usage: '薪酬涉税核查'
      },
      {
        name: '集团薪酬管理、福利管理和公务接待用车制度',
        clause: '薪酬结构、津贴补贴、招待标准、车改和工会经费规定',
        usage: '内部制度执行检查'
      }
    ],
    risks: [
      {
        area: '工资总额',
        risk: '超工资总额发放、虚列人员和劳务派遣套取工资，预算清算不规范',
        level: 'HIGH',
        signal: '发放总额超清算数、在岗人数与社保不一致、劳务费代发工资',
        programCode: 'P-01',
        alert: true,
        hits: 8,
        amountWan: 2600
      },
      {
        area: '负责人薪酬',
        risk: '绩效年薪和任期激励未与考核挂钩，违规发放津贴、兼职取酬和延期支付不到位',
        level: 'HIGH',
        signal: '考核扣分但薪酬未减、兼职单位领薪、递延支付提前兑现',
        programCode: 'P-02',
        alert: true,
        hits: 6,
        amountWan: 1800
      },
      {
        area: '福利与补贴',
        risk: '违规发放节日福利、购物卡、超标准公积金和补充保险，福利费列支不合规',
        level: 'HIGH',
        signal: '节日集中报销、发票为礼品卡、福利发放名单异常、公积金超基数',
        programCode: 'P-03',
        alert: true,
        hits: 12,
        amountWan: 960
      },
      {
        area: '公务接待',
        risk: '超标准接待、无公函接待、虚列接待费，以会议培训名义转嫁费用',
        level: 'HIGH',
        signal: '接待清单不全、陪餐人数超标、酒水发票异常、节假日接待',
        programCode: 'P-04',
        alert: true,
        hits: 19,
        amountWan: 380
      },
      {
        area: '公务用车',
        risk: '公车私用、私车公养、超编制配车，油卡和维修费用异常',
        level: 'MID',
        signal: '油卡消费与里程不符、定点维修异常、公车 GPS 轨迹异常',
        programCode: 'P-05',
        alert: true,
        hits: 10,
        amountWan: 160
      },
      {
        area: '因公出国',
        risk: '无实质任务出国、超标准乘坐交通工具和住宿，变相旅游',
        level: 'MID',
        signal: '行程与任务不符、出国团组频繁、报销无外事审批和护照记录',
        programCode: 'P-06',
        alert: false,
        hits: 5,
        amountWan: 220
      },
      {
        area: '工会与食堂',
        risk: '工会经费违规发放福利、食堂账外收支和变相吃喝',
        level: 'MID',
        signal: '工会节日发放超标准、食堂采购无验收、烟酒列支',
        programCode: 'P-07',
        alert: false,
        hits: 7,
        amountWan: 240
      },
      {
        area: '薪酬涉税',
        risk: '股权激励、年终奖和福利性收入未足额代扣个税',
        level: 'MID',
        signal: '个税申报与 HR 薪酬差异大、股权授予未备案',
        programCode: 'P-08',
        alert: false,
        hits: 6,
        amountWan: 420
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '工资总额预算执行与清算审计',
        method: '重新计算、数据分析、函证',
        dataSource: '工资总额预算与清算表、HR 系统、薪酬发放表、社保系统',
        sample: '全部工资总额构成和发放渠道核查，比对人数、社保和个税',
        risk: '工资总额'
      },
      {
        code: 'P-02',
        name: '负责人薪酬与激励兑现核查',
        method: '重新计算、考核复核、访谈',
        dataSource: '薪酬台账、考核结果、股权激励计划、兼职备案',
        sample: '全部班子成员薪酬、绩效、激励和兼职取酬逐人核查',
        risk: '负责人薪酬'
      },
      {
        code: 'P-03',
        name: '福利费与津贴补贴审计',
        method: '数据分析、凭证抽查、现场核查',
        dataSource: '福利费科目、工会账、采购系统、HR 福利台账',
        sample: '节日福利、补贴、公积金和补充保险全量分析',
        risk: '福利与补贴'
      },
      {
        code: 'P-04',
        name: '公务接待费专项审计',
        method: '数据分析、凭证抽查、清单核对',
        dataSource: '费控系统、接待清单、发票池、酒店餐饮数据',
        sample: '接待费全量分析，大额和异常单据逐笔核查公函、清单和人数',
        risk: '公务接待'
      },
      {
        code: 'P-05',
        name: '公务用车与油卡维修审计',
        method: '数据分析、现场核查、轨迹比对',
        dataSource: '车辆管理系统、GPS 平台、油卡系统、维修台账',
        sample: '全部公车和油卡，抽查里程、油耗、维修和保险',
        risk: '公务用车'
      },
      {
        code: 'P-06',
        name: '因公出国（境）经费审计',
        method: '文件检查、行程核对、凭证抽查',
        dataSource: '外事审批、护照签证、机票酒店、出国任务批件',
        sample: '审计期全部团组，核查任务、行程、标准和报销',
        risk: '因公出国'
      },
      {
        code: 'P-07',
        name: '工会经费与食堂收支审计',
        method: '账表核对、现场盘点、函证',
        dataSource: '工会账套、食堂台账、采购验收、银行流水',
        sample: '工会经费收支和食堂采购、承包、招待全量核查',
        risk: '工会与食堂'
      },
      {
        code: 'P-08',
        name: '薪酬个税代扣代缴核查',
        method: '重新计算、数据比对',
        dataSource: '个税系统、HR 薪酬、股权激励台账',
        sample: '工资、奖金、股权和福利性收入个税复核',
        risk: '薪酬涉税'
      },
      {
        code: 'P-09',
        name: '劳务派遣与外包用工薪酬检查',
        method: '数据分析、合同检查、函证',
        dataSource: '劳务派遣合同、外包结算、社保缴纳、考勤',
        sample: '大额劳务派遣和外包费用，核查同工同酬和虚列用工',
        risk: '用工薪酬'
      },
      {
        code: 'P-10',
        name: '薪酬绩效挂钩机制评价',
        method: '访谈、对比分析',
        dataSource: '考核办法、考核结果、薪酬兑现表',
        sample: '考核结果与薪酬、任免、递延兑现的挂钩情况',
        risk: '激励约束'
      },
      {
        code: 'P-11',
        name: '三公经费预算与决算对比分析',
        method: '趋势分析、重新计算',
        dataSource: '预算系统、决算报表、费控系统',
        sample: '三公经费年度预算、决算和同比变动分析',
        risk: '三公预算控制'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '工资总额预算执行偏差率',
        formula: '（清算发放额-预算额）÷预算额×100%',
        target: '≤0（不超预算）',
        actual: '3.6%',
        unit: '%',
        weight: 12,
        score: 74.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-02',
        name: '负责人薪酬考核挂钩率',
        formula: '按考核结果兑现薪酬人数÷班子成员人数×100%',
        target: '100%',
        actual: '92.3%',
        unit: '%',
        weight: 12,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '福利补贴合规率',
        formula: '合规福利金额÷抽查福利金额×100%',
        target: '≥98%',
        actual: '90.8%',
        unit: '%',
        weight: 11,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '公务接待合规率',
        formula: '合规接待笔数÷抽查接待笔数×100%',
        target: '≥98%',
        actual: '89.6%',
        unit: '%',
        weight: 11,
        score: 76.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '公车费用异常率',
        formula: '异常油卡维修费用÷公车费用总额×100%',
        target: '≤2%',
        actual: '6.4%',
        unit: '%',
        weight: 11,
        score: 73.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '因公出国合规率',
        formula: '合规团组数÷抽查团组数×100%',
        target: '100%',
        actual: '94.1%',
        unit: '%',
        weight: 11,
        score: 83.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: '工会经费使用合规率',
        formula: '合规支出金额÷工会支出总额×100%',
        target: '≥97%',
        actual: '91.2%',
        unit: '%',
        weight: 11,
        score: 79.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '薪酬个税代扣准确率',
        formula: '准确申报人次÷应申报人次×100%',
        target: '≥99%',
        actual: '95.7%',
        unit: '%',
        weight: 11,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-09',
        name: '三公经费同比降幅',
        formula: '（上年-本年）÷上年×100%',
        target: '只减不增',
        actual: '下降 4.8%',
        unit: '%',
        weight: 10,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '超发工资总额类',
        symptom: '超预算发放工资、通过劳务费和外包费变相发放薪酬，人数与社保不一致',
        basis: '《中央企业工资总额管理办法》',
        handling: '清退超发部分、核减下年工资总额、追责',
        severity: 'HIGH'
      },
      {
        type: '薪酬挂钩不实类',
        symptom: '考核扣分但绩效年薪未扣减，违规兼职取酬，递延激励提前兑现',
        basis: '负责人薪酬制度改革及考核办法',
        handling: '追回违规薪酬、规范递延支付',
        severity: 'HIGH'
      },
      {
        type: '违规福利类',
        symptom: '发放购物卡、过节费和超标准公积金，福利费列支礼品和旅游',
        basis: '薪酬福利管理及财税规定',
        handling: '退赔清退、补扣个税、通报',
        severity: 'HIGH'
      },
      {
        type: '违规接待类',
        symptom: '无公函接待、超标准陪餐、酒水香烟列支，以会议费转嫁接待费',
        basis: '中央八项规定精神及接待管理办法',
        handling: '退赔费用、依规处理、核减预算',
        severity: 'HIGH'
      },
      {
        type: '公车私用类',
        symptom: '公车私用、私车公养、油卡套现，维修和保险费用异常',
        basis: '公务用车制度改革及车改规定',
        handling: '退赔费用、追缴油卡资金、通报',
        severity: 'MID'
      },
      {
        type: '违规出国类',
        symptom: '无实质任务出国、变相旅游、超标准食宿和舱位',
        basis: '因公出国经费管理规定',
        handling: '退赔超标费用、追究审批责任',
        severity: 'MID'
      },
      {
        type: '工会食堂类',
        symptom: '工会违规发放福利、食堂账外收支和违规吃喝',
        basis: '工会经费管理及食堂管理制度',
        handling: '纠正账外账、退赔违规支出',
        severity: 'MID'
      },
      {
        type: '个税漏扣类',
        symptom: '股权激励、年终奖和实物福利未代扣代缴个人所得税',
        basis: '个人所得税法',
        handling: '补扣补缴、完善薪酬税务流程',
        severity: 'MID'
      },
      {
        type: '用工不合规类',
        symptom: '劳务派遣超比例、外包用工假外包真派遣、同工不同酬',
        basis: '劳动合同法及劳务派遣暂行规定',
        handling: '规范用工、补足待遇、整改合同',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '三公经费超标准支付识别模型',
        logic: '比对接待标准、陪餐人数、菜单酒水、酒店房价和出行标准，识别超标、无函和拆分报销',
        source: '费控、发票池、接待系统、商旅平台',
        hits: 19,
        amountWan: 380
      },
      {
        name: '工资总额异常发放模型',
        logic: '比对工资总额预算、HR 人数、社保、个税、劳务费和外包结算，识别超发和账外发薪',
        source: 'HR、薪酬、社保、个税、司库',
        hits: 8,
        amountWan: 2600
      },
      {
        name: '公车油卡异常模型',
        logic: '油卡消费与 GPS 里程、车型油耗、维修记录比对，识别私用、套现和异常加油',
        source: '车辆 GPS、油卡系统、维修台账',
        hits: 10,
        amountWan: 160
      },
      {
        name: '违规福利发放模型',
        logic: '识别节日前后集中采购礼品卡、商超发票、旅游和实物福利，匹配发放名单',
        source: '费控、采购、发票池、HR',
        hits: 12,
        amountWan: 960
      },
      {
        name: '因公出国行程异常模型',
        logic: '比对审批任务、护照出入境、机票酒店和报销行程，识别绕行、超标准和变相旅游',
        source: '外事系统、商旅、护照记录、费控',
        hits: 5,
        amountWan: 220
      }
    ],
    templates: [
      { name: '薪酬与三公经费审计实施方案', phase: '计划', required: true },
      { name: '工资总额与负责人薪酬核查表', phase: '现场', required: true },
      { name: '公务接待与公车费用抽查底稿', phase: '现场', required: true },
      { name: '薪酬与三公经费审计报告', phase: '报告', required: true },
      { name: '违规薪酬费用退赔整改台账', phase: '整改', required: true },
      { name: '因公出国（境）团组核查表', phase: '现场', required: false }
    ],
    trend: [
      { year: '2022', projects: 5, findings: 28, amountWan: 1800 },
      { year: '2023', projects: 6, findings: 32, amountWan: 2100 },
      { year: '2024', projects: 7, findings: 35, amountWan: 2400 },
      { year: '2025', projects: 7, findings: 31, amountWan: 2050 },
      { year: '2026', projects: 8, findings: 38, amountWan: 2600 }
    ],
    projects: [
      {
        id: 'sp-comp-01',
        code: 'ZX-2026-271',
        name: '集团工资总额与负责人薪酬专项审计',
        org: '人力资源部、集团财务部',
        leader: '罗静',
        period: '2024-01 至 2026-12',
        status: 'ONGOING',
        progress: 65,
        riskLevel: 'HIGH',
        findings: 10,
        amountWan: 2600,
        rectRate: 34,
        planEnd: '2027-02-28',
        teamSize: 7,
        scope: '工资总额、班子薪酬、绩效激励、兼职取酬及劳务派遣用工薪酬'
      },
      {
        id: 'sp-comp-02',
        code: 'ZX-2026-272',
        name: '三公经费执行情况专项审计',
        org: '行政部、财务共享中心',
        leader: '唐悦',
        period: '2026-01 至 2026-09',
        status: 'REPORTING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 9,
        amountWan: 380,
        rectRate: 63,
        planEnd: '2026-12-31',
        teamSize: 6,
        scope: '公务接待、公车、因公出国经费'
      },
      {
        id: 'sp-comp-03',
        code: 'ZX-2026-273',
        name: '福利费与工会经费专项检查',
        org: '集团工会、人力资源部',
        leader: '冯丽',
        period: '2026-01 至 2026-10',
        status: 'RECTIFYING',
        progress: 78,
        riskLevel: 'MID',
        findings: 7,
        amountWan: 960,
        rectRate: 47,
        planEnd: '2027-01-31',
        teamSize: 5,
        scope: '节日福利、工会支出、食堂和补充保险'
      },
      {
        id: 'sp-comp-04',
        code: 'ZX-2026-274',
        name: '华南区域薪酬与职务消费审计',
        org: '华南区域总部',
        leader: '高翔',
        period: '2025-01 至 2026-08',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 6,
        amountWan: 420,
        rectRate: 100,
        planEnd: '2026-10-20',
        teamSize: 4,
        scope: '区域工资总额、接待和公车'
      },
      {
        id: 'sp-comp-05',
        code: 'ZX-2026-275',
        name: '劳务派遣与外包用工薪酬检查',
        org: '人力资源部、采购中心',
        leader: '周敏',
        period: '2026-06 至 2027-03',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-04-30',
        teamSize: 4,
        scope: '派遣外包用工、同工同酬和劳务费'
      },
      {
        id: 'sp-comp-06',
        code: 'ZX-2026-276',
        name: '境外人员薪酬与个税检查（暂停）',
        org: '海外发展公司、人力资源部',
        leader: '郑海',
        period: '2026-03 至 2026-12',
        status: 'SUSPENDED',
        progress: 40,
        riskLevel: 'MID',
        findings: 3,
        amountWan: 220,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '境外派驻人员薪酬、津贴和个税，待境外薪酬数据恢复'
      }
    ],
    findings: [
      {
        id: 'sf-comp-01',
        code: 'WT-2026-271',
        projectId: 'sp-comp-01',
        projectName: '集团工资总额与负责人薪酬专项审计',
        title: '8 家子公司超工资总额发放 2,600 万元，其中 1,200 万元通过劳务费和外包费列支',
        basis: '《中央企业工资总额管理办法》',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '人力资源部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-comp-02',
        code: 'WT-2026-272',
        projectId: 'sp-comp-02',
        projectName: '三公经费执行情况专项审计',
        title: '19 笔公务接待无公函或超标准，涉及 380 万元，部分以会议费转嫁',
        basis: '中央八项规定精神及接待管理办法',
        amountWan: 380,
        severity: 'HIGH',
        owner: '行政部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-comp-03',
        code: 'WT-2026-273',
        projectId: 'sp-comp-03',
        projectName: '福利费与工会经费专项检查',
        title: '节日期间违规采购购物卡和礼品 960 万元，发放名单与在职人员不符',
        basis: '薪酬福利及工会经费管理规定',
        amountWan: 960,
        severity: 'HIGH',
        owner: '集团工会、人力资源部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-comp-04',
        code: 'WT-2026-274',
        projectId: 'sp-comp-04',
        projectName: '华南区域薪酬与职务消费审计',
        title: '公车油卡消费与里程不匹配 160 万元，存在私车公养和油卡套现',
        basis: '公务用车制度改革规定',
        amountWan: 160,
        severity: 'MID',
        owner: '华南区域行政部',
        dueDate: '2026-12-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-comp-05',
        code: 'WT-2026-275',
        projectId: 'sp-comp-01',
        projectName: '集团工资总额与负责人薪酬专项审计',
        title: '5 家派遣机构存在同工不同酬，涉及 420 名派遣员工',
        basis: '劳动合同法及劳务派遣暂行规定',
        amountWan: 0,
        severity: 'MID',
        owner: '人力资源部',
        dueDate: '2027-04-30',
        status: 'OPEN'
      },
      {
        id: 'sf-comp-06',
        code: 'WT-2026-276',
        projectId: 'sp-comp-06',
        projectName: '境外人员薪酬与个税检查（暂停）',
        title: '境外派驻人员津贴 220 万元未按规定代扣个税且未备案',
        basis: '个人所得税法及境外所得申报规定',
        amountWan: 220,
        severity: 'MID',
        owner: '海外发展公司',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-comp-07',
        code: 'WT-2026-277',
        projectId: 'sp-comp-01',
        projectName: '集团工资总额与负责人薪酬专项审计',
        title: '3 名班子成员绩效年薪未随考核扣分同步扣减，涉及 1,800 万元',
        basis: '负责人薪酬管理及考核办法',
        amountWan: 1800,
        severity: 'HIGH',
        owner: '人力资源部、考核办',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-comp-08',
        code: 'WT-2026-278',
        projectId: 'sp-comp-01',
        projectName: '集团工资总额与负责人薪酬专项审计',
        title: '部分子企业薪酬发放表审批签章不全，工资台账与 HR 系统更新不同步',
        basis: '会计基础工作规范及薪酬管理要求',
        amountWan: 0,
        severity: 'LOW',
        owner: '人力资源部',
        dueDate: '2027-03-31',
        status: 'OPEN'
      }
    ]
  }
];
