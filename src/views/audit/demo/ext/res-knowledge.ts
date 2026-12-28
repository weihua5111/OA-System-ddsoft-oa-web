/**
 * 20261225-chenweihua：W08 审计知识库 / 法规智能问答 / 成果建议库演示内存库（reactive）。
 * 覆盖：文档分类树、密级过滤、版本历史；RAG 规则匹配问答（引用条文 + 置信度 + 点赞点踩 + 会话历史）；
 * 成果登记、采纳与推广转化统计。演示态新增 / 采纳 / 推广 / 反馈均实时改写本内存库，resetResKnowledgeDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

export type DocLevel = 'PUBLIC' | 'INTERNAL' | 'SECRET';
export type AchType = 'SUGGESTION' | 'RESEARCH' | 'CASE' | 'MODEL';
export type AchStatus = 'IN_PROGRESS' | 'ADOPTED' | 'PROMOTED' | 'REJECTED';

export const DOC_LEVEL_MAP: Record<DocLevel, string> = {
  PUBLIC: '公开',
  INTERNAL: '内部',
  SECRET: '秘密'
};

export const ACH_TYPE_MAP: Record<AchType, string> = {
  SUGGESTION: '审计建议',
  RESEARCH: '调研报告',
  CASE: '优秀案例',
  MODEL: '审计模型'
};

export const ACH_STATUS_MAP: Record<AchStatus, string> = {
  IN_PROGRESS: '跟进中',
  ADOPTED: '已采纳',
  PROMOTED: '已推广',
  REJECTED: '未采纳'
};

export interface DocCategory {
  id: string;
  name: string;
  children: DocCategory[];
}

export interface DocVersion {
  version: string;
  date: string;
  note: string;
}

export interface KnowledgeDoc {
  id: string;
  code: string;
  title: string;
  categoryId: string;
  categoryName: string;
  level: DocLevel;
  version: string;
  author: string;
  views: number;
  updatedAt: string;
  summary: string;
  tags: string[];
  history: DocVersion[];
}

export interface RagCitation {
  law: string;
  article: string;
  snippet: string;
  confidence: number;
}

export interface RagMessage {
  role: 'user' | 'assistant';
  text: string;
  citations: RagCitation[];
  feedback: '' | 'like' | 'dislike';
}

export interface RagSession {
  id: string;
  title: string;
  messages: RagMessage[];
  updatedAt: string;
}

export interface Achievement {
  id: string;
  code: string;
  type: AchType;
  title: string;
  year: number;
  status: AchStatus;
  owner: string;
  dept: string;
  adoptionRate: number;
  valueText: string;
  summary: string;
  createdAt: string;
}

export const resKnowledgeState = reactive({
  docs: [] as KnowledgeDoc[],
  sessions: [] as RagSession[],
  achievements: [] as Achievement[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 5000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

export const docCategories: DocCategory[] = [
  {
    id: 'CAT-LAW',
    name: '法规制度',
    children: [
      { id: 'CAT-LAW-CN', name: '国家法规', children: [] },
      { id: 'CAT-LAW-CORP', name: '集团制度', children: [] }
    ]
  },
  {
    id: 'CAT-METHOD',
    name: '审计方法',
    children: [
      { id: 'CAT-METHOD-PROC', name: '作业程序', children: [] },
      { id: 'CAT-METHOD-MODEL', name: '分析模型', children: [] }
    ]
  },
  {
    id: 'CAT-TEMPLATE',
    name: '案例模板',
    children: [
      { id: 'CAT-TEMPLATE-WP', name: '底稿模板', children: [] },
      { id: 'CAT-TEMPLATE-RPT', name: '报告模板', children: [] }
    ]
  },
  {
    id: 'CAT-EXPERIENCE',
    name: '经验总结',
    children: [{ id: 'CAT-EXPERIENCE-OTHER', name: '复盘心得', children: [] }]
  }
];

function seedDocs(): KnowledgeDoc[] {
  return [
    {
      id: 'KB-DOC-2026-01',
      code: 'KB-DOC-2026-01',
      title: '《中华人民共和国审计法》条款摘编与审计权限对照',
      categoryId: 'CAT-LAW-CN',
      categoryName: '国家法规',
      level: 'PUBLIC',
      version: 'V2.1',
      author: '审计部',
      views: 186,
      updatedAt: '2026-11-20 09:30:00',
      summary:
        '摘录审计机关及内部审计在检查资料、查询账户、取得证据、提请协助等方面的法定权限，与集团审计章程条款对照说明。',
      tags: ['审计法', '权限', '法规对照'],
      history: [
        { version: 'V2.1', date: '2026-11-20', note: '补充新修订条款对照' },
        { version: 'V2.0', date: '2025-06-12', note: '重新摘编发布' }
      ]
    },
    {
      id: 'KB-DOC-2026-02',
      code: 'KB-DOC-2026-02',
      title: '企业内部控制基本规范及配套指引要点汇编',
      categoryId: 'CAT-LAW-CN',
      categoryName: '国家法规',
      level: 'INTERNAL',
      version: 'V3.0',
      author: '王雅琴',
      views: 242,
      updatedAt: '2026-10-18 14:10:00',
      summary:
        '按内部环境、风险评估、控制活动、信息沟通、内部监督五要素梳理基本规范与配套应用指引要点，附常见控制缺陷示例。',
      tags: ['内控规范', '五要素', '控制缺陷'],
      history: [{ version: 'V3.0', date: '2026-10-18', note: '结合近年监管案例补充示例' }]
    },
    {
      id: 'KB-DOC-2026-03',
      code: 'KB-DOC-2026-03',
      title: '集团资金活动内部控制指引（2026 版）',
      categoryId: 'CAT-LAW-CORP',
      categoryName: '集团制度',
      level: 'INTERNAL',
      version: 'V1.4',
      author: '财务与审计联合',
      views: 158,
      updatedAt: '2026-09-25 11:40:00',
      summary: '覆盖资金收付、账户管理、票据印章、银企直联与资金集中管理环节的控制要求，是资金专项审计的对照基准。',
      tags: ['资金', '账户', '银企直联'],
      history: [{ version: 'V1.4', date: '2026-09-25', note: '补充非工作日支付审批要求' }]
    },
    {
      id: 'KB-DOC-2026-04',
      code: 'KB-DOC-2026-04',
      title: '采购与付款循环审计作业程序（含抽样方案）',
      categoryId: 'CAT-METHOD-PROC',
      categoryName: '作业程序',
      level: 'INTERNAL',
      version: 'V2.2',
      author: '审计二部',
      views: 203,
      updatedAt: '2026-08-30 16:20:00',
      summary: '从需求申请、供应商选择、合同签订、验收对接到付款入账的端到端审计程序，含样本量确定与穿行测试步骤。',
      tags: ['采购循环', '抽样', '穿行测试'],
      history: [
        { version: 'V2.2', date: '2026-08-30', note: '优化抽样步骤描述' },
        { version: 'V2.1', date: '2025-12-05', note: '补充关联交易核查程序' }
      ]
    },
    {
      id: 'KB-DOC-2026-05',
      code: 'KB-DOC-2026-05',
      title: '费用报销异常识别分析模型规则说明',
      categoryId: 'CAT-METHOD-MODEL',
      categoryName: '分析模型',
      level: 'SECRET',
      version: 'V1.8',
      author: '黄子涵',
      views: 96,
      updatedAt: '2026-12-05 10:05:00',
      summary: '列明连号发票、凑整报销、跨期报销、同一商户高频报销等异常规则的取数口径、阈值与人工复核要求。',
      tags: ['异常识别', '报销', '模型规则'],
      history: [{ version: 'V1.8', date: '2026-12-05', note: '调整凑整报销阈值' }]
    },
    {
      id: 'KB-DOC-2026-06',
      code: 'KB-DOC-2026-06',
      title: '财务收支审计底稿标准模板（含索引与复核页）',
      categoryId: 'CAT-TEMPLATE-WP',
      categoryName: '底稿模板',
      level: 'INTERNAL',
      version: 'V4.0',
      author: '审计一部',
      views: 312,
      updatedAt: '2026-07-22 09:15:00',
      summary: '含审前准备、控制了解、实质性程序、发现问题汇总与复核记录等底稿表式，统一索引编号与证据粘贴规范。',
      tags: ['底稿', '模板', '索引'],
      history: [{ version: 'V4.0', date: '2026-07-22', note: '适配数字化底稿版式' }]
    },
    {
      id: 'KB-DOC-2026-07',
      code: 'KB-DOC-2026-07',
      title: '专项审计报告通用模板与问题定性口径表',
      categoryId: 'CAT-TEMPLATE-RPT',
      categoryName: '报告模板',
      level: 'INTERNAL',
      version: 'V2.5',
      author: '审计三部',
      views: 188,
      updatedAt: '2026-06-16 15:50:00',
      summary: '报告封面、概况、发现问题、审计建议、附表结构模板，附问题分级定性口径与表述示例，供项目组套用。',
      tags: ['报告', '问题定性', '建议'],
      history: [{ version: 'V2.5', date: '2026-06-16', note: '补充问题分级表述示例' }]
    },
    {
      id: 'KB-DOC-2026-08',
      code: 'KB-DOC-2026-08',
      title: '2025 年资金管理专项审计复盘与经验教训',
      categoryId: 'CAT-EXPERIENCE-OTHER',
      categoryName: '复盘心得',
      level: 'INTERNAL',
      version: 'V1.0',
      author: '陈静怡',
      views: 134,
      updatedAt: '2026-05-11 13:30:00',
      summary: '复盘项目组织分工、证据链完整性、跨部门沟通与报告反馈环节的得失，提炼可复用的现场管理经验。',
      tags: ['复盘', '资金专项', '经验'],
      history: [{ version: 'V1.0', date: '2026-05-11', note: '复盘成果登记入库' }]
    },
    {
      id: 'KB-DOC-2026-09',
      code: 'KB-DOC-2026-09',
      title: '信息系统审计穿行测试操作指引',
      categoryId: 'CAT-METHOD-PROC',
      categoryName: '作业程序',
      level: 'INTERNAL',
      version: 'V1.2',
      author: '赵鹏飞',
      views: 117,
      updatedAt: '2026-09-08 17:00:00',
      summary: '梳理系统权限、流程穿越、配置核查与接口数据核对的 IT 审计程序，明确与业务审计组的协作分工。',
      tags: ['IT 审计', '穿行测试', '权限'],
      history: [{ version: 'V1.2', date: '2026-09-08', note: '补充接口数据核对步骤' }]
    },
    {
      id: 'KB-DOC-2026-10',
      code: 'KB-DOC-2026-10',
      title: '关联交易识别与定价公允性核查案例集',
      categoryId: 'CAT-EXPERIENCE-OTHER',
      categoryName: '复盘心得',
      level: 'SECRET',
      version: 'V1.1',
      author: '审计三部',
      views: 88,
      updatedAt: '2026-10-30 10:40:00',
      summary: '汇编近两年关联方识别、交易定价比对与未披露事项核查的典型案例，含核查思路与证据留存要点。',
      tags: ['关联交易', '定价公允', '案例'],
      history: [{ version: 'V1.1', date: '2026-10-30', note: '新增两则案例' }]
    }
  ];
}

const ragRules: Array<{ keywords: string[]; citation: RagCitation }> = [
  {
    keywords: ['采购', '招标', '供应商', '比价'],
    citation: {
      law: '集团采购与招标管理办法',
      article: '第十二条',
      snippet: '达到招标限额的采购事项应当公开招标；单一来源采购须说明理由并履行专项审批，供应商选择过程留痕可追溯。',
      confidence: 92
    }
  },
  {
    keywords: ['资金', '支付', '审批', '账户', '票据', '印章'],
    citation: {
      law: '集团资金活动内部控制指引',
      article: '第八条',
      snippet: '资金支付须经业务、复核、审批分级授权；大额支付与非工作日支付应设置额外复核环节，票据与印章分开保管。',
      confidence: 90
    }
  },
  {
    keywords: ['内控', '控制缺陷', '风险评估', '控制活动'],
    citation: {
      law: '企业内部控制基本规范',
      article: '第二十八条',
      snippet:
        '企业应当结合风险评估结果，通过手工控制与自动控制、预防性控制与发现性控制相结合的方法，运用相应控制措施将风险控制在可承受度之内。',
      confidence: 88
    }
  },
  {
    keywords: ['合同', '验收', '付款', '入账'],
    citation: {
      law: '采购与付款循环审计作业程序',
      article: '第 6.2 节',
      snippet: '付款入账前应核对合同约定、验收单据、发票与付款申请一致性；不一致事项应追查原因并形成书面记录。',
      confidence: 85
    }
  },
  {
    keywords: ['审计权限', '资料', '检查', '证据', '访谈'],
    citation: {
      law: '《中华人民共和国审计法》',
      article: '第三十一条',
      snippet:
        '审计机关有权要求被审计单位按照规定提供财政收支、财务收支及相关资料；被审计单位负责人对提供资料的真实性负责。',
      confidence: 94
    }
  },
  {
    keywords: ['整改', '问题', '闭环', '复验'],
    citation: {
      law: '审计问题整改跟踪与闭环管理办法',
      article: '第十五条',
      snippet: '审计问题实行清单化管理，责任单位按期整改并提交证据；审计部门复验通过后销号，逾期未整改事项升级报告。',
      confidence: 87
    }
  }
];

function seedSessions(): RagSession[] {
  return [
    {
      id: 'RAG-2026-01',
      title: '采购招标合规要点咨询',
      updatedAt: '2026-12-22 10:15:00',
      messages: [
        {
          role: 'user',
          text: '采购项目什么情况下必须走公开招标？',
          citations: [],
          feedback: ''
        },
        {
          role: 'assistant',
          text: '根据采购与招标管理办法，达到招标限额的采购事项应当公开招标；确需采用单一来源方式的，须说明理由并履行专项审批。核查时应重点关注供应商选择过程是否留痕、比价资料是否完整。',
          citations: [ragRules[0].citation],
          feedback: 'like'
        }
      ]
    },
    {
      id: 'RAG-2026-02',
      title: '资金支付复核要求',
      updatedAt: '2026-12-18 15:40:00',
      messages: [
        {
          role: 'user',
          text: '大额支付和非工作日支付有什么控制要求？',
          citations: [],
          feedback: ''
        },
        {
          role: 'assistant',
          text: '资金支付须按业务、复核、审批分级授权；大额支付与非工作日支付应设置额外复核环节，票据与印章分开保管。现场核查时可抽查支付审批链与复核记录是否完整。',
          citations: [ragRules[1].citation],
          feedback: ''
        }
      ]
    }
  ];
}

function seedAchievements(): Achievement[] {
  return [
    {
      id: 'ACH-2026-01',
      code: 'ACH-2026-01',
      type: 'SUGGESTION',
      title: '关于完善供应商准入与年度评价机制的审计建议',
      year: 2026,
      status: 'ADOPTED',
      owner: '王雅琴',
      dept: '审计二部',
      adoptionRate: 80,
      valueText: '采购合规水平提升，供应商评价覆盖率由 62% 提升至 95%',
      summary: '针对供应商资质复核与年度评价缺失问题提出建议，采购部门已修订准入流程并补录评价记录。',
      createdAt: '2026-06-10 09:20:00'
    },
    {
      id: 'ACH-2026-02',
      code: 'ACH-2026-02',
      type: 'RESEARCH',
      title: '区域收入确认与回款风险调研报告',
      year: 2026,
      status: 'ADOPTED',
      owner: '郑丽华',
      dept: '审计二部',
      adoptionRate: 75,
      valueText: '提示长账龄应收款风险，推动专项清收方案落地',
      summary: '梳理区域收入确认政策、回款账龄与函证差异，形成风险清单与改进建议，被营销中心采纳纳入回款考核。',
      createdAt: '2026-08-25 14:10:00'
    },
    {
      id: 'ACH-2026-03',
      code: 'ACH-2026-03',
      type: 'CASE',
      title: '本部综合审计现场组织与底稿质量优秀案例',
      year: 2026,
      status: 'PROMOTED',
      owner: '陈静怡',
      dept: '审计一部',
      adoptionRate: 100,
      valueText: '案例做法在全审计系统推广，底稿一次复核通过率提高',
      summary: '项目组在分工、证据链与复核层级上的做法形成标准案例，已在季度业务交流会上推广。',
      createdAt: '2026-09-18 11:30:00'
    },
    {
      id: 'ACH-2026-04',
      code: 'ACH-2026-04',
      type: 'MODEL',
      title: '费用报销异常识别模型（连号发票 / 凑整报销规则）',
      year: 2026,
      status: 'PROMOTED',
      owner: '黄子涵',
      dept: '审计一部',
      adoptionRate: 90,
      valueText: '模型年度输出异常线索 47 条，复核确认问题 9 项',
      summary: '基于费用报销数据构建异常识别规则，已嵌入数字化审计平台并在多个专项项目中复用。',
      createdAt: '2026-10-08 16:45:00'
    },
    {
      id: 'ACH-2026-05',
      code: 'ACH-2026-05',
      type: 'SUGGESTION',
      title: '关于强化离职人员系统账号回收的审计建议',
      year: 2026,
      status: 'IN_PROGRESS',
      owner: '赵鹏飞',
      dept: '审计二部',
      adoptionRate: 40,
      valueText: '信息化部门已启动账号台账梳理，回收机制待制度化',
      summary: '发现离职账号回收不及时问题，建议建立 HR 与系统权限联动台账，目前整改跟进中。',
      createdAt: '2026-11-12 10:05:00'
    },
    {
      id: 'ACH-2026-06',
      code: 'ACH-2026-06',
      type: 'RESEARCH',
      title: '重大对外投资投后管理调研报告',
      year: 2026,
      status: 'IN_PROGRESS',
      owner: '刘思远',
      dept: '审计三部',
      adoptionRate: 30,
      valueText: '投后评估报告提交时效不足问题待推动改进',
      summary: '分析被投企业经营跟踪与投后评估报告提交情况，建议完善投后跟踪节奏，相关部门正在研究。',
      createdAt: '2026-11-28 15:20:00'
    },
    {
      id: 'ACH-2026-07',
      code: 'ACH-2026-07',
      type: 'CASE',
      title: '工程结算造价复核典型案例',
      year: 2025,
      status: 'ADOPTED',
      owner: '李建国',
      dept: '审计一部',
      adoptionRate: 70,
      valueText: '核减高估结算金额，形成造价复核要点清单',
      summary: '通过现场测量与定额比对核减工程结算，案例要点已纳入工程审计作业参考。',
      createdAt: '2025-12-20 09:50:00'
    },
    {
      id: 'ACH-2026-08',
      code: 'ACH-2026-08',
      type: 'SUGGESTION',
      title: '关于银行对账差异调节及时性的审计建议',
      year: 2025,
      status: 'REJECTED',
      owner: '吴国栋',
      dept: '审计一部',
      adoptionRate: 0,
      valueText: '财务部门现有流程可覆盖该风险，建议暂不单独立项',
      summary: '建议建立差异调节时限预警，经评估认为现有岗位复核流程已覆盖，未予采纳，留档备查。',
      createdAt: '2025-10-15 13:40:00'
    },
    {
      id: 'ACH-2026-09',
      code: 'ACH-2026-09',
      type: 'MODEL',
      title: '合同到期与履行进度跟踪分析规则',
      year: 2026,
      status: 'IN_PROGRESS',
      owner: '孙浩宇',
      dept: '审计三部',
      adoptionRate: 25,
      valueText: '规则原型已验证，待接入合同主数据后推广',
      summary: '围绕合同节点与履约进度构建预警规则，目前处于数据口径验证阶段。',
      createdAt: '2026-12-01 17:10:00'
    },
    {
      id: 'ACH-2026-10',
      code: 'ACH-2026-10',
      type: 'SUGGESTION',
      title: '完善审计档案借阅与保密管理的建议',
      year: 2026,
      status: 'ADOPTED',
      owner: '周晓梅',
      dept: '审计三部',
      adoptionRate: 65,
      valueText: '档案借阅审批流程已更新，保密提醒纳入借阅单',
      summary: '针对档案借阅登记不完整问题提出建议，档案管理办法已补充审批与保密条款。',
      createdAt: '2026-07-30 10:25:00'
    }
  ];
}

export function resetResKnowledgeDemo(): void {
  resKnowledgeState.docs = seedDocs();
  resKnowledgeState.sessions = seedSessions();
  resKnowledgeState.achievements = seedAchievements();
}

resetResKnowledgeDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function childCategoryIds(id: string): Set<string> {
  const ids = new Set<string>([id]);
  const walk = (cats: DocCategory[]): void => {
    cats.forEach(c => {
      if (ids.has(c.id))
        c.children.forEach(ch => {
          ids.add(ch.id);
          walk(ch.children);
        });
    });
  };
  walk(docCategories);
  return ids;
}

// ---------------- 知识库 ----------------

export function categoryTree(): DocCategory[] {
  return JSON.parse(JSON.stringify(docCategories)) as DocCategory[];
}

export function docPage(query: {
  keyword?: string;
  categoryId?: string | null;
  level?: DocLevel | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<KnowledgeDoc> {
  const text = kw(query.keyword);
  const catIds = query.categoryId ? childCategoryIds(query.categoryId) : null;
  const list = resKnowledgeState.docs.filter(d => {
    if (catIds && !catIds.has(d.categoryId)) return false;
    if (query.level && d.level !== query.level) return false;
    if (text) {
      const hit = [d.title, d.code, d.author, d.summary, d.categoryName, ...d.tags].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function docGet(id: string): KnowledgeDoc {
  const d = resKnowledgeState.docs.find(x => x.id === id);
  if (!d) throw new Error('AUD-KB-404 文档不存在');
  return JSON.parse(JSON.stringify(d)) as KnowledgeDoc;
}

export function docCreate(cmd: {
  title: string;
  categoryId: string;
  level: DocLevel;
  author: string;
  summary: string;
  tags: string;
}): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-KB-400 文档标题不能为空');
  const cat = docCategories.flatMap(c => [c, ...c.children]).find(c => c.id === cmd.categoryId);
  const id = uid('KB-DOC-2026');
  resKnowledgeState.docs.unshift({
    id,
    code: `KB-DOC-2026-${String(resKnowledgeState.docs.length + 1).padStart(2, '0')}`,
    title,
    categoryId: cmd.categoryId,
    categoryName: cat?.name || '未分类',
    level: cmd.level || 'INTERNAL',
    version: 'V1.0',
    author: cmd.author || '审计部',
    views: 0,
    updatedAt: now(),
    summary: cmd.summary || '',
    tags: cmd.tags
      ? cmd.tags
          .split(/[,，、]/)
          .map(t => t.trim())
          .filter(Boolean)
      : [],
    history: [{ version: 'V1.0', date: dayjs().format('YYYY-MM-DD'), note: '文档登记入库' }]
  });
  return id;
}

type DocCmd = {
  title: string;
  categoryId: string;
  level: DocLevel;
  author: string;
  summary: string;
  tags: string;
};

function parseTags(tags: string): string[] {
  return tags
    .split(/[,，、]/)
    .map(t => t.trim())
    .filter(Boolean);
}

function findCategory(list: DocCategory[], id: string): DocCategory | undefined {
  for (const c of list) {
    if (c.id === id) return c;
    const hit = findCategory(c.children, id);
    if (hit) return hit;
  }
  return undefined;
}

function removeCategoryNode(list: DocCategory[], id: string): boolean {
  const idx = list.findIndex(c => c.id === id);
  if (idx >= 0) {
    list.splice(idx, 1);
    return true;
  }
  return list.some(c => removeCategoryNode(c.children, id));
}

export function docUpdate(id: string, cmd: DocCmd): void {
  const d = resKnowledgeState.docs.find(x => x.id === id);
  if (!d) throw new Error('AUD-KB-404 文档不存在');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-KB-400 文档标题不能为空');
  const cat = docCategories.flatMap(c => [c, ...c.children]).find(c => c.id === cmd.categoryId);
  d.title = title;
  d.categoryId = cmd.categoryId;
  d.categoryName = cat?.name || d.categoryName;
  d.level = cmd.level || d.level;
  d.author = cmd.author || d.author;
  d.summary = cmd.summary || '';
  d.tags = parseTags(cmd.tags || '');
  d.updatedAt = now();
}

export function docRemove(id: string): void {
  const idx = resKnowledgeState.docs.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-KB-404 文档不存在');
  resKnowledgeState.docs.splice(idx, 1);
}

export function docVersionAdd(id: string, note: string): string {
  const d = resKnowledgeState.docs.find(x => x.id === id);
  if (!d) throw new Error('AUD-KB-404 文档不存在');
  const text = (note || '').trim();
  if (!text) throw new Error('AUD-KB-400 请填写版本修订说明');
  const m = d.version.match(/V(\d+)\.(\d+)/);
  const next = m ? `V${m[1]}.${Number(m[2]) + 1}` : `V${d.history.length + 1}.0`;
  d.history.unshift({ version: next, date: dayjs().format('YYYY-MM-DD'), note: text });
  d.version = next;
  d.updatedAt = now();
  return next;
}

export function categorySave(cmd: { id?: string; parentId?: string; name: string }): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-KB-400 分类名称不能为空');
  if (cmd.id) {
    const c = findCategory(docCategories, cmd.id);
    if (!c) throw new Error('AUD-KB-404 分类不存在');
    c.name = name;
    return c.id;
  }
  const cat: DocCategory = { id: uid('CAT-2026'), name, children: [] };
  if (cmd.parentId) {
    const parent = findCategory(docCategories, cmd.parentId);
    if (!parent) throw new Error('AUD-KB-404 上级分类不存在');
    parent.children.push(cat);
  } else {
    docCategories.push(cat);
  }
  return cat.id;
}

export function categoryRemove(id: string): void {
  const c = findCategory(docCategories, id);
  if (!c) throw new Error('AUD-KB-404 分类不存在');
  if (c.children.length) throw new Error('AUD-KB-409 该分类下存在子分类，请先删除或迁移子分类');
  if (resKnowledgeState.docs.some(d => d.categoryId === id)) {
    throw new Error('AUD-KB-409 该分类下仍有文档，请先迁移或删除文档');
  }
  removeCategoryNode(docCategories, id);
}

// ---------------- RAG 问答 ----------------

export function ragSessions(): RagSession[] {
  return [...resKnowledgeState.sessions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function ragSessionGet(id: string): RagSession {
  const s = resKnowledgeState.sessions.find(x => x.id === id);
  if (!s) throw new Error('AUD-KB-404 会话不存在');
  return JSON.parse(JSON.stringify(s)) as RagSession;
}

function matchRules(question: string): RagCitation[] {
  const text = kw(question);
  const scored = ragRules
    .map(rule => {
      const hit = rule.keywords.filter(k => text.includes(kw(k))).length;
      return { rule, hit };
    })
    .filter(x => x.hit > 0);
  scored.sort((a, b) => b.hit - a.hit);
  return scored.slice(0, 3).map(x => x.rule.citation);
}

export interface RagAnswer {
  answer: string;
  citations: RagCitation[];
}

export function ragAsk(question: string): RagAnswer {
  const q = (question || '').trim();
  if (!q) throw new Error('AUD-KB-400 请输入问题');
  const citations = matchRules(q);
  let answer: string;
  if (citations.length) {
    const laws = [...new Set(citations.map(c => c.law))];
    answer = `结合集团制度与现行法规，针对「${q}」，检索到 ${laws.length} 项相关依据：${citations.map(c => `依据${c.law}${c.article}的规定，${c.snippet}`).join('；')}。建议在现场核查时对照上述条款收集证据，并形成书面核查记录。`;
  } else {
    answer = `未在审计知识库中检索到与「${q}」直接匹配的条文依据。建议换用更具体的关键词（如采购、资金、内控、合同、整改、审计权限等）再次提问，或查阅知识库「法规制度」「审计方法」分类下的相关文档。`;
  }
  return { answer, citations };
}

export function ragAskToSession(sessionId: string | null, question: string): RagSession {
  const answer = ragAsk(question);
  let session = sessionId ? resKnowledgeState.sessions.find(x => x.id === sessionId) : undefined;
  if (!session) {
    session = {
      id: uid('RAG-2026'),
      title: question.length > 18 ? `${question.slice(0, 18)}…` : question,
      messages: [],
      updatedAt: now()
    };
    resKnowledgeState.sessions.unshift(session);
  }
  session.messages.push({ role: 'user', text: question.trim(), citations: [], feedback: '' });
  session.messages.push({ role: 'assistant', text: answer.answer, citations: answer.citations, feedback: '' });
  session.updatedAt = now();
  return JSON.parse(JSON.stringify(session)) as RagSession;
}

export function ragFeedback(sessionId: string, messageIndex: number, feedback: 'like' | 'dislike'): void {
  const session = resKnowledgeState.sessions.find(x => x.id === sessionId);
  if (!session) throw new Error('AUD-KB-404 会话不存在');
  const msg = session.messages[messageIndex];
  if (!msg || msg.role !== 'assistant') throw new Error('AUD-KB-404 回答不存在');
  msg.feedback = msg.feedback === feedback ? '' : feedback;
}

export function ragRemoveSession(id: string): void {
  resKnowledgeState.sessions = resKnowledgeState.sessions.filter(x => x.id !== id);
}

export function ragRenameSession(id: string, title: string): void {
  const s = resKnowledgeState.sessions.find(x => x.id === id);
  if (!s) throw new Error('AUD-KB-404 会话不存在');
  const text = (title || '').trim();
  if (!text) throw new Error('AUD-KB-400 会话名称不能为空');
  s.title = text.slice(0, 60);
}

// ---------------- 成果库 ----------------

export function achievementStats(): {
  total: number;
  adopted: number;
  promoted: number;
  inProgress: number;
  adoptionRate: number;
} {
  const list = resKnowledgeState.achievements;
  const adopted = list.filter(a => a.status === 'ADOPTED').length;
  const promoted = list.filter(a => a.status === 'PROMOTED').length;
  const inProgress = list.filter(a => a.status === 'IN_PROGRESS').length;
  const closed = adopted + promoted;
  return {
    total: list.length,
    adopted,
    promoted,
    inProgress,
    adoptionRate: list.length ? Math.round((closed / list.length) * 100) : 0
  };
}

export function achievementPage(query: {
  keyword?: string;
  type?: string | null;
  year?: number | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<Achievement> {
  const text = kw(query.keyword);
  const list = resKnowledgeState.achievements.filter(a => {
    if (query.type && a.type !== query.type) return false;
    if (query.year && Number(a.year) !== Number(query.year)) return false;
    if (query.status && a.status !== query.status) return false;
    if (text && ![a.title, a.code, a.owner, a.summary].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function achievementGet(id: string): Achievement {
  const a = resKnowledgeState.achievements.find(x => x.id === id);
  if (!a) throw new Error('AUD-KB-404 成果记录不存在');
  return JSON.parse(JSON.stringify(a)) as Achievement;
}

export function achievementCreate(cmd: {
  type: AchType;
  title: string;
  year: number;
  owner: string;
  dept: string;
  valueText: string;
  summary: string;
}): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-KB-400 成果标题不能为空');
  const id = uid('ACH-2026');
  resKnowledgeState.achievements.unshift({
    id,
    code: `ACH-2026-${String(resKnowledgeState.achievements.length + 1).padStart(2, '0')}`,
    type: cmd.type || 'SUGGESTION',
    title,
    year: Number(cmd.year) || dayjs().year(),
    status: 'IN_PROGRESS',
    owner: cmd.owner || '当前用户',
    dept: cmd.dept || '审计一部',
    adoptionRate: 20,
    valueText: cmd.valueText || '-',
    summary: cmd.summary || '',
    createdAt: now()
  });
  return id;
}

export function achievementAdopt(id: string, adoptionRate: number): void {
  const a = resKnowledgeState.achievements.find(x => x.id === id);
  if (!a) throw new Error('AUD-KB-404 成果记录不存在');
  if (a.status === 'REJECTED') throw new Error('AUD-KB-409 未采纳成果不能重新采纳');
  a.status = 'ADOPTED';
  a.adoptionRate = Math.min(100, Math.max(0, Number(adoptionRate) || 60));
}

export function achievementPromote(id: string): void {
  const a = resKnowledgeState.achievements.find(x => x.id === id);
  if (!a) throw new Error('AUD-KB-404 成果记录不存在');
  if (a.status !== 'ADOPTED') throw new Error('AUD-KB-409 仅已采纳成果可推广');
  a.status = 'PROMOTED';
  a.adoptionRate = 100;
}

export function achievementReject(id: string): void {
  const a = resKnowledgeState.achievements.find(x => x.id === id);
  if (!a) throw new Error('AUD-KB-404 成果记录不存在');
  if (a.status === 'PROMOTED') throw new Error('AUD-KB-409 已推广成果不能退回未采纳');
  a.status = 'REJECTED';
  a.adoptionRate = 0;
}

export function achievementUpdate(
  id: string,
  cmd: { type: AchType; title: string; year: number; owner: string; dept: string; valueText: string; summary: string }
): void {
  const a = resKnowledgeState.achievements.find(x => x.id === id);
  if (!a) throw new Error('AUD-KB-404 成果记录不存在');
  if (a.status !== 'IN_PROGRESS')
    throw new Error('AUD-KB-409 仅跟进中的成果可编辑；已采纳 / 推广 / 未采纳记录保留留痕');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-KB-400 成果标题不能为空');
  a.type = cmd.type || a.type;
  a.title = title;
  a.year = Number(cmd.year) || a.year;
  a.owner = cmd.owner || a.owner;
  a.dept = cmd.dept || a.dept;
  a.valueText = cmd.valueText || '';
  a.summary = cmd.summary || '';
}

export function achievementRemove(id: string): void {
  const idx = resKnowledgeState.achievements.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-KB-404 成果记录不存在');
  const status = resKnowledgeState.achievements[idx].status;
  if (status === 'ADOPTED' || status === 'PROMOTED') {
    throw new Error('AUD-KB-409 已采纳 / 已推广成果不可删除，可标记未采纳或保留档案');
  }
  resKnowledgeState.achievements.splice(idx, 1);
}
