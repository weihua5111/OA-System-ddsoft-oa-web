import dayjs from 'dayjs';
import { createSeededRandom, pickOne, randInt } from '../utils/mock';
import { STAFF_POOL } from '../constants';
import type { Clause, Contract, ContractClauseRef, ContractTemplate, ContractVersion, Signature } from '../types';

/**
 * 合同协同域种子数据：条款库、合同条款引用、文本版本、签署方。
 * 与主种子数据分文件维护，避免 seed.ts 过长；由 seed.ts 汇总后写入内存库。
 */

const rng = createSeededRandom(20261204);

const dateOffset = (days: number) => dayjs().add(days, 'day').format('YYYY-MM-DD');

/* ------------------------------------------------------------------ */
/* 条款库                                                              */
/* ------------------------------------------------------------------ */

type ClauseSeed = Omit<Clause, 'usageCount' | 'status' | 'updatedAt'>;

const CLAUSE_SEEDS: ClauseSeed[] = [
  {
    id: 'cl_001',
    code: 'PAY-001',
    title: '分期付款（30/60/10）',
    category: 'payment',
    type: 'standard',
    riskLevel: 'low',
    content:
      '合同价款按进度分期支付：合同生效后 10 个工作日内支付合同总价的 30% 作为预付款；完成阶段交付并验收合格后 30 个工作日内支付至 90%；质保期满且无质量异议后 10 个工作日内支付剩余 10% 尾款。',
    scenario: '适用于交付周期 3 个月以上、需预付款启动的项目类合同。',
    variants: ['预付款比例可下调至 20%，相应提高验收款比例。'],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_007']
  },
  {
    id: 'cl_002',
    code: 'PAY-002',
    title: '预付款 30% + 到货付款 70%',
    category: 'payment',
    type: 'optional',
    riskLevel: 'medium',
    content:
      '合同生效后 10 个工作日内，甲方向乙方支付合同总价 30% 的预付款；全部货物到货并经甲方初步验收合格后 15 个工作日内，支付剩余 70% 货款。',
    scenario: '适用于标准化货物采购，交付周期短、验收标准明确的场景。',
    variants: ['到货付款调整为 60%，留 10% 作为质保金，质保期满后支付。'],
    owner: '王建国',
    templateIds: ['tp_003']
  },
  {
    id: 'cl_003',
    code: 'PAY-003',
    title: '验收后一次性付款',
    category: 'payment',
    type: 'optional',
    riskLevel: 'medium',
    content:
      '合同项下全部交付物经甲方书面验收合格并收到乙方开具的合规发票后 30 个工作日内，甲方向乙方一次性支付合同全部价款，不计预付款。',
    scenario: '适用于金额较小、交付周期短于 30 天的服务或采购合同。',
    variants: [],
    owner: '王建国',
    templateIds: ['tp_004']
  },
  {
    id: 'cl_004',
    code: 'PAY-004',
    title: '逾期付款违约金',
    category: 'payment',
    type: 'standard',
    riskLevel: 'low',
    content:
      '甲方逾期支付合同价款的，每逾期一日应按逾期金额的万分之三向乙方支付违约金，违约金总额不超过逾期金额的 5%。因乙方未按约提供发票或交付物导致的付款延迟不计入逾期。',
    scenario: '通用条款，适用于所有涉及付款的合同。',
    variants: [],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_004', 'tp_007']
  },
  {
    id: 'cl_005',
    code: 'PAY-005',
    title: '付款前提：合规发票',
    category: 'payment',
    type: 'standard',
    riskLevel: 'low',
    content:
      '乙方应在每次付款前向甲方开具税率与合同约定一致的增值税专用发票，发票信息须与合同主体一致。未提供合规发票的，甲方有权顺延付款且不承担逾期责任。',
    scenario: '通用条款，适用于所有对外付款合同。',
    variants: [],
    owner: '张雪梅',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_004']
  },
  {
    id: 'cl_006',
    code: 'DEL-001',
    title: '交付计划与里程碑',
    category: 'delivery',
    type: 'standard',
    riskLevel: 'low',
    content:
      '乙方应按合同附件《交付计划表》约定的里程碑节点完成交付，每个节点完成后 3 个工作日内提交交付物清单及进度报告，甲方应在 5 个工作日内确认或提出书面异议。',
    scenario: '适用于分阶段交付的项目类、服务类合同。',
    variants: [],
    owner: '周明辉',
    templateIds: ['tp_002', 'tp_007']
  },
  {
    id: 'cl_007',
    code: 'DEL-002',
    title: '验收标准与异议期',
    category: 'delivery',
    type: 'standard',
    riskLevel: 'low',
    content:
      '甲方应在收到交付物后 10 个工作日内完成验收并出具书面验收意见；逾期未提出异议的，视为验收合格。验收不合格的，乙方应在 15 个工作日内免费整改并重新提交验收。',
    scenario: '通用条款，适用于需验收的交付类合同。',
    variants: ['异议期可缩短至 7 个工作日，适用于标准化产品。'],
    owner: '周明辉',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_007']
  },
  {
    id: 'cl_008',
    code: 'LIA-001',
    title: '赔偿责任上限',
    category: 'liability',
    type: 'standard',
    riskLevel: 'medium',
    content:
      '除故意或重大过失、侵犯知识产权、违反保密义务外，任一方就本合同承担的赔偿责任总额累计不超过合同总价的 20%，且不包括间接损失、可得利益损失及商誉损失。',
    scenario: '通用条款，用于控制单份合同的赔偿敞口。',
    variants: ['重大项目可将上限提高至合同总价的 50%，需法务审批。'],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_007']
  },
  {
    id: 'cl_009',
    code: 'LIA-002',
    title: '逾期履约违约金（日万分之五）',
    category: 'liability',
    type: 'standard',
    riskLevel: 'low',
    content:
      '乙方未按约定期限交付的，每逾期一日应按合同总价的万分之五向甲方支付违约金；逾期超过 30 日的，甲方有权解除合同并要求乙方赔偿实际损失。',
    scenario: '通用条款，适用于交付类合同。',
    variants: [],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_007']
  },
  {
    id: 'cl_010',
    code: 'LIA-003',
    title: '间接损失全额赔偿',
    category: 'liability',
    type: 'restricted',
    riskLevel: 'high',
    content:
      '违约方应赔偿守约方因违约行为遭受的全部损失，包括但不限于直接损失、间接损失、可得利益损失、商誉损失及为维权支出的律师费、诉讼费、差旅费。',
    scenario: '仅在对方法务强势要求时使用，须经法务负责人与分管领导双重审批。',
    variants: [],
    owner: '李文静',
    templateIds: []
  },
  {
    id: 'cl_011',
    code: 'CON-001',
    title: '保密义务与保密期限',
    category: 'confidentiality',
    type: 'standard',
    riskLevel: 'low',
    content:
      '双方对因签署及履行本合同而知悉的对方商业秘密、技术秘密及经营信息负有保密义务，未经对方书面同意不得向第三方披露。保密期限自本合同终止之日起 3 年。',
    scenario: '通用条款，所有合同均应包含。',
    variants: ['涉及核心技术合作的，保密期限可延长至 5 年或长期。'],
    owner: '郑晓婷',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_004', 'tp_005', 'tp_006', 'tp_007', 'tp_008']
  },
  {
    id: 'cl_012',
    code: 'CON-002',
    title: '竞业限制',
    category: 'confidentiality',
    type: 'restricted',
    riskLevel: 'high',
    content:
      '合同终止后 2 年内，乙方及其核心人员不得直接或间接从事与甲方业务构成实质竞争的业务，亦不得招揽甲方员工或客户。违反的，应支付合同总价 30% 的违约金。',
    scenario: '仅适用于战略合作、核心技术外包等场景，须经法务与人力资源部会签。',
    variants: [],
    owner: '郑晓婷',
    templateIds: []
  },
  {
    id: 'cl_013',
    code: 'IP-001',
    title: '成果知识产权归委托方',
    category: 'ip',
    type: 'standard',
    riskLevel: 'low',
    content:
      '乙方在履行本合同过程中形成的全部交付成果（含源代码、文档、设计稿）的知识产权自交付并付清相应价款之日起归甲方所有，乙方应配合办理权属登记与转让手续。',
    scenario: '适用于定制开发、设计、咨询类合同。',
    variants: ['双方共有知识产权，需明确后续商业化收益分配方式。'],
    owner: '郑晓婷',
    templateIds: ['tp_002', 'tp_007']
  },
  {
    id: 'cl_014',
    code: 'IP-002',
    title: '知识产权侵权担保',
    category: 'ip',
    type: 'standard',
    riskLevel: 'medium',
    content:
      '乙方保证其提供的产品、服务及交付成果不侵犯任何第三方知识产权。因侵权导致甲方被索赔的，乙方应承担全部赔偿责任并负责抗辩，甲方有权解除合同。',
    scenario: '适用于采购第三方产品、软件许可类合同。',
    variants: [],
    owner: '郑晓婷',
    templateIds: ['tp_001', 'tp_002', 'tp_003']
  },
  {
    id: 'cl_015',
    code: 'DIS-001',
    title: '诉讼管辖（合同签订地）',
    category: 'dispute',
    type: 'standard',
    riskLevel: 'low',
    content:
      '因本合同引起的或与本合同有关的任何争议，双方应友好协商解决；协商不成的，任何一方均有权向合同签订地有管辖权的人民法院提起诉讼。',
    scenario: '通用条款，优先选择我方所在地法院管辖。',
    variants: ['约定由甲方所在地人民法院管辖。'],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_004', 'tp_007']
  },
  {
    id: 'cl_016',
    code: 'DIS-002',
    title: '仲裁（上海仲裁委员会）',
    category: 'dispute',
    type: 'optional',
    riskLevel: 'medium',
    content:
      '因本合同引起的争议，双方协商不成的，提交上海仲裁委员会按照该会届时有效的仲裁规则进行仲裁，仲裁裁决为终局的，对双方均有约束力。',
    scenario: '适用于涉外或对方明确要求仲裁的合同。',
    variants: ['提交中国国际经济贸易仲裁委员会（CIETAC）仲裁。'],
    owner: '李文静',
    templateIds: []
  },
  {
    id: 'cl_017',
    code: 'FOR-001',
    title: '不可抗力',
    category: 'force_majeure',
    type: 'standard',
    riskLevel: 'low',
    content:
      '因不可抗力致使一方不能履行或不能完全履行本合同的，该方应在事件发生后 5 个工作日内书面通知对方并提供有效证明，双方协商确定延期履行或解除合同，互不承担违约责任。',
    scenario: '通用条款，所有合同均应包含。',
    variants: [],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_004', 'tp_007', 'tp_008']
  },
  {
    id: 'cl_018',
    code: 'TER-001',
    title: '任意解除权（提前 30 日）',
    category: 'termination',
    type: 'optional',
    riskLevel: 'medium',
    content:
      '合同任一方均有权提前 30 日书面通知对方解除本合同，无需承担违约责任，但应结清解除前已实际发生的费用及已交付部分的价款。',
    scenario: '适用于持续性服务、框架类合同，须评估对收入稳定性的影响。',
    variants: ['仅甲方享有任意解除权。'],
    owner: '周明辉',
    templateIds: ['tp_008']
  },
  {
    id: 'cl_019',
    code: 'COM-001',
    title: '廉洁与反商业贿赂',
    category: 'compliance',
    type: 'standard',
    riskLevel: 'low',
    content:
      '双方承诺在合同签订及履行过程中遵守廉洁自律规定，不得向对方工作人员及其近亲属提供任何形式的贿赂、回扣或不当利益。违反的，守约方有权立即解除合同并要求赔偿。',
    scenario: '通用条款，所有合同均应包含。',
    variants: [],
    owner: '李文静',
    templateIds: ['tp_001', 'tp_002', 'tp_003', 'tp_004', 'tp_005', 'tp_006', 'tp_007', 'tp_008']
  },
  {
    id: 'cl_020',
    code: 'COM-002',
    title: '数据安全与个人信息保护',
    category: 'compliance',
    type: 'standard',
    riskLevel: 'medium',
    content:
      '乙方处理甲方数据应遵守《数据安全法》《个人信息保护法》等法律法规，采取必要的技术与管理措施保障数据安全，未经甲方书面同意不得将数据出境或提供给第三方。',
    scenario: '适用于涉及客户数据、个人信息处理的信息化与外包服务合同。',
    variants: [],
    owner: '黄丽娟',
    templateIds: ['tp_002', 'tp_006']
  }
];

/* ------------------------------------------------------------------ */
/* 合同条款引用                                                        */
/* ------------------------------------------------------------------ */

const BASE_CODES = [
  'PAY-001',
  'PAY-004',
  'PAY-005',
  'DEL-001',
  'DEL-002',
  'LIA-002',
  'CON-001',
  'IP-001',
  'DIS-001',
  'FOR-001',
  'COM-001'
];
const EXTRA_CODES = ['PAY-002', 'PAY-003', 'LIA-001', 'LIA-003', 'CON-002', 'IP-002', 'DIS-002', 'TER-001', 'COM-002'];

/**
 * 骨干条款（20261204-chenweihua）
 *
 * 之前是「每份合同整份引用 BASE_CODES」，11 条骨干条款的引用次数恒等于合同数，
 * 条款库的「引用」列一水儿 41 次，一眼就是假数据。改成骨干必带、其余按 80%
 * 概率抽取后，引用次数落在 8~41 的自然区间。
 */
const CORE_CODES = ['PAY-001', 'DEL-001', 'LIA-002'];

/** 常见偏离说明，按条款编码归类 */
const DEVIATION_NOTES: Record<string, string[]> = {
  'PAY-001': ['预付款比例由 30% 调整为 50%，资金占用风险上升', '尾款比例由 10% 下调至 5%，质保约束减弱'],
  'PAY-004': ['逾期违约金由万分之三下调至万分之一，约束力不足'],
  'DEL-002': ['验收异议期由 10 个工作日缩短至 3 个工作日'],
  'LIA-002': ['逾期违约金由日万分之五下调至万分之二'],
  'CON-001': ['保密期限由 3 年缩短为 1 年，保护强度不足'],
  'DIS-001': ['管辖法院改为对方所在地，增加维权成本'],
  'IP-001': ['知识产权改为双方共有，需补充收益分配条款'],
  'COM-001': ['删除廉洁条款，不符合集团合规要求']
};

/* ------------------------------------------------------------------ */
/* 文本版本                                                            */
/* ------------------------------------------------------------------ */

function buildSections(contract: Contract, variant: 'v1' | 'v2') {
  const penalty = variant === 'v1' ? '千分之三' : '万分之五';
  const dispute = variant === 'v1' ? '合同签订地人民法院' : '甲方所在地人民法院';
  return [
    {
      title: '第一条 合同主体',
      text: `甲方：${contract.partyA}；乙方：${contract.partyB}。双方本着平等自愿、诚实信用的原则，就${contract.name}相关事宜达成如下协议。`
    },
    { title: '第二条 合同标的与范围', text: contract.mainContent },
    {
      title: '第三条 合同价款与支付',
      text: `合同总价为人民币 ${contract.amount.toLocaleString('zh-CN')} 元（含税）。付款比例按 30%／60%／10% 分期支付，每期付款前乙方须提供合规增值税专用发票。`
    },
    {
      title: '第四条 交付与验收',
      text: '乙方应按《交付计划表》完成交付，甲方在收到交付物后 10 个工作日内组织验收并出具书面意见，逾期未提出异议视为验收合格。'
    },
    {
      title: '第五条 违约责任',
      text: `乙方逾期交付的，每逾期一日按合同总价的${penalty}支付违约金；逾期超过 30 日的，甲方有权解除合同并主张赔偿。`
    },
    {
      title: '第六条 保密与知识产权',
      text: '双方对履约过程中知悉的商业秘密负保密义务，保密期限为合同终止后 3 年。交付成果的知识产权归甲方所有。'
    },
    { title: '第七条 争议解决', text: `因本合同引起的争议，双方应友好协商解决；协商不成的，提交${dispute}管辖。` }
  ];
}

/* ------------------------------------------------------------------ */
/* 主构建                                                              */
/* ------------------------------------------------------------------ */

export interface CollabSeed {
  clauses: Clause[];
  contractClauses: ContractClauseRef[];
  versions: ContractVersion[];
  signatures: Signature[];
}

export function buildCollabSeed(contracts: Contract[], templates: ContractTemplate[]): CollabSeed {
  const clauses: Clause[] = CLAUSE_SEEDS.map(c => ({
    ...c,
    usageCount: 0,
    status: 'enabled',
    updatedAt: dateOffset(-randInt(rng, 5, 180))
  }));

  const clauseByCode = new Map(clauses.map(c => [c.code, c]));
  const contractClauses: ContractClauseRef[] = [];
  const versions: ContractVersion[] = [];
  const signatures: Signature[] = [];

  contracts.forEach((contract, idx) => {
    /* ---------------- 条款引用 + 偏离 ---------------- */
    const codes = [...CORE_CODES];
    // 骨干条款之外的标准条款按 80% 概率带入，避免所有合同引用同一套
    BASE_CODES.filter(c => !CORE_CODES.includes(c)).forEach(code => {
      if (rng() > 0.2) codes.push(code);
    });
    if (idx % 3 === 0) codes.push(pickOne(rng, EXTRA_CODES));
    if (idx % 5 === 0) codes.push(pickOne(rng, EXTRA_CODES));

    codes.forEach((code, ci) => {
      const clause = clauseByCode.get(code);
      if (!clause) return;
      const isRestricted = clause.type === 'restricted';
      const isOptional = clause.type === 'optional';
      let deviation: ContractClauseRef['deviation'] = 'none';
      let note: string | undefined;

      if (isRestricted) {
        deviation = 'major';
        note = `引用了受限条款「${clause.title}」，须法务与分管领导双重审批`;
      } else if (isOptional) {
        deviation = rng() > 0.5 ? 'minor' : 'none';
        if (deviation === 'minor') note = '使用备选表述，条款属性为可选，需说明适用理由';
      } else if (rng() > 0.72) {
        deviation = rng() > 0.7 ? 'major' : 'minor';
        const pool = DEVIATION_NOTES[code];
        note = pool ? pickOne(rng, pool) : '表述与标准条款存在差异';
      }

      contractClauses.push({
        id: `cc_${idx}_${ci}`,
        contractId: contract.id,
        clauseId: clause.id,
        code: clause.code,
        title: clause.title,
        category: clause.category,
        content: clause.content,
        deviation,
        note
      });
      clause.usageCount += 1;
    });

    /* ---------------- 文本版本 ---------------- */
    const hasV2 = rng() > 0.25;
    const createdDays = randInt(rng, 40, 300);
    versions.push({
      id: `ver_${idx}_1`,
      contractId: contract.id,
      version: 'V1.0',
      author: contract.owner,
      createdAt: dateOffset(-createdDays),
      summary: '初始起草版本，由模板生成后人工补充商务条款',
      status: hasV2 ? 'history' : 'current',
      sections: buildSections(contract, 'v1')
    });
    if (hasV2) {
      versions.push({
        id: `ver_${idx}_2`,
        contractId: contract.id,
        version: 'V2.0',
        author: pickOne(rng, STAFF_POOL),
        createdAt: dateOffset(-randInt(rng, 3, 30)),
        summary: '法务评审意见修订：违约金标准与争议管辖条款调整',
        status: 'current',
        sections: buildSections(contract, 'v2')
      });
    }

    /* ---------------- 签署方 ---------------- */
    const signerCount = contract.partyA === '思软信息科技集团有限公司' ? 2 : 3;
    /** 签署方角色按顺序取：第 1 方 A、第 2 方 B、第 3 方 C */
    const SIGN_ROLES = ['A', 'B', 'C'] as const;
    for (let s = 0; s < signerCount; s += 1) {
      const isOurs = s === 0;
      let status: Signature['status'] = 'signed';
      let sentAt: string | undefined = dateOffset(-randInt(rng, 10, 60));
      let signedAt: string | undefined = dateOffset(-randInt(rng, 5, 40));

      if (contract.status === 'pending') {
        if (s === 0) status = 'signed';
        else status = rng() > 0.5 ? 'sent' : 'pending';
        signedAt = status === 'signed' ? dateOffset(-randInt(rng, 1, 3)) : undefined;
        sentAt = status === 'pending' ? undefined : dateOffset(-randInt(rng, 1, 4));
      } else if (contract.status === 'draft') {
        status = 'pending';
        sentAt = undefined;
        signedAt = undefined;
      } else if (contract.status === 'void') {
        status = s === 0 ? 'rejected' : 'pending';
        signedAt = undefined;
      }

      signatures.push({
        id: `sig_${idx}_${s}`,
        contractId: contract.id,
        partyName: isOurs ? '思软信息科技集团有限公司' : contract.partyB,
        partyRole: SIGN_ROLES[s] ?? 'C',
        signer: isOurs ? contract.owner : pickOne(rng, ['罗敏', '钱晓峰', '孙倩', '何丽', '许婷']),
        method: pickOne(rng, ['seal', 'ca', 'handwrite'] as const),
        order: s + 1,
        status,
        sentAt,
        signedAt
      });
    }
  });

  // 模板关联：按模板 id 回填条款引用
  clauses.forEach(c => {
    if (!c.templateIds.length) {
      const t = pickOne(rng, templates);
      c.templateIds = [t.id];
    }
  });

  return { clauses, contractClauses, versions, signatures };
}
