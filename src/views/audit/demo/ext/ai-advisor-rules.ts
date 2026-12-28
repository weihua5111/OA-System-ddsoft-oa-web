/**
 * 20261227-chenweihua：L3 无预设页面的确定性兜底画像规则（ai-advisor-rules）。
 *
 * 用途：PageAiAdvice 对没有 PAGE_ADVICE 静态预设的页面（约 161 页），按
 * 「导航分组（nav.ts AUDIT_NAV_ALL）→ 路径前缀 → 页面标题」生成可审计的审计作业画像，
 * 输出解读方向 / 风险模板 / 证据清单 / 草稿提纲 / 整改建议。
 *
 * 口径约束（方案 §2.5 / §5）：
 * 1. 本文件只产出确定性的定性画像与核验清单，不读取、不伪造任何实时数字；
 *    实时数字由 ai/productivity 引擎从专用演示内存库或页面快照计算；
 * 2. 详情页 / 编辑器 / 移动端预览 / 外链与 iframe 跳转页可配置豁免（EXEMPT_KEYS + 旧路由外链派生）；
 * 3. 本模块为纯数据 + 纯函数，不依赖 Vue，可被 esbuild 打包进 Node 断言。
 */
import { AUDIT_LEGACY_REDIRECTS, AUDIT_NAV_ALL } from '../../nav';
import type { DraftSection, EvidenceCheckItem, ProductivityRiskLevel } from '../../ai/productivity/types';

// ---------------- 类型 ----------------

export interface AdvisorRiskTemplate {
  level: ProductivityRiskLevel;
  title: string;
  evidence: string;
  suggestion: string;
}

export interface AdvisorProfile {
  profileId: string;
  /** 业务域名称（展示用） */
  domain: string;
  /** 一句话定位 */
  positioning: string;
  /** 定性解读方向（无实时数字时展示，措辞明确为画像而非实测） */
  interpretation: string[];
  /** 风险识别模板（evidence 为核验方向，不是实测结论） */
  riskTemplates: AdvisorRiskTemplate[];
  /** 证据核验清单模板 */
  evidence: EvidenceCheckItem[];
  /** 草稿提纲模板 */
  outline: DraftSection[];
  /** 整改跟踪建议模板 */
  remediation: string[];
  /** 画像依据的数据来源说明 */
  dataSources: string[];
}

export interface AdvisorNavMeta {
  title: string;
  group: string;
  path: string;
}

// ---------------- 小工具 ----------------

function ev(item: string, source: string, status: EvidenceCheckItem['status'] = 'MISSING'): EvidenceCheckItem {
  return { item, status, source };
}

function sec(heading: string, ...points: string[]): DraftSection {
  return { heading, points };
}

// 用 rest 元组承载 4 个位置参数，避免 max-params 限制（参数语义仍为 level/title/evidence/suggestion）
function risk(...args: [ProductivityRiskLevel, string, string, string]): AdvisorRiskTemplate {
  const [level, title, evidence, suggestion] = args;
  return { level, title, evidence, suggestion };
}

/** 通用证据清单：任何审计页面都应具备的基础证据 */
function genericEvidence(domain: string): EvidenceCheckItem[] {
  return [
    ev(`${domain}业务台账/清单与筛选条件（含导出时间与口径）`, '页面主数据表格 / 专用演示内存库', 'PARTIAL'),
    ev('审计依据：制度、准则、监管要求与手册条目', '制度库 / 法规库 / 内控手册', 'MISSING'),
    ev('抽样方案、样本量与样本清单', '审计方案 / 抽样计算器', 'MISSING'),
    ev('审计底稿、取证单与附件索引', '底稿库 / 证据台账', 'MISSING'),
    ev('问题定性依据、责任单位与整改期限', '问题/发现台账', 'MISSING'),
    ev('整改佐证材料、验收与销号记录', '整改跟踪模块', 'MISSING')
  ];
}

/** 通用草稿提纲 */
function genericOutline(domain: string, focus: string): DraftSection[] {
  return [
    sec('一、审计概况', `审计对象与期间、${domain}范围与方法、样本与数据来源`, '审计组组成与实施过程'),
    sec('二、总体评价', `围绕「${focus}」的总体结论`, '主要成效与管理现状（基于已采集数据）'),
    sec('三、发现的主要问题与风险', '按风险等级列示问题、事实、金额/影响与定性依据', '典型案例与穿透分析'),
    sec('四、原因分析与责任认定', '制度、流程、系统与执行层面原因', '直接责任 / 主管责任 / 领导责任建议'),
    sec('五、整改建议与跟踪安排', '整改措施、责任单位、期限与验收标准', '销号证据要求与回头看安排'),
    sec('六、附件与证据索引', '底稿、证据清单、数据表与导出文件')
  ];
}

function genericRemediation(domain: string): string[] {
  return [
    `建立${domain}问题台账与整改台账的一一对应关系，明确责任单位、责任人与整改期限，避免问题与整改两张皮。`,
    '对逾期未整改、整改中反复的事项升级督办，必要时按督办分级规则发函并抄送分管领导。',
    '整改完成须提交可验证的佐证材料（制度修订、系统配置、凭证/单据、培训记录等），经复测后再销号，防止纸面整改。',
    '对共性问题推动制度与控制修订，并将整改结果纳入下一年度审计计划与风险评估。'
  ];
}

interface ProfileConfig {
  id: string;
  domain: string;
  positioning: string;
  interpretation: string[];
  risks?: AdvisorRiskTemplate[];
  evidence?: EvidenceCheckItem[];
  outline?: DraftSection[];
  remediation?: string[];
}

function makeProfile(cfg: ProfileConfig): AdvisorProfile {
  return {
    profileId: cfg.id,
    domain: cfg.domain,
    positioning: cfg.positioning,
    interpretation: cfg.interpretation,
    riskTemplates: cfg.risks || [
      risk(
        'MID',
        `${cfg.domain}台账完整性与口径一致性风险`,
        '画像规则：尚未采集本页实时台账，需核对总数、状态分布与金额口径是否与来源模块一致。',
        '先核对页面统计与底层台账总数，统一口径后再用于报告与考核。'
      ),
      risk(
        'MID',
        '证据充分性与整改闭环风险',
        '画像规则：证据清单、底稿索引与整改销号材料可能不完整。',
        '按证据核验清单逐项补齐，缺证事项不得进入报告出具或销号环节。'
      )
    ],
    evidence: cfg.evidence || genericEvidence(cfg.domain),
    outline: cfg.outline || genericOutline(cfg.domain, cfg.positioning),
    remediation: cfg.remediation || genericRemediation(cfg.domain),
    dataSources: ['ai-advisor-rules.ts 页面画像规则（未接入本页专用实时数据模块，不含实时数字）']
  };
}

// ---------------- 画像库（按业务域） ----------------

const PROFILES: Record<string, AdvisorProfile> = {
  workbench: makeProfile({
    id: 'profile:workbench',
    domain: '审计工作台',
    positioning: '聚合待办、风险、整改与项目进度的统一作业入口',
    interpretation: [
      '工作台通常聚合我的待办、在途项目、逾期整改、预警事件与最新审计动态，建议先按「紧急/重要」排序处理。',
      '关注顶部 KPI 与下方列表是否同口径：风险、缺陷、整改、预警四类数字应能下钻到台账。',
      '演示环境数据为内存态，刷新后复位；涉及写操作的动作均有前端留痕，不改变业务事实。'
    ],
    risks: [
      risk(
        'HIGH',
        '逾期事项积压风险',
        '画像规则：工作台可能存在逾期整改/临期任务，需以整改看板实时数字为准。',
        '优先清理逾期与一级督办事项，按责任单位批量催办并记录。'
      ),
      risk(
        'MID',
        'KPI 口径不一致风险',
        '画像规则：卡片指标与列表总数可能来自不同数据源。',
        '以统一口径源（指标语义层）为准，差异在指标联动页核对。'
      )
    ],
    evidence: [
      ev('待办/任务列表与处理记录', '工作台待办接口或演示内存库', 'PARTIAL'),
      ev('风险/缺陷/整改/预警 KPI 及下钻明细', '各业务台账', 'MISSING'),
      ev('当前用户权限与数据范围', '权限/组织主数据', 'MISSING')
    ],
    outline: genericOutline('审计工作台', '待办积压、风险与整改闭环'),
    remediation: [
      '按逾期天数与风险等级排序待办，先处理高风险关联事项。',
      '每日站会同步阻塞项（资料、函证、审批），并在项目轨迹留痕。'
    ]
  }),
  insight: makeProfile({
    id: 'profile:insight',
    domain: '领导审计洞察',
    positioning: '面向董事会与管理层的风险—整改—问责综合洞察',
    interpretation: [
      '领导视图聚焦「风险—整改—问责」闭环与重大事项趋势，建议结合驾驶舱与审计委员会报告使用。',
      '解读时优先引用实时汇总数字（风险等级分布、整改率、逾期项、问责数），避免使用过期静态文案。',
      '可将本页分析结论导出为报告草稿，经人工复核后再提交会议。'
    ],
    risks: [
      risk(
        'HIGH',
        '重大风险与逾期整改上报不充分',
        '画像规则：领导视图应突出红灯风险、逾期整改与问责进展。',
        '对重大/较高风险与逾期项形成一页纸摘要并明确责任与时限。'
      ),
      risk(
        'MID',
        '趋势解读缺乏同比/环比支撑',
        '画像规则：需核对趋势图时间范围与口径。',
        '补充同比环比与结构占比，避免单点数字误读。'
      )
    ],
    evidence: [
      ev('领导驾驶舱 KPI 与趋势数据', 'insight/dashboard 数据源', 'PARTIAL'),
      ev('审计委员会报告与会议纪要', 'board/pack、board/meeting', 'MISSING'),
      ev('重大风险与整改问责台账', 'risk/remediation/accountability', 'MISSING')
    ]
  }),
  risk: makeProfile({
    id: 'profile:risk',
    domain: '全面风险管理',
    positioning: '风险识别、评估、分级、应对与监测的主数据域',
    interpretation: [
      '风险库按「可能性×影响」计算残余分值并映射等级，建议结合风险分类框架（三级以上叶子分类）核对挂接完整性。',
      '高风险条目应关联控制、指标与整改措施，形成「风险—控制—指标—整改」闭环。',
      '风险等级调整属于 WRITE 操作，演示态也应走建议→审批→留痕，不直接改写。'
    ],
    risks: [
      risk(
        'HIGH',
        '高残余风险未配置应对与责任人',
        '画像规则：需在风险库实时核对 CRITICAL/HIGH 条目是否有策略、 owner 与复评周期。',
        '补齐应对方案、责任人和监测指标，超期未复评的风险重新评估。'
      ),
      risk(
        'MID',
        '风险与控制/指标脱钩',
        '画像规则：部分风险可能未关联 RCM 控制或预警指标。',
        '在 RCM 矩阵与指标联动页补齐映射，支持穿透与预警。'
      )
    ],
    evidence: [
      ev('风险分类框架（至少三级、叶子分类有风险）', 'risk-category / 风险分类种子', 'PARTIAL'),
      ev('风险台账与评估记录（固有/残余分值）', 'demo/store.ts state.risks / assessments', 'PARTIAL'),
      ev('风险应对方案与责任分配', 'erm/response', 'MISSING'),
      ev('风险热力图与指标联动记录', 'risk/heatmap、linkage/indicator', 'MISSING')
    ],
    outline: genericOutline('全面风险管理', '风险分布、重大风险与应对有效性'),
    remediation: [
      '对重大/高风险逐项明确应对策略、责任人与监测频率。',
      '将高风险纳入预警指标与季度复评，评估结果回写风险库。',
      '定期开展风险偏好与限额执行回顾。'
    ]
  }),
  erm: makeProfile({
    id: 'profile:erm',
    domain: 'ERM 全面风险与限额',
    positioning: '风险偏好、风险应对、KRI 与限额监控',
    interpretation: [
      'ERM 页面通常包含风险偏好声明、RCSA、KRI、限额与压力测试，关注偏好—限额—预警线三层口径一致性。',
      '限额使用率接近阈值时应提高监测频率并留存压力测试依据。'
    ],
    risks: [
      risk(
        'HIGH',
        '限额突破或偏好口径冲突',
        '画像规则：需核对限额台账使用率与偏好声明量化指标。',
        '对超限额事项启动审批与压力测试，参数变更走审批留痕。'
      )
    ],
    evidence: [
      ev('风险偏好声明与董事会审议记录', 'erm/appetite', 'MISSING'),
      ev('限额台账与使用率', 'quant/limit、erm/limit-monitor', 'PARTIAL'),
      ev('KRI 阈值与预警命中记录', 'erm/kri、warn/event', 'MISSING')
    ]
  }),
  quant: makeProfile({
    id: 'profile:quant',
    domain: '风险量化与模型',
    positioning: '风险传导、压力测试、蒙特卡洛与量化看板',
    interpretation: [
      '量化页面对参数、样本与模型版本敏感，解读必须标注模型假设、置信区间与数据期间。',
      '模型结果用于决策参考，不替代人工风险判定；阈值调整须审批。'
    ],
    risks: [
      risk(
        'MID',
        '模型参数/数据质量风险',
        '画像规则：需核对输入数据完整性、模型版本与回测结果。',
        '记录模型版本与假设，定期回测并由风险/审计复核。'
      )
    ],
    evidence: [
      ev('模型参数、版本与运行记录', 'quant/model-run、quant/sim', 'MISSING'),
      ev('输入数据质量与口径', 'warn/dq、analytics 数据源', 'MISSING'),
      ev('压力测试情景与结果', 'quant/scenario、quant/limit', 'MISSING')
    ]
  }),
  control: makeProfile({
    id: 'profile:control',
    domain: '内控与 RCM',
    positioning: '控制库、流程库、RCM 矩阵与 SoD 权限冲突管理',
    interpretation: [
      '控制库按设计有效性与运行有效性双维评价，RCM 矩阵应覆盖关键风险并保留测试证据。',
      'SoD 冲突清单需与权限主数据、离职调岗记录联动，定期复评。'
    ],
    risks: [
      risk(
        'HIGH',
        '关键控制未测试或运行无效',
        '画像规则：需核对关键控制测试率、有效率与最近测试时间。',
        '对未测试/无效关键控制安排穿行测试与整改，缺陷纳入台账。'
      ),
      risk(
        'MID',
        'RCM 与风险/底稿映射缺失',
        '画像规则：检查 RCM 条目是否关联风险、控制目标与证据。',
        '补齐 RCM 映射，确保风险可穿透到控制与测试底稿。'
      )
    ],
    evidence: [
      ev('控制库与有效性评价', 'control/list、demo/store.ts state.controls', 'PARTIAL'),
      ev('RCM 矩阵与覆盖结果', 'rcm/list、rcmCoverage', 'PARTIAL'),
      ev('SoD 规则与冲突清单', 'sod/rule、sod/conflict', 'MISSING'),
      ev('控制测试底稿与证据', 'test/execute、workpaper', 'MISSING')
    ],
    outline: genericOutline('内控与 RCM', '控制设计/运行有效性与 RCM 覆盖'),
    remediation: [
      '对无效控制制定整改措施并复测。',
      '清理 SoD 冲突，权限变更纳入审批与定期复核。',
      'RCM 年度更新并与风险评估同步。'
    ]
  }),
  csa: makeProfile({
    id: 'profile:csa',
    domain: 'CSA 控制自评',
    positioning: '控制自评方案、填报任务与汇总看板',
    interpretation: [
      'CSA 按风险分层确定自评单位与样本量，自评结论应与缺陷台账、控制测试结果交叉验证。',
      '关注逾期未填报与自评异常高分单位，必要时追加穿行测试。'
    ],
    risks: [
      risk(
        'MID',
        '自评流于形式或与缺陷脱节',
        '画像规则：需核对填报完成率、自评缺陷与后续整改。',
        '对高风险单位增加独立测试，自评缺陷统一入缺陷台账。'
      )
    ],
    evidence: [
      ev('CSA 方案与覆盖范围', 'csa/scheme', 'MISSING'),
      ev('填报任务与提交记录', 'csa/task', 'PARTIAL'),
      ev('自评汇总与缺陷映射', 'csa/summary、deficiency/list', 'MISSING')
    ]
  }),
  std: makeProfile({
    id: 'profile:std',
    domain: '标准与手册',
    positioning: '内控手册、业务领域树、覆盖看板与六维贯通',
    interpretation: [
      '手册条目应覆盖全部业务循环并与监管要求、风险、控制、RCM、底稿贯通。',
      '版本变更需保留评审与生效记录，避免现场使用过期版本。'
    ],
    risks: [
      risk(
        'MID',
        '标准覆盖缺口与版本不一致',
        '画像规则：核对覆盖看板未覆盖领域与手册版本状态。',
        '补齐缺失条目并建立监管变更→手册修订的触发机制。'
      )
    ],
    evidence: [
      ev('手册条目与版本记录', 'std/handbook、std/handbook-version', 'PARTIAL'),
      ev('业务领域树与覆盖看板', 'std/biz-domain、std/coverage', 'MISSING'),
      ev('六维贯通关联关系', 'std/trace', 'MISSING')
    ]
  }),
  warn: makeProfile({
    id: 'profile:warn',
    domain: '风险预警',
    positioning: '预警指标、规则、事件、工单与预警指数',
    interpretation: [
      '预警规则应区分试运行与正式启用，命中率、误报率与核实结论是阈值校准依据。',
      '预警事件→工单→处置→销号应闭环，AI 建议启用/调阈属于 WRITE 审批动作。'
    ],
    risks: [
      risk(
        'HIGH',
        '高风险预警未处置或规则长期未校准',
        '画像规则：核对预警事件状态、工单超时与规则试运行指标。',
        '逾期工单升级督办，误报率高的规则校准阈值并补白名单。'
      ),
      risk(
        'MID',
        '预警指标与风险/限额口径不一致',
        '画像规则：预警阈值应与风险等级、限额和 KRI 对齐。',
        '统一指标语义与阈值分层，保留规则版本。'
      )
    ],
    evidence: [
      ev('预警指标字典与规则配置', 'warn/indicator、warn/rule', 'PARTIAL'),
      ev('预警事件与处置工单', 'warn/event、warn/ticket', 'PARTIAL'),
      ev('命中核实与误报分析', 'warn/event 处理记录', 'MISSING')
    ]
  }),
  compliance: makeProfile({
    id: 'profile:compliance',
    domain: '合规管理',
    positioning: '合规义务、风险、审查、检查、案件、处罚与培训',
    interpretation: [
      '合规义务库应动态跟踪法规变化并映射到控制与审查流程。',
      '强制咨询、合规审查与检查发现应同步缺陷/问题台账并跟踪整改。'
    ],
    risks: [
      risk(
        'HIGH',
        '合规义务过期未评估或处罚风险',
        '画像规则：核对义务评估状态、处罚台账与在办案件。',
        '优先处置涉及资金、数据安全与监管处罚的义务与案件。'
      ),
      risk('MID', '合规审查意见未闭环', '画像规则：审查意见需关联整改与复核。', '审查结论落地为控制措施并复查。')
    ],
    evidence: [
      ev('合规义务库与评估记录', 'compliance/obligation', 'PARTIAL'),
      ev('合规审查/检查/案件/处罚台账', 'compliance/review、check、case、penalty', 'PARTIAL'),
      ev('法规变更跟踪与映射', 'compliance/law-change', 'MISSING'),
      ev('培训与承诺签署记录', 'compliance/training、fraud/integrity', 'MISSING')
    ]
  }),
  authority: makeProfile({
    id: 'profile:authority',
    domain: '制度与授权',
    positioning: '制度库、授权矩阵、不相容岗位与年度自评',
    interpretation: [
      '授权矩阵应覆盖资金、采购、人事、合同等关键事项，并与系统权限一致。',
      '不相容岗位清单需在权限开通与定期复核中执行，冲突须清理。'
    ],
    risks: [
      risk(
        'HIGH',
        '越权审批或不相容岗位未分离',
        '画像规则：核对授权矩阵、SoD 冲突与系统权限快照。',
        '清理冲突权限，关键审批留痕并定期抽查。'
      )
    ],
    evidence: [
      ev('制度库与现行版本', 'control/policy', 'PARTIAL'),
      ev('授权矩阵与审批记录', 'sod/authority', 'MISSING'),
      ev('SoD 清单、冲突与自评', 'sod/catalog、conflict、assess', 'PARTIAL')
    ]
  }),
  regtech: makeProfile({
    id: 'profile:regtech',
    domain: '监管科技',
    positioning: '监管资讯、报送、问询、处罚案例与合规沙盘',
    interpretation: [
      '监管资讯应完成归类与要求映射，监管报送需校验数据口径与时效。',
      '问询与处罚案例应转化为内控检查点与培训案例。'
    ],
    risks: [
      risk('MID', '监管要求落地滞后', '画像规则：资讯/问询需跟踪到整改与制度修订。', '建立监管要求分解—责任—反馈闭环。')
    ],
    evidence: [
      ev('监管资讯与要求映射', 'regtech/news', 'PARTIAL'),
      ev('报送记录与校验结果', 'regtech/report', 'MISSING'),
      ev('问询/处罚案例台账', 'regtech/inquiry、penalty', 'MISSING')
    ]
  }),
  plan: makeProfile({
    id: 'profile:plan',
    domain: '审计计划与对象库',
    positioning: '审计对象库、风险评估、年度/滚动计划与执行监控',
    interpretation: [
      '年度计划应基于对象风险评估与高风险领域覆盖，资源排期与工时负荷匹配。',
      '计划调整需留痕并说明原因，执行监控跟踪项目进度与底稿完成率。'
    ],
    risks: [
      risk(
        'MID',
        '高风险领域覆盖不足或计划执行偏差',
        '画像规则：核对计划项目数、高风险覆盖率与进度偏差。',
        '对未覆盖高风险域追加专项，动态调配审计资源。'
      )
    ],
    evidence: [
      ev('审计对象库与风险评估', 'universe/list、assessment', 'PARTIAL'),
      ev('年度/滚动计划与调整记录', 'plan/list、rolling、adjust', 'PARTIAL'),
      ev('计划执行监控与工时', 'plan/monitor、resource/plan', 'MISSING')
    ]
  }),
  project: makeProfile({
    id: 'profile:project',
    domain: '审计项目与底稿',
    positioning: '项目台账、PBC、发现、底稿、证据、访谈与档案',
    interpretation: [
      '项目进度、底稿完成率、证据完整性与资料催办是现场管理核心。',
      '底稿须做到一事一稿、证据索引完整、复核签字齐全，缺证不得出具报告。'
    ],
    risks: [
      risk(
        'HIGH',
        '底稿/证据不充分即进入报告环节',
        '画像规则：核对底稿 QA 结果、证据台账与未闭环发现。',
        '缺证底稿退回补证，QA 未通过不得出具报告。'
      ),
      risk(
        'MID',
        '项目延期与资料提供滞后',
        '画像规则：核对里程碑偏差与 PBC 催办记录。',
        '下发资料催办单，评估现场安排与工期调整。'
      )
    ],
    evidence: [
      ev('项目台账与里程碑', 'project/list、milestones', 'PARTIAL'),
      ev('PBC 资料清单与催办', 'pbc/list、portal/pbc', 'PARTIAL'),
      ev('底稿模板/检索/QA', 'workpaper/*', 'PARTIAL'),
      ev('证据台账与访谈记录', 'evidence/list、interview/list', 'MISSING'),
      ev('档案归档与借阅', 'archive/list、borrow', 'MISSING')
    ]
  }),
  remediation: makeProfile({
    id: 'profile:remediation',
    domain: '整改与问责',
    positioning: '问题台账、整改任务、看板、督办、问责与线索移送',
    interpretation: [
      '整改闭环以「措施—佐证—验收—销号」为准，逾期与待验收事项需重点跟踪。',
      '督办分级、问责建议与线索移送均应留痕，AI 只生成建议不直接执行写操作。'
    ],
    risks: [
      risk(
        'HIGH',
        '逾期未改与虚假销号',
        '画像规则：核对逾期状态、验收结论与佐证材料，关注“纸面整改”。',
        '逾期升级督办，销号前复测并核验佐证真实性。'
      ),
      risk(
        'MID',
        '整改措施与问题根因不匹配',
        '画像规则：检查措施是否针对原因分析，是否存在重复问题。',
        '补充根因分析与制度修订类长效措施。'
      )
    ],
    evidence: [
      ev('问题台账与状态分布', 'issue/list、demo/ext/remediation-ext.ts', 'PARTIAL'),
      ev('整改措施与佐证附件', 'remediation/my、measureList', 'PARTIAL'),
      ev('验收/销号记录', 'issueAccept/issueClose', 'MISSING'),
      ev('督办函与升级记录', 'remediation/escalation', 'MISSING'),
      ev('问责建议与线索移送', 'accountability/list、clue/list', 'MISSING')
    ],
    outline: genericOutline('整改跟踪', '逾期、验收、销号与问责闭环'),
    remediation: [
      '按逾期天数与严重度排序督办，一级督办事项抄送分管领导。',
      '销号必须附可验证证据并经复测，退回整改不合格事项。',
      '对屡查屡犯问题推动问责与制度固化。'
    ]
  }),
  special: makeProfile({
    id: 'profile:special',
    domain: '专项审计',
    positioning: '46 类专项审计的方法链、项目/问题台账与程序执行',
    interpretation: [
      '专项页按「依据—风险—程序—指标—定性—模型—底稿」方法链组织，数字以专项内存库实时统计为准。',
      '优先关注高风险在办项目、未闭环问题金额、程序例外与逾期整改。'
    ],
    risks: [
      risk(
        'HIGH',
        '高风险在办项目与大额未闭环问题',
        '画像规则：需在专项页实时读取 spTypeStats/spListFindings。',
        '逐项明确整改责任与期限，必要时追加审计程序。'
      ),
      risk(
        'MID',
        '审计程序未完成或例外未闭环',
        '画像规则：核对程序执行状态与证据数量。',
        '补齐程序与证据，例外事项追加程序并记录结论。'
      )
    ],
    evidence: [
      ev('专项目录与本类依据/程序/指标', 'special-catalog.ts / getSpecialType', 'PARTIAL'),
      ev('项目与问题台账', 'special-expansion-store.ts spList*', 'PARTIAL'),
      ev('程序执行状态与证据数', 'spGetProgramStates', 'PARTIAL'),
      ev('底稿模板与报告草稿', 'special templates / workpaper', 'MISSING')
    ]
  }),
  board: makeProfile({
    id: 'profile:board',
    domain: '董事会审计',
    positioning: '审计包、会议、预审、决议、履职、质询与意见',
    interpretation: [
      '董事会审计包应汇总风险、缺陷、整改与 AI 审计进展，决议事项需跟踪闭环。',
      '会前预审意见应在会议材料中留痕，质询与问询需有答复和整改跟踪。'
    ],
    risks: [
      risk(
        'MID',
        '董事会议决议跟踪不到位',
        '画像规则：核对决议状态与责任部门反馈。',
        '建立决议台账并在下次会议通报落实情况。'
      )
    ],
    evidence: [
      ev('审计包与会议材料', 'board/pack、meeting', 'PARTIAL'),
      ev('会前预审与审计意见', 'board/pre-review、opinion', 'MISSING'),
      ev('决议跟踪与董事履职记录', 'board/resolution、duty', 'MISSING')
    ]
  }),
  supervision: makeProfile({
    id: 'profile:supervision',
    domain: '穿透式监督',
    positioning: '组织/指标/模型/层级穿透与闭环协同',
    interpretation: [
      '穿透视图强调从集团到子公司、从指标到明细、从风险到整改的可追溯链路。',
      '穿透发现应进入问题/线索台账并跟踪闭环，避免“只穿不办”。'
    ],
    risks: [
      risk(
        'HIGH',
        '多层级主体管控弱化或数据断点',
        '画像规则：核对组织层级、指标血缘与穿透命中明细。',
        '对管控弱化主体开展专项检查，补齐数据归集与对账。'
      )
    ],
    evidence: [
      ev('组织主数据与股权层级', 'penetration/org', 'PARTIAL'),
      ev('指标/模型穿透链路', 'penetration/metric、model、linkage/indicator', 'MISSING'),
      ev('穿透问题闭环记录', 'penetration/loop、clue/list', 'MISSING')
    ]
  }),
  fraud: makeProfile({
    id: 'profile:fraud',
    domain: '舞弊与廉洁',
    positioning: '舞弊风险库、举报、调查、利益冲突、廉洁承诺与关系图谱',
    interpretation: [
      '舞弊风险按舞弊三角（压力/机会/合理化）识别，采购、资金、销售为高发线条。',
      '举报办理须保密、限时、留痕；调查结论与线索移送、问责衔接。'
    ],
    risks: [
      risk(
        'HIGH',
        '举报/调查事项超期或保密不足',
        '画像规则：核对工单状态、办理时限与权限控制。',
        '超期升级，严格知悉范围与证据保管。'
      ),
      risk('MID', '利益冲突未申报或未回避', '画像规则：核对申报记录与采购/审批岗位。', '组织补报并对未回避事项复核。')
    ],
    evidence: [
      ev('舞弊风险场景库', 'fraud/risk', 'PARTIAL'),
      ev('举报工单与调查项目', 'fraud/ticket、investigation', 'PARTIAL'),
      ev('利益冲突申报与廉洁承诺', 'fraud/conflict、integrity', 'MISSING'),
      ev('礼品登记与关系图谱', 'fraud/gift、graph', 'MISSING')
    ]
  }),
  assurance: makeProfile({
    id: 'profile:assurance',
    domain: '保证协同与外审',
    positioning: '保证地图、年度保证计划、问题一本账、监督协同与外审协同',
    interpretation: [
      '保证地图用于识别三道防线重复保证与覆盖空白，结果应共享并减少重复检查。',
      '外审发现与外部账号授权需纳入统一台账，外审协同留痕。'
    ],
    risks: [
      risk(
        'MID',
        '保证重复或空白',
        '画像规则：核对保证地图覆盖矩阵与依赖利用评估。',
        '明确保证分工与结果共享，补齐数据安全等空白域。'
      ),
      risk(
        'MID',
        '外部账号授权过期',
        '画像规则：核对 external/access 授权期限与最小权限。',
        '定期回收外审账号并记录授权审批。'
      )
    ],
    evidence: [
      ev('保证地图与覆盖矩阵', 'assurance/map', 'PARTIAL'),
      ev('年度保证计划与协同记录', 'assurance/plan、synergy', 'MISSING'),
      ev('外审发现与账号授权', 'external/finding、access', 'MISSING')
    ]
  }),
  analytics: makeProfile({
    id: 'profile:analytics',
    domain: '数据审计',
    positioning: '数据源、采集、模型、运行、疑点、预警、分析与安全',
    interpretation: [
      '数据审计链路为“数据源—采集—模型—运行—疑点—核查”，每个环节需保留运行日志与口径。',
      '疑点不等于问题，须经核查取证并按程序定性；数据安全与脱敏贯穿全程。'
    ],
    risks: [
      risk(
        'HIGH',
        '模型疑点误报或数据质量缺陷',
        '画像规则：核对模型命中率、疑点核查状态与数据质量监控。',
        '校准模型规则，疑点核查留痕，关键数据质量问题通报整改。'
      ),
      risk('MID', '敏感数据使用不合规', '画像规则：核对脱敏、权限与导出审计。', '落实最小权限、脱敏与批量导出审批。')
    ],
    evidence: [
      ev('数据源登记与采集任务', 'analytics/source、collect', 'PARTIAL'),
      ev('审计模型与运行结果', 'analytics/model、run', 'PARTIAL'),
      ev('疑点列表与核查结论', 'analytics/doubt', 'PARTIAL'),
      ev('数据安全与脱敏配置', 'analytics/security', 'MISSING')
    ]
  }),
  ai: makeProfile({
    id: 'profile:ai',
    domain: 'AI 与自动化',
    positioning: 'AI 建议中心、轨迹、EvalOps、模型治理、RPA/IDP/流程挖掘',
    interpretation: [
      'AI 只给建议、不改业务事实；写操作必须声明 WRITE、走审批、以申请人身份执行一次并留痕。',
      '模型与机器人运行需监控成功率、评测集与失败告警，敏感数据不出域。'
    ],
    risks: [
      risk(
        'HIGH',
        'AI 写操作绕过审批或无留痕',
        '画像规则：核对建议任务状态机、审批单与执行轨迹。',
        '严格执行声明—审批—执行—留痕闭环与幂等保护。'
      ),
      risk(
        'MID',
        '自动化机器人失败无兜底',
        '画像规则：核对 RPA/IDP 成功率与异常告警。',
        '关键机器人增加告警、人工兜底与日志审计。'
      )
    ],
    evidence: [
      ev('AI 建议任务与审批记录', 'copilot/suggestions、copilot-global.ts', 'PARTIAL'),
      ev('AI 执行轨迹与 EvalOps 评测', 'copilot/trace、eval', 'PARTIAL'),
      ev('模型治理与供应商配置', 'copilot/governance、/ai/model-config', 'MISSING'),
      ev('机器人运行日志', 'automation/rpa、idp', 'MISSING')
    ]
  }),
  quality: makeProfile({
    id: 'profile:quality',
    domain: '质量与保密',
    positioning: '质量体系、评分、日志、保密、QAIP、复盘与方法论',
    interpretation: [
      '质量检查应覆盖底稿复核、证据充分性与报告质量，问题纳入培训与改进。',
      '保密分级与操作日志是审计数据安全底线，需定期审计。'
    ],
    risks: [
      risk(
        'MID',
        '质量问题重复发生',
        '画像规则：核对质量评分、检查问题与复盘回检。',
        '将高频质量问题纳入培训与底稿模板校验。'
      ),
      risk(
        'MID',
        '保密与日志审计不足',
        '画像规则：核对密级配置、批量导出与日志检索。',
        '完善密级标识、导出审批与异常行为复核。'
      )
    ],
    evidence: [
      ev('质量检查计划与评分', 'quality/program、score', 'PARTIAL'),
      ev('操作日志与保密配置', 'quality/log、secrecy', 'PARTIAL'),
      ev('QAIP/复盘/方法论文件', 'quality/qaip、backcheck、methodology', 'MISSING')
    ]
  }),
  resource: makeProfile({
    id: 'profile:resource',
    domain: '审计资源与人才',
    positioning: '人员库、排期负荷、工时、机构制度、人才/专家/培训',
    interpretation: [
      '资源排期应与项目计划、工时和出差负荷联动，避免关键项目组过载。',
      '人才能力矩阵（财务/IT/数据/法律）应支撑专项审计组队。'
    ],
    risks: [
      risk(
        'MID',
        '项目组负荷失衡或关键能力缺口',
        '画像规则：核对人员负荷、工时审批与能力矩阵。',
        '动态调配资源，补充数据分析与 IT 审计能力。'
      )
    ],
    evidence: [
      ev('人员/机构/专家库', 'resource/staff、org、talent/expert', 'PARTIAL'),
      ev('排期与工时记录', 'resource/plan、timesheet/*', 'PARTIAL'),
      ev('培训与胜任力评价', 'talent/training、competency', 'MISSING')
    ]
  }),
  knowledge: makeProfile({
    id: 'profile:knowledge',
    domain: '审计知识与法规',
    positioning: '法规库、知识库、案例、成果、图谱与智能问答',
    interpretation: [
      '知识库应与法规更新、审计案例和底稿模板联动，问答引用须可追溯到来源条文。',
      'AI 问答仅作辅助，定性以现行有效法规与制度为准。'
    ],
    risks: [
      risk(
        'MID',
        '法规时效与引用准确性',
        '画像规则：核对法规生效/失效状态与问答引用。',
        '建立法规更新同步与引用校验机制。'
      )
    ],
    evidence: [
      ev('法规库与知识条目', 'knowledge/law、list', 'PARTIAL'),
      ev('案例/成果/图谱', 'knowledge/case、achievement、graph', 'MISSING')
    ]
  }),
  config: makeProfile({
    id: 'profile:config',
    domain: '系统配置',
    positioning: '项目隔离、模板、集成、日历、通知与平台运营',
    interpretation: [
      '配置变更属于系统管理操作，应保留变更记录并评估对审计流程的影响。',
      '外部集成与 Webhook 需最小授权、可审计，密钥不得明文展示。'
    ],
    risks: [
      risk(
        'MID',
        '配置变更未评审或集成权限过大',
        '画像规则：核对配置变更日志、集成授权与 Webhook。',
        '配置变更走审批与留痕，定期复核集成账号。'
      )
    ],
    evidence: [
      ev('范围/模板/集成配置', 'config/scope、template、integration', 'PARTIAL'),
      ev('通知/日历/运营数据', 'config/notify、calendar、platform/center', 'MISSING')
    ]
  }),
  grc: makeProfile({
    id: 'profile:grc',
    domain: 'GRC 体系与文化',
    positioning: 'GRC 架构、成熟度、职责、计划、决策、KPI、文化与持续改进',
    interpretation: [
      'GRC 架构应串联风险、控制、缺陷、整改与指标，对象关系完整才能支撑联动预警。',
      '成熟度评估与管理评审结果应转化为持续改进计划并跟踪。'
    ],
    risks: [
      risk(
        'MID',
        'GRC 对象关系缺失',
        '画像规则：核对未关联风险的控制、未挂接控制的指标。',
        '补齐语义关系，支撑穿透与联动。'
      ),
      risk('MID', '内控文化与培训覆盖不足', '画像规则：核对培训、承诺与文化活动记录。', '将文化建设与考核、培训联动。')
    ],
    evidence: [
      ev('GRC 架构与对象关系', 'grc/arch、grc/org', 'PARTIAL'),
      ev('成熟度/评审/改进记录', 'grc/maturity、mgmt-review、improve', 'MISSING'),
      ev('培训与文化活动', 'grc/training、culture、culture-activity', 'MISSING')
    ]
  }),
  governance: makeProfile({
    id: 'profile:governance',
    domain: '治理审计',
    positioning: '数据/隐私/AI/IT/ESG/关联交易/境外/新兴风险治理审计',
    interpretation: [
      '治理审计关注治理架构、制度、控制与监督有效性，应结合监管要求与行业最佳实践。',
      '新兴风险（AI、数据、ESG、供应链）需先建风险清单与评价标准再开展审计。'
    ],
    risks: [
      risk(
        'MID',
        '新兴风险治理空白',
        '画像规则：核对治理制度、风险清单与控制测试。',
        '推动制度与控制建设，纳入年度审计计划。'
      )
    ],
    evidence: [
      ev('治理制度与架构', 'governance/*、grc/*', 'PARTIAL'),
      ev('风险清单与控制矩阵', '对应专项/控制模块', 'MISSING'),
      ev('审计发现与整改', 'issue/list、remediation/*', 'MISSING')
    ]
  }),
  strategy: makeProfile({
    id: 'profile:strategy',
    domain: '战略与经营审计',
    positioning: '战略、预算、投资、绩效、价值与诊断',
    interpretation: [
      '战略审计关注目标分解、重大投资、资源配置与绩效达成，需对比可研假设与实际结果。',
      '经营绩效评价应统一指标口径，避免自评失真。'
    ],
    risks: [
      risk(
        'HIGH',
        '重大投资回报低于可研预期',
        '画像规则：需结合投资后评价与项目台账实时核对。',
        '开展投后评价，核查决策程序与减值迹象。'
      ),
      risk('MID', '战略目标分解与考核脱节', '画像规则：核对战略—预算—绩效—审计链条。', '补齐目标分解与偏差分析。')
    ],
    evidence: [
      ev('战略规划与目标分解', 'strategy/map、audit', 'PARTIAL'),
      ev('投资/预算/绩效数据', 'strategy/investment、eva、performance', 'MISSING'),
      ev('经营分析与诊断报告', 'strategy/forecast、diagnosis', 'MISSING')
    ]
  }),
  cm2: makeProfile({
    id: 'profile:cm2',
    domain: '合规管理 2.0',
    positioning: '合规驾驶舱、义务风险、审查咨询、手册承诺与运行管理',
    interpretation: [
      '合规驾驶舱与义务库、审查工作台数据同源，关注待审咨询与处罚风险预警。',
      '合规审查意见应与缺陷整改打通并复核闭环。'
    ],
    risks: [
      risk(
        'HIGH',
        '强制咨询积压与处罚风险',
        '画像规则：核对驾驶舱待审数与处罚预警。',
        '优先处理资金、数据与监管相关咨询。'
      )
    ],
    evidence: [
      ev('合规义务与风险评估', 'cm2/risk', 'PARTIAL'),
      ev('审查与强制咨询记录', 'cm2/review', 'PARTIAL'),
      ev('手册承诺与运行台账', 'cm2/handbook、operation', 'MISSING')
    ]
  }),
  ics: makeProfile({
    id: 'profile:ics',
    domain: '内控监督与评价',
    positioning: '缺陷认定、穿行测试、监督评价、季度跟踪与内控驾驶舱',
    interpretation: [
      '缺陷认定需有穿行测试与复测证据，重大缺陷应上报并跟踪销号。',
      '监督评价三年全覆盖计划应与年度计划、资源安排匹配。'
    ],
    risks: [
      risk(
        'HIGH',
        '重大缺陷未销号或整改证据不足',
        '画像规则：核对缺陷台账状态、复测样本与销号材料。',
        '限期整改并复测，必要时升级督办与问责。'
      )
    ],
    evidence: [
      ev('缺陷台账与认定标准', 'ics/defect、deficiency/list', 'PARTIAL'),
      ev('穿行测试与复测记录', 'ics/defect 抽屉', 'MISSING'),
      ev('监督评价覆盖与季度跟踪', 'ics/evaluate、monitor', 'MISSING')
    ]
  }),
  mre: makeProfile({
    id: 'profile:mre',
    domain: '重大经营风险事件',
    positioning: '事件报告中心、跟踪销号、分级标准与舆情评估',
    interpretation: [
      '重大风险事件按分级标准报告、跟踪与销号，舆情评估与应急处置联动。',
      '事件复盘结论应转化为控制缺陷与整改措施。'
    ],
    risks: [
      risk(
        'HIGH',
        '重大事件迟报漏报或销号不彻底',
        '画像规则：核对事件状态、报告时限与销号证据。',
        '落实报告时限与复盘整改，销号前验证长效措施。'
      )
    ],
    evidence: [
      ev('事件台账与分级标准', 'mre/center、standard', 'PARTIAL'),
      ev('跟踪销号与舆情记录', 'mre/track', 'MISSING')
    ]
  }),
  external: makeProfile({
    id: 'profile:external',
    domain: '外部审计协同',
    positioning: '外审账号授权与外审发现管理',
    interpretation: ['外部账号遵循最小权限与期限管理，外审发现纳入统一问题台账跟踪整改。'],
    risks: [
      risk('MID', '外审账号超期或权限过大', '画像规则：核对授权到期时间与权限范围。', '到期回收，授权审批留痕。')
    ],
    evidence: [
      ev('外部账号授权记录', 'external/access', 'PARTIAL'),
      ev('外审发现与整改映射', 'external/finding', 'MISSING')
    ]
  }),
  report: makeProfile({
    id: 'profile:report',
    domain: '报告中心',
    positioning: '审计报告、专报、评估报告与报告查询的统一中心',
    interpretation: [
      '报告中心汇聚各类审计报告，报告数据应与发现、底稿和整改台账一致。',
      '报告签发前应完成复核、征求意见与证据核对。'
    ],
    risks: [
      risk(
        'MID',
        '报告数据与台账不一致',
        '画像规则：核对报告引用发现数、金额与状态。',
        '报告出具前执行数据一致性校验。'
      )
    ],
    evidence: [
      ev('报告台账与版本流转', 'report-center、report/list、editor', 'PARTIAL'),
      ev('报告引用的发现与底稿', 'finding/list、workpaper', 'MISSING'),
      ev('复核与签发记录', 'report/editor、review', 'MISSING')
    ]
  }),
  partner: makeProfile({
    id: 'profile:partner',
    domain: '企业画像与信用',
    positioning: '企业全景画像、合作伙伴信用与外部数据',
    interpretation: [
      '画像与信用数据用于审计对象风险评估和供应商/合作伙伴风险筛查，需标注数据来源与更新时间。',
      '信用预警应与采购、合同和付款控制联动。'
    ],
    risks: [
      risk(
        'MID',
        '外部信用数据时效与准确性',
        '画像规则：核对数据来源、更新时间与预警命中。',
        '关键决策前复核外部数据，保留查询记录。'
      )
    ],
    evidence: [
      ev('企业画像指标与来源', 'profile/enterprise、profile-hub', 'PARTIAL'),
      ev('合作伙伴信用评价', 'partner/credit、partner-hub', 'MISSING')
    ]
  }),
  misc: makeProfile({
    id: 'profile:misc',
    domain: '审计扩展工具',
    positioning: '文档智能、移动端预览、操作日志等扩展能力',
    interpretation: [
      '扩展工具页以辅助作业为主，AI 建议不改变业务数据。',
      '操作日志类页面应关注异常时间、批量操作与权限变更。'
    ],
    risks: [
      risk(
        'LOW',
        '工具类页面数据完整性',
        '画像规则：扩展页面可能未接入专用演示库，以页面实际展示为准。',
        '需要时在对应业务台账核对原始记录。'
      )
    ],
    evidence: [ev('页面功能与操作记录', '当前页面', 'PARTIAL'), ev('关联业务台账', '对应业务模块', 'MISSING')]
  })
};

// ---------------- 路径前缀 / 导航分组映射 ----------------

/** 路径前缀（按最长前缀优先匹配）→ profileId */
const PREFIX_PROFILE_MAP: Array<{ prefix: string; profileId: string }> = [
  { prefix: 'dashboard', profileId: 'workbench' },
  { prefix: 'report-center', profileId: 'report' },
  { prefix: 'insight/', profileId: 'insight' },
  { prefix: 'risk/', profileId: 'risk' },
  { prefix: 'risk-category', profileId: 'risk' },
  { prefix: 'erm/', profileId: 'erm' },
  { prefix: 'quant/', profileId: 'quant' },
  { prefix: 'control/', profileId: 'control' },
  { prefix: 'rcm/', profileId: 'control' },
  { prefix: 'sod/', profileId: 'authority' },
  { prefix: 'ics/', profileId: 'ics' },
  { prefix: 'csa/', profileId: 'csa' },
  { prefix: 'test/', profileId: 'csa' },
  { prefix: 'deficiency/', profileId: 'ics' },
  { prefix: 'std/', profileId: 'std' },
  { prefix: 'rulebook/', profileId: 'std' },
  { prefix: 'warn/', profileId: 'warn' },
  { prefix: 'profile/', profileId: 'partner' },
  { prefix: 'partner', profileId: 'partner' },
  { prefix: 'compliance/', profileId: 'compliance' },
  { prefix: 'regtech/', profileId: 'regtech' },
  { prefix: 'plan/', profileId: 'plan' },
  { prefix: 'universe/', profileId: 'plan' },
  { prefix: 'project/', profileId: 'project' },
  { prefix: 'pbc/', profileId: 'project' },
  { prefix: 'portal/pbc', profileId: 'project' },
  { prefix: 'workpaper/', profileId: 'project' },
  { prefix: 'evidence/', profileId: 'project' },
  { prefix: 'interview/', profileId: 'project' },
  { prefix: 'archive/', profileId: 'project' },
  { prefix: 'finding/', profileId: 'project' },
  { prefix: 'issue/', profileId: 'remediation' },
  { prefix: 'remediation/', profileId: 'remediation' },
  { prefix: 'accountability/', profileId: 'remediation' },
  { prefix: 'clue/', profileId: 'remediation' },
  { prefix: 'special/', profileId: 'special' },
  { prefix: 'board/', profileId: 'board' },
  { prefix: 'penetration/', profileId: 'supervision' },
  { prefix: 'supervision/', profileId: 'supervision' },
  { prefix: 'linkage/', profileId: 'supervision' },
  { prefix: 'fraud/', profileId: 'fraud' },
  { prefix: 'portal/report', profileId: 'fraud' },
  { prefix: 'assurance/', profileId: 'assurance' },
  { prefix: 'external/', profileId: 'external' },
  { prefix: 'analytics/', profileId: 'analytics' },
  { prefix: 'copilot/', profileId: 'ai' },
  { prefix: 'automation/', profileId: 'ai' },
  { prefix: 'processmining/', profileId: 'ai' },
  { prefix: 'quality/', profileId: 'quality' },
  { prefix: 'resource/', profileId: 'resource' },
  { prefix: 'timesheet/', profileId: 'resource' },
  { prefix: 'talent/', profileId: 'resource' },
  { prefix: 'knowledge/', profileId: 'knowledge' },
  { prefix: 'config/', profileId: 'config' },
  { prefix: 'platform/', profileId: 'config' },
  { prefix: 'grc/', profileId: 'grc' },
  { prefix: 'governance/', profileId: 'governance' },
  { prefix: 'strategy/', profileId: 'strategy' },
  { prefix: 'cm2/', profileId: 'cm2' },
  { prefix: 'mre/', profileId: 'mre' },
  { prefix: 'docai/', profileId: 'misc' },
  { prefix: 'logs', profileId: 'quality' },
  { prefix: 'mobile-preview', profileId: 'misc' }
];

/** 导航分组（nav.ts AUDIT_NAV.group / AUDIT_MORE_NAV.group）→ profileId */
const GROUP_PROFILE_MAP: Record<string, string> = {
  工作台: 'workbench',
  领导洞察: 'insight',
  全面风险管理: 'risk',
  '内控与 RCM': 'control',
  'CSA 与控制测试': 'csa',
  标准与手册: 'std',
  风险预警: 'warn',
  企业画像与信用: 'partner',
  合规管理: 'compliance',
  制度与授权: 'authority',
  监管科技: 'regtech',
  审计计划: 'plan',
  审计项目与底稿: 'project',
  整改与问责: 'remediation',
  专项审计: 'special',
  董事会审计: 'board',
  穿透式监督: 'supervision',
  舞弊与廉洁: 'fraud',
  保证协同与外审: 'assurance',
  数据审计: 'analytics',
  'AI 与自动化': 'ai',
  质量与保密: 'quality',
  审计资源与人才: 'resource',
  系统配置: 'config',
  战略与经营审计: 'strategy',
  'GRC 体系与文化': 'grc',
  合规深化与监管: 'compliance',
  风险量化与监测: 'quant',
  内控监督与评价: 'ics',
  专项审计扩展: 'governance',
  监督与廉洁: 'fraud',
  审计作业深化: 'project',
  质量与人才: 'quality',
  数据与智能工具: 'analytics',
  审计运行配置: 'config'
};

// ---------------- 豁免名单（仅对“无预设的兜底渲染”生效；预设优先） ----------------

/** 详情 / 编辑器 / 预览类页面：以对象操作、表单或预览为主，不适合固定 AI 面板 */
const DETAIL_OR_EDIT_EXEMPT_KEYS = [
  'finding/detail',
  'issue/detail',
  'evidence/detail',
  'deficiency/detail',
  'remediation/detail',
  'review/detail',
  'universe/detail',
  'rulebook/detail',
  'fraud/ticket-detail',
  'compliance/review-detail',
  'plan/editor',
  'report/editor',
  'workpaper/editor',
  'mobile-preview'
];

export const AI_ADVISOR_EXEMPT_REASONS: Record<string, string> = {};

for (const key of DETAIL_OR_EDIT_EXEMPT_KEYS) {
  AI_ADVISOR_EXEMPT_REASONS[key] = '详情/编辑/预览类页面以对象操作与表单为主，不挂载固定 AI 建议面板';
}

// 旧路由中 external=true 的重定向目标是 /audit 之外的平台能力（外链/iframe/系统配置），不在审计页内渲染
for (const [key, redirect] of Object.entries(AUDIT_LEGACY_REDIRECTS)) {
  if (redirect.external) {
    AI_ADVISOR_EXEMPT_REASONS[key] = `旧路由跳转外部平台能力（${redirect.to}），不适合在审计页内挂载 AI 面板`;
  }
}

/** 判断页面是否豁免兜底 AI 面板（有 PAGE_ADVICE 预设时由调用方优先渲染预设，不受此限制） */
export function isAiAdvisorExempt(pageKey?: string | null): boolean {
  const key = (pageKey || '').replace(/^\/audit\//, '').replace(/\/+$/, '');
  return Object.hasOwn(AI_ADVISOR_EXEMPT_REASONS, key);
}

// ---------------- 导航元信息与画像解析 ----------------

const NAV_META_MAP = new Map<string, AdvisorNavMeta>(
  AUDIT_NAV_ALL.map(item => [item.path, { title: item.title, group: item.group, path: item.path }])
);

export function getAuditNavMeta(pageKey?: string | null): AdvisorNavMeta | undefined {
  const key = (pageKey || '').replace(/^\/audit\//, '').replace(/\/+$/, '');
  return NAV_META_MAP.get(key);
}

function matchPrefix(key: string): string | undefined {
  const hit = [...PREFIX_PROFILE_MAP]
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .find(({ prefix }) => {
      const p = prefix.replace(/\/+$/, '');
      return key === p || key.startsWith(`${p}/`);
    });
  return hit?.profileId;
}

/**
 * 解析页面兜底画像：路径前缀 → 导航分组 → 默认通用画像。
 * 永不抛错：任何异常都回退到 misc 通用画像。
 */
export function resolveAdvisorProfile(
  pageKey: string,
  meta?: AdvisorNavMeta | { title?: string; group?: string } | null
): AdvisorProfile {
  try {
    const key = (pageKey || '').replace(/^\/audit\//, '').replace(/\/+$/, '');
    const nav = meta || NAV_META_MAP.get(key);
    const profileId = matchPrefix(key) || (nav?.group ? GROUP_PROFILE_MAP[nav.group] : undefined) || 'misc';
    return PROFILES[profileId] || PROFILES.misc;
  } catch {
    return PROFILES.misc;
  }
}

/** 无实时数据时的统一诚实提示（引擎与组件共用，避免文案分叉；必须包含「未采集到页面数据」口径） */
export const AI_ADVISOR_NO_DATA_NOTICE =
  '未采集到页面数据：本页实时业务数据暂不可用（页面快照为空，且未接入本页专用演示数据模块）；以下为按导航分组 / 路径前缀 / 页面标题生成的确定性审计画像与作业建议，不含实时数字，可点击「重新采集」重试。';
