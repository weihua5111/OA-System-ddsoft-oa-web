/**
 * 20261225-chenweihua：内控审计子系统导航（侧栏唯一数据源，不在组件内另写菜单）。
 * 信息架构收敛（IA v2）：7 大类 / 24 分组 / 177 个高频菜单；
 * 低频入口按业务域归入 11 个分组，重复入口通过 LEGACY_REDIRECTS 保留旧路由并跳转到 Hub 页签或平台能力。
 */
export type AuditNavRole = 'all' | 'leader' | 'risk' | 'compliance' | 'audit' | 'admin';

export interface AuditNavItem {
  group: string;
  path: string;
  title: string;
  icon: string;
}

export interface AuditNavCategory {
  key: string;
  title: string;
  icon: string;
  /** 该大类下包含的分组（引用 AUDIT_NAV.group，按数组顺序展示） */
  groups: string[];
}

export interface AuditLegacyRedirect {
  to: string;
  tab?: string;
  /** true 表示跳到 /audit 之外的平台能力页面（不拼 /audit 前缀） */
  external?: boolean;
}

export const AUDIT_ROLE_LABELS: Record<AuditNavRole, string> = {
  all: '全部菜单',
  leader: '领导视角',
  risk: '风险内控视角',
  compliance: '合规视角',
  audit: '审计作业视角',
  admin: '系统管理视角'
};

/**
 * 角色可见分组：每组列出可见角色；选择“全部菜单”（all）时不走此限制，展示全部高频菜单。
 */
export const AUDIT_GROUP_ROLES: Record<string, AuditNavRole[]> = {
  工作台: ['leader', 'risk', 'compliance', 'audit', 'admin'],
  领导洞察: ['leader'],
  全面风险管理: ['leader', 'risk', 'compliance'],
  '内控与 RCM': ['risk', 'compliance'],
  'CSA 与控制测试': ['risk', 'audit'],
  标准与手册: ['risk', 'audit', 'compliance'],
  风险预警: ['leader', 'risk', 'audit', 'compliance'],
  企业画像与信用: ['leader', 'risk', 'compliance', 'audit'],
  合规管理: ['risk', 'audit', 'admin', 'compliance'],
  制度与授权: ['risk', 'admin', 'compliance'],
  监管科技: ['risk', 'admin', 'compliance'],
  审计计划: ['audit'],
  审计项目与底稿: ['audit'],
  整改与问责: ['audit', 'risk', 'compliance'],
  专项审计: ['audit'],
  董事会审计: ['leader', 'audit', 'admin', 'compliance'],
  穿透式监督: ['leader', 'audit', 'risk', 'compliance'],
  舞弊与廉洁: ['audit', 'risk', 'admin', 'compliance'],
  保证协同与外审: ['audit', 'admin', 'compliance'],
  数据审计: ['audit', 'risk', 'admin'],
  'AI 与自动化': ['audit', 'admin'],
  质量与保密: ['audit', 'admin'],
  审计资源与人才: ['audit', 'admin'],
  系统配置: ['admin']
};

export const AUDIT_CATEGORIES: AuditNavCategory[] = [
  {
    key: 'workbench',
    title: '工作台',
    icon: 'dashboard',
    groups: ['工作台', '领导洞察']
  },
  {
    key: 'risk',
    title: '风险与内控',
    icon: 'shield',
    groups: ['全面风险管理', '内控与 RCM', 'CSA 与控制测试', '标准与手册', '风险预警', '企业画像与信用']
  },
  {
    key: 'compliance',
    title: '合规与制度',
    icon: 'comply',
    groups: ['合规管理', '制度与授权', '监管科技']
  },
  {
    key: 'audit',
    title: '审计作业',
    icon: 'project',
    groups: ['审计计划', '审计项目与底稿', '整改与问责', '专项审计']
  },
  {
    key: 'oversight',
    title: '监督与治理',
    icon: 'penetrate',
    groups: ['董事会审计', '穿透式监督', '舞弊与廉洁', '保证协同与外审']
  },
  {
    key: 'intelligence',
    title: '数据与智能',
    icon: 'matrix',
    groups: ['数据审计', 'AI 与自动化']
  },
  {
    key: 'system',
    title: '体系与配置',
    icon: 'ops',
    groups: ['质量与保密', '审计资源与人才', '系统配置']
  }
];

export const AUDIT_NAV: AuditNavItem[] = [
  { group: '工作台', path: 'dashboard', title: '内控工作台', icon: 'dashboard' },
  { group: '工作台', path: 'report-center', title: '报告中心', icon: 'report' },
  { group: '领导洞察', path: 'insight/dashboard', title: '领导审计驾驶舱', icon: 'dashboard' },
  { group: '领导洞察', path: 'insight/committee', title: '审计委员会工作报告', icon: 'report' },
  { group: '领导洞察', path: 'insight/statistics', title: '审计多维统计', icon: 'tree' },
  { group: '领导洞察', path: 'insight/profile', title: '单位与干部画像', icon: 'profile' },
  { group: '领导洞察', path: 'insight/briefing', title: '要情专报', icon: 'doc' },
  { group: '领导洞察', path: 'insight/subscription', title: '分发订阅与回执', icon: 'warn' },
  { group: '领导洞察', path: 'insight/bi', title: '自助看板 BI', icon: 'heat' },
  { group: '全面风险管理', path: 'risk/list', title: '风险库与评估', icon: 'risk' },
  { group: '全面风险管理', path: 'risk-category', title: '风险分类框架', icon: 'tree' },
  { group: '全面风险管理', path: 'risk/heatmap', title: '风险热力图', icon: 'heat' },
  { group: '全面风险管理', path: 'erm/response', title: 'ERM 风险应对方案', icon: 'flow' },
  { group: '全面风险管理', path: 'erm/appetite', title: '风险偏好声明', icon: 'shield' },
  { group: '全面风险管理', path: 'erm/rcsa', title: 'RCSA 自评估', icon: 'rule' },
  { group: '全面风险管理', path: 'erm/kri', title: '关键风险指标', icon: 'index' },
  { group: '全面风险管理', path: 'erm/event', title: '风险事件库', icon: 'alert' },
  { group: '全面风险管理', path: 'quant/limit', title: '风险偏好与限额', icon: 'limit' },
  { group: '全面风险管理', path: 'quant/conduction', title: '风险传导链', icon: 'chain' },
  { group: '内控与 RCM', path: 'control/list', title: '控制库', icon: 'shield' },
  { group: '内控与 RCM', path: 'rcm/list', title: 'RCM 控制矩阵', icon: 'matrix' },
  { group: '内控与 RCM', path: 'control/process', title: '流程库', icon: 'flow' },
  { group: '内控与 RCM', path: 'sod/rule', title: 'SoD 规则库', icon: 'rule' },
  { group: '内控与 RCM', path: 'sod/conflict', title: 'SoD 冲突清单', icon: 'alert' },
  { group: '内控与 RCM', path: 'grc/org', title: '内控组织与职责', icon: 'tree' },
  { group: '内控与 RCM', path: 'grc/plan', title: '内控年度计划', icon: 'plan' },
  { group: '内控与 RCM', path: 'grc/decision', title: '决策事项管理', icon: 'grc' },
  { group: '内控与 RCM', path: 'grc/kpi', title: '内控 KPI', icon: 'index' },
  { group: '内控与 RCM', path: 'ics/defect', title: '缺陷认定与穿行测试', icon: 'defect' },
  { group: 'CSA 与控制测试', path: 'csa/scheme', title: 'CSA 方案', icon: 'matrix' },
  { group: 'CSA 与控制测试', path: 'csa/task', title: '我的填报任务', icon: 'clock' },
  { group: 'CSA 与控制测试', path: 'csa/summary', title: 'CSA 汇总看板', icon: 'radar' },
  { group: 'CSA 与控制测试', path: 'test/plan', title: '控制测试计划', icon: 'shield' },
  { group: 'CSA 与控制测试', path: 'test/execute', title: '控制测试执行', icon: 'doc' },
  { group: 'CSA 与控制测试', path: 'deficiency/list', title: '缺陷台账', icon: 'defect' },
  { group: '标准与手册', path: 'std/handbook', title: '内控手册条目库', icon: 'doc' },
  { group: '标准与手册', path: 'std/biz-domain', title: '业务领域树', icon: 'tree' },
  { group: '标准与手册', path: 'std/coverage', title: '标准覆盖看板', icon: 'check' },
  { group: '标准与手册', path: 'std/trace', title: '六维贯通关联视图', icon: 'link' },
  { group: '标准与手册', path: 'rulebook/list', title: '实施细则领域库', icon: 'manual' },
  { group: '标准与手册', path: 'rulebook/checklist', title: '内控检查表题库', icon: 'check' },
  { group: '风险预警', path: 'profile2/watch', title: '风险瞭望台', icon: 'radar' },
  { group: '风险预警', path: 'warn/indicator', title: '预警指标字典', icon: 'warn' },
  { group: '风险预警', path: 'warn/rule', title: '预警规则配置', icon: 'rule' },
  { group: '风险预警', path: 'warn/event', title: '预警事件', icon: 'alert' },
  { group: '风险预警', path: 'warn/ticket', title: '预警工单', icon: 'ticket' },
  { group: '风险预警', path: 'warn/index', title: '风险预警指数', icon: 'index' },
  { group: '合规管理', path: 'compliance/gov', title: '合规治理', icon: 'comply' },
  { group: '合规管理', path: 'compliance/obligation', title: '合规义务库', icon: 'doc' },
  { group: '合规管理', path: 'compliance/risk', title: '合规风险点库', icon: 'risk' },
  { group: '合规管理', path: 'compliance/law-change', title: '法规变更跟踪', icon: 'law' },
  { group: '合规管理', path: 'compliance/review', title: '合规审查工作台', icon: 'review' },
  { group: '合规管理', path: 'compliance/check', title: '合规检查', icon: 'shield' },
  { group: '合规管理', path: 'compliance/case', title: '合规案件', icon: 'case' },
  { group: '合规管理', path: 'compliance/penalty', title: '合规处罚台账', icon: 'penalty' },
  { group: '合规管理', path: 'compliance/whistle', title: '举报保护', icon: 'whistle' },
  { group: '合规管理', path: 'compliance/training', title: '合规培训与承诺', icon: 'train' },
  { group: '制度与授权', path: 'control/policy', title: '制度库', icon: 'doc' },
  { group: '制度与授权', path: 'sod/authority', title: '授权矩阵', icon: 'matrix' },
  { group: '制度与授权', path: 'sod/catalog', title: '不相容岗位清单库', icon: 'matrix' },
  { group: '制度与授权', path: 'sod/assess', title: 'SoD 年度自评与抽查', icon: 'bench' },
  { group: '监管科技', path: 'regtech/news', title: '监管资讯', icon: 'warn' },
  { group: '监管科技', path: 'regtech/report', title: '监管报送', icon: 'report' },
  { group: '监管科技', path: 'regtech/inquiry', title: '监管问询', icon: 'talk' },
  { group: '监管科技', path: 'regtech/penalty', title: '监管处罚案例', icon: 'penalty' },
  { group: '审计计划', path: 'universe/list', title: '审计对象库', icon: 'universe' },
  { group: '审计计划', path: 'universe/assessment', title: '对象风险评估', icon: 'risk' },
  { group: '审计计划', path: 'plan/list', title: '年度审计计划', icon: 'plan' },
  { group: '审计计划', path: 'plan/monitor', title: '计划执行监控', icon: 'monitor' },
  { group: '审计计划', path: 'plan/rolling', title: '三年滚动计划', icon: 'plan' },
  { group: '审计项目与底稿', path: 'project/list', title: '审计项目列表', icon: 'project' },
  { group: '审计项目与底稿', path: 'pbc/list', title: 'PBC 资料清单', icon: 'doc' },
  { group: '审计项目与底稿', path: 'portal/pbc', title: '被审计单位资料门户', icon: 'report' },
  { group: '审计项目与底稿', path: 'finding/list', title: '审计发现', icon: 'finding' },
  { group: '审计项目与底稿', path: 'workpaper/templates', title: '底稿模板库', icon: 'doc' },
  { group: '审计项目与底稿', path: 'workpaper/library', title: '底稿检索库', icon: 'paper' },
  { group: '审计项目与底稿', path: 'workpaper/qa', title: '底稿 QA 检查', icon: 'shield' },
  { group: '审计项目与底稿', path: 'evidence/list', title: '证据台账', icon: 'evidence' },
  { group: '审计项目与底稿', path: 'interview/list', title: '访谈与会议', icon: 'talk' },
  { group: '审计项目与底稿', path: 'archive/list', title: '审计档案', icon: 'archive' },
  { group: '整改与问责', path: 'issue/list', title: '问题台账', icon: 'issue' },
  { group: '整改与问责', path: 'remediation/my', title: '我的整改任务', icon: 'fix' },
  { group: '整改与问责', path: 'remediation/dashboard', title: '整改看板', icon: 'dashboard' },
  { group: '整改与问责', path: 'remediation/escalation', title: '督办中心', icon: 'alert' },
  { group: '整改与问责', path: 'accountability/list', title: '问责建议', icon: 'finding' },
  { group: '整改与问责', path: 'clue/list', title: '线索移送', icon: 'clue' },
  // 20261227：专项审计 2.0（11 大类 / 46 类专项）——新增专项审计中心 Hub 与 23 类新增专项专题，按分类顺序排列。
  { group: '专项审计', path: 'special/center', title: '专项审计中心', icon: 'dashboard' },
  // 责任与治理
  { group: '专项审计', path: 'special/econ-resp', title: '经济责任审计', icon: 'project' },
  { group: '专项审计', path: 'special/policy', title: '政策落实跟踪审计', icon: 'doc' },
  { group: '专项审计', path: 'special/performance', title: '绩效审计', icon: 'bench' },
  { group: '专项审计', path: 'special/followup', title: '整改回头看审计', icon: 'review' },
  // 财务与收支
  { group: '专项审计', path: 'special/finance', title: '财务收支审计', icon: 'debt' },
  { group: '专项审计', path: 'special/budget', title: '预算执行审计', icon: 'plan' },
  { group: '专项审计', path: 'special/expense', title: '费用资金审计', icon: 'debt' },
  { group: '专项审计', path: 'special/receivable', title: '收入与应收审计', icon: 'index' },
  { group: '专项审计', path: 'special/tax', title: '税务与发票审计', icon: 'law' },
  { group: '专项审计', path: 'special/rd', title: '科研经费审计', icon: 'model' },
  { group: '专项审计', path: 'special/funds', title: '专项资金审计', icon: 'limit' },
  { group: '专项审计', path: 'special/comp', title: '薪酬与三公经费审计', icon: 'team' },
  // 工程与采购
  { group: '专项审计', path: 'special/eng', title: '工程审计', icon: 'box' },
  { group: '专项审计', path: 'special/bidding', title: '招投标审计', icon: 'handshake' },
  { group: '专项审计', path: 'special/contract', title: '合同采购审计', icon: 'doc' },
  { group: '专项审计', path: 'special/supply', title: '供应商与供应链审计', icon: 'chain' },
  // 资金与资产
  { group: '专项审计', path: 'special/treasury', title: '资金与司库审计', icon: 'limit' },
  { group: '专项审计', path: 'special/asset', title: '资产与存货审计', icon: 'universe' },
  { group: '专项审计', path: 'special/trade', title: '融资性贸易审计', icon: 'alert' },
  // 投资与资本
  { group: '专项审计', path: 'special/inv', title: '投资后评价', icon: 'strategy' },
  { group: '专项审计', path: 'special/equity', title: '股权投资与并购审计', icon: 'strategy' },
  { group: '专项审计', path: 'special/loss', title: '亏损企业治理审计', icon: 'bench' },
  // 境外与国际化
  { group: '专项审计', path: 'special/overseas', title: '境外审计', icon: 'penetrate' },
  // IT 与数据
  { group: '专项审计', path: 'special/it', title: 'IT 审计', icon: 'matrix' },
  { group: '专项审计', path: 'special/cyber', title: '网络安全与数据合规审计', icon: 'shield' },
  { group: '专项审计', path: 'special/digital', title: '数字化转型与数据资产审计', icon: 'ops' },
  // 舞弊与合规
  { group: '专项审计', path: 'special/fraud', title: '反舞弊专项审计', icon: 'clue' },
  { group: '专项审计', path: 'special/compliance', title: '合规管理专项审计', icon: 'comply' },
  // 安全与可持续
  { group: '专项审计', path: 'special/ehs', title: '安全环保与双碳审计', icon: 'tree' },
  { group: '专项审计', path: 'special/natural', title: '自然资源资产离任审计', icon: 'tree' },
  // 迎检与保障
  { group: '专项审计', path: 'special/inspection', title: '迎检管理', icon: 'check' },
  { group: '董事会审计', path: 'board/pack', title: '董事会审计包', icon: 'box' },
  { group: '董事会审计', path: 'board/meeting', title: '董事会会议管理', icon: 'grc' },
  { group: '董事会审计', path: 'board/pre-review', title: '会前预审', icon: 'review' },
  { group: '董事会审计', path: 'board/resolution', title: '决议跟踪', icon: 'check' },
  { group: '董事会审计', path: 'board/duty', title: '董事履职记录', icon: 'manual' },
  { group: '董事会审计', path: 'board/inquiry', title: '质询与问询', icon: 'talk' },
  { group: '穿透式监督', path: 'supervision/penetration', title: '穿透式监管', icon: 'penetrate' },
  { group: '穿透式监督', path: 'linkage/indicator', title: '指标×风险联动', icon: 'link' },
  { group: '穿透式监督', path: 'penetration/org', title: '组织穿透', icon: 'tree' },
  { group: '穿透式监督', path: 'penetration/metric', title: '指标穿透', icon: 'limit' },
  { group: '穿透式监督', path: 'penetration/loop', title: '穿透闭环', icon: 'chain' },
  { group: '舞弊与廉洁', path: 'fraud/risk', title: '舞弊风险库', icon: 'risk' },
  { group: '舞弊与廉洁', path: 'portal/report', title: '举报入口', icon: 'whistle' },
  { group: '舞弊与廉洁', path: 'fraud/ticket', title: '举报办理工作台', icon: 'ticket' },
  { group: '舞弊与廉洁', path: 'fraud/investigation', title: '调查项目管理', icon: 'finding' },
  { group: '舞弊与廉洁', path: 'fraud/conflict', title: '利益冲突申报', icon: 'shield' },
  { group: '舞弊与廉洁', path: 'fraud/integrity', title: '廉洁承诺签署', icon: 'manual' },
  { group: '保证协同与外审', path: 'assurance/map', title: '保证地图', icon: 'tree' },
  { group: '保证协同与外审', path: 'assurance/plan', title: '年度保证计划', icon: 'plan' },
  { group: '保证协同与外审', path: 'assurance/one-issue', title: '问题一本账', icon: 'issue' },
  { group: '保证协同与外审', path: 'assurance/synergy', title: '监督协同', icon: 'grc' },
  { group: '保证协同与外审', path: 'assurance/external', title: '外部审计协同', icon: 'handshake' },
  { group: '保证协同与外审', path: 'external/access', title: '外部账号授权', icon: 'key' },
  { group: '保证协同与外审', path: 'external/finding', title: '外审发现', icon: 'finding' },
  { group: '数据审计', path: 'analytics/source', title: '数据源登记', icon: 'box' },
  { group: '数据审计', path: 'analytics/collect', title: '数据采集任务', icon: 'flow' },
  { group: '数据审计', path: 'analytics/model', title: '审计模型设计器', icon: 'matrix' },
  { group: '数据审计', path: 'analytics/run', title: '模型运行与结果', icon: 'sim' },
  { group: '数据审计', path: 'analytics/doubt', title: '审计疑点列表', icon: 'clue' },
  { group: '数据审计', path: 'analytics/alert', title: '数据预警中心', icon: 'alert' },
  { group: '数据审计', path: 'analytics/analysis', title: '自助分析', icon: 'tree' },
  { group: '数据审计', path: 'analytics/security', title: '数据安全与脱敏', icon: 'shield' },
  { group: 'AI 与自动化', path: 'copilot/suggestions', title: 'AI 建议中心', icon: 'doc' },
  { group: 'AI 与自动化', path: 'copilot/trace', title: 'AI 轨迹查看', icon: 'link' },
  { group: 'AI 与自动化', path: 'copilot/eval', title: 'EvalOps 评测控制台', icon: 'check' },
  { group: 'AI 与自动化', path: 'copilot/governance', title: '模型治理', icon: 'shield' },
  { group: 'AI 与自动化', path: 'quant/mining', title: '流程挖掘', icon: 'flow' },
  { group: 'AI 与自动化', path: 'processmining/ccm', title: '持续监控 CCM', icon: 'monitor' },
  { group: 'AI 与自动化', path: 'automation/rpa', title: 'RPA 机器人', icon: 'box' },
  { group: 'AI 与自动化', path: 'automation/idp', title: '智能文档处理', icon: 'doc' },
  { group: '质量与保密', path: 'quality/program', title: '质量体系与检查计划', icon: 'check' },
  { group: '质量与保密', path: 'quality/score', title: '审计质量评分', icon: 'bench' },
  { group: '质量与保密', path: 'quality/log', title: '操作日志检索', icon: 'clock' },
  { group: '质量与保密', path: 'quality/secrecy', title: '保密与密级配置', icon: 'shield' },
  { group: '审计资源与人才', path: 'resource/staff', title: '审计人员库', icon: 'team' },
  { group: '审计资源与人才', path: 'resource/plan', title: '资源排期与负荷', icon: 'clock' },
  { group: '审计资源与人才', path: 'timesheet/my', title: '我的工时填报', icon: 'paper' },
  { group: '审计资源与人才', path: 'timesheet/approve', title: '工时审批', icon: 'check' },
  { group: '审计资源与人才', path: 'resource/org', title: '审计机构与制度', icon: 'grc' },
  { group: '审计资源与人才', path: 'talent/staff', title: '人才档案', icon: 'team' },
  { group: '审计资源与人才', path: 'talent/expert', title: '专家库', icon: 'profile' },
  { group: '审计资源与人才', path: 'knowledge/law', title: '法规库', icon: 'law' },
  { group: '审计资源与人才', path: 'knowledge/rag', title: '法规智能问答', icon: 'talk' },
  { group: '系统配置', path: 'config/scope', title: '项目隔离与外部账号', icon: 'shield' },
  { group: '系统配置', path: 'config/template', title: '文书模板', icon: 'paper' },
  { group: '系统配置', path: 'config/integration', title: '开放应用与 Webhook', icon: 'link' },
  { group: '系统配置', path: 'platform/center', title: '审计平台运营中心', icon: 'ops' },
  { group: '企业画像与信用', path: 'profile/enterprise', title: '企业全景画像', icon: 'profile' },
  { group: '企业画像与信用', path: 'partner/credit', title: '合作伙伴信用', icon: 'handshake' }
];

/** 低频入口：不在主菜单展开，统一归入“更多（低频）”，按业务域分组并按角色过滤。 */
export const AUDIT_MORE_GROUPS = [
  '战略与经营审计',
  'GRC 体系与文化',
  '合规深化与监管',
  '风险量化与监测',
  '内控监督与评价',
  '专项审计扩展',
  '监督与廉洁',
  '审计作业深化',
  '质量与人才',
  '数据与智能工具',
  '审计运行配置'
] as const;

export const AUDIT_MORE_GROUP_ROLES: Record<string, AuditNavRole[]> = {
  战略与经营审计: ['audit', 'leader'],
  'GRC 体系与文化': ['leader', 'risk', 'compliance', 'audit'],
  合规深化与监管: ['compliance', 'risk', 'audit'],
  风险量化与监测: ['leader', 'risk', 'compliance'],
  内控监督与评价: ['leader', 'risk', 'compliance', 'audit'],
  专项审计扩展: ['audit', 'leader'],
  监督与廉洁: ['leader', 'audit', 'compliance', 'risk'],
  审计作业深化: ['audit', 'admin'],
  质量与人才: ['audit', 'admin'],
  数据与智能工具: ['audit', 'risk', 'compliance', 'admin'],
  审计运行配置: ['audit', 'admin']
};

export const AUDIT_MORE_NAV: AuditNavItem[] = [
  { group: '风险量化与监测', path: 'quant/debt', title: '债务全景与穿透', icon: 'debt' },
  { group: '数据与智能工具', path: 'docai/center', title: '文档智能中心', icon: 'doc' },
  { group: '风险量化与监测', path: 'quant/inventory', title: '库存风险量化', icon: 'box' },
  { group: '战略与经营审计', path: 'strategy/eva', title: '战略—预算—投资', icon: 'strategy' },
  { group: '风险量化与监测', path: 'quant/contract', title: '合同风险感知', icon: 'law' },
  { group: '战略与经营审计', path: 'strategy/map', title: '战略联动地图', icon: 'chain' },
  { group: '战略与经营审计', path: 'strategy/forecast', title: '滚动预测引擎', icon: 'sim' },
  { group: '数据与智能工具', path: 'mobile-preview', title: '移动端 6 屏预览', icon: 'ops' },
  { group: '审计作业深化', path: 'logs', title: '操作留痕', icon: 'clock' },
  { group: '内控监督与评价', path: 'warn/benchmark', title: '预警对标管理', icon: 'bench' },
  { group: '风险量化与监测', path: 'warn/dq', title: '数据质量监控', icon: 'dq' },
  { group: '风险量化与监测', path: 'quant/scenario', title: '情景与压力测试', icon: 'scenario' },
  { group: '风险量化与监测', path: 'quant/sim', title: '蒙特卡洛模拟', icon: 'sim' },
  { group: '风险量化与监测', path: 'quant/health', title: '企业健康度', icon: 'radar' },
  { group: '风险量化与监测', path: 'quant/model-run', title: '审计模型运算中心', icon: 'model' },
  { group: '风险量化与监测', path: 'erm/limit-monitor', title: '限额监控台账', icon: 'limit' },
  { group: '合规深化与监管', path: 'compliance/manual', title: '合规手册与制度', icon: 'manual' },
  { group: '合规深化与监管', path: 'compliance/assess', title: '合规考核与免责', icon: 'check' },
  { group: '审计作业深化', path: 'plan/editor', title: '计划编辑器', icon: 'plan' },
  { group: '审计作业深化', path: 'plan/adjust', title: '计划调整', icon: 'plan' },
  { group: '审计作业深化', path: 'workpaper/borrow', title: '底稿借阅', icon: 'key' },
  { group: '数据与智能工具', path: 'analytics/governance', title: '数据治理与标准', icon: 'grc' },
  { group: '数据与智能工具', path: 'analytics/indicator', title: '审计指标库', icon: 'index' },
  { group: '数据与智能工具', path: 'analytics/monitor', title: '数据监测方案', icon: 'monitor' },
  { group: 'GRC 体系与文化', path: 'std/portal', title: '业务领域门户', icon: 'tree' },
  { group: 'GRC 体系与文化', path: 'std/handbook-version', title: '内控手册版本管理', icon: 'manual' },
  { group: '监督与廉洁', path: 'fraud/case', title: '舞弊案例警示教育', icon: 'case' },
  { group: '监督与廉洁', path: 'portal/report/query', title: '举报进度查询', icon: 'finding' },
  { group: '监督与廉洁', path: 'fraud/gift', title: '礼品登记与上交', icon: 'handshake' },
  { group: '监督与廉洁', path: 'fraud/graph', title: '廉洁关系图谱', icon: 'link' },
  { group: '质量与人才', path: 'resource/performance', title: '审计绩效考核', icon: 'bench' },
  { group: '质量与人才', path: 'knowledge/list', title: '审计知识库', icon: 'doc' },
  { group: '质量与人才', path: 'knowledge/achievement', title: '审计成果与建议库', icon: 'index' },
  { group: '审计作业深化', path: 'archive/borrow', title: '档案借阅与保管', icon: 'archive' },
  { group: '合规深化与监管', path: 'quality/compliance-check', title: '合规检查（轻量）', icon: 'law' },
  { group: '审计运行配置', path: 'config/calendar', title: '日历与节假日', icon: 'clock' },
  { group: '审计运行配置', path: 'config/notify', title: '消息模板与订阅', icon: 'warn' },
  { group: '审计作业深化', path: 'special/scene', title: '审计场景包中心', icon: 'box' },
  { group: '监督与廉洁', path: 'assurance/reliance', title: '依赖与利用', icon: 'link' },
  { group: '监督与廉洁', path: 'assurance/gap', title: '保证缺口分析', icon: 'alert' },
  { group: '监督与廉洁', path: 'assurance/inspection', title: '检查与督查', icon: 'check' },
  { group: '数据与智能工具', path: 'automation/agenttest', title: '智能体测试', icon: 'sim' },
  { group: '数据与智能工具', path: 'automation/gov', title: '自动化治理', icon: 'shield' },
  { group: '专项审计扩展', path: 'governance/data', title: '数据治理审计', icon: 'dq' },
  { group: '专项审计扩展', path: 'governance/privacy', title: '隐私保护审计', icon: 'shield' },
  { group: '专项审计扩展', path: 'governance/ai', title: 'AI 治理审计', icon: 'matrix' },
  { group: '专项审计扩展', path: 'governance/ai-audit', title: 'AI 审计作业', icon: 'index' },
  { group: '专项审计扩展', path: 'governance/ai-redteam', title: 'AI 红队测试', icon: 'alert' },
  { group: '专项审计扩展', path: 'governance/it', title: 'IT 治理审计', icon: 'ops' },
  { group: '专项审计扩展', path: 'governance/esg', title: 'ESG 审计', icon: 'tree' },
  { group: '专项审计扩展', path: 'governance/related', title: '关联交易审计', icon: 'link' },
  { group: '专项审计扩展', path: 'governance/overseas', title: '境外经营审计', icon: 'penetrate' },
  { group: '专项审计扩展', path: 'governance/emerging', title: '新兴风险审计', icon: 'radar' },
  { group: '战略与经营审计', path: 'strategy/audit', title: '战略审计', icon: 'strategy' },
  { group: '战略与经营审计', path: 'strategy/performance', title: '经营绩效审计', icon: 'bench' },
  { group: '战略与经营审计', path: 'strategy/management', title: '管理审计', icon: 'grc' },
  { group: '战略与经营审计', path: 'strategy/value', title: '价值审计', icon: 'chain' },
  { group: '战略与经营审计', path: 'strategy/investment', title: '投资审计', icon: 'box' },
  { group: '战略与经营审计', path: 'strategy/econ-resp', title: '战略经济责任审计', icon: 'project' },
  { group: '战略与经营审计', path: 'strategy/research', title: '战略研究', icon: 'doc' },
  { group: '战略与经营审计', path: 'strategy/diagnosis', title: '战略诊断', icon: 'radar' },
  { group: '监督与廉洁', path: 'penetration/model', title: '模型穿透', icon: 'matrix' },
  { group: '监督与廉洁', path: 'penetration/synergy', title: '穿透协同', icon: 'grc' },
  { group: '监督与廉洁', path: 'penetration/hierarchy', title: '层级穿透', icon: 'penetrate' },
  { group: '质量与人才', path: 'quality/charter', title: '审计章程', icon: 'manual' },
  { group: '质量与人才', path: 'quality/qaip', title: '质量保证与改进程序', icon: 'check' },
  { group: '质量与人才', path: 'quality/cqm', title: '质量控制手册', icon: 'doc' },
  { group: '质量与人才', path: 'quality/iaq', title: '内部质量评估', icon: 'bench' },
  { group: '质量与人才', path: 'quality/backcheck', title: '复盘回检', icon: 'review' },
  { group: '质量与人才', path: 'quality/post-review', title: '项目后评审', icon: 'finding' },
  { group: '质量与人才', path: 'quality/kpi', title: '质量 KPI', icon: 'index' },
  { group: '质量与人才', path: 'quality/eqa', title: '外部质量评估', icon: 'handshake' },
  { group: '质量与人才', path: 'quality/methodology', title: '审计方法论', icon: 'rule' },
  { group: '质量与人才', path: 'talent/competency', title: '胜任力模型', icon: 'radar' },
  { group: '质量与人才', path: 'talent/training', title: '培训管理', icon: 'train' },
  { group: '质量与人才', path: 'knowledge/graph', title: '审计知识图谱', icon: 'link' },
  { group: '质量与人才', path: 'knowledge/case', title: '审计案例库', icon: 'case' },
  { group: '质量与人才', path: 'knowledge/contrib', title: '知识贡献激励', icon: 'fix' },
  { group: '监督与廉洁', path: 'board/opinion', title: '审计意见', icon: 'doc' },
  { group: '监督与廉洁', path: 'board/evaluation', title: '董事会评价', icon: 'bench' },
  { group: '合规深化与监管', path: 'regtech/simulation', title: '合规沙盘模拟', icon: 'sim' },
  { group: '合规深化与监管', path: 'regtech/cert', title: '证照与资质', icon: 'key' },
  { group: 'GRC 体系与文化', path: 'grc/training', title: '内控培训', icon: 'train' },
  { group: 'GRC 体系与文化', path: 'grc/culture', title: '内控文化', icon: 'manual' },
  { group: 'GRC 体系与文化', path: 'grc/inspect', title: '内控检查', icon: 'check' },
  { group: 'GRC 体系与文化', path: 'grc/arch', title: 'GRC 架构总览', icon: 'grc' },
  { group: 'GRC 体系与文化', path: 'grc/lang', title: 'GRC 语言与定义', icon: 'doc' },
  { group: 'GRC 体系与文化', path: 'grc/synergy', title: 'GRC 协同', icon: 'link' },
  { group: 'GRC 体系与文化', path: 'grc/maturity', title: 'GRC 成熟度', icon: 'bench' },
  { group: 'GRC 体系与文化', path: 'grc/mgmt-review', title: '管理评审', icon: 'review' },
  { group: 'GRC 体系与文化', path: 'grc/env', title: 'GRC 环境扫描', icon: 'radar' },
  { group: 'GRC 体系与文化', path: 'grc/capability', title: 'GRC 能力模型', icon: 'box' },
  { group: 'GRC 体系与文化', path: 'grc/pilot', title: 'GRC 试点管理', icon: 'scenario' },
  { group: 'GRC 体系与文化', path: 'grc/improve', title: 'GRC 持续改进', icon: 'fix' },
  { group: 'GRC 体系与文化', path: 'grc/overseas', title: 'GRC 境外拓展', icon: 'penetrate' },
  { group: '内控监督与评价', path: 'ics/evaluate', title: '监督评价与三年全覆盖', icon: 'check' },
  { group: '内控监督与评价', path: 'ics/monitor', title: '季度跟踪与内控驾驶舱', icon: 'monitor' },
  { group: '内控监督与评价', path: 'mre/center', title: '重大经营风险事件报告中心', icon: 'alert' },
  { group: '内控监督与评价', path: 'mre/track', title: '重大风险事件跟踪与销号', icon: 'chain' },
  { group: '内控监督与评价', path: 'mre/standard', title: '分级标准与舆情评估', icon: 'rule' },
  { group: '合规深化与监管', path: 'cm2/cockpit', title: '合规管理驾驶舱', icon: 'dashboard' },
  { group: '合规深化与监管', path: 'cm2/risk', title: '合规义务与风险评估', icon: 'risk' },
  { group: '合规深化与监管', path: 'cm2/review', title: '合规审查与强制咨询', icon: 'review' },
  { group: '合规深化与监管', path: 'cm2/handbook', title: '合规手册与承诺申报', icon: 'manual' },
  { group: '合规深化与监管', path: 'cm2/operation', title: '合规运行管理', icon: 'ops' },
  { group: 'GRC 体系与文化', path: 'framework/checkup', title: '框架对标体检', icon: 'heat' }
];

/** 兼容旧代码：全部页面（高频 + 低频），用于 AI 助手按 path/title 定位任意历史页面。 */
export const AUDIT_NAV_ALL: AuditNavItem[] = [...AUDIT_NAV, ...AUDIT_MORE_NAV];

/**
 * 旧路由 → /audit 内部 AI 原生入口；旧地址仍可访问，不破坏书签与跨模块链接。
 * 20261228-AUDIT-100：旧地址只保留 AI 原生入口，不再跳往平台传统页面（external 恒为 false/省略）。
 */
export const AUDIT_LEGACY_REDIRECTS: Record<string, AuditLegacyRedirect> = {
  grc: { to: 'dashboard', tab: 'grc' },
  'control/dashboard': { to: 'dashboard', tab: 'control' },
  'grc/workbench': { to: 'dashboard', tab: 'workbench' },
  'ics/workbench': { to: 'dashboard', tab: 'ics' },
  'grc/policy': { to: 'control/policy', tab: 'grc' },
  'grc/authority': { to: 'sod/authority', tab: 'system' },
  'rulebook/auth-matrix': { to: 'sod/authority', tab: 'approval' },
  'rcm/matrix': { to: 'rcm/list', tab: 'matrix' },
  'grc/control-merge': { to: 'rcm/list', tab: 'merge' },
  'quant/profile': { to: 'profile/enterprise', tab: 'risk' },
  'profile/intel': { to: 'profile/enterprise', tab: 'intel' },
  'partner2/profile': { to: 'partner/credit', tab: 'profile' },
  'std/risk-map': { to: 'risk/heatmap' },
  'erm/portfolio': { to: 'risk/heatmap' },
  'platform/mining-ext': { to: 'quant/mining' },
  'processmining/view': { to: 'quant/mining' },
  'penetration/transfer': { to: 'clue/list' },
  'grc/culture-activity': { to: 'grc/culture' },
  'evaluation/report': { to: 'report-center', tab: 'evaluation' },
  'grc/eval-report': { to: 'report-center', tab: 'evaluation' },
  'erm/report': { to: 'report-center', tab: 'risk' },
  'grc/risk-report': { to: 'report-center', tab: 'grc-risk' },
  'grc/report': { to: 'report-center', tab: 'grc' },
  'report/list': { to: 'report-center', tab: 'audit' },
  'warn/report': { to: 'report-center', tab: 'warning' },
  'compliance/report': { to: 'report-center', tab: 'compliance' },
  'assurance/report': { to: 'report-center', tab: 'assurance' },
  'config/role': { to: 'config/scope' },
  'config/flow': { to: 'control/process' },
  'config/form': { to: 'config/template' },
  'config/ai': { to: 'copilot/governance' },
  'config/rule': { to: 'control/policy' },
  'config/job': { to: 'automation/rpa' },
  'config/monitor': { to: 'platform/center' },
  'config/tenant': { to: 'config/scope' },
  'copilot/models': { to: 'copilot/governance' },
  'copilot/scenes': { to: 'copilot/suggestions' },
  'copilot/experiments': { to: 'copilot/eval' },
  'automation/connector': { to: 'automation/rpa' },
  'automation/orch': { to: 'automation/rpa' },
  'platform/model-plugin': { to: 'platform/center' },
  'platform/indicator-page': { to: 'analytics/indicator' },
  'platform/display-governance': { to: 'analytics/indicator' },
  'platform/correction': { to: 'analytics/alert' }
};

export const AUDIT2_NAV_META = {
  categories: 7,
  groups: 24,
  // 20261227：专项审计 2.0 扩展（专项审计 8 → 32 项，新增专项审计中心 Hub + 23 类专项）→ 高频 153 + 24 = 177
  primary: 177,
  more: 106,
  redirects: 44
} as const;

export const AUDIT_ICONS: Record<string, string> = {
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  tree: 'M6 3v12M6 9h6M18 3v6M12 15v6M6 15h12',
  risk: 'M12 3l9 16H3zM12 9v5M12 17h.01',
  heat: 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4zM16 16h4v4h-4z',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4',
  matrix: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2',
  grc: 'M4 20V9l8-5 8 5v11M8 20v-6h8v6M9 11h6',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  penetrate: 'M4 5h16M7 5v5a5 5 0 0 0 10 0V5M12 15v5M8 20h8',
  profile: 'M4 5h16v14H4zM4 9h16M9 9v10',
  radar: 'M12 12l6-6M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5',
  debt: 'M4 6h16v12H4zM4 10h16M8 14h4',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  handshake: 'M3 12l4-4 5 4 5-4 4 4M7 14l4 4 4-4',
  box: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  model: 'M9 3h6v3h3v6h-3v3H9v-3H6V6h3zM9 9h6v6H9zM12 15v6',
  strategy: 'M4 20V4M4 20h16M8 16l4-5 3 3 5-7',
  ops: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1c.6.5 1.3.9 2 1.2L10 21h4l.6-2.7c.7-.3 1.4-.7 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z',
  flow: 'M4 6h10M4 12h16M4 18h7M18 6l3 3-3 3M18 12l3 3-3 3',
  rule: 'M9 4h6M9 4v16M9 12h6M15 4v16',
  alert: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0',
  defect: 'M12 3l9 16H3zM12 9v5M12 17h.01',
  report: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  key: 'M14 10a4 4 0 1 1-4 4M14 10l6 6M18 12l3-3M16 14l2-2',
  finding: 'M4 21V4M4 4h12l-2 4 2 4H4',
  // 20261225-chenweihua：子页面建设新增图标（24×24 线性路径）
  warn: 'M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6M10 19a2 2 0 0 0 4 0',
  ticket: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4zM10 6v12',
  index: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  bench: 'M4 18h4v-6H4zM10 18h4V6h-4zM16 18h4v-9h-4zM2 20h20',
  dq: 'M12 3a9 9 0 1 0 9 9M12 7v5l3 2M17 3l4 4-4 4',
  limit: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 12l5-4M12 12v7',
  chain: 'M9 15l6-6M8 10l-2 2a4 4 0 0 0 6 6l2-2M16 14l2-2a4 4 0 0 0-6-6l-2 2',
  scenario: 'M3 17l5-6 4 4 6-8M18 7h4v4M3 21h18',
  sim: 'M4 20V6M4 20h16M8 16c3 0 3-8 6-8s3 5 6 5',
  comply: 'M12 3v18M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0zM7 4h10',
  law: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7M4 7l-1 1 1 1',
  review: 'M5 3h10l4 4v14H5zM9 11h6M9 15h4M15 3v4h4',
  case: 'M4 7h16v13H4zM9 7V5h6v2M4 12h16',
  penalty: 'M12 3l9 5v8l-9 5-9-5V8zM12 8v5M12 16h.01',
  whistle: 'M4 10v4h3l6 4V6L7 10zM17 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  manual: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM8 4v16M11 9h5M11 13h5',
  train: 'M3 9l9-5 9 5-9 5zM7 12v4c2 2 8 2 10 0v-4M21 9v6',
  check: 'M4 12l5 5L20 6',
  monitor: 'M3 4h18v13H3zM8 21h8M12 17v4M7 12l3-3 3 3 4-5',
  universe: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5',
  plan: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h3M8 17h6',
  project: 'M3 7h7l2 2h9v11H3zM3 7V5h4',
  team: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 20c0-3 3-5 6-5s6 2 6 5M16 11a2.5 2.5 0 1 0 0-5M15 15c3 0 7 2 7 5',
  paper: 'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h8M8 8h3',
  evidence: 'M5 4h9l5 5v11H5zM9 4v5h5M9 14h6M9 17h4M3 8v12',
  talk: 'M4 5h16v10H9l-5 4zM8 9h8M8 12h5',
  issue: 'M5 21V4M5 5h13l-2 4 2 4H5',
  fix: 'M14 6l4 4-8 8-4 1 1-4zM17 3l4 4M4 20h6',
  clue: 'M3 11l18-8-8 18-3-7z',
  archive: 'M3 5h18v4H3zM5 9h14v11H5zM9 13h6'
};

/* ============================================================================
 * 20261227-W5：AI 原生 4.0 主侧栏收敛（≤6 主入口）。
 * 旧 7 大类 / 24 分组 / 283 项数据（AUDIT_NAV / AUDIT_MORE_NAV /
 * AUDIT_LEGACY_REDIRECTS）全部保留，仅收纳进「全部工具 / 传统视图」抽屉与
 * Ctrl+K 命令面板，不再平铺在主侧栏（规范 §7.2）。
 * 注意：path 必须是 routes/index.ts 中真实注册的 /audit 子路由（含 query 时
 * 仅用于跳转，高亮匹配按 pathname 处理）。
 * ========================================================================== */

export interface AuditPrimaryEntryChild {
  key: string;
  /** 文案走 i18n messages.sidebar.objectChildren[key] */
  labelKey: string;
  path: string;
  icon: string;
}

export interface AuditPrimaryEntry {
  key: string;
  /** 文案走 i18n messages.sidebar[key] */
  titleKey: 'workspace' | 'myTasks' | 'objectCenter' | 'reports' | 'oversight' | 'config';
  /** 真实传统路由（workspace 为 AI 工作台）；可带 query */
  path: string;
  icon: string;
  /** 仅对象中心等需要二级切换时配置 */
  children?: AuditPrimaryEntryChild[];
  /** 该主入口在哪些角色视角显示；缺省全员可见 */
  roles?: AuditNavRole[];
}

export const AUDIT_PRIMARY_ENTRIES: AuditPrimaryEntry[] = [
  {
    key: 'workspace',
    titleKey: 'workspace',
    path: '/audit/workspace',
    icon: 'dashboard'
  },
  {
    key: 'tasks',
    titleKey: 'myTasks',
    // 20261228-R4：由 AI 原生工作台「我的任务」受控视图承接（view=tasks），不再直跳旧工时页
    path: '/audit/workspace?view=tasks',
    icon: 'clock'
  },
  {
    key: 'objects',
    titleKey: 'objectCenter',
    // R4：主行进入对象中心受控视图；二级带 type 切换风险/项目/问题/整改/底稿/证据/控制
    path: '/audit/workspace?view=objects',
    icon: 'universe',
    children: [
      { key: 'risk', labelKey: 'risk', path: '/audit/workspace?view=objects&type=risk', icon: 'risk' },
      { key: 'project', labelKey: 'project', path: '/audit/workspace?view=objects&type=project', icon: 'project' },
      { key: 'finding', labelKey: 'finding', path: '/audit/workspace?view=objects&type=finding', icon: 'finding' },
      { key: 'remediation', labelKey: 'remediation', path: '/audit/workspace?view=objects&type=remediation', icon: 'fix' },
      { key: 'workpaper', labelKey: 'workpaper', path: '/audit/workspace?view=objects&type=workpaper', icon: 'paper' },
      { key: 'evidence', labelKey: 'evidence', path: '/audit/workspace?view=objects&type=evidence', icon: 'evidence' },
      { key: 'control', labelKey: 'control', path: '/audit/workspace?view=objects&type=control', icon: 'shield' }
    ]
  },
  {
    key: 'reports',
    titleKey: 'reports',
    // R4：报告与成果受控视图（view=reports）
    path: '/audit/workspace?view=reports',
    icon: 'report'
  },
  {
    key: 'oversight',
    titleKey: 'oversight',
    // R4：监督与治理受控视图（view=governance），旧 GRC 看板仅由传统视图入口可达
    path: '/audit/workspace?view=governance',
    icon: 'penetrate'
  },
  {
    key: 'config',
    titleKey: 'config',
    // R4：系统配置受控视图（view=config），旧配置页仅由传统视图入口可达
    path: '/audit/workspace?view=config',
    icon: 'ops'
  }
];

/** 全部工具抽屉分组：复用旧 7 大类与其分组，供 W5 新侧栏抽屉渲染（不改旧数据）。 */
export const AUDIT_ALL_TOOL_CATEGORIES = AUDIT_CATEGORIES;

/** 判断主入口是否对当前角色可见（主入口默认全员可见，roles 仅作扩展位）。 */
export function isPrimaryEntryAllowed(entry: AuditPrimaryEntry, role: AuditNavRole): boolean {
  if (!entry.roles || entry.roles.length === 0 || role === 'all') return true;
  return entry.roles.includes(role);
}
