/**
 * 20261225-chenweihua：W17 智能体测试 / 智能文档处理 / 连接器 / 自动化治理演示内存库（reactive）。
 * 覆盖：智能体测试用例与执行结果、IDP 文档识别任务与字段置信度、连接器及同步日志、自动化资产台账与变更审批。
 * 演示态执行测试 / 重新识别 / 测试连接 / 同步 / 停用退役等操作实时改写本内存库，resetProcAiDemo() 复位。
 * 口径：超大型中央企业，组织 / 部门 / 责任人 / 日期为 2026 年真实感中文数据；编号 TST-2026-xx、IDP-2026-xx、CONN-2026-xx、GOV-2026-xx。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';

// ---------------- 类型定义 ----------------

export type AgentResult = 'PASS' | 'FAIL';

export interface AgentCase {
  id: string;
  agentName: string;
  caseName: string;
  input: string;
  expected: string;
  actual: string;
  result: AgentResult;
  durationMs: number;
  updatedAt: string;
  remark: string;
}

export type IdpStatus = 'DONE' | 'PENDING' | 'FAILED';
export type IdpDocType = '发票' | '合同' | '凭证' | '报告';

export interface IdpField {
  name: string;
  value: string;
  confidence: number;
}

export interface IdpDoc {
  id: string;
  fileName: string;
  docType: IdpDocType;
  fieldCount: number;
  accuracy: number;
  status: IdpStatus;
  ownerOrg: string;
  processedAt: string;
  fields: IdpField[];
}

export type ConnType = '数据库' | 'API' | '文件' | '消息队列';
export type ConnStatus = 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

export interface ConnLog {
  time: string;
  direction: string;
  status: '成功' | '失败' | '跳过';
  message: string;
}

export interface Connector {
  id: string;
  name: string;
  type: ConnType;
  targetSystem: string;
  status: ConnStatus;
  lastSync: string;
  owner: string;
  logs: ConnLog[];
}

export type GovAssetType = '机器人' | '编排' | '智能体' | '连接器';
export type GovRiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type GovStatus = 'ACTIVE' | 'DEPRECATED' | 'RETIRED';
export type ApprovalStatus = 'APPROVING' | 'APPROVED' | 'REJECTED';

export interface ChangeApproval {
  id: string;
  title: string;
  applicant: string;
  time: string;
  status: ApprovalStatus;
  remark: string;
}

export interface GovAsset {
  id: string;
  assetType: GovAssetType;
  code: string;
  name: string;
  riskLevel: GovRiskLevel;
  complianceScore: number;
  status: GovStatus;
  owner: string;
  updatedAt: string;
  approvals: ChangeApproval[];
}

export interface AgentQuery {
  agentName?: string | null;
  result?: string | null;
  keyword?: string;
}

export interface IdpQuery {
  docType?: string | null;
  status?: string | null;
  keyword?: string;
}

export interface ConnQuery {
  type?: string | null;
  status?: string | null;
  keyword?: string;
}

export interface GovQuery {
  assetType?: string | null;
  riskLevel?: string | null;
  keyword?: string;
}

// ---------------- 状态 ----------------

export const procAiState = reactive({
  agentCases: [] as AgentCase[],
  idpDocs: [] as IdpDoc[],
  connectors: [] as Connector[],
  assets: [] as GovAsset[]
});

// ---------------- 播种 / 复位 ----------------

export function resetProcAiDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

  procAiState.agentCases = clone([
    {
      id: 'TST-2026-01',
      agentName: '费用报销合规审查智能体',
      caseName: '差旅住宿标准超限判定',
      input: '北京出差住宿 3 晚，住宿费 4280 元，职级三级部门经理',
      expected: '超限提示：住宿单价超标准 30%，需补充审批说明',
      actual: '超限提示：住宿单价超标准 30%，需补充审批说明',
      result: 'PASS',
      durationMs: 1280,
      updatedAt: '2026-12-19 10:12',
      remark: '标准表与职级规则命中正确。'
    },
    {
      id: 'TST-2026-02',
      agentName: '费用报销合规审查智能体',
      caseName: '业务招待费连号发票识别',
      input: '报销发票 0031 至 0035 连号，合计 2600 元，招待外部客户',
      expected: '提示连号发票，核实是否拆分报销',
      actual: '提示连号发票，核实是否拆分报销',
      result: 'PASS',
      durationMs: 1140,
      updatedAt: '2026-12-19 10:14',
      remark: '连号区间识别准确。'
    },
    {
      id: 'TST-2026-03',
      agentName: '费用报销合规审查智能体',
      caseName: '票据类型与事由匹配校验',
      input: '培训会议费发票，事由为交通补贴，无会议通知附件',
      expected: '提示票据类型与事由不符，缺附件',
      actual: '提示票据类型与事由不符，缺附件',
      result: 'FAIL',
      durationMs: 1560,
      updatedAt: '2026-12-19 10:18',
      remark: '实际结论仅提示缺附件，未指出票据类型不符，规则需补全。'
    },
    {
      id: 'TST-2026-04',
      agentName: '采购合同风险审查智能体',
      caseName: '付款条款违约风险识别',
      input: '合同约定预付款 80%，验收后无尾款质保期',
      expected: '高风险：预付款比例过高且无质保约束',
      actual: '高风险：预付款比例过高且无质保约束',
      result: 'PASS',
      durationMs: 1820,
      updatedAt: '2026-12-19 11:05',
      remark: '付款条款风险命中正确。'
    },
    {
      id: 'TST-2026-05',
      agentName: '采购合同风险审查智能体',
      caseName: '管辖条款缺失审查',
      input: '合同争议解决仅约定协商，未约定管辖法院或仲裁',
      expected: '提示争议管辖条款缺失',
      actual: '提示争议管辖条款缺失',
      result: 'PASS',
      durationMs: 1690,
      updatedAt: '2026-12-19 11:08',
      remark: '条款完整性检查通过。'
    },
    {
      id: 'TST-2026-06',
      agentName: '采购合同风险审查智能体',
      caseName: '知识产权归属约定审查',
      input: '定制开发合同未约定交付成果知识产权归属',
      expected: '提示知识产权归属约定缺失',
      actual: '提示商业保密义务不足',
      result: 'FAIL',
      durationMs: 1740,
      updatedAt: '2026-12-19 11:12',
      remark: '风险点偏移，未命中知识产权归属条款。'
    },
    {
      id: 'TST-2026-07',
      agentName: '付款异常核查智能体',
      caseName: '收款账户与供应商主数据一致性核对',
      input: '付款收款账户名与供应商主数据一致，账号后四位 6621',
      expected: '账户一致，准予付款',
      actual: '账户一致，准予付款',
      result: 'PASS',
      durationMs: 980,
      updatedAt: '2026-12-19 14:22',
      remark: '账户一致性比对通过。'
    },
    {
      id: 'TST-2026-08',
      agentName: '付款异常核查智能体',
      caseName: '大额整数付款频次异常识别',
      input: '同一供应商 7 日内收到 3 笔整数 50 万元付款',
      expected: '提示大额整数付款频次异常，需核查合同依据',
      actual: '提示大额整数付款频次异常，需核查合同依据',
      result: 'PASS',
      durationMs: 1320,
      updatedAt: '2026-12-19 14:26',
      remark: '频次与金额特征命中正确。'
    },
    {
      id: 'TST-2026-09',
      agentName: '付款异常核查智能体',
      caseName: '关联方收款识别',
      input: '收款单位为供应商股东关联企业，主数据未登记关联关系',
      expected: '提示疑似关联方收款，补充关联关系核查',
      actual: '提示账户信息待补充',
      result: 'FAIL',
      durationMs: 1450,
      updatedAt: '2026-12-19 14:30',
      remark: '关联关系图谱未覆盖，结论偏浅。'
    },
    {
      id: 'TST-2026-10',
      agentName: '制度问答智能体',
      caseName: '差旅交通工具标准查询',
      input: '部门总监出差能否乘坐商务舱',
      expected: '标准内仅可经济舱，特殊情况需分管领导审批',
      actual: '标准内仅可经济舱，特殊情况需分管领导审批',
      result: 'PASS',
      durationMs: 860,
      updatedAt: '2026-12-19 15:02',
      remark: '制度条款引用准确。'
    },
    {
      id: 'TST-2026-11',
      agentName: '制度问答智能体',
      caseName: '费用报销附件要求问答',
      input: '招待外部客户报销需要哪些附件',
      expected: '发票、招待审批单、客户名单与事由说明',
      actual: '发票、招待审批单、客户名单与事由说明',
      result: 'PASS',
      durationMs: 910,
      updatedAt: '2026-12-19 15:05',
      remark: '附件清单完整。'
    },
    {
      id: 'TST-2026-12',
      agentName: '制度问答智能体',
      caseName: '借款期限超期处理规则',
      input: '员工借款超过三个月未冲抵如何处理',
      expected: '限期冲抵，逾期从工资中扣回并纳入考核',
      actual: '请联系财务部门处理',
      result: 'FAIL',
      durationMs: 1020,
      updatedAt: '2026-12-19 15:09',
      remark: '未命中借款冲抵制度条款。'
    }
  ]);

  procAiState.idpDocs = clone([
    {
      id: 'IDP-2026-01',
      fileName: '采购发票-20261218-0091.pdf',
      docType: '发票',
      fieldCount: 6,
      accuracy: 98.4,
      status: 'DONE',
      ownerOrg: '采购与招标管理部',
      processedAt: '2026-12-18 09:22',
      fields: [
        { name: '发票号码', value: '04421 0091', confidence: 99.2 },
        { name: '开票日期', value: '2026-12-17', confidence: 98.8 },
        { name: '销方单位', value: '华南设备成套有限公司', confidence: 97.6 },
        { name: '不含税金额', value: '86,200.00', confidence: 98.1 },
        { name: '税额', value: '11,206.00', confidence: 98.1 },
        { name: '价税合计', value: '97,406.00', confidence: 98.6 }
      ]
    },
    {
      id: 'IDP-2026-02',
      fileName: '服务合同-20261215-033.pdf',
      docType: '合同',
      fieldCount: 8,
      accuracy: 95.7,
      status: 'DONE',
      ownerOrg: '法律合规部',
      processedAt: '2026-12-15 14:08',
      fields: [
        { name: '合同编号', value: 'HT-2026-0331', confidence: 96.2 },
        { name: '甲方', value: '集团财务管理部', confidence: 95.4 },
        { name: '乙方', value: '云讯科技服务有限公司', confidence: 94.8 },
        { name: '服务期限', value: '2027-01-01 至 2027-12-31', confidence: 95.1 },
        { name: '合同金额', value: '320,000.00', confidence: 95.9 },
        { name: '付款方式', value: '按季度验收付款', confidence: 96.0 },
        { name: '违约条款', value: '延迟交付按日千分之三计违约金', confidence: 95.3 },
        { name: '签订日期', value: '2026-12-15', confidence: 96.6 }
      ]
    },
    {
      id: 'IDP-2026-03',
      fileName: '记账凭证-20261219-1142.jpg',
      docType: '凭证',
      fieldCount: 5,
      accuracy: 93.2,
      status: 'FAILED',
      ownerOrg: '财务管理部',
      processedAt: '2026-12-19 10:41',
      fields: [
        { name: '凭证字号', value: '记-1142', confidence: 91.8 },
        { name: '摘要', value: '支付办公设备采购款', confidence: 90.4 },
        { name: '借方科目', value: '固定资产-办公设备', confidence: 93.6 },
        { name: '贷方科目', value: '银行存款-基本户', confidence: 93.1 },
        { name: '金额', value: '58,600.00', confidence: 94.2 }
      ]
    },
    {
      id: 'IDP-2026-04',
      fileName: '季度审计报告-2026Q3.pdf',
      docType: '报告',
      fieldCount: 7,
      accuracy: 96.9,
      status: 'DONE',
      ownerOrg: '审计与风控部',
      processedAt: '2026-12-17 16:30',
      fields: [
        { name: '报告编号', value: 'AUD-Q3-2026-07', confidence: 97.1 },
        { name: '报告期间', value: '2026 年第三季度', confidence: 96.8 },
        { name: '出具部门', value: '内部审计处', confidence: 96.4 },
        { name: '发现问题数', value: '12', confidence: 97.5 },
        { name: '已整改数', value: '9', confidence: 96.9 },
        { name: '总体评价', value: '内控运行基本有效', confidence: 96.2 },
        { name: '出具日期', value: '2026-12-16', confidence: 97.3 }
      ]
    },
    {
      id: 'IDP-2026-05',
      fileName: '差旅发票-20261219-0217.pdf',
      docType: '发票',
      fieldCount: 6,
      accuracy: 97.8,
      status: 'PENDING',
      ownerOrg: '行政管理部',
      processedAt: '—',
      fields: []
    },
    {
      id: 'IDP-2026-06',
      fileName: '工程分包合同-20261212-058.pdf',
      docType: '合同',
      fieldCount: 8,
      accuracy: 94.5,
      status: 'DONE',
      ownerOrg: '工程建设事业部',
      processedAt: '2026-12-12 11:18',
      fields: [
        { name: '合同编号', value: 'FB-2026-058', confidence: 94.9 },
        { name: '分包单位', value: '基础工程劳务有限公司', confidence: 93.8 },
        { name: '工程内容', value: '厂房主体结构劳务分包', confidence: 94.2 },
        { name: '合同金额', value: '1,280,000.00', confidence: 94.7 },
        { name: '工期', value: '2027-01-05 至 2027-05-30', confidence: 93.6 },
        { name: '质量标准', value: '合格，符合验收规范', confidence: 94.4 },
        { name: '安全责任', value: '分包方承担现场安全管理责任', confidence: 95.1 },
        { name: '签订日期', value: '2026-12-12', confidence: 95.3 }
      ]
    },
    {
      id: 'IDP-2026-07',
      fileName: '费用报销单-20261218-0876.jpg',
      docType: '凭证',
      fieldCount: 5,
      accuracy: 92.6,
      status: 'PENDING',
      ownerOrg: '财务管理部',
      processedAt: '—',
      fields: []
    },
    {
      id: 'IDP-2026-08',
      fileName: '设备验收报告-20261216-014.pdf',
      docType: '报告',
      fieldCount: 6,
      accuracy: 96.1,
      status: 'DONE',
      ownerOrg: '物资供应中心',
      processedAt: '2026-12-16 15:52',
      fields: [
        { name: '验收单号', value: 'YS-2026-014', confidence: 96.5 },
        { name: '设备名称', value: '数控加工中心', confidence: 95.7 },
        { name: '数量', value: '2 台', confidence: 96.3 },
        { name: '验收结论', value: '外观与性能验收合格', confidence: 95.8 },
        { name: '验收人', value: '库房 · 吴国强', confidence: 96.0 },
        { name: '验收日期', value: '2026-12-16', confidence: 96.8 }
      ]
    },
    {
      id: 'IDP-2026-09',
      fileName: '租赁发票-20261214-0067.pdf',
      docType: '发票',
      fieldCount: 6,
      accuracy: 95.3,
      status: 'FAILED',
      ownerOrg: '行政管理部',
      processedAt: '2026-12-14 10:26',
      fields: [
        { name: '发票号码', value: '02110 067', confidence: 94.1 },
        { name: '开票日期', value: '2026-12-13', confidence: 95.6 },
        { name: '出租方', value: '园区物业有限公司', confidence: 94.8 },
        { name: '租金期间', value: '2026 年 12 月', confidence: 95.2 },
        { name: '不含税金额', value: '42,000.00', confidence: 95.0 },
        { name: '价税合计', value: '44,100.00', confidence: 95.7 }
      ]
    }
  ]);

  procAiState.connectors = clone([
    {
      id: 'CONN-2026-01',
      name: '采购系统主数据库连接',
      type: '数据库',
      targetSystem: '采购管理系统 Oracle',
      status: 'CONNECTED',
      lastSync: '2026-12-19 16:40',
      owner: '孙立军',
      logs: [
        {
          time: '2026-12-19 16:40',
          direction: '读取',
          status: '成功',
          message: '连接采购库，拉取供应商与采购单数据 826 条'
        },
        { time: '2026-12-19 16:41', direction: '写入', status: '成功', message: '核验结果回写采购台账完成' }
      ]
    },
    {
      id: 'CONN-2026-02',
      name: '财务核算系统 API',
      type: 'API',
      targetSystem: '财务管理部 ERP 接口',
      status: 'CONNECTED',
      lastSync: '2026-12-19 17:05',
      owner: '王敏华',
      logs: [
        { time: '2026-12-19 17:05', direction: '调用', status: '成功', message: '拉取费用科目与标准表接口正常' },
        { time: '2026-12-19 17:06', direction: '调用', status: '成功', message: '报销初审结果推送至 ERP 待办' }
      ]
    },
    {
      id: 'CONN-2026-03',
      name: '银企直联文件通道',
      type: '文件',
      targetSystem: '资金结算银企平台',
      status: 'CONNECTED',
      lastSync: '2026-12-19 16:00',
      owner: '黄丽华',
      logs: [
        { time: '2026-12-19 16:00', direction: '上传', status: '成功', message: '付款指令文件上传银企平台完成' },
        { time: '2026-12-19 16:01', direction: '下载', status: '成功', message: '回单文件下载 142 份并归档' }
      ]
    },
    {
      id: 'CONN-2026-04',
      name: '合同审批消息队列',
      type: '消息队列',
      targetSystem: '协同办公合同中间件',
      status: 'ERROR',
      lastSync: '2026-12-19 15:26',
      owner: '赵启明',
      logs: [
        { time: '2026-12-19 15:26', direction: '订阅', status: '失败', message: '队列连接超时，会签事件未投递' },
        { time: '2026-12-19 15:27', direction: '重连', status: '失败', message: '三次重连失败，连接进入异常状态' }
      ]
    },
    {
      id: 'CONN-2026-05',
      name: '档案系统文件目录',
      type: '文件',
      targetSystem: '电子档案管理系统',
      status: 'DISCONNECTED',
      lastSync: '2026-12-18 11:30',
      owner: '周文静',
      logs: [
        { time: '2026-12-18 11:30', direction: '读取', status: '跳过', message: '人工停用文件目录同步，当前未连接' }
      ]
    },
    {
      id: 'CONN-2026-06',
      name: '供应商主数据 API',
      type: 'API',
      targetSystem: '主数据管理平台',
      status: 'CONNECTED',
      lastSync: '2026-12-15 07:53',
      owner: '孙立军',
      logs: [{ time: '2026-12-15 07:53', direction: '调用', status: '成功', message: '供应商主数据比对与同步完成' }]
    },
    {
      id: 'CONN-2026-07',
      name: '工程结算数据库连接',
      type: '数据库',
      targetSystem: '工程进度结算库',
      status: 'CONNECTED',
      lastSync: '2026-12-17 10:05',
      owner: '郑海涛',
      logs: [
        { time: '2026-12-17 10:05', direction: '读取', status: '成功', message: '读取工程进度报表与结算节点数据 27 份' }
      ]
    },
    {
      id: 'CONN-2026-08',
      name: '发票查验平台 API',
      type: 'API',
      targetSystem: '税务发票查验服务',
      status: 'DISCONNECTED',
      lastSync: '2026-12-16 09:30',
      owner: '陈立业',
      logs: [{ time: '2026-12-16 09:30', direction: '调用', status: '跳过', message: '接口凭证过期，连接已停用待更新' }]
    }
  ]);

  procAiState.assets = clone([
    {
      id: 'GOV-2026-01',
      assetType: '机器人',
      code: 'RPA-2026-01',
      name: '采购发票核验机器人',
      riskLevel: 'MEDIUM',
      complianceScore: 92,
      status: 'ACTIVE',
      owner: '陈立业',
      updatedAt: '2026-12-19 08:35',
      approvals: [
        {
          id: 'APR-2026-01',
          title: '新增发票核验机器人上线审批',
          applicant: '陈立业',
          time: '2026-12-10 14:20',
          status: 'APPROVED',
          remark: '核验规则与台账回写范围已审核通过'
        }
      ]
    },
    {
      id: 'GOV-2026-02',
      assetType: '机器人',
      code: 'RPA-2026-04',
      name: '合同要素抽取机器人',
      riskLevel: 'HIGH',
      complianceScore: 78,
      status: 'DEPRECATED',
      owner: '赵启明',
      updatedAt: '2026-12-19 09:18',
      approvals: [
        {
          id: 'APR-2026-02',
          title: '机器人识别异常整改方案审批',
          applicant: '赵启明',
          time: '2026-12-19 10:05',
          status: 'APPROVING',
          remark: '扫描件清晰度与识别模型优化方案待风控复核'
        }
      ]
    },
    {
      id: 'GOV-2026-03',
      assetType: '编排',
      code: 'FLOW-2026-02',
      name: '费用报销审核编排',
      riskLevel: 'HIGH',
      complianceScore: 84,
      status: 'ACTIVE',
      owner: '王敏华',
      updatedAt: '2026-12-19 17:05',
      approvals: [
        {
          id: 'APR-2026-03',
          title: '报销审核编排流程变更审批',
          applicant: '王敏华',
          time: '2026-12-18 16:40',
          status: 'APPROVED',
          remark: '新增标准比对节点，流程边界已确认'
        }
      ]
    },
    {
      id: 'GOV-2026-04',
      assetType: '智能体',
      code: 'AGT-2026-01',
      name: '采购合同风险审查智能体',
      riskLevel: 'HIGH',
      complianceScore: 81,
      status: 'ACTIVE',
      owner: '赵启明',
      updatedAt: '2026-12-19 11:12',
      approvals: [
        {
          id: 'APR-2026-04',
          title: '智能体审查规则上线审批',
          applicant: '赵启明',
          time: '2026-12-12 09:30',
          status: 'APPROVED',
          remark: '风险条款库与输出口径已审核'
        },
        {
          id: 'APR-2026-05',
          title: '知识产权规则补充变更审批',
          applicant: '赵启明',
          time: '2026-12-19 14:22',
          status: 'APPROVING',
          remark: '测试用例失败项对应的规则补充待审批'
        }
      ]
    },
    {
      id: 'GOV-2026-05',
      assetType: '连接器',
      code: 'CONN-2026-04',
      name: '合同审批消息队列',
      riskLevel: 'MEDIUM',
      complianceScore: 72,
      status: 'ACTIVE',
      owner: '赵启明',
      updatedAt: '2026-12-19 15:27',
      approvals: [
        {
          id: 'APR-2026-06',
          title: '中间件连接故障处置审批',
          applicant: '赵启明',
          time: '2026-12-19 15:40',
          status: 'APPROVING',
          remark: '队列重连与监控告警方案待审批'
        }
      ]
    },
    {
      id: 'GOV-2026-06',
      assetType: '机器人',
      code: 'RPA-2026-06',
      name: '银行对账余额核对机器人',
      riskLevel: 'LOW',
      complianceScore: 88,
      status: 'RETIRED',
      owner: '刘国安',
      updatedAt: '2026-12-18 17:31',
      approvals: [
        {
          id: 'APR-2026-07',
          title: '对账机器人退役审批',
          applicant: '刘国安',
          time: '2026-12-18 17:35',
          status: 'APPROVED',
          remark: '对账职能由银企直联报表替代，机器人退役归档'
        }
      ]
    },
    {
      id: 'GOV-2026-07',
      assetType: '编排',
      code: 'FLOW-2026-05',
      name: '工程进度款结算编排',
      riskLevel: 'MEDIUM',
      complianceScore: 86,
      status: 'ACTIVE',
      owner: '郑海涛',
      updatedAt: '2026-12-17 10:05',
      approvals: [
        {
          id: 'APR-2026-08',
          title: '结算编排停用复核',
          applicant: '郑海涛',
          time: '2026-12-17 11:20',
          status: 'REJECTED',
          remark: '停用依据不足，暂不退役，保留观察'
        }
      ]
    },
    {
      id: 'GOV-2026-08',
      assetType: '智能体',
      code: 'AGT-2026-02',
      name: '付款异常核查智能体',
      riskLevel: 'HIGH',
      complianceScore: 83,
      status: 'ACTIVE',
      owner: '黄丽华',
      updatedAt: '2026-12-19 14:30',
      approvals: [
        {
          id: 'APR-2026-09',
          title: '关联方核查规则扩容审批',
          applicant: '黄丽华',
          time: '2026-12-18 10:15',
          status: 'APPROVING',
          remark: '关联关系图谱接入方案待风控与数据部门会签'
        }
      ]
    },
    {
      id: 'GOV-2026-09',
      assetType: '连接器',
      code: 'CONN-2026-05',
      name: '档案系统文件目录',
      riskLevel: 'LOW',
      complianceScore: 90,
      status: 'DEPRECATED',
      owner: '周文静',
      updatedAt: '2026-12-18 11:30',
      approvals: [
        {
          id: 'APR-2026-10',
          title: '目录同步通道下线审批',
          applicant: '周文静',
          time: '2026-12-18 12:10',
          status: 'APPROVED',
          remark: '档案改由接口推送，文件目录通道停用'
        }
      ]
    },
    {
      id: 'GOV-2026-10',
      assetType: '智能体',
      code: 'AGT-2026-03',
      name: '制度问答智能体',
      riskLevel: 'LOW',
      complianceScore: 89,
      status: 'ACTIVE',
      owner: '周文静',
      updatedAt: '2026-12-19 15:09',
      approvals: [
        {
          id: 'APR-2026-11',
          title: '知识库条款更新审批',
          applicant: '周文静',
          time: '2026-12-16 14:00',
          status: 'APPROVED',
          remark: '差旅与借款冲抵制度条款已更新入库'
        }
      ]
    }
  ]);
}

resetProcAiDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

// ---------------- 智能体测试 ----------------

export function agentList(query: AgentQuery = {}): AgentCase[] {
  const text = kw(query.keyword);
  return procAiState.agentCases.filter(c => {
    if (query.agentName && c.agentName !== query.agentName) return false;
    if (query.result && c.result !== query.result) return false;
    if (text && !c.caseName.toLowerCase().includes(text) && !c.agentName.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function agentAgents(): Array<{ name: string; total: number; pass: number; fail: number; passRate: number }> {
  const map = new Map<string, { total: number; pass: number; fail: number }>();
  procAiState.agentCases.forEach(c => {
    const cur = map.get(c.agentName) || { total: 0, pass: 0, fail: 0 };
    cur.total += 1;
    if (c.result === 'PASS') cur.pass += 1;
    else cur.fail += 1;
    map.set(c.agentName, cur);
  });
  return [...map.entries()].map(([name, v]) => ({
    name,
    total: v.total,
    pass: v.pass,
    fail: v.fail,
    passRate: v.total ? Math.round((v.pass / v.total) * 1000) / 10 : 0
  }));
}

export function agentGet(id: string): AgentCase {
  const c = procAiState.agentCases.find(x => x.id === id);
  if (!c) throw new Error('AUDIT-PROC-404 测试用例不存在');
  return { ...c };
}

export function agentRun(id: string): void {
  const c = procAiState.agentCases.find(x => x.id === id);
  if (!c) throw new Error('AUDIT-PROC-404 测试用例不存在');
  c.durationMs = Math.round(c.durationMs * (0.9 + Math.random() * 0.3));
  c.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
}

// ---------------- IDP 文档处理 ----------------

export function idpList(query: IdpQuery = {}): IdpDoc[] {
  const text = kw(query.keyword);
  return procAiState.idpDocs.filter(d => {
    if (query.docType && d.docType !== query.docType) return false;
    if (query.status && d.status !== query.status) return false;
    if (text && !d.fileName.toLowerCase().includes(text) && !d.ownerOrg.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function idpGet(id: string): IdpDoc {
  const d = procAiState.idpDocs.find(x => x.id === id);
  if (!d) throw new Error('AUDIT-PROC-404 识别任务不存在');
  return { ...d, fields: [...d.fields] };
}

export function idpRecognize(id: string): void {
  const d = procAiState.idpDocs.find(x => x.id === id);
  if (!d) throw new Error('AUDIT-PROC-404 识别任务不存在');
  d.status = 'DONE';
  d.processedAt = dayjs().format('YYYY-MM-DD HH:mm');
  d.accuracy = Math.max(90, Math.round((d.accuracy + 1.5) * 10) / 10);
  if (!d.fields.length) {
    d.fields = [
      { name: '文件编号', value: d.fileName.split('.')[0], confidence: 95.6 },
      { name: '文件类型', value: d.docType, confidence: 96.0 },
      { name: '识别状态', value: '重新识别完成', confidence: 95.2 }
    ];
    d.fieldCount = d.fields.length;
  }
}

// ---------------- 连接器 ----------------

export function connList(query: ConnQuery = {}): Connector[] {
  const text = kw(query.keyword);
  return procAiState.connectors.filter(c => {
    if (query.type && c.type !== query.type) return false;
    if (query.status && c.status !== query.status) return false;
    if (text && !c.name.toLowerCase().includes(text) && !c.targetSystem.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function connGet(id: string): Connector {
  const c = procAiState.connectors.find(x => x.id === id);
  if (!c) throw new Error('AUDIT-PROC-404 连接器不存在');
  return { ...c, logs: [...c.logs] };
}

export function connTest(id: string): { status: ConnStatus; message: string } {
  const c = procAiState.connectors.find(x => x.id === id);
  if (!c) throw new Error('AUDIT-PROC-404 连接器不存在');
  if (c.status === 'ERROR') {
    c.logs = [
      ...c.logs,
      {
        time: dayjs().format('YYYY-MM-DD HH:mm'),
        direction: '测试',
        status: '失败',
        message: '连接超时，测试未通过，请检查凭证与网络'
      }
    ];
    return { status: 'ERROR', message: '连接测试未通过' };
  }
  c.status = 'CONNECTED';
  c.logs = [
    ...c.logs,
    {
      time: dayjs().format('YYYY-MM-DD HH:mm'),
      direction: '测试',
      status: '成功',
      message: '连接测试通过，目标系统可达'
    }
  ];
  return { status: 'CONNECTED', message: '连接测试通过' };
}

export function connSync(id: string): void {
  const c = procAiState.connectors.find(x => x.id === id);
  if (!c) throw new Error('AUDIT-PROC-404 连接器不存在');
  if (c.status === 'DISCONNECTED') throw new Error('AUDIT-PROC-409 连接器已停用，请先测试连接');
  c.lastSync = dayjs().format('YYYY-MM-DD HH:mm');
  c.logs = [
    ...c.logs,
    { time: c.lastSync, direction: '同步', status: '成功', message: '数据同步完成，增量记录已回写' }
  ];
}

// ---------------- 自动化治理 ----------------

export interface ConnCreateCmd {
  name: string;
  type: ConnType;
  targetSystem: string;
  owner: string;
}

export function connCreate(cmd: ConnCreateCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUDIT-PROC-400 连接器名称不能为空');
  if (!cmd.targetSystem) throw new Error('AUDIT-PROC-400 请填写目标系统');
  const seq = procAiState.connectors.length + 1;
  const id = `CONN-2026-${String(seq).padStart(2, '0')}`;
  const conn: Connector = {
    id,
    name,
    type: cmd.type,
    targetSystem: cmd.targetSystem,
    status: 'DISCONNECTED',
    lastSync: '—',
    owner: cmd.owner || '未指定',
    logs: [
      {
        time: dayjs().format('YYYY-MM-DD HH:mm'),
        direction: '建档',
        status: '跳过',
        message: '连接器已建档，待测试连接与同步配置'
      }
    ]
  };
  procAiState.connectors.push(conn);
  return id;
}

export function govList(query: GovQuery = {}): GovAsset[] {
  const text = kw(query.keyword);
  return procAiState.assets.filter(a => {
    if (query.assetType && a.assetType !== query.assetType) return false;
    if (query.riskLevel && a.riskLevel !== query.riskLevel) return false;
    if (text && !a.name.toLowerCase().includes(text) && !a.code.toLowerCase().includes(text)) return false;
    return true;
  });
}

export function govGet(id: string): GovAsset {
  const a = procAiState.assets.find(x => x.id === id);
  if (!a) throw new Error('AUDIT-PROC-404 自动化资产不存在');
  return { ...a, approvals: [...a.approvals] };
}

export function govApprovals(): ChangeApproval[] {
  const out: ChangeApproval[] = [];
  procAiState.assets.forEach(a => a.approvals.forEach(ap => out.push({ ...ap })));
  return out.sort((x, y) => y.time.localeCompare(x.time));
}

export function govRetire(id: string): void {
  const a = procAiState.assets.find(x => x.id === id);
  if (!a) throw new Error('AUDIT-PROC-404 自动化资产不存在');
  if (a.status === 'RETIRED') throw new Error('AUDIT-PROC-409 资产已退役，不可重复操作');
  a.status = 'RETIRED';
  a.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
}
