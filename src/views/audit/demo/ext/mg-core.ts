/**
 * 20261225-chenweihua：W25 AI 模型治理演示内存库（reactive）。
 * 覆盖模型注册中心、AI 场景、实验与评测、模型治理（制度 / 风险评估 / 人工复核 / 下线审批）。
 * 演示态新增 / 启停 / 发起评估 / 审批流转实时改写本内存库，resetMgCoreDemo() 复位。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

export type ModelStatus = 'IN_USE' | 'GRAY' | 'DISABLED';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type CheckStatus = 'PASS' | 'PARTIAL' | 'FAIL' | 'NA';
export type SceneStatus = 'ACTIVE' | 'PAUSED' | 'DRAFT';
export type ExperimentConclusion = 'WIN_A' | 'WIN_B' | 'TIE' | 'FAIL';
export type ExperimentStatus = 'RUNNING' | 'DONE' | 'ARCHIVED';
export type AssessmentStatus = 'PASS' | 'REVIEW' | 'FAIL';
export type ReviewResult = 'ADOPT' | 'MODIFY' | 'REJECT';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ModelVersion {
  version: string;
  date: string;
  author: string;
  note: string;
}

export interface ComplianceCheck {
  item: string;
  status: CheckStatus;
  note: string;
}

export interface AiModel {
  id: string;
  code: string;
  name: string;
  vendor: string;
  version: string;
  purpose: string;
  riskLevel: RiskLevel;
  status: ModelStatus;
  dept: string;
  owner: string;
  registeredAt: string;
  updatedAt: string;
  desc: string;
  evalScore: number;
  callVolume: number;
  costWan: number;
  metrics: { accuracy: number; satisfaction: number; takeover: number };
  versionHistory: ModelVersion[];
  checks: ComplianceCheck[];
  trend: number[];
}

export interface AiLogEntry {
  time: string;
  user: string;
  dept: string;
  action: string;
  result: string;
}

export interface AiScene {
  id: string;
  code: string;
  name: string;
  modelCode: string;
  modelName: string;
  dept: string;
  usage: number;
  status: SceneStatus;
  desc: string;
  promptTemplate: string;
  metrics: { accuracy: number; satisfaction: number; takeover: number };
  trend: number[];
  logs: AiLogEntry[];
  createdAt: string;
}

export interface AiExperiment {
  id: string;
  name: string;
  variantA: string;
  variantB: string;
  metric: string;
  sampleSize: number;
  conclusion: ExperimentConclusion;
  status: ExperimentStatus;
  startDate: string;
  owner: string;
  scoreA: number;
  scoreB: number;
  desc: string;
}

export interface EvalSet {
  id: string;
  name: string;
  scene: string;
  size: number;
  updatedAt: string;
  owner: string;
  accuracy: number;
  satisfaction: number;
}

export interface GovernancePolicy {
  id: string;
  title: string;
  issuer: string;
  version: string;
  effectiveDate: string;
  status: 'ACTIVE' | 'REVISING';
  desc: string;
}

export interface RiskAssessment {
  id: string;
  modelCode: string;
  modelName: string;
  riskLevel: RiskLevel;
  fairness: CheckStatus;
  explainability: CheckStatus;
  compliance: CheckStatus;
  status: AssessmentStatus;
  assessedAt: string;
  owner: string;
  conclusion: string;
}

export interface ManualReview {
  id: string;
  modelCode: string;
  modelName: string;
  scene: string;
  reviewer: string;
  time: string;
  opinion: string;
  result: ReviewResult;
  note: string;
}

export interface OfflineApproval {
  id: string;
  modelCode: string;
  modelName: string;
  reason: string;
  applicant: string;
  approverDept: string;
  status: ApprovalStatus;
  createdAt: string;
  note: string;
}

export interface ModelQuery {
  keyword?: string;
  vendor?: string | null;
  status?: ModelStatus | null;
  riskLevel?: RiskLevel | null;
  pageNum?: number;
  pageSize?: number;
}

export interface SceneQuery {
  keyword?: string;
  dept?: string | null;
  status?: SceneStatus | null;
  pageNum?: number;
  pageSize?: number;
}

export const mgState = reactive({
  models: [] as AiModel[],
  scenes: [] as AiScene[],
  experiments: [] as AiExperiment[],
  evalSets: [] as EvalSet[],
  policies: [] as GovernancePolicy[],
  assessments: [] as RiskAssessment[],
  reviews: [] as ManualReview[],
  approvals: [] as OfflineApproval[]
});

function seedModels(): AiModel[] {
  return [
    {
      id: 'mdl-01',
      code: 'MDL-2026-01',
      name: '公文起草辅助大模型',
      vendor: '华为云盘古',
      version: 'v3.2',
      purpose: '公文初稿起草、材料润色',
      riskLevel: 'HIGH',
      status: 'IN_USE',
      dept: '办公室',
      owner: '林晓梅',
      registeredAt: '2026-03-12',
      updatedAt: '2026-11-20',
      desc: '面向集团公文与会议材料的起草润色场景，输出需经人工复核后定稿。',
      evalScore: 92.4,
      callVolume: 128640,
      costWan: 46.2,
      metrics: { accuracy: 91.2, satisfaction: 88.6, takeover: 12.4 },
      versionHistory: [
        { version: 'v3.2', date: '2026-11-18', author: '林晓梅', note: '优化公文表述规范与称谓口径' },
        { version: 'v3.1', date: '2026-09-06', author: '陈志远', note: '扩充制度模板知识库' },
        { version: 'v3.0', date: '2026-06-22', author: '林晓梅', note: '首批接入集团内网知识库' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '近 90 天未发现违规表述' },
        { item: '数据脱敏留存', status: 'PASS', note: '输入字段已按规范脱敏' },
        { item: '可解释性说明', status: 'PARTIAL', note: '部分引用来源未回填' },
        { item: '公平性检测', status: 'PASS', note: '偏见抽样未检出显著偏差' }
      ],
      trend: [82, 90, 86, 98, 104, 112, 108, 118, 124, 130, 126, 132]
    },
    {
      id: 'mdl-02',
      code: 'MDL-2026-02',
      name: '合同条款审查模型',
      vendor: '阿里通义千问',
      version: 'v2.7',
      purpose: '合同条款风险初审、缺失条款提示',
      riskLevel: 'HIGH',
      status: 'IN_USE',
      dept: '法务合规部',
      owner: '陈志远',
      registeredAt: '2026-04-08',
      updatedAt: '2026-11-18',
      desc: '对采购、销售、服务类合同进行条款风险初审，输出风险提示与修改建议。',
      evalScore: 90.1,
      callVolume: 98230,
      costWan: 38.5,
      metrics: { accuracy: 89.7, satisfaction: 86.2, takeover: 15.8 },
      versionHistory: [
        { version: 'v2.7', date: '2026-10-30', author: '陈志远', note: '补充担保与违约责任条款规则' },
        { version: 'v2.6', date: '2026-08-14', author: '林晓梅', note: '更新合同范本库' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '风险提示口径经法务复核' },
        { item: '数据脱敏留存', status: 'PASS', note: '合同相对方信息已脱敏' },
        { item: '可解释性说明', status: 'PASS', note: '条款依据可追溯至范本库' },
        { item: '公平性检测', status: 'PASS', note: '无显著主体偏见' }
      ],
      trend: [64, 70, 72, 78, 82, 80, 88, 90, 94, 92, 96, 98]
    },
    {
      id: 'mdl-03',
      code: 'MDL-2026-03',
      name: '财务风险识别模型',
      vendor: '字节豆包',
      version: 'v1.9',
      purpose: '凭证与往来款风险筛查',
      riskLevel: 'MEDIUM',
      status: 'IN_USE',
      dept: '财务部',
      owner: '王建国',
      registeredAt: '2026-05-16',
      updatedAt: '2026-11-12',
      desc: '对大额凭证、往来挂账与异常报销进行疑点筛查，辅助财务复核。',
      evalScore: 87.6,
      callVolume: 64120,
      costWan: 21.8,
      metrics: { accuracy: 86.4, satisfaction: 83.5, takeover: 18.6 },
      versionHistory: [
        { version: 'v1.9', date: '2026-10-22', author: '王建国', note: '优化往来挂账识别规则' },
        { version: 'v1.8', date: '2026-07-30', author: '赵雪', note: '接入凭证台账数据' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '财务数据不出内网' },
        { item: '数据脱敏留存', status: 'PASS', note: '金额字段保留、对方单位脱敏' },
        { item: '可解释性说明', status: 'PARTIAL', note: '疑点排名依据部分未披露' },
        { item: '公平性检测', status: 'PASS', note: '抽样偏差在允许范围' }
      ],
      trend: [40, 44, 46, 50, 52, 56, 54, 58, 60, 62, 63, 64]
    },
    {
      id: 'mdl-04',
      code: 'MDL-2026-04',
      name: '制度问答助手',
      vendor: '内网自研小模型',
      version: 'v1.4',
      purpose: '内控制度与流程问答',
      riskLevel: 'LOW',
      status: 'IN_USE',
      dept: '审计部',
      owner: '赵雪',
      registeredAt: '2026-02-20',
      updatedAt: '2026-11-05',
      desc: '基于集团内控制度库提供问答，引用条文版本随知识库同步更新。',
      evalScore: 85.2,
      callVolume: 42380,
      costWan: 6.4,
      metrics: { accuracy: 84.9, satisfaction: 82.0, takeover: 9.8 },
      versionHistory: [
        { version: 'v1.4', date: '2026-09-25', author: '赵雪', note: '知识库迁移后回填条文版本' },
        { version: 'v1.3', date: '2026-06-10', author: '周明', note: '扩充流程节点说明' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '答案引用制度原文' },
        { item: '数据脱敏留存', status: 'NA', note: '不涉及个人敏感信息' },
        { item: '可解释性说明', status: 'PASS', note: '答案附条文出处' },
        { item: '公平性检测', status: 'PASS', note: '无主体偏见' }
      ],
      trend: [28, 30, 32, 34, 33, 36, 38, 37, 39, 40, 41, 42]
    },
    {
      id: 'mdl-05',
      code: 'MDL-2026-05',
      name: '经营报表摘要模型',
      vendor: '腾讯混元',
      version: 'v2.1',
      purpose: '经营数据报表摘要与异动提示',
      riskLevel: 'MEDIUM',
      status: 'GRAY',
      dept: '风险管控部',
      owner: '刘一帆',
      registeredAt: '2026-07-02',
      updatedAt: '2026-11-08',
      desc: '对月度经营报表生成摘要并提示异动指标，目前在风险管控部灰度试用。',
      evalScore: 83.9,
      callVolume: 18760,
      costWan: 12.1,
      metrics: { accuracy: 82.7, satisfaction: 79.4, takeover: 21.2 },
      versionHistory: [
        { version: 'v2.1', date: '2026-11-02', author: '刘一帆', note: '调整摘要口径与指标阈值' },
        { version: 'v1.9', date: '2026-08-18', author: '黄慧', note: '首批灰度接入' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '经营数据按密级隔离' },
        { item: '数据脱敏留存', status: 'PASS', note: '明细数据不出内网' },
        { item: '可解释性说明', status: 'PARTIAL', note: '异动归因说明待完善' },
        { item: '公平性检测', status: 'PARTIAL', note: '分部门样本偏差复核中' }
      ],
      trend: [6, 7, 8, 9, 10, 11, 10, 12, 13, 14, 14, 15]
    },
    {
      id: 'mdl-06',
      code: 'MDL-2026-06',
      name: '采购比价建议模型',
      vendor: '百度文心',
      version: 'v1.2',
      purpose: '采购报价比对与异常报价提示',
      riskLevel: 'MEDIUM',
      status: 'GRAY',
      dept: '采购供应部',
      owner: '黄慧',
      registeredAt: '2026-08-11',
      updatedAt: '2026-11-10',
      desc: '对同类采购报价进行横向比对并提示异常报价，误报率偏高，处于观察期。',
      evalScore: 79.8,
      callVolume: 9640,
      costWan: 8.7,
      metrics: { accuracy: 78.1, satisfaction: 74.6, takeover: 28.4 },
      versionHistory: [{ version: 'v1.2', date: '2026-10-19', author: '黄慧', note: '补充历史成交价基准' }],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '比价口径不涉及商业秘密' },
        { item: '数据脱敏留存', status: 'PASS', note: '供应商名称已脱敏' },
        { item: '可解释性说明', status: 'FAIL', note: '建议依据不足，需补充基准价' },
        { item: '公平性检测', status: 'PASS', note: '无倾向性偏见' }
      ],
      trend: [2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8]
    },
    {
      id: 'mdl-07',
      code: 'MDL-2026-07',
      name: '制度条款比对模型',
      vendor: '阿里通义千问',
      version: 'v2.4',
      purpose: '新旧制度条款差异比对',
      riskLevel: 'LOW',
      status: 'IN_USE',
      dept: '法务合规部',
      owner: '周明',
      registeredAt: '2026-04-25',
      updatedAt: '2026-10-28',
      desc: '对修订前后制度条款逐条比对，输出新增、删除与修改差异清单。',
      evalScore: 88.1,
      callVolume: 31250,
      costWan: 14.3,
      metrics: { accuracy: 87.5, satisfaction: 84.8, takeover: 11.6 },
      versionHistory: [
        { version: 'v2.4', date: '2026-10-08', author: '周明', note: '提升长条款比对稳定性' },
        { version: 'v2.3', date: '2026-07-12', author: '陈志远', note: '接入制度版本库' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '比对结果人工复核后使用' },
        { item: '数据脱敏留存', status: 'NA', note: '不涉及个人信息' },
        { item: '可解释性说明', status: 'PASS', note: '差异点逐条标注' },
        { item: '公平性检测', status: 'PASS', note: '无主体偏见' }
      ],
      trend: [18, 20, 21, 22, 24, 23, 25, 26, 27, 28, 29, 30]
    },
    {
      id: 'mdl-08',
      code: 'MDL-2026-08',
      name: '舆情摘要模型',
      vendor: '华为云盘古',
      version: 'v1.0',
      purpose: '外部舆情摘要',
      riskLevel: 'LOW',
      status: 'DISABLED',
      dept: '办公室',
      owner: '吴倩',
      registeredAt: '2026-03-30',
      updatedAt: '2026-08-20',
      desc: '外部舆情摘要场景，因定向调用范围收窄已下线，保留版本记录备查。',
      evalScore: 72.5,
      callVolume: 5280,
      costWan: 3.2,
      metrics: { accuracy: 71.8, satisfaction: 68.9, takeover: 32.5 },
      versionHistory: [{ version: 'v1.0', date: '2026-03-30', author: '吴倩', note: '首批上线试用' }],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '舆情来源已白名单化' },
        { item: '数据脱敏留存', status: 'PASS', note: '发言主体信息脱敏' },
        { item: '可解释性说明', status: 'PASS', note: '摘要附来源链接' },
        { item: '公平性检测', status: 'PASS', note: '无倾向性偏见' }
      ],
      trend: [4, 5, 5, 6, 5, 4, 3, 2, 1, 0, 0, 0]
    },
    {
      id: 'mdl-09',
      code: 'MDL-2026-09',
      name: '代码生成辅助模型',
      vendor: '字节豆包',
      version: 'v2.0',
      purpose: '内部代码评审与注释辅助',
      riskLevel: 'MEDIUM',
      status: 'GRAY',
      dept: '信息化部',
      owner: '黄慧',
      registeredAt: '2026-06-18',
      updatedAt: '2026-11-15',
      desc: '面向内部研发场景提供代码评审建议与注释生成，目前在信息化部灰度。',
      evalScore: 86.7,
      callVolume: 27410,
      costWan: 19.6,
      metrics: { accuracy: 85.9, satisfaction: 83.1, takeover: 14.8 },
      versionHistory: [
        { version: 'v2.0', date: '2026-11-10', author: '黄慧', note: '接入内部代码规范库' },
        { version: 'v1.9', date: '2026-08-25', author: '刘一帆', note: '首批灰度试用' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '代码仅在内部仓库流转' },
        { item: '数据脱敏留存', status: 'PASS', note: '密钥与配置不出内网' },
        { item: '可解释性说明', status: 'PARTIAL', note: '建议依据部分未标注' },
        { item: '公平性检测', status: 'PASS', note: '无显著偏见' }
      ],
      trend: [10, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23]
    },
    {
      id: 'mdl-10',
      code: 'MDL-2026-10',
      name: '员工政策问答模型',
      vendor: '腾讯混元',
      version: 'v1.1',
      purpose: '人力资源政策与福利问答',
      riskLevel: 'LOW',
      status: 'IN_USE',
      dept: '人力资源部',
      owner: '吴倩',
      registeredAt: '2026-05-28',
      updatedAt: '2026-11-06',
      desc: '面向员工提供考勤、薪酬、福利政策问答，答案以人事制度库为准。',
      evalScore: 84.0,
      callVolume: 21560,
      costWan: 7.9,
      metrics: { accuracy: 83.3, satisfaction: 81.2, takeover: 13.2 },
      versionHistory: [
        { version: 'v1.1', date: '2026-10-15', author: '吴倩', note: '更新福利政策口径' },
        { version: 'v1.0', date: '2026-05-28', author: '赵雪', note: '首批上线' }
      ],
      checks: [
        { item: '内容合规审查', status: 'PASS', note: '答案不超出制度库范围' },
        { item: '数据脱敏留存', status: 'PASS', note: '不查询个人薪酬明细' },
        { item: '可解释性说明', status: 'PASS', note: '附政策条文出处' },
        { item: '公平性检测', status: 'PASS', note: '员工类别口径一致' }
      ],
      trend: [12, 13, 14, 15, 16, 15, 17, 18, 19, 20, 20, 21]
    }
  ];
}

function seedScenes(): AiScene[] {
  return [
    {
      id: 'scn-01',
      code: 'scene-01',
      name: '公文初稿生成',
      modelCode: 'MDL-2026-01',
      modelName: '公文起草辅助大模型',
      dept: '办公室',
      usage: 128640,
      status: 'ACTIVE',
      desc: '各部门提交提纲后由模型生成公文初稿，办公室复核后流转签发。',
      promptTemplate:
        '请根据以下提纲生成一份符合集团公文规范的初稿，包含标题、主送单位、正文分条列项，措辞正式、称谓准确。',
      metrics: { accuracy: 91.2, satisfaction: 88.6, takeover: 12.4 },
      trend: [82, 90, 86, 98, 104, 112, 108, 118, 124, 130, 126, 132],
      logs: [
        {
          time: '2026-11-22 10:24',
          user: '林晓梅',
          dept: '办公室',
          action: '起草年度工作会议材料',
          result: '采纳初稿'
        },
        {
          time: '2026-11-21 15:10',
          user: '陈志远',
          dept: '法务合规部',
          action: '起草制度修订说明',
          result: '修改后使用'
        },
        { time: '2026-11-20 09:42', user: '赵雪', dept: '审计部', action: '起草审计通知文稿', result: '采纳初稿' }
      ],
      createdAt: '2026-03-15'
    },
    {
      id: 'scn-02',
      code: 'scene-02',
      name: '合同合规初审',
      modelCode: 'MDL-2026-02',
      modelName: '合同条款审查模型',
      dept: '法务合规部',
      usage: 98230,
      status: 'ACTIVE',
      desc: '合同送审后先由模型输出条款风险提示，法务人员据此复核。',
      promptTemplate: '请审查以下合同条款，标注缺失或高风险条款，给出对应修改建议，依据集团合同范本与合规要求。',
      metrics: { accuracy: 89.7, satisfaction: 86.2, takeover: 15.8 },
      trend: [64, 70, 72, 78, 82, 80, 88, 90, 94, 92, 96, 98],
      logs: [
        {
          time: '2026-11-21 15:40',
          user: '陈志远',
          dept: '法务合规部',
          action: '审查服务采购合同',
          result: '修改风险提示'
        },
        { time: '2026-11-19 11:26', user: '林晓梅', dept: '办公室', action: '审查办公租赁合同', result: '采纳提示' }
      ],
      createdAt: '2026-04-10'
    },
    {
      id: 'scn-03',
      code: 'scene-03',
      name: '财务凭证风险筛查',
      modelCode: 'MDL-2026-03',
      modelName: '财务风险识别模型',
      dept: '财务部',
      usage: 64120,
      status: 'ACTIVE',
      desc: '按月对大额凭证与往来挂账进行疑点筛查，输出疑点清单供复核。',
      promptTemplate: '请识别以下凭证与往来款中的异常疑点，标注金额、对手方与可能风险类型，按疑点等级排序。',
      metrics: { accuracy: 86.4, satisfaction: 83.5, takeover: 18.6 },
      trend: [40, 44, 46, 50, 52, 56, 54, 58, 60, 62, 63, 64],
      logs: [
        {
          time: '2026-11-20 09:12',
          user: '王建国',
          dept: '财务部',
          action: '筛查三季度往来挂账',
          result: '疑点定位准确'
        }
      ],
      createdAt: '2026-05-18'
    },
    {
      id: 'scn-04',
      code: 'scene-04',
      name: '内控制度问答',
      modelCode: 'MDL-2026-04',
      modelName: '制度问答助手',
      dept: '审计部',
      usage: 42380,
      status: 'ACTIVE',
      desc: '审计人员与业务部门查询内控制度、审批流程与岗位职责时使用。',
      promptTemplate:
        '请根据集团内控制度库回答以下问题，引用具体条文编号；如知识库无对应规定，请明确说明并建议转人工咨询。',
      metrics: { accuracy: 84.9, satisfaction: 82.0, takeover: 9.8 },
      trend: [28, 30, 32, 34, 33, 36, 38, 37, 39, 40, 41, 42],
      logs: [
        { time: '2026-11-19 14:05', user: '赵雪', dept: '审计部', action: '查询采购审批权限', result: '驳回过时答案' }
      ],
      createdAt: '2026-02-22'
    },
    {
      id: 'scn-05',
      code: 'scene-05',
      name: '季度经营分析摘要',
      modelCode: 'MDL-2026-05',
      modelName: '经营报表摘要模型',
      dept: '风险管控部',
      usage: 18760,
      status: 'ACTIVE',
      desc: '对季度经营报表生成摘要并提示异动指标，灰度范围限风险管控部。',
      promptTemplate: '请汇总以下经营报表的关键指标与异动情况，分板块给出摘要，标注同比与环比变动超出阈值的指标。',
      metrics: { accuracy: 82.7, satisfaction: 79.4, takeover: 21.2 },
      trend: [6, 7, 8, 9, 10, 11, 10, 12, 13, 14, 14, 15],
      logs: [
        {
          time: '2026-11-18 11:32',
          user: '刘一帆',
          dept: '风险管控部',
          action: '生成三季度经营摘要',
          result: '修改结论口径'
        }
      ],
      createdAt: '2026-07-05'
    },
    {
      id: 'scn-06',
      code: 'scene-06',
      name: '采购报价比对',
      modelCode: 'MDL-2026-06',
      modelName: '采购比价建议模型',
      dept: '采购供应部',
      usage: 9640,
      status: 'DRAFT',
      desc: '对同类物料报价进行比对，规则仍在调试，暂不对采购岗开放。',
      promptTemplate: '请对比以下同类物料报价，结合历史成交价判断报价合理性，标注偏离基准的供应商。',
      metrics: { accuracy: 78.1, satisfaction: 74.6, takeover: 28.4 },
      trend: [2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8],
      logs: [
        { time: '2026-11-14 09:58', user: '黄慧', dept: '采购供应部', action: '比对耗材报价', result: '驳回误报建议' }
      ],
      createdAt: '2026-08-14'
    },
    {
      id: 'scn-07',
      code: 'scene-07',
      name: '新旧制度差异比对',
      modelCode: 'MDL-2026-07',
      modelName: '制度条款比对模型',
      dept: '法务合规部',
      usage: 31250,
      status: 'ACTIVE',
      desc: '制度修订流程中对修订前后版本逐条比对，输出差异清单。',
      promptTemplate: '请逐条比对新旧制度文本，输出新增、删除、修改三类差异，注明条款序号与修改要点。',
      metrics: { accuracy: 87.5, satisfaction: 84.8, takeover: 11.6 },
      trend: [18, 20, 21, 22, 24, 23, 25, 26, 27, 28, 29, 30],
      logs: [
        {
          time: '2026-11-17 16:48',
          user: '周明',
          dept: '法务合规部',
          action: '比对授权管理制度修订稿',
          result: '差异点完整'
        }
      ],
      createdAt: '2026-04-28'
    },
    {
      id: 'scn-08',
      code: 'scene-08',
      name: '会议纪要整理',
      modelCode: 'MDL-2026-08',
      modelName: '舆情摘要模型',
      dept: '办公室',
      usage: 5280,
      status: 'PAUSED',
      desc: '原用于外部舆情摘要，模型下线后该场景同步停用，纪要整理改用人工。',
      promptTemplate: '请根据会议录音转写稿整理纪要，分议题列示决议事项、责任部门与完成时限。',
      metrics: { accuracy: 71.8, satisfaction: 68.9, takeover: 32.5 },
      trend: [4, 5, 5, 6, 5, 4, 3, 2, 1, 0, 0, 0],
      logs: [],
      createdAt: '2026-04-02'
    },
    {
      id: 'scn-09',
      code: 'scene-09',
      name: '内部代码评审辅助',
      modelCode: 'MDL-2026-09',
      modelName: '代码生成辅助模型',
      dept: '信息化部',
      usage: 27410,
      status: 'ACTIVE',
      desc: '对内部代码提交提供评审建议与注释生成，灰度限信息化部。',
      promptTemplate: '请按内部代码规范评审以下变更，指出潜在缺陷、命名与注释问题，给出修改建议。',
      metrics: { accuracy: 85.9, satisfaction: 83.1, takeover: 14.8 },
      trend: [10, 12, 13, 14, 15, 16, 17, 18, 20, 21, 22, 23],
      logs: [
        { time: '2026-11-16 10:02', user: '黄慧', dept: '信息化部', action: '评审内控模块提交代码', result: '建议合理' }
      ],
      createdAt: '2026-06-20'
    },
    {
      id: 'scn-10',
      code: 'scene-10',
      name: 'HR 政策问答',
      modelCode: 'MDL-2026-10',
      modelName: '员工政策问答模型',
      dept: '人力资源部',
      usage: 21560,
      status: 'ACTIVE',
      desc: '面向全体员工提供考勤、薪酬、福利政策问答，复杂问题转人工。',
      promptTemplate: '请根据人事制度库回答员工提问，注明政策出处；涉及个人薪酬明细的问题请引导至 HR 人工渠道。',
      metrics: { accuracy: 83.3, satisfaction: 81.2, takeover: 13.2 },
      trend: [12, 13, 14, 15, 16, 15, 17, 18, 19, 20, 20, 21],
      logs: [
        {
          time: '2026-11-15 13:26',
          user: '吴倩',
          dept: '人力资源部',
          action: '答复福利政策咨询',
          result: '修改政策描述'
        }
      ],
      createdAt: '2026-05-30'
    }
  ];
}

function seedExperiments(): AiExperiment[] {
  return [
    {
      id: 'exp-01',
      name: '公文起草文采对比',
      variantA: '盘古 v3.1',
      variantB: '盘古 v3.2',
      metric: '人工采纳率',
      sampleSize: 1200,
      conclusion: 'WIN_B',
      status: 'DONE',
      startDate: '2026-09-12',
      owner: '陈志远',
      scoreA: 81.4,
      scoreB: 88.2,
      desc: '对比两版模型在公文起草场景的人工采纳率与修改幅度。'
    },
    {
      id: 'exp-02',
      name: '合同审查准确率对比',
      variantA: '通义 v2.6',
      variantB: '通义 v2.7',
      metric: '条款识别准确率',
      sampleSize: 1500,
      conclusion: 'WIN_B',
      status: 'DONE',
      startDate: '2026-09-28',
      owner: '林晓梅',
      scoreA: 86.9,
      scoreB: 90.3,
      desc: '对比两版模型对高风险条款的识别准确率。'
    },
    {
      id: 'exp-03',
      name: '财务风险召回率对比',
      variantA: '豆包 v1.8',
      variantB: '豆包 v1.9',
      metric: '疑点召回率',
      sampleSize: 1000,
      conclusion: 'TIE',
      status: 'DONE',
      startDate: '2026-10-06',
      owner: '王建国',
      scoreA: 83.7,
      scoreB: 84.1,
      desc: '两版召回率差异在抽样误差范围内，未见显著提升。'
    },
    {
      id: 'exp-04',
      name: '报表摘要满意度对比',
      variantA: '混元 v1.9',
      variantB: '混元 v2.1',
      metric: '使用满意度',
      sampleSize: 800,
      conclusion: 'TIE',
      status: 'RUNNING',
      startDate: '2026-11-03',
      owner: '刘一帆',
      scoreA: 78.2,
      scoreB: 79.6,
      desc: '灰度试用满意度跟踪中，样本量达到 800 后出具结论。'
    },
    {
      id: 'exp-05',
      name: '采购比价误报率对比',
      variantA: '文心 v1.0',
      variantB: '文心 v1.2',
      metric: '误报率',
      sampleSize: 600,
      conclusion: 'FAIL',
      status: 'DONE',
      startDate: '2026-09-19',
      owner: '黄慧',
      scoreA: 31.5,
      scoreB: 28.4,
      desc: '误报率超出准入阈值，场景暂不开放，回到规则调试阶段。'
    },
    {
      id: 'exp-06',
      name: '制度问答覆盖度对比',
      variantA: '自研 v1.3',
      variantB: '自研 v1.4',
      metric: '问题覆盖率',
      sampleSize: 900,
      conclusion: 'WIN_B',
      status: 'DONE',
      startDate: '2026-08-27',
      owner: '赵雪',
      scoreA: 80.6,
      scoreB: 85.3,
      desc: '知识库迁移后问答覆盖度提升明显。'
    },
    {
      id: 'exp-07',
      name: '舆情摘要时效性对比',
      variantA: '盘古 v2.8',
      variantB: '盘古 v3.0',
      metric: '摘要生成时效',
      sampleSize: 400,
      conclusion: 'FAIL',
      status: 'ARCHIVED',
      startDate: '2026-07-14',
      owner: '吴倩',
      scoreA: 69.4,
      scoreB: 70.1,
      desc: '场景随模型下线归档，结论不再用于准入判断。'
    },
    {
      id: 'exp-08',
      name: '代码评审缺陷发现对比',
      variantA: '豆包 v1.9',
      variantB: '豆包 v2.0',
      metric: '缺陷发现率',
      sampleSize: 700,
      conclusion: 'TIE',
      status: 'RUNNING',
      startDate: '2026-11-10',
      owner: '黄慧',
      scoreA: 81.8,
      scoreB: 83.0,
      desc: '灰度评审样本累积中，重点跟踪误报与漏报比例。'
    },
    {
      id: 'exp-09',
      name: 'HR 问答转人工率对比',
      variantA: '混元 v1.0',
      variantB: '混元 v1.1',
      metric: '转人工率',
      sampleSize: 1100,
      conclusion: 'WIN_B',
      status: 'DONE',
      startDate: '2026-10-21',
      owner: '吴倩',
      scoreA: 16.8,
      scoreB: 12.9,
      desc: '新版转人工率下降，员工自助问答比例提升。'
    }
  ];
}

function seedEvalSets(): EvalSet[] {
  return [
    {
      id: 'es-01',
      name: '公文表达评测集',
      scene: '公文初稿生成',
      size: 320,
      updatedAt: '2026-11-18',
      owner: '林晓梅',
      accuracy: 91.2,
      satisfaction: 88.6
    },
    {
      id: 'es-02',
      name: '合同条款评测集',
      scene: '合同合规初审',
      size: 460,
      updatedAt: '2026-11-15',
      owner: '陈志远',
      accuracy: 89.7,
      satisfaction: 86.2
    },
    {
      id: 'es-03',
      name: '财务风险评测集',
      scene: '财务凭证风险筛查',
      size: 380,
      updatedAt: '2026-11-09',
      owner: '王建国',
      accuracy: 86.4,
      satisfaction: 83.5
    },
    {
      id: 'es-04',
      name: '制度问答评测集',
      scene: '内控制度问答',
      size: 520,
      updatedAt: '2026-11-04',
      owner: '赵雪',
      accuracy: 84.9,
      satisfaction: 82.0
    },
    {
      id: 'es-05',
      name: '报表摘要评测集',
      scene: '季度经营分析摘要',
      size: 260,
      updatedAt: '2026-10-29',
      owner: '刘一帆',
      accuracy: 82.7,
      satisfaction: 79.4
    },
    {
      id: 'es-06',
      name: '采购比价评测集',
      scene: '采购报价比对',
      size: 180,
      updatedAt: '2026-10-22',
      owner: '黄慧',
      accuracy: 78.1,
      satisfaction: 74.6
    },
    {
      id: 'es-07',
      name: '制度比对评测集',
      scene: '新旧制度差异比对',
      size: 300,
      updatedAt: '2026-10-16',
      owner: '周明',
      accuracy: 87.5,
      satisfaction: 84.8
    },
    {
      id: 'es-08',
      name: '代码评审评测集',
      scene: '内部代码评审辅助',
      size: 240,
      updatedAt: '2026-11-11',
      owner: '黄慧',
      accuracy: 85.9,
      satisfaction: 83.1
    }
  ];
}

function seedPolicies(): GovernancePolicy[] {
  return [
    {
      id: 'pol-01',
      title: '人工智能模型准入与退出管理办法',
      issuer: '风险管控部',
      version: 'V2.0',
      effectiveDate: '2026-03-01',
      status: 'ACTIVE',
      desc: '明确模型准入、灰度、扩围、下线各环节的评估标准与审批权限。'
    },
    {
      id: 'pol-02',
      title: '生成式人工智能内容合规审查指引',
      issuer: '法务合规部',
      version: 'V1.5',
      effectiveDate: '2026-05-12',
      status: 'ACTIVE',
      desc: '规范 AI 输出内容的合规审查口径、复核要点与留痕要求。'
    },
    {
      id: 'pol-03',
      title: 'AI 场景人工复核操作规程',
      issuer: '审计部',
      version: 'V1.2',
      effectiveDate: '2026-04-20',
      status: 'ACTIVE',
      desc: '规定高风险场景的人工复核比例、复核记录与退回处理流程。'
    },
    {
      id: 'pol-04',
      title: '模型调用数据脱敏与留存规范',
      issuer: '信息化部',
      version: 'V1.8',
      effectiveDate: '2026-06-08',
      status: 'ACTIVE',
      desc: '明确输入输出数据的脱敏字段、留存期限与访问权限控制。'
    },
    {
      id: 'pol-05',
      title: '算法公平性与偏见检测管理要求',
      issuer: '风险管控部',
      version: 'V1.0',
      effectiveDate: '2026-07-15',
      status: 'ACTIVE',
      desc: '规定公平性检测的样本口径、偏见指标与复核处置要求。'
    },
    {
      id: 'pol-06',
      title: 'AI 模型成本核算与配额管理办法',
      issuer: '财务部',
      version: 'V1.1',
      effectiveDate: '2026-08-01',
      status: 'ACTIVE',
      desc: '按场景与部门核算模型调用成本，设定月度配额与预警线。'
    },
    {
      id: 'pol-07',
      title: '模型安全评测与红队测试规程',
      issuer: '信息化部',
      version: 'V1.3',
      effectiveDate: '2026-02-28',
      status: 'REVISING',
      desc: '明确上线前安全评测、对抗样本测试与复测周期要求，目前正在修订。'
    },
    {
      id: 'pol-08',
      title: 'AI 生成内容标识管理细则',
      issuer: '办公室',
      version: 'V1.0',
      effectiveDate: '2026-09-10',
      status: 'ACTIVE',
      desc: '规范对外材料中 AI 生成内容的标识方式与审核留痕。'
    }
  ];
}

function seedAssessments(): RiskAssessment[] {
  return [
    {
      id: 'ass-01',
      modelCode: 'MDL-2026-01',
      modelName: '公文起草辅助大模型',
      riskLevel: 'HIGH',
      fairness: 'PASS',
      explainability: 'PARTIAL',
      compliance: 'PASS',
      status: 'PASS',
      assessedAt: '2026-10-11',
      owner: '陈志远',
      conclusion: '高风险场景，复核比例保持 100%，可继续在用。'
    },
    {
      id: 'ass-02',
      modelCode: 'MDL-2026-02',
      modelName: '合同条款审查模型',
      riskLevel: 'HIGH',
      fairness: 'PASS',
      explainability: 'PASS',
      compliance: 'PARTIAL',
      status: 'REVIEW',
      assessedAt: '2026-10-15',
      owner: '林晓梅',
      conclusion: '合规口径需补全对外合同范本条款，复核通过前不得扩围。'
    },
    {
      id: 'ass-03',
      modelCode: 'MDL-2026-03',
      modelName: '财务风险识别模型',
      riskLevel: 'MEDIUM',
      fairness: 'PASS',
      explainability: 'PARTIAL',
      compliance: 'PASS',
      status: 'PASS',
      assessedAt: '2026-09-28',
      owner: '王建国',
      conclusion: '中等风险，疑点依据说明需在下一版本补全。'
    },
    {
      id: 'ass-04',
      modelCode: 'MDL-2026-04',
      modelName: '制度问答助手',
      riskLevel: 'LOW',
      fairness: 'PASS',
      explainability: 'PASS',
      compliance: 'PASS',
      status: 'PASS',
      assessedAt: '2026-09-20',
      owner: '赵雪',
      conclusion: '低风险场景，答案出处可追溯，保持现行。'
    },
    {
      id: 'ass-05',
      modelCode: 'MDL-2026-05',
      modelName: '经营报表摘要模型',
      riskLevel: 'MEDIUM',
      fairness: 'PARTIAL',
      explainability: 'PARTIAL',
      compliance: 'PASS',
      status: 'REVIEW',
      assessedAt: '2026-11-02',
      owner: '刘一帆',
      conclusion: '分部门样本偏差复核中，灰度范围暂不扩大。'
    },
    {
      id: 'ass-06',
      modelCode: 'MDL-2026-06',
      modelName: '采购比价建议模型',
      riskLevel: 'MEDIUM',
      fairness: 'PASS',
      explainability: 'FAIL',
      compliance: 'PARTIAL',
      status: 'FAIL',
      assessedAt: '2026-10-26',
      owner: '黄慧',
      conclusion: '建议依据不足且合规口径待补全，不予通过，退回调试。'
    },
    {
      id: 'ass-07',
      modelCode: 'MDL-2026-07',
      modelName: '制度条款比对模型',
      riskLevel: 'LOW',
      fairness: 'PASS',
      explainability: 'PASS',
      compliance: 'PASS',
      status: 'PASS',
      assessedAt: '2026-10-08',
      owner: '周明',
      conclusion: '低风险场景，差异标注清晰，保持现行。'
    },
    {
      id: 'ass-08',
      modelCode: 'MDL-2026-08',
      modelName: '舆情摘要模型',
      riskLevel: 'LOW',
      fairness: 'PASS',
      explainability: 'PASS',
      compliance: 'PASS',
      status: 'PASS',
      assessedAt: '2026-08-19',
      owner: '吴倩',
      conclusion: '模型已下线，评估记录随版本归档留存。'
    },
    {
      id: 'ass-09',
      modelCode: 'MDL-2026-09',
      modelName: '代码生成辅助模型',
      riskLevel: 'MEDIUM',
      fairness: 'PASS',
      explainability: 'PARTIAL',
      compliance: 'PASS',
      status: 'PASS',
      assessedAt: '2026-11-10',
      owner: '陈志远',
      conclusion: '中等风险，灰度限信息化部，评审建议依据需补充标注。'
    }
  ];
}

function seedReviews(): ManualReview[] {
  return [
    {
      id: 'mr-01',
      modelCode: 'MDL-2026-01',
      modelName: '公文起草辅助大模型',
      scene: '公文初稿生成',
      reviewer: '林晓梅',
      time: '2026-11-22 10:24',
      opinion: '表述规范、称谓准确，可直接使用。',
      result: 'ADOPT',
      note: '采纳率计入本场景月度统计'
    },
    {
      id: 'mr-02',
      modelCode: 'MDL-2026-02',
      modelName: '合同条款审查模型',
      scene: '合同合规初审',
      reviewer: '陈志远',
      time: '2026-11-21 15:40',
      opinion: '风险提示方向正确，但措辞需补充法律依据。',
      result: 'MODIFY',
      note: '修改意见回填模型提示词模板'
    },
    {
      id: 'mr-03',
      modelCode: 'MDL-2026-03',
      modelName: '财务风险识别模型',
      scene: '财务凭证风险筛查',
      reviewer: '王建国',
      time: '2026-11-20 09:12',
      opinion: '疑点定位准确，覆盖大额往来挂账。',
      result: 'ADOPT',
      note: '疑点清单纳入复核底稿'
    },
    {
      id: 'mr-04',
      modelCode: 'MDL-2026-04',
      modelName: '制度问答助手',
      scene: '内控制度问答',
      reviewer: '赵雪',
      time: '2026-11-19 14:05',
      opinion: '引用条文版本过时，与现行制度不一致。',
      result: 'REJECT',
      note: '退回知识库同步流程'
    },
    {
      id: 'mr-05',
      modelCode: 'MDL-2026-05',
      modelName: '经营报表摘要模型',
      scene: '季度经营分析摘要',
      reviewer: '刘一帆',
      time: '2026-11-18 11:32',
      opinion: '摘要方向可用，但结论口径需与财务报表统一。',
      result: 'MODIFY',
      note: '待下一版本调整摘要模板'
    },
    {
      id: 'mr-06',
      modelCode: 'MDL-2026-07',
      modelName: '制度条款比对模型',
      scene: '新旧制度差异比对',
      reviewer: '周明',
      time: '2026-11-17 16:48',
      opinion: '新增、修改、删除差异点完整。',
      result: 'ADOPT',
      note: '差异清单随制度修订稿归档'
    },
    {
      id: 'mr-07',
      modelCode: 'MDL-2026-09',
      modelName: '代码生成辅助模型',
      scene: '内部代码评审辅助',
      reviewer: '黄慧',
      time: '2026-11-16 10:02',
      opinion: '命名与注释建议合理，可参考采纳。',
      result: 'ADOPT',
      note: '评审记录留存于代码仓库'
    },
    {
      id: 'mr-08',
      modelCode: 'MDL-2026-10',
      modelName: '员工政策问答模型',
      scene: 'HR 政策问答',
      reviewer: '吴倩',
      time: '2026-11-15 13:26',
      opinion: '福利政策描述需按最新人事制度更新。',
      result: 'MODIFY',
      note: '回填人事制度库条目'
    },
    {
      id: 'mr-09',
      modelCode: 'MDL-2026-06',
      modelName: '采购比价建议模型',
      scene: '采购报价比对',
      reviewer: '黄慧',
      time: '2026-11-14 09:58',
      opinion: '误报率偏高，建议依据不足。',
      result: 'REJECT',
      note: '场景维持草稿状态'
    }
  ];
}

function seedApprovals(): OfflineApproval[] {
  return [
    {
      id: 'oa-01',
      modelCode: 'MDL-2026-08',
      modelName: '舆情摘要模型',
      reason: '定向调用范围收窄，场景不再使用',
      applicant: '吴倩',
      approverDept: '风险管控部',
      status: 'APPROVED',
      createdAt: '2026-08-20',
      note: '模型停用，版本记录归档'
    },
    {
      id: 'oa-02',
      modelCode: 'MDL-2026-06',
      modelName: '采购比价建议模型',
      reason: '误报率超出准入阈值，申请下线整改',
      applicant: '黄慧',
      approverDept: '信息化部',
      status: 'PENDING',
      createdAt: '2026-11-12',
      note: '待风险管控部复核评估结论'
    },
    {
      id: 'oa-03',
      modelCode: 'MDL-2026-02',
      modelName: '合同条款审查模型',
      reason: '版本升级后停用旧版 v2.6',
      applicant: '陈志远',
      approverDept: '风险管控部',
      status: 'APPROVED',
      createdAt: '2026-10-30',
      note: '旧版保留回滚能力 30 天'
    },
    {
      id: 'oa-04',
      modelCode: 'MDL-2026-05',
      modelName: '经营报表摘要模型',
      reason: '申请灰度范围由风控部扩至财务部',
      applicant: '刘一帆',
      approverDept: '信息化部',
      status: 'REJECTED',
      createdAt: '2026-11-05',
      note: '公平性复核未通过，暂不扩围'
    },
    {
      id: 'oa-05',
      modelCode: 'MDL-2026-09',
      modelName: '代码生成辅助模型',
      reason: '扩展至测试域代码评审场景',
      applicant: '黄慧',
      approverDept: '信息化部',
      status: 'PENDING',
      createdAt: '2026-11-18',
      note: '待补充测试域评测集结果'
    },
    {
      id: 'oa-06',
      modelCode: 'MDL-2026-03',
      modelName: '财务风险识别模型',
      reason: '季度复核通过后保留在用',
      applicant: '王建国',
      approverDept: '风险管控部',
      status: 'APPROVED',
      createdAt: '2026-10-22',
      note: '下一版本补全疑点依据说明'
    },
    {
      id: 'oa-07',
      modelCode: 'MDL-2026-10',
      modelName: '员工政策问答模型',
      reason: '申请停用非工作时间自动调用',
      applicant: '吴倩',
      approverDept: '人力资源部',
      status: 'PENDING',
      createdAt: '2026-11-20',
      note: '待评估夜间问答需求'
    },
    {
      id: 'oa-08',
      modelCode: 'MDL-2026-04',
      modelName: '制度问答助手',
      reason: '知识库迁移后下线旧版 v1.3',
      applicant: '赵雪',
      approverDept: '审计部',
      status: 'APPROVED',
      createdAt: '2026-09-25',
      note: '新版 v1.4 承接全部问答场景'
    }
  ];
}

export function resetMgCoreDemo(): void {
  mgState.models = seedModels();
  mgState.scenes = seedScenes();
  mgState.experiments = seedExperiments();
  mgState.evalSets = seedEvalSets();
  mgState.policies = seedPolicies();
  mgState.assessments = seedAssessments();
  mgState.reviews = seedReviews();
  mgState.approvals = seedApprovals();
}

resetMgCoreDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 模型注册中心 ----------------

export function modelPage(query: ModelQuery): PageData<AiModel> {
  const text = kw(query.keyword);
  const list = mgState.models.filter(m => {
    if (query.vendor && m.vendor !== query.vendor) return false;
    if (query.status && m.status !== query.status) return false;
    if (query.riskLevel && m.riskLevel !== query.riskLevel) return false;
    if (text && ![m.name, m.code, m.purpose, m.dept].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function modelDetail(code: string): AiModel {
  const m = mgState.models.find(x => x.code === code);
  if (!m) throw new Error('AUD-MG-404 模型记录不存在');
  return { ...m };
}

export function modelVendors(): string[] {
  return [...new Set(mgState.models.map(m => m.vendor))];
}

export interface ModelCmd {
  name: string;
  vendor: string;
  version: string;
  purpose: string;
  riskLevel: RiskLevel;
  dept: string;
  owner: string;
  desc: string;
}

export function modelCreate(cmd: ModelCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-MG-400 模型名称不能为空');
  if (!cmd.vendor) throw new Error('AUD-MG-400 供应商不能为空');
  const seq = mgState.models.length + 1;
  const code = `MDL-2026-${String(seq).padStart(2, '0')}`;
  const model: AiModel = {
    id: `mdl-${Date.now()}`,
    code,
    name,
    vendor: cmd.vendor,
    version: cmd.version || 'v1.0',
    purpose: cmd.purpose,
    riskLevel: cmd.riskLevel || 'MEDIUM',
    status: 'GRAY',
    dept: cmd.dept || '办公室',
    owner: cmd.owner || '未指定',
    registeredAt: '2026-12-25',
    updatedAt: '2026-12-25',
    desc: cmd.desc,
    evalScore: 0,
    callVolume: 0,
    costWan: 0,
    metrics: { accuracy: 0, satisfaction: 0, takeover: 0 },
    versionHistory: [
      {
        version: cmd.version || 'v1.0',
        date: '2026-12-25',
        author: cmd.owner || '未指定',
        note: '登记入库，进入灰度评估'
      }
    ],
    checks: [
      { item: '内容合规审查', status: 'NA', note: '待评测' },
      { item: '数据脱敏留存', status: 'NA', note: '待评测' },
      { item: '可解释性说明', status: 'NA', note: '待评测' },
      { item: '公平性检测', status: 'NA', note: '待评测' }
    ],
    trend: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  };
  mgState.models.unshift(model);
  return code;
}

export function modelSetStatus(code: string, status: ModelStatus): void {
  const m = mgState.models.find(x => x.code === code);
  if (!m) throw new Error('AUD-MG-404 模型记录不存在');
  if (!['IN_USE', 'GRAY', 'DISABLED'].includes(status)) throw new Error('AUD-MG-400 状态取值非法');
  m.status = status;
  m.updatedAt = '2026-12-25';
}

/** C09：编辑模型登记信息（不改既有 ID 与评测/调用统计） */
export function modelUpdate(code: string, cmd: Partial<ModelCmd>): void {
  const m = mgState.models.find(x => x.code === code);
  if (!m) throw new Error('AUD-MG-404 模型记录不存在');
  if (cmd.name !== undefined) {
    const name = cmd.name.trim();
    if (!name) throw new Error('AUD-MG-400 模型名称不能为空');
    m.name = name;
  }
  if (cmd.vendor !== undefined) m.vendor = cmd.vendor;
  if (cmd.version !== undefined) m.version = cmd.version || m.version;
  if (cmd.purpose !== undefined) m.purpose = cmd.purpose;
  if (cmd.riskLevel !== undefined) m.riskLevel = cmd.riskLevel;
  if (cmd.dept !== undefined) m.dept = cmd.dept;
  if (cmd.owner !== undefined) m.owner = cmd.owner;
  if (cmd.desc !== undefined) m.desc = cmd.desc;
  const d = new Date();
  m.updatedAt = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** C09：删除模型登记（演示内存态；仅删除当前会话新增/种子副本，刷新复位） */
export function modelRemove(code: string): void {
  const idx = mgState.models.findIndex(x => x.code === code);
  if (idx < 0) throw new Error('AUD-MG-404 模型记录不存在');
  mgState.models.splice(idx, 1);
}

// ---------------- AI 场景 ----------------

export function scenePage(query: SceneQuery): PageData<AiScene> {
  const text = kw(query.keyword);
  const list = mgState.scenes.filter(s => {
    if (query.dept && s.dept !== query.dept) return false;
    if (query.status && s.status !== query.status) return false;
    if (text && ![s.name, s.code, s.modelName, s.dept].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function sceneDetail(code: string): AiScene {
  const s = mgState.scenes.find(x => x.code === code);
  if (!s) throw new Error('AUD-MG-404 场景记录不存在');
  return { ...s };
}

export function sceneDepts(): string[] {
  return [...new Set(mgState.scenes.map(s => s.dept))];
}

export interface SceneCmd {
  name: string;
  modelCode: string;
  dept: string;
  desc: string;
  promptTemplate: string;
}

export function sceneCreate(cmd: SceneCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-MG-400 场景名称不能为空');
  const model = mgState.models.find(m => m.code === cmd.modelCode);
  if (!model) throw new Error('AUD-MG-404 绑定模型不存在');
  const seq = mgState.scenes.length + 1;
  const code = `scene-${String(seq).padStart(2, '0')}`;
  const scene: AiScene = {
    id: `scn-${Date.now()}`,
    code,
    name,
    modelCode: model.code,
    modelName: model.name,
    dept: cmd.dept || model.dept,
    usage: 0,
    status: 'DRAFT',
    desc: cmd.desc,
    promptTemplate: cmd.promptTemplate,
    metrics: { accuracy: 0, satisfaction: 0, takeover: 0 },
    trend: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    logs: [],
    createdAt: '2026-12-25'
  };
  mgState.scenes.unshift(scene);
  return code;
}

export function sceneSetStatus(code: string, status: SceneStatus): void {
  const s = mgState.scenes.find(x => x.code === code);
  if (!s) throw new Error('AUD-MG-404 场景记录不存在');
  if (!['ACTIVE', 'PAUSED', 'DRAFT'].includes(status)) throw new Error('AUD-MG-400 状态取值非法');
  s.status = status;
}

/** C09：编辑场景配置（绑定模型变更时同步模型名称快照） */
export function sceneUpdate(code: string, cmd: Partial<SceneCmd>): void {
  const s = mgState.scenes.find(x => x.code === code);
  if (!s) throw new Error('AUD-MG-404 场景记录不存在');
  if (cmd.name !== undefined) {
    const name = cmd.name.trim();
    if (!name) throw new Error('AUD-MG-400 场景名称不能为空');
    s.name = name;
  }
  if (cmd.modelCode !== undefined) {
    const model = mgState.models.find(m => m.code === cmd.modelCode);
    if (!model) throw new Error('AUD-MG-404 绑定模型不存在');
    s.modelCode = model.code;
    s.modelName = model.name;
  }
  if (cmd.dept !== undefined) s.dept = cmd.dept;
  if (cmd.desc !== undefined) s.desc = cmd.desc;
  if (cmd.promptTemplate !== undefined) s.promptTemplate = cmd.promptTemplate;
}

/** C09：删除场景（演示内存态，刷新复位） */
export function sceneRemove(code: string): void {
  const idx = mgState.scenes.findIndex(x => x.code === code);
  if (idx < 0) throw new Error('AUD-MG-404 场景记录不存在');
  mgState.scenes.splice(idx, 1);
}

// ---------------- 实验与评测 ----------------

export interface ExperimentQuery {
  keyword?: string;
  status?: ExperimentStatus | null;
  conclusion?: ExperimentConclusion | null;
  pageNum?: number;
  pageSize?: number;
}

export function experimentPage(query: ExperimentQuery): PageData<AiExperiment> {
  const text = kw(query.keyword);
  const list = mgState.experiments.filter(e => {
    if (query.status && e.status !== query.status) return false;
    if (query.conclusion && e.conclusion !== query.conclusion) return false;
    if (text && ![e.name, e.variantA, e.variantB, e.metric, e.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function experimentDetail(id: string): AiExperiment {
  const e = mgState.experiments.find(x => x.id === id);
  if (!e) throw new Error('AUD-MG-404 实验记录不存在');
  return { ...e };
}

export function evalSetList(): EvalSet[] {
  return [...mgState.evalSets];
}

export interface ExperimentCmd {
  name: string;
  variantA: string;
  variantB: string;
  metric: string;
  sampleSize: number;
  owner: string;
  desc: string;
}

export function experimentCreate(cmd: ExperimentCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-MG-400 实验名称不能为空');
  if (!cmd.variantA.trim() || !cmd.variantB.trim()) throw new Error('AUD-MG-400 对比版本不能为空');
  const id = `exp-${Date.now()}`;
  const item: AiExperiment = {
    id,
    name: cmd.name.trim(),
    variantA: cmd.variantA.trim(),
    variantB: cmd.variantB.trim(),
    metric: cmd.metric || '综合指标',
    sampleSize: Number(cmd.sampleSize) || 0,
    conclusion: 'TIE',
    status: 'RUNNING',
    startDate: '2026-12-25',
    owner: cmd.owner || '未指定',
    scoreA: 0,
    scoreB: 0,
    desc: cmd.desc
  };
  mgState.experiments.unshift(item);
  return id;
}

/** C09：删除实验（演示内存态，刷新复位） */
export function experimentRemove(id: string): void {
  const idx = mgState.experiments.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-MG-404 实验记录不存在');
  mgState.experiments.splice(idx, 1);
}

export interface MgEvalSetCmd {
  name: string;
  scene: string;
  size: number;
  owner: string;
}

/** C09：新增评测集（mg 治理域清单，演示内存态） */
export function evalSetCreate(cmd: MgEvalSetCmd): EvalSet {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-MG-400 评测集名称不能为空');
  const size = Number(cmd.size);
  if (!Number.isFinite(size) || size <= 0) throw new Error('AUD-MG-400 题量必须为正整数');
  const item: EvalSet = {
    id: `evs-${Date.now()}`,
    name,
    scene: (cmd.scene || '综合评测').trim(),
    size: Math.floor(size),
    updatedAt: '2026-12-27',
    owner: (cmd.owner || '模型治理负责人').trim(),
    accuracy: 0,
    satisfaction: 0
  };
  mgState.evalSets.unshift(item);
  return { ...item };
}

/** C09：删除评测集（演示内存态） */
export function evalSetRemove(id: string): void {
  const idx = mgState.evalSets.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-MG-404 评测集不存在');
  mgState.evalSets.splice(idx, 1);
}

// ---------------- 治理 ----------------

export function policyList(): GovernancePolicy[] {
  return [...mgState.policies];
}

export interface AssessmentQuery {
  keyword?: string;
  status?: AssessmentStatus | null;
  pageNum?: number;
  pageSize?: number;
}

export function assessmentPage(query: AssessmentQuery): PageData<RiskAssessment> {
  const text = kw(query.keyword);
  const list = mgState.assessments.filter(a => {
    if (query.status && a.status !== query.status) return false;
    if (text && ![a.modelCode, a.modelName, a.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function reviewList(): ManualReview[] {
  return [...mgState.reviews];
}

export interface ApprovalQuery {
  status?: ApprovalStatus | null;
  pageNum?: number;
  pageSize?: number;
}

export function approvalPage(query: ApprovalQuery): PageData<OfflineApproval> {
  const list = mgState.approvals.filter(a => {
    if (query.status && a.status !== query.status) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export interface AssessmentCmd {
  modelCode: string;
  owner: string;
  conclusion: string;
}

export function createAssessment(cmd: AssessmentCmd): string {
  const model = mgState.models.find(m => m.code === cmd.modelCode);
  if (!model) throw new Error('AUD-MG-404 模型记录不存在');
  if (mgState.assessments.some(a => a.modelCode === cmd.modelCode && a.status === 'REVIEW')) {
    throw new Error('AUD-MG-409 该模型已有复核中的评估任务');
  }
  const id = `ass-${Date.now()}`;
  const item: RiskAssessment = {
    id,
    modelCode: model.code,
    modelName: model.name,
    riskLevel: model.riskLevel,
    fairness: 'PARTIAL',
    explainability: 'PARTIAL',
    compliance: 'PARTIAL',
    status: 'REVIEW',
    assessedAt: '2026-12-25',
    owner: cmd.owner || '未指定',
    conclusion: cmd.conclusion || '待补充评估结论'
  };
  mgState.assessments.unshift(item);
  return id;
}

export function approvalDecide(id: string, decision: ApprovalStatus, note: string): void {
  const a = mgState.approvals.find(x => x.id === id);
  if (!a) throw new Error('AUD-MG-404 审批记录不存在');
  if (a.status !== 'PENDING') throw new Error('AUD-MG-409 仅待审批记录可流转');
  if (!['APPROVED', 'REJECTED'].includes(decision)) throw new Error('AUD-MG-400 审批结论取值非法');
  a.status = decision;
  a.note = note || a.note;
}

// ---------------- C09：治理对象维护（演示内存态，不改既有种子 ID） ----------------

function todayText(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function todayDate(): string {
  return todayText().slice(0, 10);
}

export interface PolicyCmd {
  title: string;
  issuer: string;
  version: string;
  effectiveDate: string;
  status: GovernancePolicy['status'];
  desc: string;
}

export function policyCreate(cmd: PolicyCmd): GovernancePolicy {
  if (!cmd.title.trim()) throw new Error('AUD-MG-400 制度名称不能为空');
  const item: GovernancePolicy = {
    id: `pol-${Date.now()}`,
    title: cmd.title.trim(),
    issuer: cmd.issuer.trim() || '模型治理委员会',
    version: cmd.version.trim() || 'v1.0',
    effectiveDate: cmd.effectiveDate || todayDate(),
    status: cmd.status || 'ACTIVE',
    desc: cmd.desc.trim()
  };
  mgState.policies.unshift(item);
  return { ...item };
}

export function policyUpdate(id: string, cmd: Partial<PolicyCmd>): void {
  const p = mgState.policies.find(x => x.id === id);
  if (!p) throw new Error('AUD-MG-404 制度不存在');
  if (cmd.title !== undefined) {
    if (!cmd.title.trim()) throw new Error('AUD-MG-400 制度名称不能为空');
    p.title = cmd.title.trim();
  }
  if (cmd.issuer !== undefined) p.issuer = cmd.issuer;
  if (cmd.version !== undefined) p.version = cmd.version;
  if (cmd.effectiveDate !== undefined) p.effectiveDate = cmd.effectiveDate;
  if (cmd.status !== undefined) p.status = cmd.status;
  if (cmd.desc !== undefined) p.desc = cmd.desc;
}

export function policyRemove(id: string): void {
  const idx = mgState.policies.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-MG-404 制度不存在');
  mgState.policies.splice(idx, 1);
}

export interface AssessmentUpdateCmd {
  fairness?: CheckStatus;
  explainability?: CheckStatus;
  compliance?: CheckStatus;
  status?: AssessmentStatus;
  conclusion?: string;
}

export function assessmentUpdate(id: string, cmd: AssessmentUpdateCmd): void {
  const a = mgState.assessments.find(x => x.id === id);
  if (!a) throw new Error('AUD-MG-404 评估记录不存在');
  if (cmd.fairness) a.fairness = cmd.fairness;
  if (cmd.explainability) a.explainability = cmd.explainability;
  if (cmd.compliance) a.compliance = cmd.compliance;
  if (cmd.status) a.status = cmd.status;
  if (cmd.conclusion !== undefined) a.conclusion = cmd.conclusion;
  a.assessedAt = todayDate();
}

export function assessmentRemove(id: string): void {
  const idx = mgState.assessments.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-MG-404 评估记录不存在');
  mgState.assessments.splice(idx, 1);
}

export interface ReviewCmd {
  modelCode: string;
  scene: string;
  reviewer: string;
  result: ManualReview['result'];
  opinion: string;
  note: string;
}

export function reviewCreate(cmd: ReviewCmd): ManualReview {
  const model = mgState.models.find(m => m.code === cmd.modelCode);
  if (!model) throw new Error('AUD-MG-404 模型记录不存在');
  if (!cmd.reviewer.trim()) throw new Error('AUD-MG-400 复核人必填');
  if (!cmd.opinion.trim()) throw new Error('AUD-MG-400 复核意见必填');
  const item: ManualReview = {
    id: `rev-${Date.now()}`,
    modelCode: model.code,
    modelName: model.name,
    scene: cmd.scene.trim() || '通用场景',
    reviewer: cmd.reviewer.trim(),
    time: todayText(),
    opinion: cmd.opinion.trim(),
    result: cmd.result || 'ADOPT',
    note: cmd.note.trim()
  };
  mgState.reviews.unshift(item);
  return { ...item };
}

export function reviewRemove(id: string): void {
  const idx = mgState.reviews.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-MG-404 复核记录不存在');
  mgState.reviews.splice(idx, 1);
}

export interface ApprovalCreateCmd {
  modelCode: string;
  reason: string;
  applicant: string;
  approverDept: string;
}

export function approvalCreate(cmd: ApprovalCreateCmd): OfflineApproval {
  const model = mgState.models.find(m => m.code === cmd.modelCode);
  if (!model) throw new Error('AUD-MG-404 模型记录不存在');
  if (!cmd.reason.trim()) throw new Error('AUD-MG-400 下线/停用原因必填');
  if (!cmd.applicant.trim()) throw new Error('AUD-MG-400 申请人必填');
  const item: OfflineApproval = {
    id: `apr-${Date.now()}`,
    modelCode: model.code,
    modelName: model.name,
    reason: cmd.reason.trim(),
    applicant: cmd.applicant.trim(),
    approverDept: cmd.approverDept.trim() || '风险管控部 / 信息化管理部',
    status: 'PENDING',
    createdAt: todayText(),
    note: ''
  };
  mgState.approvals.unshift(item);
  return { ...item };
}

/** 仅待审批申请可撤回（删除）；已审批记录作为治理留痕保留 */
export function approvalWithdraw(id: string): void {
  const idx = mgState.approvals.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-MG-404 审批记录不存在');
  if (mgState.approvals[idx].status !== 'PENDING') {
    throw new Error('AUD-MG-409 已审批记录不可删除，须保留审计留痕');
  }
  mgState.approvals.splice(idx, 1);
}
