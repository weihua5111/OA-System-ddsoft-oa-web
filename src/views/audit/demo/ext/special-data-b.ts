// 20261227：专项审计 2.0 —— 分区 B（工程与采购 + 资金与资产）7 类专项方法链与台账种子。演示内存态，不改既有种子。
import type { SpecialTypeDef } from './special-expansion-types';

export const SPECIAL_DATA_B: SpecialTypeDef[] = [
  {
    key: 'special/eng',
    category: 'engineering',
    name: '工程审计',
    code: 'ZX-ENG-01',
    priority: 'CORE',
    tagline: '工程项目全过程造价与建设管理监督',
    summary:
      '围绕工程立项、招投标、合同、变更签证、进度款、结算决算与资产交付开展全过程审计，核查造价真实性、程序合规性与投资效益。重点揭示超概算、违规变更、虚假签证与结算高估冒算等问题，推动工程领域风险闭环治理。',
    objectives: [
      '核查基本建设程序、立项可研与概算批复的执行情况',
      '审查招投标、合同签订及履约管理的合规性',
      '核实工程变更、现场签证与进度款支付的真实合规',
      '审核竣工结算、竣工决算造价与交付资产的准确性',
      '评价投资效益以及工期、质量目标的实现程度'
    ],
    scope:
      '集团及所属企业 2023—2026 年立项的房屋建筑、市政、安装、装饰装修及信息化工程项目，含新建、改建、扩建与维修改造，覆盖建设单位、施工、监理、造价咨询及委外审机构。',
    basis: [
      {
        name: '《中华人民共和国招标投标法》及《中华人民共和国招标投标法实施条例》',
        clause: '招标范围、招标方式、招标投标程序、评标与法律责任相关条款',
        usage: '核查必须招标项目规避招标、串通投标、明招暗定等问题'
      },
      {
        name: '《必须招标的工程项目规定》（国家发展改革委令第16号）',
        clause: '必须招标的项目范围与规模标准（施工估算价 400 万元、货物 200 万元、服务 100 万元等）',
        usage: '判断工程及与工程有关的采购是否达到必须招标标准'
      },
      {
        name: '《建设工程价款结算暂行办法》（财建〔2004〕369号）',
        clause: '工程价款结算、进度款支付、竣工结算审查与质量保证金相关规定',
        usage: '核查进度款支付比例、结算审核与质保金扣留'
      },
      {
        name: '《企业国有资产交易监督管理办法》（国资委 财政部令第32号）',
        clause: '企业产权转让、增资与资产转让进场交易、信息披露与价款结算要求',
        usage: '核查工程相关资产处置、工程物资采购交易的进场合规性'
      },
      {
        name: '《建设工程质量管理条例》（国务院令第279号）',
        clause: '建设、勘察、设计、施工、监理单位质量责任，竣工验收与保修相关规定',
        usage: '核查质量责任落实、竣工验收程序与监理履职'
      },
      {
        name: '集团《工程建设项目管理办法》《工程造价咨询管理办法》',
        clause: '立项决策、概算控制、变更签证审批、结算审价与委外审权限等内部规定',
        usage: '作为内部管理定性、责任认定与整改考核依据'
      }
    ],
    risks: [
      {
        area: '投资决策与概算控制',
        risk: '可研深度不足、概算漏项、未批先建，实际投资超概算 10% 以上且未履行调概程序',
        level: 'HIGH',
        signal: '概算与结算偏差率超 10%、立项资料缺失、先施工后补审批手续',
        programCode: 'P-01',
        alert: true,
        hits: 12,
        amountWan: 8650
      },
      {
        area: '招投标合规',
        risk: '化整为零规避招标、明招暗定、围标串标，招标文件设置排他性条款',
        level: 'HIGH',
        signal: '同一标段投标人关联、投标文件异常雷同、中标率与报价规律异常',
        programCode: 'P-03',
        alert: true,
        hits: 9,
        amountWan: 12300
      },
      {
        area: '变更签证管理',
        risk: '虚假签证、事后集中补签、重复计价，重大变更未按权限报批',
        level: 'MID',
        signal: '签证集中在结算前签认、签证工程量与图纸及现场影像不符',
        programCode: 'P-06',
        alert: true,
        hits: 23,
        amountWan: 3420
      },
      {
        area: '竣工结算造价',
        risk: '高套定额、虚增工程量、材料价差不实、未扣回甲供材与预付款',
        level: 'HIGH',
        signal: '结算审减率异常、综合单价偏离信息价与历史中标价',
        programCode: 'P-08',
        alert: true,
        hits: 17,
        amountWan: 5680
      },
      {
        area: '进度款支付',
        risk: '超合同比例支付进度款、预付款抵扣与质保金扣留不到位',
        level: 'MID',
        signal: '累计付款比例超过已完合格工程量对应比例',
        programCode: 'P-07',
        alert: false,
        hits: 8,
        amountWan: 2140
      },
      {
        area: '监理与委外审履职',
        risk: '监理签证把关不严，造价咨询成果审核质量差、复审差异大',
        level: 'LOW',
        signal: '咨询审减率明显偏低、复审与初审结果差异超阈值',
        programCode: 'P-09',
        alert: false,
        hits: 6,
        amountWan: 320
      },
      {
        area: '竣工验收与资产交付',
        risk: '未验先投、竣工决算长期滞后、交付资产入账不完整',
        level: 'MID',
        signal: '实际使用早于竣工验收、完工超期未编制决算',
        programCode: 'P-10',
        alert: false,
        hits: 5,
        amountWan: 4100
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '立项与概算执行审计',
        method: '比对可研、概算批复、初步设计与实际投资，测算超概算率并核查调概审批',
        dataSource: '工程管理系统、投资计划系统、OA 审批流',
        sample: '近三年全部立项项目，超概算 10% 以上项目全查',
        risk: '投资决策失误与概算失控'
      },
      {
        code: 'P-02',
        name: '建设程序与资料完整性检查',
        method: '按立项、用地、规划、施工许可、质监安监、竣工验收时序核对手续',
        dataSource: '工程档案系统、证照台账',
        sample: '每个项目按建设程序清单逐项核查',
        risk: '未批先建与建设程序缺失'
      },
      {
        code: 'P-03',
        name: '招投标过程审计',
        method: '抽查招标公告、招标文件、评标报告、中标通知书与合同，核对时限、专家与评标记录',
        dataSource: '招投标平台、电子采购系统',
        sample: '施工合同估算价 400 万元以上全查，其余抽取不低于 30%',
        risk: '规避招标、围标串标与虚假招标'
      },
      {
        code: 'P-04',
        name: '合同条款与履约审计',
        method: '审查价款、结算方式、变更调价、违约条款与招投标文件的一致性',
        dataSource: '合同管理系统、招投标平台',
        sample: '重大工程合同全查，一般合同按金额分层抽样',
        risk: '黑白合同与条款背离'
      },
      {
        code: 'P-05',
        name: '施工组织与监理履职检查',
        method: '核对施工组织设计、监理日志、旁站记录、材料报验与隐蔽工程验收资料并现场踏勘',
        dataSource: '工程管理系统、监理资料、现场影像',
        sample: '重点项目现场检查，一般项目资料抽查',
        risk: '监理失职与质量隐患'
      },
      {
        code: 'P-06',
        name: '变更签证与索赔审计',
        method: '建立变更签证台账，核对审批权限、现场影像、工程量计算与计价依据',
        dataSource: '工程管理系统、签证台账、BIM 模型',
        sample: '签证金额前 80% 的事项全查，其余随机抽样',
        risk: '虚假签证、重复计价与违规变更'
      },
      {
        code: 'P-07',
        name: '进度款与资金支付审计',
        method: '按合同与已完工程量复核付款比例、预付款抵扣、质保金与履约保证金扣留',
        dataSource: '司库系统、合同系统、ERP 应付模块',
        sample: '审计期内工程付款流水全量比对',
        risk: '超付进度款与资金损失'
      },
      {
        code: 'P-08',
        name: '竣工结算审计',
        method: '复核工程量计算书、定额套用、材料价格、取费标准与甲供材扣回，必要时现场丈量',
        dataSource: '结算书、造价信息价、BIM 算量模型',
        sample: '送审结算 500 万元以上全审，以下按 40% 抽审',
        risk: '高估冒算与结算虚增'
      },
      {
        code: 'P-09',
        name: '委外审与造价咨询质量复核',
        method: '复核咨询机构选聘、咨询合同、审核底稿与复审差异，评价成果质量与收费',
        dataSource: '采购系统、咨询成果档案、复审记录',
        sample: '委外审项目抽取不低于 40%',
        risk: '中介机构履职不到位'
      },
      {
        code: 'P-10',
        name: '竣工验收与竣工决算审计',
        method: '核查验收程序、专项验收、竣工决算报表与交付资产清单的一致性',
        dataSource: '工程档案、财务总账、资产台账',
        sample: '已完工未决算项目全查',
        risk: '未验先投、决算滞后与资产漏记'
      },
      {
        code: 'P-11',
        name: '投资效益后评价',
        method: '对比可研预期产能、工期、投资与实际运营指标，分析偏差原因',
        dataSource: '投后评价系统、运营报表、财务决算',
        sample: '投产运营满一年的重点项目',
        risk: '投资浪费与效益低下'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '建设程序合规率',
        formula: '手续齐全合规项目数 ÷ 抽查项目数 × 100%',
        target: '≥98%',
        actual: '94.2%',
        unit: '%',
        weight: 14,
        score: 88.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '招标采购合规率',
        formula: '合规招标项目数 ÷ 应招标项目数 × 100%',
        target: '100%',
        actual: '92.6%',
        unit: '%',
        weight: 13,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '变更签证规范率',
        formula: '合规签证份数 ÷ 签证总份数 × 100%',
        target: '≥95%',
        actual: '87.4%',
        unit: '%',
        weight: 13,
        score: 82.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-04',
        name: '结算审减率',
        formula: '审减金额 ÷ 送审结算金额 × 100%',
        target: '3%—8%',
        actual: '6.8%',
        unit: '%',
        weight: 12,
        score: 88.0,
        level: 'B',
        trend: 'DOWN'
      },
      {
        code: 'I-05',
        name: '进度款支付准确率',
        formula: '复核无误付款笔数 ÷ 付款总笔数 × 100%',
        target: '≥98%',
        actual: '95.1%',
        unit: '%',
        weight: 12,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '竣工决算及时率',
        formula: '按期完成决算项目数 ÷ 应决算项目数 × 100%',
        target: '≥90%',
        actual: '71.5%',
        unit: '%',
        weight: 12,
        score: 74.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-07',
        name: '问题整改闭环率',
        formula: '已闭环问题数 ÷ 应整改问题数 × 100%',
        target: '≥90%',
        actual: '82.3%',
        unit: '%',
        weight: 12,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '投资效益达成率',
        formula: '实际达产效益 ÷ 可研预期效益 × 100%',
        target: '≥90%',
        actual: '84.6%',
        unit: '%',
        weight: 12,
        score: 81.0,
        level: 'B',
        trend: 'FLAT'
      }
    ],
    questions: [
      {
        type: '规避招标',
        symptom: '将同一项目化整为零、拆分发包，或以直接委托、紧急抢险为名规避公开招标',
        basis: '《招标投标法》关于必须招标项目与禁止规避招标的相关规定、《必须招标的工程项目规定》',
        handling: '责令改正、依法重新组织招标，核减违规支出并移送追责线索',
        severity: 'HIGH'
      },
      {
        type: '串通投标',
        symptom: '投标人协商报价、投标文件异常一致、中标人陪标或中标后转包、违法分包',
        basis: '《招标投标法》第三十二条、第五十三条及实施条例关于串通投标的规定',
        handling: '中标无效、没收违法所得并处罚款，涉嫌犯罪移送司法机关',
        severity: 'HIGH'
      },
      {
        type: '虚假变更签证',
        symptom: '签证无现场依据、事后集中补签、重复计列工程量或虚增用工用料',
        basis: '《建设工程价款结算暂行办法》及集团工程变更签证管理细则',
        handling: '核减不实价款，通报批评并追究签证与审批人员责任',
        severity: 'HIGH'
      },
      {
        type: '超概算未批先建',
        symptom: '未经批准擅自扩大建设规模、提高建设标准，超概算 10% 以上未履行调概程序',
        basis: '政府投资管理相关规定及集团投资管理办法关于概算调整的要求',
        handling: '暂停后续建设、补办调概审批，追究决策与管理责任',
        severity: 'HIGH'
      },
      {
        type: '结算高估冒算',
        symptom: '高套定额子目、虚增工程量、材料价差未按合同约定调整、未扣甲供材',
        basis: '《建设工程价款结算暂行办法》及合同结算专用条款',
        handling: '核减工程结算价款，按约扣减造价咨询服务费用',
        severity: 'MID'
      },
      {
        type: '进度款超付',
        symptom: '付款比例超过已完合格工程量对应比例，预付款未抵扣、质保金未扣留',
        basis: '施工合同付款条款及《建设工程价款结算暂行办法》相关规定',
        handling: '追回超付款项、暂停后续付款并要求提供担保',
        severity: 'MID'
      },
      {
        type: '未验先投',
        symptom: '未组织竣工验收或验收不合格即投入使用，专项验收缺失',
        basis: '《建设工程质量管理条例》关于竣工验收与交付使用的规定',
        handling: '责令停止使用、限期组织验收，依法追究建设单位责任',
        severity: 'MID'
      },
      {
        type: '监理履职不到位',
        symptom: '旁站与隐蔽验收记录缺失，对虚假签证、质量缺陷未制止未报告',
        basis: '《建设工程质量管理条例》关于工程监理单位质量责任的规定',
        handling: '通报并按监理合同扣减监理费，情节严重的退出供应商库',
        severity: 'LOW'
      },
      {
        type: '竣工决算滞后',
        symptom: '工程完工后长期不编制竣工决算，交付资产未及时入账',
        basis: '基本建设财务规则及集团竣工决算管理办法相关要求',
        handling: '限期完成决算编制与资产转固，纳入考核通报',
        severity: 'MID'
      }
    ],
    models: [
      {
        name: '违规肢解发包识别模型',
        logic: '按项目名称、建设地点、施工内容与时间窗对合同及订单聚类，识别同一项目 12 个月内拆分至招标限额以下的发包',
        source: '工程管理系统、合同系统、电子采购平台',
        hits: 14,
        amountWan: 18600
      },
      {
        name: '围标串标特征模型',
        logic: '比对投标人股权、人员、联系方式关联关系，分析报价规律性差异、投标文件机器码与作者雷同、中标率异常',
        source: '招投标平台、工商信息、司法舆情数据',
        hits: 7,
        amountWan: 9800
      },
      {
        name: '变更签证异常模型',
        logic: '计算签证金额占合同比例、结算前集中签认密度，将签证工程量与图纸、监理日志、现场影像交叉比对',
        source: '工程管理系统、签证台账、监理资料',
        hits: 31,
        amountWan: 4260
      },
      {
        name: '结算造价偏离模型',
        logic: '比对综合单价与信息价、历史中标价偏离度，校验钢筋含量、混凝土含量等技术经济指标与审减率',
        source: '结算数据库、造价信息库、BIM 算量数据',
        hits: 19,
        amountWan: 5320
      },
      {
        name: '进度款超付模型',
        logic: '按累计付款比例与已完工程量、合同付款节点、预付款抵扣及质保金比例自动测算超付金额',
        source: '司库系统、合同系统、工程进度报表',
        hits: 9,
        amountWan: 2380
      }
    ],
    templates: [
      { name: '工程审计实施方案', phase: '计划', required: true },
      { name: '建设程序合规性核查表', phase: '现场', required: true },
      { name: '招投标资料抽查底稿', phase: '现场', required: true },
      { name: '变更签证及结算审核底稿', phase: '现场', required: true },
      { name: '工程审计报告（含问题清单与审减汇总）', phase: '报告', required: true },
      { name: '审计发现问题整改跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 18, findings: 46, amountWan: 12800 },
      { year: '2023', projects: 21, findings: 52, amountWan: 15600 },
      { year: '2024', projects: 24, findings: 61, amountWan: 19800 },
      { year: '2025', projects: 27, findings: 58, amountWan: 17400 },
      { year: '2026', projects: 22, findings: 49, amountWan: 14200 }
    ],
    projects: [
      {
        id: 'sp-eng-01',
        code: 'ZX-2026-101',
        name: '华南智能制造基地一期工程全过程审计',
        org: '华南建设投资有限公司',
        leader: '周若彤',
        period: '2025-03 至 2026-06',
        status: 'ONGOING',
        progress: 68,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 4586,
        rectRate: 42,
        planEnd: '2026-12-31',
        teamSize: 8,
        scope: '土建、安装及配套市政工程，批复概算 12.8 亿元，覆盖全过程造价与建设管理'
      },
      {
        id: 'sp-eng-02',
        code: 'ZX-2026-102',
        name: '总部研发中心装修改造工程结算审计',
        org: '集团行政管理部',
        leader: '林晓峰',
        period: '2026-01 至 2026-09',
        status: 'REPORTING',
        progress: 85,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 214,
        rectRate: 60,
        planEnd: '2026-12-20',
        teamSize: 5,
        scope: '研发楼装修及机电改造，送审结算 8600 万元'
      },
      {
        id: 'sp-eng-03',
        code: 'ZX-2026-103',
        name: '西南区域管网改造工程竣工决算审计',
        org: '西南城市发展有限公司',
        leader: '黄志强',
        period: '2025-06 至 2026-03',
        status: 'RECTIFYING',
        progress: 92,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 1260,
        rectRate: 71,
        planEnd: '2027-01-15',
        teamSize: 6,
        scope: '市政管网 42 公里及两座泵站建设，含竣工决算与资产交付'
      },
      {
        id: 'sp-eng-04',
        code: 'ZX-2026-104',
        name: '华东物流园二期工程招标专项审计',
        org: '华东供应链有限公司',
        leader: '苏敏',
        period: '2026-04 至 2026-10',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'HIGH',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-31',
        teamSize: 4,
        scope: '施工、监理及主要设备采购招标合规性专项检查'
      },
      {
        id: 'sp-eng-05',
        code: 'ZX-2026-105',
        name: '北方风电配套道路工程跟踪审计',
        org: '北方新能源有限公司',
        leader: '何嘉怡',
        period: '2024-09 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 740,
        rectRate: 100,
        planEnd: '2026-01-20',
        teamSize: 7,
        scope: '风电配套道路、桥梁及边坡防护工程全过程跟踪审计'
      },
      {
        id: 'sp-eng-06',
        code: 'ZX-2026-106',
        name: '中部数据中心机电安装工程审计（暂停）',
        org: '中部数字科技有限公司',
        leader: '陈伟华',
        period: '2026-02 至 2026-11',
        status: 'SUSPENDED',
        progress: 35,
        riskLevel: 'MID',
        findings: 2,
        amountWan: 688,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 5,
        scope: '数据中心机电安装、UPS 与配电工程，因关键资料补充暂停现场'
      }
    ],
    findings: [
      {
        id: 'sf-eng-01',
        code: 'WT-2026-101',
        projectId: 'sp-eng-01',
        projectName: '华南智能制造基地一期工程全过程审计',
        title: '主体结构工程重大变更未履行概算调整审批，累计增加投资 4200 万元',
        basis: '《建设工程价款结算暂行办法》及集团投资管理办法关于概算调整的规定',
        amountWan: 4200,
        severity: 'HIGH',
        owner: '华南建设投资有限公司工程管理部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-eng-02',
        code: 'WT-2026-102',
        projectId: 'sp-eng-01',
        projectName: '华南智能制造基地一期工程全过程审计',
        title: '桩基工程 12 份现场签证事后补签且无影像与监理佐证，涉及金额 386 万元',
        basis: '集团《工程变更签证管理细则》关于签证及时性与佐证资料的要求',
        amountWan: 386,
        severity: 'HIGH',
        owner: '华南建设投资有限公司项目部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-eng-03',
        code: 'WT-2026-103',
        projectId: 'sp-eng-03',
        projectName: '西南区域管网改造工程竣工决算审计',
        title: '管网工程结算高套定额并虚增管道敷设工程量，审核审减 1260 万元',
        basis: '《建设工程价款结算暂行办法》及施工合同计价条款',
        amountWan: 1260,
        severity: 'HIGH',
        owner: '西南城市发展有限公司造价管理部',
        dueDate: '2027-01-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-eng-04',
        code: 'WT-2026-104',
        projectId: 'sp-eng-06',
        projectName: '中部数据中心机电安装工程审计（暂停）',
        title: '机电设备进场验收记录缺失，甲供材领用台账与安装消耗量差异 128 万元',
        basis: '集团《物资采购与甲供材管理办法》关于领用核销的规定',
        amountWan: 128,
        severity: 'MID',
        owner: '中部数字科技有限公司物资部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-eng-05',
        code: 'WT-2026-105',
        projectId: 'sp-eng-05',
        projectName: '北方风电配套道路工程跟踪审计',
        title: '进度款支付比例超已完工程量对应比例 8 个百分点，累计超付 740 万元',
        basis: '施工合同付款条款及《建设工程价款结算暂行办法》',
        amountWan: 740,
        severity: 'MID',
        owner: '北方新能源有限公司财务部',
        dueDate: '2026-03-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-eng-06',
        code: 'WT-2026-106',
        projectId: 'sp-eng-06',
        projectName: '中部数据中心机电安装工程审计（暂停）',
        title: '部分机电安装分包未按规定进场招标，直接委托金额 560 万元',
        basis: '《必须招标的工程项目规定》及集团采购管理办法',
        amountWan: 560,
        severity: 'MID',
        owner: '中部数字科技有限公司采购部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-eng-07',
        code: 'WT-2026-107',
        projectId: 'sp-eng-02',
        projectName: '总部研发中心装修改造工程结算审计',
        title: '竣工结算资料不完整，2 项主要材料价差未按合同约定的风险幅度调整',
        basis: '装修工程施工合同专用条款及材料调价约定',
        amountWan: 214,
        severity: 'LOW',
        owner: '集团行政管理部工程办',
        dueDate: '2026-12-20',
        status: 'CLOSED'
      }
    ]
  },
  {
    key: 'special/bidding',
    category: 'engineering',
    name: '招投标审计',
    code: 'ZX-ENG-02',
    priority: 'CORE',
    tagline: '招标采购全流程合规与围串标识别',
    summary:
      '对招标策划、文件编制、公告资格审查、开标评标、定标中标、代理机构与保证金管理开展全流程审计，核查应招尽招、程序合法与竞争充分性。依托电子招投标数据与工商司法信息识别围标串标、排他条款和评标不公，维护公平竞争的采购环境。',
    objectives: [
      '核查招标范围、采购方式与招标策划的合法合规性',
      '审查招标文件、公告与资格预审条件的公平公正性',
      '核查开标评标程序、专家抽取回避与打分行为',
      '识别围标串标、虚假投标与代理机构违规行为',
      '核查中标结果、保证金退还与合同签订的一致性'
    ],
    scope:
      '集团总部及所属企业 2024—2026 年依法必须招标的工程、货物与服务项目，覆盖公开招标、邀请招标、竞争性谈判、询比采购及电子招投标平台交易数据，延伸至招标代理机构与评标专家。',
    basis: [
      {
        name: '《中华人民共和国招标投标法》及《中华人民共和国招标投标法实施条例》',
        clause: '必须招标范围、招标方式、招标文件、开标评标、中标与法律责任相关条款',
        usage: '认定规避招标、串通投标、违法评标与中标无效等问题'
      },
      {
        name: '《评标专家和评标专家库管理办法》',
        clause: '评标专家资格条件、随机抽取、回避制度、评标纪律与专家考核相关规定',
        usage: '核查专家抽取、回避、打分与履职评价'
      },
      {
        name: '《中央企业采购管理规范》',
        clause: '采购方式选择、招标采购程序、供应商管理、采购监督与责任追究相关要求',
        usage: '作为中央企业采购合规与内部监督定性依据'
      },
      {
        name: '《必须招标的工程项目规定》（国家发展改革委令第16号）',
        clause: '必须招标的项目范围与规模标准',
        usage: '判断项目是否达到必须招标标准及采购方式选择是否恰当'
      },
      {
        name: '《电子招标投标办法》（国家发展改革委等八部门令第20号）',
        clause: '电子招投标交易平台、数据电文、身份认证、日志留痕与信息安全相关规定',
        usage: '核查电子招投标流程线上化、日志完整性与可追溯性'
      },
      {
        name: '集团《招投标管理办法》《评标专家管理细则》《招标代理机构管理办法》',
        clause: '招标方案审批、文件会审、专家管理、代理选聘与保证金管理等内部规定',
        usage: '作为内部管理问题定性与整改考核依据'
      }
    ],
    risks: [
      {
        area: '招标策划与方式选择',
        risk: '化整为零、以应急或涉密为名规避公开招标，违规采用非招标采购方式',
        level: 'HIGH',
        signal: '同类采购年度累计超招标限额、采购方式变更频繁、紧急采购事后补批',
        programCode: 'P-01',
        alert: true,
        hits: 11,
        amountWan: 15200
      },
      {
        area: '招标文件编制',
        risk: '设置排他性技术参数、倾向性资格条件或不合理评分办法，排斥潜在投标人',
        level: 'HIGH',
        signal: '参数指向特定品牌、资质要求明显超出项目需要、评分项与合同标的无关',
        programCode: 'P-03',
        alert: true,
        hits: 16,
        amountWan: 8600
      },
      {
        area: '围标串标',
        risk: '投标人关联围标、投标文件异常雷同、报价呈规律性差异、中标人轮流坐庄',
        level: 'HIGH',
        signal: '投标人股权或人员关联、文件机器码相同、报价差率高度一致、中标率异常',
        programCode: 'P-05',
        alert: true,
        hits: 8,
        amountWan: 18900
      },
      {
        area: '评标过程与专家履职',
        risk: '专家未按规定抽取或回避、打分明显异常、评标时间过短、专家与投标人存在利益关系',
        level: 'MID',
        signal: '专家打分偏离均值过大、评标时长异常、回避声明缺失',
        programCode: 'P-06',
        alert: true,
        hits: 13,
        amountWan: 2100
      },
      {
        area: '代理机构与保证金',
        risk: '代理机构违规收费、泄露评标信息，投标保证金与履约保证金收取退还不规范',
        level: 'MID',
        signal: '保证金逾期退还、未按规定计息、代理服务费转嫁投标人',
        programCode: 'P-07',
        alert: false,
        hits: 10,
        amountWan: 1300
      },
      {
        area: '中标与合同衔接',
        risk: '中标后无正当理由放弃中标、另行订立背离招投标文件的协议、合同签订超期',
        level: 'MID',
        signal: '合同标的价款与中标通知书不一致、签约时间超过法定期限',
        programCode: 'P-08',
        alert: false,
        hits: 7,
        amountWan: 2700
      },
      {
        area: '电子招投标与档案',
        risk: '平台日志缺失、评标资料不完整、电子档案未按规定归档，过程不可追溯',
        level: 'LOW',
        signal: '关键操作无日志、投标文件版本缺失、归档资料与平台数据不一致',
        programCode: 'P-09',
        alert: false,
        hits: 6,
        amountWan: 480
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '招标策划与采购方式审计',
        method: '审查采购策划、招标方案与方式审批，汇总同类采购年度金额判断是否拆分规避',
        dataSource: '采购管理系统、ERP 采购模块、OA 审批',
        sample: '招标限额以上项目全查，限额以下高频采购抽审',
        risk: '规避招标与采购方式滥用'
      },
      {
        code: 'P-02',
        name: '招标范围与规模标准核查',
        method: '对照必须招标范围与规模标准，核查工程、货物、服务采购的招标适用性',
        dataSource: '招投标平台、合同系统、立项概算',
        sample: '全部工程建设项目及重大货物服务采购',
        risk: '应招未招'
      },
      {
        code: 'P-03',
        name: '招标文件合规性审查',
        method: '比对资格条件、技术参数、评分办法与法律法规及标准文本，识别排他性条款',
        dataSource: '招标文件库、标准规范库、历史采购库',
        sample: '公开招标项目招标文件全量审查',
        risk: '排斥潜在投标人与评标不公'
      },
      {
        code: 'P-04',
        name: '招标公告与资格预审审计',
        method: '核查公告媒介、发布期限、资格预审文件与评审结果的合规性',
        dataSource: '招投标平台、公共资源交易平台',
        sample: '审计期内全部公开招标公告',
        risk: '公告不规范与资格审查歧视'
      },
      {
        code: 'P-05',
        name: '投标文件与围串标数据分析',
        method: '运用关联关系、文件特征、报价规律与中标率模型筛查围标串标线索并复核',
        dataSource: '电子招投标平台、工商/司法/舆情数据、投标文件',
        sample: '投标人家数少于 3 家及模型命中项目全查',
        risk: '围标串标与虚假投标'
      },
      {
        code: 'P-06',
        name: '开标评标过程与专家履职审计',
        method: '回放开标评标音视频与平台日志，核查专家抽取、回避、打分与评标报告',
        dataSource: '电子招投标平台、评标系统、专家库',
        sample: '模型预警项目与中标金额前 30% 项目',
        risk: '评标不公与专家失职'
      },
      {
        code: 'P-07',
        name: '招标代理机构与保证金审计',
        method: '核查代理选聘、代理合同与收费，复核投标及履约保证金收取、退还与计息',
        dataSource: '采购系统、司库系统、代理机构台账',
        sample: '重点代理机构及全部保证金流水',
        risk: '代理违规与资金占用'
      },
      {
        code: 'P-08',
        name: '中标结果与合同签订衔接审计',
        method: '比对中标通知书、招投标文件与合同条款，核查签约时限、履约担保与弃标处理',
        dataSource: '招投标平台、合同系统、司库系统',
        sample: '重大中标项目全查',
        risk: '黑白合同与中标结果落空'
      },
      {
        code: 'P-09',
        name: '电子招投标平台与档案完整性检查',
        method: '检查平台身份认证、操作日志、数据电文归档与纸质档案一致性',
        dataSource: '电子招投标平台、档案系统',
        sample: '随机抽取 20% 项目核对档案',
        risk: '过程不可追溯与档案缺失'
      },
      {
        code: 'P-10',
        name: '异议投诉与问题线索核查',
        method: '梳理异议、投诉、举报及监管处理结果，核查答复时限与整改落实',
        dataSource: '招投标平台、信访举报台账、监管文书',
        sample: '审计期内全部异议投诉事项',
        risk: '争议处置不当与线索遗漏'
      },
      {
        code: 'P-11',
        name: '招标采购绩效与竞争分析',
        method: '分析节资率、投标人家数、中标集中度、供应商竞争充分性与采购周期',
        dataSource: '采购数据仓库、招投标平台',
        sample: '按品类与组织维度全量分析',
        risk: '竞争不足与采购绩效低下'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '应招尽招率',
        formula: '实际公开/邀请招标项目数 ÷ 依法应招标项目数 × 100%',
        target: '100%',
        actual: '93.8%',
        unit: '%',
        weight: 14,
        score: 86.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '招标程序合规率',
        formula: '程序合规项目数 ÷ 抽查招标项目数 × 100%',
        target: '≥98%',
        actual: '91.5%',
        unit: '%',
        weight: 13,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '招标文件问题率',
        formula: '发现问题文件数 ÷ 抽查招标文件数 × 100%（逆向指标）',
        target: '≤3%',
        actual: '7.2%',
        unit: '%',
        weight: 13,
        score: 78.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-04',
        name: '围串标线索查实率',
        formula: '查实线索数 ÷ 移交核查线索数 × 100%',
        target: '≥60%',
        actual: '64.3%',
        unit: '%',
        weight: 12,
        score: 83.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '专家随机抽取率',
        formula: '随机抽取专家项目数 ÷ 应抽取项目数 × 100%',
        target: '100%',
        actual: '97.1%',
        unit: '%',
        weight: 12,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '保证金按期退还率',
        formula: '按期退还笔数 ÷ 应退还笔数 × 100%',
        target: '≥98%',
        actual: '94.6%',
        unit: '%',
        weight: 12,
        score: 85.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '中标合同一致率',
        formula: '与招投标文件一致的合同数 ÷ 抽查合同数 × 100%',
        target: '100%',
        actual: '96.8%',
        unit: '%',
        weight: 12,
        score: 87.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-08',
        name: '异议投诉办结率',
        formula: '按期办结异议投诉数 ÷ 受理总数 × 100%',
        target: '≥95%',
        actual: '88.9%',
        unit: '%',
        weight: 12,
        score: 80.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '规避招标',
        symptom: '将同一项目或同类采购化整为零、拆分合同，或以紧急、保密为由直接发包',
        basis: '《招标投标法》第四条及《必须招标的工程项目规定》',
        handling: '认定采购无效或责令改正，追责并纳入供应商与采购考核',
        severity: 'HIGH'
      },
      {
        type: '排他性招标文件',
        symptom: '技术参数指向特定品牌型号，资格条件与项目规模明显不匹配，评分标准倾向性明显',
        basis: '《招标投标法》第十八条、第十九条及实施条例相关规定',
        handling: '责令修改文件并重新公告，已开标的依法重新评标或招标',
        severity: 'HIGH'
      },
      {
        type: '串通投标',
        symptom: '投标人之间协商报价、轮流中标，投标文件由同一单位或个人编制，保证金从同一账户转出',
        basis: '《招标投标法》第三十二条、第五十三条及实施条例关于串通投标的规定',
        handling: '中标无效、罚款并没收违法所得，涉嫌犯罪移送司法机关',
        severity: 'HIGH'
      },
      {
        type: '评标不公',
        symptom: '专家应回避未回避、打分畸高畸低、未按招标文件标准评审或泄露评标信息',
        basis: '《评标专家和评标专家库管理办法》及招标投标法实施条例',
        handling: '纠正评标结果、更换专家、暂停专家资格并通报',
        severity: 'MID'
      },
      {
        type: '代理机构违规',
        symptom: '代理机构未按规定选聘、违规收取费用、泄露应当保密的信息或与投标人串通',
        basis: '《招标投标法》关于招标代理机构的规定及集团代理机构管理办法',
        handling: '扣减代理费、清退出库，涉嫌违法的移送监管部门',
        severity: 'MID'
      },
      {
        type: '保证金管理不规范',
        symptom: '投标保证金、履约保证金超标准收取，逾期不退或未按规定支付利息',
        basis: '《招标投标法实施条例》关于投标保证金的规定及集团资金管理制度',
        handling: '限期退还本息，追究资金占用责任',
        severity: 'MID'
      },
      {
        type: '中标结果背离',
        symptom: '中标人弃标后未依法追责，合同标的、价款、质量与中标文件不一致',
        basis: '《招标投标法》第四十五条、第四十六条及实施条例相关规定',
        handling: '责令按中标文件签订合同，没收保证金并追究违约责任',
        severity: 'MID'
      },
      {
        type: '电子招投标档案缺失',
        symptom: '平台操作日志、投标文件、评标音视频未完整归档，过程不可追溯',
        basis: '《电子招标投标办法》关于数据电文与归档的规定',
        handling: '限期补全档案与日志，完善平台留痕控制',
        severity: 'LOW'
      },
      {
        type: '异议投诉处置不力',
        symptom: '异议答复超期、投诉处理未留痕、对监管处理决定未整改',
        basis: '《招标投标法实施条例》关于异议与投诉处理的规定',
        handling: '督办限期办结，纳入采购合规考核',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '规避招标与化整为零识别模型',
        logic: '按采购人、品类、项目地点与时间窗归集采购订单与合同，识别累计金额超限额但单笔拆分、采购方式异常变更',
        source: '采购系统、合同系统、招投标平台',
        hits: 13,
        amountWan: 16800
      },
      {
        name: '围标串标投标文件雷同模型',
        logic: '比对投标文件元数据、文档作者、机器码、计价软件加密锁号、错误一致性与报价明细，输出雷同度评分',
        source: '电子招投标平台、投标文件库',
        hits: 9,
        amountWan: 21400
      },
      {
        name: '评标专家异常打分模型',
        logic: '计算专家打分与评标委员会均值偏离度、打分一致性、评标时长与回避关系，识别异常评审',
        source: '评标系统、专家库、工商关联数据',
        hits: 17,
        amountWan: 2600
      },
      {
        name: '投标报价规律性模型',
        logic: '分析投标总价差率、分项报价不平衡、报价与中标率相关性及同一控制人投标记录',
        source: '招投标平台、历史中标数据库',
        hits: 11,
        amountWan: 13500
      },
      {
        name: '招标代理与保证金异常模型',
        logic: '监测代理机构收费标准、保证金账户与退还时效、代理项目中标集中度及关联关系',
        source: '司库系统、采购系统、代理机构台账',
        hits: 8,
        amountWan: 1700
      }
    ],
    templates: [
      { name: '招投标专项审计实施方案', phase: '计划', required: true },
      { name: '招标策划与采购方式核查表', phase: '现场', required: true },
      { name: '招标文件合规性审查底稿', phase: '现场', required: true },
      { name: '围标串标数据分析与取证底稿', phase: '现场', required: true },
      { name: '招投标审计报告及问题清单', phase: '报告', required: true },
      { name: '招标问题整改与线索移送跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 12, findings: 31, amountWan: 9600 },
      { year: '2023', projects: 15, findings: 38, amountWan: 13200 },
      { year: '2024', projects: 19, findings: 44, amountWan: 17800 },
      { year: '2025', projects: 21, findings: 47, amountWan: 16500 },
      { year: '2026', projects: 18, findings: 40, amountWan: 12900 }
    ],
    projects: [
      {
        id: 'sp-bid-01',
        code: 'ZX-2026-201',
        name: '华东区域年度工程施工招标专项审计',
        org: '华东建设管理有限公司',
        leader: '苏敏',
        period: '2026-02 至 2026-08',
        status: 'ONGOING',
        progress: 64,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 2310,
        rectRate: 45,
        planEnd: '2026-12-25',
        teamSize: 6,
        scope: '区域内 32 个施工标段招标策划、文件、评标与定标全过程'
      },
      {
        id: 'sp-bid-02',
        code: 'ZX-2026-202',
        name: '核心设备集中采购公开招标合规审计',
        org: '集团采购中心',
        leader: '林晓峰',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 86,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 5200,
        rectRate: 55,
        planEnd: '2026-12-18',
        teamSize: 5,
        scope: '变压器、服务器等 14 类核心设备公开招标及投标数据分析'
      },
      {
        id: 'sp-bid-03',
        code: 'ZX-2026-203',
        name: '招标代理机构执业质量与保证金专项审计',
        org: '集团审计部',
        leader: '周若彤',
        period: '2025-10 至 2026-05',
        status: 'RECTIFYING',
        progress: 90,
        riskLevel: 'MID',
        findings: 2,
        amountWan: 1140,
        rectRate: 68,
        planEnd: '2027-01-20',
        teamSize: 4,
        scope: '12 家招标代理机构近三年执业质量、收费与保证金管理'
      },
      {
        id: 'sp-bid-04',
        code: 'ZX-2026-204',
        name: '西南片区服务类采购方式专项审计',
        org: '西南城市发展有限公司',
        leader: '黄志强',
        period: '2026-06 至 2026-12',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-15',
        teamSize: 3,
        scope: '监理、造价、设计等服务类采购方式与竞争充分性'
      },
      {
        id: 'sp-bid-05',
        code: 'ZX-2026-205',
        name: '北方新能源项目招标合规回头看审计',
        org: '北方新能源有限公司',
        leader: '何嘉怡',
        period: '2025-05 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 3400,
        rectRate: 100,
        planEnd: '2026-01-10',
        teamSize: 6,
        scope: '风电与光伏项目 18 个标段招标问题整改回头看'
      },
      {
        id: 'sp-bid-06',
        code: 'ZX-2026-206',
        name: '中部电子招投标平台运行审计（暂停）',
        org: '中部数字科技有限公司',
        leader: '陈伟华',
        period: '2026-04 至 2026-10',
        status: 'SUSPENDED',
        progress: 40,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 150,
        rectRate: 10,
        planEnd: '2027-02-20',
        teamSize: 4,
        scope: '电子招投标平台日志、CA 认证、档案归档与数据接口审计'
      }
    ],
    findings: [
      {
        id: 'sf-bid-01',
        code: 'WT-2026-201',
        projectId: 'sp-bid-01',
        projectName: '华东区域年度工程施工招标专项审计',
        title: '3 个标段招标文件设置与项目无关的业绩和品牌参数，限制潜在投标人',
        basis: '《招标投标法》第十九条及实施条例关于不得以不合理条件限制排斥潜在投标人的规定',
        amountWan: 1860,
        severity: 'HIGH',
        owner: '华东建设管理有限公司招标采购部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-bid-02',
        code: 'WT-2026-202',
        projectId: 'sp-bid-01',
        projectName: '华东区域年度工程施工招标专项审计',
        title: '2 个标段评标专家抽取记录缺失，1 名专家与投标人存在关联关系未回避',
        basis: '《评标专家和评标专家库管理办法》关于随机抽取与回避的规定',
        amountWan: 450,
        severity: 'MID',
        owner: '华东建设管理有限公司招标采购部',
        dueDate: '2026-12-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-bid-03',
        code: 'WT-2026-203',
        projectId: 'sp-bid-02',
        projectName: '核心设备集中采购公开招标合规审计',
        title: '同一标段 4 家投标人投标文件机器码与计价锁号雷同，存在串通投标重大线索',
        basis: '《招标投标法》第三十二条、第五十三条及实施条例关于串通投标的规定',
        amountWan: 5200,
        severity: 'HIGH',
        owner: '集团采购中心、纪检监察部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-bid-04',
        code: 'WT-2026-204',
        projectId: 'sp-bid-03',
        projectName: '招标代理机构执业质量与保证金专项审计',
        title: '2 家代理机构超标准收取标书费，17 笔投标保证金逾期退还未计息',
        basis: '《招标投标法实施条例》及集团保证金管理规定',
        amountWan: 260,
        severity: 'MID',
        owner: '集团采购中心、财务部',
        dueDate: '2026-11-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-bid-05',
        code: 'WT-2026-205',
        projectId: 'sp-bid-03',
        projectName: '招标代理机构执业质量与保证金专项审计',
        title: '某中标人无正当理由放弃中标，代理机构未按规定没收保证金并启动备选中标人',
        basis: '《招标投标法》第四十五条及实施条例相关规定',
        amountWan: 880,
        severity: 'MID',
        owner: '集团采购中心',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-bid-06',
        code: 'WT-2026-206',
        projectId: 'sp-bid-05',
        projectName: '北方新能源项目招标合规回头看审计',
        title: '将 1 个风电塔筒标段拆分为 6 个合同发包，规避公开招标，涉及金额 3400 万元',
        basis: '《招标投标法》第四条、《必须招标的工程项目规定》',
        amountWan: 3400,
        severity: 'HIGH',
        owner: '北方新能源有限公司采购部',
        dueDate: '2026-02-28',
        status: 'CLOSED'
      },
      {
        id: 'sf-bid-07',
        code: 'WT-2026-207',
        projectId: 'sp-bid-06',
        projectName: '中部电子招投标平台运行审计（暂停）',
        title: '电子招投标平台关键操作日志保留不完整，2 个项目评标过程音视频缺失',
        basis: '《电子招标投标办法》关于日志留痕与数据电文归档的规定',
        amountWan: 150,
        severity: 'LOW',
        owner: '中部数字科技有限公司信息部',
        dueDate: '2027-02-20',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/contract',
    category: 'engineering',
    name: '合同采购审计',
    code: 'ZX-ENG-03',
    priority: 'CORE',
    tagline: '采购合同全生命周期与履约监督',
    summary:
      '覆盖采购计划、合同起草审查、签署用印、履行变更、验收付款、违约纠纷与归档全过程，核查合同管理的规范性与采购结果落地情况。重点揭示倒签合同、黑白合同、违规变更、超付预付款与违约追偿不力等问题，夯实采购与合同内控。',
    objectives: [
      '核查采购计划、预算与合同立项授权的合规性',
      '审查合同条款合法性、完整性及与采购结果的一致性',
      '检查合同签订时序、用印管理与对方主体资信',
      '核实合同履行、变更索赔、验收与付款的真实合规',
      '评价违约纠纷处置、追偿与合同档案管理水平'
    ],
    scope:
      '集团总部及所属企业 2024—2026 年签订的工程、货物、服务类采购合同，覆盖采购申请、招投标或非招标采购、合同审查、用印、履约、结算付款与纠纷处理全流程，延伸至合同相对方履约情况。',
    basis: [
      {
        name: '《中华人民共和国民法典》合同编',
        clause: '合同订立、效力、履行、变更转让、违约责任及买卖合同、建设工程合同等相关规定',
        usage: '认定合同效力、履约违约与赔偿责任'
      },
      {
        name: '《中华人民共和国招标投标法》及《中华人民共和国招标投标法实施条例》',
        clause: '中标合同应与招标文件、投标文件和中标通知书一致，不得另行订立背离实质性内容的协议',
        usage: '核查黑白合同与中标结果背离'
      },
      {
        name: '《中央企业采购管理规范》',
        clause: '采购方式、采购合同、履约验收、供应商管理与采购监督相关要求',
        usage: '作为中央企业采购与合同管理监督依据'
      },
      {
        name: '《企业内部控制应用指引第16号——合同管理》',
        clause: '合同调查、谈判、拟定、审核、签署、履行、变更、纠纷与归档的控制要求',
        usage: '评价合同全生命周期内部控制设计与运行有效性'
      },
      {
        name: '《企业内部控制应用指引第7号——采购业务》',
        clause: '请购、审批、购买、验收、付款、采购后评估等环节控制要求',
        usage: '核查采购到付款流程衔接与不相容职责分离'
      },
      {
        name: '集团《合同管理办法》《采购管理办法》《法律事务管理办法》',
        clause: '合同授权、法律审查、用印、变更审批、纠纷案件与档案管理等内部规定',
        usage: '作为内部管理问题定性与整改依据'
      }
    ],
    risks: [
      {
        area: '合同事前审查与授权',
        risk: '重大合同未经法律、财务审查或越权签署，合同对方主体资格与资信未核实',
        level: 'HIGH',
        signal: '审查流程缺失、授权委托书不全、对方存在失信被执行记录',
        programCode: 'P-01',
        alert: true,
        hits: 14,
        amountWan: 7200
      },
      {
        area: '合同签订时序',
        risk: '先履行后签约、合同倒签，以补充协议替代事前审批',
        level: 'HIGH',
        signal: '入库、验收或付款日期早于合同签订日期，签署日期集中补录',
        programCode: 'P-02',
        alert: true,
        hits: 18,
        amountWan: 4300
      },
      {
        area: '合同条款与采购结果一致性',
        risk: '合同标的、价款、质量、工期与中标文件背离，存在黑白合同',
        level: 'HIGH',
        signal: '合同金额与中标通知书不一致、补充协议改变实质性条款',
        programCode: 'P-03',
        alert: true,
        hits: 8,
        amountWan: 6800
      },
      {
        area: '对方资信与履约能力',
        risk: '对方为失信被执行人、空壳公司或关联方，履约能力不足导致违约与资金损失',
        level: 'MID',
        signal: '工商信息异常、涉诉密集、注册资本与合同规模不匹配',
        programCode: 'P-04',
        alert: false,
        hits: 12,
        amountWan: 2100
      },
      {
        area: '履行变更与索赔',
        risk: '合同变更、签证与索赔未按约审批，验收流于形式，合同外付款无依据',
        level: 'MID',
        signal: '变更金额占合同比例高、验收单与入库单不一致、索赔资料不全',
        programCode: 'P-06',
        alert: true,
        hits: 21,
        amountWan: 3600
      },
      {
        area: '付款与资金安全',
        risk: '未按合同节点付款、超付进度款，预付款长期挂账未抵扣，质保金未扣留',
        level: 'MID',
        signal: '付款比例超过合同约定、预付账款账龄超一年、质保金到期未收',
        programCode: 'P-07',
        alert: true,
        hits: 15,
        amountWan: 5200
      },
      {
        area: '违约纠纷与档案',
        risk: '违约行为未及时主张权利，诉讼仲裁时效管理缺失，合同档案不完整',
        level: 'LOW',
        signal: '违约金未收取、案件台账缺失、合同原件与附件不全',
        programCode: 'P-09',
        alert: false,
        hits: 9,
        amountWan: 900
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '合同立项与授权审批审计',
        method: '核查采购计划、预算、立项、授权委托书与合同审批流的完整性和权限匹配',
        dataSource: '合同系统、OA、ERP 采购模块',
        sample: '金额 500 万元以上合同全查，以下按 20% 抽样',
        risk: '越权签约与未经审查'
      },
      {
        code: 'P-02',
        name: '合同签订时序与倒签检查',
        method: '比对合同签订日期与采购审批、入库验收、发票及付款日期，识别先履后签',
        dataSource: '合同系统、ERP、司库系统、发票平台',
        sample: '审计期内全部采购合同按日期规则筛查',
        risk: '合同倒签与内控失效'
      },
      {
        code: 'P-03',
        name: '合同条款合规与采购结果一致性审查',
        method: '将合同文本与招标文件、投标文件、中标通知书及采购审批结果逐项比对',
        dataSource: '合同系统、招投标平台、采购档案',
        sample: '招标采购合同全量比对，非招标合同抽审',
        risk: '黑白合同与条款背离'
      },
      {
        code: 'P-04',
        name: '对方主体资格与资信核查',
        method: '核查营业执照、资质许可、授权代表、工商司法与失信信息，评估履约能力',
        dataSource: '供应商主数据、工商/司法/舆情数据',
        sample: '首次合作及重大合同对方全查',
        risk: '主体不适格与资信风险'
      },
      {
        code: 'P-05',
        name: '合同用印与文本管理检查',
        method: '核对用印申请、印章使用登记、合同版本与归档文本一致性',
        dataSource: '印章管理系统、合同档案',
        sample: '重点合同用印记录全查',
        risk: '违规用印与文本篡改'
      },
      {
        code: 'P-06',
        name: '合同履行、变更与索赔审计',
        method: '跟踪交货、工期、质量与变更签证，核查变更审批、索赔时效与履约证据',
        dataSource: '合同系统、项目管理系统、WMS、验收单',
        sample: '变更金额前 80% 合同全查',
        risk: '违规变更与履约失控'
      },
      {
        code: 'P-07',
        name: '合同付款与预付款质保金审计',
        method: '按合同付款节点复核付款、发票、验收与预付款抵扣，测算质保金与违约金',
        dataSource: '司库系统、ERP 应付、发票平台',
        sample: '付款流水全量比对合同台账',
        risk: '超付、预付挂账与资金损失'
      },
      {
        code: 'P-08',
        name: '验收与交付核对',
        method: '核对验收单、入库单、质保期与实物数量质量，必要时现场盘点',
        dataSource: 'WMS、资产台账、验收报告',
        sample: '大额货物与工程合同现场抽验',
        risk: '虚假验收与资产流失'
      },
      {
        code: 'P-09',
        name: '违约纠纷与诉讼仲裁管理审计',
        method: '检查违约通知、索赔、诉讼仲裁时效、案件台账与执行回款',
        dataSource: '法务案件系统、合同系统、司库系统',
        sample: '审计期内全部纠纷案件',
        risk: '权利丧失与追偿不力'
      },
      {
        code: 'P-10',
        name: '合同台账与档案完整性检查',
        method: '核对合同系统台账、纸质档案、电子附件与财务入账的一致性',
        dataSource: '合同系统、档案系统、财务总账',
        sample: '随机抽取 15% 合同核对档案',
        risk: '台账失真与档案缺失'
      },
      {
        code: 'P-11',
        name: '采购计划与预算执行审计',
        method: '比对采购计划、预算、合同与实际执行，分析无计划采购与预算超支',
        dataSource: '预算系统、采购系统、合同系统',
        sample: '按组织与品类全量分析',
        risk: '无预算采购与资源浪费'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '合同事前审查率',
        formula: '签署前完成法务财务审查合同数 ÷ 应审查合同数 × 100%',
        target: '100%',
        actual: '96.4%',
        unit: '%',
        weight: 15,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '合同倒签率',
        formula: '倒签合同数 ÷ 抽查合同总数 × 100%（逆向指标）',
        target: '≤2%',
        actual: '5.8%',
        unit: '%',
        weight: 12,
        score: 76.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '合同条款合规率',
        formula: '条款合规合同数 ÷ 抽查合同数 × 100%',
        target: '≥98%',
        actual: '93.2%',
        unit: '%',
        weight: 12,
        score: 85.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '中标合同一致率',
        formula: '与采购结果一致合同数 ÷ 招标采购合同数 × 100%',
        target: '100%',
        actual: '95.7%',
        unit: '%',
        weight: 13,
        score: 86.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '履约变更审批率',
        formula: '已审批变更数 ÷ 实际变更总数 × 100%',
        target: '≥95%',
        actual: '88.6%',
        unit: '%',
        weight: 12,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '付款符合合同约定率',
        formula: '符合约定付款笔数 ÷ 付款总笔数 × 100%',
        target: '≥98%',
        actual: '94.8%',
        unit: '%',
        weight: 12,
        score: 87.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '纠纷追偿到位率',
        formula: '实际收回违约金及赔偿金额 ÷ 应追偿金额 × 100%',
        target: '≥85%',
        actual: '88.0%',
        unit: '%',
        weight: 12,
        score: 84.5,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-08',
        name: '合同档案完整率',
        formula: '档案完整合同数 ÷ 抽查合同数 × 100%',
        target: '≥98%',
        actual: '91.3%',
        unit: '%',
        weight: 12,
        score: 83.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '合同倒签',
        symptom: '合同签订日期晚于实际履行、入库或付款日期，以事后补签掩盖未招标或未审批',
        basis: '《民法典》合同编关于合同订立的规定及集团合同管理办法',
        handling: '通报批评、完善事前审批，造成损失的追责赔偿',
        severity: 'HIGH'
      },
      {
        type: '黑白合同',
        symptom: '合同与招投标文件、中标通知书在价款、工期、质量等实质性内容上不一致，另签补充协议',
        basis: '《招标投标法》第四十六条及实施条例相关规定',
        handling: '以中标文件为准纠正，责令整改并追究签约责任',
        severity: 'HIGH'
      },
      {
        type: '越权签约与未经审查',
        symptom: '无授权或超越权限签署合同，重大合同未经法律、财务审查即用印',
        basis: '《企业内部控制应用指引第16号——合同管理》及集团授权管理办法',
        handling: '确认合同效力风险、补办审查，追究越权人员责任',
        severity: 'HIGH'
      },
      {
        type: '违规变更与合同外付款',
        symptom: '变更签证未按权限审批，以补充协议增加价款，无验收依据支付合同外款项',
        basis: '《民法典》合同编变更规定及集团采购、工程变更管理制度',
        handling: '核减违规付款、补办审批，涉嫌利益输送的移送线索',
        severity: 'MID'
      },
      {
        type: '预付款与质保金管理失控',
        symptom: '预付款长期挂账未抵扣，未按约定预留质保金，超进度付款',
        basis: '合同付款条款、《企业内部控制应用指引第7号——采购业务》',
        handling: '追回超付款、限期抵扣与补留质保金',
        severity: 'MID'
      },
      {
        type: '虚假验收',
        symptom: '未到货或未完工即签署验收单，验收数量质量与入库、现场不符',
        basis: '采购合同验收条款及企业内部控制应用指引第7号',
        handling: '重新验收、暂停付款，追究验收与保管责任',
        severity: 'MID'
      },
      {
        type: '违约追偿不力',
        symptom: '对方违约后未及时发函、起诉或申请仲裁，违约金、赔偿金未收回，超过诉讼时效',
        basis: '《民法典》关于违约责任与诉讼时效的规定',
        handling: '限期主张权利、完善案件台账，失职追责',
        severity: 'MID'
      },
      {
        type: '合同台账档案失真',
        symptom: '合同系统台账与纸质档案、财务入账不一致，附件缺失、版本混乱',
        basis: '《企业内部控制应用指引第16号——合同管理》归档要求',
        handling: '限期补录补档、定期对账，纳入基础管理考核',
        severity: 'LOW'
      },
      {
        type: '无预算采购',
        symptom: '采购无计划、无预算或超预算签订合同，未履行预算调整程序',
        basis: '集团全面预算管理办法及采购管理办法',
        handling: '补办预算调整、通报批评并核减相关考核',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '合同倒签识别模型',
        logic: '比对合同签订日期与采购审批、到货入库、验收、发票及首笔付款日期，识别签订晚于履约的合同',
        source: '合同系统、ERP、WMS、司库系统、发票平台',
        hits: 22,
        amountWan: 6800
      },
      {
        name: '黑白合同背离模型',
        logic: '对合同与中标通知书、招投标文件的标的、价款、工期、质量、付款条款做文本与结构化比对',
        source: '合同系统、招投标平台',
        hits: 8,
        amountWan: 7400
      },
      {
        name: '合同付款异常模型',
        logic: '校验付款节点、累计付款比例、预付款抵扣、质保金与发票匹配，识别超付和长期挂账',
        source: '司库系统、ERP、发票平台、合同台账',
        hits: 19,
        amountWan: 8900
      },
      {
        name: '合同变更频繁与拆分模型',
        logic: '统计单合同变更次数、变更金额占比、补充协议数量及同类采购拆分签约特征',
        source: '合同系统、项目管理系统',
        hits: 14,
        amountWan: 4100
      },
      {
        name: '对方资信风险预警模型',
        logic: '整合工商变更、失信被执行、涉诉、行政处罚、股权关联与历史履约评价，输出对方风险评级',
        source: '供应商主数据、工商/司法/舆情数据、履约评价库',
        hits: 11,
        amountWan: 2600
      }
    ],
    templates: [
      { name: '合同采购审计实施方案', phase: '计划', required: true },
      { name: '合同审查与授权审批核查表', phase: '现场', required: true },
      { name: '合同倒签与付款比对底稿', phase: '现场', required: true },
      { name: '合同履行变更与验收审计底稿', phase: '现场', required: true },
      { name: '合同采购审计报告（含问题清单）', phase: '报告', required: true },
      { name: '合同问题整改与追偿跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 16, findings: 42, amountWan: 11200 },
      { year: '2023', projects: 18, findings: 47, amountWan: 13800 },
      { year: '2024', projects: 22, findings: 55, amountWan: 16900 },
      { year: '2025', projects: 23, findings: 51, amountWan: 15200 },
      { year: '2026', projects: 19, findings: 43, amountWan: 11800 }
    ],
    projects: [
      {
        id: 'sp-con-01',
        code: 'ZX-2026-301',
        name: '集团本部采购合同全生命周期专项审计',
        org: '集团采购中心',
        leader: '林晓峰',
        period: '2026-02 至 2026-08',
        status: 'ONGOING',
        progress: 66,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 3080,
        rectRate: 38,
        planEnd: '2026-12-30',
        teamSize: 7,
        scope: '本部 2024 年以来工程、货物、服务类重大采购合同'
      },
      {
        id: 'sp-con-02',
        code: 'ZX-2026-302',
        name: '华东公司招标采购合同一致性审计',
        org: '华东供应链有限公司',
        leader: '苏敏',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 84,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 3100,
        rectRate: 52,
        planEnd: '2026-12-22',
        teamSize: 5,
        scope: '招标项目合同与招投标文件、中标通知书一致性'
      },
      {
        id: 'sp-con-03',
        code: 'ZX-2026-303',
        name: '华南公司合同付款与预付款专项审计',
        org: '华南建设投资有限公司',
        leader: '周若彤',
        period: '2025-11 至 2026-06',
        status: 'RECTIFYING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 2420,
        rectRate: 73,
        planEnd: '2027-01-25',
        teamSize: 6,
        scope: '合同付款、预付款抵扣、质保金与变更签证'
      },
      {
        id: 'sp-con-04',
        code: 'ZX-2026-304',
        name: '西部区域服务类合同管理审计',
        org: '西部产业发展有限公司',
        leader: '黄志强',
        period: '2026-07 至 2026-12',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-20',
        teamSize: 4,
        scope: '咨询、运维、物流等服务类合同履约与归档'
      },
      {
        id: 'sp-con-05',
        code: 'ZX-2026-305',
        name: '北方公司合同违约追偿专项审计',
        org: '北方新能源有限公司',
        leader: '何嘉怡',
        period: '2025-04 至 2025-11',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 360,
        rectRate: 100,
        planEnd: '2025-12-30',
        teamSize: 4,
        scope: '近三年违约纠纷、违约金与赔偿金追偿'
      },
      {
        id: 'sp-con-06',
        code: 'ZX-2026-306',
        name: '中部公司合同档案与台账审计（暂停）',
        org: '中部数字科技有限公司',
        leader: '陈伟华',
        period: '2026-05 至 2026-10',
        status: 'SUSPENDED',
        progress: 30,
        riskLevel: 'LOW',
        findings: 1,
        amountWan: 85,
        rectRate: 0,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '合同台账、纸质与电子档案完整性核对'
      }
    ],
    findings: [
      {
        id: 'sf-con-01',
        code: 'WT-2026-301',
        projectId: 'sp-con-01',
        projectName: '集团本部采购合同全生命周期专项审计',
        title: '11 份采购合同在货物入库或服务开始后才完成签署，最长倒签 96 天',
        basis: '《民法典》合同编及集团《合同管理办法》关于先审批后签约的规定',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '集团采购中心、相关业务部门',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-con-02',
        code: 'WT-2026-302',
        projectId: 'sp-con-01',
        projectName: '集团本部采购合同全生命周期专项审计',
        title: '3 份重大合同未经法律审查和授权审批即完成用印，合同风险条款缺失',
        basis: '《企业内部控制应用指引第16号——合同管理》及集团授权管理办法',
        amountWan: 480,
        severity: 'MID',
        owner: '集团法务合规部、采购中心',
        dueDate: '2026-12-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-con-03',
        code: 'WT-2026-303',
        projectId: 'sp-con-02',
        projectName: '华东公司招标采购合同一致性审计',
        title: '某设备采购合同另行签订补充协议，将中标总价下调后又通过变更调增，背离中标实质性内容',
        basis: '《招标投标法》第四十六条及实施条例关于不得订立背离合同实质性内容协议的规定',
        amountWan: 3100,
        severity: 'HIGH',
        owner: '华东供应链有限公司采购部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-con-04',
        code: 'WT-2026-304',
        projectId: 'sp-con-03',
        projectName: '华南公司合同付款与预付款专项审计',
        title: '5 项合同变更未履行审批即支付合同外款项 920 万元，验收资料不完整',
        basis: '集团《合同管理办法》《工程变更管理细则》及合同变更条款',
        amountWan: 920,
        severity: 'MID',
        owner: '华南建设投资有限公司工程部、财务部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-con-05',
        code: 'WT-2026-305',
        projectId: 'sp-con-03',
        projectName: '华南公司合同付款与预付款专项审计',
        title: '12 笔设备预付款合计 1500 万元挂账超过 12 个月未抵扣，供应商交货滞后',
        basis: '采购合同预付款条款及《企业内部控制应用指引第7号——采购业务》',
        amountWan: 1500,
        severity: 'MID',
        owner: '华南建设投资有限公司财务部、采购部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-con-06',
        code: 'WT-2026-306',
        projectId: 'sp-con-05',
        projectName: '北方公司合同违约追偿专项审计',
        title: '某供应商逾期交货违约金 360 万元未按合同约定收取，经审计后已追回',
        basis: '采购合同违约条款及《民法典》违约责任相关规定',
        amountWan: 360,
        severity: 'MID',
        owner: '北方新能源有限公司法务部',
        dueDate: '2026-03-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-con-07',
        code: 'WT-2026-307',
        projectId: 'sp-con-06',
        projectName: '中部公司合同档案与台账审计（暂停）',
        title: '合同系统台账与纸质档案不一致，18 份合同缺少审批单与对方资质附件',
        basis: '《企业内部控制应用指引第16号——合同管理》归档要求',
        amountWan: 85,
        severity: 'LOW',
        owner: '中部数字科技有限公司综合管理部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/supply',
    category: 'engineering',
    name: '供应商与供应链审计',
    code: 'ZX-ENG-04',
    priority: 'COMMON',
    tagline: '供应商全生命周期与供应链韧性',
    summary:
      '围绕供应商准入、寻源、关联关系、绩效评价、退出与供应链连续性开展审计，核查供应商主数据、采购集中度、利益冲突与寄售库存管理。运用工商司法数据与关系网络模型穿透隐性关联，防范围串标、商业贿赂、断供与库存积压风险。',
    objectives: [
      '核查供应商准入、资质审核与分级分类管理的有效性',
      '穿透供应商与员工、关联方之间的隐性利益关系',
      '评价寻源策略、采购集中度与单一来源采购合理性',
      '检查履约绩效评价、不合格供应商退出与黑名单执行',
      '评估关键物料供应连续性、库存协同与供应链韧性'
    ],
    scope:
      '集团及所属企业合格供应商库、供应商主数据、采购与合同履约记录、寄售与 VMI 库存、物流服务商，覆盖生产性物资、设备、工程与服务类供应商，重点延伸至前 100 大供应商及单一来源供应商。',
    basis: [
      {
        name: '《中央企业采购管理规范》',
        clause: '供应商准入、评价、分级、退出，采购集中度与供应链安全管理相关要求',
        usage: '作为中央企业供应商与供应链管理监督依据'
      },
      {
        name: '《企业内部控制应用指引第7号——采购业务》',
        clause: '供应商评估与准入、采购定价、验收、付款及供应商管理控制要求',
        usage: '评价采购与供应商管理内部控制'
      },
      {
        name: '《企业内部控制基本规范》及配套指引',
        clause: '内部环境、风险评估、控制活动、信息与沟通、内部监督五要素要求',
        usage: '评价供应商管理体系设计与运行有效性'
      },
      {
        name: '《中华人民共和国反垄断法》',
        clause: '垄断协议、滥用市场支配地位、经营者集中与横向价格协同相关规定',
        usage: '识别供应商价格同盟、分割市场与集中度过高风险'
      },
      {
        name: '《中华人民共和国反不正当竞争法》',
        clause: '商业贿赂、虚假宣传、串通投标等不正当竞争行为相关规定',
        usage: '核查供应商与采购人员利益输送、回扣与围标'
      },
      {
        name: '集团《供应商管理办法》《供应链风险管理办法》《关联交易管理办法》',
        clause: '准入评审、绩效考核、黑名单、关键物料双源与关联关系申报等内部规定',
        usage: '作为内部管理定性与整改依据'
      }
    ],
    risks: [
      {
        area: '供应商准入与资质',
        risk: '准入审查流于形式，资质证书过期、造假或超出经营范围，供应商库存在空壳企业',
        level: 'HIGH',
        signal: '资质与采购标的不匹配、工商成立时间短、注册资本认缴异常、证书可查验异常',
        programCode: 'P-01',
        alert: true,
        hits: 15,
        amountWan: 3200
      },
      {
        area: '关联关系与利益冲突',
        risk: '供应商与采购、验收、审批员工存在亲属、持股或共同投资关系未申报，存在利益输送',
        level: 'HIGH',
        signal: '联系方式、地址、银行账户、股权或任职重合，员工亲属企业中标',
        programCode: 'P-03',
        alert: true,
        hits: 9,
        amountWan: 5600
      },
      {
        area: '寻源与采购集中度',
        risk: '单一来源采购论证不足，供应商高度集中形成依赖，报价协同与价格虚高',
        level: 'HIGH',
        signal: 'CR5 集中度高、单一来源占比异常、供应商报价差率极小、份额与产能不匹配',
        programCode: 'P-02',
        alert: true,
        hits: 12,
        amountWan: 8900
      },
      {
        area: '绩效评价与退出',
        risk: '绩效评价打分趋同、结果不应用，不合格供应商未降级退出或黑名单未执行',
        level: 'MID',
        signal: '评价全部为优秀、质量逾期问题重复发生、退出后以新主体重新入库',
        programCode: 'P-05',
        alert: false,
        hits: 18,
        amountWan: 1400
      },
      {
        area: '供应链连续性',
        risk: '关键物料单一供应商、备选源不足，供应商经营异常引发断供与停产风险',
        level: 'MID',
        signal: '供应商涉诉、失信、停产或行政处罚，关键物料库存覆盖天数下降',
        programCode: 'P-06',
        alert: true,
        hits: 7,
        amountWan: 6800
      },
      {
        area: '寄售库存与结算',
        risk: '寄售/VMI 物资账实不符、呆滞积压，消耗结算与库存所有权不清',
        level: 'MID',
        signal: '寄售台账与 WMS 差异、长期未消耗物料、结算数量与领用不一致',
        programCode: 'P-07',
        alert: true,
        hits: 11,
        amountWan: 2600
      },
      {
        area: '合规与 ESG',
        risk: '供应商存在商业贿赂、环保安全处罚、劳工与数据合规问题，传导声誉与连带责任',
        level: 'LOW',
        signal: '司法舆情负面、行政处罚、环保曝光与ESG评级下调',
        programCode: 'P-08',
        alert: false,
        hits: 6,
        amountWan: 600
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '供应商准入与资质审计',
        method: '抽查准入申请、资质证书、现场考察与评审记录，联网核验工商资质与许可有效性',
        dataSource: '供应商主数据、采购系统、工商/资质查验平台',
        sample: '新准入供应商全查，存量供应商按 10% 抽审',
        risk: '不合格供应商入库'
      },
      {
        code: 'P-02',
        name: '寻源策略与采购集中度审计',
        method: '分析品类采购额、供应商份额、CR5/HHI 与单一来源占比，核查寻源方式与定价依据',
        dataSource: '采购数据仓库、合同系统、招投标平台',
        sample: '金额前 80% 品类与全部单一来源采购',
        risk: '供应依赖与价格垄断'
      },
      {
        code: 'P-03',
        name: '关联关系与利益冲突穿透',
        method: '基于股权、任职、亲属、联系方式、地址、账户与招投标关系构建网络，比对员工申报',
        dataSource: '供应商主数据、HR 员工数据、工商/司法数据、招投标平台',
        sample: '前 100 大供应商及中标异常供应商全量穿透',
        risk: '隐性关联与利益输送'
      },
      {
        code: 'P-04',
        name: '供应商主数据与分层分级审计',
        method: '检查主数据重复、关键字段缺失、分类分级与编码规则执行，核对系统与证照',
        dataSource: '供应商主数据平台、ERP',
        sample: '全量主数据质量扫描，问题记录逐条核实',
        risk: '数据失真与管理混乱'
      },
      {
        code: 'P-05',
        name: '履约绩效评价与退出机制审计',
        method: '复核质量、交付、价格、服务评价数据与打分依据，追踪降级、淘汰与黑名单执行',
        dataSource: 'SRM 系统、QMS、WMS、合同系统',
        sample: '审计期内全部绩效评价与退出记录',
        risk: '评价失效与劣币驱逐良币'
      },
      {
        code: 'P-06',
        name: '供应链连续性与风险韧性审计',
        method: '评估关键物料双源率、安全库存、供应商财务与舆情风险，演练断供替代方案',
        dataSource: 'SRM、ERP 库存、工商/司法/舆情数据',
        sample: 'A 类关键物料与高风险供应商',
        risk: '断供停产与供应链安全'
      },
      {
        code: 'P-07',
        name: '寄售库存与供应商结算审计',
        method: '核对寄售台账、WMS 库存、领用消耗与结算数量，盘点呆滞与差异物资',
        dataSource: 'WMS、ERP、供应商寄售台账',
        sample: '寄售金额前 80% 供应商与差异明细',
        risk: '账实不符与库存积压'
      },
      {
        code: 'P-08',
        name: '供应商合规、反贿赂与 ESG 审计',
        method: '筛查供应商行政处罚、司法涉诉、商业贿赂与环保安全记录，检查合规承诺与审计权条款',
        dataSource: '司法/信用/环保公开数据、供应商合规档案',
        sample: '高风险品类与前 50 大供应商',
        risk: '合规风险传导'
      },
      {
        code: 'P-09',
        name: '物流与仓储服务商审计',
        method: '核查承运商准入、运价、时效、货损理赔与仓储盘点，比对物流费用',
        dataSource: 'TMS、WMS、合同与结算系统',
        sample: '主要物流仓储服务商全查',
        risk: '物流成本与货损风险'
      },
      {
        code: 'P-10',
        name: '供应商投诉与争议处理审计',
        method: '梳理供应商投诉、质量索赔、退换货与争议解决记录，核查处理时效与公平性',
        dataSource: 'SRM 投诉台账、法务系统',
        sample: '审计期内全部投诉争议',
        risk: '供应商关系与争议损失'
      },
      {
        code: 'P-11',
        name: '供应链数字化与数据质量审计',
        method: '检查 SRM、ERP、WMS、TMS 数据贯通、主数据治理与预警模型运行效果',
        dataSource: 'SRM/ERP/WMS/TMS 数据字典与日志',
        sample: '关键接口与数据质量规则',
        risk: '系统孤岛与预警失效'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '供应商准入合规率',
        formula: '准入资料齐全合规供应商数 ÷ 新准入供应商总数 × 100%',
        target: '≥98%',
        actual: '94.1%',
        unit: '%',
        weight: 12,
        score: 86.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '供应商主数据准确率',
        formula: '关键字段准确记录数 ÷ 抽查记录数 × 100%',
        target: '≥99%',
        actual: '96.2%',
        unit: '%',
        weight: 13,
        score: 88.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '关联关系申报率',
        formula: '完成关联申报供应商数 ÷ 应申报供应商数 × 100%',
        target: '100%',
        actual: '87.6%',
        unit: '%',
        weight: 12,
        score: 78.5,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '单一来源论证率',
        formula: '完成论证审批的单一来源采购数 ÷ 单一来源采购总数 × 100%',
        target: '100%',
        actual: '91.0%',
        unit: '%',
        weight: 13,
        score: 84.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '绩效评价覆盖率',
        formula: '完成绩效评价供应商数 ÷ 应评价供应商数 × 100%',
        target: '≥95%',
        actual: '90.4%',
        unit: '%',
        weight: 12,
        score: 82.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '不合格供应商退出率',
        formula: '已退出不合格供应商数 ÷ 应退出供应商数 × 100%',
        target: '≥90%',
        actual: '76.8%',
        unit: '%',
        weight: 12,
        score: 75.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-07',
        name: '关键物料双源覆盖率',
        formula: '具备两个以上合格供应商的关键物料数 ÷ 关键物料总数 × 100%',
        target: '≥80%',
        actual: '68.5%',
        unit: '%',
        weight: 13,
        score: 72.0,
        level: 'C',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '风险预警处置率',
        formula: '按期处置预警数 ÷ 预警总数 × 100%',
        target: '≥90%',
        actual: '85.2%',
        unit: '%',
        weight: 13,
        score: 81.5,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '违规准入',
        symptom: '资质证书过期或造假、供应商经营范围与采购标的不符，现场考察与评审流于形式',
        basis: '《企业内部控制应用指引第7号——采购业务》及集团供应商管理办法',
        handling: '暂停合作、清退出库，追究准入评审责任',
        severity: 'HIGH'
      },
      {
        type: '隐性关联与利益冲突',
        symptom: '供应商由采购、验收人员亲属或关联方控制，未申报关联关系，中标价格偏高',
        basis: '《反不正当竞争法》关于商业贿赂的规定及集团关联交易、廉洁从业制度',
        handling: '撤销中标、追回损失，移交纪检监察线索',
        severity: 'HIGH'
      },
      {
        type: '采购集中与单一来源滥用',
        symptom: '关键物料长期单一来源且无论证，供应商份额集中、报价协同，缺乏竞争',
        basis: '《反垄断法》相关规定及《中央企业采购管理规范》',
        handling: '补充寻源与论证，推进双源采购，必要时开展价格调查',
        severity: 'HIGH'
      },
      {
        type: '绩效评价失效',
        symptom: '评价打分集中在优秀区间，质量、交付问题未与分级和份额挂钩',
        basis: '集团供应商管理办法关于绩效评价与分级的规定',
        handling: '重构评价指标与强制分布，结果应用于份额与准入',
        severity: 'MID'
      },
      {
        type: '应退未退',
        symptom: '供应商发生重大质量、失信或贿赂问题后未退出，黑名单以新主体重新入库',
        basis: '集团供应商黑名单与退出管理规定',
        handling: '立即清退并关联同一控制人主体，完善黑名单共享',
        severity: 'MID'
      },
      {
        type: '供应链断供风险',
        symptom: '关键物料无备选供应商，供应商财务恶化或涉诉，安全库存不足',
        basis: '集团供应链风险管理办法',
        handling: '建立备选源与安全库存，制定断供应急预案',
        severity: 'MID'
      },
      {
        type: '寄售库存账实不符',
        symptom: '寄售物资台账与 WMS 差异大，呆滞物料长期未处理，结算数量与领用不符',
        basis: '采购合同寄售条款及存货管理制度',
        handling: '组织盘点、差异调账，明确所有权与呆滞处理责任',
        severity: 'MID'
      },
      {
        type: '供应商合规风险',
        symptom: '供应商存在商业贿赂、环保安全处罚或重大诉讼，合规承诺与审计权缺失',
        basis: '《反不正当竞争法》及集团供应商合规管理要求',
        handling: '要求整改、暂停合作，完善合规条款与尽调',
        severity: 'LOW'
      },
      {
        type: '主数据质量低下',
        symptom: '供应商重复建档、银行账户与税号错误、分类编码缺失，影响结算与分析',
        basis: '集团主数据管理办法',
        handling: '开展数据清洗与唯一性治理，纳入系统强控',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '供应商与员工关联关系穿透模型',
        logic: '融合工商股权、任职、亲属关系、联系方式、地址、银行账户与员工申报数据，构建关联网络并输出利益冲突清单',
        source: 'SRM、HR、工商/司法数据、招投标平台',
        hits: 12,
        amountWan: 6300
      },
      {
        name: '供应商围串标关系网络模型',
        logic: '以共同股东、共同地址电话、投标文件雷同、保证金同源、中标轮换为边构建团伙网络',
        source: '招投标平台、工商数据、保证金流水',
        hits: 8,
        amountWan: 11200
      },
      {
        name: '采购集中度与单一来源预警模型',
        logic: '按品类计算 CR5、HHI 与单一来源占比，比对供应商产能、份额与历史价格，输出依赖风险',
        source: '采购数据仓库、合同系统',
        hits: 16,
        amountWan: 9800
      },
      {
        name: '供应商履约风险评分模型',
        logic: '综合交付准时率、质量合格率、逾期、索赔、财务、涉诉、失信与舆情生成动态风险分',
        source: 'SRM、QMS、ERP、司法舆情数据',
        hits: 27,
        amountWan: 3400
      },
      {
        name: '寄售库存账实差异与呆滞模型',
        logic: '比对寄售台账、WMS 与领用结算，按库龄、周转与消耗速度识别差异和呆滞物料',
        source: 'WMS、ERP、寄售台账',
        hits: 14,
        amountWan: 2100
      }
    ],
    templates: [
      { name: '供应商与供应链审计实施方案', phase: '计划', required: true },
      { name: '供应商准入与主数据核查底稿', phase: '现场', required: true },
      { name: '关联关系穿透分析底稿', phase: '现场', required: true },
      { name: '采购集中度与单一来源分析表', phase: '现场', required: true },
      { name: '供应链审计报告及问题清单', phase: '报告', required: true },
      { name: '供应商问题整改与退出跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 10, findings: 28, amountWan: 7600 },
      { year: '2023', projects: 13, findings: 34, amountWan: 9800 },
      { year: '2024', projects: 16, findings: 41, amountWan: 12600 },
      { year: '2025', projects: 18, findings: 45, amountWan: 13900 },
      { year: '2026', projects: 15, findings: 38, amountWan: 10500 }
    ],
    projects: [
      {
        id: 'sp-sup-01',
        code: 'ZX-2026-401',
        name: '集团核心供应商关联关系与准入专项审计',
        org: '集团采购中心',
        leader: '苏敏',
        period: '2026-02 至 2026-07',
        status: 'ONGOING',
        progress: 62,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 2400,
        rectRate: 35,
        planEnd: '2026-12-28',
        teamSize: 6,
        scope: '前 100 大供应商准入资料、关联关系与利益冲突穿透'
      },
      {
        id: 'sp-sup-02',
        code: 'ZX-2026-402',
        name: '关键物料采购集中度与单一来源审计',
        org: '集团供应链管理部',
        leader: '林晓峰',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 83,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 4200,
        rectRate: 50,
        planEnd: '2026-12-19',
        teamSize: 5,
        scope: 'A 类关键物料份额、CR5/HHI、单一来源论证与双源建设'
      },
      {
        id: 'sp-sup-03',
        code: 'ZX-2026-403',
        name: '供应商绩效评价与退出机制运行审计',
        org: '集团采购中心',
        leader: '周若彤',
        period: '2025-10 至 2026-05',
        status: 'RECTIFYING',
        progress: 90,
        riskLevel: 'MID',
        findings: 2,
        amountWan: 2450,
        rectRate: 66,
        planEnd: '2027-01-22',
        teamSize: 4,
        scope: '绩效打分、分级应用、黑名单与退出执行情况'
      },
      {
        id: 'sp-sup-04',
        code: 'ZX-2026-404',
        name: '物流仓储服务商与寄售库存审计',
        org: '华东供应链有限公司',
        leader: '何嘉怡',
        period: '2026-07 至 2026-12',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-10',
        teamSize: 4,
        scope: '承运商、仓储商准入结算及 VMI 寄售库存盘点'
      },
      {
        id: 'sp-sup-05',
        code: 'ZX-2026-405',
        name: '供应商合规与 ESG 管理专项审计',
        org: '集团法务合规部',
        leader: '黄志强',
        period: '2025-05 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'LOW',
        findings: 1,
        amountWan: 120,
        rectRate: 100,
        planEnd: '2026-01-15',
        teamSize: 3,
        scope: '供应商反贿赂、环保安全处罚与 ESG 承诺履行'
      },
      {
        id: 'sp-sup-06',
        code: 'ZX-2026-406',
        name: '华南公司寄售库存与结算审计（暂停）',
        org: '华南建设投资有限公司',
        leader: '陈伟华',
        period: '2026-04 至 2026-10',
        status: 'SUSPENDED',
        progress: 38,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 980,
        rectRate: 15,
        planEnd: '2027-02-25',
        teamSize: 5,
        scope: '钢材、电缆寄售物资账实差异与消耗结算核查'
      }
    ],
    findings: [
      {
        id: 'sf-sup-01',
        code: 'WT-2026-401',
        projectId: 'sp-sup-01',
        projectName: '集团核心供应商关联关系与准入专项审计',
        title: '3 家中标供应商由采购部员工配偶持股控制，未申报关联关系，累计中标 1680 万元',
        basis: '《反不正当竞争法》关于商业贿赂的规定及集团关联交易、廉洁从业制度',
        amountWan: 1680,
        severity: 'HIGH',
        owner: '集团纪检监察部、采购中心',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-sup-02',
        code: 'WT-2026-402',
        projectId: 'sp-sup-01',
        projectName: '集团核心供应商关联关系与准入专项审计',
        title: '2 家供应商准入资质证书系伪造，评审未联网核验即通过入库',
        basis: '《企业内部控制应用指引第7号——采购业务》及供应商准入管理办法',
        amountWan: 720,
        severity: 'MID',
        owner: '集团采购中心供应商管理部',
        dueDate: '2026-12-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-sup-03',
        code: 'WT-2026-403',
        projectId: 'sp-sup-02',
        projectName: '关键物料采购集中度与单一来源审计',
        title: '某核心芯片物料 92% 份额集中于单一代理商，单一来源采购无论证，采购价高于市场均价',
        basis: '《中央企业采购管理规范》及集团供应链风险管理办法',
        amountWan: 4200,
        severity: 'HIGH',
        owner: '集团供应链管理部、采购中心',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-sup-04',
        code: 'WT-2026-404',
        projectId: 'sp-sup-03',
        projectName: '供应商绩效评价与退出机制运行审计',
        title: '供应商绩效评价全部为优秀，11 家发生质量事故的供应商未降级或退出',
        basis: '集团《供应商管理办法》关于绩效评价与退出的规定',
        amountWan: 350,
        severity: 'MID',
        owner: '集团采购中心供应商管理部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-sup-05',
        code: 'WT-2026-405',
        projectId: 'sp-sup-03',
        projectName: '供应商绩效评价与退出机制运行审计',
        title: '6 类关键物料无备选供应商，主要供应商出现失信被执行记录后未启动应急预案',
        basis: '集团《供应链风险管理办法》关于双源与风险预警的要求',
        amountWan: 2100,
        severity: 'MID',
        owner: '集团供应链管理部',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-sup-06',
        code: 'WT-2026-406',
        projectId: 'sp-sup-05',
        projectName: '供应商合规与 ESG 管理专项审计',
        title: '1 家供应商因环保处罚被列入失信名单，未按合同约定触发合规审查与退出',
        basis: '集团供应商合规管理与合同合规条款',
        amountWan: 120,
        severity: 'LOW',
        owner: '集团法务合规部',
        dueDate: '2026-04-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-sup-07',
        code: 'WT-2026-407',
        projectId: 'sp-sup-06',
        projectName: '华南公司寄售库存与结算审计（暂停）',
        title: '寄售钢材台账与 WMS 差异 980 万元，部分领用未及时结算、呆滞物料未处理',
        basis: '寄售合同及集团存货管理制度',
        amountWan: 980,
        severity: 'MID',
        owner: '华南建设投资有限公司物资部、财务部',
        dueDate: '2027-02-25',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/treasury',
    category: 'treasury',
    name: '资金与司库审计',
    code: 'ZX-TRE-01',
    priority: 'CORE',
    tagline: '资金集中、结算融资与担保风险',
    summary:
      '围绕银行账户、资金集中、支付结算、票据、融资、担保、现金与司库系统开展审计，核查资金安全、流动性与融资成本。依托司库流水与预警模型识别体外循环、违规支付、无真实交易票据和违规担保，守住不发生重大资金风险的底线。',
    objectives: [
      '核查银行账户开立、使用、变更与撤销的合规性及资金集中水平',
      '检查资金支付授权、网银 U 盾与不相容岗位分离执行',
      '审查票据、供应链金融与融资业务的真实合规和成本合理性',
      '核查对外担保、保函等或有负债审批与反担保措施',
      '评价资金计划、流动性管理、银企对账与司库预警有效性'
    ],
    scope:
      '集团总部及境内外所属企业 2024—2026 年银行账户、司库资金池、支付结算、票据、融资、担保、理财与现金业务，覆盖集团财务公司、资金中心及主要合作银行，延伸至下属三级及以下企业。',
    basis: [
      {
        name: '《中央企业司库体系建设指导意见》',
        clause: '账户管理、资金集中、结算服务、融资统筹、票据管理、担保管控、风险预警与司库数字化相关要求',
        usage: '评价司库体系建设与资金集中管理成效'
      },
      {
        name: '《现金管理暂行条例》',
        clause: '现金使用范围、库存现金限额、不得坐支现金与现金管理监督相关规定',
        usage: '核查现金收支、备用金与库存限额'
      },
      {
        name: '《中华人民共和国票据法》',
        clause: '汇票、本票、支票的出票、背书、承兑、保证、付款及票据关系与基础关系相关规定',
        usage: '核查票据签发、贴现、背书与贸易背景真实性'
      },
      {
        name: '《支付结算办法》（银发〔1997〕393号）',
        clause: '银行账户使用、支付结算纪律、票据与结算方式相关规定',
        usage: '核查支付结算合规与银行账户管理'
      },
      {
        name: '《企业内部控制应用指引第6号——资金活动》',
        clause: '筹资、投资、资金营运、资金调度与不相容职务分离控制要求',
        usage: '评价资金活动内部控制设计与运行'
      },
      {
        name: '集团《资金管理办法》《银行账户管理办法》《票据管理办法》《对外担保管理办法》',
        clause: '账户审批、资金归集、支付联签、票据授信、融资与担保权限等内部规定',
        usage: '作为内部管理定性与整改依据'
      }
    ],
    risks: [
      {
        area: '银行账户与资金集中',
        risk: '账户未批开立、闲置账户未清理，资金归集不彻底，下属单位资金体外循环',
        level: 'HIGH',
        signal: '账外账户、账户清单与司库不一致、大额资金流向关联方或个人账户',
        programCode: 'P-01',
        alert: true,
        hits: 10,
        amountWan: 12600
      },
      {
        area: '大额支付与网银权限',
        risk: '支付审批与 U 盾、密钥分管不到位，拆分付款规避审批，存在挪用舞弊风险',
        level: 'HIGH',
        signal: '同一经办人完成录入复核、夜间或节假日大额支付、付款拆分至限额以下',
        programCode: 'P-03',
        alert: true,
        hits: 8,
        amountWan: 9800
      },
      {
        area: '票据与供应链金融',
        risk: '票据签发、贴现、背书无真实交易背景，保证金与敞口管理不规范',
        level: 'HIGH',
        signal: '票据流转链条与合同发票物流不匹配、保证金比例异常、票据到期垫付',
        programCode: 'P-05',
        alert: true,
        hits: 9,
        amountWan: 7200
      },
      {
        area: '融资与债务结构',
        risk: '融资成本偏高、期限结构错配、短贷长投，授信与提款条件管理薄弱',
        level: 'MID',
        signal: '综合融资成本高于预算基准、短期借款用于长期项目、授信闲置与挪用并存',
        programCode: 'P-06',
        alert: true,
        hits: 12,
        amountWan: 15000
      },
      {
        area: '对外担保与或有负债',
        risk: '违规对外担保、互保圈风险、反担保不足，担保余额超净资产比例',
        level: 'HIGH',
        signal: '担保未履行“三重一大”审批、被担保方失信、反担保抵押未登记',
        programCode: 'P-07',
        alert: true,
        hits: 5,
        amountWan: 8600
      },
      {
        area: '现金与备用金',
        risk: '库存现金超限额、白条抵库、备用金长期挂账、现金盘点不规范',
        level: 'MID',
        signal: '盘点差异、备用金账龄超一年、大额现金存取频繁',
        programCode: 'P-08',
        alert: false,
        hits: 14,
        amountWan: 600
      },
      {
        area: '司库数据与预警',
        risk: '司库系统与银行、ERP、票据系统数据不一致，预警规则未运行或处置不闭环',
        level: 'LOW',
        signal: '银企直连覆盖率低、预警积压、对账差异长期未处理',
        programCode: 'P-09',
        alert: false,
        hits: 7,
        amountWan: 300
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '银行账户开立变更撤销审计',
        method: '核对账户审批、开户清单、司库账户与实际银行账户，检查闲置与账外账户',
        dataSource: '司库系统、人民银行账户清单、银行对账单',
        sample: '全部账户清单与审计期内账户变动',
        risk: '账外账户与资金分散'
      },
      {
        code: 'P-02',
        name: '资金集中管理与归集审计',
        method: '测算资金归集率、账户余额与资金池上划下拨，核查归集协议与计息',
        dataSource: '司库系统、财务公司、银行流水',
        sample: '全部成员单位账户，重点检查三级以下企业',
        risk: '资金体外循环'
      },
      {
        code: 'P-03',
        name: '资金支付与网银 U 盾权限审计',
        method: '检查支付授权矩阵、U 盾与密钥分管、审批留痕，筛查拆分付款与异常时间支付',
        dataSource: '司库系统、网银日志、OA 审批',
        sample: '大额支付全量，异常规则命中笔全查',
        risk: '违规支付与挪用舞弊'
      },
      {
        code: 'P-04',
        name: '资金计划与流动性管理审计',
        method: '比对资金计划与实际收支，测算现金流缺口、备付率与债务到期分布',
        dataSource: '司库系统、预算系统、融资台账',
        sample: '月度资金计划与重大投融资支付',
        risk: '流动性风险'
      },
      {
        code: 'P-05',
        name: '票据与应收款项融资审计',
        method: '核对票据台账、合同发票物流、背书贴现与保证金，核查贸易背景真实性',
        dataSource: '票据系统、司库、ERP、发票平台',
        sample: '审计期内全部票据签发贴现，大额票据全查',
        risk: '融资性票据与票据风险'
      },
      {
        code: 'P-06',
        name: '融资与债务管理审计',
        method: '复核融资审批、授信合同、提款用途、利率费用与到期结构，对比融资成本',
        dataSource: '司库融资模块、合同系统、征信报告',
        sample: '全部存量有息负债与新增融资',
        risk: '融资成本与债务风险'
      },
      {
        code: 'P-07',
        name: '对外担保与保函审计',
        method: '核查担保审批、董事会决议、担保合同、反担保与被担保方资信，测算担保比例',
        dataSource: '担保台账、法务系统、司库、工商司法数据',
        sample: '全部对外担保与未到期保函',
        risk: '或有负债与代偿风险'
      },
      {
        code: 'P-08',
        name: '现金、备用金与银行对账审计',
        method: '监盘库存现金，抽查备用金与银行存款余额调节表，核查未达账项与对账复核',
        dataSource: '总账、出纳日记账、银行对账单',
        sample: '重点单位现金监盘与季度对账',
        risk: '现金管理不规范'
      },
      {
        code: 'P-09',
        name: '司库系统数据与预警模型审计',
        method: '检查银企直连、数据一致性、预警规则命中率与处置闭环，评价系统权限',
        dataSource: '司库系统日志、预警平台、接口监控',
        sample: '关键接口与全部预警工单',
        risk: '预警失效与数据失真'
      },
      {
        code: 'P-10',
        name: '外汇与跨境资金审计',
        method: '核查外汇收支、结售汇、跨境资金池与外债额度，检查汇率风险管理',
        dataSource: '司库外汇模块、银行水单、外汇局登记',
        sample: '跨境收支与衍生品交易全量',
        risk: '外汇合规与汇率风险'
      },
      {
        code: 'P-11',
        name: '资金理财与投资审计',
        method: '检查闲置资金理财审批、产品风险评级、到期赎回与收益入账',
        dataSource: '司库系统、投资台账、银行产品合同',
        sample: '全部理财与结构性存款',
        risk: '理财违规与资金损失'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '银行账户合规率',
        formula: '合规账户数 ÷ 账户总数 × 100%',
        target: '≥98%',
        actual: '95.6%',
        unit: '%',
        weight: 14,
        score: 87.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '资金集中度',
        formula: '集中归集资金余额 ÷ 可归集资金余额 × 100%',
        target: '≥90%',
        actual: '84.3%',
        unit: '%',
        weight: 13,
        score: 82.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-03',
        name: '大额支付合规率',
        formula: '合规大额支付笔数 ÷ 抽查大额支付笔数 × 100%',
        target: '100%',
        actual: '97.8%',
        unit: '%',
        weight: 13,
        score: 90.5,
        level: 'A',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '票据业务合规率',
        formula: '合规票据笔数 ÷ 抽查票据笔数 × 100%',
        target: '≥98%',
        actual: '92.4%',
        unit: '%',
        weight: 12,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '融资成本偏离度',
        formula: '加权平均融资成本与预算基准差值（BP，逆向指标）',
        target: '≤基准+50BP',
        actual: '+86BP',
        unit: 'BP',
        weight: 12,
        score: 78.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '担保审批合规率',
        formula: '审批合规担保笔数 ÷ 担保总笔数 × 100%',
        target: '100%',
        actual: '94.0%',
        unit: '%',
        weight: 12,
        score: 86.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-07',
        name: '银行对账及时率',
        formula: '按期完成对账账户数 ÷ 应对账账户数 × 100%',
        target: '100%',
        actual: '96.5%',
        unit: '%',
        weight: 12,
        score: 88.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '资金预警处置率',
        formula: '闭环处置预警数 ÷ 预警总数 × 100%',
        target: '≥90%',
        actual: '83.7%',
        unit: '%',
        weight: 12,
        score: 81.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '违规开立账户',
        symptom: '未经审批开立银行账户，出租出借账户，闲置账户长期未清理',
        basis: '《支付结算办法》及集团银行账户管理办法',
        handling: '限期销户、追责，纳入账户集中管理',
        severity: 'HIGH'
      },
      {
        type: '资金体外循环',
        symptom: '资金未纳入司库集中，通过关联方或个人账户周转，大额资金流向异常',
        basis: '《中央企业司库体系建设指导意见》及集团资金管理办法',
        handling: '收回资金、冻结异常账户，移送纪检线索',
        severity: 'HIGH'
      },
      {
        type: '违规支付与不相容岗位未分离',
        symptom: 'U 盾、密码、印章由一人保管，拆分付款规避联签，审批流于形式',
        basis: '《企业内部控制应用指引第6号——资金活动》',
        handling: '立即整改权限与分工，追回损失并问责',
        severity: 'HIGH'
      },
      {
        type: '无真实交易背景票据',
        symptom: '票据签发贴现缺乏合同、发票与物流支撑，利用票据套取银行信用',
        basis: '《票据法》关于票据关系与基础关系的规定',
        handling: '停止违规业务、补交贸易背景资料，追究责任',
        severity: 'HIGH'
      },
      {
        type: '违规对外担保',
        symptom: '担保未经“三重一大”或董事会审批，为高风险关联方担保且无反担保',
        basis: '集团对外担保管理办法及国资监管相关要求',
        handling: '落实反担保、压缩担保规模，追责问责',
        severity: 'HIGH'
      },
      {
        type: '融资成本失控',
        symptom: '融资方式选择不当、中间费用高、短贷长投，综合成本超预算',
        basis: '集团融资管理与预算考核制度',
        handling: '优化债务结构、集中议价，核减相关考核',
        severity: 'MID'
      },
      {
        type: '现金与备用金管理不规范',
        symptom: '白条抵库、超限额库存现金、备用金长期挂账不清',
        basis: '《现金管理暂行条例》及集团备用金管理规定',
        handling: '限期清收、规范盘点与报销',
        severity: 'MID'
      },
      {
        type: '银企对账失效',
        symptom: '银行存款余额调节表长期由出纳编制，未达账项长期挂账',
        basis: '《企业内部控制应用指引第6号——资金活动》',
        handling: '落实独立对账与复核，清理未达账项',
        severity: 'MID'
      },
      {
        type: '司库预警不闭环',
        symptom: '预警规则缺失或误报多，预警工单无人处置、无反馈',
        basis: '《中央企业司库体系建设指导意见》风险预警要求',
        handling: '优化规则与工单流程，纳入考核',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '银行账户与资金体外循环识别模型',
        logic: '将司库账户清单与人民银行账户、银行流水比对，筛查未归集账户、异常对手方与个人账户往来',
        source: '司库系统、银行流水、账户清单',
        hits: 13,
        amountWan: 14800
      },
      {
        name: '大额支付舞弊与 U 盾异常模型',
        logic: '识别拆分至审批限额以下、同一账号录入复核、非工作时间支付、U 盾异地登录等异常',
        source: '司库系统、网银日志、OA 审批',
        hits: 11,
        amountWan: 8600
      },
      {
        name: '无真实交易背景票据模型',
        logic: '将票据签发、背书、贴现与合同、发票、物流、入库数据关联，识别融资性票据闭环',
        source: '票据系统、ERP、发票平台、WMS',
        hits: 8,
        amountWan: 6900
      },
      {
        name: '担保与互保圈风险模型',
        logic: '计算担保余额/净资产、担保集中度与互保关系网络，结合被担保方失信与涉诉数据预警',
        source: '担保台账、工商司法数据、司库',
        hits: 6,
        amountWan: 9200
      },
      {
        name: '资金沉淀与理财收益模型',
        logic: '分析账户沉淀资金、存款期限结构与理财审批，测算闲置资金收益损失与高风险产品',
        source: '司库系统、投资台账',
        hits: 9,
        amountWan: 2300
      }
    ],
    templates: [
      { name: '资金与司库审计实施方案', phase: '计划', required: true },
      { name: '银行账户与资金归集核查底稿', phase: '现场', required: true },
      { name: '大额支付与网银权限测试底稿', phase: '现场', required: true },
      { name: '票据融资与担保审计底稿', phase: '现场', required: true },
      { name: '资金司库审计报告及问题清单', phase: '报告', required: true },
      { name: '资金问题整改与预警闭环跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 14, findings: 36, amountWan: 18600 },
      { year: '2023', projects: 17, findings: 43, amountWan: 22400 },
      { year: '2024', projects: 20, findings: 50, amountWan: 26800 },
      { year: '2025', projects: 22, findings: 48, amountWan: 24100 },
      { year: '2026', projects: 18, findings: 41, amountWan: 19800 }
    ],
    projects: [
      {
        id: 'sp-tre-01',
        code: 'ZX-2026-501',
        name: '集团资金集中与银行账户专项审计',
        org: '集团财务有限公司',
        leader: '陈伟华',
        period: '2026-02 至 2026-08',
        status: 'ONGOING',
        progress: 67,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 9800,
        rectRate: 40,
        planEnd: '2026-12-30',
        teamSize: 8,
        scope: '全部成员单位银行账户、资金归集与资金池运行'
      },
      {
        id: 'sp-tre-02',
        code: 'ZX-2026-502',
        name: '票据业务与供应链金融合规审计',
        org: '集团财务部',
        leader: '林晓峰',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 85,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 5300,
        rectRate: 58,
        planEnd: '2026-12-21',
        teamSize: 5,
        scope: '票据签发贴现背书、供应链凭证与保证金管理'
      },
      {
        id: 'sp-tre-03',
        code: 'ZX-2026-503',
        name: '大额支付、融资成本与担保专项审计',
        org: '集团审计部',
        leader: '周若彤',
        period: '2025-11 至 2026-06',
        status: 'RECTIFYING',
        progress: 92,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 5300,
        rectRate: 70,
        planEnd: '2027-01-28',
        teamSize: 7,
        scope: '支付权限、融资结构、对外担保与反担保'
      },
      {
        id: 'sp-tre-04',
        code: 'ZX-2026-504',
        name: '境外资金与外汇业务审计',
        org: '集团国际业务部',
        leader: '苏敏',
        period: '2026-07 至 2026-12',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-25',
        teamSize: 4,
        scope: '境外账户、跨境资金池、结售汇与汇率衍生品'
      },
      {
        id: 'sp-tre-05',
        code: 'ZX-2026-505',
        name: '对外担保与或有负债整改回头看',
        org: '集团财务部',
        leader: '黄志强',
        period: '2025-04 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 4500,
        rectRate: 100,
        planEnd: '2026-01-20',
        teamSize: 5,
        scope: '存量担保整改、反担保补登记与互保圈化解'
      },
      {
        id: 'sp-tre-06',
        code: 'ZX-2026-506',
        name: '下属企业现金与备用金管理审计（暂停）',
        org: '西南城市发展有限公司',
        leader: '何嘉怡',
        period: '2026-05 至 2026-10',
        status: 'SUSPENDED',
        progress: 33,
        riskLevel: 'LOW',
        findings: 1,
        amountWan: 85,
        rectRate: 0,
        planEnd: '2027-02-28',
        teamSize: 3,
        scope: '库存现金监盘、备用金清理与银行对账'
      }
    ],
    findings: [
      {
        id: 'sf-tre-01',
        code: 'WT-2026-501',
        projectId: 'sp-tre-01',
        projectName: '集团资金集中与银行账户专项审计',
        title: '3 家下属企业未批开立银行账户 7 个，闲置账户 12 个未清理，涉及资金 1200 万元',
        basis: '《支付结算办法》及集团银行账户管理办法',
        amountWan: 1200,
        severity: 'HIGH',
        owner: '相关成员单位财务部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-tre-02',
        code: 'WT-2026-502',
        projectId: 'sp-tre-01',
        projectName: '集团资金集中与银行账户专项审计',
        title: '2 家三级公司 8600 万元销售回款未进入司库归集账户，存在资金体外循环',
        basis: '《中央企业司库体系建设指导意见》及集团资金集中管理办法',
        amountWan: 8600,
        severity: 'MID',
        owner: '相关成员单位财务部、财务公司',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-tre-03',
        code: 'WT-2026-503',
        projectId: 'sp-tre-02',
        projectName: '票据业务与供应链金融合规审计',
        title: '14 笔银行承兑汇票贴现缺乏合同发票背景，票据闭环流转涉及 5300 万元',
        basis: '《票据法》关于票据基础关系的规定及集团票据管理办法',
        amountWan: 5300,
        severity: 'HIGH',
        owner: '集团财务部、相关成员单位',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-tre-04',
        code: 'WT-2026-504',
        projectId: 'sp-tre-03',
        projectName: '大额支付、融资成本与担保专项审计',
        title: '某子公司网银录入复核 U 盾由同一人保管，17 笔付款拆分至审批限额以下，合计 3200 万元',
        basis: '《企业内部控制应用指引第6号——资金活动》及集团支付授权制度',
        amountWan: 3200,
        severity: 'MID',
        owner: '相关子公司财务部',
        dueDate: '2026-12-31',
        status: 'OPEN'
      },
      {
        id: 'sf-tre-05',
        code: 'WT-2026-505',
        projectId: 'sp-tre-03',
        projectName: '大额支付、融资成本与担保专项审计',
        title: '新增流动资金贷款综合成本超预算基准 86BP，部分短贷用于长期项目建设',
        basis: '集团融资管理办法与年度资金预算',
        amountWan: 2100,
        severity: 'MID',
        owner: '集团财务部融资处',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-tre-06',
        code: 'WT-2026-506',
        projectId: 'sp-tre-05',
        projectName: '对外担保与或有负债整改回头看',
        title: '为关联方提供担保 4500 万元未落实反担保抵押，担保审批资料不完整，已完成补登记',
        basis: '集团对外担保管理办法及国资监管相关要求',
        amountWan: 4500,
        severity: 'MID',
        owner: '集团财务部、法务合规部',
        dueDate: '2026-03-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-tre-07',
        code: 'WT-2026-507',
        projectId: 'sp-tre-06',
        projectName: '下属企业现金与备用金管理审计（暂停）',
        title: '库存现金盘点存在白条抵库 18 万元，26 笔备用金挂账超一年未清理',
        basis: '《现金管理暂行条例》及集团备用金管理规定',
        amountWan: 85,
        severity: 'LOW',
        owner: '西南城市发展有限公司财务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/asset',
    category: 'treasury',
    name: '资产与存货审计',
    code: 'ZX-TRE-02',
    priority: 'CORE',
    tagline: '固定资产、存货与处置全链条',
    summary:
      '围绕固定资产、在建工程、存货、无形资产及资产处置出租开展审计，核查账实相符、折旧减值、评估交易与权属管理。通过盘点、WMS 与财务数据比对揭示盘亏、延迟转固、存货积压跌价和低价处置等问题，维护国有资产安全完整。',
    objectives: [
      '核查固定资产、存货、无形资产台账与实物的一致性',
      '检查在建工程竣工投用后及时转固与折旧计提',
      '评价存货收发存、库龄周转与跌价准备计提充分性',
      '审查资产处置、评估、进场交易与出租出借的合规性',
      '核查资产权属、保险、盘点制度与减值核销管理'
    ],
    scope:
      '集团及所属企业 2024—2026 年固定资产、在建工程、存货、无形资产、低值易耗品及出租出借资产，覆盖生产基地、仓库、办公楼宇与设备，延伸至 WMS、ERP 资产模块与资产处置交易平台。',
    basis: [
      {
        name: '《中华人民共和国企业国有资产法》',
        clause: '国有资产转让、资产评估、进场交易、关联交易限制与国有资产保值增值相关规定',
        usage: '认定国有资产处置、转让与出租的合规责任'
      },
      {
        name: '《企业会计准则第1号——存货》',
        clause: '存货初始计量、发出计价、期末计量与存货跌价准备相关规定',
        usage: '核查存货计价、跌价准备与成本结转'
      },
      {
        name: '《企业会计准则第4号——固定资产》',
        clause: '固定资产确认、初始计量、折旧、后续支出、处置与减值相关规定',
        usage: '核查固定资产入账、折旧、改良支出与处置损益'
      },
      {
        name: '《企业国有资产评估管理暂行办法》（国资委令第12号）',
        clause: '应当评估的经济行为、评估机构选聘、评估项目核准备案与评估结果使用要求',
        usage: '核查资产处置、增资、转让是否依规评估'
      },
      {
        name: '《企业内部控制应用指引第8号——资产管理》',
        clause: '存货、固定资产、无形资产的取得、验收、使用、维护、盘点、处置控制要求',
        usage: '评价资产管理制度与内控运行有效性'
      },
      {
        name: '集团《资产管理办法》《存货管理办法》《资产处置与评估管理办法》',
        clause: '资产分类编码、盘点、折旧、处置审批、评估与公开交易、出租招租等内部规定',
        usage: '作为内部管理定性与整改依据'
      }
    ],
    risks: [
      {
        area: '固定资产账实与折旧',
        risk: '固定资产台账与实物不符、盘亏毁损未处理，折旧政策与计提不规范',
        level: 'HIGH',
        signal: '条码缺失、长期未盘点、盘亏未核销、折旧年限与残值率异常',
        programCode: 'P-01',
        alert: true,
        hits: 16,
        amountWan: 4200
      },
      {
        area: '在建工程转固',
        risk: '工程已竣工投用但长期挂账在建工程，延迟转固、少提折旧',
        level: 'MID',
        signal: '实际投产或使用日期早于转固日期、在建工程账龄超一年',
        programCode: 'P-02',
        alert: true,
        hits: 9,
        amountWan: 5600
      },
      {
        area: '存货数量与跌价',
        risk: '存货账实差异大、呆滞积压，跌价准备计提不充分甚至未计提',
        level: 'HIGH',
        signal: '库龄超 1 年占比高、周转天数上升、市价低于成本、盘点差异率高',
        programCode: 'P-03',
        alert: true,
        hits: 21,
        amountWan: 3800
      },
      {
        area: '资产处置与评估',
        risk: '资产处置未评估、未进场公开交易，低价转让或拆分处置规避审批',
        level: 'HIGH',
        signal: '成交价低于评估值、受让方关联、处置资料缺失、未在产权交易所挂牌',
        programCode: 'P-05',
        alert: true,
        hits: 7,
        amountWan: 2900
      },
      {
        area: '资产出租与对外使用',
        risk: '闲置资产出租未公开招租，租金明显低于市场价格，租期与免租期不合理',
        level: 'MID',
        signal: '租金低于评估或周边比价、长期欠租、承租方与员工关联',
        programCode: 'P-06',
        alert: false,
        hits: 8,
        amountWan: 900
      },
      {
        area: '无形资产与权属',
        risk: '土地、房产、专利等权属证书不全，无形资产入账与摊销不规范',
        level: 'MID',
        signal: '权证未办理、土地用途与实际不符、无形资产长期未摊销',
        programCode: 'P-07',
        alert: false,
        hits: 5,
        amountWan: 700
      },
      {
        area: '盘点与系统数据',
        risk: 'WMS、ERP 与财务资产模块数据不一致，盘点流于形式、差异处理滞后',
        level: 'LOW',
        signal: '系统库存与财务数量差异、盘点表无签字、差异长期挂待处理财产损溢',
        programCode: 'P-04',
        alert: true,
        hits: 13,
        amountWan: 450
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '固定资产台账与盘点审计',
        method: '核对资产卡片、条码、财务明细账与实物，实施监盘和抽盘，检查盘盈盘亏处理',
        dataSource: '资产台账、ERP 资产模块、条码系统、盘点表',
        sample: '房屋建筑物、车辆、电子设备大额资产全查，其余抽盘 20%',
        risk: '账实不符与资产流失'
      },
      {
        code: 'P-02',
        name: '在建工程转固与折旧审计',
        method: '比对竣工验收、实际投用、决算与转固时点，复核折旧计提与利息资本化',
        dataSource: '在建工程明细账、工程档案、固定资产模块',
        sample: '在建工程余额前 80% 项目',
        risk: '延迟转固与利润失真'
      },
      {
        code: 'P-03',
        name: '存货收发存与跌价准备审计',
        method: '复核收发存明细、库龄周转、盘点差异与市价，测算跌价准备',
        dataSource: 'WMS、ERP 存货模块、采购与销售数据',
        sample: '存货金额前 80% 品类与呆滞物料全查',
        risk: '存货积压与减值不足'
      },
      {
        code: 'P-04',
        name: 'WMS/ERP 库存数据一致性审计',
        method: '比对 WMS 实物库存、ERP 数量金额账与财务总账，检查接口与盘点差异',
        dataSource: 'WMS、ERP、财务总账',
        sample: '主要仓库与关键物料',
        risk: '数据不一致与库存失控'
      },
      {
        code: 'P-05',
        name: '资产处置、评估与进场交易审计',
        method: '核查处置审批、评估报告及备案、产权交易所挂牌、竞价与价款回收',
        dataSource: '资产处置台账、评估报告、产权交易平台、司库',
        sample: '审计期内全部资产处置事项',
        risk: '低价处置与国有资产流失'
      },
      {
        code: 'P-06',
        name: '资产出租出借与对外投资审计',
        method: '检查出租审批、评估招租、合同租金、收缴与承租方关联关系',
        dataSource: '资产台账、租赁合同、司库流水、工商数据',
        sample: '全部房屋土地出租与设备出借',
        risk: '租金流失与利益输送'
      },
      {
        code: 'P-07',
        name: '无形资产与权属证书审计',
        method: '核查土地房产权属、专利商标、软件著作权及摊销减值，现场查看资产状态',
        dataSource: '权属证书、无形资产台账、法务档案',
        sample: '全部土地房产与大额无形资产',
        risk: '权属瑕疵与摊销不规范'
      },
      {
        code: 'P-08',
        name: '资产减值与盘盈盘亏处理审计',
        method: '复核减值迹象、测试假设、审批与账务处理，检查核销备查登记',
        dataSource: '财务报表、减值测试底稿、审批文件',
        sample: '重大减值与盘亏事项',
        risk: '减值不充分与账销案存缺失'
      },
      {
        code: 'P-09',
        name: '低值易耗品与办公用品审计',
        method: '检查低值易耗品领用、以旧换新与报废，抽盘办公资产',
        dataSource: 'ERP 低值易耗品台账、行政领用记录',
        sample: '重点部门与高频领用物品',
        risk: '浪费与侵占'
      },
      {
        code: 'P-10',
        name: '资产保险与安全管理审计',
        method: '检查财产险、责任险投保范围与保额，核查安全事故与理赔',
        dataSource: '保险合同、理赔台账、EHS 记录',
        sample: '主要生产基地与高价值设备',
        risk: '风险保障不足'
      },
      {
        code: 'P-11',
        name: '资产管理制度与考核审计',
        method: '评价资产分类、归口管理、盘点考核与处置授权制度执行',
        dataSource: '制度文件、考核记录、审计整改台账',
        sample: '总部及 3 家重点子企业',
        risk: '管理基础薄弱'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '固定资产账实相符率',
        formula: '盘点相符资产数 ÷ 盘点资产总数 × 100%',
        target: '≥99%',
        actual: '96.8%',
        unit: '%',
        weight: 15,
        score: 88.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '在建工程及时转固率',
        formula: '按期转固项目数 ÷ 已投用应转固项目数 × 100%',
        target: '≥90%',
        actual: '74.2%',
        unit: '%',
        weight: 12,
        score: 75.5,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-03',
        name: '存货账实相符率',
        formula: '盘点相符存货品类数 ÷ 盘点品类总数 × 100%',
        target: '≥98%',
        actual: '93.5%',
        unit: '%',
        weight: 12,
        score: 85.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '存货跌价准备计提充分率',
        formula: '已计提跌价准备金额 ÷ 测算应计提金额 × 100%',
        target: '100%',
        actual: '88.6%',
        unit: '%',
        weight: 13,
        score: 83.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-05',
        name: '资产处置评估合规率',
        formula: '依规评估进场处置笔数 ÷ 处置总笔数 × 100%',
        target: '100%',
        actual: '92.0%',
        unit: '%',
        weight: 12,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-06',
        name: '资产出租公开率',
        formula: '公开招租资产数 ÷ 出租资产总数 × 100%',
        target: '≥95%',
        actual: '87.4%',
        unit: '%',
        weight: 12,
        score: 80.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '无形资产权属完整率',
        formula: '权证齐全无形资产数 ÷ 无形资产总数 × 100%',
        target: '≥98%',
        actual: '91.2%',
        unit: '%',
        weight: 12,
        score: 84.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '资产盘点完成率',
        formula: '按期完成盘点单位数 ÷ 应盘点单位数 × 100%',
        target: '100%',
        actual: '95.6%',
        unit: '%',
        weight: 12,
        score: 89.0,
        level: 'B',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '固定资产盘亏',
        symptom: '资产台账与实物不符，盘亏、毁损未查明原因、未审批核销',
        basis: '《企业国有资产法》及《企业内部控制应用指引第8号——资产管理》',
        handling: '查明责任、赔偿或核销，完善条码与盘点控制',
        severity: 'HIGH'
      },
      {
        type: '延迟转固少提折旧',
        symptom: '在建工程已竣工验收或实际投入使用，长期挂账不转固',
        basis: '《企业会计准则第4号——固定资产》',
        handling: '限期转固并补提折旧，调整报表与考核',
        severity: 'MID'
      },
      {
        type: '存货积压与跌价不足',
        symptom: '呆滞存货长期未处理，可变现净值低于成本但未计提跌价准备',
        basis: '《企业会计准则第1号——存货》',
        handling: '补充计提跌价准备，制定去库存与处置方案',
        severity: 'HIGH'
      },
      {
        type: '违规资产处置',
        symptom: '处置未评估、未进场交易，低价转让给关联方或拆分规避审批',
        basis: '《企业国有资产法》《企业国有资产评估管理暂行办法》',
        handling: '撤销或纠正交易、追缴差价，移送责任线索',
        severity: 'HIGH'
      },
      {
        type: '资产出租不透明',
        symptom: '出租未公开招租，租金低于市场价格，租期过长且免租期不合理',
        basis: '企业国有资产交易与集团资产出租管理规定',
        handling: '重新招租或调整租金，追缴差额',
        severity: 'MID'
      },
      {
        type: '权属瑕疵',
        symptom: '土地房产未办证、权属不清或被抵押查封，无形资产权属归属不明',
        basis: '《企业国有资产法》及不动产权属登记相关规定',
        handling: '限期完善权证、解除权利限制，必要时计提减值',
        severity: 'MID'
      },
      {
        type: '账实系统不一致',
        symptom: 'WMS、ERP 与财务库存数量长期不一致，盘点差异挂账不处理',
        basis: '《企业内部控制应用指引第8号——资产管理》',
        handling: '组织对账盘点、差异调账，打通系统接口',
        severity: 'MID'
      },
      {
        type: '减值核销不规范',
        symptom: '资产减值测试依据不足，核销后未实行账销案存管理',
        basis: '企业会计准则关于资产减值与集团核销管理规定',
        handling: '补充测试与审批，建立备查台账继续追偿',
        severity: 'LOW'
      },
      {
        type: '低值易耗品浪费',
        symptom: '办公用品与低值易耗品领用无定额、以旧换新不执行，流失严重',
        basis: '集团行政资产与费用管理制度',
        handling: '推行定额领用与条码管理，通报浪费问题',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '固定资产账实差异模型',
        logic: '贯通资产卡片、条码盘点、财务明细账与现场盘点结果，按资产类别、使用部门输出盘盈盘亏清单',
        source: '资产台账、条码系统、ERP 财务模块',
        hits: 18,
        amountWan: 4600
      },
      {
        name: '在建工程延迟转固模型',
        logic: '比对竣工验收报告、实际投产日期、工程结算与转固凭证，识别长期挂账及折旧影响',
        source: '在建工程台账、工程档案、固定资产模块',
        hits: 11,
        amountWan: 6200
      },
      {
        name: '存货账实差异与呆滞跌价模型',
        logic: '结合盘点差异、库龄、周转率、收发存与市场价格，识别呆滞物料和应提未提跌价',
        source: 'WMS、ERP、采购销售与市场价格数据',
        hits: 24,
        amountWan: 4100
      },
      {
        name: '资产处置评估偏离模型',
        logic: '比对评估值、账面净值、挂牌价、成交价与受让方关联关系，识别低价处置与未进场交易',
        source: '处置台账、评估报告、产权交易平台、工商数据',
        hits: 8,
        amountWan: 3300
      },
      {
        name: '资产出租租金偏离模型',
        logic: '以评估价、周边市场租金和历史合同为基准，测算租金偏离、免租期与欠租风险',
        source: '租赁合同、评估报告、司库流水、市场比价',
        hits: 10,
        amountWan: 1100
      }
    ],
    templates: [
      { name: '资产与存货审计实施方案', phase: '计划', required: true },
      { name: '固定资产盘点与账实核对底稿', phase: '现场', required: true },
      { name: '存货监盘与跌价测试底稿', phase: '现场', required: true },
      { name: '资产处置评估与交易合规底稿', phase: '现场', required: true },
      { name: '资产存货审计报告及问题清单', phase: '报告', required: true },
      { name: '资产问题整改与盘点跟踪表', phase: '整改', required: false }
    ],
    trend: [
      { year: '2022', projects: 13, findings: 33, amountWan: 8900 },
      { year: '2023', projects: 15, findings: 39, amountWan: 10400 },
      { year: '2024', projects: 18, findings: 46, amountWan: 13200 },
      { year: '2025', projects: 20, findings: 44, amountWan: 11800 },
      { year: '2026', projects: 17, findings: 37, amountWan: 9600 }
    ],
    projects: [
      {
        id: 'sp-ast-01',
        code: 'ZX-2026-601',
        name: '集团固定资产账实与折旧专项审计',
        org: '集团资产管理部',
        leader: '黄志强',
        period: '2026-02 至 2026-08',
        status: 'ONGOING',
        progress: 65,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 5060,
        rectRate: 36,
        planEnd: '2026-12-29',
        teamSize: 7,
        scope: '总部及 6 家子企业房屋、设备、车辆等固定资产'
      },
      {
        id: 'sp-ast-02',
        code: 'ZX-2026-602',
        name: '华南基地存货与跌价准备审计',
        org: '华南建设投资有限公司',
        leader: '周若彤',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 86,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 2600,
        rectRate: 54,
        planEnd: '2026-12-20',
        teamSize: 6,
        scope: '钢材、电缆、备件等生产性存货盘点与减值测试'
      },
      {
        id: 'sp-ast-03',
        code: 'ZX-2026-603',
        name: '资产处置评估与出租合规审计',
        org: '集团资产管理部',
        leader: '林晓峰',
        period: '2025-10 至 2026-05',
        status: 'RECTIFYING',
        progress: 91,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 2230,
        rectRate: 69,
        planEnd: '2027-01-23',
        teamSize: 5,
        scope: '近三年资产处置、评估进场与房屋土地出租'
      },
      {
        id: 'sp-ast-04',
        code: 'ZX-2026-604',
        name: '西部仓库 WMS 与库存数据审计',
        org: '西部产业发展有限公司',
        leader: '何嘉怡',
        period: '2026-07 至 2026-12',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-18',
        teamSize: 4,
        scope: 'WMS、ERP 与财务库存一致性及仓库盘点'
      },
      {
        id: 'sp-ast-05',
        code: 'ZX-2026-605',
        name: '北方公司闲置资产出租整改审计',
        org: '北方新能源有限公司',
        leader: '苏敏',
        period: '2025-05 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 320,
        rectRate: 100,
        planEnd: '2026-01-12',
        teamSize: 4,
        scope: '闲置厂房、设备出租公开招租与租金追缴'
      },
      {
        id: 'sp-ast-06',
        code: 'ZX-2026-606',
        name: '中部公司无形资产权属审计（暂停）',
        org: '中部数字科技有限公司',
        leader: '陈伟华',
        period: '2026-04 至 2026-10',
        status: 'SUSPENDED',
        progress: 32,
        riskLevel: 'LOW',
        findings: 1,
        amountWan: 160,
        rectRate: 10,
        planEnd: '2027-02-26',
        teamSize: 3,
        scope: '土地房产权属、软件著作权与摊销核查'
      }
    ],
    findings: [
      {
        id: 'sf-ast-01',
        code: 'WT-2026-601',
        projectId: 'sp-ast-01',
        projectName: '集团固定资产账实与折旧专项审计',
        title: '盘点发现 23 项设备盘亏、6 项车辆账实不符，涉及原值 1860 万元未查明处理',
        basis: '《企业国有资产法》及《企业内部控制应用指引第8号——资产管理》',
        amountWan: 1860,
        severity: 'HIGH',
        owner: '集团资产管理部、相关使用部门',
        dueDate: '2027-02-28',
        status: 'OPEN'
      },
      {
        id: 'sf-ast-02',
        code: 'WT-2026-602',
        projectId: 'sp-ast-01',
        projectName: '集团固定资产账实与折旧专项审计',
        title: '2 个数据中心项目已投用 14 个月仍挂在建工程，少提折旧 3200 万元',
        basis: '《企业会计准则第4号——固定资产》',
        amountWan: 3200,
        severity: 'MID',
        owner: '集团财务部、基建管理部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ast-03',
        code: 'WT-2026-603',
        projectId: 'sp-ast-02',
        projectName: '华南基地存货与跌价准备审计',
        title: '呆滞钢材及备件 2600 万元可变现净值低于成本，未计提存货跌价准备',
        basis: '《企业会计准则第1号——存货》',
        amountWan: 2600,
        severity: 'HIGH',
        owner: '华南建设投资有限公司财务部、物资部',
        dueDate: '2027-03-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ast-04',
        code: 'WT-2026-604',
        projectId: 'sp-ast-03',
        projectName: '资产处置评估与出租合规审计',
        title: '3 台大型设备处置未评估、未进场交易，成交价低于评估值 1450 万元',
        basis: '《企业国有资产法》《企业国有资产评估管理暂行办法》',
        amountWan: 1450,
        severity: 'MID',
        owner: '集团资产管理部、相关子企业',
        dueDate: '2027-02-15',
        status: 'OPEN'
      },
      {
        id: 'sf-ast-05',
        code: 'WT-2026-605',
        projectId: 'sp-ast-03',
        projectName: '资产处置评估与出租合规审计',
        title: 'WMS 与财务存货数量差异 780 万元，出入库单据未及时传递',
        basis: '《企业内部控制应用指引第8号——资产管理》',
        amountWan: 780,
        severity: 'MID',
        owner: '集团供应链管理部、财务部',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-ast-06',
        code: 'WT-2026-606',
        projectId: 'sp-ast-05',
        projectName: '北方公司闲置资产出租整改审计',
        title: '闲置厂房未公开招租，租金低于评估价，审计后补签合同并追缴租金 320 万元',
        basis: '集团资产出租管理办法及企业国有资产交易相关规定',
        amountWan: 320,
        severity: 'MID',
        owner: '北方新能源有限公司资产管理部',
        dueDate: '2026-04-30',
        status: 'CLOSED'
      },
      {
        id: 'sf-ast-07',
        code: 'WT-2026-607',
        projectId: 'sp-ast-06',
        projectName: '中部公司无形资产权属审计（暂停）',
        title: '2 项软件著作权权属登记在关联公司名下，自研专利未及时入账并摊销',
        basis: '《企业会计准则第6号——无形资产》及集团无形资产管理办法',
        amountWan: 160,
        severity: 'LOW',
        owner: '中部数字科技有限公司法务部、财务部',
        dueDate: '2027-02-26',
        status: 'OPEN'
      }
    ]
  },
  {
    key: 'special/trade',
    category: 'treasury',
    name: '融资性贸易审计',
    code: 'ZX-TRE-03',
    priority: 'CORE',
    tagline: '虚假贸易与空转走单风险排查',
    summary:
      '对标国资发财评规〔2023〕74号“十不准”，对大宗商品及供应链贸易业务开展真实性、商业实质与信用风险审计，识别空转走单、循环交易、托盘垫资、关联交易和货权虚假。穿透合同、发票、资金、货物与物流“五流”，核查收入确认与应收减值，推动违规贸易清理和责任追究。',
    objectives: [
      '对标“十不准”排查背离主业、融资性和虚假贸易业务',
      '识别空转走单、循环购销、托盘垫资与上下游关联安排',
      '核查货权转移、仓储物流单据与货物真实存在性',
      '评价客户授信、应收款项、担保抵押与减值计提',
      '核查贸易收入总额法/净额法确认与整改追责落实'
    ],
    scope:
      '集团及所属企业 2023—2026 年大宗商品、钢材、有色金属、能源化工、供应链服务及“背靠背”贸易业务，覆盖贸易合同、发票、资金、仓储物流、客户授信与应收款项，延伸至上下游客户、仓储方与担保方。',
    basis: [
      {
        name: '《关于规范中央企业贸易管理严禁各类虚假贸易的通知》（国资发财评规〔2023〕74号）',
        clause:
          '“十不准”：不准开展背离主业、融资性、空转走单、循环交易、上下游关联、无实质货权、违规垫资等虚假贸易业务',
        usage: '作为虚假贸易认定、业务清理与责任追究的核心依据'
      },
      {
        name: '《关于进一步排查中央企业融资性贸易业务风险的通知》',
        clause: '融资性贸易排查范围、风险处置、台账管理、整改报告与责任追究相关要求',
        usage: '指导融资性贸易风险排查与存量业务化解'
      },
      {
        name: '《企业会计准则第14号——收入》',
        clause: '主要责任人与代理人判断、控制权转移、总额法与净额法收入确认相关规定',
        usage: '核查贸易业务收入确认是否虚增规模'
      },
      {
        name: '《中华人民共和国民法典》合同编',
        clause: '买卖合同、保证合同、担保物权、虚假意思表示无效与违约责任相关规定',
        usage: '认定贸易合同效力、担保与追偿权利'
      },
      {
        name: '《中央企业违规经营投资责任追究实施办法（试行）》（国资委令第37号）',
        clause: '购销管理、资金管理、担保与风险管理等领域违规经营投资责任追究情形',
        usage: '对违规贸易造成损失的责任认定与追责'
      },
      {
        name: '集团《贸易业务管理办法》《客户信用管理办法》《存货与货权管理办法》',
        clause: '贸易业务准入、审批、授信、货权控制、物流监管、止损与退出等内部规定',
        usage: '作为内部管理定性与整改依据'
      }
    ],
    risks: [
      {
        area: '空转走单与循环交易',
        risk: '无商业实质的“走单、走票、不走货”循环贸易，合同发票资金闭环但货物不动',
        level: 'HIGH',
        signal: '同日或短期内在关联主体间循环购销、合同条款雷同、无物流轨迹与仓储凭证',
        programCode: 'P-01',
        alert: true,
        hits: 8,
        amountWan: 26000
      },
      {
        area: '融资性托盘与垫资',
        risk: '以贸易为名行融资之实，先行垫付货款或保证金，承担下游信用与价格风险',
        level: 'HIGH',
        signal: '预付比例高、账期长、固定收益或固定差价、不承担货权与价格风险',
        programCode: 'P-02',
        alert: true,
        hits: 11,
        amountWan: 18000
      },
      {
        area: '上下游关联与客户信用',
        risk: '上下游均为同一实际控制人或关联方，客户授信不足、集中度高，交易不具独立性',
        level: 'HIGH',
        signal: '上下游股权、地址、电话、账户或担保关联，客户新成立即大额交易',
        programCode: 'P-03',
        alert: true,
        hits: 13,
        amountWan: 15000
      },
      {
        area: '货权与仓储物流',
        risk: '仓单虚假或重复质押、仓储方为关联方、货物不存在或未实际转移',
        level: 'HIGH',
        signal: '仓单格式异常、无入库验收与盘点记录、物流单据缺失、仓储费由第三方代付',
        programCode: 'P-04',
        alert: true,
        hits: 9,
        amountWan: 9600
      },
      {
        area: '收入确认与总额净额',
        risk: '不承担存货、价格与信用风险仍按总额法确认收入，虚增贸易规模',
        level: 'MID',
        signal: '“背靠背”条款、固定毛利、资金过票、控制权未转移',
        programCode: 'P-05',
        alert: true,
        hits: 7,
        amountWan: 12000
      },
      {
        area: '应收款项与担保',
        risk: '贸易应收款逾期、坏账准备不足，担保抵押无效或不足值，追偿困难',
        level: 'MID',
        signal: '应收账龄拉长、逾期客户集中、抵押未登记、担保方无代偿能力',
        programCode: 'P-06',
        alert: true,
        hits: 10,
        amountWan: 8800
      },
      {
        area: '制度执行与追责',
        risk: '贸易业务未经审批、超授信经营，问题整改与责任追究不到位',
        level: 'MID',
        signal: '先做后批、授信被规避、整改报告与实际处置不一致',
        programCode: 'P-07',
        alert: false,
        hits: 6,
        amountWan: 1200
      }
    ],
    programs: [
      {
        code: 'P-01',
        name: '贸易业务真实性与“十不准”对标审计',
        method: '逐笔对照“十不准”建立筛查矩阵，核查商业实质、主业匹配与交易合理性',
        dataSource: '贸易合同、ERP、客商主数据、业务台账',
        sample: '审计期内全部大宗贸易与供应链业务，大额全查',
        risk: '虚假贸易与违规融资'
      },
      {
        code: 'P-02',
        name: '融资性贸易与托盘垫资识别',
        method: '分析预付应收占款、固定收益、账期与担保安排，判断是否构成融资性贸易',
        dataSource: '司库流水、合同、发票、客户授信',
        sample: '预付及应收余额前 80% 业务',
        risk: '垫资损失与信用风险'
      },
      {
        code: 'P-03',
        name: '上下游关联关系与客户授信审计',
        method: '穿透上下游股权、人员、地址、账户与担保关系，复核授信额度与审批',
        dataSource: '工商/司法数据、SRM、授信系统、司库',
        sample: '前 50 大客户及全部新增大额客户',
        risk: '关联交易与客户信用风险'
      },
      {
        code: 'P-04',
        name: '货权、仓储与物流单据核查',
        method: '核对仓单、入库单、提单、物流轨迹、仓储合同与实地盘点，核验仓单唯一性',
        dataSource: 'WMS、TMS、仓储方、港口与物流公司',
        sample: '大额库存与第三方监管仓全查',
        risk: '虚假货权与货物灭失'
      },
      {
        code: 'P-05',
        name: '收入确认与总额净额法审计',
        method: '依据控制权转移与主要责任人/代理人判断，复核总额法、净额法适用',
        dataSource: '财务总账、合同条款、物流与验收单据',
        sample: '收入金额前 30% 贸易合同',
        risk: '收入虚增与会计错报'
      },
      {
        code: 'P-06',
        name: '应收款项、担保抵押与减值审计',
        method: '账龄分析、函证与逾期催收检查，复核担保抵押有效性及坏账准备',
        dataSource: '应收明细账、司库、担保台账、征信',
        sample: '逾期及大额应收全查',
        risk: '坏账与代偿损失'
      },
      {
        code: 'P-07',
        name: '贸易合同与资金流水穿透',
        method: '将合同、发票、资金、货物单据交叉比对，追踪资金最终去向与回流',
        dataSource: '司库流水、发票平台、合同系统',
        sample: '模型预警交易与异常资金往来',
        risk: '资金闭环与挪用'
      },
      {
        code: 'P-08',
        name: '贸易业务审批与授权审计',
        method: '检查贸易准入、单笔审批、授信占用与“三重一大”决策执行',
        dataSource: 'OA 审批、授权矩阵、贸易管理制度',
        sample: '审计期内全部审批记录抽查',
        risk: '越权经营与内控失效'
      },
      {
        code: 'P-09',
        name: '大宗商品价格与套期保值审计',
        method: '比对采购销售定价机制、点价记录与套保头寸，核查投机敞口',
        dataSource: '交易系统、行情数据、期货台账',
        sample: '大宗品类与衍生品业务',
        risk: '价格波动与投机风险'
      },
      {
        code: 'P-10',
        name: '贸易业务整改与责任追究跟踪',
        method: '跟踪虚假贸易清理、款项追回、资产保全与追责处理，核验整改证据',
        dataSource: '整改台账、法务案件、纪检处理文书',
        sample: '已认定问题与存量风险业务',
        risk: '整改悬空与追责不到位'
      },
      {
        code: 'P-11',
        name: '贸易数字化风控与预警模型审计',
        method: '评价贸易风控系统规则、客商画像、预警处置与数据质量',
        dataSource: '贸易风控平台、数据仓库、预警工单',
        sample: '关键规则与全部高风险预警',
        risk: '风控失效'
      }
    ],
    indicators: [
      {
        code: 'I-01',
        name: '贸易业务合规率',
        formula: '对标“十不准”合规业务笔数 ÷ 抽查贸易业务笔数 × 100%',
        target: '100%',
        actual: '88.6%',
        unit: '%',
        weight: 12,
        score: 82.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-02',
        name: '虚假贸易线索查实率',
        formula: '查实虚假贸易线索数 ÷ 移交线索数 × 100%',
        target: '≥70%',
        actual: '71.4%',
        unit: '%',
        weight: 13,
        score: 85.0,
        level: 'B',
        trend: 'FLAT'
      },
      {
        code: 'I-03',
        name: '上下游关联识别率',
        formula: '已识别关联交易笔数 ÷ 应识别笔数 × 100%',
        target: '100%',
        actual: '90.2%',
        unit: '%',
        weight: 12,
        score: 83.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-04',
        name: '货权单据完整率',
        formula: '货权单据完整业务数 ÷ 抽查业务数 × 100%',
        target: '≥98%',
        actual: '91.8%',
        unit: '%',
        weight: 13,
        score: 84.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-05',
        name: '贸易应收逾期率',
        formula: '逾期应收余额 ÷ 贸易应收余额 × 100%（逆向指标）',
        target: '≤3%',
        actual: '7.6%',
        unit: '%',
        weight: 12,
        score: 74.0,
        level: 'C',
        trend: 'DOWN'
      },
      {
        code: 'I-06',
        name: '客户授信覆盖率',
        formula: '已授信客户交易额 ÷ 贸易交易总额 × 100%',
        target: '100%',
        actual: '93.4%',
        unit: '%',
        weight: 12,
        score: 86.0,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-07',
        name: '贸易收入确认准确率',
        formula: '确认方法正确合同数 ÷ 抽查合同数 × 100%',
        target: '≥98%',
        actual: '94.7%',
        unit: '%',
        weight: 13,
        score: 87.5,
        level: 'B',
        trend: 'UP'
      },
      {
        code: 'I-08',
        name: '问题整改追责完成率',
        formula: '完成整改追责问题数 ÷ 应整改问题数 × 100%',
        target: '≥90%',
        actual: '79.3%',
        unit: '%',
        weight: 13,
        score: 78.0,
        level: 'C',
        trend: 'UP'
      }
    ],
    questions: [
      {
        type: '空转走单虚假贸易',
        symptom: '合同、发票、资金闭环但货物未实际移动，循环购销、同日签单、单据雷同',
        basis: '国资发财评规〔2023〕74号“十不准”及融资性贸易风险排查要求',
        handling: '立即停止业务、清理存量、追回资金，追责问责并移送线索',
        severity: 'HIGH'
      },
      {
        type: '融资性托盘垫资',
        symptom: '以贸易形式垫付资金，收取固定收益，不承担货权、价格与信用风险',
        basis: '国资发财评规〔2023〕74号关于严禁融资性贸易的规定',
        handling: '认定为融资性业务并压缩退出，落实担保与资产保全',
        severity: 'HIGH'
      },
      {
        type: '上下游关联交易',
        symptom: '上下游受同一控制，交易缺乏商业实质，通过关联方转移资金或利润',
        basis: '“十不准”关于严禁关联方虚假交易的规定及集团关联交易制度',
        handling: '穿透核查、合并风险敞口，规范关联交易审批',
        severity: 'HIGH'
      },
      {
        type: '货权虚假',
        symptom: '仓单虚假或重复质押，仓储方与客户关联，无物流和盘点记录',
        basis: '民法典担保物权与仓储合同规定、集团货权管理办法',
        handling: '查封货物、追究仓储与监管责任，报案处理',
        severity: 'HIGH'
      },
      {
        type: '收入虚增',
        symptom: '不承担主要风险仍按总额法确认收入，贸易规模与实际控制权不符',
        basis: '《企业会计准则第14号——收入》主要责任人与代理人判断',
        handling: '调整为净额法并追溯重述，完善会计判断底稿',
        severity: 'MID'
      },
      {
        type: '应收逾期与减值不足',
        symptom: '贸易应收款长期逾期，坏账准备计提不足，担保抵押未登记或不足值',
        basis: '企业会计准则金融工具减值及集团信用管理制度',
        handling: '补充减值、加强催收与资产保全，追究授信责任',
        severity: 'MID'
      },
      {
        type: '违规审批与超授信',
        symptom: '贸易业务先做后批、拆分规避授信，未经“三重一大”决策',
        basis: '集团贸易业务管理办法、授权管理办法及国资委令第37号',
        handling: '纠正审批、冻结额度，依规追责',
        severity: 'MID'
      },
      {
        type: '整改追责不到位',
        symptom: '虚假贸易问题整改报告流于形式，款项未追回、责任未追究',
        basis: '融资性贸易风险排查通知及违规经营投资责任追究办法',
        handling: '挂牌督办、限期清零，纳入经营业绩考核',
        severity: 'MID'
      },
      {
        type: '风控预警失效',
        symptom: '贸易风控模型规则缺失，预警未处置，客商数据与工商司法数据不连通',
        basis: '集团全面风险管理与数字化风控要求',
        handling: '重建规则库与预警闭环，强化系统硬控',
        severity: 'LOW'
      }
    ],
    models: [
      {
        name: '融资性贸易“空转走单”特征模型',
        logic: '识别合同发票资金流闭环、货物不动、同日或短期循环签单、条款雷同与固定收益特征，输出虚假贸易评分',
        source: '合同系统、发票平台、司库流水、WMS/TMS',
        hits: 10,
        amountWan: 31000
      },
      {
        name: '上下游关联关系穿透模型',
        logic: '基于工商股权、人员、地址、电话、账户、担保与历史交易构建上下游关联网络',
        source: '工商/司法数据、SRM、司库、担保台账',
        hits: 15,
        amountWan: 17000
      },
      {
        name: '托盘垫资与信用风险模型',
        logic: '测算预付应收占款、账期、固定差价、保证金比例与客户逾期，评估融资性敞口',
        source: 'ERP、司库、授信系统、发票数据',
        hits: 12,
        amountWan: 20000
      },
      {
        name: '货权虚假与仓储异常模型',
        logic: '核验仓单唯一性、仓储方关联关系、物流轨迹、盘点记录与仓单质押登记，识别重复质押',
        source: 'WMS、TMS、仓储监管方、动产融资登记平台',
        hits: 9,
        amountWan: 10500
      },
      {
        name: '总额法收入虚增模型',
        logic: '依据“背靠背”条款、风险承担、定价权与信用风险，判断主要责任人/代理人并测算收入虚增',
        source: '合同文本、财务总账、物流验收单据',
        hits: 8,
        amountWan: 13200
      }
    ],
    templates: [
      { name: '融资性贸易专项审计实施方案', phase: '计划', required: true },
      { name: '“十不准”对标核查矩阵', phase: '现场', required: true },
      { name: '贸易五流穿透与资金流向底稿', phase: '现场', required: true },
      { name: '货权仓储与应收款项核查底稿', phase: '现场', required: true },
      { name: '融资性贸易审计报告及问题清单', phase: '报告', required: true },
      { name: '虚假贸易清理与追责整改跟踪表', phase: '整改', required: true }
    ],
    trend: [
      { year: '2022', projects: 9, findings: 24, amountWan: 21000 },
      { year: '2023', projects: 12, findings: 33, amountWan: 28600 },
      { year: '2024', projects: 15, findings: 42, amountWan: 35400 },
      { year: '2025', projects: 16, findings: 39, amountWan: 30200 },
      { year: '2026', projects: 13, findings: 34, amountWan: 24800 }
    ],
    projects: [
      {
        id: 'sp-trd-01',
        code: 'ZX-2026-701',
        name: '大宗商品贸易真实性与“十不准”专项审计',
        org: '集团供应链管理部',
        leader: '苏敏',
        period: '2026-02 至 2026-08',
        status: 'ONGOING',
        progress: 63,
        riskLevel: 'HIGH',
        findings: 2,
        amountWan: 19200,
        rectRate: 33,
        planEnd: '2026-12-31',
        teamSize: 9,
        scope: '钢材、有色、能源化工品类贸易业务真实性与商业实质核查'
      },
      {
        id: 'sp-trd-02',
        code: 'ZX-2026-702',
        name: '托盘贸易与垫资业务风险审计',
        org: '集团财务部',
        leader: '陈伟华',
        period: '2026-03 至 2026-09',
        status: 'REPORTING',
        progress: 84,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 9800,
        rectRate: 48,
        planEnd: '2026-12-22',
        teamSize: 6,
        scope: '预付垫资、固定收益类贸易及客户授信执行'
      },
      {
        id: 'sp-trd-03',
        code: 'ZX-2026-703',
        name: '货权仓储与应收款项专项审计',
        org: '集团审计部',
        leader: '周若彤',
        period: '2025-11 至 2026-06',
        status: 'RECTIFYING',
        progress: 90,
        riskLevel: 'HIGH',
        findings: 3,
        amountWan: 4760,
        rectRate: 65,
        planEnd: '2027-02-10',
        teamSize: 7,
        scope: '第三方仓库、仓单质押、贸易应收与减值'
      },
      {
        id: 'sp-trd-04',
        code: 'ZX-2026-704',
        name: '供应链服务贸易收入确认审计',
        org: '集团财务部',
        leader: '林晓峰',
        period: '2026-07 至 2026-12',
        status: 'PLANNED',
        progress: 0,
        riskLevel: 'MID',
        findings: 0,
        amountWan: 0,
        rectRate: 0,
        planEnd: '2027-03-30',
        teamSize: 4,
        scope: '总额法/净额法适用与贸易收入截止测试'
      },
      {
        id: 'sp-trd-05',
        code: 'ZX-2026-705',
        name: '融资性贸易存量业务整改回头看',
        org: '集团法务合规部',
        leader: '黄志强',
        period: '2025-04 至 2025-12',
        status: 'CLOSED',
        progress: 100,
        riskLevel: 'HIGH',
        findings: 1,
        amountWan: 4200,
        rectRate: 100,
        planEnd: '2026-01-25',
        teamSize: 6,
        scope: '已认定融资性贸易清理、款项追回与责任追究'
      },
      {
        id: 'sp-trd-06',
        code: 'ZX-2026-706',
        name: '华南公司贸易应收与担保审计（暂停）',
        org: '华南建设投资有限公司',
        leader: '何嘉怡',
        period: '2026-04 至 2026-10',
        status: 'SUSPENDED',
        progress: 36,
        riskLevel: 'MID',
        findings: 1,
        amountWan: 2600,
        rectRate: 20,
        planEnd: '2027-02-28',
        teamSize: 5,
        scope: '贸易应收逾期、抵押担保与诉讼保全'
      }
    ],
    findings: [
      {
        id: 'sf-trd-01',
        code: 'WT-2026-701',
        projectId: 'sp-trd-01',
        projectName: '大宗商品贸易真实性与“十不准”专项审计',
        title: '8 笔钢材贸易在关联企业间同日循环购销，无实际物流与仓储转移，涉及金额 12800 万元',
        basis: '国资发财评规〔2023〕74号“十不准”关于严禁空转走单、循环交易的规定',
        amountWan: 12800,
        severity: 'HIGH',
        owner: '集团供应链管理部、相关子企业',
        dueDate: '2027-03-31',
        status: 'OPEN'
      },
      {
        id: 'sf-trd-02',
        code: 'WT-2026-702',
        projectId: 'sp-trd-01',
        projectName: '大宗商品贸易真实性与“十不准”专项审计',
        title: '某贸易业务上下游均由同一实际控制人控制，合同约定固定差价且不承担货权风险，涉及 6400 万元',
        basis: '国资发财评规〔2023〕74号关于严禁上下游关联虚假交易的规定',
        amountWan: 6400,
        severity: 'MID',
        owner: '集团供应链管理部、法务合规部',
        dueDate: '2027-02-28',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-trd-03',
        code: 'WT-2026-703',
        projectId: 'sp-trd-02',
        projectName: '托盘贸易与垫资业务风险审计',
        title: '以托盘采购名义向客户垫付货款 9800 万元，约定固定资金收益，客户已逾期未回购',
        basis: '国资发财评规〔2023〕74号关于严禁融资性贸易的规定',
        amountWan: 9800,
        severity: 'HIGH',
        owner: '集团财务部、相关子企业',
        dueDate: '2027-03-15',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-trd-04',
        code: 'WT-2026-704',
        projectId: 'sp-trd-03',
        projectName: '货权仓储与应收款项专项审计',
        title: '第三方仓库 3 笔仓单对应货物不存在，仓储方为客户关联企业，涉及货值 3200 万元',
        basis: '民法典仓储合同与担保物权规定、集团货权管理办法',
        amountWan: 3200,
        severity: 'MID',
        owner: '集团审计部、法务合规部',
        dueDate: '2027-02-10',
        status: 'OPEN'
      },
      {
        id: 'sf-trd-05',
        code: 'WT-2026-705',
        projectId: 'sp-trd-03',
        projectName: '货权仓储与应收款项专项审计',
        title: '12 家新增贸易客户未完成尽职调查与授信审批即开展大额交易，授信占用超额度 1500 万元',
        basis: '集团《客户信用管理办法》及贸易业务审批制度',
        amountWan: 1500,
        severity: 'MID',
        owner: '集团供应链管理部信用管理处',
        dueDate: '2027-01-31',
        status: 'RECTIFYING'
      },
      {
        id: 'sf-trd-08',
        code: 'WT-2026-708',
        projectId: 'sp-trd-03',
        projectName: '货权仓储与应收款项专项审计',
        title: '部分贸易业务归档资料缺少物流签收单与到货验收记录，贸易台账登记不及时',
        basis: '集团贸易业务档案管理与货权控制相关要求',
        amountWan: 60,
        severity: 'LOW',
        owner: '集团供应链管理部',
        dueDate: '2027-01-31',
        status: 'OPEN'
      },
      {
        id: 'sf-trd-06',
        code: 'WT-2026-706',
        projectId: 'sp-trd-05',
        projectName: '融资性贸易存量业务整改回头看',
        title: '已认定融资性贸易 4200 万元完成资金追回与责任追究，相关人员被问责',
        basis: '国资委令第37号违规经营投资责任追究办法及整改要求',
        amountWan: 4200,
        severity: 'HIGH',
        owner: '集团法务合规部、纪检监察部',
        dueDate: '2026-03-31',
        status: 'CLOSED'
      },
      {
        id: 'sf-trd-07',
        code: 'WT-2026-707',
        projectId: 'sp-trd-06',
        projectName: '华南公司贸易应收与担保审计（暂停）',
        title: '贸易应收款 2600 万元逾期超 180 天，担保抵押未办理登记，坏账准备计提不足',
        basis: '企业会计准则金融工具减值规定及集团信用管理制度',
        amountWan: 2600,
        severity: 'MID',
        owner: '华南建设投资有限公司财务部、法务部',
        dueDate: '2027-02-28',
        status: 'OPEN'
      }
    ]
  }
];
