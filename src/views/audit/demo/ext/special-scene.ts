/**
 * 20261225-chenweihua：W13 审计场景包中心演示内存库。
 * 模块级单例 reactive，场景包内置审计程序、底稿模板、分析模型与资料清单；
 * 一键实例化到项目在内存中模拟进度，resetSpecialSceneDemo() 复位。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';

export type SceneCategory = 'FINANCE' | 'ENGINEERING' | 'PROCUREMENT' | 'COMPLIANCE' | 'IT' | 'INVESTMENT' | 'OTHER';

export interface SceneProgram {
  code: string;
  name: string;
  purpose: string;
}

export interface ScenePackage {
  id: string;
  code: string;
  name: string;
  category: SceneCategory;
  typeLabel: string;
  programCount: number;
  description: string;
  programs: SceneProgram[];
  workpapers: string[];
  models: string[];
  checklists: string[];
  updatedAt: string;
  builtIn: boolean;
  /** r3：由 JSON 文件导入的场景包，进入同源内存库并持久化到 localStorage 供刷新恢复 */
  imported?: boolean;
}

export const SCENE_CATEGORY_MAP: Record<SceneCategory, string> = {
  FINANCE: '财务审计',
  ENGINEERING: '工程审计',
  PROCUREMENT: '采购审计',
  COMPLIANCE: '合规审计',
  IT: 'IT 审计',
  INVESTMENT: '投资审计',
  OTHER: '综合其他'
};

export const SCENE_CATEGORY_OPTIONS = (Object.keys(SCENE_CATEGORY_MAP) as SceneCategory[]).map(k => ({
  label: SCENE_CATEGORY_MAP[k],
  value: k
}));

function progs(rows: Array<[string, string, string]>): SceneProgram[] {
  return rows.map(([code, name, purpose]) => ({ code, name, purpose }));
}

const seedScenes: ScenePackage[] = [
  {
    id: 'SCN-2026-01',
    code: 'SCN-2026-01',
    name: '经济责任审计场景包',
    category: 'FINANCE',
    typeLabel: '专项审计',
    programCount: 12,
    description: '覆盖三重一大决策、经营业绩、廉洁从业与财务收支核查的任期审计程序集',
    programs: progs([
      ['PRG-ERP-01', '任期决策事项留痕核查', '核查党委会、董事会、总经理办公会纪要与议题审批链'],
      ['PRG-ERP-02', '经营业绩指标完成复核', '对比任期预算、决算与统计口径，复核业绩数据真实性'],
      ['PRG-ERP-03', '廉洁从业与关联交易排查', '访谈、申报材料与关联方清单交叉核对'],
      ['PRG-ERP-04', '财务收支与债权债务核查', '抽查重大收支、往来挂账与或有事项']
    ]),
    workpapers: ['任期经济责任审计底稿模板', '决策事项核查表', '经营业绩复核表', '廉洁从业访谈记录单'],
    models: ['任期业绩趋势模型', '关联方关系图谱模型'],
    checklists: ['任期资料清单', '访谈对象清单', '问题定性分级清单'],
    updatedAt: '2026-12-18 10:20',
    builtIn: true
  },
  {
    id: 'SCN-2026-02',
    code: 'SCN-2026-02',
    name: '工程全过程审计场景包',
    category: 'ENGINEERING',
    typeLabel: '专项审计',
    programCount: 10,
    description: '立项、可研、初设、招标、合同、施工、变更、结算、决算全过程节点核查',
    programs: progs([
      ['PRG-ENG-01', '前期立项与概算核查', '复核立项依据、可研结论与概算编制口径'],
      ['PRG-ENG-02', '招标与合同条款比对', '比对招标文件、投标承诺与合同条款一致性'],
      ['PRG-ENG-03', '工程变更与签证审查', '核查变更必要性、审批权限与计量依据'],
      ['PRG-ENG-04', '结算与超概算分析', '对比概算与实际造价，识别超概事项与原因']
    ]),
    workpapers: ['工程节点核查底稿', '变更签证审查表', '结算复核对比表', '概算偏差分析表'],
    models: ['概算偏差测算模型', '全过程进度链模型'],
    checklists: ['工程资料清单', '委外协审机构清单'],
    updatedAt: '2026-12-15 09:10',
    builtIn: true
  },
  {
    id: 'SCN-2026-03',
    code: 'SCN-2026-03',
    name: '合同采购审计场景包',
    category: 'PROCUREMENT',
    typeLabel: '专项审计',
    programCount: 9,
    description: '采购方式、供应商遴选、合同条款与履约倒签识别的一体化核查程序',
    programs: progs([
      ['PRG-PUR-01', '采购方式合规性检查', '核查是否达到招标比选标准、采购方式选择依据'],
      ['PRG-PUR-02', '供应商遴选留痕核查', '复核资质、报价与比选记录完整性'],
      ['PRG-PUR-03', '合同条款风险审查', '标的、价款、付款、违约与争议条款核查'],
      ['PRG-PUR-04', '倒签与履约时点识别', '比对签订日期与履约开始日期，标记倒签天数']
    ]),
    workpapers: ['合同预审底稿', '采购方式核查表', '倒签识别清单', '供应商对比表'],
    models: ['合同风险评级模型'],
    checklists: ['合同台账清单', '采购制度清单'],
    updatedAt: '2026-12-12 14:32',
    builtIn: true
  },
  {
    id: 'SCN-2026-04',
    code: 'SCN-2026-04',
    name: '费用资金审计场景包',
    category: 'FINANCE',
    typeLabel: '专项审计',
    programCount: 11,
    description: '费用报销规则命中、银行账户与流水对账差异的核查与追溯程序',
    programs: progs([
      ['PRG-FEE-01', '费用规则命中复核', '按差旅、招待、会议、研发等规则抽样复核'],
      ['PRG-FEE-02', '银行账户合规性检查', '核查账户开立、状态与授权审批留痕'],
      ['PRG-FEE-03', '流水对账差异核查', '归集未达账项、在途资金与记账时点差异'],
      ['PRG-FEE-04', '大额资金往来穿透', '追踪大额收支的业务背景与审批链路']
    ]),
    workpapers: ['费用抽查明细表', '账户核查表', '对账差异调节表', '大额资金穿透底稿'],
    models: ['费用异常命中模型', '对账差异归因模型'],
    checklists: ['报销制度清单', '银行账户清单'],
    updatedAt: '2026-12-19 16:08',
    builtIn: true
  },
  {
    id: 'SCN-2026-05',
    code: 'SCN-2026-05',
    name: 'IT 一般控制与应用控制场景包',
    category: 'IT',
    typeLabel: 'IT 审计',
    programCount: 10,
    description: 'ITGC 账号权限、变更运维与 ITAC 业务规则、数据完整性测试程序',
    programs: progs([
      ['PRG-IT-01', '账号与权限复核', '开通、变更、停用全流程抽样测试'],
      ['PRG-IT-02', '变更与发布管理测试', '复核变更申请、审批、回滚与上线记录'],
      ['PRG-IT-03', '应用控制规则测试', '校验录入、审批、匹配与计算规则有效性'],
      ['PRG-IT-04', '账号快照差异比对', '前后快照新增、删除、权限变更账号比对']
    ]),
    workpapers: ['ITGC 测试底稿', 'ITAC 测试底稿', '权限复核表', '快照差异比对表'],
    models: ['权限风险矩阵模型'],
    checklists: ['系统清单', '账号台账清单'],
    updatedAt: '2026-12-20 11:26',
    builtIn: true
  },
  {
    id: 'SCN-2026-06',
    code: 'SCN-2026-06',
    name: '投资项目后评价场景包',
    category: 'INVESTMENT',
    typeLabel: '专项审计',
    programCount: 8,
    description: 'IRR、NPV、回收期、EVA 等指标目标对比与偏差归因评价程序',
    programs: progs([
      ['PRG-INV-01', '投资决策与出资核查', '复核立项、可研、出资与权益变动记录'],
      ['PRG-INV-02', '后评价指标取数复核', '核对财务数据与指标口径一致性'],
      ['PRG-INV-03', '指标偏差归因分析', '识别收益偏差与回收周期拉长的主要原因'],
      ['PRG-INV-04', '投后管理履职评价', '评价派驻董事、监事与跟踪机制有效性']
    ]),
    workpapers: ['后评价指标明细表', '投资决策核查表', '偏差归因分析表'],
    models: ['IRR/NPV 测算模型', 'EVA 评价模型'],
    checklists: ['投资项目清单', '投后资料清单'],
    updatedAt: '2026-12-17 13:50',
    builtIn: true
  },
  {
    id: 'SCN-2026-07',
    code: 'SCN-2026-07',
    name: '境外经营合规审计场景包',
    category: 'COMPLIANCE',
    typeLabel: '专项审计',
    programCount: 9,
    description: '境外机构决策、资金、用工、税务与关联交易合规核查程序',
    programs: progs([
      ['PRG-OVS-01', '境外投资决策留痕核查', '复核境外项目立项与授权审批链'],
      ['PRG-OVS-02', '境外资金与担保核查', '归集资金归集、担保与外汇往来事项'],
      ['PRG-OVS-03', '属地合规义务核对', '核对用工、税务、环保与经营许可要求'],
      ['PRG-OVS-04', '境外关联交易定价检查', '比对关联采购、销售与内部转移定价']
    ]),
    workpapers: ['境外机构核查底稿', '合规义务核对表', '关联交易定价分析表'],
    models: ['境外风险分布矩阵模型'],
    checklists: ['境外机构清单', '属地法规清单'],
    updatedAt: '2026-12-16 10:44',
    builtIn: true
  },
  {
    id: 'SCN-2026-08',
    code: 'SCN-2026-08',
    name: '迎检与外部检查配合场景包',
    category: 'COMPLIANCE',
    typeLabel: '迎检管理',
    programCount: 7,
    description: '检查任务对接、资料归集、问题导入与整改进度跟踪程序',
    programs: progs([
      ['PRG-INSP-01', '检查资料清单归集', '按检查主题归集制度、台账与底稿材料'],
      ['PRG-INSP-02', '问题清单导入与分级', '导入检查发现问题并按性质分级归口'],
      ['PRG-INSP-03', '整改任务跟踪', '跟踪整改责任人、期限与闭环状态'],
      ['PRG-INSP-04', '迎检访谈与口径准备', '统一对外说明口径与访谈对象安排']
    ]),
    workpapers: ['迎检资料清单表', '问题整改跟踪表', '访谈口径准备单'],
    models: ['整改进度看板模型'],
    checklists: ['检查方清单', '制度汇编清单'],
    updatedAt: '2026-12-14 15:18',
    builtIn: true
  },
  {
    id: 'SCN-2026-09',
    code: 'SCN-2026-09',
    name: '金融业务合规审计场景包',
    category: 'FINANCE',
    typeLabel: '专项审计',
    programCount: 8,
    description: '授信审批、资金拆借、担保与不良资产管理的合规核查程序',
    programs: progs([
      ['PRG-FIN-01', '授信审批流程复核', '核查授信额度、审批权限与贷前调查留痕'],
      ['PRG-FIN-02', '担保与抵质押核查', '复核担保决策、抵质押物与权属登记'],
      ['PRG-FIN-03', '不良资产认定与处置检查', '核查不良分类依据与处置审批程序']
    ]),
    workpapers: ['授信核查底稿', '担保事项核对表', '不良资产处置检查表'],
    models: ['授信风险评级模型'],
    checklists: ['金融业务台账清单'],
    updatedAt: '2026-12-11 09:36',
    builtIn: true
  },
  {
    id: 'SCN-2026-10',
    code: 'SCN-2026-10',
    name: '物资采购与供应商场景包',
    category: 'PROCUREMENT',
    typeLabel: '专项审计',
    programCount: 8,
    description: '框架协议、批量采购与供应商绩效评价的专项核查程序',
    programs: progs([
      ['PRG-PUR-02', '框架协议执行核查', '比对协议量价与实际下单执行情况'],
      ['PRG-PUR-03', '供应商绩效与准入复核', '复核履约评价、资质更新与退出机制'],
      ['PRG-PUR-04', '采购价格对标分析', '对比市场行情与历史成交价偏差']
    ]),
    workpapers: ['框架协议执行表', '供应商绩效评价表', '价格对标分析表'],
    models: ['采购价格波动模型'],
    checklists: ['供应商名录清单'],
    updatedAt: '2026-12-09 16:22',
    builtIn: true
  },
  {
    id: 'SCN-2026-11',
    code: 'SCN-2026-11',
    name: '科研经费与成果转化场景包',
    category: 'COMPLIANCE',
    typeLabel: '专项审计',
    programCount: 7,
    description: '课题经费归集、研发投入口径与成果转化收益核查程序',
    programs: progs([
      ['PRG-RD-01', '课题经费归集口径复核', '核对工时、材料与费用归集科目'],
      ['PRG-RD-02', '研发投入加计扣除核查', '复核研发费用归集与辅助账一致性'],
      ['PRG-RD-03', '成果转化收益分成核查', '核对专利转让、许可与收益分配记录']
    ]),
    workpapers: ['课题经费核查表', '研发投入归集表', '成果转化收益核对表'],
    models: ['研发费用归集模型'],
    checklists: ['科研课题清单'],
    updatedAt: '2026-12-08 11:40',
    builtIn: true
  },
  {
    id: 'SCN-2026-12',
    code: 'SCN-2026-12',
    name: '关联交易专项审计场景包',
    category: 'COMPLIANCE',
    typeLabel: '专项审计',
    programCount: 8,
    description: '关联方识别、交易定价、披露与资金往来专项核查程序',
    programs: progs([
      ['PRG-REL-01', '关联方关系识别', '穿透股权、任职与亲属关系梳理关联网络'],
      ['PRG-REL-02', '关联交易定价公允性检查', '比对独立第三方价格与交易条件'],
      ['PRG-REL-03', '关联交易披露完整性核对', '核对台账、合同与披露清单一致性']
    ]),
    workpapers: ['关联方关系图谱表', '关联交易定价分析表', '披露核对表'],
    models: ['关联方关系图谱模型'],
    checklists: ['关联方清单'],
    updatedAt: '2026-12-05 14:06',
    builtIn: true
  },
  {
    id: 'SCN-2026-13',
    code: 'SCN-2026-13',
    name: '境外投资并购场景包',
    category: 'INVESTMENT',
    typeLabel: '专项审计',
    programCount: 7,
    description: '并购尽调、对价支付、业绩承诺与投后整合评价程序',
    programs: progs([
      ['PRG-MA-01', '并购决策与尽调核查', '复核立项、估值、尽职调查与交易审批'],
      ['PRG-MA-02', '对价支付与或有负债核查', '核对付款节奏、对赌条款与或有负债'],
      ['PRG-MA-03', '投后整合与业绩承诺评价', '评价整合措施、业绩承诺完成情况']
    ]),
    workpapers: ['并购决策核查表', '对价支付核对表', '业绩承诺评价表'],
    models: ['并购估值模型'],
    checklists: ['并购项目清单'],
    updatedAt: '2026-12-03 10:18',
    builtIn: true
  },
  {
    id: 'SCN-2026-14',
    code: 'SCN-2026-14',
    name: '数字化转型专项审计场景包',
    category: 'IT',
    typeLabel: '专项审计',
    programCount: 7,
    description: '数字化项目立项、投入产出、数据治理与系统落地成效评价程序',
    programs: progs([
      ['PRG-DIG-01', '数字化项目立项复核', '复核项目必要性、预算与预期目标'],
      ['PRG-DIG-02', '系统落地与使用成效检查', '核对上线范围、使用率与业务价值'],
      ['PRG-DIG-03', '数据治理与质量核查', '核对主数据、口径与数据质量规则']
    ]),
    workpapers: ['数字化项目核查表', '系统使用成效表', '数据质量核对表'],
    models: ['投入产出评价模型'],
    checklists: ['数字化项目清单'],
    updatedAt: '2026-11-29 15:52',
    builtIn: true
  },
  {
    id: 'SCN-2026-15',
    code: 'SCN-2026-15',
    name: '合规义务与制度执行场景包',
    category: 'COMPLIANCE',
    typeLabel: '合规审计',
    programCount: 8,
    description: '外部法规义务映射、内部制度执行与合规缺口识别程序',
    programs: progs([
      ['PRG-CMP-01', '合规义务映射核查', '核对外部法规、监管要求与内部制度条款'],
      ['PRG-CMP-02', '制度执行抽样测试', '按业务流程抽取样本测试控制执行有效性'],
      ['PRG-CMP-03', '合规缺口识别与建议', '梳理制度缺项、执行偏差与整改建议']
    ]),
    workpapers: ['合规义务映射表', '制度执行测试底稿', '合规缺口清单'],
    models: ['合规义务矩阵模型'],
    checklists: ['外部法规清单', '内部制度清单'],
    updatedAt: '2026-11-26 09:44',
    builtIn: true
  }
];

export const specialSceneState = reactive({
  scenes: [] as ScenePackage[],
  instantiations: [] as Array<{ id: string; sceneId: string; projectCode: string; createdAt: string; status: string }>
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

// ================= 20261227-C10 r3：导入场景包同源内存库 + localStorage 刷新恢复 =================

export const SCENE_IMPORT_STORAGE_KEY = 'audit:special:scene-imports:v1';

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
}

function asStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
}

/** 校验并归一化单个场景包；缺 id / name 返回 null */
export function normalizeScenePackage(raw: unknown): ScenePackage | null {
  const r = asRecord(raw);
  if (!r || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  const programs: SceneProgram[] = (Array.isArray(r.programs) ? r.programs : [])
    .map(p => {
      const pr = asRecord(p);
      return pr && typeof pr.code === 'string' && typeof pr.name === 'string'
        ? { code: pr.code, name: pr.name, purpose: typeof pr.purpose === 'string' ? pr.purpose : '' }
        : null;
    })
    .filter((p): p is SceneProgram => p !== null);
  const category =
    typeof r.category === 'string' && r.category in SCENE_CATEGORY_MAP ? (r.category as SceneCategory) : 'OTHER';
  return {
    id: r.id,
    code: typeof r.code === 'string' && r.code ? r.code : r.id,
    name: r.name,
    category,
    typeLabel: typeof r.typeLabel === 'string' ? r.typeLabel : '导入场景',
    programCount: typeof r.programCount === 'number' ? r.programCount : programs.length,
    description: typeof r.description === 'string' ? r.description : '',
    programs,
    workpapers: asStringArray(r.workpapers),
    models: asStringArray(r.models),
    checklists: asStringArray(r.checklists),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString().slice(0, 16).replace('T', ' '),
    builtIn: false,
    imported: true
  };
}

/**
 * 解析导入文件：兼容单包 / {scenes:[]} / 数组 / 裸对象；
 * 校验文件格式、版本（当前支持 v1）、必填字段与文件内重复 id。
 */
export function parseSceneImportPayload(parsed: unknown): { scenes: ScenePackage[]; version: number } {
  const record = asRecord(parsed);
  const version = typeof record?.version === 'number' ? record.version : 1;
  if (
    record &&
    typeof record.format === 'string' &&
    record.format !== 'ddsoft-audit-scene-package' &&
    record.format !== 'ddsoft-audit-scene-package-list'
  ) {
    throw new Error('AUD-SCN-400 不支持的场景包文件格式');
  }
  if (version !== 1) {
    throw new Error(`AUD-SCN-400 不支持的场景包版本：v${version}（当前仅支持 v1）`);
  }
  let rawList: unknown[];
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (Array.isArray(record?.scenes)) {
    rawList = record.scenes as unknown[];
  } else if (record?.scene) {
    rawList = [record.scene];
  } else {
    rawList = [parsed];
  }
  const scenes = rawList.map(normalizeScenePackage).filter((s): s is ScenePackage => s !== null);
  if (!scenes.length) {
    throw new Error('AUD-SCN-400 文件内容不是有效的场景包（缺少 id / name 字段）');
  }
  const seen = new Set<string>();
  for (const s of scenes) {
    if (seen.has(s.id)) throw new Error(`AUD-SCN-409 文件内场景包 id 重复：${s.id}`);
    seen.add(s.id);
  }
  return { scenes, version };
}

function loadImportedScenes(): ScenePackage[] {
  try {
    const raw = window.localStorage.getItem(SCENE_IMPORT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeScenePackage).filter((s): s is ScenePackage => s !== null) : [];
  } catch {
    return [];
  }
}

/** 仅持久化导入包；内置包与页面手工新建包仍为演示内存态 */
function persistImportedScenes(): void {
  try {
    window.localStorage.setItem(
      SCENE_IMPORT_STORAGE_KEY,
      JSON.stringify(specialSceneState.scenes.filter(s => s.imported))
    );
  } catch {
    /* 浏览器存储不可用时退化为内存态，不阻断操作 */
  }
}

function hydrateImportedScenes(): void {
  const stored = loadImportedScenes();
  if (!stored.length) return;
  const map = new Map<string, ScenePackage>(specialSceneState.scenes.map(s => [s.id, s]));
  stored.forEach(s => map.set(s.id, { ...s, imported: true, builtIn: false }));
  specialSceneState.scenes = [...map.values()];
}

export function resetSpecialSceneDemo(): void {
  specialSceneState.scenes = clone(seedScenes);
  specialSceneState.instantiations = [];
  // 复位内置演示数据后，恢复浏览器中持久化的导入包（不删除用户导入数据）
  hydrateImportedScenes();
}

resetSpecialSceneDemo();

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

export function sceneList(params: { category?: SceneCategory | null; keyword?: string }): ScenePackage[] {
  const text = kw(params.keyword);
  return clone(
    specialSceneState.scenes.filter(s => {
      if (params.category && s.category !== params.category) return false;
      if (text && ![s.name, s.code, s.typeLabel, s.description].some(v => kw(v).includes(text))) return false;
      return true;
    })
  );
}

export function sceneDetail(id: string): ScenePackage {
  const item = specialSceneState.scenes.find(s => s.id === id);
  if (!item) throw new Error('AUD-SCN-404 场景包不存在');
  return clone(item);
}

export function instantiateScene(
  id: string,
  projectCode: string
): { id: string; sceneId: string; projectCode: string; createdAt: string } {
  const item = specialSceneState.scenes.find(s => s.id === id);
  if (!item) throw new Error('AUD-SCN-404 场景包不存在');
  if (!projectCode.trim()) throw new Error('AUD-SCN-400 请选择目标项目');
  if (specialSceneState.instantiations.some(x => x.sceneId === id && x.projectCode === projectCode)) {
    throw new Error('AUD-SCN-409 该场景包已实例化到所选项目');
  }
  const record = {
    id: `INS-${dayjs().format('YYYYMMDDHHmmss')}`,
    sceneId: id,
    projectCode: projectCode.trim(),
    createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
    status: '已实例化'
  };
  specialSceneState.instantiations.unshift(record);
  return { id: record.id, sceneId: id, projectCode: record.projectCode, createdAt: record.createdAt };
}

// ================= 20261227-C10 深度补齐：场景包 / 程序子表 / 实例记录维护（演示内存态，刷新复位） =================

let c10SceneSeq = 0;
function c10SceneId(prefix: string): string {
  c10SceneSeq += 1;
  return `${prefix}-C10-${Date.now().toString(36)}-${c10SceneSeq}`;
}

export interface SceneCmd {
  code?: string;
  name: string;
  category: SceneCategory;
  typeLabel?: string;
  description?: string;
}

function touchScene(item: ScenePackage): void {
  item.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
  item.programCount = item.programs.length;
}

export function sceneCreate(cmd: SceneCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-SCN-400 场景包名称不能为空');
  const id = c10SceneId('SCN');
  specialSceneState.scenes.unshift({
    id,
    code: cmd.code?.trim() || id,
    name: cmd.name.trim(),
    category: cmd.category,
    typeLabel: cmd.typeLabel?.trim() || '自定义场景',
    programCount: 0,
    description: cmd.description?.trim() || '',
    programs: [],
    workpapers: [],
    models: [],
    checklists: [],
    updatedAt: dayjs().format('YYYY-MM-DD HH:mm'),
    builtIn: false
  });
  return id;
}

export interface SceneImportResult {
  added: number;
  updated: number;
  ids: string[];
}

/** 导入包进入同源内存库：同 id 覆盖更新（保留 imported 标记），新 id 插入；随后持久化 */
export function sceneImportMany(scenes: ScenePackage[]): SceneImportResult {
  let added = 0;
  let updated = 0;
  const ids: string[] = [];
  scenes.forEach(input => {
    const item: ScenePackage = { ...clone(input), imported: true, builtIn: false };
    const idx = specialSceneState.scenes.findIndex(s => s.id === item.id);
    if (idx >= 0) {
      specialSceneState.scenes.splice(idx, 1, { ...specialSceneState.scenes[idx], ...item });
      updated += 1;
    } else {
      specialSceneState.scenes.unshift(item);
      added += 1;
    }
    ids.push(item.id);
  });
  persistImportedScenes();
  return { added, updated, ids };
}

export function sceneUpdate(id: string, patch: Partial<SceneCmd>): void {
  const item = specialSceneState.scenes.find(s => s.id === id);
  if (!item) throw new Error('AUD-SCN-404 场景包不存在');
  if (patch.name !== undefined && !patch.name.trim()) throw new Error('AUD-SCN-400 场景包名称不能为空');
  if (patch.code !== undefined) item.code = patch.code.trim() || item.code;
  if (patch.name !== undefined) item.name = patch.name.trim();
  if (patch.category !== undefined) item.category = patch.category;
  if (patch.typeLabel !== undefined) item.typeLabel = patch.typeLabel.trim() || item.typeLabel;
  if (patch.description !== undefined) item.description = patch.description.trim();
  touchScene(item);
  if (item.imported) persistImportedScenes();
}

export function sceneRemove(id: string): void {
  const idx = specialSceneState.scenes.findIndex(s => s.id === id);
  if (idx < 0) throw new Error('AUD-SCN-404 场景包不存在');
  specialSceneState.scenes.splice(idx, 1);
  specialSceneState.instantiations = specialSceneState.instantiations.filter(x => x.sceneId !== id);
  persistImportedScenes();
}

export function sceneProgramAdd(id: string, prog: SceneProgram): void {
  const item = specialSceneState.scenes.find(s => s.id === id);
  if (!item) throw new Error('AUD-SCN-404 场景包不存在');
  if (!prog.code.trim() || !prog.name.trim()) throw new Error('AUD-SCN-400 程序编号与名称不能为空');
  item.programs.push({ code: prog.code.trim(), name: prog.name.trim(), purpose: prog.purpose.trim() });
  touchScene(item);
  if (item.imported) persistImportedScenes();
}

export function sceneProgramUpdate(id: string, index: number, patch: Partial<SceneProgram>): void {
  const item = specialSceneState.scenes.find(s => s.id === id);
  const prog = item?.programs[index];
  if (!item || !prog) throw new Error('AUD-SCN-404 审计程序不存在');
  if (patch.code !== undefined && !patch.code.trim()) throw new Error('AUD-SCN-400 程序编号不能为空');
  if (patch.name !== undefined && !patch.name.trim()) throw new Error('AUD-SCN-400 程序名称不能为空');
  Object.assign(prog, {
    code: patch.code?.trim() ?? prog.code,
    name: patch.name?.trim() ?? prog.name,
    purpose: patch.purpose !== undefined ? patch.purpose.trim() : prog.purpose
  });
  touchScene(item);
  if (item.imported) persistImportedScenes();
}

export function sceneProgramRemove(id: string, index: number): void {
  const item = specialSceneState.scenes.find(s => s.id === id);
  if (!item) throw new Error('AUD-SCN-404 场景包不存在');
  if (index < 0 || index >= item.programs.length) throw new Error('AUD-SCN-404 审计程序不存在');
  item.programs.splice(index, 1);
  touchScene(item);
  if (item.imported) persistImportedScenes();
}

export function instantiationList(): Array<{
  id: string;
  sceneId: string;
  projectCode: string;
  createdAt: string;
  status: string;
}> {
  return clone(specialSceneState.instantiations);
}

export function instantiationRemove(id: string): void {
  const idx = specialSceneState.instantiations.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-SCN-404 实例化记录不存在');
  specialSceneState.instantiations.splice(idx, 1);
}
