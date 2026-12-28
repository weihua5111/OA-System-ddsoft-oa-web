/**
 * 20261225-chenweihua：W22 审计知识图谱 / 案例库 / 法规库 / 贡献激励演示内存库（reactive）。
 * 覆盖：制度—风险—控制—审计程序—问题—法规六类节点与关系；案例收藏与新增；法规引用计数；
 * 贡献记录审核与排行榜。演示态操作实时改写本内存库，resetTalentKnowledgeDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与映射 ----------------

export type GraphNodeType = 'INSTITUTION' | 'RISK' | 'CONTROL' | 'PROCEDURE' | 'ISSUE' | 'LAW';
export type LawLevel = 'LAW' | 'REGULATION' | 'RULE' | 'INTERNAL';
export type LawStatus = 'ACTIVE' | 'REVISED' | 'OBSOLETE';
export type ContribType = 'CASE' | 'LAW_NOTE' | 'MODEL' | 'METHOD';
export type ContribStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export const GRAPH_TYPE_MAP: Record<GraphNodeType, string> = {
  INSTITUTION: '制度',
  RISK: '风险',
  CONTROL: '控制',
  PROCEDURE: '审计程序',
  ISSUE: '问题',
  LAW: '法规'
};

export const LAW_LEVEL_MAP: Record<LawLevel, string> = {
  LAW: '法律',
  REGULATION: '行政法规',
  RULE: '部门规章',
  INTERNAL: '内部制度'
};
export const LAW_LEVEL_OPTIONS = Object.entries(LAW_LEVEL_MAP).map(([value, label]) => ({ label, value }));

export const LAW_STATUS_MAP: Record<LawStatus, string> = {
  ACTIVE: '现行有效',
  REVISED: '已修订',
  OBSOLETE: '已废止'
};

export const CONTRIB_TYPE_MAP: Record<ContribType, string> = {
  CASE: '案例',
  LAW_NOTE: '法规解读',
  MODEL: '模型',
  METHOD: '方法'
};
export const CONTRIB_TYPE_OPTIONS = Object.entries(CONTRIB_TYPE_MAP).map(([value, label]) => ({ label, value }));

export const CONTRIB_STATUS_MAP: Record<ContribStatus, string> = {
  PENDING: '待审核',
  APPROVED: '已通过',
  REJECTED: '已驳回'
};

// ---------------- 实体类型 ----------------

export interface GraphRecord {
  label: string;
  route: string;
}

export interface GraphNode {
  id: string;
  type: GraphNodeType;
  label: string;
  attrs: Record<string, string>;
  related: string[];
  records: GraphRecord[];
}

export interface GraphEdge {
  from: string;
  to: string;
  label: string;
}

export interface AuditCase {
  id: string;
  code: string;
  name: string;
  field: string;
  issueType: string;
  amountWan: number;
  year: number;
  favorite: boolean;
  background: string;
  approach: string;
  discovery: string;
  result: string;
  lesson: string;
}

export interface LawArticle {
  title: string;
  content: string;
}

export interface Law {
  id: string;
  code: string;
  name: string;
  agency: string;
  level: LawLevel;
  publishDate: string;
  status: LawStatus;
  citeCount: number;
  articles: LawArticle[];
  auditItems: string[];
}

export interface ContribRecord {
  id: string;
  code: string;
  contributor: string;
  dept: string;
  type: ContribType;
  title: string;
  points: number;
  status: ContribStatus;
  createdAt: string;
}

export interface LeaderboardRow {
  person: string;
  dept: string;
  score: number;
  adopted: number;
}

// ---------------- 状态与播种 ----------------

export const talentKnowledgeState = reactive({
  nodes: [] as GraphNode[],
  edges: [] as GraphEdge[],
  cases: [] as AuditCase[],
  laws: [] as Law[],
  contribs: [] as ContribRecord[]
});

function seedGraph(): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [
    {
      id: 'G-INST-01',
      type: 'INSTITUTION',
      label: '集团资金活动内部控制指引',
      attrs: { 编号: 'ZD-ZJ-2026-03', 发布部门: '财务中心', 适用范围: '全集团资金收付环节' },
      related: ['G-RISK-01', 'G-LAW-01'],
      records: [{ label: '查看制度库', route: '/audit/std/handbook' }]
    },
    {
      id: 'G-INST-02',
      type: 'INSTITUTION',
      label: '采购与付款管理办法',
      attrs: { 编号: 'ZD-CG-2026-07', 发布部门: '采购管理部', 适用范围: '供应商选择与付款审批' },
      related: ['G-RISK-02', 'G-ISS-02'],
      records: [{ label: '查看制度库', route: '/audit/std/handbook' }]
    },
    {
      id: 'G-RISK-01',
      type: 'RISK',
      label: '资金支付审批越权风险',
      attrs: { 风险类别: '财务风险', 等级: '高', 责任部门: '财务中心' },
      related: ['G-INST-01', 'G-CTRL-01', 'G-RISK-02'],
      records: [{ label: '进入风险库', route: '/audit/risk/list' }]
    },
    {
      id: 'G-RISK-02',
      type: 'RISK',
      label: '供应商选择不透明风险',
      attrs: { 风险类别: '合规风险', 等级: '中', 责任部门: '采购管理部' },
      related: ['G-INST-02', 'G-CTRL-02', 'G-RISK-01'],
      records: [{ label: '进入风险库', route: '/audit/risk/list' }]
    },
    {
      id: 'G-CTRL-01',
      type: 'CONTROL',
      label: '支付分级授权与复核控制',
      attrs: { 控制方式: '人工+系统', 频率: '逐笔', 责任人: '资金结算岗' },
      related: ['G-RISK-01', 'G-PROC-01', 'G-CTRL-02'],
      records: [{ label: '进入控制库', route: '/audit/control/list' }]
    },
    {
      id: 'G-CTRL-02',
      type: 'CONTROL',
      label: '供应商准入与比价留痕控制',
      attrs: { 控制方式: '系统留痕', 频率: '逐户', 责任人: '采购管理岗' },
      related: ['G-RISK-02', 'G-PROC-02', 'G-CTRL-01'],
      records: [{ label: '进入控制库', route: '/audit/control/list' }]
    },
    {
      id: 'G-PROC-01',
      type: 'PROCEDURE',
      label: '资金循环穿行测试程序',
      attrs: { 适用循环: '资金收付', 程序类型: '穿行测试', 底稿编号: 'WP-FUND-01' },
      related: ['G-CTRL-01', 'G-ISS-01', 'G-LAW-02'],
      records: [{ label: '查看控制测试', route: '/audit/test/execute' }]
    },
    {
      id: 'G-PROC-02',
      type: 'PROCEDURE',
      label: '采购循环审计抽样程序',
      attrs: { 适用循环: '采购付款', 程序类型: '控制测试+抽样', 底稿编号: 'WP-PUR-02' },
      related: ['G-CTRL-02', 'G-ISS-02'],
      records: [{ label: '查看控制测试', route: '/audit/test/execute' }]
    },
    {
      id: 'G-ISS-01',
      type: 'ISSUE',
      label: '非工作日支付未履行额外复核',
      attrs: { 问题等级: '一般缺陷', 发现年度: '2026', 整改状态: '已整改' },
      related: ['G-PROC-01', 'G-LAW-01'],
      records: [{ label: '进入缺陷台账', route: '/audit/deficiency/list' }]
    },
    {
      id: 'G-ISS-02',
      type: 'ISSUE',
      label: '单一来源采购依据材料不足',
      attrs: { 问题等级: '重要缺陷', 发现年度: '2026', 整改状态: '整改中' },
      related: ['G-PROC-02', 'G-INST-02'],
      records: [{ label: '进入缺陷台账', route: '/audit/deficiency/list' }]
    },
    {
      id: 'G-LAW-01',
      type: 'LAW',
      label: '企业内部控制基本规范',
      attrs: { 层级: '部门规章', 发布机关: '财政部等五部委', 效力状态: '现行有效' },
      related: ['G-INST-01', 'G-ISS-01'],
      records: [{ label: '进入法规库', route: '/audit/knowledge/law' }]
    },
    {
      id: 'G-LAW-02',
      type: 'LAW',
      label: '集团内部审计章程',
      attrs: { 层级: '内部制度', 发布机关: '集团审计与风险委员会', 效力状态: '现行有效' },
      related: ['G-PROC-01'],
      records: [{ label: '进入法规库', route: '/audit/knowledge/law' }]
    }
  ];
  const edges: GraphEdge[] = [
    { from: 'G-INST-01', to: 'G-RISK-01', label: '管控事项' },
    { from: 'G-RISK-01', to: 'G-CTRL-01', label: '对应控制' },
    { from: 'G-CTRL-01', to: 'G-PROC-01', label: '审计程序' },
    { from: 'G-PROC-01', to: 'G-ISS-01', label: '发现问题' },
    { from: 'G-LAW-01', to: 'G-INST-01', label: '制度依据' },
    { from: 'G-INST-02', to: 'G-RISK-02', label: '管控事项' },
    { from: 'G-RISK-02', to: 'G-CTRL-02', label: '对应控制' },
    { from: 'G-CTRL-02', to: 'G-PROC-02', label: '审计程序' },
    { from: 'G-PROC-02', to: 'G-ISS-02', label: '发现问题' },
    { from: 'G-LAW-02', to: 'G-PROC-01', label: '审计依据' },
    { from: 'G-RISK-01', to: 'G-RISK-02', label: '并列风险' },
    { from: 'G-CTRL-01', to: 'G-CTRL-02', label: '并列控制' },
    { from: 'G-ISS-01', to: 'G-LAW-01', label: '对照规范' },
    { from: 'G-ISS-02', to: 'G-INST-02', label: '违反制度' }
  ];
  return { nodes, edges };
}

function seedCases(): AuditCase[] {
  return [
    {
      id: 'CASE-2026-01',
      code: 'CASE-2026-01',
      name: '非工作日大额支付缺额外复核的资金专项案例',
      field: '财务审计',
      issueType: '资金审批控制',
      amountWan: 1280,
      year: 2026,
      favorite: true,
      background:
        '本部及三家区域公司 2025 年资金支付规模较大，审计组在资金专项审计中重点关注非工作日、大额与异常频次支付。',
      approach: '调取全年支付流水，筛出非工作日支付与超过岗位权限额度的单据，穿行核对审批链、复核记录与银企直联指令。',
      discovery: '发现 17 笔非工作日支付未履行额外复核，其中 3 笔审批人权限额度不足，涉及金额合计约 1280 万元。',
      result: '相关支付已补充复核说明，资金系统增加非工作日支付强制二级复核节点，岗位职责重新梳理。',
      lesson: '资金控制不仅要看事后单据完整性，更要在系统权限与节点设置上固化分级授权，避免人工补手续。'
    },
    {
      id: 'CASE-2026-02',
      code: 'CASE-2026-02',
      name: '单一来源采购依据材料不足的采购合规案例',
      field: '采购与供应链审计',
      issueType: '招标采购合规',
      amountWan: 860,
      year: 2026,
      favorite: false,
      background: '年度采购项目中部分物资与服务采用单一来源方式，审计组抽查采购方式选择依据与比价留痕情况。',
      approach:
        '对照采购管理办法，核查单一来源审批记录、市场询价资料、专家论证意见与合同定价依据，比对同类供应商报价。',
      discovery: '6 个单一来源项目缺少市场比价记录，2 个项目论证材料不完整，涉及合同金额约 860 万元。',
      result: '采购部门补充询价与论证材料，完善单一来源审批要件清单，后续同类项目纳入供应商年度评价。',
      lesson: '采购合规核查要把方式选择依据前置留痕作为重点，防止事后补签说明替代事前论证。'
    },
    {
      id: 'CASE-2026-03',
      code: 'CASE-2026-03',
      name: '费用报销连号发票与凑整报销识别案例',
      field: '财务审计',
      issueType: '费用报销异常',
      amountWan: 96,
      year: 2026,
      favorite: true,
      background: '费用报销笔数多、商户分散，常规抽样难以覆盖高频异常，审计组依托报销数据构建异常识别规则。',
      approach: '按连号发票、凑整金额、同一商户高频报销、跨期报销等规则跑数，输出线索后逐笔核查报销事由、附件与审批。',
      discovery: '识别异常线索 47 条，复核确认问题 9 项，涉及不合规报销金额约 96 万元，含重复报销与票据要素不全。',
      result: '相关人员退回不合规款项，报销系统增加票据查重与商户频次预警，报销人承诺纳入年度绩效评价。',
      lesson: '数字化规则先出线索、人工复核定性，异常线索要留存取数口径与规则版本，保证可追溯。'
    },
    {
      id: 'CASE-2026-04',
      code: 'CASE-2026-04',
      name: '离职人员系统账号回收不及时的 IT 审计案例',
      field: '信息系统审计',
      issueType: '权限管理',
      amountWan: 0,
      year: 2026,
      favorite: false,
      background: '人员流动与岗位调整较为频繁，审计组核查 HR 异动台账与各业务系统账号权限的联动回收情况。',
      approach: '比对离职、转岗人员清单与系统账号清单，核查账号停用时间、权限变更记录与共享账号使用情况。',
      discovery: '12 名离职人员账号未及时停用，5 个转岗人员权限未按新岗位调整，存在越权访问风险。',
      result: '信息化部门冻结残留账号，建立 HR 与系统权限月度对账台账，离职账号到期自动禁用。',
      lesson: '权限审计要关注账号生命周期全流程，转岗权限与离职账号回收同等重要，不能只查在职人员。'
    },
    {
      id: 'CASE-2026-05',
      code: 'CASE-2026-05',
      name: '工程结算高估冒算与签证复核案例',
      field: '工程审计',
      issueType: '造价结算',
      amountWan: 2140,
      year: 2025,
      favorite: false,
      background: '某基建项目竣工结算报审金额较高，审计组结合现场测量、定额套用与签证资料开展结算复核。',
      approach: '核对施工图、竣工图、现场签证与变更通知，复核工程量计算与定额套用，比对材料价格与取费标准。',
      discovery: '发现工程量多计、定额高套与签证依据不足等问题，报审结算中可核减金额约 2140 万元。',
      result: '施工单位调整结算报价，建设单位完善签证事前审批与现场影像留存，结算复核要点形成清单。',
      lesson: '工程结算审计必须深入现场取证，签证与变更资料相互印证，定额套用争议要留存复核依据。'
    },
    {
      id: 'CASE-2026-06',
      code: 'CASE-2026-06',
      name: '区域收入确认与长账龄应收款风险案例',
      field: '财务审计',
      issueType: '收入与回款',
      amountWan: 3560,
      year: 2026,
      favorite: false,
      background: '区域公司收入规模增长较快，审计组关注收入确认政策执行、回款账龄与函证差异情况。',
      approach: '抽查大额合同与发货签收记录，核对收入确认时点，分析应收款账龄，对长账龄客户执行函证与走访。',
      discovery: '部分收入确认时点与签收单据存在跨期，长账龄应收款回收进展滞后，涉及应收余额约 3560 万元。',
      result: '营销中心补充回款计划与对账确认，财务调整跨期收入确认，回款情况纳入区域考核跟踪。',
      lesson: '收入审计要把合同、发货、签收与回款串成证据链，长账龄款项需结合客户经营状况判断减值风险。'
    },
    {
      id: 'CASE-2026-07',
      code: 'CASE-2026-07',
      name: '对外投资投后跟踪与评估报告滞后案例',
      field: '投资审计',
      issueType: '投后管理',
      amountWan: 5200,
      year: 2026,
      favorite: false,
      background: '集团对外投资项目较多，审计组评估被投企业经营跟踪、投后评估报告提交与风险预警机制。',
      approach: '梳理投后管理制度要求，核对评估报告提交时效、经营数据采集与重大事项报告记录，访谈投后管理人员。',
      discovery:
        '部分被投企业评估报告提交滞后，经营数据跟踪不连续，2 家被投企业经营下滑未及时预警，涉及投资金额约 5200 万元。',
      result: '完善投后跟踪节奏与预警阈值，明确评估报告提交时限，重大经营变化纳入季度报告。',
      lesson: '投后审计不能只看投资决策环节，经营跟踪连续性与风险预警机制是投后管理的关键控制点。'
    },
    {
      id: 'CASE-2026-08',
      code: 'CASE-2026-08',
      name: '银行对账差异调节不及时的资金管理案例',
      field: '财务审计',
      issueType: '资金对账',
      amountWan: 430,
      year: 2025,
      favorite: false,
      background: '银行账户与企业账面存在未达账项，审计组核查对账频率、差异调节表编制与跟踪处理情况。',
      approach: '调取银行对账单、余额调节表与账务记录，核查未达账项形成原因、挂账时长与后续处理结果。',
      discovery: '部分未达账项长期挂账未处理，调节表复核签字不完整，涉及待清理差异约 430 万元。',
      result: '财务逐笔清理长期挂账未达项，明确对账复核时限与责任人，差异调节表纳入月度复核。',
      lesson: '对账控制要盯住未达账项的后续处理，长期挂账事项是资金风险与差错的重点线索。'
    },
    {
      id: 'CASE-2026-09',
      code: 'CASE-2026-09',
      name: '关联交易定价公允性核查案例',
      field: '合规审计',
      issueType: '关联交易',
      amountWan: 1750,
      year: 2026,
      favorite: true,
      background: '集团与关联方存在采购、销售与服务往来，审计组核查关联方识别、定价依据与披露完整性。',
      approach: '梳理关联方清单，比对关联交易价格与市场独立第三方价格，核查合同条款、结算方式与审批记录。',
      discovery: '部分关联交易定价缺少市场比价依据，关联关系识别不完整，涉及交易金额约 1750 万元。',
      result: '补充关联方清单与定价比价资料，完善关联交易审批与披露流程，定价依据纳入年度合规检查。',
      lesson: '关联交易核查先做关联方识别，定价公允性要取得独立市场价格参照，防止交易安排偏离公允区间。'
    },
    {
      id: 'CASE-2026-10',
      code: 'CASE-2026-10',
      name: '合同到期与履约进度跟踪缺失的内控案例',
      field: '内控与制度审计',
      issueType: '合同管理',
      amountWan: 680,
      year: 2026,
      favorite: false,
      background: '服务类合同数量较多，审计组关注合同到期提醒、履约进度跟踪与验收付款衔接情况。',
      approach: '抽取服务类合同台账，核对合同期限、节点条款、履约验收记录与付款进度，检查到期续约预警情况。',
      discovery: '部分合同缺少履约节点跟踪，到期续约未提前预警，验收与付款衔接不清晰，涉及合同金额约 680 万元。',
      result: '合同台账增加到期提醒与履约状态字段，验收单作为付款前置条件，节点跟踪纳入部门月度检查。',
      lesson: '合同内控要把条款节点转化为可跟踪的履约状态，到期预警与验收付款联动控制缺一不可。'
    }
  ];
}

function seedLaws(): Law[] {
  return [
    {
      id: 'LAW-2026-01',
      code: 'LAW-2026-01',
      name: '中华人民共和国审计法',
      agency: '全国人民代表大会常务委员会',
      level: 'LAW',
      publishDate: '2021-10-23',
      status: 'ACTIVE',
      citeCount: 86,
      articles: [
        { title: '第二十八条', content: '审计机关依法对被审计单位贯彻落实国家重大经济政策措施情况进行审计监督。' },
        {
          title: '第三十一条',
          content:
            '审计机关有权要求被审计单位按照规定提供财政收支、财务收支及相关资料，被审计单位负责人对资料真实性负责。'
        },
        {
          title: '第三十八条',
          content:
            '审计机关进行审计时，有权检查被审计单位的会计凭证、会计账簿、财务会计报告和运用电子计算机管理财政收支、财务收支电子数据的系统。'
        }
      ],
      auditItems: ['审计权限确认', '资料提供义务核对', '电子数据系统检查授权']
    },
    {
      id: 'LAW-2026-02',
      code: 'LAW-2026-02',
      name: '企业内部控制基本规范',
      agency: '财政部、证监会、审计署、银保监会、证监会',
      level: 'RULE',
      publishDate: '2008-05-22',
      status: 'ACTIVE',
      citeCount: 124,
      articles: [
        {
          title: '第二十八条',
          content:
            '企业应当结合风险评估结果，通过手工控制与自动控制、预防性控制与发现性控制相结合的方法，运用相应控制措施将风险控制在可承受度之内。'
        },
        {
          title: '第三十一条',
          content:
            '企业应当建立信息与沟通制度，明确内部控制相关信息的收集、处理和传递程序，确保信息及时沟通，促进内部控制有效运行。'
        },
        {
          title: '第三十三条',
          content: '企业应当根据内部控制缺陷认定标准，对内部控制设计与运行情况进行日常监督和专项监督。'
        }
      ],
      auditItems: ['内控五要素评价', '控制措施有效性判断', '缺陷认定标准对照']
    },
    {
      id: 'LAW-2026-03',
      code: 'LAW-2026-03',
      name: '中华人民共和国会计法',
      agency: '全国人民代表大会常务委员会',
      level: 'LAW',
      publishDate: '2024-06-30',
      status: 'ACTIVE',
      citeCount: 58,
      articles: [
        {
          title: '第十四条',
          content: '会计凭证包括原始凭证和记账凭证，办理会计事项必须填制或者取得原始凭证并及时送交会计机构。'
        },
        {
          title: '第二十一条',
          content:
            '财务会计报告应当根据经过审核的会计账簿记录和有关资料编制，并符合法律、行政法规和国家统一的会计制度规定。'
        }
      ],
      auditItems: ['会计凭证合规性检查', '财务报告编制依据核对']
    },
    {
      id: 'LAW-2026-04',
      code: 'LAW-2026-04',
      name: '企业内部控制应用指引第 6 号——资金活动',
      agency: '财政部等五部委',
      level: 'RULE',
      publishDate: '2010-04-15',
      status: 'ACTIVE',
      citeCount: 71,
      articles: [
        {
          title: '第四条',
          content: '企业应当建立健全资金活动内部控制制度，明确筹资、投资、营运等环节的职责权限和岗位分离要求。'
        },
        {
          title: '第十二条',
          content:
            '企业应当严格按照授权批准权限办理资金支付，不得超越权限审批；大额资金支付应当实行集体决策或者联签制度。'
        }
      ],
      auditItems: ['资金支付授权核对', '大额支付集体决策检查', '不相容岗位分离核查']
    },
    {
      id: 'LAW-2026-05',
      code: 'LAW-2026-05',
      name: '企业内部控制应用指引第 7 号——采购业务',
      agency: '财政部等五部委',
      level: 'RULE',
      publishDate: '2010-04-15',
      status: 'ACTIVE',
      citeCount: 64,
      articles: [
        {
          title: '第五条',
          content:
            '企业应当建立采购业务岗位责任制，明确相关部门和岗位的职责权限，确保采购需求、供应商选择、合同签订等不相容岗位相互分离。'
        },
        {
          title: '第十一条',
          content: '企业应当建立供应商评估和准入制度，确定合格供应商清单，并对供应商供货情况进行持续评估。'
        }
      ],
      auditItems: ['采购不相容岗位分离检查', '供应商准入与评价核查', '采购方式选择合规核对']
    },
    {
      id: 'LAW-2026-06',
      code: 'LAW-2026-06',
      name: '中华人民共和国招标投标法',
      agency: '全国人民代表大会常务委员会',
      level: 'LAW',
      publishDate: '2017-12-27',
      status: 'REVISED',
      citeCount: 49,
      articles: [
        {
          title: '第三条',
          content:
            '在中华人民共和国境内进行下列工程建设项目包括项目的勘察、设计、施工、监理以及与工程建设有关的重要设备、材料等采购，必须进行招标。'
        },
        {
          title: '第十八条',
          content:
            '招标人可以根据招标项目本身的要求，在招标公告或者投标邀请书中要求潜在投标人提供有关资质证明文件和业绩情况。'
        }
      ],
      auditItems: ['招标范围判定', '投标人资质与业绩核查', '招标方式合规性检查']
    },
    {
      id: 'LAW-2026-07',
      code: 'LAW-2026-07',
      name: '集团内部审计章程（2026 版）',
      agency: '集团审计与风险委员会',
      level: 'INTERNAL',
      publishDate: '2026-01-10',
      status: 'ACTIVE',
      citeCount: 37,
      articles: [
        {
          title: '第五条',
          content:
            '内部审计部门对集团及所属单位财务收支、经济活动、内部控制和风险管理的真实性、合法性、效益性进行监督和评价。'
        },
        {
          title: '第十二条',
          content:
            '审计人员获取审计证据应当具备充分性、相关性和可靠性，审计工作底稿应当记录审计程序、发现问题和判断依据。'
        },
        {
          title: '第十八条',
          content: '被审计单位应当在规定期限内完成审计问题整改，并提交整改证据；审计部门对整改情况进行复验销号。'
        }
      ],
      auditItems: ['审计范围确认', '底稿与证据标准核对', '整改闭环复验跟踪']
    },
    {
      id: 'LAW-2026-08',
      code: 'LAW-2026-08',
      name: '集团资金集中管理办法',
      agency: '集团财务中心',
      level: 'INTERNAL',
      publishDate: '2025-09-18',
      status: 'ACTIVE',
      citeCount: 28,
      articles: [
        {
          title: '第八条',
          content: '所属单位银行账户开立、变更和撤销应当报集团财务中心备案，账户资金纳入集团统一监控。'
        },
        {
          title: '第十五条',
          content: '非工作日支付、大额支付和异常频次支付应当设置额外复核环节，支付指令与复核记录留痕可追溯。'
        }
      ],
      auditItems: ['账户备案与监控检查', '非工作日支付复核核对', '支付留痕完整性核查']
    },
    {
      id: 'LAW-2026-09',
      code: 'LAW-2026-09',
      name: '集团合同管理办法（修订版）',
      agency: '集团法务与合规部',
      level: 'INTERNAL',
      publishDate: '2024-12-05',
      status: 'REVISED',
      citeCount: 22,
      articles: [
        { title: '第十条', content: '合同履行部门应当跟踪合同节点执行情况，发现履约偏差及时报告并采取补救措施。' },
        { title: '第二十二条', content: '合同验收合格后方可办理结算付款，验收记录作为付款申请的必备附件。' }
      ],
      auditItems: ['合同履约节点跟踪检查', '验收与付款衔接核对']
    },
    {
      id: 'LAW-2026-10',
      code: 'LAW-2026-10',
      name: '企业财务会计报告条例',
      agency: '国务院',
      level: 'REGULATION',
      publishDate: '2000-06-21',
      status: 'OBSOLETE',
      citeCount: 6,
      articles: [
        { title: '第九条', content: '企业应当按照国家统一的会计制度规定编制年度、半年度、季度和月度财务会计报告。' }
      ],
      auditItems: ['历史财务报告编制口径参照（现行口径以新制度为准）']
    }
  ];
}

function seedContribs(): ContribRecord[] {
  return [
    {
      id: 'CTR-2026-01',
      code: 'CTR-2026-01',
      contributor: '陈静怡',
      dept: '审计一部',
      type: 'CASE',
      title: '非工作日大额支付缺额外复核的资金专项案例',
      points: 20,
      status: 'APPROVED',
      createdAt: '2026-03-18 10:20:00'
    },
    {
      id: 'CTR-2026-02',
      code: 'CTR-2026-02',
      contributor: '黄子涵',
      dept: '审计一部',
      type: 'MODEL',
      title: '费用报销异常识别规则模型（连号发票 / 凑整报销）',
      points: 25,
      status: 'APPROVED',
      createdAt: '2026-04-09 14:05:00'
    },
    {
      id: 'CTR-2026-03',
      code: 'CTR-2026-03',
      contributor: '王雅琴',
      dept: '审计二部',
      type: 'CASE',
      title: '单一来源采购依据材料不足的采购合规案例',
      points: 18,
      status: 'APPROVED',
      createdAt: '2026-05-12 09:40:00'
    },
    {
      id: 'CTR-2026-04',
      code: 'CTR-2026-04',
      contributor: '赵鹏飞',
      dept: '审计二部',
      type: 'METHOD',
      title: '信息系统账号权限生命周期核查操作方法',
      points: 15,
      status: 'APPROVED',
      createdAt: '2026-06-21 16:30:00'
    },
    {
      id: 'CTR-2026-05',
      code: 'CTR-2026-05',
      contributor: '李建国',
      dept: '审计一部',
      type: 'CASE',
      title: '工程结算高估冒算与签证复核典型案例',
      points: 22,
      status: 'APPROVED',
      createdAt: '2026-07-15 11:10:00'
    },
    {
      id: 'CTR-2026-06',
      code: 'CTR-2026-06',
      contributor: '周晓梅',
      dept: '审计三部',
      type: 'LAW_NOTE',
      title: '《企业内部控制基本规范》五要素要点解读与对照清单',
      points: 16,
      status: 'APPROVED',
      createdAt: '2026-08-08 13:55:00'
    },
    {
      id: 'CTR-2026-07',
      code: 'CTR-2026-07',
      contributor: '郑丽华',
      dept: '审计二部',
      type: 'METHOD',
      title: '收入确认与长账龄应收款函证走访核查方法',
      points: 14,
      status: 'APPROVED',
      createdAt: '2026-09-17 15:25:00'
    },
    {
      id: 'CTR-2026-08',
      code: 'CTR-2026-08',
      contributor: '刘思远',
      dept: '审计三部',
      type: 'CASE',
      title: '对外投资投后跟踪与评估报告滞后案例',
      points: 18,
      status: 'PENDING',
      createdAt: '2026-11-26 10:48:00'
    },
    {
      id: 'CTR-2026-09',
      code: 'CTR-2026-09',
      contributor: '孙浩宇',
      dept: '审计三部',
      type: 'LAW_NOTE',
      title: '招标投标法适用范围与供应商资质核查要点笔记',
      points: 10,
      status: 'PENDING',
      createdAt: '2026-12-09 09:12:00'
    },
    {
      id: 'CTR-2026-10',
      code: 'CTR-2026-10',
      contributor: '吴国栋',
      dept: '审计一部',
      type: 'METHOD',
      title: '银行对账长期未达账项清理复核步骤',
      points: 12,
      status: 'REJECTED',
      createdAt: '2026-10-30 17:02:00'
    }
  ];
}

export function resetTalentKnowledgeDemo(): void {
  const graph = seedGraph();
  talentKnowledgeState.nodes = graph.nodes;
  talentKnowledgeState.edges = graph.edges;
  talentKnowledgeState.cases = seedCases();
  talentKnowledgeState.laws = seedLaws();
  talentKnowledgeState.contribs = seedContribs();
}

resetTalentKnowledgeDemo();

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

let seq = 7000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 知识图谱 ----------------

export function graphEntities(): { nodes: GraphNode[]; edges: GraphEdge[] } {
  return JSON.parse(JSON.stringify({ nodes: talentKnowledgeState.nodes, edges: talentKnowledgeState.edges })) as {
    nodes: GraphNode[];
    edges: GraphEdge[];
  };
}

export function graphNode(id: string): GraphNode {
  const n = talentKnowledgeState.nodes.find(x => x.id === id);
  if (!n) throw new Error('AUD-GRAPH-404 图谱节点不存在');
  return JSON.parse(JSON.stringify(n)) as GraphNode;
}

export function graphLocate(keyword: string): string | null {
  const text = kw(keyword);
  if (!text) return null;
  const hit = talentKnowledgeState.nodes.find(
    n => kw(n.label).includes(text) || Object.values(n.attrs).some(v => kw(v).includes(text))
  );
  return hit ? hit.id : null;
}

export interface GraphNodeCmd {
  id?: string;
  type: GraphNodeType;
  label: string;
  attrs?: Record<string, string>;
}

export function graphNodeSave(cmd: GraphNodeCmd): string {
  const label = (cmd.label || '').trim();
  if (!label) throw new Error('AUD-GRAPH-400 节点名称不能为空');
  if (!cmd.type) throw new Error('AUD-GRAPH-400 请选择节点类型');
  if (cmd.id) {
    const n = talentKnowledgeState.nodes.find(x => x.id === cmd.id);
    if (!n) throw new Error('AUD-GRAPH-404 图谱节点不存在');
    n.type = cmd.type;
    n.label = label;
    n.attrs = cmd.attrs || {};
    return n.id;
  }
  const id = uid(`G-${cmd.type}`);
  talentKnowledgeState.nodes.push({
    id,
    type: cmd.type,
    label,
    attrs: cmd.attrs || {},
    related: [],
    records: []
  });
  return id;
}

export function graphNodeRemove(id: string): void {
  const idx = talentKnowledgeState.nodes.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-GRAPH-404 图谱节点不存在');
  talentKnowledgeState.nodes.splice(idx, 1);
  talentKnowledgeState.edges = talentKnowledgeState.edges.filter(e => e.from !== id && e.to !== id);
  talentKnowledgeState.nodes.forEach(n => {
    n.related = n.related.filter(r => r !== id);
  });
}

export function graphEdgeSave(cmd: { from: string; to: string; label: string }): void {
  if (!cmd.from || !cmd.to) throw new Error('AUD-GRAPH-400 请选择起止节点');
  if (cmd.from === cmd.to) throw new Error('AUD-GRAPH-400 起止节点不能相同');
  const from = talentKnowledgeState.nodes.find(n => n.id === cmd.from);
  const to = talentKnowledgeState.nodes.find(n => n.id === cmd.to);
  if (!from || !to) throw new Error('AUD-GRAPH-404 关联节点不存在');
  const label = cmd.label?.trim() || '关联';
  const exists = talentKnowledgeState.edges.some(e => e.from === cmd.from && e.to === cmd.to && e.label === label);
  if (exists) throw new Error('AUD-GRAPH-409 相同关系已存在');
  talentKnowledgeState.edges.push({ from: cmd.from, to: cmd.to, label });
  if (!from.related.includes(cmd.to)) from.related.push(cmd.to);
  if (!to.related.includes(cmd.from)) to.related.push(cmd.from);
}

export function graphEdgeRemove(from: string, to: string, label: string): void {
  const idx = talentKnowledgeState.edges.findIndex(e => e.from === from && e.to === to && e.label === label);
  if (idx < 0) throw new Error('AUD-GRAPH-404 关系连线不存在');
  talentKnowledgeState.edges.splice(idx, 1);
  // 仅当两节点间已无任何连线时才移除 related 引用
  const stillLinked = talentKnowledgeState.edges.some(
    e => (e.from === from && e.to === to) || (e.from === to && e.to === from)
  );
  if (!stillLinked) {
    const a = talentKnowledgeState.nodes.find(n => n.id === from);
    const b = talentKnowledgeState.nodes.find(n => n.id === to);
    if (a) a.related = a.related.filter(r => r !== to);
    if (b) b.related = b.related.filter(r => r !== from);
  }
}

export function graphRecordSave(nodeId: string, record: GraphRecord, index?: number): void {
  const n = talentKnowledgeState.nodes.find(x => x.id === nodeId);
  if (!n) throw new Error('AUD-GRAPH-404 图谱节点不存在');
  if (!record.label?.trim() || !record.route?.trim()) throw new Error('AUD-GRAPH-400 关联记录名称与路由不能为空');
  const payload = { label: record.label.trim(), route: record.route.trim() };
  if (typeof index === 'number' && index >= 0 && index < n.records.length) {
    n.records[index] = payload;
  } else {
    n.records.push(payload);
  }
}

export function graphRecordRemove(nodeId: string, index: number): void {
  const n = talentKnowledgeState.nodes.find(x => x.id === nodeId);
  if (!n) throw new Error('AUD-GRAPH-404 图谱节点不存在');
  if (index < 0 || index >= n.records.length) throw new Error('AUD-GRAPH-404 关联记录不存在');
  n.records.splice(index, 1);
}

// ---------------- 案例库 ----------------

export function caseFields(): string[] {
  return [...new Set(talentKnowledgeState.cases.map(c => c.field))];
}

export function caseIssueTypes(): string[] {
  return [...new Set(talentKnowledgeState.cases.map(c => c.issueType))];
}

export function caseYears(): number[] {
  return [...new Set(talentKnowledgeState.cases.map(c => c.year))].sort((a, b) => b - a);
}

export function casePage(query: {
  field?: string | null;
  year?: number | null;
  issueType?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditCase> {
  const text = kw(query.keyword);
  const list = talentKnowledgeState.cases.filter(c => {
    if (query.field && c.field !== query.field) return false;
    if (query.year && Number(c.year) !== Number(query.year)) return false;
    if (query.issueType && c.issueType !== query.issueType) return false;
    if (text) {
      const hit = [c.name, c.code, c.field, c.issueType, c.background].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function caseGet(id: string): AuditCase {
  const c = talentKnowledgeState.cases.find(x => x.id === id);
  if (!c) throw new Error('AUD-CASE-404 案例不存在');
  return JSON.parse(JSON.stringify(c)) as AuditCase;
}

export function caseCreate(cmd: {
  name: string;
  field: string;
  issueType: string;
  amountWan: number;
  background: string;
  approach: string;
  discovery: string;
  result: string;
  lesson: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CASE-400 案例名称不能为空');
  const id = uid('CASE-2026');
  const code = `CASE-2026-${String(talentKnowledgeState.cases.length + 1).padStart(2, '0')}`;
  talentKnowledgeState.cases.unshift({
    id,
    code,
    name,
    field: cmd.field?.trim() || '财务审计',
    issueType: cmd.issueType?.trim() || '综合事项',
    amountWan: Number(cmd.amountWan) || 0,
    year: dayjs().year(),
    favorite: false,
    background: cmd.background?.trim() || '',
    approach: cmd.approach?.trim() || '',
    discovery: cmd.discovery?.trim() || '',
    result: cmd.result?.trim() || '',
    lesson: cmd.lesson?.trim() || ''
  });
  return id;
}

export function caseToggleFavorite(id: string): boolean {
  const c = talentKnowledgeState.cases.find(x => x.id === id);
  if (!c) throw new Error('AUD-CASE-404 案例不存在');
  c.favorite = !c.favorite;
  return c.favorite;
}

type CaseCmd = {
  name: string;
  field: string;
  issueType: string;
  amountWan: number;
  year: number;
  background: string;
  approach: string;
  discovery: string;
  result: string;
  lesson: string;
};

function validateCaseCmd(cmd: CaseCmd): { name: string; amount: number; year: number } {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CASE-400 案例名称不能为空');
  const amount = Number(cmd.amountWan);
  if (Number.isNaN(amount) || amount < 0) throw new Error('AUD-CASE-400 涉及金额须为不小于 0 的数字');
  const year = Number(cmd.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100)
    throw new Error('AUD-CASE-400 案例年份须为 2000-2100 的整数');
  return { name, amount, year };
}

export function caseUpdate(id: string, cmd: CaseCmd): void {
  const c = talentKnowledgeState.cases.find(x => x.id === id);
  if (!c) throw new Error('AUD-CASE-404 案例不存在');
  const { name, amount, year } = validateCaseCmd(cmd);
  c.name = name;
  c.field = cmd.field?.trim() || c.field;
  c.issueType = cmd.issueType?.trim() || c.issueType;
  c.amountWan = amount;
  c.year = year;
  c.background = cmd.background?.trim() || '';
  c.approach = cmd.approach?.trim() || '';
  c.discovery = cmd.discovery?.trim() || '';
  c.result = cmd.result?.trim() || '';
  c.lesson = cmd.lesson?.trim() || '';
}

export function caseRemove(id: string): void {
  const idx = talentKnowledgeState.cases.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CASE-404 案例不存在');
  talentKnowledgeState.cases.splice(idx, 1);
}

// ---------------- 法规库 ----------------

export function lawPage(query: {
  level?: LawLevel | null;
  status?: LawStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Law> {
  const text = kw(query.keyword);
  const list = talentKnowledgeState.laws.filter(l => {
    if (query.level && l.level !== query.level) return false;
    if (query.status && l.status !== query.status) return false;
    if (text) {
      const hit = [l.name, l.code, l.agency, l.auditItems.join(' ')].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function lawGet(id: string): Law {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  return JSON.parse(JSON.stringify(l)) as Law;
}

export function lawCreate(cmd: {
  name: string;
  agency: string;
  level: LawLevel;
  publishDate: string;
  articles: LawArticle[];
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-LAW-400 法规名称不能为空');
  const id = uid('LAW-2026');
  const code = `LAW-2026-${String(talentKnowledgeState.laws.length + 1).padStart(2, '0')}`;
  talentKnowledgeState.laws.unshift({
    id,
    code,
    name,
    agency: cmd.agency?.trim() || '待补充',
    level: cmd.level || 'INTERNAL',
    publishDate: cmd.publishDate || dayjs().format('YYYY-MM-DD'),
    status: 'ACTIVE',
    citeCount: 0,
    articles: cmd.articles?.length ? cmd.articles : [{ title: '第一条', content: '条文内容待补充。' }],
    auditItems: []
  });
  return id;
}

export function lawCite(id: string): number {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  l.citeCount += 1;
  return l.citeCount;
}

export function lawUpdate(
  id: string,
  cmd: { name: string; agency: string; level: LawLevel; publishDate: string; status: LawStatus }
): void {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-LAW-400 法规名称不能为空');
  if (!cmd.publishDate) throw new Error('AUD-LAW-400 请选择发布日期');
  l.name = name;
  l.agency = cmd.agency?.trim() || '待补充';
  l.level = cmd.level;
  l.publishDate = cmd.publishDate;
  l.status = cmd.status;
}

export function lawRemove(id: string): void {
  const idx = talentKnowledgeState.laws.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-LAW-404 法规不存在');
  talentKnowledgeState.laws.splice(idx, 1);
}

export function lawStatusSet(id: string, status: LawStatus): void {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  if (!['ACTIVE', 'REVISED', 'OBSOLETE'].includes(status)) throw new Error('AUD-LAW-400 非法效力状态');
  l.status = status;
}

export function lawArticleSave(id: string, article: LawArticle, index?: number): void {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  if (!article.title?.trim() || !article.content?.trim()) throw new Error('AUD-LAW-400 条文标题与内容不能为空');
  const payload = { title: article.title.trim(), content: article.content.trim() };
  if (typeof index === 'number' && index >= 0 && index < l.articles.length) {
    l.articles[index] = payload;
  } else {
    l.articles.push(payload);
  }
}

export function lawArticleRemove(id: string, index: number): void {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  if (index < 0 || index >= l.articles.length) throw new Error('AUD-LAW-404 条文不存在');
  l.articles.splice(index, 1);
}

export function lawAuditItemSave(id: string, item: string, index?: number): void {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  const value = (item || '').trim();
  if (!value) throw new Error('AUD-LAW-400 审计事项不能为空');
  if (typeof index === 'number' && index >= 0 && index < l.auditItems.length) {
    l.auditItems[index] = value;
  } else if (!l.auditItems.includes(value)) {
    l.auditItems.push(value);
  }
}

export function lawAuditItemRemove(id: string, index: number): void {
  const l = talentKnowledgeState.laws.find(x => x.id === id);
  if (!l) throw new Error('AUD-LAW-404 法规不存在');
  if (index < 0 || index >= l.auditItems.length) throw new Error('AUD-LAW-404 审计事项不存在');
  l.auditItems.splice(index, 1);
}

// ---------------- 贡献激励 ----------------

export function contribLeaderboard(): LeaderboardRow[] {
  const map = new Map<string, LeaderboardRow>();
  talentKnowledgeState.contribs.forEach(c => {
    const row = map.get(c.contributor) || { person: c.contributor, dept: c.dept, score: 0, adopted: 0 };
    if (c.status === 'APPROVED') {
      row.score += c.points;
      row.adopted += 1;
    }
    map.set(c.contributor, row);
  });
  return [...map.values()].sort((a, b) => b.score - a.score || b.adopted - a.adopted);
}

export function contribPage(query: {
  type?: ContribType | null;
  status?: ContribStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ContribRecord> {
  const text = kw(query.keyword);
  const list = talentKnowledgeState.contribs.filter(c => {
    if (query.type && c.type !== query.type) return false;
    if (query.status && c.status !== query.status) return false;
    if (text) {
      const hit = [c.title, c.code, c.contributor, c.dept].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function contribApprove(id: string): void {
  const c = talentKnowledgeState.contribs.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTR-404 贡献记录不存在');
  if (c.status !== 'PENDING') throw new Error('AUD-CTR-409 仅待审核记录可通过');
  c.status = 'APPROVED';
}

export function contribReject(id: string): void {
  const c = talentKnowledgeState.contribs.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTR-404 贡献记录不存在');
  if (c.status !== 'PENDING') throw new Error('AUD-CTR-409 仅待审核记录可驳回');
  c.status = 'REJECTED';
}

export function contribRegister(cmd: {
  contributor: string;
  dept: string;
  type: ContribType;
  title: string;
  points: number;
}): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CTR-400 贡献标题不能为空');
  if (!cmd.contributor?.trim()) throw new Error('AUD-CTR-400 贡献人不能为空');
  const id = uid('CTR-2026');
  const code = `CTR-2026-${String(talentKnowledgeState.contribs.length + 1).padStart(2, '0')}`;
  talentKnowledgeState.contribs.unshift({
    id,
    code,
    contributor: cmd.contributor.trim(),
    dept: cmd.dept?.trim() || '审计一部',
    type: cmd.type || 'METHOD',
    title,
    points: Number(cmd.points) || 10,
    status: 'PENDING',
    createdAt: dayjs().format('YYYY-MM-DD HH:mm:ss')
  });
  return id;
}

export function contribUpdate(
  id: string,
  cmd: { contributor: string; dept: string; type: ContribType; title: string; points: number }
): void {
  const c = talentKnowledgeState.contribs.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTR-404 贡献记录不存在');
  if (c.status !== 'PENDING') throw new Error('AUD-CTR-409 仅待审核记录可编辑，已审核记录请先撤回');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CTR-400 贡献标题不能为空');
  if (!cmd.contributor?.trim()) throw new Error('AUD-CTR-400 贡献人不能为空');
  const points = Number(cmd.points);
  if (!Number.isInteger(points) || points < 1 || points > 100) throw new Error('AUD-CTR-400 积分须为 1-100 的整数');
  c.contributor = cmd.contributor.trim();
  c.dept = cmd.dept?.trim() || c.dept;
  c.type = cmd.type;
  c.title = title;
  c.points = points;
}

export function contribRemove(id: string): void {
  const idx = talentKnowledgeState.contribs.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CTR-404 贡献记录不存在');
  const c = talentKnowledgeState.contribs[idx];
  if (c.status === 'APPROVED') throw new Error('AUD-CTR-409 已通过记录已计入排行榜，不可删除；如需更正请先撤回审核');
  talentKnowledgeState.contribs.splice(idx, 1);
}

export function contribRevoke(id: string): void {
  const c = talentKnowledgeState.contribs.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTR-404 贡献记录不存在');
  if (c.status !== 'APPROVED') throw new Error('AUD-CTR-409 仅已通过记录可撤回');
  c.status = 'PENDING';
}

export function contribResubmit(id: string): void {
  const c = talentKnowledgeState.contribs.find(x => x.id === id);
  if (!c) throw new Error('AUD-CTR-404 贡献记录不存在');
  if (c.status !== 'REJECTED') throw new Error('AUD-CTR-409 仅已驳回记录可重新提交');
  c.status = 'PENDING';
}
