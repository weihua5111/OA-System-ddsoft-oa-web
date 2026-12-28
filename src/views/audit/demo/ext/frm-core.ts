/**
 * 20261225-chenweihua：W41 框架对标体检演示内存库。
 * 覆盖基本规范 5 要素、COSO IC 2013 17 原则、COSO ERM 2017 20 原则、ISO 19600 合规管理指南。
 * 演示态评分、证据状态、备注与保存为内存操作，resetFrmCoreDemo() 复位。
 */
import { reactive } from 'vue';

export type EvidenceStatus = 'READY' | 'PARTIAL' | 'MISSING';

export interface Framework {
  code: string;
  name: string;
  principleLabel: string;
  scope: string;
}

export interface FwComponent {
  code: string;
  frameworkCode: string;
  name: string;
  nameEn: string;
}

export interface FwPrinciple {
  id: string;
  frameworkCode: string;
  componentCode: string;
  componentName: string;
  nameZh: string;
  nameEn: string;
  score: number;
  evidenceStatus: EvidenceStatus;
  evidenceCount: number;
  remark: string;
}

export const frmState = reactive({
  frameworks: [] as Framework[],
  components: [] as FwComponent[],
  principles: [] as FwPrinciple[]
});

function seedFrameworks(): Framework[] {
  return [
    { code: 'basic', name: '企业内部控制基本规范', principleLabel: '要素要求', scope: '集团本部及全部二级单位' },
    {
      code: 'coso-ic',
      name: 'COSO 内部控制整合框架 2013',
      principleLabel: '原则（17 项）',
      scope: '集团本部重点业务流程'
    },
    {
      code: 'coso-erm',
      name: 'COSO 企业风险管理框架 2017',
      principleLabel: '原则（20 项）',
      scope: '战略与风险管控板块'
    },
    {
      code: 'iso-19600',
      name: 'ISO 19600 合规管理体系指南',
      principleLabel: '条款（10 项）',
      scope: '合规管理职能建设'
    }
  ];
}

interface PrincipleSeed {
  componentCode: string;
  nameZh: string;
  nameEn: string;
  score: number;
  evidenceStatus: EvidenceStatus;
  evidenceCount: number;
  remark: string;
}

function seedComponents(): FwComponent[] {
  return [
    { code: 'b1', frameworkCode: 'basic', name: '内部环境', nameEn: 'Control Environment' },
    { code: 'b2', frameworkCode: 'basic', name: '风险评估', nameEn: 'Risk Assessment' },
    { code: 'b3', frameworkCode: 'basic', name: '控制活动', nameEn: 'Control Activities' },
    { code: 'b4', frameworkCode: 'basic', name: '信息与沟通', nameEn: 'Information & Communication' },
    { code: 'b5', frameworkCode: 'basic', name: '内部监督', nameEn: 'Monitoring' },

    { code: 'c1', frameworkCode: 'coso-ic', name: '控制环境', nameEn: 'Control Environment' },
    { code: 'c2', frameworkCode: 'coso-ic', name: '风险评估', nameEn: 'Risk Assessment' },
    { code: 'c3', frameworkCode: 'coso-ic', name: '控制活动', nameEn: 'Control Activities' },
    { code: 'c4', frameworkCode: 'coso-ic', name: '信息与沟通', nameEn: 'Information & Communication' },
    { code: 'c5', frameworkCode: 'coso-ic', name: '监督活动', nameEn: 'Monitoring Activities' },

    { code: 'e1', frameworkCode: 'coso-erm', name: '治理与文化', nameEn: 'Governance & Culture' },
    { code: 'e2', frameworkCode: 'coso-erm', name: '战略与目标设定', nameEn: 'Strategy & Objective Setting' },
    { code: 'e3', frameworkCode: 'coso-erm', name: '风险评估', nameEn: 'Risk Assessment' },
    { code: 'e4', frameworkCode: 'coso-erm', name: '风险信息与沟通', nameEn: 'Risk Information & Communication' },
    { code: 'e5', frameworkCode: 'coso-erm', name: '监督与改进', nameEn: 'Monitoring & Improvement' },

    { code: 'i1', frameworkCode: 'iso-19600', name: '合规方针与职责', nameEn: 'Policy & Responsibilities' },
    { code: 'i2', frameworkCode: 'iso-19600', name: '合规风险识别', nameEn: 'Compliance Risk Identification' },
    { code: 'i3', frameworkCode: 'iso-19600', name: '运行与控制', nameEn: 'Operation & Controls' },
    { code: 'i4', frameworkCode: 'iso-19600', name: '评审与改进', nameEn: 'Review & Improvement' }
  ];
}

function seedPrinciples(): FwPrinciple[] {
  const rows: Array<{ fw: string; items: PrincipleSeed[] }> = [
    {
      fw: 'basic',
      items: [
        {
          componentCode: 'b1',
          nameZh: '治理架构与权责分配',
          nameEn: 'Governance Structure & Assignment of Authority',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 6,
          remark: '议事规则与授权矩阵齐备'
        },
        {
          componentCode: 'b1',
          nameZh: '诚信与胜任能力',
          nameEn: 'Integrity & Competence',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 4,
          remark: '岗位胜任能力评价记录待补全'
        },
        {
          componentCode: 'b2',
          nameZh: '风险识别与分析',
          nameEn: 'Risk Identification & Analysis',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: '年度风险地图已覆盖主要业务'
        },
        {
          componentCode: 'b2',
          nameZh: '风险应对策略',
          nameEn: 'Risk Response Strategy',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '部分残余风险应对措施待明确'
        },
        {
          componentCode: 'b3',
          nameZh: '授权审批控制',
          nameEn: 'Authorization & Approval Controls',
          score: 5,
          evidenceStatus: 'READY',
          evidenceCount: 7,
          remark: '授权审批手册已发布执行'
        },
        {
          componentCode: 'b3',
          nameZh: '不相容职务分离',
          nameEn: 'Segregation of Duties',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: 'SoD 清单库 50 条已纳入（47 条发布 / 3 条草稿）'
        },
        {
          componentCode: 'b4',
          nameZh: '信息质量与传递',
          nameEn: 'Information Quality & Flow',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '基层数据报送口径需统一'
        },
        {
          componentCode: 'b4',
          nameZh: '反舞弊沟通渠道',
          nameEn: 'Fraud Communication Channels',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '举报渠道与受理留痕完整'
        },
        {
          componentCode: 'b5',
          nameZh: '日常监督与专项监督',
          nameEn: 'Ongoing & Separate Monitoring',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 4,
          remark: '专项监督计划执行记录待归档'
        },
        {
          componentCode: 'b5',
          nameZh: '缺陷整改闭环',
          nameEn: 'Deficiency Remediation Closure',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '少数历史缺陷整改超期'
        }
      ]
    },
    {
      fw: 'coso-ic',
      items: [
        {
          componentCode: 'c1',
          nameZh: '诚信与道德价值观',
          nameEn: 'Integrity & Ethical Values',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: '廉洁承诺与行为规范已发布'
        },
        {
          componentCode: 'c1',
          nameZh: '董事会监督',
          nameEn: 'Board Oversight',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 6,
          remark: '审计委员会履职记录完整'
        },
        {
          componentCode: 'c1',
          nameZh: '管理层架构与权责',
          nameEn: 'Management Structure & Authority',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 4,
          remark: '二级单位权责边界待细化'
        },
        {
          componentCode: 'c1',
          nameZh: '胜任人才配置',
          nameEn: 'Competent Talent',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '关键岗位继任计划待完善'
        },
        {
          componentCode: 'c1',
          nameZh: '问责机制',
          nameEn: 'Accountability',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '绩效问责与考核挂钩'
        },
        {
          componentCode: 'c2',
          nameZh: '目标明确可衡量',
          nameEn: 'Objective Alignment',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '经营目标分解到部门'
        },
        {
          componentCode: 'c2',
          nameZh: '风险识别与分析',
          nameEn: 'Risk Identification & Analysis',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 5,
          remark: '新业务风险识别周期偏长'
        },
        {
          componentCode: 'c2',
          nameZh: '舞弊风险考量',
          nameEn: 'Fraud Risk Consideration',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '舞弊风险情景清单待更新'
        },
        {
          componentCode: 'c2',
          nameZh: '变化管理',
          nameEn: 'Change Management',
          score: 3,
          evidenceStatus: 'MISSING',
          evidenceCount: 1,
          remark: '组织与业务变化风险评估机制待建'
        },
        {
          componentCode: 'c3',
          nameZh: '控制政策与程序',
          nameEn: 'Control Policies & Procedures',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 6,
          remark: '制度流程覆盖主要控制点'
        },
        {
          componentCode: 'c3',
          nameZh: '系统技术控制',
          nameEn: 'Technology Controls',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 4,
          remark: '权限与变更控制记录完整度待提升'
        },
        {
          componentCode: 'c3',
          nameZh: '职责分离',
          nameEn: 'Segregation of Duties',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: 'SoD 抽查覆盖主要岗位'
        },
        {
          componentCode: 'c4',
          nameZh: '信息获取与传递',
          nameEn: 'Information Obtainment & Flow',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '管理报表时效性待改进'
        },
        {
          componentCode: 'c4',
          nameZh: '内部沟通',
          nameEn: 'Internal Communication',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '例会与通报机制运行正常'
        },
        {
          componentCode: 'c4',
          nameZh: '外部沟通',
          nameEn: 'External Communication',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '监管报送口径留痕待补全'
        },
        {
          componentCode: 'c5',
          nameZh: '持续监督',
          nameEn: 'Ongoing Monitoring',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: '月度内控自检已开展'
        },
        {
          componentCode: 'c5',
          nameZh: '独立评价与缺陷沟通',
          nameEn: 'Separate Evaluation & Deficiency Communication',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '缺陷分级标准待统一'
        }
      ]
    },
    {
      fw: 'coso-erm',
      items: [
        {
          componentCode: 'e1',
          nameZh: '治理层运行监督',
          nameEn: 'Board Risk Oversight',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: '风险管控委员会定期议事'
        },
        {
          componentCode: 'e1',
          nameZh: '风险偏好与文化',
          nameEn: 'Risk Appetite & Culture',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '风险偏好声明待正式发布'
        },
        {
          componentCode: 'e1',
          nameZh: '问责机制',
          nameEn: 'Accountability',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 4,
          remark: '风险责任分解到部门'
        },
        {
          componentCode: 'e1',
          nameZh: '人才吸引与保留',
          nameEn: 'Talent Attraction & Retention',
          score: 3,
          evidenceStatus: 'MISSING',
          evidenceCount: 1,
          remark: '风控人才梯队记录待补'
        },
        {
          componentCode: 'e2',
          nameZh: '风险偏好与战略衔接',
          nameEn: 'Risk Appetite in Strategy',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '战略评审未纳入风险偏好校验'
        },
        {
          componentCode: 'e2',
          nameZh: '战略风险分析',
          nameEn: 'Strategy Risk Analysis',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '重大战略事项附风险评估'
        },
        {
          componentCode: 'e2',
          nameZh: '业务目标设定',
          nameEn: 'Business Objective Setting',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '目标与风险约束对应'
        },
        {
          componentCode: 'e2',
          nameZh: '风险组合视图',
          nameEn: 'Portfolio View',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '风险组合台账按季度更新'
        },
        {
          componentCode: 'e3',
          nameZh: '风险识别',
          nameEn: 'Risk Identification',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: '风险清单覆盖经营与合规领域'
        },
        {
          componentCode: 'e3',
          nameZh: '风险严重度评估',
          nameEn: 'Risk Severity Assessment',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 4,
          remark: '可能性与影响度标准已制定'
        },
        {
          componentCode: 'e3',
          nameZh: '风险优先级排序',
          nameEn: 'Risk Prioritization',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '排序结果与资源配置对应度待提升'
        },
        {
          componentCode: 'e3',
          nameZh: '风险应对选择',
          nameEn: 'Risk Response Selection',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '规避/转移/承担口径待明确'
        },
        {
          componentCode: 'e4',
          nameZh: '风险信息贯通',
          nameEn: 'Risk Information Flow',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '风险数据分散在多套台账'
        },
        {
          componentCode: 'e4',
          nameZh: '风险组合监控',
          nameEn: 'Portfolio Monitoring',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '重大风险事项按月跟踪'
        },
        {
          componentCode: 'e4',
          nameZh: '风险沟通机制',
          nameEn: 'Risk Communication',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '跨部门风险通报机制待固化'
        },
        {
          componentCode: 'e5',
          nameZh: '重大变化监控',
          nameEn: 'Significant Change Monitoring',
          score: 3,
          evidenceStatus: 'MISSING',
          evidenceCount: 1,
          remark: '外部政策变化跟踪机制待建'
        },
        {
          componentCode: 'e5',
          nameZh: '风险绩效监督',
          nameEn: 'Performance Monitoring',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '风险指标纳入经营分析'
        },
        {
          componentCode: 'e5',
          nameZh: '持续改进',
          nameEn: 'Continuous Improvement',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '风险管理评审周期待明确'
        },
        {
          componentCode: 'e5',
          nameZh: '风险文化培育',
          nameEn: 'Risk Culture Promotion',
          score: 3,
          evidenceStatus: 'MISSING',
          evidenceCount: 1,
          remark: '风控培训记录待补全'
        },
        {
          componentCode: 'e5',
          nameZh: '信息系统支撑',
          nameEn: 'System Support',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 2,
          remark: '风险台账线上化程度待提升'
        }
      ]
    },
    {
      fw: 'iso-19600',
      items: [
        {
          componentCode: 'i1',
          nameZh: '合规方针发布',
          nameEn: 'Compliance Policy',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '合规管理办法已发布'
        },
        {
          componentCode: 'i1',
          nameZh: '合规职责分配',
          nameEn: 'Responsibility Assignment',
          score: 4,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '二级单位合规联络员待明确'
        },
        {
          componentCode: 'i1',
          nameZh: '合规能力建设',
          nameEn: 'Competence',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '合规培训年度计划待细化'
        },
        {
          componentCode: 'i2',
          nameZh: '合规义务识别',
          nameEn: 'Obligation Identification',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 5,
          remark: '法规义务台账定期更新'
        },
        {
          componentCode: 'i2',
          nameZh: '合规风险评估',
          nameEn: 'Compliance Risk Assessment',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '业务条线合规风险清单待补'
        },
        {
          componentCode: 'i2',
          nameZh: '风险应对措施',
          nameEn: 'Risk Treatment',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 2,
          remark: '高风险合规事项跟踪台账待建'
        },
        {
          componentCode: 'i3',
          nameZh: '制度流程嵌入',
          nameEn: 'Process Embedding',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '合规要求嵌入合同与采购流程'
        },
        {
          componentCode: 'i3',
          nameZh: '培训与沟通',
          nameEn: 'Training & Communication',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 3,
          remark: '合规宣贯覆盖面待扩大'
        },
        {
          componentCode: 'i3',
          nameZh: '监督检查',
          nameEn: 'Monitoring & Inspection',
          score: 4,
          evidenceStatus: 'READY',
          evidenceCount: 4,
          remark: '合规检查按年度开展'
        },
        {
          componentCode: 'i4',
          nameZh: '合规绩效评价',
          nameEn: 'Performance Evaluation',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 2,
          remark: '合规绩效指标体系待完善'
        },
        {
          componentCode: 'i4',
          nameZh: '管理评审',
          nameEn: 'Management Review',
          score: 3,
          evidenceStatus: 'MISSING',
          evidenceCount: 1,
          remark: '合规管理评审记录待补全'
        },
        {
          componentCode: 'i4',
          nameZh: '持续改进',
          nameEn: 'Continual Improvement',
          score: 3,
          evidenceStatus: 'PARTIAL',
          evidenceCount: 2,
          remark: '问题整改闭环跟踪待强化'
        }
      ]
    }
  ];

  const out: FwPrinciple[] = [];
  let seq = 0;
  rows.forEach(group => {
    group.items.forEach(item => {
      seq += 1;
      const comp = seedComponents().find(c => c.code === item.componentCode);
      out.push({
        id: `fp-${seq}`,
        frameworkCode: group.fw,
        componentCode: item.componentCode,
        componentName: comp?.name || '',
        nameZh: item.nameZh,
        nameEn: item.nameEn,
        score: item.score,
        evidenceStatus: item.evidenceStatus,
        evidenceCount: item.evidenceCount,
        remark: item.remark
      });
    });
  });
  return out;
}

export function resetFrmCoreDemo(): void {
  frmState.frameworks = seedFrameworks();
  frmState.components = seedComponents();
  frmState.principles = seedPrinciples();
}

resetFrmCoreDemo();

export function frameworks(): Framework[] {
  return [...frmState.frameworks];
}

export function componentsOf(frameworkCode: string): Array<FwComponent & { score: number; count: number }> {
  return frmState.components
    .filter(c => c.frameworkCode === frameworkCode)
    .map(c => {
      const ps = frmState.principles.filter(p => p.componentCode === c.code);
      const score = ps.length ? Math.round((ps.reduce((s, p) => s + p.score, 0) / ps.length) * 10) / 10 : 0;
      return { ...c, score, count: ps.length };
    });
}

export function principlesOf(frameworkCode: string): FwPrinciple[] {
  return frmState.principles.filter(p => p.frameworkCode === frameworkCode);
}

export function principleDetail(id: string): FwPrinciple {
  const p = frmState.principles.find(x => x.id === id);
  if (!p) throw new Error('AUD-FRM-404 原则条目不存在');
  return { ...p };
}

export function updatePrinciple(
  id: string,
  cmd: { score: number; evidenceStatus: EvidenceStatus; remark: string }
): void {
  const p = frmState.principles.find(x => x.id === id);
  if (!p) throw new Error('AUD-FRM-404 原则条目不存在');
  if (cmd.score < 1 || cmd.score > 5) throw new Error('AUD-FRM-400 得分须为 1–5 分');
  p.score = cmd.score;
  p.evidenceStatus = cmd.evidenceStatus;
  p.remark = cmd.remark;
}

export interface PrincipleCmd {
  id?: string;
  frameworkCode: string;
  componentCode: string;
  nameZh: string;
  nameEn?: string;
  score?: number;
  evidenceStatus?: EvidenceStatus;
  evidenceCount?: number;
  remark?: string;
}

export function principleSave(cmd: PrincipleCmd): string {
  const nameZh = (cmd.nameZh || '').trim();
  if (!nameZh) throw new Error('AUD-FRM-400 体检项名称不能为空');
  const comp = frmState.components.find(c => c.code === cmd.componentCode && c.frameworkCode === cmd.frameworkCode);
  if (!comp) throw new Error('AUD-FRM-400 请选择所属要素 / 组件');
  const score = Number(cmd.score ?? 0);
  if (Number.isNaN(score) || score < 0 || score > 5) throw new Error('AUD-FRM-400 评分须为 0–5 分');
  const status: EvidenceStatus = cmd.evidenceStatus || 'MISSING';
  if (!['READY', 'PARTIAL', 'MISSING'].includes(status)) throw new Error('AUD-FRM-400 非法证据状态');
  if (cmd.id) {
    const p = frmState.principles.find(x => x.id === cmd.id);
    if (!p) throw new Error('AUD-FRM-404 原则条目不存在');
    p.frameworkCode = cmd.frameworkCode;
    p.componentCode = comp.code;
    p.componentName = comp.name;
    p.nameZh = nameZh;
    p.nameEn = (cmd.nameEn || '').trim();
    p.score = score;
    p.evidenceStatus = status;
    p.evidenceCount = Number(cmd.evidenceCount ?? p.evidenceCount) || 0;
    p.remark = cmd.remark || '';
    return p.id;
  }
  const id = `fp-d${Date.now().toString(36)}`;
  frmState.principles.push({
    id,
    frameworkCode: cmd.frameworkCode,
    componentCode: comp.code,
    componentName: comp.name,
    nameZh,
    nameEn: (cmd.nameEn || '').trim(),
    score,
    evidenceStatus: status,
    evidenceCount: Number(cmd.evidenceCount) || 0,
    remark: cmd.remark || ''
  });
  return id;
}

export function principleRemove(id: string): void {
  const idx = frmState.principles.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-FRM-404 原则条目不存在');
  frmState.principles.splice(idx, 1);
}

export interface ComponentCmd {
  code?: string;
  frameworkCode: string;
  name: string;
  nameEn?: string;
}

export function componentSave(cmd: ComponentCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-FRM-400 要素名称不能为空');
  if (cmd.code) {
    const c = frmState.components.find(x => x.code === cmd.code);
    if (!c) throw new Error('AUD-FRM-404 要素不存在');
    c.name = name;
    c.nameEn = (cmd.nameEn || '').trim();
    frmState.principles.forEach(p => {
      if (p.componentCode === c.code) p.componentName = name;
    });
    return c.code;
  }
  const code = `CMP-${cmd.frameworkCode}-${Date.now().toString(36)}`;
  frmState.components.push({ code, frameworkCode: cmd.frameworkCode, name, nameEn: (cmd.nameEn || '').trim() });
  return code;
}

export function componentRemove(code: string): void {
  const idx = frmState.components.findIndex(x => x.code === code);
  if (idx < 0) throw new Error('AUD-FRM-404 要素不存在');
  const used = frmState.principles.filter(p => p.componentCode === code).length;
  if (used > 0) throw new Error(`AUD-FRM-409 该要素下仍有 ${used} 项体检原则，请先迁移或删除`);
  frmState.components.splice(idx, 1);
}

export function summaryOf(frameworkCode: string): {
  total: number;
  filled: number;
  avgScore: number;
  readyCount: number;
  partialCount: number;
  missingCount: number;
} {
  const ps = frmState.principles.filter(p => p.frameworkCode === frameworkCode);
  const total = ps.length;
  const filled = ps.filter(p => p.score > 0).length;
  const avgScore = total ? Math.round((ps.reduce((s, p) => s + p.score, 0) / total) * 10) / 10 : 0;
  const readyCount = ps.filter(p => p.evidenceStatus === 'READY').length;
  const partialCount = ps.filter(p => p.evidenceStatus === 'PARTIAL').length;
  const missingCount = ps.filter(p => p.evidenceStatus === 'MISSING').length;
  return { total, filled, avgScore, readyCount, partialCount, missingCount };
}
