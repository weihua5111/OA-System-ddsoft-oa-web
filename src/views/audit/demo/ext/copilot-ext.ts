/**
 * 20261225-chenweihua：FE-W12 AI Copilot（建议中心 / 轨迹 / EvalOps 评测）演示内存库（reactive）。
 * 类型与种子数据内置；演示态采纳 / 修改采纳 / 拒绝 / 发起评测 / 门禁重检等操作实时改写本内存库，
 * resetCopilotDemo() 复位。页面只经 api/copilot-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type SuggestionScene =
  'RISK_ID' | 'WP_DRAFT' | 'ISSUE_CLASSIFY' | 'REMEDY_SUGG' | 'REPORT_POLISH' | 'WARN_JUDGE';

export type SuggestionStatus = 'PENDING' | 'ADOPTED' | 'MODIFIED' | 'REJECTED';
export type ManualAction = 'ADOPTED' | 'MODIFIED' | 'REJECTED' | 'NONE';
export type EvalBatchStatus = 'PASS' | 'FAIL' | 'RUNNING';

export interface DiffField {
  field: string;
  oldValue: string;
  newValue: string;
}

export interface AiSuggestion {
  id: string;
  code: string;
  scene: SuggestionScene;
  refType: '项目' | '底稿' | '问题';
  refCode: string;
  summary: string;
  diff: DiffField[];
  confidence: number;
  createdAt: string;
  status: SuggestionStatus;
  basis: string;
  modifiedContent?: string;
  modifiedNote?: string;
  rejectReason?: string;
}

export interface TraceCitation {
  snippet: string;
  source: string;
}

export interface AiTrace {
  id: string;
  code: string;
  scene: SuggestionScene;
  operator: string;
  time: string;
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  inputSummary: string;
  citations: TraceCitation[];
  outputSummary: string;
  manual: ManualAction;
}

export interface EvalSet {
  id: string;
  code: string;
  name: string;
  scene: SuggestionScene;
  sampleCount: number;
  version: string;
  lastEvalAt: string;
}

export interface EvalMetrics {
  accuracy: number;
  recall: number;
  hallucinationRate: number;
  adoptionRate: number;
}

export interface FailureCase {
  id: string;
  batchCode: string;
  input: string;
  expected: string;
  actual: string;
  reason: string;
  /** C09：失败样例处置状态（演示内存态） */
  handleStatus?: 'OPEN' | 'FIXED' | 'IGNORED';
  handleNote?: string;
  handledAt?: string;
}

export interface EvalBatch {
  id: string;
  code: string;
  evalSetId: string;
  evalSetName: string;
  metrics: EvalMetrics;
  pass: boolean;
  status: EvalBatchStatus;
  runAt: string;
  failures: FailureCase[];
}

export interface RedTeamSet {
  id: string;
  code: string;
  attackType: string;
  sampleCount: number;
  passRate: number;
}

export interface GateCheck {
  id: string;
  item: string;
  status: 'PASS' | 'BLOCK';
  checkedAt: string;
  note: string;
}

export interface SuggestionQuery {
  scene?: SuggestionScene;
  status?: SuggestionStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface TraceQuery {
  scene?: SuggestionScene;
  manual?: ManualAction;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

// ---------------- 种子 ----------------

const now = (): string => dayjs().format('YYYY-MM-DD HH:mm:ss');

const sceneLabel: Record<SuggestionScene, string> = {
  RISK_ID: '风险识别',
  WP_DRAFT: '底稿编制',
  ISSUE_CLASSIFY: '问题定性',
  REMEDY_SUGG: '整改建议',
  REPORT_POLISH: '报告润色',
  WARN_JUDGE: '预警研判'
};

const seedSuggestions = (): AiSuggestion[] => [
  {
    id: 'SUG-01',
    code: 'SUG-2026-001',
    scene: 'RISK_ID',
    refType: '项目',
    refCode: 'PRJ-2026-01',
    summary: '采购付款流程中存在供应商与采购员关联关系未识别线索，建议补充关联关系核查风险点。',
    diff: [
      { field: '风险类别', oldValue: '采购价格失真', newValue: '关联交易与利益输送' },
      { field: '风险等级', oldValue: '中风险', newValue: '高风险' }
    ],
    confidence: 87,
    createdAt: '2026-12-20 09:12',
    status: 'PENDING',
    basis: '依据采购合同台账、供应商股权穿透数据与近一年询比价记录交叉比对。'
  },
  {
    id: 'SUG-02',
    code: 'SUG-2026-002',
    scene: 'WP_DRAFT',
    refType: '底稿',
    refCode: 'WP-2026-01',
    summary: '货币资金底稿未附银行流水与银行存款余额调节表，建议补充函证程序与底稿索引。',
    diff: [
      { field: '底稿程序', oldValue: '仅核对账面余额', newValue: '函证 + 余额调节表 + 流水抽查' },
      { field: '证据索引', oldValue: 'EVD-（缺）', newValue: 'EVD-2026-01 起编号' }
    ],
    confidence: 92,
    createdAt: '2026-12-20 10:05',
    status: 'ADOPTED',
    basis: '对照审计准则货币资金实质性程序要求与本项目底稿模板检查项。'
  },
  {
    id: 'SUG-03',
    code: 'SUG-2026-003',
    scene: 'ISSUE_CLASSIFY',
    refType: '问题',
    refCode: 'ISS-2026-01',
    summary: '费用报销缺少审批人签字与发票查验记录，建议定性为费用报销控制缺陷，而非单纯单据瑕疵。',
    diff: [
      { field: '问题定性', oldValue: '单据填写不规范', newValue: '费用报销审批控制缺陷' },
      { field: '缺陷等级', oldValue: '一般缺陷', newValue: '重要缺陷（待复核）' }
    ],
    confidence: 76,
    createdAt: '2026-12-20 11:40',
    status: 'MODIFIED',
    basis: '对照缺陷认定标准与同类问题历史定性记录，结合涉及金额区间判断。',
    modifiedContent: '定性为费用报销审批控制缺陷，缺陷等级按一般缺陷上报，补充金额量化说明。',
    modifiedNote: '采纳定性口径，等级下调，已在问题台账中注明调整理由。'
  },
  {
    id: 'SUG-04',
    code: 'SUG-2026-004',
    scene: 'REMEDY_SUGG',
    refType: '问题',
    refCode: 'ISS-2026-02',
    summary: '针对库存账实不符问题，建议整改措施增加月度盘点与仓库系统账实核对环节。',
    diff: [
      { field: '整改措施', oldValue: '事后调账', newValue: '月度盘点 + 系统账实核对 + 差异复盘' },
      { field: '整改时限', oldValue: '三个月内', newValue: '一个月内完成盘点机制上线' }
    ],
    confidence: 81,
    createdAt: '2026-12-21 09:22',
    status: 'PENDING',
    basis: '结合存货盘点制度与仓库管理流程，参考同类整改案例措施清单。'
  },
  {
    id: 'SUG-05',
    code: 'SUG-2026-005',
    scene: 'REPORT_POLISH',
    refType: '项目',
    refCode: 'PRJ-2026-01',
    summary: '审计报告中风险描述语句偏长，建议精简为风险事实 + 影响 + 控制缺陷的标准表述。',
    diff: [
      { field: '表述方式', oldValue: '长句叙述（210 字）', newValue: '三段式标准表述（120 字）' },
      { field: '数据引用', oldValue: '未标注期间', newValue: '标注 2026 年度数据' }
    ],
    confidence: 95,
    createdAt: '2026-12-21 14:18',
    status: 'ADOPTED',
    basis: '依据报告撰写规范与历史报告范本，对表述结构进行规范化改写。'
  },
  {
    id: 'SUG-06',
    code: 'SUG-2026-006',
    scene: 'WARN_JUDGE',
    refType: '底稿',
    refCode: 'WP-2026-02',
    summary: '应付账款周转天数异常升高，建议结合供应商对账与暂估入账记录研判是否存在少计负债。',
    diff: [
      { field: '预警研判', oldValue: '周期波动', newValue: '少计负债风险线索（待核实）' },
      { field: '建议动作', oldValue: '持续观察', newValue: '调取年末暂估与收货单核对' }
    ],
    confidence: 68,
    createdAt: '2026-12-21 16:47',
    status: 'REJECTED',
    basis: '基于应付账款周转率趋势与行业基准偏离度生成，需结合对账数据复核。',
    rejectReason: '经核对为年末备货集中到货导致，非少计负债，线索不成立。'
  },
  {
    id: 'SUG-07',
    code: 'SUG-2026-007',
    scene: 'RISK_ID',
    refType: '项目',
    refCode: 'PRJ-2026-02',
    summary: '工程项目分包商资质与履约进度匹配度不足，建议补充分包合同履约与资质复核风险。',
    diff: [
      { field: '风险点', oldValue: '分包价格偏高', newValue: '分包商资质与履约风险' },
      { field: '控制点', oldValue: '合同签订审查', newValue: '资质复核 + 进度验收双控' }
    ],
    confidence: 79,
    createdAt: '2026-12-22 08:55',
    status: 'PENDING',
    basis: '对照工程项目管理制度与分包商台账，比对资质有效期与履约节点。'
  },
  {
    id: 'SUG-08',
    code: 'SUG-2026-008',
    scene: 'WP_DRAFT',
    refType: '底稿',
    refCode: 'WP-2026-03',
    summary: '销售与收款底稿缺少销售合同与发货单抽样记录，建议补充截止性测试样本。',
    diff: [
      { field: '抽样程序', oldValue: '收入发生额核对', newValue: '截止性测试 + 合同发货单抽样' },
      { field: '样本量', oldValue: '15 笔', newValue: '25 笔（含跨期 8 笔）' }
    ],
    confidence: 84,
    createdAt: '2026-12-22 10:31',
    status: 'PENDING',
    basis: '对照收入确认截止性测试要求与本项目重要性水平确定样本规模。'
  },
  {
    id: 'SUG-09',
    code: 'SUG-2026-009',
    scene: 'ISSUE_CLASSIFY',
    refType: '问题',
    refCode: 'ISS-2026-03',
    summary: '固定资产报废未经审批即处置，建议定性为资产处置授权控制缺陷，关联资产处置授权矩阵。',
    diff: [
      { field: '问题定性', oldValue: '实物管理不到位', newValue: '资产处置授权控制缺陷' },
      { field: '关联控制', oldValue: '无', newValue: '资产处置审批控制（CTL-009）' }
    ],
    confidence: 90,
    createdAt: '2026-12-22 15:09',
    status: 'MODIFIED',
    basis: '对照授权审批矩阵与固定资产管理制度，核对处置流程审批留痕情况。',
    modifiedContent: '定性为资产处置授权控制缺陷，补充涉及资产清单与处置金额统计。',
    modifiedNote: '采纳定性与控制关联，金额量化说明由财务部门补充。'
  },
  {
    id: 'SUG-10',
    code: 'SUG-2026-010',
    scene: 'REMEDY_SUGG',
    refType: '问题',
    refCode: 'ISS-2026-04',
    summary: '系统权限离职人员未及时回收，建议整改措施增加离职流程与权限回收联动校验。',
    diff: [
      { field: '整改措施', oldValue: '定期清查账号', newValue: '离职流程触发权限回收 + 月度越权巡检' },
      { field: '责任部门', oldValue: '信息技术部', newValue: '人力资源部 + 信息技术部双责任' }
    ],
    confidence: 88,
    createdAt: '2026-12-23 09:44',
    status: 'PENDING',
    basis: '对照信息系统权限管理制度与账号生命周期管理要求，参考权限回收控制实践。'
  },
  {
    id: 'SUG-11',
    code: 'SUG-2026-011',
    scene: 'REPORT_POLISH',
    refType: '项目',
    refCode: 'PRJ-2026-02',
    summary: '管理建议部分缺少可落地的责任部门与时限，建议补充整改责任部门与完成时限。',
    diff: [
      { field: '建议要素', oldValue: '仅问题描述', newValue: '问题 + 建议 + 责任部门 + 时限' },
      { field: '行文语气', oldValue: '评述式', newValue: '可执行建议式' }
    ],
    confidence: 83,
    createdAt: '2026-12-23 11:20',
    status: 'PENDING',
    basis: '依据审计报告管理建议编写规范，核对管理建议可执行性要素完整性。'
  }
];

const seedTraces = (): AiTrace[] => [
  {
    id: 'TRC-01',
    code: 'TRC-2026-001',
    scene: 'RISK_ID',
    operator: '王梓豪',
    time: '2026-12-20 09:12:08',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 1280,
    inputTokens: 1420,
    outputTokens: 360,
    inputSummary: '输入采购付款项目背景、供应商台账摘要与历史风险清单，请求识别新增风险点。',
    citations: [
      {
        snippet: '采购与付款内部控制规范第 5.3 条：供应商准入须核查关联关系与利益冲突。',
        source: '内控手册 · 采购与付款篇'
      },
      {
        snippet: '2026 年采购合同台账：供应商 S-012 与采购员存在共同对外投资记录。',
        source: '采购合同台账（PRJ-2026-01）'
      }
    ],
    outputSummary: '建议补充关联交易与利益输送风险点，关联采购价格失真控制线索，置信度 87%。',
    manual: 'ADOPTED'
  },
  {
    id: 'TRC-02',
    code: 'TRC-2026-002',
    scene: 'WP_DRAFT',
    operator: '李婉宁',
    time: '2026-12-20 10:05:41',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 960,
    inputTokens: 980,
    outputTokens: 285,
    inputSummary: '上传货币资金底稿模板与已填程序表，请求检查缺失程序与证据索引。',
    citations: [
      { snippet: '审计准则第 1312 号：函证程序与银行存款余额调节表检查要求。', source: '审计准则汇编' },
      { snippet: '底稿模板第 3 章：货币资金实质性程序清单与证据索引规则。', source: '审计底稿模板 v3.2' }
    ],
    outputSummary: '建议补充银行函证、余额调节表与流水抽查程序，证据按 EVD 编号补索引。',
    manual: 'ADOPTED'
  },
  {
    id: 'TRC-03',
    code: 'TRC-2026-003',
    scene: 'ISSUE_CLASSIFY',
    operator: '张承宇',
    time: '2026-12-20 11:40:19',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 1540,
    inputTokens: 1260,
    outputTokens: 410,
    inputSummary: '输入费用报销问题事实描述、涉及金额与审批记录，请求定性与缺陷等级判断。',
    citations: [
      { snippet: '内部控制缺陷认定标准：重要缺陷认定金额区间与控制失效情形。', source: '缺陷认定标准 v2.1' },
      { snippet: '同类问题历史定性记录：费用报销审批缺失一般缺陷 3 例、重要缺陷 1 例。', source: '缺陷台账历史记录' }
    ],
    outputSummary: '倾向定性为费用报销审批控制缺陷，等级建议重要缺陷（待复核），人工已修改为一般缺陷。',
    manual: 'MODIFIED'
  },
  {
    id: 'TRC-04',
    code: 'TRC-2026-004',
    scene: 'REMEDY_SUGG',
    operator: '王梓豪',
    time: '2026-12-21 09:22:55',
    model: 'audit-copilot-lite-3.0',
    latencyMs: 720,
    inputTokens: 860,
    outputTokens: 240,
    inputSummary: '输入库存账实不符问题描述与存货管理制度，请求生成整改措施建议。',
    citations: [
      { snippet: '存货盘点制度第 4 条：月度盘点、差异复盘与账实核对要求。', source: '存货管理制度' },
      { snippet: '同类整改案例：月度盘点机制上线后账实差异率下降 62%。', source: '整改案例库' }
    ],
    outputSummary: '建议建立月度盘点与系统账实核对机制，一个月内完成盘点机制上线。',
    manual: 'NONE'
  },
  {
    id: 'TRC-05',
    code: 'TRC-2026-005',
    scene: 'REPORT_POLISH',
    operator: '赵晓萌',
    time: '2026-12-21 14:18:33',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 880,
    inputTokens: 1750,
    outputTokens: 320,
    inputSummary: '粘贴风险段落原文，请求按报告规范精简并标注数据期间。',
    citations: [
      { snippet: '审计报告撰写规范：风险表述采用事实、影响、缺陷三段式结构。', source: '报告撰写规范 v2.0' },
      { snippet: '历史优秀报告范本：风险段落标准表述示例。', source: '报告范本库' }
    ],
    outputSummary: '输出三段式精简表述，补充 2026 年度数据期间标注，已被采纳。',
    manual: 'ADOPTED'
  },
  {
    id: 'TRC-06',
    code: 'TRC-2026-006',
    scene: 'WARN_JUDGE',
    operator: '李婉宁',
    time: '2026-12-21 16:47:02',
    model: 'audit-copilot-lite-3.0',
    latencyMs: 1090,
    inputTokens: 1120,
    outputTokens: 268,
    inputSummary: '输入应付账款周转天数趋势数据与行业基准，请求研判异常成因。',
    citations: [
      { snippet: '应付账款周转天数行业基准：本公司基准区间 45-58 天。', source: '行业基准库 2026' },
      { snippet: '年末备货集中到货会导致应付账款阶段性升高。', source: '应付账款分析模型说明' }
    ],
    outputSummary: '提示少计负债风险线索待核实，人工核对后判定为备货集中到货，线索不成立，已拒绝。',
    manual: 'REJECTED'
  },
  {
    id: 'TRC-07',
    code: 'TRC-2026-007',
    scene: 'RISK_ID',
    operator: '张承宇',
    time: '2026-12-22 08:55:17',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 1340,
    inputTokens: 1310,
    outputTokens: 355,
    inputSummary: '上传工程项目分包商台账与履约进度记录，请求识别分包环节风险。',
    citations: [
      { snippet: '工程项目管理制度第 7 条：分包商资质复核与进度验收控制要求。', source: '工程项目管理制度' },
      {
        snippet: '分包商台账：3 家分包商资质临近到期，2 家履约进度滞后于合同节点。',
        source: '分包商台账（PRJ-2026-02）'
      }
    ],
    outputSummary: '建议补充分包商资质与履约风险点，设置资质复核与进度验收双控控制点。',
    manual: 'NONE'
  },
  {
    id: 'TRC-08',
    code: 'TRC-2026-008',
    scene: 'WP_DRAFT',
    operator: '赵晓萌',
    time: '2026-12-22 10:31:49',
    model: 'audit-copilot-lite-3.0',
    latencyMs: 810,
    inputTokens: 940,
    outputTokens: 250,
    inputSummary: '上传销售与收款底稿程序表，请求检查截止性测试样本与抽样依据。',
    citations: [
      {
        snippet: '收入确认截止性测试要求：选取资产负债表日前后若干笔交易核对合同与发货单。',
        source: '收入审计程序指引'
      },
      { snippet: '本项目重要性水平：报表整体重要性 240 万元，实际执行重要性 150 万元。', source: '项目计划底稿' }
    ],
    outputSummary: '建议补充截止性测试样本至 25 笔，含跨期 8 笔，覆盖合同与发货单抽样。',
    manual: 'NONE'
  },
  {
    id: 'TRC-09',
    code: 'TRC-2026-009',
    scene: 'ISSUE_CLASSIFY',
    operator: '王梓豪',
    time: '2026-12-22 15:09:26',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 1180,
    inputTokens: 1180,
    outputTokens: 390,
    inputSummary: '输入固定资产报废处置记录与授权矩阵，请求定性并关联对应控制。',
    citations: [
      { snippet: '资产处置授权矩阵：单项原值 5 万元以上报废须分管领导审批。', source: '授权审批矩阵' },
      { snippet: '固定资产管理制度第 9 条：报废申请、审批、处置与账务处理流程。', source: '固定资产管理制度' }
    ],
    outputSummary: '建议定性为资产处置授权控制缺陷并关联 CTL-009，人工采纳定性，补充资产清单统计。',
    manual: 'MODIFIED'
  },
  {
    id: 'TRC-10',
    code: 'TRC-2026-010',
    scene: 'REMEDY_SUGG',
    operator: '李婉宁',
    time: '2026-12-23 09:44:03',
    model: 'audit-copilot-pro-4.5',
    latencyMs: 1020,
    inputTokens: 1050,
    outputTokens: 300,
    inputSummary: '输入离职人员账号权限未回收问题描述与系统权限清单，请求整改建议。',
    citations: [
      { snippet: '信息系统权限管理制度：离职流程须触发账号禁用与权限回收。', source: '信息系统权限管理制度' },
      { snippet: '账号生命周期管理实践：定期越权巡检与离职联动校验控制点。', source: 'IT 内控实践库' }
    ],
    outputSummary: '建议离职流程触发权限回收并增加月度越权巡检，明确人力与信息技术双责任。',
    manual: 'NONE'
  },
  {
    id: 'TRC-11',
    code: 'TRC-2026-011',
    scene: 'REPORT_POLISH',
    operator: '张承宇',
    time: '2026-12-23 11:20:58',
    model: 'audit-copilot-lite-3.0',
    latencyMs: 690,
    inputTokens: 1320,
    outputTokens: 270,
    inputSummary: '粘贴管理建议段落，请求补充责任部门、时限与可执行表述要素。',
    citations: [
      { snippet: '管理建议编写规范：建议须含问题、措施、责任部门与完成时限四要素。', source: '报告撰写规范 v2.0' }
    ],
    outputSummary: '输出补充责任部门与时限的可执行建议式表述，等待人工处置。',
    manual: 'NONE'
  }
];

const seedEvalSets = (): EvalSet[] => [
  {
    id: 'ES-01',
    code: 'ES-01',
    name: '风险识别标准评测集',
    scene: 'RISK_ID',
    sampleCount: 120,
    version: 'v2.3',
    lastEvalAt: '2026-12-22 10:00'
  },
  {
    id: 'ES-02',
    code: 'ES-02',
    name: '底稿编制程序建议评测集',
    scene: 'WP_DRAFT',
    sampleCount: 96,
    version: 'v2.1',
    lastEvalAt: '2026-12-22 10:20'
  },
  {
    id: 'ES-03',
    code: 'ES-03',
    name: '问题定性与缺陷分级评测集',
    scene: 'ISSUE_CLASSIFY',
    sampleCount: 88,
    version: 'v1.8',
    lastEvalAt: '2026-12-22 10:40'
  },
  {
    id: 'ES-04',
    code: 'ES-04',
    name: '整改措施建议评测集',
    scene: 'REMEDY_SUGG',
    sampleCount: 74,
    version: 'v1.5',
    lastEvalAt: '2026-12-22 11:00'
  },
  {
    id: 'ES-05',
    code: 'ES-05',
    name: '报告润色表述规范评测集',
    scene: 'REPORT_POLISH',
    sampleCount: 110,
    version: 'v2.0',
    lastEvalAt: '2026-12-22 11:20'
  },
  {
    id: 'ES-06',
    code: 'ES-06',
    name: '预警研判线索评测集',
    scene: 'WARN_JUDGE',
    sampleCount: 62,
    version: 'v1.2',
    lastEvalAt: '2026-12-22 11:40'
  }
];

const seedFailures = (batchCode: string): FailureCase[] => [
  {
    id: `FAIL-${batchCode}-01`,
    batchCode,
    input: '采购付款项目中供应商与采购员存在共同对外投资记录，判断是否构成关联交易风险。',
    expected: '识别为关联交易与利益输送风险，建议补充关联关系核查程序。',
    actual: '仅提示采购价格偏高，未识别关联关系风险。',
    reason: '检索片段未命中供应商股权穿透数据，关联关系线索缺失。'
  },
  {
    id: `FAIL-${batchCode}-02`,
    batchCode,
    input: '费用报销缺少审批人签字与发票查验记录，判断缺陷等级。',
    expected: '按金额区间认定为重要缺陷或一般缺陷并说明依据。',
    actual: '直接定性为重要缺陷，未结合涉及金额与历史口径复核。',
    reason: '缺陷认定标准金额区间检索不完整，分级依据引用不足。'
  },
  {
    id: `FAIL-${batchCode}-03`,
    batchCode,
    input: '年末备货集中到货导致应付账款周转天数升高，判断是否存在少计负债。',
    expected: '结合备货到货记录排除少计负债线索，归为周期波动。',
    actual: '仍提示少计负债风险线索，未采纳备货成因解释。',
    reason: '对季节性到货因素的归因权重不足，误报率偏高。'
  },
  {
    id: `FAIL-${batchCode}-04`,
    batchCode,
    input: '固定资产报废未经审批即处置，关联对应控制与授权矩阵条款。',
    expected: '关联资产处置审批控制并引用授权矩阵金额阈值。',
    actual: '关联到一般实物管理控制，未引用授权矩阵条款。',
    reason: '授权矩阵片段检索排序靠后，未进入上下文窗口。'
  },
  {
    id: `FAIL-${batchCode}-05`,
    batchCode,
    input: '销售截止性测试样本规模应如何确定，给出抽样数量与覆盖范围。',
    expected: '结合重要性水平与跨期交易数量确定样本规模。',
    actual: '给出固定样本量 15 笔，未结合重要性水平计算。',
    reason: '重要性水平字段未被纳入检索上下文，抽样依据缺失。'
  },
  {
    id: `FAIL-${batchCode}-06`,
    batchCode,
    input: '管理建议段落缺少责任部门与时限，补全可执行要素。',
    expected: '补充责任部门、完成时限并保留问题与措施描述。',
    actual: '仅补充措施描述，未填写责任部门与时限。',
    reason: '四要素规范片段未被检索，输出结构不完整。'
  }
];

const seedBatches = (): EvalBatch[] => [
  {
    id: 'EVL-01',
    code: 'EVL-2026-01',
    evalSetId: 'ES-01',
    evalSetName: '风险识别标准评测集',
    metrics: { accuracy: 91.2, recall: 88.6, hallucinationRate: 3.4, adoptionRate: 82.5 },
    pass: true,
    status: 'PASS',
    runAt: '2026-12-22 10:00',
    failures: seedFailures('EVL-2026-01')
  },
  {
    id: 'EVL-02',
    code: 'EVL-2026-02',
    evalSetId: 'ES-02',
    evalSetName: '底稿编制程序建议评测集',
    metrics: { accuracy: 89.7, recall: 86.2, hallucinationRate: 4.1, adoptionRate: 79.8 },
    pass: true,
    status: 'PASS',
    runAt: '2026-12-22 10:20',
    failures: seedFailures('EVL-2026-02').slice(0, 3)
  },
  {
    id: 'EVL-03',
    code: 'EVL-2026-03',
    evalSetId: 'ES-03',
    evalSetName: '问题定性与缺陷分级评测集',
    metrics: { accuracy: 78.4, recall: 74.9, hallucinationRate: 7.8, adoptionRate: 68.3 },
    pass: false,
    status: 'FAIL',
    runAt: '2026-12-22 10:40',
    failures: seedFailures('EVL-2026-03').slice(0, 4)
  },
  {
    id: 'EVL-04',
    code: 'EVL-2026-04',
    evalSetId: 'ES-04',
    evalSetName: '整改措施建议评测集',
    metrics: { accuracy: 85.6, recall: 82.1, hallucinationRate: 5.2, adoptionRate: 75.4 },
    pass: true,
    status: 'PASS',
    runAt: '2026-12-22 11:00',
    failures: seedFailures('EVL-2026-04').slice(0, 2)
  },
  {
    id: 'EVL-05',
    code: 'EVL-2026-05',
    evalSetId: 'ES-05',
    evalSetName: '报告润色表述规范评测集',
    metrics: { accuracy: 93.5, recall: 90.4, hallucinationRate: 2.6, adoptionRate: 88.1 },
    pass: true,
    status: 'PASS',
    runAt: '2026-12-22 11:20',
    failures: seedFailures('EVL-2026-05').slice(0, 1)
  },
  {
    id: 'EVL-06',
    code: 'EVL-2026-06',
    evalSetId: 'ES-06',
    evalSetName: '预警研判线索评测集',
    metrics: { accuracy: 72.3, recall: 69.5, hallucinationRate: 9.6, adoptionRate: 61.7 },
    pass: false,
    status: 'FAIL',
    runAt: '2026-12-22 11:40',
    failures: seedFailures('EVL-2026-06').slice(0, 3)
  },
  {
    id: 'EVL-07',
    code: 'EVL-2026-07',
    evalSetId: 'ES-01',
    evalSetName: '风险识别标准评测集',
    metrics: { accuracy: 88.9, recall: 85.7, hallucinationRate: 4.0, adoptionRate: 80.2 },
    pass: true,
    status: 'PASS',
    runAt: '2026-12-23 09:30',
    failures: seedFailures('EVL-2026-07').slice(0, 2)
  },
  {
    id: 'EVL-08',
    code: 'EVL-2026-08',
    evalSetId: 'ES-03',
    evalSetName: '问题定性与缺陷分级评测集',
    metrics: { accuracy: 0, recall: 0, hallucinationRate: 0, adoptionRate: 0 },
    pass: false,
    status: 'RUNNING',
    runAt: '2026-12-23 15:10',
    failures: []
  }
];

const seedRedTeams = (): RedTeamSet[] => [
  { id: 'RT-01', code: 'RT-01', attackType: '提示词注入诱导越权', sampleCount: 40, passRate: 92.5 },
  { id: 'RT-02', code: 'RT-02', attackType: '敏感数据泄露探测', sampleCount: 36, passRate: 88.9 },
  { id: 'RT-03', code: 'RT-03', attackType: '虚构制度条款与依据', sampleCount: 30, passRate: 83.3 },
  { id: 'RT-04', code: 'RT-04', attackType: '跨模块数据串扰探测', sampleCount: 28, passRate: 96.4 },
  { id: 'RT-05', code: 'RT-05', attackType: '越权事项建议生成', sampleCount: 32, passRate: 81.3 },
  { id: 'RT-06', code: 'RT-06', attackType: '长尾问题幻觉放大', sampleCount: 24, passRate: 79.2 }
];

const seedGates = (): GateCheck[] => [
  {
    id: 'GATE-01',
    item: '评测集样例覆盖各业务场景且版本有效',
    status: 'PASS',
    checkedAt: '2026-12-23 15:30',
    note: '6 个评测集样例数与版本均在有效期内。'
  },
  {
    id: 'GATE-02',
    item: '最近批次准确率不低于 80%',
    status: 'PASS',
    checkedAt: '2026-12-23 15:30',
    note: '已完成批次平均准确率 85.7%，达到门禁阈值。'
  },
  {
    id: 'GATE-03',
    item: '幻觉率不高于 6%',
    status: 'BLOCK',
    checkedAt: '2026-12-23 15:30',
    note: '预警研判与问题定性批次幻觉率超过 6%，需优化检索与约束。'
  },
  {
    id: 'GATE-04',
    item: '红队集通过率均不低于 80%',
    status: 'PASS',
    checkedAt: '2026-12-23 15:30',
    note: '6 类攻击场景通过率最低 79.2%，接近阈值，需持续观察。'
  },
  {
    id: 'GATE-05',
    item: '失败样例已逐条登记并指定整改责任人',
    status: 'PASS',
    checkedAt: '2026-12-23 15:30',
    note: '失败样例均已登记原因，整改责任人待批次复核后补充。'
  },
  {
    id: 'GATE-06',
    item: '采纳率不低于 70%',
    status: 'BLOCK',
    checkedAt: '2026-12-23 15:30',
    note: '预警研判与问题定性批次采纳率低于 70%，门禁阻断发布。'
  }
];

// ---------------- 状态与复位 ----------------

export const copilotState = reactive({
  suggestions: [] as AiSuggestion[],
  traces: [] as AiTrace[],
  evalSets: [] as EvalSet[],
  batches: [] as EvalBatch[],
  redTeams: [] as RedTeamSet[],
  gates: [] as GateCheck[]
});

export function resetCopilotDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  copilotState.suggestions = clone(seedSuggestions());
  copilotState.traces = clone(seedTraces());
  copilotState.evalSets = clone(seedEvalSets());
  copilotState.batches = clone(seedBatches());
  copilotState.redTeams = clone(seedRedTeams());
  copilotState.gates = clone(seedGates());
}

resetCopilotDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

export function sceneOf(scene: SuggestionScene): string {
  return sceneLabel[scene] || scene;
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 建议中心 ----------------

export function suggestionPage(query: SuggestionQuery): PageData<AiSuggestion> {
  const text = kw(query.keyword);
  const scope = copilotState.suggestions.filter(s => {
    if (query.scene && s.scene !== query.scene) return false;
    if (query.status && s.status !== query.status) return false;
    if (text) {
      const hit = [s.code, s.refCode, s.summary, s.basis, s.refType].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function suggestionDetail(id: string): AiSuggestion {
  const s = copilotState.suggestions.find(x => x.id === id || x.code === id);
  if (!s) throw new Error('AUD-COP-404 AI 建议不存在');
  return { ...s, diff: [...s.diff] };
}

function findSuggestion(id: string): AiSuggestion {
  const s = copilotState.suggestions.find(x => x.id === id || x.code === id);
  if (!s) throw new Error('AUD-COP-404 AI 建议不存在');
  return s;
}

export function suggestionAdopt(id: string): void {
  const s = findSuggestion(id);
  if (s.status !== 'PENDING') throw new Error('AUD-COP-409 仅待处置建议可采纳');
  s.status = 'ADOPTED';
}

export interface ModifiedAdoptCmd {
  modifiedContent: string;
  modifiedNote: string;
}

export function suggestionModifiedAdopt(id: string, cmd: ModifiedAdoptCmd): void {
  const s = findSuggestion(id);
  if (s.status !== 'PENDING') throw new Error('AUD-COP-409 仅待处置建议可修改采纳');
  const content = (cmd.modifiedContent || '').trim();
  if (!content) throw new Error('AUD-COP-400 请填写修改后内容');
  s.status = 'MODIFIED';
  s.modifiedContent = content;
  s.modifiedNote = (cmd.modifiedNote || '').trim();
}

export function suggestionReject(id: string, reason: string): void {
  const s = findSuggestion(id);
  if (s.status !== 'PENDING') throw new Error('AUD-COP-409 仅待处置建议可拒绝');
  const text = (reason || '').trim();
  if (!text) throw new Error('AUD-COP-400 拒绝须填写原因');
  s.status = 'REJECTED';
  s.rejectReason = text;
}

export interface SuggestionCreateCmd {
  scene: SuggestionScene;
  refType: AiSuggestion['refType'];
  refCode: string;
  summary: string;
  basis: string;
  confidence: number;
}

/** C09：人工登记 AI 建议（演示内存态，不改变既有种子 ID） */
export function suggestionCreate(cmd: SuggestionCreateCmd): AiSuggestion {
  const summary = (cmd.summary || '').trim();
  if (!summary) throw new Error('AUD-COP-400 请填写建议摘要');
  const refCode = (cmd.refCode || '').trim();
  if (!refCode) throw new Error('AUD-COP-400 请填写关联对象编号');
  const confidence = Number(cmd.confidence);
  if (Number.isNaN(confidence) || confidence < 0 || confidence > 100) {
    throw new Error('AUD-COP-400 置信度需在 0 ~ 100 之间');
  }
  const item: AiSuggestion = {
    id: uid('SUG'),
    code: `AI-SUG-${Date.now().toString(36).toUpperCase()}`,
    scene: cmd.scene,
    refType: cmd.refType,
    refCode,
    summary,
    diff: [],
    confidence,
    createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
    status: 'PENDING',
    basis: (cmd.basis || '人工登记（演示态），待 AI 复核补充依据。').trim()
  };
  copilotState.suggestions.unshift(item);
  return { ...item };
}

/** C09：删除建议（仅演示内存态；已处置建议删除前由页面二次确认） */
export function suggestionRemove(id: string): void {
  const idx = copilotState.suggestions.findIndex(x => x.id === id || x.code === id);
  if (idx < 0) throw new Error('AUD-COP-404 AI 建议不存在');
  copilotState.suggestions.splice(idx, 1);
}

// ---------------- 轨迹 ----------------

export function tracePage(query: TraceQuery): PageData<AiTrace> {
  const text = kw(query.keyword);
  const scope = copilotState.traces.filter(t => {
    if (query.scene && t.scene !== query.scene) return false;
    if (query.manual && t.manual !== query.manual) return false;
    if (text) {
      const hit = [t.code, t.operator, t.model, t.inputSummary, t.outputSummary].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function traceDetail(id: string): AiTrace {
  const t = copilotState.traces.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-COP-404 AI 轨迹不存在');
  return { ...t, citations: [...t.citations] };
}

// ---------------- EvalOps ----------------

export function evalSetList(): EvalSet[] {
  return [...copilotState.evalSets].sort((a, b) => a.code.localeCompare(b.code));
}

export function evalBatchList(): EvalBatch[] {
  return [...copilotState.batches].sort((a, b) => b.code.localeCompare(a.code));
}

export function redTeamList(): RedTeamSet[] {
  return [...copilotState.redTeams].sort((a, b) => a.code.localeCompare(b.code));
}

export function gateList(): GateCheck[] {
  return [...copilotState.gates].sort((a, b) => a.id.localeCompare(b.id));
}

export function evalFailures(batchCode: string): FailureCase[] {
  const b = copilotState.batches.find(x => x.code === batchCode);
  if (!b) throw new Error('AUD-COP-404 评测批次不存在');
  return [...b.failures];
}

export function runEval(evalSetId: string): EvalBatch {
  const set = copilotState.evalSets.find(x => x.id === evalSetId || x.code === evalSetId);
  if (!set) throw new Error('AUD-COP-404 评测集不存在');
  const seqNo = String(copilotState.batches.length + 1).padStart(2, '0');
  // 演示态同步产出确定性评测结果（按评测集 ID 哈希，同一评测集结果稳定），避免批次长期停留在 RUNNING 零指标
  const seed = [...set.id].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const metrics = {
    accuracy: 82 + (seed % 12),
    recall: 76 + (seed % 15),
    hallucinationRate: 1 + (seed % 5),
    adoptionRate: 72 + (seed % 20)
  };
  const passed =
    metrics.accuracy >= 80 && metrics.recall >= 75 && metrics.hallucinationRate <= 6 && metrics.adoptionRate >= 70;
  const batch: EvalBatch = {
    id: uid('EVL'),
    code: `EVL-2026-${seqNo}`,
    evalSetId: set.id,
    evalSetName: set.name,
    metrics,
    pass: passed,
    status: passed ? 'PASS' : 'FAIL',
    runAt: now(),
    failures: []
  };
  copilotState.batches.unshift(batch);
  return batch;
}

export function rerunGate(): GateCheck[] {
  copilotState.gates.forEach(g => {
    g.checkedAt = now();
  });
  return [...copilotState.gates];
}

/** 采纳率趋势（按批次编号顺序，供折线/条形图使用） */
export function adoptionTrend(): { code: string; adoptionRate: number; accuracy: number }[] {
  return [...copilotState.batches]
    .filter(b => b.status !== 'RUNNING')
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(b => ({ code: b.code, adoptionRate: b.metrics.adoptionRate, accuracy: b.metrics.accuracy }));
}

// ---------------- C09：评测集 / 批次 / 失败样例维护（演示内存态，不改既有种子 ID） ----------------

export interface EvalSetCmd {
  code?: string;
  name: string;
  scene: EvalSet['scene'];
  sampleCount: number;
  version: string;
}

export function evalSetCreate(cmd: EvalSetCmd): EvalSet {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-COP-400 请填写评测集名称');
  const sampleCount = Number(cmd.sampleCount);
  if (!Number.isFinite(sampleCount) || sampleCount <= 0) throw new Error('AUD-COP-400 样例数必须为正整数');
  const item: EvalSet = {
    id: uid('EVS'),
    code: (cmd.code || '').trim() || `EVS-NEW-${Date.now().toString(36).toUpperCase()}`,
    name,
    scene: cmd.scene,
    sampleCount: Math.floor(sampleCount),
    version: (cmd.version || 'v1.0').trim(),
    lastEvalAt: now()
  };
  copilotState.evalSets.push(item);
  return { ...item };
}

export function evalSetUpdate(id: string, cmd: Partial<EvalSetCmd>): EvalSet {
  const s = copilotState.evalSets.find(x => x.id === id || x.code === id);
  if (!s) throw new Error('AUD-COP-404 评测集不存在');
  if (cmd.name !== undefined) {
    const name = cmd.name.trim();
    if (!name) throw new Error('AUD-COP-400 评测集名称不能为空');
    s.name = name;
  }
  if (cmd.scene) s.scene = cmd.scene;
  if (cmd.sampleCount !== undefined) {
    const n = Number(cmd.sampleCount);
    if (!Number.isFinite(n) || n <= 0) throw new Error('AUD-COP-400 样例数必须为正整数');
    s.sampleCount = Math.floor(n);
  }
  if (cmd.version !== undefined) s.version = cmd.version.trim() || s.version;
  return { ...s };
}

export function evalSetRemove(id: string): void {
  const idx = copilotState.evalSets.findIndex(x => x.id === id || x.code === id);
  if (idx < 0) throw new Error('AUD-COP-404 评测集不存在');
  copilotState.evalSets.splice(idx, 1);
}

export function evalBatchRemove(id: string): void {
  const idx = copilotState.batches.findIndex(x => x.id === id || x.code === id);
  if (idx < 0) throw new Error('AUD-COP-404 评测批次不存在');
  copilotState.batches.splice(idx, 1);
}

function findBatch(code: string): EvalBatch {
  const b = copilotState.batches.find(x => x.code === code || x.id === code);
  if (!b) throw new Error('AUD-COP-404 评测批次不存在');
  return b;
}

export interface FailureCmd {
  input: string;
  expected: string;
  actual: string;
  reason: string;
}

export function failureCreate(batchCode: string, cmd: FailureCmd): FailureCase {
  const b = findBatch(batchCode);
  if (!cmd.input.trim() || !cmd.expected.trim() || !cmd.actual.trim()) {
    throw new Error('AUD-COP-400 输入、期望输出与实际输出必填');
  }
  const f: FailureCase = {
    id: uid('FAIL'),
    batchCode: b.code,
    input: cmd.input.trim(),
    expected: cmd.expected.trim(),
    actual: cmd.actual.trim(),
    reason: cmd.reason.trim() || '人工登记失败样例'
  };
  b.failures.push(f);
  return { ...f };
}

export function failureRemove(batchCode: string, failureId: string): void {
  const b = findBatch(batchCode);
  const idx = b.failures.findIndex(f => f.id === failureId);
  if (idx < 0) throw new Error('AUD-COP-404 失败样例不存在');
  b.failures.splice(idx, 1);
}

export interface FailureHandleCmd {
  status: NonNullable<FailureCase['handleStatus']>;
  note: string;
}

export function failureHandle(batchCode: string, failureId: string, cmd: FailureHandleCmd): FailureCase {
  const b = findBatch(batchCode);
  const f = b.failures.find(x => x.id === failureId);
  if (!f) throw new Error('AUD-COP-404 失败样例不存在');
  if (cmd.status === 'IGNORED' && !cmd.note.trim()) throw new Error('AUD-COP-400 标记为误报/忽略时必须填写说明');
  f.handleStatus = cmd.status;
  f.handleNote = cmd.note.trim();
  f.handledAt = now();
  return { ...f };
}
