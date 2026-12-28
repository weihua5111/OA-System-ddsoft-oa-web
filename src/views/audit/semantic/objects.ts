/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 语义层 —— 对象类型与目录（契约文件，由 Organizer 冻结初版，W1 负责后续细化）。
 * 边界：纯 TS，不依赖 Vue / router / store / DOM（AUDIT-AI-NATIVE-4.0 §2.2）。
 * 同一对象在不同页面/能力/块中的数量、金额、状态必须来自同一语义/指标口径（§3.1）。
 */

/** §2.3 核心对象类型（14 类） */
export type AuditObjectType =
  | 'risk'
  | 'control'
  | 'project'
  | 'procedure'
  | 'finding'
  | 'evidence'
  | 'workpaper'
  | 'remediation'
  | 'regulation'
  | 'org'
  | 'special_type'
  | 'report'
  | 'task'
  | 'approval';

/** 对象引用（块 sourceRefs / 能力入参 / 审批参数通用） */
export interface AuditObjectRef {
  type: AuditObjectType;
  id: string;
  title?: string;
  /** 可选的旧页面深链 */
  route?: string;
  /** 指标引用时携带统一指标 key（§3.2） */
  metricKey?: string;
}

export type AuditObjectFieldType = 'string' | 'number' | 'boolean' | 'date' | 'enum' | 'ref' | 'refs';

export interface AuditObjectField {
  key: string;
  label: string;
  type: AuditObjectFieldType;
  /** type=enum 时的合法值 */
  options?: string[];
  /** type=ref/refs 时的目标对象类型 */
  objectType?: AuditObjectType;
  unit?: string;
  required?: boolean;
}

export interface AuditObjectRelation {
  name: string;
  label: string;
  target: AuditObjectType;
  cardinality: 'one' | 'many';
}

export interface AuditObjectDef {
  type: AuditObjectType;
  /** 中文对象名 */
  title: string;
  /** 对象 ID 前缀（如 RSK / CTL / PRJ …） */
  idPrefix: string;
  description: string;
  /** 对象状态枚举（只读/写能力校验沿用） */
  statuses: string[];
  /** 必要字段定义（§3.1 表） */
  fields: AuditObjectField[];
  /** 对象关联（§3.1 表「必须关联」） */
  relations: AuditObjectRelation[];
  /** 传统视图中该对象的主列表路由（深链兜底） */
  fallbackRoutes: string[];
  /** 覆盖该对象读/分析/写的主要能力 ID（与 capabilities/registry 对齐） */
  capabilities: string[];
  /** 对象可用的统一指标 key（与 semantic/metrics 对齐，可含通配前缀） */
  metrics: string[];
}

/** §3.1 最小对象集合（全部 14 类，顺序固定，覆盖矩阵按此枚举） */
export const AUDIT_OBJECT_TYPES: AuditObjectType[] = [
  'risk',
  'control',
  'project',
  'procedure',
  'finding',
  'evidence',
  'workpaper',
  'remediation',
  'regulation',
  'org',
  'special_type',
  'report',
  'task',
  'approval'
];

/** 对象目录（v1 初版：字段/关联/状态/兜底路由/能力 ID 与规范 §3.1、§4.2 对齐） */
export const AUDIT_OBJECT_DEFS: Record<AuditObjectType, AuditObjectDef> = {
  risk: {
    type: 'risk',
    title: '风险',
    idPrefix: 'RSK',
    description: '内控风险对象：风险维度、固有/剩余分值、等级、责任人、状态',
    statuses: ['OPEN', 'ASSESSING', 'MITIGATING', 'CLOSED'],
    fields: [
      { key: 'id', label: '风险编号', type: 'string', required: true },
      { key: 'title', label: '风险标题', type: 'string', required: true },
      { key: 'dimension', label: '风险维度', type: 'enum', options: ['战略', '财务', '运营', '合规', '法律', '安全', 'IT', '廉洁'] },
      { key: 'inherentScore', label: '固有风险分值', type: 'number' },
      { key: 'residualScore', label: '剩余风险分值', type: 'number' },
      { key: 'level', label: '风险等级', type: 'enum', options: ['HIGH', 'MID', 'LOW'] },
      { key: 'owner', label: '责任人', type: 'string' },
      { key: 'status', label: '状态', type: 'enum', options: ['OPEN', 'ASSESSING', 'MITIGATING', 'CLOSED'] }
    ],
    relations: [
      { name: 'controls', label: '控制', target: 'control', cardinality: 'many' },
      { name: 'org', label: '组织', target: 'org', cardinality: 'one' },
      { name: 'projects', label: '项目', target: 'project', cardinality: 'many' },
      { name: 'findings', label: '问题', target: 'finding', cardinality: 'many' },
      { name: 'remediations', label: '整改', target: 'remediation', cardinality: 'many' }
    ],
    fallbackRoutes: ['/audit/risk/list', '/audit/risk/heatmap'],
    capabilities: ['audit.risk.list', 'audit.risk.get', 'audit.risk.analyze', 'audit.object.search', 'audit.object.get'],
    metrics: ['risk.total', 'risk.high', 'risk.mid', 'risk.low']
  },
  control: {
    type: 'control',
    title: '控制',
    idPrefix: 'CTL',
    description: '内控控制点：执行方式、有效性、RCM 映射',
    statuses: ['EFFECTIVE', 'EXCEPTION', 'NA'],
    fields: [
      { key: 'id', label: '控制编号', type: 'string', required: true },
      { key: 'title', label: '控制点', type: 'string', required: true },
      { key: 'executionMode', label: '执行方式', type: 'enum', options: ['人工', '系统', '混合'] },
      { key: 'effectiveness', label: '有效性', type: 'enum', options: ['EFFECTIVE', 'EXCEPTION', 'NA'] },
      { key: 'rcmMapping', label: 'RCM 映射', type: 'string' }
    ],
    relations: [
      { name: 'risks', label: '风险', target: 'risk', cardinality: 'many' },
      { name: 'procedures', label: '程序', target: 'procedure', cardinality: 'many' },
      { name: 'evidences', label: '证据', target: 'evidence', cardinality: 'many' }
    ],
    fallbackRoutes: ['/audit/control/list', '/audit/rcm/matrix'],
    capabilities: ['audit.control.list', 'audit.control.get', 'audit.rcm.summary', 'audit.object.search'],
    metrics: ['control.total', 'control.effective', 'control.exception']
  },
  project: {
    type: 'project',
    title: '审计项目',
    idPrefix: 'PRJ',
    description: '审计项目：被审计单位、组长、期间、状态、进度、金额',
    statuses: ['PLANNED', 'ONGOING', 'REPORTING', 'RECTIFYING', 'CLOSED', 'SUSPENDED'],
    fields: [
      { key: 'id', label: '项目编号', type: 'string', required: true },
      { key: 'name', label: '项目名称', type: 'string', required: true },
      { key: 'auditedOrg', label: '被审计单位', type: 'string' },
      { key: 'leader', label: '组长', type: 'string' },
      { key: 'period', label: '期间', type: 'string' },
      { key: 'status', label: '状态', type: 'enum', options: ['PLANNED', 'ONGOING', 'REPORTING', 'RECTIFYING', 'CLOSED', 'SUSPENDED'] },
      { key: 'progress', label: '进度', type: 'number', unit: '%' },
      { key: 'amountWan', label: '涉及金额', type: 'number', unit: '万元' }
    ],
    relations: [
      { name: 'specialType', label: '专项类型', target: 'special_type', cardinality: 'one' },
      { name: 'procedures', label: '程序', target: 'procedure', cardinality: 'many' },
      { name: 'findings', label: '问题', target: 'finding', cardinality: 'many' },
      { name: 'workpapers', label: '底稿', target: 'workpaper', cardinality: 'many' }
    ],
    // 路由现状（router/routes/index.ts）：无 /audit/project/home 裸路由，列表为 project/list，详情为 project/:id/home
    fallbackRoutes: ['/audit/project/list', '/audit/special/center'],
    capabilities: ['audit.project.list', 'audit.project.get', 'audit.project.overview', 'audit.special.project.list'],
    metrics: ['project.total', 'project.active', 'project.ongoing', 'project.closed', 'project.highRisk']
  },
  procedure: {
    type: 'procedure',
    title: '审计程序',
    idPrefix: 'PRC',
    description: '审计程序：目标、步骤、证据要求、执行状态、执行人',
    statuses: ['NOT_STARTED', 'IN_PROGRESS', 'DONE', 'EXCEPTION'],
    fields: [
      { key: 'id', label: '程序编号', type: 'string', required: true },
      { key: 'objective', label: '目标', type: 'string' },
      { key: 'steps', label: '步骤', type: 'string' },
      { key: 'evidenceRequirement', label: '证据要求', type: 'string' },
      { key: 'status', label: '执行状态', type: 'enum', options: ['NOT_STARTED', 'IN_PROGRESS', 'DONE', 'EXCEPTION'] },
      { key: 'executor', label: '执行人', type: 'string' }
    ],
    relations: [
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'risks', label: '风险', target: 'risk', cardinality: 'many' },
      { name: 'workpapers', label: '底稿', target: 'workpaper', cardinality: 'many' }
    ],
    fallbackRoutes: ['/audit/quality/program'],
    capabilities: ['audit.procedure.list', 'audit.procedure.checklist'],
    metrics: ['procedure.total', 'procedure.done', 'procedure.rate']
  },
  finding: {
    type: 'finding',
    title: '审计问题',
    idPrefix: 'ISS',
    description: '审计发现/问题：定性、严重度、金额、状态、整改期限',
    statuses: ['OPEN', 'RECTIFYING', 'CLOSED'],
    fields: [
      { key: 'id', label: '问题编号', type: 'string', required: true },
      { key: 'title', label: '问题标题', type: 'string', required: true },
      { key: 'category', label: '定性', type: 'string' },
      { key: 'severity', label: '严重度', type: 'enum', options: ['HIGH', 'MID', 'LOW'] },
      { key: 'amountWan', label: '问题金额', type: 'number', unit: '万元' },
      { key: 'status', label: '状态', type: 'enum', options: ['OPEN', 'RECTIFYING', 'CLOSED'] },
      { key: 'dueAt', label: '整改期限', type: 'date' }
    ],
    relations: [
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'procedure', label: '程序', target: 'procedure', cardinality: 'one' },
      { name: 'evidences', label: '证据', target: 'evidence', cardinality: 'many' },
      { name: 'remediation', label: '整改', target: 'remediation', cardinality: 'one' }
    ],
    fallbackRoutes: ['/audit/issue/list', '/audit/finding/list'],
    capabilities: ['audit.finding.list', 'audit.finding.get', 'audit.finding.analyze', 'audit.special.finding.list'],
    metrics: ['finding.total', 'finding.open', 'finding.closed', 'finding.high', 'finding.amountWan']
  },
  evidence: {
    type: 'evidence',
    title: '审计证据',
    idPrefix: 'EVD',
    description: '审计证据：类型、来源、状态、关联对象',
    statuses: ['READY', 'PARTIAL', 'MISSING'],
    fields: [
      { key: 'id', label: '证据编号', type: 'string', required: true },
      { key: 'type', label: '证据类型', type: 'string' },
      { key: 'source', label: '来源', type: 'string' },
      { key: 'status', label: '状态', type: 'enum', options: ['READY', 'PARTIAL', 'MISSING'] },
      { key: 'related', label: '关联对象', type: 'refs' }
    ],
    relations: [
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'finding', label: '问题', target: 'finding', cardinality: 'one' },
      { name: 'workpaper', label: '底稿', target: 'workpaper', cardinality: 'one' }
    ],
    fallbackRoutes: ['/audit/evidence/list'],
    capabilities: ['audit.evidence.checklist', 'audit.evidence.gap'],
    metrics: ['evidence.ready', 'evidence.partial', 'evidence.missing']
  },
  workpaper: {
    type: 'workpaper',
    title: '审计底稿',
    idPrefix: 'WP',
    description: '审计底稿：索引、复核状态、版本、附件/引用',
    statuses: ['DRAFT', 'REVIEWING', 'REVIEWED', 'ARCHIVED'],
    fields: [
      { key: 'id', label: '底稿编号', type: 'string', required: true },
      { key: 'index', label: '索引', type: 'string' },
      { key: 'reviewStatus', label: '复核状态', type: 'enum', options: ['DRAFT', 'REVIEWING', 'REVIEWED', 'ARCHIVED'] },
      { key: 'version', label: '版本', type: 'string' },
      { key: 'attachments', label: '附件/引用', type: 'refs' }
    ],
    relations: [
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'procedures', label: '程序', target: 'procedure', cardinality: 'many' },
      { name: 'findings', label: '问题', target: 'finding', cardinality: 'many' },
      { name: 'evidences', label: '证据', target: 'evidence', cardinality: 'many' }
    ],
    // 路由现状：无 workpaper/list，底稿检索库为 workpaper/library（另有 templates/qa/editor）
    fallbackRoutes: ['/audit/workpaper/library', '/audit/workpaper/templates'],
    capabilities: ['audit.workpaper.list', 'audit.workpaper.draft'],
    // R1 收口（20261228）：workpaper.total/reviewed 由 semantic/sources/workpaper-demo.ts
    // 提供纯 TS 只读基线（逐条镜像 demo/ext/workpaper-ext.ts#seedWorkpapers 12 条，
    // REVIEWED 5 条）；W2 capabilities 统一复用 semantic 指标/快照出口，运行态可变的
    // 新建/复核数据由 capabilities 适配 reactive workpaper-ext 承载。
    metrics: ['workpaper.total', 'workpaper.reviewed']
  },
  remediation: {
    type: 'remediation',
    title: '整改任务',
    idPrefix: 'REC',
    description: '整改单：问题、责任人、期限、状态、验收',
    statuses: ['PENDING', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'REJECTED', 'CLOSED'],
    fields: [
      { key: 'id', label: '整改单号', type: 'string', required: true },
      { key: 'findingId', label: '问题', type: 'ref', objectType: 'finding' },
      { key: 'owner', label: '责任人', type: 'string' },
      { key: 'dueAt', label: '期限', type: 'date' },
      { key: 'status', label: '状态', type: 'enum', options: ['PENDING', 'IN_PROGRESS', 'SUBMITTED', 'VERIFIED', 'REJECTED', 'CLOSED'] },
      { key: 'acceptance', label: '验收', type: 'string' }
    ],
    relations: [
      { name: 'finding', label: '问题', target: 'finding', cardinality: 'one' },
      { name: 'ownerOrg', label: '责任组织', target: 'org', cardinality: 'one' },
      // §3.1「整改验证」：验收/复核动作通过审批对象承载（不新增对象类型）
      { name: 'verification', label: '整改验证与验收审批', target: 'approval', cardinality: 'one' },
      { name: 'verificationTask', label: '整改验证任务', target: 'task', cardinality: 'many' }
    ],
    fallbackRoutes: ['/audit/remediation/dashboard', '/audit/remediation/my'],
    capabilities: ['audit.remediation.list', 'audit.remediation.suggest', 'audit.remediation.create'],
    metrics: ['remediation.total', 'remediation.open']
  },
  regulation: {
    type: 'regulation',
    title: '法规/制度',
    idPrefix: 'REG',
    description: '法规/制度：条款、适用场景、效力',
    statuses: ['EFFECTIVE', 'DRAFT', 'REPEALED'],
    fields: [
      { key: 'id', label: '法规编号', type: 'string', required: true },
      { key: 'title', label: '名称', type: 'string', required: true },
      { key: 'clause', label: '条款', type: 'string' },
      { key: 'scenario', label: '适用场景', type: 'string' },
      { key: 'effectiveness', label: '效力', type: 'enum', options: ['EFFECTIVE', 'DRAFT', 'REPEALED'] }
    ],
    relations: [
      { name: 'procedures', label: '程序', target: 'procedure', cardinality: 'many' },
      { name: 'findings', label: '问题定性', target: 'finding', cardinality: 'many' },
      // §3.1「依据」：上位法/制度依据同样是 regulation 对象（自关联，不造新类型）
      { name: 'basisRegulations', label: '上位依据/制度依据', target: 'regulation', cardinality: 'many' }
    ],
    // 路由现状：合规义务库为 compliance/obligation（单数，无 obligations 复数路由）
    fallbackRoutes: ['/audit/rulebook/list', '/audit/compliance/obligation'],
    capabilities: ['audit.regulation.search', 'audit.compliance.obligation.list'],
    metrics: ['regulation.total']
  },
  org: {
    type: 'org',
    title: '组织',
    idPrefix: 'ORG',
    description: '组织：编码、名称、板块、层级、负责人；人员不单独建对象类型，通过负责人字段及 task/approval 关联表达',
    statuses: ['ACTIVE', 'INACTIVE'],
    fields: [
      { key: 'id', label: '组织编码', type: 'string', required: true },
      { key: 'name', label: '名称', type: 'string', required: true },
      { key: 'sector', label: '板块', type: 'string' },
      { key: 'level', label: '层级', type: 'string' },
      { key: 'leader', label: '负责人', type: 'string' }
    ],
    relations: [
      { name: 'projects', label: '项目', target: 'project', cardinality: 'many' },
      { name: 'risks', label: '风险', target: 'risk', cardinality: 'many' },
      // §3.1「人员」：不新增人员对象类型，组织成员/负责人经任务与审批对象间接关联
      { name: 'tasks', label: '人员承办任务（按负责人关联）', target: 'task', cardinality: 'many' },
      { name: 'approvals', label: '人员发起/审批（按申请人关联）', target: 'approval', cardinality: 'many' }
    ],
    // 路由现状：无 /audit/org/list；内控组织与职责为 grc/org，审计机构为 resource/org
    fallbackRoutes: ['/audit/grc/org', '/audit/resource/org'],
    capabilities: ['audit.org.list'],
    metrics: ['org.total']
  },
  special_type: {
    type: 'special_type',
    title: '专项类型',
    idPrefix: 'ZX',
    description: '46 类专项审计类型：分类、目标、范围、方法链、专项入口',
    statuses: ['ACTIVE'],
    fields: [
      { key: 'id', label: '类型编号', type: 'string', required: true },
      { key: 'key', label: '目录 key', type: 'string', required: true },
      { key: 'title', label: '名称', type: 'string', required: true },
      { key: 'category', label: '分类', type: 'string' },
      { key: 'objective', label: '目标', type: 'string' },
      { key: 'scope', label: '范围', type: 'string' },
      { key: 'methodChain', label: '方法链', type: 'string' },
      { key: 'route', label: '专项入口', type: 'string' }
    ],
    relations: [
      { name: 'projects', label: '项目', target: 'project', cardinality: 'many' },
      { name: 'findings', label: '问题', target: 'finding', cardinality: 'many' },
      { name: 'procedures', label: '程序', target: 'procedure', cardinality: 'many' }
    ],
    fallbackRoutes: ['/audit/special/center'],
    capabilities: ['audit.special.catalog', 'audit.special.overview', 'audit.special.analyze', 'audit.special.draft'],
    metrics: ['special.types', 'special.projects', 'special.findings']
  },
  report: {
    type: 'report',
    title: '报告',
    idPrefix: 'RPT',
    description: '审计报告：类型、状态、版本、导出格式',
    statuses: ['DRAFT', 'REVIEWING', 'ISSUED', 'ARCHIVED'],
    fields: [
      { key: 'id', label: '报告编号', type: 'string', required: true },
      { key: 'title', label: '报告名称', type: 'string', required: true },
      { key: 'type', label: '类型', type: 'string' },
      { key: 'status', label: '状态', type: 'enum', options: ['DRAFT', 'REVIEWING', 'ISSUED', 'ARCHIVED'] },
      { key: 'version', label: '版本', type: 'string' },
      { key: 'formats', label: '导出格式', type: 'string' }
    ],
    relations: [
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'findings', label: '问题', target: 'finding', cardinality: 'many' },
      // §3.1「委员会」：审计委员会审议/材料审批通过 approval 对象承载（不新增对象类型）
      { name: 'committeeApproval', label: '审计委员会审议审批', target: 'approval', cardinality: 'many' }
    ],
    fallbackRoutes: ['/audit/report-center', '/audit/insight/committee'],
    capabilities: ['audit.report.draft', 'audit.report.export'],
    metrics: ['report.total']
  },
  task: {
    type: 'task',
    title: '待办任务',
    idPrefix: 'TSK',
    description: '待办任务：对象、动作、负责人、状态',
    statuses: ['OPEN', 'DOING', 'DONE', 'OVERDUE'],
    fields: [
      { key: 'id', label: '任务 ID', type: 'string', required: true },
      { key: 'title', label: '任务', type: 'string', required: true },
      { key: 'objectRef', label: '关联对象', type: 'refs' },
      { key: 'owner', label: '负责人', type: 'string' },
      { key: 'status', label: '状态', type: 'enum', options: ['OPEN', 'DOING', 'DONE', 'OVERDUE'] }
    ],
    // §3.1 task 可关联任意业务对象：以项目为主，覆盖问题/整改/底稿/审批
    relations: [
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'finding', label: '问题', target: 'finding', cardinality: 'one' },
      { name: 'remediation', label: '整改', target: 'remediation', cardinality: 'one' },
      { name: 'workpaper', label: '底稿', target: 'workpaper', cardinality: 'one' },
      { name: 'approval', label: '关联审批', target: 'approval', cardinality: 'one' }
    ],
    // 路由现状：审计整改待办为 remediation/my，工时待办为 timesheet/my（无通用 /audit/task 路由）
    fallbackRoutes: ['/audit/remediation/my', '/audit/timesheet/my'],
    capabilities: ['audit.task.my'],
    metrics: ['task.open']
  },
  approval: {
    type: 'approval',
    title: '审批',
    idPrefix: 'APR',
    description: '审批单：对象、动作、申请人、审批人、状态',
    statuses: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'],
    fields: [
      { key: 'id', label: '审批 ID', type: 'string', required: true },
      { key: 'objectRef', label: '业务对象', type: 'refs' },
      { key: 'action', label: '动作', type: 'string' },
      { key: 'applicant', label: '申请人', type: 'string' },
      { key: 'status', label: '状态', type: 'enum', options: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] }
    ],
    // §3.1 approval 可关联任意业务对象：覆盖问题/整改/项目/报告/任务
    relations: [
      { name: 'finding', label: '问题', target: 'finding', cardinality: 'one' },
      { name: 'remediation', label: '整改', target: 'remediation', cardinality: 'one' },
      { name: 'project', label: '项目', target: 'project', cardinality: 'one' },
      { name: 'report', label: '报告', target: 'report', cardinality: 'one' },
      { name: 'task', label: '关联任务', target: 'task', cardinality: 'one' }
    ],
    // 路由现状：/audit/approval 在壳内重定向；平台流程审批中心真实路径为
    // /workflow/workflow/approval（本轮真实浏览器 router.resolve 已核验，/workflow/approval 为 not-found）；
    // 审计侧整改审批兜底 /audit/remediation/dashboard
    fallbackRoutes: ['/workflow/workflow/approval', '/audit/remediation/dashboard'],
    capabilities: ['audit.approval.list'],
    // R1 收口（20261228）：审计侧无既有审批主数据种子，approval.pending 为真实运行态
    // 基线 0（平台 /workflow/workflow/approval 路由真实注册；WRITE 链路审批内存轨迹由
    // capabilities 承载，能力层空态 dataReady=false），指标 label/source/note 已充分说明，
    // 非缺失或失败；W2 统一经 semantic 出口读取该口径。
    metrics: ['approval.pending']
  }
};

export function getAuditObjectDef(type: AuditObjectType): AuditObjectDef {
  return AUDIT_OBJECT_DEFS[type];
}

export function isAuditObjectType(value: string): value is AuditObjectType {
  return (AUDIT_OBJECT_TYPES as string[]).includes(value);
}