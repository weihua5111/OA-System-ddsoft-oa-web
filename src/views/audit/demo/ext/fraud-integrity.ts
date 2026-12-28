/**
 * 20261225-chenweihua：W07 廉洁与利益冲突域演示内存库（reactive）。
 * 覆盖：利益冲突申报 / 礼品登记与上交 / 廉洁承诺签署 / 廉洁关系图谱。
 * 演示态申报、审批、礼品上交退回报备、承诺签署、图谱定位等操作实时改写本内存库，
 * resetFraudIntegrityDemo() 复位。页面只经 api/fraud-integrity-ext-api.ts 访问。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

/** 演示态操作日期取浏览器真实当天，新增/流转记录不写死日期 */
function demoToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------------- 枚举与类型 ----------------

export type ConflictStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED';
export type ConflictApproveAction = 'APPROVED' | 'REJECTED';
export type RelationType = '配偶' | '父母' | '子女' | '兄弟姐妹' | '本人' | '其他亲属';

export interface ConflictDecl {
  id: string;
  code: string;
  applicant: string;
  post: string;
  relatedCompany: string;
  relationType: RelationType;
  amount: number;
  note: string;
  year: number;
  status: ConflictStatus;
  applyDate: string;
  approver: string;
  flowNote: string;
}

export type GiftStatus = 'REGISTERED' | 'REPORTED' | 'HANDED' | 'RETURNED';
export type GiftType = '礼品' | '礼金' | '有价证券' | '宴请' | '其他';

export interface GiftItem {
  id: string;
  code: string;
  name: string;
  type: GiftType;
  giver: string;
  giverUnit: string;
  value: number;
  status: GiftStatus;
  registerDate: string;
  desc: string;
}

export interface CommitmentVersion {
  id: string;
  code: string;
  title: string;
  publishDate: string;
  content: string;
  required: boolean;
}

export interface CommitmentSign {
  id: string;
  versionId: string;
  version: string;
  applicant: string;
  signDate: string;
  method: string;
  signature: string;
  status: 'SIGNED' | 'PENDING';
}

export type GraphNodeKind = 'EMPLOYEE' | 'SUPPLIER' | 'ACCOUNT';

export interface GraphNode {
  id: string;
  label: string;
  kind: GraphNodeKind;
  note: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  label: string;
}

// ---------------- 内存状态 ----------------

const state = reactive({
  conflicts: [] as ConflictDecl[],
  gifts: [] as GiftItem[],
  versions: [] as CommitmentVersion[],
  signs: [] as CommitmentSign[],
  nodes: [] as GraphNode[],
  edges: [] as GraphEdge[]
});

let conflictSeq = 0;
let giftSeq = 0;
let signSeq = 0;

function seedConflicts(): ConflictDecl[] {
  return [
    {
      id: 'cf-01',
      code: 'CF-2026-01',
      applicant: '王建国',
      post: '总部财务部 · 资金主管',
      relatedCompany: '杭州顺达建材有限公司',
      relationType: '配偶',
      amount: 120,
      note: '配偶持股的建材公司与集团存在供应商往来，按制度主动申报并回避相关结算审批。',
      year: 2026,
      status: 'PENDING',
      applyDate: '2026-12-18',
      approver: '纪检监察部',
      flowNote: '申报待审批，审批前暂不参与相关供应商结算。'
    },
    {
      id: 'cf-02',
      code: 'CF-2026-02',
      applicant: '李秀兰',
      post: '华东分公司 · 综合岗',
      relatedCompany: '上海恒信物流有限公司',
      relationType: '兄弟姐妹',
      amount: 80,
      note: '兄弟姐妹经营的物流公司承接外部业务，与本岗位采购无直接关联，申报备查。',
      year: 2026,
      status: 'APPROVED',
      applyDate: '2026-11-30',
      approver: '纪检监察部',
      flowNote: '审批通过，按申报内容执行回避与定期报备。'
    },
    {
      id: 'cf-03',
      code: 'CF-2026-03',
      applicant: '张志强',
      post: '北方装备制造公司 · 仓储主管',
      relatedCompany: '天津鑫源五金贸易行',
      relationType: '子女',
      amount: 45,
      note: '子女经营五金贸易行，未向本公司供货，年度申报备案。',
      year: 2026,
      status: 'APPROVED',
      applyDate: '2026-11-22',
      approver: '审计监察部',
      flowNote: '审批通过，纳入年度利益冲突复核清单。'
    },
    {
      id: 'cf-04',
      code: 'CF-2026-04',
      applicant: '陈淑芬',
      post: '总部采购中心 · 采购岗',
      relatedCompany: '佛山联发管件有限公司',
      relationType: '本人',
      amount: 260,
      note: '本人在管件供应商持股，申报后申请调离采购岗位。',
      year: 2026,
      status: 'REJECTED',
      applyDate: '2026-12-05',
      approver: '纪检监察部',
      flowNote: '本人持股供应商与本岗位存在直接利益冲突，不予保留采购岗位。'
    },
    {
      id: 'cf-05',
      code: 'CF-2026-05',
      applicant: '刘德海',
      post: '华南供应链管理部 · 计划岗',
      relatedCompany: '广州丰达包装材料有限公司',
      relationType: '父母',
      amount: 30,
      note: '父母参股包装材料公司，与本岗位计划排产无直接业务往来，主动申报。',
      year: 2026,
      status: 'PENDING',
      applyDate: '2026-12-20',
      approver: '纪检监察部',
      flowNote: '申报待审批，待核实往来业务情况。'
    },
    {
      id: 'cf-06',
      code: 'CF-2026-06',
      applicant: '赵桂英',
      post: '西南工程公司 · 采购岗',
      relatedCompany: '成都路桥建材供应站',
      relationType: '其他亲属',
      amount: 60,
      note: '表亲经营的建材供应站曾参与报价，已在评审中回避，申报备案。',
      year: 2026,
      status: 'APPROVED',
      applyDate: '2026-10-28',
      approver: '审计监察部',
      flowNote: '审批通过，后续报价评审继续回避。'
    },
    {
      id: 'cf-07',
      code: 'CF-2026-07',
      applicant: '孙立军',
      post: '华中建设公司 · 技术岗',
      relatedCompany: '武汉科创设备租赁有限公司',
      relationType: '配偶',
      amount: 150,
      note: '配偶在外经营设备租赁公司，尚未形成与本公司业务往来，填报草稿待补充。',
      year: 2026,
      status: 'DRAFT',
      applyDate: '2026-12-24',
      approver: '—',
      flowNote: '草稿暂存，补充说明后再提交审批。'
    },
    {
      id: 'cf-08',
      code: 'CF-2026-08',
      applicant: '周敏',
      post: '华东分公司 · 销售岗',
      relatedCompany: '南京恒通贸易有限公司',
      relationType: '兄弟姐妹',
      amount: 20,
      note: '兄弟姐妹经营贸易公司，未承接本公司销售业务，年度申报。',
      year: 2026,
      status: 'APPROVED',
      applyDate: '2026-09-16',
      approver: '审计监察部',
      flowNote: '审批通过，年度复核无新增往来。'
    }
  ];
}

function seedGifts(): GiftItem[] {
  return [
    {
      id: 'gf-01',
      code: 'GF-2026-01',
      name: '茶叶礼盒两盒',
      type: '礼品',
      giver: '山东鲁源酒水经销部',
      giverUnit: '外部供应商',
      value: 860,
      status: 'REGISTERED',
      registerDate: '2026-11-08',
      desc: '拜访合作商户时收受，已登记台账，按规定可予退回。'
    },
    {
      id: 'gf-02',
      code: 'GF-2026-02',
      name: '购物卡两张（面值 1000 元）',
      type: '有价证券',
      giver: '郑州恒达机电公司',
      giverUnit: '外部供应商',
      value: 2000,
      status: 'REPORTED',
      registerDate: '2026-11-15',
      desc: '年终走访时赠送，已向纪检监察部门报备，待统一上交。'
    },
    {
      id: 'gf-03',
      code: 'GF-2026-03',
      name: '年终商务宴请',
      type: '宴请',
      giver: '深圳恒信装饰工程公司',
      giverUnit: '外部合作方',
      value: 1800,
      status: 'RETURNED',
      registerDate: '2026-12-02',
      desc: '私人宴请邀请已婉拒并登记，未接受宴请安排。'
    },
    {
      id: 'gf-04',
      code: 'GF-2026-04',
      name: '定制商务手表一块',
      type: '礼品',
      giver: '宁波海天密封件厂',
      giverUnit: '外部供应商',
      value: 3600,
      status: 'HANDED',
      registerDate: '2026-10-26',
      desc: '价值超过登记上限，已上交纪检监察部门集中保管。'
    },
    {
      id: 'gf-05',
      code: 'GF-2026-05',
      name: '春节礼金信封',
      type: '礼金',
      giver: '未注明单位',
      giverUnit: '外部人员',
      value: 5000,
      status: 'HANDED',
      registerDate: '2026-02-10',
      desc: '拜年礼金已当场拒收未果，事后全额上交并登记。'
    },
    {
      id: 'gf-06',
      code: 'GF-2026-06',
      name: '笔记本电脑一台',
      type: '礼品',
      giver: '北京华控系统集成公司',
      giverUnit: '外部供应商',
      value: 6800,
      status: 'RETURNED',
      registerDate: '2026-09-18',
      desc: '设备已退回供应商，相关往来按制度重新评审。'
    },
    {
      id: 'gf-07',
      code: 'GF-2026-07',
      name: '水果礼盒与干果礼盒',
      type: '礼品',
      giver: '本地合作餐饮商户',
      giverUnit: '外部合作方',
      value: 520,
      status: 'REGISTERED',
      registerDate: '2026-12-10',
      desc: '节日礼节性赠送，已登记台账，后续按规定处理。'
    },
    {
      id: 'gf-08',
      code: 'GF-2026-08',
      name: '加油卡三张',
      type: '有价证券',
      giver: '西安路桥配套公司',
      giverUnit: '外部供应商',
      value: 3000,
      status: 'REPORTED',
      registerDate: '2026-11-28',
      desc: '随回访赠送，已报备并纳入上交计划。'
    },
    {
      id: 'gf-09',
      code: 'GF-2026-09',
      name: '中秋月饼礼盒',
      type: '礼品',
      giver: '苏州恒丰建材商行',
      giverUnit: '外部供应商',
      value: 460,
      status: 'RETURNED',
      registerDate: '2026-09-25',
      desc: '月饼礼盒已退回，供应商往来价格与质量重新复核。'
    },
    {
      id: 'gf-10',
      code: 'GF-2026-10',
      name: '商务宴请两餐',
      type: '宴请',
      giver: '合肥顺达工程配套公司',
      giverUnit: '外部合作方',
      value: 2400,
      status: 'REGISTERED',
      registerDate: '2026-12-16',
      desc: '工作餐招待已登记，超出标准部分由个人承担。'
    }
  ];
}

function seedVersions(): CommitmentVersion[] {
  return [
    {
      id: 'cv-01',
      code: 'CV-2026-V1',
      title: '2026 版员工廉洁从业承诺书',
      publishDate: '2026-01-10',
      content: '承诺遵守廉洁从业各项规定，不收受供应商财物、不利用职权谋取私利、如实申报利益冲突。',
      required: true
    },
    {
      id: 'cv-02',
      code: 'CV-2025-V1',
      title: '2025 版员工廉洁从业承诺书',
      publishDate: '2025-01-08',
      content: '上一版通用廉洁从业承诺，留存归档备查。',
      required: false
    },
    {
      id: 'cv-03',
      code: 'CV-2026-V2',
      title: '2026 版领导干部廉洁从业承诺书',
      publishDate: '2026-03-12',
      content: '领导干部额外承诺：管好亲属与身边人员、不插手工程招标与物资采购、自觉接受监督。',
      required: true
    },
    {
      id: 'cv-04',
      code: 'CV-2026-V3',
      title: '采购岗位廉洁专项承诺书',
      publishDate: '2026-05-20',
      content: '采购岗位专项承诺：不拆分采购规避招标、不收受回扣、不向关联方输送利益、主动报备异常接待。',
      required: true
    }
  ];
}

function seedSigns(): CommitmentSign[] {
  return [
    {
      id: 'sg-01',
      versionId: 'cv-01',
      version: 'CV-2026-V1',
      applicant: '王建国',
      signDate: '2026-01-12',
      method: '电子签名',
      signature: '王建国',
      status: 'SIGNED'
    },
    {
      id: 'sg-02',
      versionId: 'cv-01',
      version: 'CV-2026-V1',
      applicant: '李秀兰',
      signDate: '2026-01-15',
      method: '纸质签署',
      signature: '李秀兰',
      status: 'SIGNED'
    },
    {
      id: 'sg-03',
      versionId: 'cv-03',
      version: 'CV-2026-V2',
      applicant: '王建国',
      signDate: '2026-03-14',
      method: '电子签名',
      signature: '王建国',
      status: 'SIGNED'
    },
    {
      id: 'sg-04',
      versionId: 'cv-04',
      version: 'CV-2026-V3',
      applicant: '陈淑芬',
      signDate: '2026-05-22',
      method: '电子签名',
      signature: '陈淑芬',
      status: 'SIGNED'
    },
    {
      id: 'sg-05',
      versionId: 'cv-02',
      version: 'CV-2025-V1',
      applicant: '李秀兰',
      signDate: '2025-01-10',
      method: '纸质签署',
      signature: '李秀兰',
      status: 'SIGNED'
    },
    {
      id: 'sg-06',
      versionId: 'cv-01',
      version: 'CV-2026-V1',
      applicant: '赵桂英',
      signDate: '2026-01-18',
      method: '电子签名',
      signature: '赵桂英',
      status: 'SIGNED'
    },
    {
      id: 'sg-07',
      versionId: 'cv-03',
      version: 'CV-2026-V2',
      applicant: '孙立军',
      signDate: '',
      method: '',
      signature: '',
      status: 'PENDING'
    },
    {
      id: 'sg-08',
      versionId: 'cv-04',
      version: 'CV-2026-V3',
      applicant: '王建国',
      signDate: '',
      method: '',
      signature: '',
      status: 'PENDING'
    }
  ];
}

function seedGraph(): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const nodes: GraphNode[] = [
    { id: 'emp-01', label: '王建国（财务部）', kind: 'EMPLOYEE', note: '资金主管，配偶持股供应商' },
    { id: 'emp-02', label: '陈淑芬（采购中心）', kind: 'EMPLOYEE', note: '采购岗，本人持股供应商' },
    { id: 'emp-03', label: '刘德海（供应链部）', kind: 'EMPLOYEE', note: '计划岗，父母参股供应商' },
    { id: 'emp-04', label: '赵桂英（西南采购）', kind: 'EMPLOYEE', note: '采购岗，亲属关联供应站' },
    { id: 'emp-05', label: '周敏（华东销售）', kind: 'EMPLOYEE', note: '销售岗，兄弟姐妹经营贸易公司' },
    { id: 'sup-01', label: '杭州顺达建材', kind: 'SUPPLIER', note: '配偶持股，建材供应' },
    { id: 'sup-02', label: '佛山联发管件', kind: 'SUPPLIER', note: '本人持股，管件供应' },
    { id: 'sup-03', label: '广州丰达包装', kind: 'SUPPLIER', note: '父母参股，包装材料' },
    { id: 'sup-04', label: '成都路桥建材', kind: 'SUPPLIER', note: '表亲经营，建材供应' },
    { id: 'sup-05', label: '南京恒通贸易', kind: 'SUPPLIER', note: '兄弟姐妹经营，贸易往来' },
    { id: 'acc-01', label: '收款账户 尾号4821', kind: 'ACCOUNT', note: '顺达建材对公收款账户' },
    { id: 'acc-02', label: '回款账户 尾号2096', kind: 'ACCOUNT', note: '联发管件回款账户' },
    { id: 'acc-03', label: '收款账户 尾号6615', kind: 'ACCOUNT', note: '丰达包装收款账户' },
    { id: 'acc-04', label: '结算账户 尾号7730', kind: 'ACCOUNT', note: '恒通贸易结算账户' }
  ];
  const edges: GraphEdge[] = [
    { from: 'emp-01', to: 'sup-01', label: '配偶持股' },
    { from: 'sup-01', to: 'acc-01', label: '对公收款' },
    { from: 'emp-02', to: 'sup-02', label: '本人持股' },
    { from: 'sup-02', to: 'acc-02', label: '回款归集' },
    { from: 'emp-03', to: 'sup-03', label: '父母参股' },
    { from: 'sup-03', to: 'acc-03', label: '对公收款' },
    { from: 'emp-04', to: 'sup-04', label: '亲属关联' },
    { from: 'emp-05', to: 'sup-05', label: '兄弟姐妹经营' },
    { from: 'sup-05', to: 'acc-04', label: '往来结算' }
  ];
  return { nodes, edges };
}

export function resetFraudIntegrityDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  state.conflicts = clone(seedConflicts());
  state.gifts = clone(seedGifts());
  state.versions = clone(seedVersions());
  state.signs = clone(seedSigns());
  const g = seedGraph();
  state.nodes = clone(g.nodes);
  state.edges = clone(g.edges);
  conflictSeq = state.conflicts.length;
  giftSeq = state.gifts.length;
  signSeq = state.signs.length;
}

resetFraudIntegrityDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 利益冲突申报 ----------------

export interface ConflictQuery {
  year?: number | null;
  status?: ConflictStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function conflictPage(query: ConflictQuery): PageData<ConflictDecl> {
  const text = kw(query.keyword);
  const list = state.conflicts.filter(c => {
    if (query.year && c.year !== Number(query.year)) return false;
    if (query.status && c.status !== query.status) return false;
    if (text && ![c.code, c.applicant, c.post, c.relatedCompany, c.relationType].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function conflictDetail(id: string): ConflictDecl {
  const c = state.conflicts.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CF-404 申报记录不存在');
  return { ...c };
}

export interface ConflictCreateCmd {
  post: string;
  relatedCompany: string;
  relationType: RelationType;
  amount: number;
  note: string;
}

export function conflictCreate(cmd: ConflictCreateCmd): string {
  if (!cmd.relatedCompany.trim()) throw new Error('AUD-CF-400 关联企业名称不能为空');
  if (!cmd.post.trim()) throw new Error('AUD-CF-400 当前岗位不能为空');
  conflictSeq += 1;
  const decl: ConflictDecl = {
    id: `cf-${conflictSeq}`,
    code: `CF-2026-${String(conflictSeq).padStart(2, '0')}`,
    applicant: '王建国',
    post: cmd.post.trim(),
    relatedCompany: cmd.relatedCompany.trim(),
    relationType: cmd.relationType,
    amount: Number(cmd.amount) || 0,
    note: cmd.note.trim(),
    year: new Date().getFullYear(),
    status: 'PENDING',
    applyDate: demoToday(),
    approver: '纪检监察部',
    flowNote: '申报已提交，等待审批流转。'
  };
  state.conflicts.unshift(decl);
  return decl.id;
}

export function conflictApprove(id: string, action: ConflictApproveAction, note: string): void {
  const c = state.conflicts.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CF-404 申报记录不存在');
  if (c.status !== 'PENDING') throw new Error('AUD-CF-409 仅待审批申报可执行审批');
  c.status = action;
  c.flowNote =
    note.trim() || (action === 'APPROVED' ? '审批通过，按申报内容执行回避。' : '存在直接利益冲突，不予保留相关岗位。');
}

// ---------------- 礼品登记与上交 ----------------

export interface GiftQuery {
  status?: GiftStatus | null;
  type?: GiftType | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function giftPage(query: GiftQuery): PageData<GiftItem> {
  const text = kw(query.keyword);
  const list = state.gifts.filter(g => {
    if (query.status && g.status !== query.status) return false;
    if (query.type && g.type !== query.type) return false;
    if (text && ![g.code, g.name, g.giver, g.giverUnit, g.desc].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function giftStats(): Record<string, number> {
  const out: Record<string, number> = { total: 0, registered: 0, reported: 0, handed: 0, returned: 0 };
  for (const g of state.gifts) {
    out.total += 1;
    if (g.status === 'REGISTERED') out.registered += 1;
    else if (g.status === 'REPORTED') out.reported += 1;
    else if (g.status === 'HANDED') out.handed += 1;
    else if (g.status === 'RETURNED') out.returned += 1;
  }
  return out;
}

export interface GiftCreateCmd {
  name: string;
  type: GiftType;
  giver: string;
  giverUnit: string;
  value: number;
  desc: string;
}

export function giftCreate(cmd: GiftCreateCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-GF-400 礼品名称不能为空');
  giftSeq += 1;
  const gift: GiftItem = {
    id: `gf-${giftSeq}`,
    code: `GF-2026-${String(giftSeq).padStart(2, '0')}`,
    name: cmd.name.trim(),
    type: cmd.type,
    giver: cmd.giver.trim() || '未注明人员',
    giverUnit: cmd.giverUnit.trim() || '外部人员',
    value: Number(cmd.value) || 0,
    status: 'REGISTERED',
    registerDate: demoToday(),
    desc: cmd.desc.trim()
  };
  state.gifts.unshift(gift);
  return gift.id;
}

export function giftHand(id: string): void {
  const g = state.gifts.find(x => x.id === id || x.code === id);
  if (!g) throw new Error('AUD-GF-404 礼品记录不存在');
  if (g.status === 'HANDED') throw new Error('AUD-GF-409 已上交礼品不可重复操作');
  g.status = 'HANDED';
}

export function giftReturn(id: string): void {
  const g = state.gifts.find(x => x.id === id || x.code === id);
  if (!g) throw new Error('AUD-GF-404 礼品记录不存在');
  if (g.status === 'RETURNED') throw new Error('AUD-GF-409 已退回礼品不可重复操作');
  g.status = 'RETURNED';
}

export function giftReport(id: string): void {
  const g = state.gifts.find(x => x.id === id || x.code === id);
  if (!g) throw new Error('AUD-GF-404 礼品记录不存在');
  if (g.status === 'HANDED' || g.status === 'RETURNED') throw new Error('AUD-GF-409 已办结礼品不可再报备');
  g.status = 'REPORTED';
}

// ---------------- 廉洁承诺签署 ----------------

export function commitmentVersions(): CommitmentVersion[] {
  return state.versions.map(v => ({ ...v }));
}

export function mySigns(applicant = '王建国'): CommitmentSign[] {
  return state.signs.filter(s => s.applicant === applicant).map(s => ({ ...s }));
}

export function pendingSigns(applicant = '王建国'): CommitmentSign[] {
  return state.signs.filter(s => s.applicant === applicant && s.status === 'PENDING').map(s => ({ ...s }));
}

export interface SignCommitmentCmd {
  versionId: string;
  signature: string;
  method: string;
}

export function signCommitment(cmd: SignCommitmentCmd): void {
  const v = state.versions.find(x => x.id === cmd.versionId);
  if (!v) throw new Error('AUD-CV-404 承诺书版本不存在');
  if (!cmd.signature.trim()) throw new Error('AUD-CV-400 签名不能为空');
  const existing = state.signs.find(s => s.versionId === cmd.versionId && s.applicant === '王建国');
  if (existing && existing.status === 'SIGNED') throw new Error('AUD-CV-409 该承诺书已完成签署');
  if (existing) {
    existing.status = 'SIGNED';
    existing.signDate = demoToday();
    existing.method = cmd.method;
    existing.signature = cmd.signature.trim();
  } else {
    signSeq += 1;
    state.signs.push({
      id: `sg-${signSeq}`,
      versionId: v.id,
      version: v.code,
      applicant: '王建国',
      signDate: demoToday(),
      method: cmd.method,
      signature: cmd.signature.trim(),
      status: 'SIGNED'
    });
  }
}

// ---------------- 廉洁关系图谱 ----------------

export function graphEntities(): { nodes: GraphNode[]; edges: GraphEdge[] } {
  return { nodes: state.nodes.map(n => ({ ...n })), edges: state.edges.map(e => ({ ...e })) };
}

export function graphDetail(id: string): GraphNode {
  const n = state.nodes.find(x => x.id === id);
  if (!n) throw new Error('AUD-GR-404 图谱实体不存在');
  return { ...n };
}

export function graphLocate(keyword: string): string | null {
  const text = kw(keyword);
  if (!text) return null;
  const hit = state.nodes.find(n => kw(n.label).includes(text) || kw(n.note).includes(text));
  return hit ? hit.id : null;
}

// ---------------- C07 深度补齐：利益冲突申报编辑 / 删除 / 提交 ----------------

export interface ConflictUpdateCmd {
  post?: string;
  relatedCompany?: string;
  relationType?: RelationType;
  amount?: number;
  note?: string;
}

export function conflictUpdate(id: string, cmd: ConflictUpdateCmd): void {
  const c = state.conflicts.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CF-404 申报记录不存在');
  if (c.status !== 'DRAFT' && c.status !== 'REJECTED') throw new Error('AUD-CF-409 仅草稿或被退回的申报可编辑');
  if (cmd.post !== undefined) c.post = cmd.post.trim() || c.post;
  if (cmd.relatedCompany !== undefined) c.relatedCompany = cmd.relatedCompany.trim() || c.relatedCompany;
  if (cmd.relationType) c.relationType = cmd.relationType;
  if (cmd.amount !== undefined) c.amount = Math.max(0, Number(cmd.amount) || 0);
  if (cmd.note !== undefined) c.note = cmd.note.trim();
}

export function conflictSubmit(id: string): void {
  const c = state.conflicts.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CF-404 申报记录不存在');
  if (c.status !== 'DRAFT' && c.status !== 'REJECTED') throw new Error('AUD-CF-409 仅草稿或被退回的申报可提交审批');
  if (!c.relatedCompany.trim() || !c.post.trim()) throw new Error('AUD-CF-400 提交前必须补全岗位与关联企业');
  c.status = 'PENDING';
  c.applyDate = demoToday();
  c.approver = '纪检监察部';
  c.flowNote = '申报已提交，等待审批流转。';
}

export function conflictRemove(id: string): void {
  const idx = state.conflicts.findIndex(x => x.id === id || x.code === id);
  if (idx < 0) throw new Error('AUD-CF-404 申报记录不存在');
  const c = state.conflicts[idx];
  if (c.status === 'PENDING' || c.status === 'APPROVED')
    throw new Error('AUD-CF-409 待审批或已通过的申报不可删除，请先走审批 / 回避流程');
  state.conflicts.splice(idx, 1);
}

// ---------------- C07 深度补齐：礼品编辑 / 删除 ----------------

export interface GiftUpdateCmd {
  name?: string;
  type?: GiftType;
  giver?: string;
  giverUnit?: string;
  value?: number;
  desc?: string;
}

export function giftUpdate(id: string, cmd: GiftUpdateCmd): void {
  const g = state.gifts.find(x => x.id === id || x.code === id);
  if (!g) throw new Error('AUD-GF-404 礼品记录不存在');
  if (g.status === 'HANDED') throw new Error('AUD-GF-409 已上交礼品已入台账，不可修改');
  if (cmd.name !== undefined) g.name = cmd.name.trim() || g.name;
  if (cmd.type) g.type = cmd.type;
  if (cmd.giver !== undefined) g.giver = cmd.giver.trim() || g.giver;
  if (cmd.giverUnit !== undefined) g.giverUnit = cmd.giverUnit.trim() || g.giverUnit;
  if (cmd.value !== undefined) g.value = Math.max(0, Number(cmd.value) || 0);
  if (cmd.desc !== undefined) g.desc = cmd.desc.trim();
}

export function giftRemove(id: string): void {
  const idx = state.gifts.findIndex(x => x.id === id || x.code === id);
  if (idx < 0) throw new Error('AUD-GF-404 礼品记录不存在');
  const g = state.gifts[idx];
  if (g.status === 'HANDED') throw new Error('AUD-GF-409 已上交礼品已形成保管记录，不可删除');
  state.gifts.splice(idx, 1);
}

// ---------------- C07 深度补齐：承诺版本维护 / 签署撤销 ----------------

export interface CommitmentVersionCmd {
  title: string;
  publishDate: string;
  content: string;
  required: boolean;
}

export function commitmentVersionCreate(cmd: CommitmentVersionCmd): string {
  if (!cmd.title.trim()) throw new Error('AUD-CV-400 承诺书标题不能为空');
  const seq = state.versions.length + 1;
  const id = `cv-${String(seq).padStart(2, '0')}`;
  const version: CommitmentVersion = {
    id,
    code: `CV-2026-V${seq}`,
    title: cmd.title.trim(),
    publishDate: cmd.publishDate || demoToday(),
    content: cmd.content.trim(),
    required: Boolean(cmd.required)
  };
  state.versions.unshift(version);
  return id;
}

export function commitmentVersionUpdate(id: string, cmd: CommitmentVersionCmd): void {
  const v = state.versions.find(x => x.id === id);
  if (!v) throw new Error('AUD-CV-404 承诺书版本不存在');
  if (!cmd.title.trim()) throw new Error('AUD-CV-400 承诺书标题不能为空');
  v.title = cmd.title.trim();
  v.publishDate = cmd.publishDate || v.publishDate;
  v.content = cmd.content.trim();
  v.required = Boolean(cmd.required);
}

export function commitmentVersionRemove(id: string): void {
  const idx = state.versions.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CV-404 承诺书版本不存在');
  const linked = state.signs.filter(s => s.versionId === id).length;
  if (linked > 0) throw new Error(`AUD-CV-409 该版本已有 ${linked} 条签署记录，不可删除（可停用或保留归档）`);
  state.versions.splice(idx, 1);
}

export function signRemove(id: string): void {
  const idx = state.signs.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CV-404 签署记录不存在');
  state.signs.splice(idx, 1);
}

// ---------------- C07 深度补齐：关系图谱节点 / 关系维护 ----------------

export interface GraphNodeCmd {
  label: string;
  kind: GraphNodeKind;
  note: string;
}

export function graphNodeAdd(cmd: GraphNodeCmd): string {
  if (!cmd.label.trim()) throw new Error('AUD-GR-400 实体名称不能为空');
  const id = `node-${Date.now().toString(36)}`;
  state.nodes.push({ id, label: cmd.label.trim(), kind: cmd.kind, note: cmd.note.trim() });
  return id;
}

export function graphNodeUpdate(id: string, cmd: GraphNodeCmd): void {
  const n = state.nodes.find(x => x.id === id);
  if (!n) throw new Error('AUD-GR-404 图谱实体不存在');
  if (!cmd.label.trim()) throw new Error('AUD-GR-400 实体名称不能为空');
  n.label = cmd.label.trim();
  n.kind = cmd.kind;
  n.note = cmd.note.trim();
}

export function graphNodeRemove(id: string): void {
  const idx = state.nodes.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-GR-404 图谱实体不存在');
  state.nodes.splice(idx, 1);
  for (let i = state.edges.length - 1; i >= 0; i -= 1) {
    if (state.edges[i].from === id || state.edges[i].to === id) state.edges.splice(i, 1);
  }
}

export function graphEdgeAdd(cmd: { from: string; to: string; label: string }): void {
  if (!cmd.from || !cmd.to) throw new Error('AUD-GR-400 请选择关系两端实体');
  if (cmd.from === cmd.to) throw new Error('AUD-GR-400 不能建立实体到自身的关系');
  if (!cmd.label.trim()) throw new Error('AUD-GR-400 关系标签不能为空');
  if (!state.nodes.some(n => n.id === cmd.from) || !state.nodes.some(n => n.id === cmd.to))
    throw new Error('AUD-GR-404 关系端点实体不存在');
  if (state.edges.some(e => e.from === cmd.from && e.to === cmd.to && e.label === cmd.label.trim()))
    throw new Error('AUD-GR-409 相同关系已存在');
  state.edges.push({ from: cmd.from, to: cmd.to, label: cmd.label.trim() });
}

export function graphEdgeRemove(from: string, to: string, label: string): void {
  const idx = state.edges.findIndex(e => e.from === from && e.to === to && e.label === label);
  if (idx < 0) throw new Error('AUD-GR-404 关系不存在');
  state.edges.splice(idx, 1);
}
