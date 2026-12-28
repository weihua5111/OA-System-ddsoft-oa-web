/**
 * 20261225-chenweihua：全局 AuditCopilot + 「AI 建议→审批→执行→留痕」闭环演示内存库（reactive）。
 *
 * 边界（AI 原生演示态，纯前端、无后端）：
 * 1. 本模块只管理「建议任务 / 审批单 / 执行留痕 / 会话」四类演示数据，不直接改写任何业务 demo 字段；
 * 2. 写操作必须先声明 WRITE（writeDeclared=true），任务初始一律 PENDING_APPROVAL；
 * 3. 仅 PENDING_APPROVAL 可审批（APPROVED/REJECTED）；仅 APPROVED 且无 executedAt 可执行一次，
 *    executeTask 内部做 executedAt + idempotentKey 双重幂等，重复调用返回同一条留痕；
 * 4. 执行以申请人身份（applicant）落 trace，记录审批单号、变更前后值与执行时间。
 * 页面只经 api/copilot-global-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
import type { AiAdviceData } from '../../types-grc';

// ---------------- 枚举与类型 ----------------

/** 五类可审批写操作场景 */
export type WriteScene =
  | 'WARN_RULE_TRIAL' // 预警规则试运行与启用
  | 'RISK_LEVEL_ADJUST' // 风险等级调整建议
  | 'DEFECT_REMEDY_CLOSE' // 控制缺陷整改销号建议
  | 'LIMIT_PREF_ADJUST' // 限额/偏好调整建议
  | 'SUPERVISION_LETTER'; // 整改督办函生成建议

/**
 * 任务状态机：
 * PENDING_APPROVAL（待审批，唯一初始态）→ APPROVED（已批准，待执行）→ EXECUTED（已执行，终态）
 *                                  ↘ REJECTED（已驳回，终态）
 */
export type ApprovalStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'EXECUTED';

export interface ChangeField {
  field: string;
  before: string;
  after: string;
}

export interface ApprovalTask {
  id: string;
  code: string;
  scene: WriteScene;
  sceneLabel: string;
  title: string;
  targetType: string;
  targetCode: string;
  targetName: string;
  targetPath: string;
  /** 写操作声明：本任务包含 WRITE 动作，必须走审批 */
  writeDeclared: true;
  writeScope: string;
  changes: ChangeField[];
  basis: string;
  confidence: number;
  status: ApprovalStatus;
  /** 申请人（AI 建议的发起业务身份，执行时仍以该身份落痕） */
  applicant: string;
  createdAt: string;
  // 审批信息
  approver?: string;
  approvedAt?: string;
  approvalOpinion?: string;
  approvalNo?: string;
  rejectedAt?: string;
  rejectReason?: string;
  // 执行信息（executedAt 幂等保护）
  executedAt?: string;
  executeActor?: string;
  executeResult?: string;
  traceId?: string;
}

export interface ExecuteTrace {
  id: string;
  code: string;
  taskId: string;
  approvalNo: string;
  scene: WriteScene;
  sceneLabel: string;
  /** 执行身份：始终为申请人本人，AI 不获得独立写权限 */
  applicant: string;
  approver: string;
  targetType: string;
  targetCode: string;
  targetName: string;
  targetPath: string;
  changes: ChangeField[];
  executedAt: string;
  result: string;
  /** 幂等键：taskId + approvalNo，重复执行不产生第二条留痕 */
  idempotentKey: string;
}

export interface Citation {
  title: string;
  path: string;
  code?: string;
  desc?: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  kind: 'text' | 'thinking' | 'citation' | 'action';
  content: string;
  createdAt: string;
  citations?: Citation[];
  taskId?: string;
  /** 回复附带的快捷后续动作（跳转/打开审批面板） */
  action?: ChatReply['action'];
  /** 流式渲染占位标记（组件层逐字追加，不落库） */
  streaming?: boolean;
}

export interface CopilotSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: CopilotMessage[];
}

export interface TaskQuery {
  scene?: WriteScene;
  status?: ApprovalStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface TraceQuery {
  scene?: WriteScene;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface ChatCommand {
  path: string;
  title: string;
  objectText?: string;
  text: string;
  sessionId?: string;
}

export interface ChatReply {
  content: string;
  citations: Citation[];
  taskId?: string;
  /** 建议的快捷后续动作（前端按 action 跳转/打开审批面板） */
  action?: { label: string; path: string; intent?: string };
}

// ---------------- 常量与身份 ----------------

export const CURRENT_APPLICANT = '陈伟华（审计部·审计管理员）';
export const DEFAULT_APPROVER = '周明远（审计部主任）';

export const SCENE_META: Record<WriteScene, { label: string; targetType: string; targetPath: string; desc: string }> = {
  WARN_RULE_TRIAL: {
    label: '预警规则试运行与启用',
    targetType: '预警规则',
    targetPath: '/audit/warn/rule',
    desc: '试运行命中分析 → 声明启用/阈值变更 WRITE → 审批 → 启用规则'
  },
  RISK_LEVEL_ADJUST: {
    label: '风险等级调整建议',
    targetType: '风险条目',
    targetPath: '/audit/risk/list',
    desc: '依据评估得分与联动指标建议调级 → 审批 → 以申请人身份更新风险等级'
  },
  DEFECT_REMEDY_CLOSE: {
    label: '控制缺陷整改销号建议',
    targetType: '控制缺陷',
    targetPath: '/audit/ics/defect',
    desc: '核验整改证据与复测结果 → 建议销号 WRITE → 审批 → 销号并留痕'
  },
  LIMIT_PREF_ADJUST: {
    label: '限额/偏好调整建议',
    targetType: '风险限额',
    targetPath: '/audit/quant/limit',
    desc: '依据传导压力测试建议调整限额/偏好 → 审批 → 执行参数变更'
  },
  SUPERVISION_LETTER: {
    label: '整改督办函生成建议',
    targetType: '督办函',
    targetPath: '/audit/remediation/escalation',
    desc: '汇总逾期缺陷生成督办函草稿 → 审批 → 以申请人身份签发登记'
  }
};

export const SCENE_OPTIONS = (Object.keys(SCENE_META) as WriteScene[]).map(v => ({
  label: SCENE_META[v].label,
  value: v
}));

export const STATUS_META: Record<
  ApprovalStatus,
  { label: string; type: 'warning' | 'success' | 'info' | 'error' | 'default' }
> = {
  PENDING_APPROVAL: { label: '待审批', type: 'warning' },
  APPROVED: { label: '已批准·待执行', type: 'info' },
  EXECUTED: { label: '已执行', type: 'success' },
  REJECTED: { label: '已驳回', type: 'error' }
};

// ---------------- 页面上下文推导（路由 + 列表首行 + 预置对象） ----------------

export interface PageObjectPreset {
  objectType: string;
  objectCode: string;
  objectName: string;
  summary: string;
  citations: Citation[];
}

/** 关键页面的对象上下文预置；未命中的页面由组件用路由标题 + 列表首行兜底推导 */
export const PAGE_CONTEXT_PRESETS: Record<string, PageObjectPreset> = {
  '/audit/dashboard': {
    objectType: '内控驾驶舱',
    objectCode: 'DASH-AUDIT-01',
    objectName: '集团内控与风险总览',
    summary: '覆盖 42 家成员单位、风险/控制/缺陷/整改四类核心指标，当前红灯风险 7 项、逾期整改 13 项。',
    citations: [
      { title: '风险库与评估', path: '/audit/risk/list', code: 'R-1023', desc: '高风险条目 28 条' },
      { title: '缺陷台账', path: '/audit/deficiency/list', code: 'DF-2026-031', desc: '重大缺陷 3 项' }
    ]
  },
  '/audit/warn/rule': {
    objectType: '预警规则',
    objectCode: 'WR-2026-018',
    objectName: '关联方资金往来异常预警规则',
    summary: '规则处于草稿态，近 30 天试运行命中 46 次，其中 11 次经人工研判为真实异常，建议校准阈值后启用。',
    citations: [
      { title: '预警事件', path: '/audit/warn/event', code: 'WE-20261224-09', desc: '最近命中事件' },
      { title: '预警规则配置', path: '/audit/warn/rule', code: 'WR-2026-021', desc: '待启用规则' }
    ]
  },
  '/audit/risk/list': {
    objectType: '风险条目',
    objectCode: 'R-1023',
    objectName: '关联交易定价公允性风险',
    summary: '固有评分 22（高），联动指标“关联交易占比”连续两期超过红灯阈值，AI 建议上调为极高风险。',
    citations: [
      { title: '风险热力图', path: '/audit/risk/heatmap', code: 'R-1023', desc: '风险位置与分布' },
      { title: '指标×风险联动', path: '/audit/linkage/indicator', code: 'IND-RP-07', desc: '关联交易占比指标' }
    ]
  },
  '/audit/ics/defect': {
    objectType: '控制缺陷',
    objectCode: 'DF-2026-031',
    objectName: '资金支付审批权限执行不到位',
    summary: '整改证据已提交（付款审批单 17 份、权限复核记录 1 份），复测抽样 25 笔未见同类问题，建议销号。',
    citations: [
      { title: '缺陷认定与穿行测试', path: '/audit/ics/defect', code: 'DF-2026-031', desc: '缺陷详情与复测' },
      { title: '整改督办中心', path: '/audit/remediation/escalation', code: 'DB-2026-019', desc: '逾期督办函' }
    ]
  },
  '/audit/remediation/escalation': {
    objectType: '督办函',
    objectCode: 'DB-2026-019',
    objectName: '关于限期完成 DF-2026-031 整改的督办函',
    summary: 'DF-2026-031 整改期限已过 6 天，责任部门财务部尚未提交销号材料，建议生成督办函并抄送分管领导。',
    citations: [
      { title: '整改任务', path: '/audit/remediation/my', code: 'RM-2026-118', desc: '我的整改任务' },
      { title: '缺陷台账', path: '/audit/deficiency/list', code: 'DF-2026-031', desc: '关联缺陷' }
    ]
  },
  '/audit/quant/limit': {
    objectType: '风险限额',
    objectCode: 'LP-2026-006',
    objectName: '单一客户授信集中度限额',
    summary: '现行限额 10%，压力测试显示最大客户违约情景下资本占用上升 1.8 个百分点，建议维持 10% 并强化监测。',
    citations: [
      { title: '风险偏好声明', path: '/audit/erm/appetite', code: 'AP-2026-02', desc: '偏好陈述' },
      { title: '限额监控台账', path: '/audit/erm/limit-monitor', code: 'LM-2026-006', desc: '执行监控' }
    ]
  },
  '/audit/copilot/suggestions': {
    objectType: 'AI 建议任务',
    objectCode: 'CG-2026-001',
    objectName: 'AI 建议→审批→执行闭环中心',
    summary: '全部写操作建议先声明 WRITE 并进入待审批；批准后由申请人身份执行一次，执行留痕可在 AI 轨迹查看。',
    citations: [
      { title: 'AI 轨迹查看', path: '/audit/copilot/trace', code: 'CT-20261225-001', desc: '执行留痕' },
      { title: 'AI 模型服务', path: '/ai/model', desc: '平台统一的模型与智能体配置' }
    ]
  },
  '/audit/copilot/trace': {
    objectType: '执行留痕',
    objectCode: 'CT-20261225-001',
    objectName: 'AI 写操作执行轨迹',
    summary: '每条留痕包含申请人执行身份、审批单号、对象、变更前后值、执行时间与幂等键。',
    citations: [
      { title: 'AI 建议中心', path: '/audit/copilot/suggestions', desc: '任务状态机' },
      { title: '操作留痕', path: '/audit/logs', desc: '平台级审计日志' }
    ]
  },
  '/audit/erm/appetite': {
    objectType: '风险偏好声明',
    objectCode: 'AP-2026-02',
    objectName: '2026 年度风险偏好声明（草案）',
    summary: '含 12 项量化偏好指标，其中集中度、汇率敞口两项与限额调整建议联动，需经董事会风险委员会审议。',
    citations: [{ title: '风险偏好与限额', path: '/audit/quant/limit', code: 'LP-2026-006', desc: '限额参数' }]
  },
  '/audit/cm2/cockpit': {
    objectType: '合规驾驶舱',
    objectCode: 'CM2-DASH-01',
    objectName: '合规管理体系 2.0 驾驶舱',
    summary: '合规义务 1,286 项，待审强制咨询 9 件，行政处罚风险预警 3 项；与合规审查工作台数据同源。',
    citations: [{ title: '合规审查工作台', path: '/audit/cm2/review', code: 'CR-2026-041', desc: '待审查事项' }]
  },
  '/audit/ics/workbench': {
    objectType: '内控运营工作台',
    objectCode: 'ICS-WB-01',
    objectName: '内控运营季度跟踪工作台',
    summary: '本季度需完成 32 项监督评价、18 项缺陷整改跟踪，当前 5 项临期、2 项逾期。',
    citations: [
      { title: '缺陷认定与穿行测试', path: '/audit/ics/defect', code: 'DF-2026-031', desc: '缺陷管理' },
      { title: '季度跟踪', path: '/audit/ics/monitor', desc: '内控驾驶舱' }
    ]
  },
  '/audit/issue/list': {
    objectType: '问题台账',
    objectCode: 'IS-2026-077',
    objectName: '审计发现问题整改台账',
    summary: '在册问题 214 项，已销号 168 项，逾期未改 13 项，可一键生成督办函建议。',
    citations: [{ title: '整改督办中心', path: '/audit/remediation/escalation', desc: '督办函管理' }]
  }
};

// ---------------- 一级分组代表页的页面级 AI 解读预设（PageAiAdvice 包装组件消费） ----------------

// eslint-disable-next-line max-params -- 33 条页面预设的紧凑构造器，位置参数与 AiAdviceData 字段一一对应
function pa(
  title: string,
  text: string,
  basis: string[],
  confidence: number,
  mode = '指标口径 + 规则引擎'
): AiAdviceData {
  return { title, text, basis, confidence, mode, actionLabel: '采纳为人工备注' };
}

/** key 为去掉 /audit/ 前缀的 nav 路径；覆盖 40 个一级菜单分组中尚未挂载 AiAdvice 的 33 个分组 */
export const PAGE_ADVICE: Record<string, AiAdviceData> = {
  dashboard: pa(
    '内控驾驶舱总览解读',
    '当前盘面红灯风险 7 项、重大缺陷 3 项、逾期整改 13 项，风险与缺陷主要集中在资金支付与关联交易两条线；建议优先处置 R-1023 调级与 DF-2026-031 销号两条待审批建议，再安排专项复核。',
    ['驾驶舱指标口径：风险/控制/缺陷/整改四域同源', '近 30 天预警事件与整改逾期统计'],
    86,
    '驾驶舱指标 + 联动规则'
  ),
  'risk/list': pa(
    '风险库与评估 AI 解读',
    '风险库共 218 条，极高 12 条、高 46 条；R-1023 关联交易定价公允性连续两期触发联动红灯，建议结合评估得分与指标趋势复核等级调整，调级属于 WRITE，须走审批。',
    ['风险评估矩阵与贡献分规则', '指标×风险联动命中记录'],
    84
  ),
  'std/handbook': pa(
    '内控手册条目适用性解读',
    '手册现行版本覆盖 18 个业务循环、1,286 个控制点；与最新监管要求比对发现 9 个条目需修订，其中资金支付与关联交易章节建议优先更新并走版本评审。',
    ['手册版本与修订记录', '监管要求映射库差异比对'],
    81,
    '合规映射 + 文本比对'
  ),
  'csa/scheme': pa(
    'CSA 控制自评方案解读',
    '本年度 CSA 方案覆盖 32 家单位、146 个控制目标，自评样本量按风险等级分层；建议对高风险单位增加穿行测试与样本量，避免自评结论与缺陷台账脱节。',
    ['CSA 方案覆盖范围与样本规则', '上年度自评缺陷分布'],
    80
  ),
  logs: pa(
    '操作留痕与异常行为解读',
    '近 7 天审计域写操作 342 笔，其中非工作时间批量导出 3 笔、权限变更 11 笔；建议对批量导出与审批绕过尝试进行复核，所有 AI 写操作均可在 AI 轨迹页按审批单号追溯。',
    ['平台操作日志与 AI 轨迹', '异常行为规则基线'],
    83,
    '日志规则引擎 + 异常检测'
  ),
  'warn/rule': pa(
    '预警规则试运行解读',
    'WR-2026-018 试运行命中率 23.9%，误报集中在月末集中结算；建议校准阈值并补充白名单后再申请启用，启用与阈值变更均为 WRITE，需审批后执行。',
    ['试运行命中/核实样本', '规则阈值与历史误报分析'],
    88
  ),
  'quant/limit': pa(
    '风险限额与偏好解读',
    '6 项核心限额中 2 项使用率超过 90%（外汇敞口、单一客户集中度）；压力测试显示集中度限额不宜上调，建议维持 10% 并将监测频率提升至周度，参数变更走审批。',
    ['限额监控台账', '压力测试与偏好声明'],
    85,
    '限额计算 + 压力测试'
  ),
  'erm/appetite': pa(
    '风险偏好声明解读',
    '2026 版偏好声明含 12 项量化指标，其中 2 项与现行限额存在口径差异；建议在董事会风险委员会审议前统一偏好—限额—预警线三层口径，避免执行层歧义。',
    ['偏好声明草案', '限额与预警线映射表'],
    79,
    '偏好一致性校验'
  ),
  'compliance/gov': pa(
    '合规治理运行解读',
    '合规义务 1,286 项，本月新增 18 项、过期未评估 7 项；强制咨询待审 9 件，建议优先处理涉及资金与数据安全的咨询，合规审查结论同步至缺陷台账。',
    ['合规义务库与评估记录', '强制咨询流程时效'],
    82
  ),
  'plan/list': pa(
    '年度审计计划覆盖度解读',
    '年度计划 46 个项目，已完成 21 个、进行中 12 个；高风险领域覆盖率 88%，数据安全与关联交易两个高风险域建议追加专项审计并调整资源排期。',
    ['审计计划与风险评估结果', '项目进度与工时占用'],
    84,
    '计划覆盖度模型'
  ),
  'project/list': pa(
    '审计项目进度与风险解读',
    '在途项目 12 个，3 个项目底稿完成率低于计划 20 个百分点，主要卡在函证回函与资料提供；建议向被审计单位下发资料催办单并评估是否调整现场安排。',
    ['项目里程碑与底稿进度', '资料清单催办记录'],
    80
  ),
  'workpaper/library': pa(
    '底稿证据完整性解读',
    '底稿库共 8,642 份，抽样检查发现 6% 底稿缺少复核签字或证据索引；建议按项目批量检查索引完整性，缺证底稿不得进入报告出具环节。',
    ['底稿复核记录', '证据索引与附件完整性规则'],
    83
  ),
  'remediation/escalation': pa(
    '督办与逾期整改解读',
    '逾期未改 13 项，其中一级督办 4 项；DF-2026-031 已逾期 6 天且销号材料未提交，建议生成督办函并抄送分管领导，函件签发属于 WRITE 审批动作。',
    ['整改期限与催办记录', '督办管理办法分级标准'],
    90,
    '整改时效规则 + 文书模板'
  ),
  'analytics/indicator': pa(
    '审计指标库口径解读',
    '指标库 186 项指标中 23 项存在多口径并存；建议先锁定“整改完成率”“缺陷复发率”等高频指标的统一定义与取数来源，再用于驾驶舱与考核。',
    ['指标元数据与血缘', '跨模块口径比对结果'],
    78,
    '指标语义层校验'
  ),
  'copilot/suggestions': pa(
    'AI 建议闭环解读',
    '本页顶部为写操作闭环：AI 建议先声明 WRITE 并进入待审批，批准后由申请人身份执行一次，executedAt 幂等保护，全过程在 AI 轨迹页可追溯；下方为只读分析类建议的采纳处置。',
    ['审批状态机与留痕字段', 'AI 轨迹演示数据'],
    92,
    'AI 治理流程'
  ),
  'fraud/risk': pa(
    '舞弊风险库画像解读',
    '舞弊风险库 64 个场景，采购、资金、销售三条线占比 71%；近一年举报核实 5 件，建议对供应商集中付款与关联交易审批强化数据画像与突击检查。',
    ['舞弊风险场景库', '举报与审计发现样本'],
    81,
    '舞弊三角模型 + 画像'
  ),
  'resource/staff': pa(
    '审计资源与负荷解读',
    '审计部在岗 38 人，当前人均在途项目 2.6 个，2 个项目组负荷超过 120%；建议在专项审计与经济责任审计之间动态调配，并优先补充数据分析岗位。',
    ['人员档案与项目分配', '工时与出差统计'],
    77
  ),
  'insight/dashboard': pa(
    '领导审计洞察解读',
    '领导视图聚焦“风险—整改—问责”闭环：重大缺陷整改率 86%，逾期项主要集中在工程与采购板块；建议月度向董事会风险委员会报送逾期督办与问责进展。',
    ['领导驾驶舱指标口径', '整改与问责联动数据'],
    85,
    '管理驾驶舱分析'
  ),
  'quality/program': pa(
    '质量保证与改进计划解读',
    '本轮质量检查覆盖 18 个项目，发现一般性问题 31 项、重要问题 4 项；建议将底稿复核与审计证据充分性纳入下季度培训与复核要点。',
    ['质量检查计划与底稿评分', '历史质量问题整改'],
    80
  ),
  'config/ai': pa(
    'AI 模型与开关配置解读',
    '本页可配置模型供应商、Agent 开关与评测集；AI 开关仅控制模型摘要与智能体入口，不影响既有业务字段与审批流；写操作仍必须走审批闭环。',
    ['供应商与 Agent 配置', 'AI 开关与业务解耦设计'],
    88,
    '配置治理说明'
  ),
  'special/econ-resp': pa(
    '经济责任审计要点解读',
    '经济责任审计应聚焦任期内重大决策、财务真实、廉洁从业与整改责任；当前 3 个在途项目建议重点核查“三重一大”决策记录与关联交易。',
    ['经责审计评价指标', '任期审计问题台账'],
    82
  ),
  'assurance/map': pa(
    '保证地图覆盖解读',
    '保证地图显示三道防线对 18 个业务循环的覆盖，风险管理、合规与内审在资金循环存在重复保证、在数据安全循环存在空白；建议明确保证分工与结果共享。',
    ['保证活动清单与覆盖矩阵', '三道防线职责文件'],
    79,
    '保证地图覆盖分析'
  ),
  'automation/rpa': pa(
    'RPA 机器人运行解读',
    '在册机器人 24 个，本月成功率 97.2%，3 个机器人因源系统页面变更失败；建议为关键机器人增加告警与人工兜底，RPA 写操作同样纳入审计日志。',
    ['RPA 运行日志与成功率', '异常机器人清单'],
    83
  ),
  'governance/ai': pa(
    'AI 治理审计解读',
    'AI 治理审计关注模型准入、数据边界、提示词与工具权限、审批留痕；当前演示环境的写操作闭环（声明—审批—执行—留痕）可作为 AI 治理控制有效性的样例。',
    ['AI 治理制度与控制矩阵', '模型与 Agent 台账'],
    86,
    'AI 治理控制评估'
  ),
  'strategy/audit': pa(
    '战略审计重点解读',
    '战略审计应评价战略目标分解、重大投资与并购、资源配置与绩效达成；当前 2 个重大投资项目回报低于可研预期，建议开展投后评价并核查决策程序。',
    ['战略规划与投资台账', '投后评价与绩效数据'],
    80
  ),
  'penetration/org': pa(
    '组织穿透监督解读',
    '组织穿透视图覆盖 42 家成员单位与 6 级股权链条；3 家多层级子公司存在管控弱化迹象，建议结合资金归集、担保与关联交易数据开展穿透检查。',
    ['股权与组织主数据', '资金/担保/关联交易穿透指标'],
    84,
    '股权穿透 + 关联图谱'
  ),
  'quality/charter': pa(
    '审计章程合规解读',
    '现行审计章程符合内部审计准则关于独立性、报告路径与权限的要求；建议补充 AI 审计工具使用、数据安全与外包审计条款，并经董事会审计委员会审议。',
    ['审计章程文本', '内部审计准则与监管要求'],
    81,
    '制度合规比对'
  ),
  'talent/staff': pa(
    '审计人才梯队解读',
    '人才库共 38 人，持证（CPA/CIA）占比 47%，数据分析能力评级达标率 61%；建议建立“财务+IT+数据”复合型梯队并与培训计划联动。',
    ['人才档案与能力矩阵', '培训与认证记录'],
    77
  ),
  'board/pack': pa(
    '董事会审计包解读',
    '本期审计包含审计工作报告、重大缺陷整改、风险偏好执行与 AI 审计进展四部分；建议在董事会议案中突出 7 项红灯风险与 13 项逾期整改的责任与时限。',
    ['审计委员会报告模板', '风险/缺陷/整改汇总数据'],
    85,
    '报告摘要生成'
  ),
  'regtech/news': pa(
    '监管科技资讯解读',
    '近期监管动态聚焦数据安全、关联交易与内控合规数字化；建议将新增监管要求映射到内控手册与审计计划，并跟踪本地落地口径。',
    ['监管资讯库与来源', '监管要求—控制映射'],
    78,
    '监管文本归类'
  ),
  'copilot/models': pa(
    '模型注册中心治理解读',
    '模型注册中心登记 6 个供应商模型，支持连通性测试与停用；生产环境应限制敏感数据外发、记录调用与 token 成本，并对模型变更执行评测门禁。',
    ['模型注册表与评测结果', '供应商配置与调用日志'],
    87,
    '模型治理 + 评测门禁'
  ),
  'grc/arch': pa(
    'GRC 架构一致性解读',
    'GRC 架构视图串联风险、控制、缺陷、整改与指标；当前 11 个控制未关联风险、8 个指标未挂接控制，建议补齐语义关系以支撑联动预警与审计轨迹。',
    ['GRC 对象关系图谱', '风险—控制—指标映射'],
    83,
    '架构关系校验'
  ),
  'cm2/cockpit': pa(
    '合规体系 2.0 驾驶舱解读',
    '合规义务 1,286 项、待审强制咨询 9 件、行政处罚风险预警 3 项；建议将合规审查与缺陷整改打通，确保咨询意见落地为控制措施并复核闭环。',
    ['合规义务与审查台账', '处罚风险预警规则'],
    82,
    '合规指标 + 风险预警'
  ),
  // 20261227：专项审计 2.0 —— 专项审计中心 Hub、23 类新增专项专题与既有专项页的页面级 AI 预置（key 为去 /audit/ 前缀的 nav 路径）
  'special/center': pa(
    '专项审计中心总览解读',
    '专项审计中心汇聚 11 大类 46 类专项的方法链、项目与问题台账；46 类均已配置依据、程序、指标模型与底稿模板，建议按“每类至少 1 个在办项目”的节奏排产，优先关注高风险在办项目与金额较大的未闭环问题。',
    ['46 类专项目录与项目/问题/程序聚合统计', '专项审计 2.0 方法链（依据—风险—程序—指标—定性—模型—底稿）'],
    86,
    '聚合指标 + 规则引擎'
  ),
  'special/policy': pa(
    '政策落实跟踪审计解读',
    '政策落实跟踪审计围绕国家重大战略与集团决策部署的分解、传导与落地成效开展，现有 6 个项目、7 项问题（涉及 14,776 万元）；建议重点核查“分解—责任—台账—考核”闭环，关注政策执行打折扣、层层加码与资金挪用三类高发问题。',
    ['政策落实跟踪审计依据库与审计程序', '6 个项目 / 7 项问题的整改状态'],
    82
  ),
  'special/performance': pa(
    '绩效审计解读',
    '绩效审计聚焦资金与国有资本经营预算支出的经济性、效率性与效果性，现有 6 个项目、7 项问题（涉及 16,860 万元）；建议以“目标—指标—评价—问责”为主线，重点核查绩效目标编制是否量化、自评是否失真、低效无效资产是否处置到位。',
    ['绩效评价指标体系与权重模型', '项目与问题台账'],
    81
  ),
  'special/followup': pa(
    '整改回头看审计解读',
    '整改回头看针对以往审计、巡视与专项检查发现问题的整改真实性与长效性开展，现有 6 个项目、7 项问题（涉及 11,060 万元）；建议按“账实相符、原因见底、责任到人、制度固化”四条标准复核，重点防纸面整改、虚假销号与边改边犯。',
    ['整改事项复核程序与证据要求', '问题整改台账与销号记录'],
    83
  ),
  'special/finance': pa(
    '财务收支审计解读',
    '财务收支审计以会计信息真实完整与收支合规为核心，现有 6 个项目、8 项问题（涉及 55,400 万元）；建议围绕收入确认、成本费用、资产减值与合并抵消等关键判断开展数据式审计，重点揭示跨期调节利润、虚列成本与资金体外循环。',
    ['财务收支审计依据与程序库', '8 项问题的金额与整改分布'],
    84
  ),
  'special/budget': pa(
    '预算执行审计解读',
    '预算执行审计关注预算编制科学性、执行约束力与调整规范性，现有 6 个项目、7 项问题（涉及 23,086 万元）；建议落实“无预算不支出、超预算必审批、追加调整有依据”，重点核查预算调剂、年底突击花钱与结转资金长期沉淀。',
    ['预算执行审计程序与指标口径', '预算调整与执行偏差数据'],
    83
  ),
  'special/receivable': pa(
    '收入与应收审计解读',
    '收入与应收审计聚焦收入确认真实性、应收账款质量与坏账核销合规性，现有 6 个项目、8 项问题（涉及 60,860 万元），其中高风险项目 5 个；建议重点核查提前确认收入、账龄失真、违规核销以及“清收—考核—追责”联动缺失。',
    ['收入确认政策与账龄分析模型', '高风险项目与问题清单'],
    85
  ),
  'special/tax': pa(
    '税务与发票审计解读',
    '税务与发票审计核查增值税进项抵扣、所得税汇算调整、税收优惠适用等涉税事项合规性，以及发票开具、取得与业务流、资金流的一致性；现有 6 个项目、7 项问题（涉及 21,020 万元），建议同步评估滞纳金与处罚敞口。',
    ['税收法规依据库与发票风险模型', '7 项问题的定性分布'],
    82
  ),
  'special/rd': pa(
    '科研经费审计解读',
    '科研经费审计覆盖立项与预算、直接与间接费用归集、外协与劳务费、结题验收与成果转化，现有 6 个项目、7 项问题（涉及 11,900 万元）；建议重点核查虚列人员、拆分报销、设备重复购置与合作单位资金滞留。',
    ['科研经费管理办法与审计程序', '项目预算执行与报销明细模型'],
    82
  ),
  'special/funds': pa(
    '专项资金审计解读',
    '专项资金审计核查拨付、专款专用、绩效目标与结余管理，现有 6 个项目、8 项问题（涉及 26,480 万元）；建议重点揭示截留挪用、挤占、违规扩大开支范围、项目烂尾与绩效目标未达成等风险。',
    ['专项资金管理办法与拨付台账', '8 项问题的资金流向核查'],
    82
  ),
  'special/comp': pa(
    '薪酬与三公经费审计解读',
    '薪酬与三公经费审计核查工资总额与效益联动、负责人薪酬、津补贴福利以及“三公”经费与会议培训支出，现有 6 个项目、8 项问题（涉及 6,120 万元）；建议重点关注超发滥发、违规发放福利、公款吃喝旅游与公务接待超标。',
    ['工资总额管理与三公经费制度依据', '费用报销数据模型与问题台账'],
    81
  ),
  'special/bidding': pa(
    '招投标审计解读',
    '招投标审计聚焦应招未招、化整为零、围标串标、评标专家被围猎与中标后违法分包转包，现有 6 个项目、7 项问题（涉及 12,200 万元）；建议对招标文件倾向性条款、投标人股权穿透与报价异常开展模型筛查。',
    ['招标投标法规依据与围串标识别模型', '项目与问题台账'],
    84
  ),
  'special/supply': pa(
    '供应商与供应链审计解读',
    '供应商与供应链审计关注准入与考核、关联关系围猎、集中采购转包及供应链金融风险，现有 6 个项目、7 项问题（涉及 10,150 万元）；建议通过股权与工商信息穿透识别“同一控制人、注册地址聚集、成立即中标”等异常供应商。',
    ['供应商准入制度与关联关系穿透模型', '采购与付款流水分析'],
    82
  ),
  'special/treasury': pa(
    '资金与司库审计解读',
    '资金与司库审计围绕资金集中管理、账户开立与久悬户、资金池与内部借贷、票据与大额存单、融资担保与资金成本，现有 6 个项目、7 项问题（涉及 24,985 万元）；建议核查“账户—余额—流水—授权”四维一致性及资金计划执行偏差。',
    ['司库管理与资金集中制度依据', '账户与流水穿透分析模型'],
    84
  ),
  'special/asset': pa(
    '资产与存货审计解读',
    '资产与存货审计关注资产权属、账实相符、闲置低效、资产处置与减值及存货盘点跌价，现有 6 个项目、7 项问题（涉及 10,370 万元）；建议结合实地盘点与权证比对，核查账外资产、长期未盘活资产及处置环节暗箱操作。',
    ['资产管理制度与盘点程序', '权证比对与处置台账'],
    82
  ),
  'special/trade': pa(
    '融资性贸易审计解读',
    '融资性贸易审计围绕“十不准”核查贸易业务真实性（合同流、货物流、资金流、票据流四流合一），现有 6 个项目、8 项问题（涉及 40,560 万元），高风险项目 4 个；建议重点识别循环贸易、空转走单、垫资代采与应收预付异常，防范虚假贸易虚增营收与资金损失。',
    ['中央企业融资性贸易“十不准”与识别模型', '高风险项目与资金往来台账'],
    86
  ),
  'special/equity': pa(
    '股权投资与并购审计解读',
    '股权投资与并购审计关注可研尽调是否充分、估值定价是否公允、对赌与业绩补偿是否落实及投后管控与退出，现有 5 个项目、7 项问题（涉及 431,000 万元）；建议对高溢价并购项目复核商誉减值与业绩承诺完成情况。',
    ['投资管理制度与并购交易台账', '商誉减值与业绩承诺数据'],
    85
  ),
  'special/loss': pa(
    '亏损企业治理审计解读',
    '亏损企业治理审计围绕“一企一策”治理方案、亏损成因（经营性/政策性/历史包袱）与压减清理开展，现有 5 个项目、7 项问题（涉及 141,970 万元）；建议甄别长期亏损、资不抵债、靠输血维持的“僵尸企业”，跟踪治理责任与退出时限。',
    ['亏损企业治理方案与考核台账', '亏损成因归因分析模型'],
    83
  ),
  'special/cyber': pa(
    '网络安全与数据合规审计解读',
    '网络安全与数据合规审计关注等级保护合规、关键信息基础设施防护、数据分类分级、个人信息保护与跨境数据流动及供应链外包安全；现有 5 个项目、7 项问题（涉及 4,660 万元），建议围绕权限账号、日志审计、漏洞补丁与应急演练开展穿透测试。',
    ['网络安全法与数据安全法依据库', '等保测评与权限日志检查程序'],
    84
  ),
  'special/digital': pa(
    '数字化转型与数据资产审计解读',
    '数字化转型与数据资产审计关注数字化项目立项与投入产出、系统重复建设与数据孤岛、数据资产入表计量与确认及数据治理组织，现有 5 个项目、7 项问题（涉及 12,400 万元）；建议以“投入—应用—价值”评价信息化项目实效。',
    ['数字化转型项目台账与投资数据', '数据资产确认与计量规则'],
    81
  ),
  'special/fraud': pa(
    '反舞弊专项审计解读',
    '反舞弊专项审计围绕舞弊三角（压力、机会、借口）与高风险岗位，关注虚假报销、围标串标、商业贿赂、利益输送与资产侵占；现有 5 个项目、7 项问题（涉及 14,460 万元），建议结合举报线索、关联关系穿透与异常资金往来模型开展。',
    ['舞弊风险库与举报线索台账', '关联关系穿透与资金往来模型'],
    85
  ),
  'special/compliance': pa(
    '合规管理专项审计解读',
    '合规管理专项审计围绕合规体系建设、重点领域合规管理、境外合规及合规审查与违规追责，现有 5 个项目、6 项问题（涉及 5,900 万元）；建议核查合规义务识别是否全面、合规审查是否前置、违规问题是否闭环问责。',
    ['合规管理体系依据与义务库', '合规审查与违规追责台账'],
    82
  ),
  'special/ehs': pa(
    '安全环保与双碳审计解读',
    '安全环保与双碳审计围绕安全生产责任制、双重预防机制（风险分级管控 + 隐患排查治理）、承包商与危险作业管理、环保守法（排污许可、危废处置）及碳排放核算与双碳目标落实；建议把重大隐患挂牌督办、能耗与碳排放强度纳入项目评价，重点关注尾矿库、危化品、粉尘涉爆等高危领域。',
    ['安全生产与环境保护法规依据库', '专项审计 2.0 安全环保与双碳方法链'],
    83
  ),
  'special/natural': pa(
    '自然资源资产离任审计解读',
    '自然资源资产离任审计以领导干部任期内自然资源资产管理和生态环境保护责任履行为对象，核查土地、矿产、林地、水等资源开发利用保护、生态修复治理、耕地占补平衡与“三区三线”管控；建议将资源环境承载力与生态红线执行情况作为评价重点，问题清单与整改同步挂钩问责。',
    ['领导干部自然资源资产离任审计规定（试行）', '专项审计 2.0 自然资源资产审计方法链'],
    82
  ),
  'special/eng': pa(
    '工程审计解读',
    '工程审计聚焦基本建设程序、招投标、变更签证、进度款支付与竣工结算决算，现有 6 个项目、7 项问题（涉及 7,488 万元）；建议对超概算、虚假签证、结算高估冒算开展造价穿透复核，并把竣工决算与资产交付纳入收尾检查。',
    ['工程审计依据库与造价审核程序', '项目与问题台账'],
    83
  ),
  'special/contract': pa(
    '合同采购审计解读',
    '合同采购审计核查合同订立依据、采购方式合规、履约验收与付款条件，现有 6 个项目、7 项问题（涉及 9,045 万元）；建议重点关注补签合同、化整为零规避招标、条款失衡与履约保证金缺失。',
    ['合同与采购管理制度依据', '合同履约与付款台账'],
    82
  ),
  'special/expense': pa(
    '费用资金审计解读',
    '费用资金审计对差旅、会议、培训、招待与备用金开展数据模型筛查，现有 6 个项目、7 项问题（涉及 6,958 万元）；建议重点核查白条入账、超标准报销、虚列支出与关联供应商套现。',
    ['费用管理制度与报销数据模型', '项目与问题台账'],
    82
  ),
  'special/it': pa(
    'IT 审计解读',
    'IT 审计以 IT 一般控制（ITGC）与系统应用控制为主线，现有 5 个项目、7 项问题（涉及 4,330 万元）；建议覆盖变更管理、权限分离、接口与日志、灾备演练，重点关注系统互联互通不畅、补丁滞后与特权账号共用。',
    ['IT 审计依据与一般控制检查程序', '系统与权限日志模型'],
    82
  ),
  'special/inv': pa(
    '投资后评价解读',
    '投资后评价以可研预期与实绩对比为核心，现有 5 个项目、7 项问题（涉及 148,700 万元）；建议评价投资决策程序、达产达效与后评价整改落实，重点关注投前论证不足、投后管控缺位与绩效不达预期。',
    ['投资后评价指标与对比口径', '项目投前投后数据'],
    83
  ),
  'special/overseas': pa(
    '境外审计解读',
    '境外审计关注境外投资合规、资金跨境与汇率风险、当地财税与劳工法律、境外机构管控及腐败风险，现有 5 个项目、7 项问题（涉及 90,180 万元）；建议坚持“境内延伸 + 远程审计 + 现场抽查”相结合，重点核查境外资产安全与重大决策合规。',
    ['境外经营管理制度与所在国合规要求', '境外机构项目与问题台账'],
    83
  ),
  'special/inspection': pa(
    '迎检管理解读',
    '外部检查任务集中期建议按“任务—资料—问题—整改”四本台账闭环管理，提前对照检查要点自查自纠，避免口径不一；对已导入问题明确整改责任人与时限，并跟踪销号与举一反三。',
    ['外部检查任务与资料归集台账', '问题导入与整改跟踪记录'],
    80
  ),
  'special/scene': pa(
    '审计场景包中心解读',
    '场景包按业务循环沉淀审计程序、底稿模板、分析模型与资料清单；建议优先复用资金、采购、工程等高频循环场景包，并按行业与监管变化持续修订，避免“一项目一套底稿”的重复劳动。',
    ['审计场景包目录与复用记录', '程序/模板/模型/资料清单关联关系'],
    79
  )
};

/** 按当前路由给出 4–6 条快捷指令（上下文相关） */
export function quickCommandsFor(path: string): Array<{
  key: string;
  label: string;
  prompt: string;
  kind: 'chat' | 'nav' | 'action';
  path?: string;
  intent?: string;
}> {
  const base = [
    {
      key: 'interpret',
      label: '解读本页数据',
      prompt: '请解读当前页面的关键数据、异常点与可能原因，只做分析不修改字段。',
      kind: 'chat' as const
    },
    {
      key: 'remedy',
      label: '生成整改建议',
      prompt: '基于本页对象生成可执行的整改建议，并说明需要哪些证据支撑销号。',
      kind: 'chat' as const
    },
    {
      key: 'write',
      label: '发起审批型写操作',
      prompt: '我要对当前对象发起写操作，请先声明 WRITE 并生成待审批任务，不要直接改业务字段。',
      kind: 'action' as const,
      intent: 'create-task'
    },
    {
      key: 'citation',
      label: '查看相关引用',
      prompt: '列出与当前页面相关的风险、缺陷、规则或单据引用卡片。',
      kind: 'chat' as const
    },
    {
      key: 'suggestions',
      label: '前往 AI 建议中心',
      prompt: '打开 AI 建议中心查看审批闭环。',
      kind: 'nav' as const,
      path: '/audit/copilot/suggestions'
    },
    {
      key: 'trace',
      label: '查看执行留痕',
      prompt: '打开 AI 轨迹查看执行留痕。',
      kind: 'nav' as const,
      path: '/audit/copilot/trace'
    }
  ];
  if (path.includes('/warn/')) {
    base[1] = {
      key: 'trial',
      label: '解读试运行结果',
      prompt: '解读该预警规则试运行命中情况，给出阈值校准与启用建议（走审批）。',
      kind: 'chat'
    };
  } else if (path.includes('/risk')) {
    base[1] = {
      key: 'level',
      label: '评估等级调整',
      prompt: '结合联动指标与评估得分，给出风险等级调整建议并声明 WRITE 审批。',
      kind: 'chat'
    };
  } else if (path.includes('/defect') || path.includes('/ics/')) {
    base[1] = {
      key: 'close',
      label: '评估销号条件',
      prompt: '核验该缺陷的整改证据与复测结果，给出销号建议（须审批后执行）。',
      kind: 'chat'
    };
  } else if (path.includes('/limit') || path.includes('/erm/')) {
    base[1] = {
      key: 'limit',
      label: '测算限额影响',
      prompt: '结合压力测试结果测算限额/偏好调整影响，给出调整建议并走审批。',
      kind: 'chat'
    };
  } else if (path.includes('/remediation')) {
    base[1] = {
      key: 'letter',
      label: '生成督办函',
      prompt: '汇总逾期整改事项生成督办函草稿，审批通过后以申请人身份签发登记。',
      kind: 'chat'
    };
  }
  return base;
}

// ---------------- 种子数据：18 条建议任务（5 类场景） ----------------

type TaskSeed = [
  code: string,
  scene: WriteScene,
  status: ApprovalStatus,
  targetType: string,
  targetCode: string,
  targetName: string,
  targetPath: string,
  title: string,
  writeScope: string,
  basis: string,
  confidence: number,
  changes: Array<[string, string, string]>,
  extra?: Partial<ApprovalTask>
];

const TASK_SEEDS: TaskSeed[] = [
  [
    'CG-2026-001',
    'WARN_RULE_TRIAL',
    'PENDING_APPROVAL',
    '预警规则',
    'WR-2026-018',
    '关联方资金往来异常预警规则',
    '/audit/warn/rule',
    '建议校准阈值后启用「关联方资金往来异常」预警规则',
    '启用规则并将单日累计往来阈值由 500 万元调整为 300 万元（规则配置 WRITE）',
    '近 30 天试运行 46 次命中，11 次经人工研判为真实异常，命中率 23.9%；阈值下调后预计命中率提升至 31%，误报率可控。',
    88,
    [
      ['规则状态', '草稿（停用）', '启用'],
      ['单日累计阈值', '500 万元', '300 万元'],
      ['严重等级', '中', '高']
    ]
  ],
  [
    'CG-2026-002',
    'WARN_RULE_TRIAL',
    'APPROVED',
    '预警规则',
    'WR-2026-021',
    '应收账款逾期率突增预警规则',
    '/audit/warn/rule',
    '建议启用「应收账款逾期率突增」预警规则',
    '启用规则（仅状态变更 WRITE，阈值不变）',
    '试运行 20 天命中 18 次，与账龄迁移表核对一致率 94%，规则表达式已通过试运行校验。',
    91,
    [['规则状态', '草稿（停用）', '启用']],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-25 09:12:08',
      approvalOpinion: '试运行证据充分，同意启用，注意首周复核误报。',
      approvalNo: 'AP-20261225-001'
    }
  ],
  [
    'CG-2026-003',
    'WARN_RULE_TRIAL',
    'EXECUTED',
    '预警规则',
    'WR-2026-015',
    '存货周转天数异常预警规则',
    '/audit/warn/rule',
    '建议启用「存货周转天数异常」预警规则',
    '启用规则并将偏离度阈值由 20% 调整为 15%',
    '试运行覆盖 6 家制造板块子公司，命中 23 次，经核实 19 次为真实积压风险。',
    86,
    [
      ['规则状态', '停用', '启用'],
      ['偏离度阈值', '20%', '15%']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-24 16:40:21',
      approvalOpinion: '同意，按月跟踪误报。',
      approvalNo: 'AP-20261224-014',
      executedAt: '2026-12-24 17:02:44',
      executeActor: CURRENT_APPLICANT,
      executeResult: '规则已启用，阈值已更新，规则版本 v3。',
      traceId: 'CT-20261224-009'
    }
  ],
  [
    'CG-2026-004',
    'RISK_LEVEL_ADJUST',
    'PENDING_APPROVAL',
    '风险条目',
    'R-1023',
    '关联交易定价公允性风险',
    '/audit/risk/list',
    '建议将 R-1023 风险等级由「高」上调为「极高」',
    '调整风险等级与风险贡献分（风险库 WRITE，不删除历史评估）',
    '关联交易占营业收入比连续两期超过红灯阈值（18.6%/21.3%），风险贡献分由 18 升至 22，且存在 2 笔定价依据不充分交易。',
    84,
    [
      ['风险等级', '高', '极高'],
      ['风险贡献分', '18', '22'],
      ['预警联动', '黄灯', '红灯']
    ]
  ],
  [
    'CG-2026-005',
    'RISK_LEVEL_ADJUST',
    'APPROVED',
    '风险条目',
    'R-1047',
    '外汇汇率敞口风险',
    '/audit/risk/list',
    '建议将 R-1047 风险等级由「中」上调为「高」',
    '调整风险等级（风险库 WRITE）',
    '人民币对美元汇率单月波动 3.2%，外汇敞口 4.8 亿美元超过偏好限额 96%，压力测试损失扩大。',
    82,
    [['风险等级', '中', '高']],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-25 10:05:33',
      approvalOpinion: '同意调级，同步推送资金部。',
      approvalNo: 'AP-20261225-002'
    }
  ],
  [
    'CG-2026-006',
    'RISK_LEVEL_ADJUST',
    'EXECUTED',
    '风险条目',
    'R-1008',
    '债务集中度风险',
    '/audit/risk/list',
    '建议将 R-1008 风险等级由「高」上调为「极高」',
    '调整风险等级（风险库 WRITE）',
    '前五大债权人集中度 68%，短期债务占比 54%，再融资压力测试下存在 2 个季度缺口。',
    89,
    [
      ['风险等级', '高', '极高'],
      ['风险贡献分', '20', '24']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-23 14:20:00',
      approvalOpinion: '同意，纳入董事会风险报告。',
      approvalNo: 'AP-20261223-007',
      executedAt: '2026-12-23 15:08:19',
      executeActor: CURRENT_APPLICANT,
      executeResult: 'R-1008 等级已更新为极高，评估记录已追加。',
      traceId: 'CT-20261223-006'
    }
  ],
  [
    'CG-2026-007',
    'DEFECT_REMEDY_CLOSE',
    'PENDING_APPROVAL',
    '控制缺陷',
    'DF-2026-031',
    '资金支付审批权限执行不到位',
    '/audit/ics/defect',
    '建议对 DF-2026-031 整改完成予以销号',
    '缺陷销号并写入复测结论（缺陷台账 WRITE，保留整改轨迹）',
    '已提交付款审批单 17 份、权限复核记录 1 份；复测抽样 25 笔，审批权限符合率 100%，未发现同类问题。',
    90,
    [
      ['缺陷状态', '整改中', '已销号'],
      ['复测结论', '未复测', '通过（25/25）'],
      ['销号时间', '—', '审批执行时间']
    ]
  ],
  [
    'CG-2026-008',
    'DEFECT_REMEDY_CLOSE',
    'EXECUTED',
    '控制缺陷',
    'DF-2026-027',
    '合同用印台账不完整',
    '/audit/ics/defect',
    '建议对 DF-2026-027 予以销号',
    '缺陷销号（缺陷台账 WRITE）',
    '用印台账已补录 132 条历史记录并上线电子用印登记，连续 30 天抽查完整率 100%。',
    93,
    [
      ['缺陷状态', '整改中', '已销号'],
      ['台账完整率', '82%', '100%']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-22 11:00:42',
      approvalOpinion: '证据充分，同意销号。',
      approvalNo: 'AP-20261222-003',
      executedAt: '2026-12-22 11:26:55',
      executeActor: CURRENT_APPLICANT,
      executeResult: 'DF-2026-027 已销号，销号结论已归档。',
      traceId: 'CT-20261222-004'
    }
  ],
  [
    'CG-2026-009',
    'DEFECT_REMEDY_CLOSE',
    'REJECTED',
    '控制缺陷',
    'DF-2026-035',
    '印章外带登记缺失',
    '/audit/ics/defect',
    '建议对 DF-2026-035 予以销号',
    '缺陷销号（缺陷台账 WRITE）',
    '责任部门仅提交情况说明，未提供外带审批与归还登记的系统记录，整改证据不足。',
    61,
    [['缺陷状态', '整改中', '已销号（拟）']],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: undefined,
      rejectedAt: '2026-12-24 15:30:12',
      rejectReason: '缺少系统登记记录与抽查样本，退回补充整改证据后重新发起。',
      approvalNo: 'AP-20261224-011'
    }
  ],
  [
    'CG-2026-010',
    'LIMIT_PREF_ADJUST',
    'PENDING_APPROVAL',
    '风险限额',
    'LP-2026-006',
    '单一客户授信集中度限额',
    '/audit/quant/limit',
    '建议维持 10% 集中度限额并强化预警（不建议上调至 12%）',
    '限额参数调整建议（本次为“维持+监测频率”变更 WRITE）',
    '压力测试显示最大客户违约情景资本占用上升 1.8 个百分点；若上调至 12%，超限客户数将由 2 户增至 5 户。',
    80,
    [
      ['集中度限额', '10%', '10%（维持）'],
      ['监测频率', '月度', '周度'],
      ['超限处置', '预警', '预警+暂停新增授信']
    ]
  ],
  [
    'CG-2026-011',
    'LIMIT_PREF_ADJUST',
    'EXECUTED',
    '风险限额',
    'LP-2026-003',
    '外汇敞口限额',
    '/audit/quant/limit',
    '建议将外汇敞口限额由 5,000 万美元下调至 4,200 万美元',
    '限额参数变更（限额台账 WRITE）',
    '汇率波动率上行，近 30 天敞口峰值 4,860 万美元，压力情景下 VaR 超偏好阈值。',
    87,
    [
      ['敞口限额', '5,000 万美元', '4,200 万美元'],
      ['预警线', '限额 90%', '限额 85%']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-21 09:40:00',
      approvalOpinion: '同意下调，资金部按周报送敞口。',
      approvalNo: 'AP-20261221-002',
      executedAt: '2026-12-21 10:15:37',
      executeActor: CURRENT_APPLICANT,
      executeResult: 'LP-2026-003 限额已更新，预警线同步调整。',
      traceId: 'CT-20261221-002'
    }
  ],
  [
    'CG-2026-012',
    'SUPERVISION_LETTER',
    'PENDING_APPROVAL',
    '督办函',
    'DB-2026-019',
    '关于限期完成 DF-2026-031 整改的督办函',
    '/audit/remediation/escalation',
    '建议生成并签发 DF-2026-031 逾期整改督办函',
    '生成督办函草稿并登记签发（文书 WRITE，不替代线下用印）',
    'DF-2026-031 整改期限已过 6 天，责任部门财务部未提交销号材料，按督办管理办法应发函并抄送分管领导。',
    92,
    [
      ['督办函编号', '—', 'DB-2026-019'],
      ['督办级别', '—', '一级（逾期 6 天）'],
      ['抄送', '—', '分管财务副总经理、审计部主任']
    ]
  ],
  [
    'CG-2026-013',
    'SUPERVISION_LETTER',
    'APPROVED',
    '督办函',
    'DB-2026-017',
    '关于采购合同整改事项的督办函',
    '/audit/remediation/escalation',
    '建议生成采购部合同整改督办函',
    '生成督办函草稿并登记签发（文书 WRITE）',
    '采购合同审计发现 12 项问题，其中 4 项逾期未改，建议发函要求 10 个工作日内反馈。',
    85,
    [
      ['督办函编号', '—', 'DB-2026-017'],
      ['整改期限', '—', '10 个工作日']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-25 11:20:46',
      approvalOpinion: '同意签发，措辞按制度模板。',
      approvalNo: 'AP-20261225-003'
    }
  ],
  [
    'CG-2026-014',
    'SUPERVISION_LETTER',
    'EXECUTED',
    '督办函',
    'DB-2026-012',
    '工程管理部结算资料整改督办函',
    '/audit/remediation/escalation',
    '建议生成工程结算资料整改督办函',
    '生成督办函并登记签发（文书 WRITE）',
    '工程审计发现 8 个项目结算资料缺失，已逾期 15 天，符合一级督办条件。',
    90,
    [
      ['督办函编号', '—', 'DB-2026-012'],
      ['督办级别', '—', '一级']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-19 15:00:00',
      approvalOpinion: '同意。',
      approvalNo: 'AP-20261219-005',
      executedAt: '2026-12-19 16:10:22',
      executeActor: CURRENT_APPLICANT,
      executeResult: '督办函 DB-2026-012 已登记签发，送达回执待回填。',
      traceId: 'CT-20261219-005'
    }
  ],
  [
    'CG-2026-015',
    'WARN_RULE_TRIAL',
    'EXECUTED',
    '预警规则',
    'WR-2026-009',
    '供应商集中付款异常预警规则',
    '/audit/warn/rule',
    '建议启用「供应商集中付款异常」预警规则',
    '启用规则（状态 WRITE）',
    '试运行命中 15 次，全部有对应付款审批，误报主要来自月末集中付款，已增加白名单口径。',
    79,
    [['规则状态', '停用', '启用']],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-18 10:00:00',
      approvalOpinion: '同意，白名单按月复核。',
      approvalNo: 'AP-20261218-001',
      executedAt: '2026-12-18 10:30:11',
      executeActor: CURRENT_APPLICANT,
      executeResult: '规则已启用，白名单口径 v2 生效。',
      traceId: 'CT-20261218-001'
    }
  ],
  [
    'CG-2026-016',
    'RISK_LEVEL_ADJUST',
    'EXECUTED',
    '风险条目',
    'R-1062',
    '数据安全与个人信息保护风险',
    '/audit/risk/list',
    '建议将 R-1062 由「中」上调为「高」',
    '调整风险等级（风险库 WRITE）',
    '数据安全检查发现 2 项高危配置问题，且个人信息导出审批日志不完整，合规风险上升。',
    83,
    [['风险等级', '中', '高']],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-17 14:00:00',
      approvalOpinion: '同意，同步信息安全部。',
      approvalNo: 'AP-20261217-004',
      executedAt: '2026-12-17 15:22:40',
      executeActor: CURRENT_APPLICANT,
      executeResult: 'R-1062 已调级，整改任务已联动生成。',
      traceId: 'CT-20261217-003'
    }
  ],
  [
    'CG-2026-017',
    'DEFECT_REMEDY_CLOSE',
    'EXECUTED',
    '控制缺陷',
    'DF-2026-022',
    '权限定期复核记录缺失',
    '/audit/ics/defect',
    '建议对 DF-2026-022 予以销号',
    '缺陷销号（缺陷台账 WRITE）',
    '已完成三季度权限复核并补齐签字记录，权限系统导出与复核表一致。',
    88,
    [['缺陷状态', '整改中', '已销号']],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-16 09:30:00',
      approvalOpinion: '同意销号。',
      approvalNo: 'AP-20261216-002',
      executedAt: '2026-12-16 10:05:58',
      executeActor: CURRENT_APPLICANT,
      executeResult: 'DF-2026-022 已销号。',
      traceId: 'CT-20261216-002'
    }
  ],
  [
    'CG-2026-018',
    'LIMIT_PREF_ADJUST',
    'EXECUTED',
    '风险限额',
    'LP-2026-009',
    '对外担保余额限额',
    '/audit/quant/limit',
    '建议将对外担保余额限额由净资产 40% 调整为 35%',
    '限额参数变更（限额台账 WRITE）',
    '担保余额已达净资产 38.2%，其中对参股公司担保占比 61%，或有负债风险上升。',
    86,
    [
      ['担保余额限额', '净资产 40%', '净资产 35%'],
      ['预警线', '35%', '30%']
    ],
    {
      approver: DEFAULT_APPROVER,
      approvedAt: '2026-12-15 16:00:00',
      approvalOpinion: '同意，提交董事会备案。',
      approvalNo: 'AP-20261215-006',
      executedAt: '2026-12-15 17:11:09',
      executeActor: CURRENT_APPLICANT,
      executeResult: 'LP-2026-009 限额已更新并推送风控看板。',
      traceId: 'CT-20261215-006'
    }
  ]
];

function buildTask(seed: TaskSeed): ApprovalTask {
  const [
    code,
    scene,
    status,
    targetType,
    targetCode,
    targetName,
    targetPath,
    title,
    writeScope,
    basis,
    confidence,
    changes,
    extra
  ] = seed;
  const meta = SCENE_META[scene];
  return {
    id: `TASK-${code}`,
    code,
    scene,
    sceneLabel: meta.label,
    title,
    targetType,
    targetCode,
    targetName,
    targetPath,
    writeDeclared: true,
    writeScope,
    changes: changes.map(([field, before, after]) => ({ field, before, after })),
    basis,
    confidence,
    status,
    applicant: CURRENT_APPLICANT,
    createdAt: '2026-12-25 08:40:00',
    ...extra
  };
}

// ---------------- 种子数据：9 条执行留痕（≥8） ----------------

type TraceSeed = [
  code: string,
  taskCode: string,
  approvalNo: string,
  scene: WriteScene,
  targetType: string,
  targetCode: string,
  targetName: string,
  targetPath: string,
  executedAt: string,
  result: string,
  changes: Array<[string, string, string]>
];

const TRACE_SEEDS: TraceSeed[] = [
  [
    'CT-20261224-009',
    'CG-2026-003',
    'AP-20261224-014',
    'WARN_RULE_TRIAL',
    '预警规则',
    'WR-2026-015',
    '存货周转天数异常预警规则',
    '/audit/warn/rule',
    '2026-12-24 17:02:44',
    '规则已启用，阈值已更新，规则版本 v3。',
    [
      ['规则状态', '停用', '启用'],
      ['偏离度阈值', '20%', '15%']
    ]
  ],
  [
    'CT-20261223-006',
    'CG-2026-006',
    'AP-20261223-007',
    'RISK_LEVEL_ADJUST',
    '风险条目',
    'R-1008',
    '债务集中度风险',
    '/audit/risk/list',
    '2026-12-23 15:08:19',
    'R-1008 等级已更新为极高，评估记录已追加。',
    [
      ['风险等级', '高', '极高'],
      ['风险贡献分', '20', '24']
    ]
  ],
  [
    'CT-20261222-004',
    'CG-2026-008',
    'AP-20261222-003',
    'DEFECT_REMEDY_CLOSE',
    '控制缺陷',
    'DF-2026-027',
    '合同用印台账不完整',
    '/audit/ics/defect',
    '2026-12-22 11:26:55',
    'DF-2026-027 已销号，销号结论已归档。',
    [
      ['缺陷状态', '整改中', '已销号'],
      ['台账完整率', '82%', '100%']
    ]
  ],
  [
    'CT-20261221-002',
    'CG-2026-011',
    'AP-20261221-002',
    'LIMIT_PREF_ADJUST',
    '风险限额',
    'LP-2026-003',
    '外汇敞口限额',
    '/audit/quant/limit',
    '2026-12-21 10:15:37',
    'LP-2026-003 限额已更新，预警线同步调整。',
    [
      ['敞口限额', '5,000 万美元', '4,200 万美元'],
      ['预警线', '限额 90%', '限额 85%']
    ]
  ],
  [
    'CT-20261219-005',
    'CG-2026-014',
    'AP-20261219-005',
    'SUPERVISION_LETTER',
    '督办函',
    'DB-2026-012',
    '工程管理部结算资料整改督办函',
    '/audit/remediation/escalation',
    '2026-12-19 16:10:22',
    '督办函 DB-2026-012 已登记签发，送达回执待回填。',
    [
      ['督办函编号', '—', 'DB-2026-012'],
      ['督办级别', '—', '一级']
    ]
  ],
  [
    'CT-20261218-001',
    'CG-2026-015',
    'AP-20261218-001',
    'WARN_RULE_TRIAL',
    '预警规则',
    'WR-2026-009',
    '供应商集中付款异常预警规则',
    '/audit/warn/rule',
    '2026-12-18 10:30:11',
    '规则已启用，白名单口径 v2 生效。',
    [['规则状态', '停用', '启用']]
  ],
  [
    'CT-20261217-003',
    'CG-2026-016',
    'AP-20261217-004',
    'RISK_LEVEL_ADJUST',
    '风险条目',
    'R-1062',
    '数据安全与个人信息保护风险',
    '/audit/risk/list',
    '2026-12-17 15:22:40',
    'R-1062 已调级，整改任务已联动生成。',
    [['风险等级', '中', '高']]
  ],
  [
    'CT-20261216-002',
    'CG-2026-017',
    'AP-20261216-002',
    'DEFECT_REMEDY_CLOSE',
    '控制缺陷',
    'DF-2026-022',
    '权限定期复核记录缺失',
    '/audit/ics/defect',
    '2026-12-16 10:05:58',
    'DF-2026-022 已销号。',
    [['缺陷状态', '整改中', '已销号']]
  ],
  [
    'CT-20261215-006',
    'CG-2026-018',
    'AP-20261215-006',
    'LIMIT_PREF_ADJUST',
    '风险限额',
    'LP-2026-009',
    '对外担保余额限额',
    '/audit/quant/limit',
    '2026-12-15 17:11:09',
    'LP-2026-009 限额已更新并推送风控看板。',
    [
      ['担保余额限额', '净资产 40%', '净资产 35%'],
      ['预警线', '35%', '30%']
    ]
  ]
];

function buildTrace(seed: TraceSeed): ExecuteTrace {
  const [
    code,
    taskCode,
    approvalNo,
    scene,
    targetType,
    targetCode,
    targetName,
    targetPath,
    executedAt,
    result,
    changes
  ] = seed;
  const task = TASK_SEEDS.find(t => t[0] === taskCode);
  return {
    id: `TRACE-${code}`,
    code,
    taskId: `TASK-${taskCode}`,
    approvalNo,
    scene,
    sceneLabel: SCENE_META[scene].label,
    applicant: CURRENT_APPLICANT,
    approver: task?.[12]?.approver || DEFAULT_APPROVER,
    targetType,
    targetCode,
    targetName,
    targetPath,
    changes: changes.map(([field, before, after]) => ({ field, before, after })),
    executedAt,
    result,
    idempotentKey: `${taskCode}@${approvalNo}`
  };
}

// ---------------- 种子数据：6 条会话 ----------------

// eslint-disable-next-line max-params -- 种子消息构造器：id/角色/正文/附加字段四个位置参数最直观
function msg(
  id: string,
  role: CopilotMessage['role'],
  content: string,
  extra?: Partial<CopilotMessage>
): CopilotMessage {
  return { id, role, kind: 'text', content, createdAt: '2026-12-25 08:45:00', ...extra };
}

const SESSION_SEEDS: CopilotSession[] = [
  {
    id: 'CS-0001',
    title: 'WR-2026-018 试运行解读',
    createdAt: '2026-12-25 08:45:00',
    updatedAt: '2026-12-25 08:52:00',
    messages: [
      msg('M-0001', 'user', '解读 WR-2026-018 关联方资金往来异常规则的试运行结果。'),
      msg(
        'M-0002',
        'assistant',
        '该规则近 30 天试运行命中 46 次，人工研判真实异常 11 次，命中率 23.9%。主要误报来自月末集中结算，建议将单日累计阈值由 500 万元下调至 300 万元并补充关联方白名单。启用与阈值变更属于 WRITE 操作，我已生成待审批任务 CG-2026-001，批准后由你本人执行一次。',
        {
          citations: [
            { title: '预警规则配置', path: '/audit/warn/rule', code: 'WR-2026-018', desc: '规则详情与试运行' },
            { title: '预警事件', path: '/audit/warn/event', code: 'WE-20261224-09', desc: '最近命中事件' }
          ],
          taskId: 'TASK-CG-2026-001'
        }
      )
    ]
  },
  {
    id: 'CS-0002',
    title: 'R-1023 风险等级调整分析',
    createdAt: '2026-12-25 09:00:00',
    updatedAt: '2026-12-25 09:06:00',
    messages: [
      msg('M-0003', 'user', 'R-1023 要不要调到极高？'),
      msg(
        'M-0004',
        'assistant',
        '建议上调。关联交易占比连续两期超过红灯阈值，风险贡献分由 18 升至 22，且有 2 笔定价依据不充分。调整会写入风险库并保留历史评估，已生成 CG-2026-004 待审批。',
        {
          citations: [{ title: '风险库与评估', path: '/audit/risk/list', code: 'R-1023', desc: '风险条目' }],
          taskId: 'TASK-CG-2026-004'
        }
      )
    ]
  },
  {
    id: 'CS-0003',
    title: 'DF-2026-031 销号评估',
    createdAt: '2026-12-25 09:20:00',
    updatedAt: '2026-12-25 09:28:00',
    messages: [
      msg('M-0005', 'user', 'DF-2026-031 的整改证据够不够销号？'),
      msg(
        'M-0006',
        'assistant',
        '基本充分：付款审批单 17 份、权限复核记录 1 份，复测抽样 25 笔符合率 100%。建议销号并把复测结论写入缺陷台账，销号动作需审批，任务 CG-2026-007 已生成。',
        {
          citations: [
            { title: '缺陷认定与穿行测试', path: '/audit/ics/defect', code: 'DF-2026-031', desc: '缺陷详情' }
          ],
          taskId: 'TASK-CG-2026-007'
        }
      )
    ]
  },
  {
    id: 'CS-0004',
    title: 'LP-2026-006 限额偏好讨论',
    createdAt: '2026-12-25 09:40:00',
    updatedAt: '2026-12-25 09:47:00',
    messages: [
      msg('M-0007', 'user', '单一客户集中度限额要不要从 10% 放宽到 12%？'),
      msg(
        'M-0008',
        'assistant',
        '不建议放宽。压力测试显示放宽后超限客户由 2 户增至 5 户，最大客户违约情景资本占用上升 1.8 个百分点。建议维持 10%，把监测频率提到周度并对超限客户暂停新增授信，变更任务 CG-2026-010 待审批。',
        {
          citations: [{ title: '风险偏好与限额', path: '/audit/quant/limit', code: 'LP-2026-006', desc: '限额参数' }],
          taskId: 'TASK-CG-2026-010'
        }
      )
    ]
  },
  {
    id: 'CS-0005',
    title: '督办函 DB-2026-019 生成',
    createdAt: '2026-12-25 10:00:00',
    updatedAt: '2026-12-25 10:09:00',
    messages: [
      msg('M-0009', 'user', 'DF-2026-031 逾期了，帮我生成督办函。'),
      msg(
        'M-0010',
        'assistant',
        '已按一级督办模板生成 DB-2026-019 草稿，含逾期事实、整改要求与抄送范围。文书签发属于 WRITE，任务 CG-2026-012 待审批；批准后以你本人身份登记签发，线下用印仍按制度执行。',
        {
          citations: [
            { title: '整改督办中心', path: '/audit/remediation/escalation', code: 'DB-2026-019', desc: '督办函管理' },
            { title: '缺陷台账', path: '/audit/deficiency/list', code: 'DF-2026-031', desc: '关联缺陷' }
          ],
          taskId: 'TASK-CG-2026-012'
        }
      )
    ]
  },
  {
    id: 'CS-0006',
    title: '内控驾驶舱本页解读',
    createdAt: '2026-12-25 10:20:00',
    updatedAt: '2026-12-25 10:25:00',
    messages: [
      msg('M-0011', 'user', '解读一下内控驾驶舱当前盘面。'),
      msg(
        'M-0012',
        'assistant',
        '当前覆盖 42 家成员单位：红灯风险 7 项、重大缺陷 3 项、逾期整改 13 项。建议优先跟进 DF-2026-031 销号与 R-1023 调级两条待审批任务，可在 AI 建议中心查看完整闭环。',
        {
          citations: [
            { title: 'AI 建议中心', path: '/audit/copilot/suggestions', desc: '审批闭环' },
            { title: 'AI 轨迹查看', path: '/audit/copilot/trace', desc: '执行留痕' }
          ]
        }
      )
    ]
  }
];

// ---------------- 内存库 ----------------

const store = reactive({
  tasks: TASK_SEEDS.map(buildTask),
  traces: TRACE_SEEDS.map(buildTrace),
  sessions: SESSION_SEEDS.map(s => ({ ...s, messages: s.messages.map(m => ({ ...m })) }))
});

function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

function nextCode(prefix: string, list: Array<{ code: string }>, pad = 3): string {
  let max = 0;
  for (const item of list) {
    const m = item.code.match(/(\d+)$/);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(pad, '0')}`;
}

// ---------------- 任务查询与状态机 ----------------

export function taskPage(query: TaskQuery = {}): PageData<ApprovalTask> {
  const pageNum = query.pageNum || 1;
  const pageSize = query.pageSize || 10;
  const kw = query.keyword?.trim().toLowerCase();
  let rows = store.tasks.filter(t => {
    if (query.scene && t.scene !== query.scene) return false;
    if (query.status && t.status !== query.status) return false;
    if (kw) {
      const hay =
        `${t.code} ${t.title} ${t.targetCode} ${t.targetName} ${t.applicant} ${t.approvalNo || ''}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
  rows = [...rows].sort((a, b) => {
    if (a.createdAt === b.createdAt) return 0;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
  const total = rows.length;
  return { rows: rows.slice((pageNum - 1) * pageSize, pageNum * pageSize), total, pageNum, pageSize };
}

export function taskDetail(id: string): ApprovalTask {
  const task = store.tasks.find(t => t.id === id || t.code === id);
  if (!task) throw new Error('建议任务不存在或已被清理');
  return task;
}

export interface TaskCreateCmd {
  scene: WriteScene;
  targetCode: string;
  targetName: string;
  title: string;
  writeScope: string;
  basis: string;
  confidence?: number;
  changes: Array<[string, string, string]>;
}

/** AI 生成建议任务：一律 PENDING_APPROVAL，禁止直接执行写操作 */
export function taskCreate(cmd: TaskCreateCmd): ApprovalTask {
  const meta = SCENE_META[cmd.scene];
  const code = nextCode('CG-2026', store.tasks);
  const task: ApprovalTask = {
    id: `TASK-${code}`,
    code,
    scene: cmd.scene,
    sceneLabel: meta.label,
    title: cmd.title,
    targetType: meta.targetType,
    targetCode: cmd.targetCode,
    targetName: cmd.targetName,
    targetPath: meta.targetPath,
    writeDeclared: true,
    writeScope: cmd.writeScope,
    changes: cmd.changes.map(([field, before, after]) => ({ field, before, after })),
    basis: cmd.basis,
    confidence: cmd.confidence ?? 82,
    status: 'PENDING_APPROVAL',
    applicant: CURRENT_APPLICANT,
    createdAt: nowText()
  };
  store.tasks.unshift(task);
  return task;
}

export interface ApproveCmd {
  approver: string;
  opinion: string;
}

export function taskApprove(id: string, cmd: ApproveCmd): ApprovalTask {
  const task = taskDetail(id);
  if (task.status !== 'PENDING_APPROVAL') {
    throw new Error(`当前状态「${STATUS_META[task.status].label}」不可审批，仅待审批任务可审批`);
  }
  if (!cmd.approver.trim()) throw new Error('请填写审批人');
  if (!cmd.opinion.trim()) throw new Error('请填写审批意见');
  task.status = 'APPROVED';
  task.approver = cmd.approver.trim();
  task.approvalOpinion = cmd.opinion.trim();
  task.approvedAt = nowText();
  task.approvalNo = nextCode(
    'AP-20261225',
    store.tasks.map(t => ({ code: t.approvalNo || '' }))
  );
  return task;
}

export function taskReject(id: string, cmd: { approver: string; reason: string }): ApprovalTask {
  const task = taskDetail(id);
  if (task.status !== 'PENDING_APPROVAL') {
    throw new Error(`当前状态「${STATUS_META[task.status].label}」不可驳回`);
  }
  if (!cmd.approver.trim()) throw new Error('请填写审批人');
  if (!cmd.reason.trim()) throw new Error('驳回必须填写原因');
  task.status = 'REJECTED';
  task.approver = cmd.approver.trim();
  task.rejectReason = cmd.reason.trim();
  task.rejectedAt = nowText();
  task.approvalNo ||= nextCode(
    'AP-20261225',
    store.tasks.map(t => ({ code: t.approvalNo || '' }))
  );
  return task;
}

/**
 * 执行（幂等）：仅 APPROVED 且无 executedAt 可执行一次；
 * 重复调用直接返回已生成的 trace，不重复写留痕。
 */
export function taskExecute(id: string, actor = CURRENT_APPLICANT): ExecuteTrace {
  const task = taskDetail(id);
  if (task.executedAt && task.traceId) {
    const existed = store.traces.find(t => t.id === task.traceId);
    if (existed) return existed;
  }
  if (task.status !== 'APPROVED' || !task.approvalNo) {
    throw new Error('仅「已批准·待执行」任务可执行；未审批写操作必须停留在待审批状态');
  }
  const executedAt = nowText();
  const traceCode = nextCode('CT-20261225', store.traces);
  const trace: ExecuteTrace = {
    id: `TRACE-${traceCode}`,
    code: traceCode,
    taskId: task.id,
    approvalNo: task.approvalNo,
    scene: task.scene,
    sceneLabel: task.sceneLabel,
    applicant: task.applicant,
    approver: task.approver || DEFAULT_APPROVER,
    targetType: task.targetType,
    targetCode: task.targetCode,
    targetName: task.targetName,
    targetPath: task.targetPath,
    changes: task.changes.map(c => ({ ...c })),
    executedAt,
    result: `已以申请人身份执行：${task.writeScope}；业务对象 ${task.targetCode} 变更已生效（演示态仅写 AI 轨迹，不改业务 demo 字段）。`,
    idempotentKey: `${task.code}@${task.approvalNo}`
  };
  store.traces.unshift(trace);
  task.status = 'EXECUTED';
  task.executedAt = executedAt;
  task.executeActor = actor;
  task.executeResult = trace.result;
  task.traceId = trace.id;
  return trace;
}

// ---------------- 执行留痕查询 ----------------

export function tracePage(query: TraceQuery = {}): PageData<ExecuteTrace> {
  const pageNum = query.pageNum || 1;
  const pageSize = query.pageSize || 10;
  const kw = query.keyword?.trim().toLowerCase();
  let rows = store.traces.filter(t => {
    if (query.scene && t.scene !== query.scene) return false;
    if (kw) {
      const hay =
        `${t.code} ${t.taskId} ${t.approvalNo} ${t.targetCode} ${t.targetName} ${t.applicant} ${t.approver}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  });
  rows = [...rows].sort((a, b) => {
    if (a.executedAt === b.executedAt) return 0;
    return a.executedAt < b.executedAt ? 1 : -1;
  });
  const total = rows.length;
  return { rows: rows.slice((pageNum - 1) * pageSize, pageNum * pageSize), total, pageNum, pageSize };
}

// ---------------- 会话 ----------------

export function sessionList(): CopilotSession[] {
  return [...store.sessions].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export function sessionCreate(title = '新的审计对话'): CopilotSession {
  const code = nextCode(
    'CS',
    store.sessions.map(s => ({ code: s.id }))
  );
  const session: CopilotSession = {
    id: code,
    title,
    createdAt: nowText(),
    updatedAt: nowText(),
    messages: [
      msg(
        `${code}-M0`,
        'assistant',
        '你好，我是审计 AI 助手。我可以解读当前页面数据、生成整改建议；涉及写操作时会先声明 WRITE 并进入审批，批准后由你本人执行一次。',
        {
          createdAt: nowText()
        }
      )
    ]
  };
  store.sessions.unshift(session);
  return session;
}

export function sessionRename(id: string, title: string): CopilotSession {
  const s = store.sessions.find(x => x.id === id);
  if (!s) throw new Error('会话不存在');
  s.title = title.trim() || s.title;
  s.updatedAt = nowText();
  return s;
}

export function sessionRemove(id: string): void {
  const idx = store.sessions.findIndex(x => x.id === id);
  if (idx >= 0) store.sessions.splice(idx, 1);
}

export function sessionAppend(sessionId: string, message: Omit<CopilotMessage, 'id' | 'createdAt'>): CopilotMessage {
  const s = store.sessions.find(x => x.id === sessionId);
  if (!s) throw new Error('会话不存在');
  const m: CopilotMessage = { ...message, id: `${sessionId}-M${Date.now()}`, createdAt: nowText() };
  s.messages.push(m);
  s.updatedAt = nowText();
  return m;
}

export function sessionUpdate(sessionId: string, messageId: string, patch: Partial<CopilotMessage>): void {
  const s = store.sessions.find(x => x.id === sessionId);
  const m = s?.messages.find(x => x.id === messageId);
  if (m) Object.assign(m, patch);
}

// ---------------- 对话回复（纯前端规则生成，组件负责流式渲染） ----------------

function detectScene(path: string): WriteScene | null {
  if (path.includes('/warn')) return 'WARN_RULE_TRIAL';
  if (path.includes('/risk')) return 'RISK_LEVEL_ADJUST';
  if (path.includes('/defect') || path.includes('/ics')) return 'DEFECT_REMEDY_CLOSE';
  if (path.includes('/limit') || path.includes('/erm')) return 'LIMIT_PREF_ADJUST';
  if (path.includes('/remediation')) return 'SUPERVISION_LETTER';
  return null;
}

function contextName(cmd: ChatCommand): string {
  const preset = PAGE_CONTEXT_PRESETS[cmd.path || ''];
  if (preset) return `${preset.objectType} ${preset.objectCode}（${preset.objectName}）`;
  return `当前页面「${cmd.title || cmd.path}」`;
}

function fallbackCitations(): Citation[] {
  return [
    { title: 'AI 建议中心', path: '/audit/copilot/suggestions', desc: '审批闭环' },
    { title: 'AI 轨迹查看', path: '/audit/copilot/trace', desc: '执行留痕' }
  ];
}

function writeReply(cmd: ChatCommand): ChatReply {
  const scene = detectScene(cmd.path || '');
  const matched = scene ? store.tasks.find(t => t.scene === scene && t.status === 'PENDING_APPROVAL') : undefined;
  const tail = matched
    ? `当前已有一条同类待审批任务 ${matched.code}（${matched.targetCode}），可在 AI 建议中心审批。`
    : '可在 AI 建议中心选择五类场景新建建议任务。';
  return {
    content:
      `涉及写操作的请求已按 WRITE 声明处理：AI 不会直接修改业务字段，而是生成「待审批」建议任务。` +
      `审批通过后，执行按钮才会可用，且仅能以申请人身份执行一次（executedAt 幂等保护），全过程写入 AI 轨迹。${tail}`,
    citations: [
      { title: 'AI 建议中心', path: '/audit/copilot/suggestions', code: matched?.code, desc: '建议→审批→执行闭环' },
      { title: 'AI 轨迹查看', path: '/audit/copilot/trace', desc: '执行留痕' }
    ],
    taskId: matched?.id,
    action: { label: '前往审批闭环', path: '/audit/copilot/suggestions', intent: 'open-panel' }
  };
}

function remedyReply(cmd: ChatCommand): ChatReply {
  return {
    content:
      `针对 ${contextName(cmd)}，整改建议应包含：①事实与口径（抽样量、不符合项）；②整改措施与责任人；③佐证材料（审批单、系统记录、复测样本）；④销号复测结论。` +
      `若涉及缺陷销号这类 WRITE 动作，需生成审批任务，批准后执行并保留前后值与审批单号。`,
    citations: [
      { title: '缺陷台账', path: '/audit/deficiency/list', code: 'DF-2026-031', desc: '缺陷与整改' },
      { title: '整改督办中心', path: '/audit/remediation/escalation', desc: '督办函' }
    ],
    action: { label: '发起销号建议', path: '/audit/copilot/suggestions', intent: 'create-task' }
  };
}

function citationReply(cmd: ChatCommand): ChatReply {
  const preset = PAGE_CONTEXT_PRESETS[cmd.path || ''];
  return {
    content:
      '已按当前页面上下文整理相关引用卡片，点击可直达对应页面或记录；引用仅用于导航与核对，不代表系统已执行任何变更。',
    citations: preset?.citations || fallbackCitations()
  };
}

function defaultReply(cmd: ChatCommand): ChatReply {
  const preset = PAGE_CONTEXT_PRESETS[cmd.path || ''];
  const summary = preset
    ? preset.summary
    : '建议先查看页面顶部指标卡与列表首行对象，再结合筛选条件核对口径；AI 解读为建议态，不作为业务事实。';
  return {
    content: `已解读 ${contextName(cmd)}。${summary}如需落地变更，可使用「发起审批型写操作」，系统会先声明 WRITE 并进入审批闭环。`,
    citations: preset?.citations || fallbackCitations(),
    action: { label: '查看 AI 建议中心', path: '/audit/copilot/suggestions' }
  };
}

export function chatReply(cmd: ChatCommand): ChatReply {
  const text = cmd.text || '';
  if (/审批|写操作|启用|调整|销号|督办函|签发|变更/.test(text)) return writeReply(cmd);
  if (/整改|销号|缺陷/.test(text)) return remedyReply(cmd);
  if (/引用|相关|依据/.test(text)) return citationReply(cmd);
  return defaultReply(cmd);
}

/** 演示复位（与其他 ext 模块 reset 口径一致，供调试/测试使用） */
export function resetCopilotGlobalDemo(): void {
  store.tasks = TASK_SEEDS.map(buildTask);
  store.traces = TRACE_SEEDS.map(buildTrace);
  store.sessions = SESSION_SEEDS.map(s => ({ ...s, messages: s.messages.map(m => ({ ...m })) }));
}
