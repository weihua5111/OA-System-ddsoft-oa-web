import dayjs from 'dayjs';
import { createSeededRandom, offsetDate, pickOne, randAmount, randFloat, randInt } from '../utils/mock';
import type {
  ArchiveRecord,
  BorrowStatus,
  ChangeType,
  Clause,
  Contract,
  ContractAttachment,
  ContractChange,
  ContractClauseRef,
  ContractLog,
  ContractParty,
  ContractRisk,
  ContractStatus,
  ContractTemplate,
  ContractType,
  ContractVersion,
  Counterparty,
  FollowupRecord,
  FulfillmentTask,
  Invoice,
  InvoiceStatus,
  PayDirection,
  PaymentPlan,
  PaymentRecord,
  PlanStatus,
  RecordStatus,
  RelatedContract,
  RiskLevel,
  RiskStatus,
  Signature,
  TaskStatus
} from '../types';
import { DEPARTMENTS, STAFF_POOL } from '../constants';
import { buildCollabSeed } from './seed-collab';

// 以「今天」为锚点生成相对日期，保证演示数据始终贴近当前时间
const TODAY = dayjs().format('YYYY-MM-DD');
const YEAR = TODAY.slice(0, 4);
const rng = createSeededRandom(20261130);

/* ------------------------------------------------------------------ */
/* 相对方                                                              */
/* ------------------------------------------------------------------ */

const counterpartySeeds: Array<Omit<Counterparty, 'cooperationCount' | 'cooperationAmount' | 'riskFlag'>> = [
  {
    id: 'cp_001',
    name: '深圳市华信科技有限公司',
    shortName: '华信科技',
    type: 'customer',
    creditLevel: 'A',
    taxNo: '91440300MA5XXXX01X',
    legalPerson: '陈志远',
    contactName: '罗敏',
    contactPhone: '13800138001',
    address: '深圳市南山区科技园南区深南大道 9988 号',
    bankName: '招商银行深圳科技园支行',
    bankAccount: '7559012345678901',
    status: 'active'
  },
  {
    id: 'cp_002',
    name: '上海云启信息技术有限公司',
    shortName: '云启信息',
    type: 'customer',
    creditLevel: 'A',
    taxNo: '91310115MA1XXXX02X',
    legalPerson: '周立群',
    contactName: '钱晓峰',
    contactPhone: '13800138002',
    address: '上海市浦东新区张江高科技园区博云路 2 号',
    bankName: '中国银行上海张江支行',
    bankAccount: '4422500123456789',
    status: 'active'
  },
  {
    id: 'cp_003',
    name: '北京恒基工程服务集团',
    shortName: '恒基工程',
    type: 'supplier',
    creditLevel: 'B',
    taxNo: '91110108MA0XXXX03X',
    legalPerson: '赵德柱',
    contactName: '孙倩',
    contactPhone: '13800138003',
    address: '北京市海淀区中关村大街 27 号',
    bankName: '工商银行北京中关村支行',
    bankAccount: '0200004508765432',
    status: 'active'
  },
  {
    id: 'cp_004',
    name: '广州联创电子材料有限公司',
    shortName: '联创材料',
    type: 'supplier',
    creditLevel: 'B',
    taxNo: '91440101MA5XXXX04X',
    legalPerson: '梁超',
    contactName: '何丽',
    contactPhone: '13800138004',
    address: '广州市黄埔区科学城彩频路 7 号',
    bankName: '建设银行广州科学城支行',
    bankAccount: '4405012345678901',
    status: 'active'
  },
  {
    id: 'cp_005',
    name: '杭州数字云谷数据服务有限公司',
    shortName: '数字云谷',
    type: 'partner',
    creditLevel: 'A',
    taxNo: '91330108MA2XXXX05X',
    legalPerson: '吴振宇',
    contactName: '许婷',
    contactPhone: '13800138005',
    address: '杭州市滨江区网商路 599 号',
    bankName: '杭州银行滨江支行',
    bankAccount: '3301112345678901',
    status: 'active'
  },
  {
    id: 'cp_006',
    name: '苏州精工自动化设备有限公司',
    shortName: '精工自动化',
    type: 'supplier',
    creditLevel: 'C',
    taxNo: '91320594MA1XXXX06X',
    legalPerson: '朱海峰',
    contactName: '龚雪',
    contactPhone: '13800138006',
    address: '苏州市工业园区星湖街 328 号',
    bankName: '农业银行苏州园区支行',
    bankAccount: '1012345678901234',
    status: 'active'
  },
  {
    id: 'cp_007',
    name: '成都四方达建材有限公司',
    shortName: '四方达建材',
    type: 'supplier',
    creditLevel: 'C',
    taxNo: '91510100MA6XXXX07X',
    legalPerson: '邓建平',
    contactName: '范蓉',
    contactPhone: '13800138007',
    address: '成都市武侯区天府三街 218 号',
    bankName: '成都银行高新支行',
    bankAccount: '2201234567890123',
    status: 'active'
  },
  {
    id: 'cp_008',
    name: '南京南瑞智能安防科技有限公司',
    shortName: '南瑞安防',
    type: 'customer',
    creditLevel: 'B',
    taxNo: '91320191MA1XXXX08X',
    legalPerson: '高天明',
    contactName: '蒋雨',
    contactPhone: '13800138008',
    address: '南京市江宁区苏源大道 68 号',
    bankName: '交通银行南京江宁支行',
    bankAccount: '3201234567890123',
    status: 'active'
  },
  {
    id: 'cp_009',
    name: '天津滨海港务物流有限公司',
    shortName: '滨海港务',
    type: 'partner',
    creditLevel: 'D',
    taxNo: '91120116MA05XXXX09X',
    legalPerson: '马占山',
    contactName: '贾玲',
    contactPhone: '13800138009',
    address: '天津市滨海新区临港经济区渤海 28 路',
    bankName: '民生银行天津滨海支行',
    bankAccount: '1201234567890123',
    status: 'frozen'
  },
  {
    id: 'cp_010',
    name: '青岛海之韵体育设施工程有限公司',
    shortName: '海之韵体育',
    type: 'customer',
    creditLevel: 'B',
    taxNo: '91370211MA3XXXX10X',
    legalPerson: '崔建军',
    contactName: '艾琳',
    contactPhone: '13800138010',
    address: '青岛市市北区敦化路 138 号',
    bankName: '青岛银行市北支行',
    bankAccount: '2101234567890123',
    status: 'active'
  }
];

/* ------------------------------------------------------------------ */
/* 合同类型与金额策略                                                    */
/* ------------------------------------------------------------------ */

const TYPE_STRATEGY: Record<ContractType, { min: number; max: number; months: [number, number] }> = {
  sale: { min: 500_000, max: 50_000_000, months: [6, 36] },
  purchase: { min: 200_000, max: 20_000_000, months: [3, 24] },
  service: { min: 100_000, max: 5_000_000, months: [6, 24] },
  lease: { min: 50_000, max: 3_000_000, months: [6, 36] },
  framework: { min: 1_000_000, max: 100_000_000, months: [12, 36] },
  nda: { min: 0, max: 0, months: [12, 24] },
  labor: { min: 100_000, max: 1_000_000, months: [6, 12] },
  other: { min: 50_000, max: 5_000_000, months: [6, 24] }
};

const CONTRACT_TYPES: ContractType[] = ['sale', 'purchase', 'service', 'lease', 'framework', 'nda', 'labor', 'other'];

const SALE_NAMES = [
  '数字化办公平台实施与运维服务合同',
  '企业级数据中台建设项目合同',
  '智能客服系统定制开发合同',
  '全国分支机构网络改造工程合同',
  '云资源年度采购框架合同',
  '供应链金融系统平台开发合同',
  '移动办公客户端迭代升级合同'
];
const PURCHASE_NAMES = [
  '服务器与存储设备采购合同',
  '网络安全设备及维保采购合同',
  '办公电脑及外设集中采购合同',
  '数据库软件许可与服务采购合同',
  '园区光纤链路扩容采购合同'
];
const SERVICE_NAMES = [
  'IT 基础设施运维外包服务合同',
  '年度信息安全审计服务合同',
  '企业云平台迁移实施服务合同',
  '呼叫中心坐席外包服务合同'
];
const LEASE_NAMES = [
  '总部办公楼宇租赁合同',
  '仓储库房三年期租赁合同',
  '数据中心机柜与带宽租赁合同',
  '生产场地设备租赁合同'
];
const FRAMEWORK_NAMES = [
  '年度办公用品采购框架协议',
  '软件开发人力外协框架协议',
  '物流运输服务三年期框架协议',
  '咨询顾问服务框架合作协议'
];
const NDA_NAMES = ['技术合作保密协议', '招投标信息保密协议', '战略合作保密与不披露协议'];
const LABOR_NAMES = ['项目驻场开发劳务合同', '技术顾问劳务派遣协议', '临时用工劳务合同'];
const OTHER_NAMES = ['设备转让协议', '商标授权使用合同', '股权代持与回购协议', '质量保证与赔偿协议'];

const NAME_BY_TYPE: Record<ContractType, string[]> = {
  sale: SALE_NAMES,
  purchase: PURCHASE_NAMES,
  service: SERVICE_NAMES,
  lease: LEASE_NAMES,
  framework: FRAMEWORK_NAMES,
  nda: NDA_NAMES,
  labor: LABOR_NAMES,
  other: OTHER_NAMES
};

const CLAUSE_POOL = [
  {
    title: '支付与结算',
    text: '合同价款按进度分期支付：合同签订生效后 10 个工作日内支付首期 30%；完成验收并出具验收报告后 30 个工作日内支付至 90%；质保期满且无违约后支付尾款 10%。'
  },
  {
    title: '履约期限',
    text: '乙方应于生效之日起按合同约定完成交付，逾期超过 15 日的，甲方有权按日扣除合同总金额千分之二的违约金。'
  },
  {
    title: '违约责任',
    text: '任一方违反本合同约定的，守约方有权要求违约方限期改正；逾期未改正或造成重大损失的，守约方可解除合同并主张赔偿。'
  },
  {
    title: '保密条款',
    text: '双方对因签署本合同而知悉的对方商业秘密负有保密义务，保密期限自合同终止后 2 年内持续有效，违反者承担相应法律责任。'
  },
  {
    title: '知识产权',
    text: '除另有约定外，服务过程中产生的成果知识产权归委托方所有，供方保证不侵犯任何第三方合法权益。'
  },
  {
    title: '争议解决',
    text: '因本合同引起的争议，双方应友好协商解决；协商不成的，任何一方可向合同签订地有管辖权的人民法院提起诉讼。'
  },
  {
    title: '不可抗力',
    text: '因不可抗力导致合同无法履行的，受影响方应及时书面通知对方并提供证明，双方协商确定顺延或解除合同。'
  },
  { title: '合同变更', text: '本合同的任何变更须经双方书面确认并签署补充协议，补充协议与本合同具有同等法律效力。' }
];

const ATTACHMENT_NAMES = [
  '合同正本扫描件',
  '合同电子版',
  '用印扫描件',
  '补充协议扫描件',
  '验收单扫描件',
  '发票影像件',
  '开票申请单',
  '授权委托书'
];

/** 分期名称：首期 / 第 N 期 / 尾款 */
function planStageLabel(index: number, total: number): string {
  if (index === 0) return '首期';
  if (index === total - 1) return '尾款';
  return `第 ${index + 1} 期`;
}

/** 分期付款条件 */
function planCondition(index: number, total: number): string {
  if (index === 0) return '合同签订生效后支付';
  if (index === total - 1) return '验收合格后支付';
  return `完成第 ${index} 阶段履约后支付`;
}

/* ------------------------------------------------------------------ */
/* 主构建                                                              */
/* ------------------------------------------------------------------ */

export interface SeedDatabase {
  counterparties: Counterparty[];
  contracts: Contract[];
  parties: ContractParty[];
  plans: PaymentPlan[];
  records: PaymentRecord[];
  invoices: Invoice[];
  tasks: FulfillmentTask[];
  followups: FollowupRecord[];
  changes: ContractChange[];
  risks: ContractRisk[];
  archives: ArchiveRecord[];
  attachments: ContractAttachment[];
  logs: ContractLog[];
  related: RelatedContract[];
  templates: ContractTemplate[];
  /* ---- 合同协同域（条款 / 版本 / 签署） ---- */
  clauses: Clause[];
  contractClauses: ContractClauseRef[];
  versions: ContractVersion[];
  signatures: Signature[];
}

// 演示数据生成器：合同各子域（付款计划/发票/任务/变更/风险/档案）在一个循环里铺开，
// 拆分只会把共享的局部变量搬来搬去，故此处豁免复杂度限制。
// eslint-disable-next-line complexity
function buildContracts(): SeedDatabase {
  const db: SeedDatabase = {
    counterparties: [],
    contracts: [],
    parties: [],
    plans: [],
    records: [],
    invoices: [],
    tasks: [],
    followups: [],
    changes: [],
    risks: [],
    archives: [],
    attachments: [],
    logs: [],
    related: [],
    templates: [],
    clauses: [],
    contractClauses: [],
    versions: [],
    signatures: []
  };

  // 相对方（带合作统计）
  db.counterparties = counterpartySeeds.map((cp, i) => ({
    ...cp,
    cooperationCount: randInt(rng, 1, 18 - i),
    cooperationAmount: randAmount(rng, 100_000, 80_000_000),
    riskFlag: cp.creditLevel === 'D' || (cp.creditLevel === 'C' && rng() > 0.5)
  }));

  // 合同（约 46 份）
  const statusPool: ContractStatus[] = [
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'active',
    'completed',
    'completed',
    'completed',
    'completed',
    'completed',
    'completed',
    'completed',
    'archived',
    'archived',
    'archived',
    'archived',
    'pending',
    'pending',
    'pending',
    'draft',
    'draft',
    'draft',
    'terminated',
    'terminated',
    'terminated',
    'terminated',
    'terminated',
    'void',
    'void',
    'void',
    'void'
  ];

  const total = statusPool.length;

  for (let i = 0; i < total; i += 1) {
    const type = pickOne(rng, CONTRACT_TYPES);
    const status = statusPool[i];
    const counter = db.counterparties[i % db.counterparties.length];
    const otherCounter = db.counterparties[(i + 5) % db.counterparties.length];
    const isCustomerSide = counter.type === 'customer' || counter.type === 'partner';
    const isNdaOrLabor = type === 'nda' || type === 'labor';
    const amount = type === 'nda' ? 0 : randAmount(rng, TYPE_STRATEGY[type].min, TYPE_STRATEGY[type].max);

    const signDate = offsetDate(TODAY, -randInt(rng, 30, 720));
    const effectiveDate = offsetDate(signDate, randInt(rng, 0, 15));
    const [minM, maxM] = TYPE_STRATEGY[type].months;
    const expiryDate =
      type === 'nda' ? offsetDate(effectiveDate, 365) : offsetDate(effectiveDate, randInt(rng, minM, maxM) * 30);

    const dept = pickOne(rng, DEPARTMENTS);
    const owner = pickOne(rng, STAFF_POOL);
    const name = pickOne(rng, NAME_BY_TYPE[type]);

    const contractNo = `HT-${YEAR}-${String(i + 1).padStart(4, '0')}`;
    const contractId = `ct_${String(i + 1).padStart(3, '0')}`;

    // ---- 归档 / 终止 / 作废 等状态对日期的纠正 ----
    let finalExpiry = expiryDate;
    if (status === 'completed' || status === 'archived') {
      finalExpiry = offsetDate(TODAY, -randInt(rng, 5, 200));
    }
    if (status === 'terminated' || status === 'void') {
      finalExpiry = offsetDate(TODAY, -randInt(rng, 30, 300));
    }
    if (status === 'active' && rng() > 0.55) {
      // 部分履行中合同临近/已过到期日，形成预警数据
      finalExpiry = offsetDate(TODAY, randInt(rng, -20, 40));
    }

    let riskLevel: RiskLevel;
    if (status === 'void' || status === 'terminated') {
      riskLevel = rng() > 0.5 ? 'high' : 'medium';
    } else if (amount > 5_000_000) {
      riskLevel = rng() > 0.4 ? 'high' : 'medium';
    } else {
      riskLevel = pickOne(rng, ['low', 'low', 'medium'] as RiskLevel[]);
    }

    const keyClauses = [
      CLAUSE_POOL[randInt(rng, 0, 2)],
      CLAUSE_POOL[randInt(rng, 3, 5)],
      CLAUSE_POOL[randInt(rng, 6, 7)]
    ];

    const contract: Contract = {
      id: contractId,
      contractNo,
      name,
      type,
      status,
      amount,
      currency: 'CNY',
      partyA: isCustomerSide ? '思软信息科技集团有限公司' : counter.name,
      partyB: isCustomerSide ? counter.name : '思软信息科技集团有限公司',
      signDate,
      effectiveDate,
      expiryDate: finalExpiry,
      owner,
      ownerDept: dept,
      mainContent: `本合同约定${name}相关事宜，合同金额${amount > 0 ? `人民币 ${amount.toLocaleString('zh-CN')} 元` : '不涉及交易金额'}，双方在平等自愿基础上签订并共同遵守。`,
      keyClauses: keyClauses.map(c => `${c.title}：${c.text}`),
      settlementClause: CLAUSE_POOL[0].text,
      source: rng() > 0.6 ? 'template' : 'manual',
      paymentAmount: 0,
      receivedAmount: 0,
      invoicedAmount: 0,
      riskLevel,
      updatedAt: offsetDate(TODAY, -randInt(rng, 0, 15)),
      totalPlanAmount: 0,
      planCount: 0
    };
    db.contracts.push(contract);

    // ---- 相对方（合同参与方）----
    db.parties.push(
      {
        id: `cp_party_${i}_A`,
        contractId,
        role: 'A',
        counterpartyId: isCustomerSide ? 'cp_company' : counter.id,
        name: isCustomerSide ? '思软信息科技集团有限公司' : counter.name,
        contactName: isCustomerSide ? owner : counter.contactName,
        contactPhone: isCustomerSide ? '13800000000' : counter.contactPhone
      },
      {
        id: `cp_party_${i}_B`,
        contractId,
        role: 'B',
        counterpartyId: counter.id,
        name: counter.name,
        contactName: counter.contactName,
        contactPhone: counter.contactPhone
      },
      ...(isNdaOrLabor
        ? []
        : [
            {
              id: `cp_party_${i}_C`,
              contractId,
              role: 'C',
              counterpartyId: otherCounter.id,
              name: otherCounter.name,
              contactName: otherCounter.contactName,
              contactPhone: otherCounter.contactPhone
            } as ContractParty
          ])
    );

    // ---- 操作日志（时间轴）----
    db.logs.push(
      {
        id: `log_${i}_1`,
        contractId,
        action: '创建合同',
        operator: owner,
        operatorDept: dept,
        time: signDate,
        detail: `由 ${owner} 在 ${dept} 创建合同《${name}》`
      },
      {
        id: `log_${i}_2`,
        contractId,
        action: '签订生效',
        operator: owner,
        operatorDept: dept,
        time: effectiveDate,
        detail: '双方完成签署，合同生效'
      },
      {
        id: `log_${i}_3`,
        contractId,
        action: '更新合同',
        operator: pickOne(rng, STAFF_POOL),
        operatorDept: dept,
        time: offsetDate(TODAY, -randInt(rng, 1, 30)),
        detail: '更新合同履约信息与收付款状态'
      }
    );
    if (status === 'archived') {
      db.logs.push({
        id: `log_${i}_4`,
        contractId,
        action: '归档',
        operator: owner,
        operatorDept: '档案室',
        time: offsetDate(TODAY, -randInt(rng, 10, 90)),
        detail: '合同纸质与电子档案归档入库'
      });
    }
    if (status === 'terminated') {
      db.logs.push({
        id: `log_${i}_4`,
        contractId,
        action: '终止合同',
        operator: owner,
        operatorDept: dept,
        time: offsetDate(TODAY, -randInt(rng, 10, 120)),
        detail: '双方书面确认提前终止合同'
      });
    }
    if (status === 'void') {
      db.logs.push({
        id: `log_${i}_4`,
        contractId,
        action: '作废合同',
        operator: pickOne(rng, STAFF_POOL),
        operatorDept: dept,
        time: offsetDate(TODAY, -randInt(rng, 10, 120)),
        detail: '合同因故作废并加盖作废章'
      });
    }

    // ---- 附件 ----
    const attachCount = randInt(rng, 2, 4);
    for (let a = 0; a < attachCount; a += 1) {
      db.attachments.push({
        id: `att_${i}_${a}`,
        contractId,
        name: pickOne(rng, ATTACHMENT_NAMES),
        type: pickOne(rng, ['scan', 'electronic', 'stamp', 'invoice_image', 'other'] as const),
        size: randInt(rng, 120_000, 8_000_000),
        uploader: pickOne(rng, STAFF_POOL),
        uploadTime: offsetDate(TODAY, -randInt(rng, 3, 200)),
        version: 1
      });
    }

    // ---- 收付款计划 + 记录（金额口径自洽）----
    if (amount > 0) {
      const planCount = randInt(rng, 2, 5);
      const batchDates: string[] = [];
      let cursor = effectiveDate;
      for (let p = 0; p < planCount; p += 1) {
        cursor = offsetDate(cursor, randInt(rng, 20, 60));
        batchDates.push(cursor);
      }

      // 各期比例合计必须为 100%：前 n-1 期随机，尾期取差额；百分比取整后由尾期吸收误差
      const rawRatios = Array.from({ length: Math.max(1, planCount - 1) }, () => randFloat(rng, 0.15, 0.35));
      const rawSum = rawRatios.reduce((a, b) => a + b, 0);
      const scale = rawSum > 0.85 ? 0.85 / rawSum : 1;
      const pcts = [...rawRatios.map(r => r * scale * 100), 100 - rawSum * scale * 100].map(v => Math.round(v));
      pcts[pcts.length - 1] = 100 - pcts.slice(0, -1).reduce((a, b) => a + b, 0);
      for (let p = 0; p < planCount; p += 1) {
        const pct = pcts[p] ?? 0;
        const ratio = pct / 100;
        const planAmount = Number((amount * ratio).toFixed(2));
        const planDate = batchDates[p];
        const direction: PayDirection = isCustomerSide ? 'receive' : 'pay';

        let planStatus: PlanStatus;
        let paidAmount = 0;
        const isPast = dayjs(planDate).isBefore(dayjs(TODAY), 'day');

        if (status === 'completed' || status === 'archived') {
          planStatus = 'settled';
          paidAmount = planAmount;
        } else if (isPast) {
          planStatus = rng() > 0.4 ? 'settled' : 'overdue';
          paidAmount = planStatus === 'settled' ? planAmount : 0;
        } else {
          planStatus = 'pending';
          paidAmount = 0;
        }

        db.plans.push({
          id: `plan_${i}_${p}`,
          contractId,
          direction,
          batchNo: p + 1,
          name: `${planStageLabel(p, planCount)}${direction === 'receive' ? '收款' : '付款'}`,
          ratio: pct,
          amount: planAmount,
          planDate,
          condition: planCondition(p, planCount),
          status: planStatus,
          paidAmount
        });

        // 记录
        if (paidAmount > 0) {
          const recordStatus: RecordStatus = 'success';
          db.records.push({
            id: `rec_${i}_${p}`,
            contractId,
            direction,
            planId: `plan_${i}_${p}`,
            amount: paidAmount,
            payDate: (() => {
              const d = offsetDate(planDate, randInt(rng, -3, 5));
              return d > TODAY ? TODAY : d;
            })(),
            method: pickOne(rng, ['银行转账', '银行承兑汇票', '电汇', '支票']),
            accountName: isCustomerSide ? counter.name : '思软信息科技集团有限公司',
            accountNo: isCustomerSide ? counter.bankAccount : '1101010100110011',
            payer: isCustomerSide ? counter.name : '思软信息科技集团有限公司',
            payee: isCustomerSide ? '思软信息科技集团有限公司' : counter.name,
            status: recordStatus,
            remark: `${contractNo} 第 ${p + 1} 期${direction === 'receive' ? '收款' : '付款'}`
          });
        }
      }
      contract.totalPlanAmount = db.plans.filter(p => p.contractId === contractId).reduce((s, p) => s + p.amount, 0);
      contract.planCount = planCount;
      contract.paymentAmount = db.records
        .filter(r => r.contractId === contractId && r.direction === 'pay')
        .reduce((s, r) => s + r.amount, 0);
      contract.receivedAmount = db.records
        .filter(r => r.contractId === contractId && r.direction === 'receive')
        .reduce((s, r) => s + r.amount, 0);

      // ---- 发票（与已核销金额挂钩）----
      const planAmountSum = db.plans
        .filter(p => p.contractId === contractId && p.status !== 'pending')
        .reduce((s, p) => s + p.amount, 0);
      if (planAmountSum > 0) {
        const invoiceCount = randInt(rng, Math.min(2, planCount - 1 || 1), planCount);
        const perInvoice = planAmountSum / invoiceCount;
        for (let v = 0; v < invoiceCount; v += 1) {
          const invAmount =
            v === invoiceCount - 1
              ? Number((planAmountSum - perInvoice * (invoiceCount - 1)).toFixed(2))
              : Number(perInvoice.toFixed(2));
          const taxRate = pickOne(rng, [0.06, 0.09, 0.13]);
          let invStatus: InvoiceStatus = 'to_issue';
          if (status === 'completed' || status === 'archived' || rng() > 0.5)
            invStatus = pickOne(rng, ['issued', 'verified'] as InvoiceStatus[]);
          db.invoices.push({
            id: `inv_${i}_${v}`,
            contractId,
            direction: isCustomerSide ? 'receive' : 'pay',
            type: pickOne(rng, ['vat_special', 'vat_normal', 'electronic'] as const),
            invoiceNo: `INV-${randInt(rng, 10000000, 99000000)}`,
            amount: invAmount,
            taxRate,
            taxAmount: Number((invAmount * taxRate).toFixed(2)),
            total: Number((invAmount * (1 + taxRate)).toFixed(2)),
            issueDate: offsetDate(TODAY, -randInt(rng, 5, 120)),
            status: invStatus,
            planId: `plan_${i}_${v % planCount}`,
            buyer: isCustomerSide ? '思软信息科技集团有限公司' : counter.name,
            seller: isCustomerSide ? counter.name : '思软信息科技集团有限公司'
          });
        }
        contract.invoicedAmount = db.invoices
          .filter(v => v.contractId === contractId && v.status !== 'to_issue')
          .reduce((s, v) => s + v.amount, 0);
      }

      // ---- 履约任务 ----
      const taskCount = randInt(rng, status === 'active' ? 2 : 1, 3);
      const taskTypes = ['milestone', 'delivery', 'acceptance', 'maintenance'] as const;
      for (let t = 0; t < taskCount; t += 1) {
        const dueDate = offsetDate(effectiveDate, randInt(rng, 30, 320));
        const isPastTask = dayjs(dueDate).isBefore(dayjs(TODAY), 'day');
        let taskStatus: TaskStatus;
        if (status === 'draft' || status === 'pending') taskStatus = 'todo';
        else if (isPastTask) taskStatus = rng() > 0.35 ? 'done' : 'overdue';
        else taskStatus = pickOne(rng, ['doing', 'doing', 'todo'] as TaskStatus[]);
        let progress = 0;
        if (taskStatus === 'done') progress = 100;
        else if (taskStatus === 'doing') progress = randInt(rng, 30, 90);

        const taskId = `task_${i}_${t}`;
        db.tasks.push({
          id: taskId,
          contractId,
          title: pickOne(rng, [
            '完成项目需求确认与排期',
            '交付设备并安装调试',
            '系统上线与试运行',
            '组织甲方验收',
            '首年质保巡检',
            '提交阶段性交付物'
          ]),
          type: taskTypes[t % taskTypes.length],
          assignee: pickOne(rng, STAFF_POOL),
          dueDate,
          status: taskStatus,
          priority: pickOne(rng, ['high', 'medium', 'low'] as const),
          progress,
          followupCount: progress > 0 ? randInt(rng, 1, 4) : 0,
          description: `与合同《${name}》关联的履约节点，负责推进与跟踪。`
        });
        if (progress > 0) {
          const fCount = randInt(rng, 1, 3);
          for (let f = 0; f < fCount; f += 1) {
            db.followups.push({
              id: `fol_${i}_${t}_${f}`,
              taskId,
              content: pickOne(rng, [
                '已完成现场对接，进度正常',
                '客户确认需求，进入开发阶段',
                '等待对方材料补充',
                '本周内安排验收会议',
                '已通过邮件同步最新进展'
              ]),
              operator: pickOne(rng, STAFF_POOL),
              time: offsetDate(TODAY, -randInt(rng, 1, 45))
            });
          }
        }
      }

      // ---- 变更 ----
      if ((status === 'active' || status === 'completed' || status === 'terminated') && rng() > 0.45) {
        const changeType = pickOne(rng, ['amount', 'term', 'clause', 'party', 'other'] as ChangeType[]);
        db.changes.push({
          id: `chg_${i}_0`,
          contractId,
          type: changeType,
          reason: pickOne(rng, ['业务需求调整', '履约范围扩大', '双方协商一致', '甲方组织架构调整']),
          beforeValue:
            changeType === 'amount' ? `原金额 ¥${randAmount(rng, amount * 0.7, amount * 0.95)}` : '原约定内容',
          afterValue:
            changeType === 'amount' ? `新金额 ¥${randAmount(rng, amount * 1.05, amount * 1.3)}` : '补充协议更新后内容',
          applyBy: pickOne(rng, STAFF_POOL),
          applyTime: offsetDate(TODAY, -randInt(rng, 10, 180)),
          effectiveTime: offsetDate(TODAY, -randInt(rng, 5, 90)),
          supplementNo: `BC-${randInt(rng, 1000, 9999)}`,
          status: 'effective'
        });
      }

      // ---- 风险 ----
      if ((status === 'active' || status === 'terminated') && rng() > 0.35) {
        const riskLevelPick = riskLevel;
        let riskStatus: RiskStatus;
        if (riskLevelPick === 'high') riskStatus = rng() > 0.5 ? 'processing' : 'open';
        else riskStatus = rng() > 0.6 ? 'closed' : 'processing';
        const riskCategory = pickOne(rng, ['legal', 'finance', 'performance', 'compliance', 'other'] as const);
        const riskTexts: Record<string, string> = {
          legal: '合同条款存在法律适用争议风险，需法务复核',
          finance: '付款计划逾期，存在资金回收风险',
          performance: '乙方履约进度滞后，存在交付延期风险',
          compliance: '关键信息与备案数据不一致，存在合规风险',
          other: '外部环境变化可能影响合同履行'
        };
        db.risks.push({
          id: `risk_${i}_0`,
          contractId,
          title: pickOne(rng, ['付款逾期风险', '履约延期风险', '条款合规风险', '资金回收风险']),
          level: riskLevelPick,
          category: riskCategory,
          description: riskTexts[riskCategory],
          impact: pickOne(rng, ['影响当季现金流', '可能导致合同违约赔偿', '影响业务连续性', '可能引发法律诉讼']),
          suggestion: pickOne(rng, [
            '发起催收并保留书面证据',
            '与对方重新协商履约节点',
            '法务介入复核条款',
            '上报管理层决策'
          ]),
          status: riskStatus,
          owner: pickOne(rng, STAFF_POOL),
          createdAt: offsetDate(TODAY, -randInt(rng, 10, 120)),
          closedAt: riskStatus === 'closed' ? offsetDate(TODAY, -randInt(rng, 3, 40)) : undefined
        });
      }

      // ---- 归档 / 借阅 ----
      const archived = status === 'archived' || (status === 'completed' && rng() > 0.6);
      let archiveStatus: BorrowStatus = 'shelved';
      if (archived && rng() <= 0.3) archiveStatus = 'borrowed';
      const archiveRecord: ArchiveRecord = {
        id: `arc_${i}_0`,
        contractId,
        archived,
        archiveBox: archived ? `A-${randInt(rng, 1, 30)}-${randInt(rng, 1, 50)}` : '-',
        archiveTime: archived ? offsetDate(TODAY, -randInt(rng, 10, 160)) : undefined,
        status: archiveStatus
      };
      if (archiveStatus === 'borrowed') {
        archiveRecord.borrower = pickOne(rng, STAFF_POOL);
        archiveRecord.borrowTime = offsetDate(TODAY, -randInt(rng, 5, 70));
        archiveRecord.expectReturnTime = offsetDate(TODAY, randInt(rng, -10, 20));
        archiveRecord.returnTime = undefined;
        if (dayjs(archiveRecord.expectReturnTime).isBefore(dayjs(TODAY), 'day')) {
          archiveRecord.status = 'overdue_return';
        }
      }
      db.archives.push(archiveRecord);

      // ---- 关联合同 ----
      if (type === 'framework' && i + 1 < total) {
        db.related.push({
          id: `rel_${i}_0`,
          relationType: 'sub',
          contractNo: `HT-${YEAR}-${String(i + 2).padStart(4, '0')}`,
          name: `框架下子合同-${i + 2}`,
          amount: randAmount(rng, 100_000, 2_000_000),
          status: 'active'
        });
      }
      if ((type === 'sale' || type === 'purchase') && i > 0 && rng() > 0.75) {
        db.related.push({
          id: `rel_${i}_1`,
          relationType: 'supplement',
          contractNo: `BC-${randInt(rng, 1000, 9999)}`,
          name: `${contractNo} 补充协议`,
          amount: randAmount(rng, 10_000, 500_000),
          status: 'active'
        });
      }
    }
  }

  /* ---- 模板 ---- */
  const templateSeeds = [
    {
      id: 'tp_001',
      name: '标准销售合同模板',
      category: '销售类',
      riskLevel: 'low' as RiskLevel,
      description: '适用于常规产品销售，含标准交付与验收条款。'
    },
    {
      id: 'tp_002',
      name: '软件服务合同模板',
      category: '服务类',
      riskLevel: 'medium' as RiskLevel,
      description: '适用于软件开发与运维服务，含里程碑交付与知识产权条款。'
    },
    {
      id: 'tp_003',
      name: '框架采购协议模板',
      category: '采购类',
      riskLevel: 'medium' as RiskLevel,
      description: '适用于年度集中采购框架，支持子订单模式。'
    },
    {
      id: 'tp_004',
      name: '设备租赁合同模板',
      category: '租赁类',
      riskLevel: 'low' as RiskLevel,
      description: '适用于设备/场地租赁，含维保与押金条款。'
    },
    {
      id: 'tp_005',
      name: '保密协议（NDA）模板',
      category: '专项类',
      riskLevel: 'low' as RiskLevel,
      description: '单向/双向保密模板，含竞业限制可选条款。'
    },
    {
      id: 'tp_006',
      name: '劳务外包合同模板',
      category: '人力资源类',
      riskLevel: 'medium' as RiskLevel,
      description: '适用于驻场外包与劳务派遣，含管理与责任划分。'
    },
    {
      id: 'tp_007',
      name: '大额项目总包合同模板',
      category: '工程类',
      riskLevel: 'high' as RiskLevel,
      description: '适用于大额工程总包，含进度款、质保金与争议解决条款。'
    },
    {
      id: 'tp_008',
      name: '战略合作框架协议模板',
      category: '战略类',
      riskLevel: 'low' as RiskLevel,
      description: '适用于长期战略合作，含年度合作计划机制。'
    }
  ];
  db.templates = templateSeeds.map((t, idx) => ({
    ...t,
    useCount: randInt(rng, 8, 260 - idx * 10),
    sections: [
      { title: '合同主体', content: '甲方：___ 乙方：___，双方主体信息及授权代表。' },
      { title: '合同标的与范围', content: '约定合同标的、交付范围、技术规格与验收标准。' },
      { title: '金额与支付', content: '合同总价、开票要求、分期支付节点与付款条件。' },
      { title: '履约与质保', content: '交付计划、质保期限、售后服务与响应时效。' },
      { title: '违约与争议', content: '违约责任、赔偿上限、争议解决方式与适用法律。' }
    ],
    updatedAt: offsetDate(TODAY, -randInt(rng, 3, 120))
  }));

  // 条款库 / 合同条款引用 / 文本版本 / 签署方
  const collab = buildCollabSeed(db.contracts, db.templates);
  db.clauses = collab.clauses;
  db.contractClauses = collab.contractClauses;
  db.versions = collab.versions;
  db.signatures = collab.signatures;

  return db;
}

export const seedDatabase = buildContracts();
