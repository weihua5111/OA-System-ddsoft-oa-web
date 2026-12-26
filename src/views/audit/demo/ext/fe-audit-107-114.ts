/**
 * 20261226-chenweihua：FE-AUDIT-107 ~ 114 平台运营增强演示内存库（纯静态导出，页面内 ref 复制后可交互改写）。
 * 覆盖：
 *  - FE-AUDIT-107 流程挖掘增强（6 维指标 + 流程偏差清单）
 *  - FE-AUDIT-108 模型插件市场（插件目录 / 安装状态 / 版本兼容性）
 *  - FE-AUDIT-109 单指标自助配置与自动生成
 *  - FE-AUDIT-110 指标展示治理 / 屏蔽配置
 *  - FE-AUDIT-111 指标异动纠偏与异常原因分类
 *  - FE-AUDIT-112 平台运营中心「风险台账」Tab
 *  - FE-AUDIT-113 平台运营中心「督查督办」Tab
 * 口径：超大型中央企业集团（集团总部 + 二级板块 + 区域/境外单位），金额单位万元，日期 2026-12。
 */

// ================= FE-AUDIT-107 流程挖掘增强 =================

export type MiningDimKey = 'EFFICIENCY' | 'QUALITY' | 'COMPLIANCE' | 'COST' | 'EXPERIENCE' | 'RISK';

export interface MiningDimension {
  key: MiningDimKey;
  name: string;
  score: number;
  metric: string;
  target: string;
  delta: number;
  deltaGood: boolean;
  note: string;
}

export const MINING_DIMENSIONS: MiningDimension[] = [
  { key: 'EFFICIENCY', name: '流程效率', score: 82.4, metric: '端到端平均 2.8 天', target: '目标 ≤ 3.0 天', delta: 6.2, deltaGood: true, note: '采购到付款流程较上季缩短 0.6 天，主要来自电子发票自动核验' },
  { key: 'QUALITY', name: '流程质量', score: 91.2, metric: '一次通过率 94.6%', target: '目标 ≥ 93.0%', delta: 1.8, deltaGood: true, note: '费用报销退回率由 7.9% 降至 5.4%，退单主因仍为附件缺失' },
  { key: 'COMPLIANCE', name: '合规水平', score: 96.8, metric: '合规轨迹完整率 98.2%', target: '目标 ≥ 97.0%', delta: 0.7, deltaGood: true, note: '资金支付与合同评审关键控制点留痕完整，3 笔存在事后补审批' },
  { key: 'COST', name: '流程成本', score: 78.5, metric: '单均处理成本 1,286 元', target: '目标 ≤ 1,200 元', delta: -3.4, deltaGood: false, note: '差旅与采购人工复核工时上升，自动化机器人覆盖率 61%' },
  { key: 'EXPERIENCE', name: '用户体验', score: 85.0, metric: '流程 NPS 42', target: '目标 ≥ 40', delta: 3.0, deltaGood: true, note: '一线报销人反馈移动端填报与进度查询体验改善明显' },
  { key: 'RISK', name: '流程风险', score: 88.6, metric: '风险暴露指数 12.4', target: '警戒线 ≤ 15.0', delta: -2.1, deltaGood: true, note: '越权审批与拆分付款偏差环比下降，但境外项目绕行仍需关注' }
];

export type DeviationSeverity = 'HIGH' | 'MID' | 'LOW';
export type DeviationStatus = 'OPEN' | 'FLAGGED' | 'CLOSED';

export interface MiningDeviationExt {
  id: string;
  caseId: string;
  process: string;
  activity: string;
  devType: string;
  severity: DeviationSeverity;
  expectedFlow: string;
  actualFlow: string;
  durationMin: number;
  owner: string;
  org: string;
  foundAt: string;
  status: DeviationStatus;
}

export const MINING_DEVIATIONS: MiningDeviationExt[] = [
  { id: 'MD-2026-1201', caseId: 'PO-202612-88421', process: '采购到付款', activity: '采购订单审批', devType: '拆分订单规避招标', severity: 'HIGH', expectedFlow: '需求申请→采购方式审批→招标/比价→合同→订单', actualFlow: '同一供应商 3 笔 198 万元订单同日提交，均低于 200 万元招标阈值', durationMin: 42, owner: '周启明', org: '华东区域公司·采购部', foundAt: '2026-12-24 09:12', status: 'FLAGGED' },
  { id: 'MD-2026-1202', caseId: 'PAY-202612-33017', process: '资金支付', activity: '付款复核', devType: '越权审批', severity: 'HIGH', expectedFlow: '制单→复核→财务负责人审批→出纳付款', actualFlow: '单笔 460 万元支付由部门经理账号完成复核，超出其 100 万元授权', durationMin: 18, owner: '林婉清', org: '集团财务部·资金中心', foundAt: '2026-12-23 16:40', status: 'OPEN' },
  { id: 'MD-2026-1203', caseId: 'EXP-202612-55208', process: '费用报销', activity: '发票核验', devType: '控制节点跳过', severity: 'MID', expectedFlow: '填报→发票验真→部门审批→财务复核→付款', actualFlow: '12 笔差旅费报销未经过发票验真节点直接进入审批', durationMin: 6, owner: '黄志远', org: '华南区域公司·综合管理部', foundAt: '2026-12-23 11:05', status: 'OPEN' },
  { id: 'MD-2026-1204', caseId: 'CON-202612-11902', process: '合同评审', activity: '法务会签', devType: '流程路径绕行', severity: 'MID', expectedFlow: '业务起草→财务/法务/税务会签→分管领导审批→用印', actualFlow: '补充协议先盖章后补法务会签，合同系统无会签记录', durationMin: 132, owner: '陈思颖', org: '集团法务合规部', foundAt: '2026-12-22 15:26', status: 'FLAGGED' },
  { id: 'MD-2026-1205', caseId: 'SO-202612-77451', process: '订单到收款', activity: '信用额度审批', devType: '超时停留', severity: 'MID', expectedFlow: '客户下单→信用检查→授信审批→发货', actualFlow: '某经销商授信申请在信用管理岗停留 6 个工作日，期间仍发货 3 批', durationMin: 8640, owner: '赵海涛', org: '营销中心·销售管理部', foundAt: '2026-12-22 10:48', status: 'OPEN' },
  { id: 'MD-2026-1206', caseId: 'HR-202612-0883', process: '员工入职', activity: '背景调查', devType: '控制节点跳过', severity: 'LOW', expectedFlow: '录用审批→背调→体检→合同签订→账号开通', actualFlow: '2 名外派员工先开通业务系统账号，背调报告后补', durationMin: 0, owner: '孙雅婷', org: '人力资源部·干部管理处', foundAt: '2026-12-21 14:19', status: 'CLOSED' },
  { id: 'MD-2026-1207', caseId: 'PO-202612-88106', process: '采购到付款', activity: '供应商准入', devType: '重复执行', severity: 'LOW', expectedFlow: '准入申请→资质审核→入库→按需下单', actualFlow: '同一供应商 30 天内重复提交准入申请 2 次并生成两个供应商编码', durationMin: 26, owner: '吴嘉豪', org: '华北区域公司·供应链部', foundAt: '2026-12-21 09:30', status: 'CLOSED' },
  { id: 'MD-2026-1208', caseId: 'PAY-202612-32884', process: '资金支付', activity: '银企直连付款', devType: '拆分付款', severity: 'HIGH', expectedFlow: '合同付款节点→付款申请→审批→批量支付', actualFlow: '同一合同款项拆为 7 笔 49 万元支付，规避 50 万元单笔审批阈值', durationMin: 35, owner: '郑立群', org: '西南区域公司·财务部', foundAt: '2026-12-20 17:02', status: 'FLAGGED' },
  { id: 'MD-2026-1209', caseId: 'EXP-202612-54977', process: '费用报销', activity: '差旅标准校验', devType: '标准外支出', severity: 'LOW', expectedFlow: '按职级差旅标准自动校验，超标需专项审批', actualFlow: '1 笔机票舱位超标未附专项说明，系统放行', durationMin: 4, owner: '冯晓梅', org: '集团办公室', foundAt: '2026-12-20 10:11', status: 'OPEN' },
  { id: 'MD-2026-1210', caseId: 'CON-202612-11845', process: '合同评审', activity: '用印申请', devType: '文档缺失', severity: 'MID', expectedFlow: '合同正文+评审单+授权书齐备方可用印', actualFlow: '用印扫描件缺少对方盖章页与授权委托书，档案事后补齐', durationMin: 22, owner: '蒋文博', org: '华中区域公司·综合管理部', foundAt: '2026-12-19 16:55', status: 'CLOSED' },
  { id: 'MD-2026-1211', caseId: 'SO-202612-77209', process: '订单到收款', activity: '销售折扣审批', devType: '越权审批', severity: 'MID', expectedFlow: '折扣率按档位由销售经理/总监/分管领导审批', actualFlow: '销售经理审批 18% 折扣，超出其 8% 权限且无上级授权记录', durationMin: 12, owner: '韩雪莹', org: '华东区域公司·营销一部', foundAt: '2026-12-19 11:37', status: 'OPEN' },
  { id: 'MD-2026-1212', caseId: 'PRJ-202612-0331', process: '工程项目', activity: '进度款审核', devType: '流程路径绕行', severity: 'HIGH', expectedFlow: '施工报验→监理核实→工程审核→造价审核→付款', actualFlow: '未取得监理进度确认即支付进度款，超付约 260 万元', durationMin: 58, owner: '沈国栋', org: '工程建设事业部·造价管理部', foundAt: '2026-12-18 15:44', status: 'FLAGGED' }
];

// ================= FE-AUDIT-108 模型插件市场 =================

export type PluginCompat = 'COMPATIBLE' | 'PARTIAL' | 'INCOMPATIBLE';
export type PluginInstallStatus = 'INSTALLED' | 'UPDATE_AVAILABLE' | 'NOT_INSTALLED';

export interface ModelPlugin {
  id: string;
  name: string;
  vendor: string;
  category: string;
  version: string;
  latestVersion: string;
  platformReq: string;
  compatibility: PluginCompat;
  installStatus: PluginInstallStatus;
  downloads: number;
  rating: number;
  sizeMb: number;
  updatedAt: string;
  security: string;
  tags: string[];
  desc: string;
}

export const MODEL_PLUGINS: ModelPlugin[] = [
  { id: 'PLG-AUD-001', name: '审计凭证智能核验插件', vendor: '集团数智化中心', category: '审计分析', version: '3.2.1', latestVersion: '3.3.0', platformReq: '审计平台 ≥ 3.2', compatibility: 'COMPATIBLE', installStatus: 'UPDATE_AVAILABLE', downloads: 12840, rating: 4.8, sizeMb: 86, updatedAt: '2026-12-20', security: '等保三级·内网部署', tags: ['凭证抽样', '分录识别', '异常摘要'], desc: '基于大模型对记账凭证、附件与业务单据进行一致性核验，自动生成审计疑点摘要。' },
  { id: 'PLG-RSK-014', name: '资金异常交易识别插件', vendor: '风控科技有限公司', category: '风险识别', version: '2.8.0', latestVersion: '2.8.0', platformReq: '审计平台 ≥ 3.0', compatibility: 'COMPATIBLE', installStatus: 'INSTALLED', downloads: 9652, rating: 4.7, sizeMb: 142, updatedAt: '2026-12-18', security: '等保三级·信创适配', tags: ['反洗钱', '拆分交易', '资金回流'], desc: '识别拆分付款、快进快出、关联方资金回流等 36 类资金异常模式，输出风险评分。' },
  { id: 'PLG-TXT-027', name: '合同条款抽取与比对插件', vendor: '法务智能实验室', category: '文本智能', version: '1.9.4', latestVersion: '2.0.1', platformReq: '审计平台 ≥ 3.1', compatibility: 'COMPATIBLE', installStatus: 'UPDATE_AVAILABLE', downloads: 7421, rating: 4.6, sizeMb: 210, updatedAt: '2026-12-22', security: '等保三级·私有化', tags: ['要素抽取', '条款偏离', '版本比对'], desc: '抽取合同主体、金额、付款节点、违约责任等 28 项要素，与标准模板自动比对偏离条款。' },
  { id: 'PLG-CMP-033', name: '合规义务库映射插件', vendor: '合规管理部', category: '合规校验', version: '4.1.0', latestVersion: '4.1.0', platformReq: '审计平台 ≥ 3.2', compatibility: 'COMPATIBLE', installStatus: 'INSTALLED', downloads: 5230, rating: 4.5, sizeMb: 64, updatedAt: '2026-12-15', security: '等保三级·内网部署', tags: ['法规映射', '义务清单', '控制测试'], desc: '将法律法规、监管要求与内控制度映射到流程节点与控制活动，支撑合规义务矩阵自动更新。' },
  { id: 'PLG-FCT-041', name: '指标异动预测预警插件', vendor: '集团数据治理中心', category: '预测预警', version: '2.3.2', latestVersion: '2.4.0', platformReq: '审计平台 ≥ 3.2', compatibility: 'PARTIAL', installStatus: 'UPDATE_AVAILABLE', downloads: 8890, rating: 4.4, sizeMb: 178, updatedAt: '2026-12-19', security: '等保三级·模型可解释', tags: ['时序预测', '阈值预警', '归因分析'], desc: '对核心经营与风险指标进行季节性预测与异动检测，当前版本暂不支持国产数据库时序扩展。' },
  { id: 'PLG-KB-052', name: '审计知识库问答插件', vendor: '审计部·知识管理组', category: '知识问答', version: '5.0.0', latestVersion: '5.0.0', platformReq: '审计平台 ≥ 3.3', compatibility: 'PARTIAL', installStatus: 'NOT_INSTALLED', downloads: 15230, rating: 4.9, sizeMb: 320, updatedAt: '2026-12-24', security: '等保三级·权限过滤', tags: ['RAG', '制度问答', '底稿检索'], desc: '基于审计制度、底稿与案例库的检索增强问答，回答按用户数据权限过滤并附引用来源。' },
  { id: 'PLG-DQ-063', name: '审计数据质量稽核插件', vendor: '数据管理部', category: '数据治理', version: '3.0.1', latestVersion: '3.0.1', platformReq: '审计平台 ≥ 3.0', compatibility: 'COMPATIBLE', installStatus: 'INSTALLED', downloads: 6108, rating: 4.3, sizeMb: 96, updatedAt: '2026-12-12', security: '等保三级·内网部署', tags: ['完整性', '一致性', '及时性'], desc: '对审计取数链路执行完整性、唯一性、一致性、及时性稽核，生成数据质量评分与整改工单。' },
  { id: 'PLG-FRD-071', name: '舞弊风险画像插件', vendor: '风控科技有限公司', category: '风险识别', version: '1.6.8', latestVersion: '1.6.8', platformReq: '审计平台 ≥ 3.1', compatibility: 'COMPATIBLE', installStatus: 'NOT_INSTALLED', downloads: 4320, rating: 4.6, sizeMb: 156, updatedAt: '2026-12-10', security: '等保三级·私有化', tags: ['员工画像', '关联关系', '舞弊三角'], desc: '基于舞弊三角理论构建员工、供应商与交易关联画像，识别利益冲突与异常往来线索。' },
  { id: 'PLG-ESP-082', name: '审计报告智能撰稿插件', vendor: '集团数智化中心', category: '审计分析', version: '2.1.0', latestVersion: '2.2.0', platformReq: '审计平台 ≥ 3.2', compatibility: 'COMPATIBLE', installStatus: 'UPDATE_AVAILABLE', downloads: 11020, rating: 4.5, sizeMb: 118, updatedAt: '2026-12-21', security: '等保三级·留痕可审计', tags: ['报告生成', '底稿汇总', '措辞规范'], desc: '汇总审计发现、底稿与整改状态生成报告初稿，支持中央企业报告模板与公文措辞校验。' },
  { id: 'PLG-IT-094', name: 'IT 通用控制测试插件', vendor: '信息技术审计部', category: '合规校验', version: '1.2.5', latestVersion: '1.2.5', platformReq: '审计平台 ≥ 3.3', compatibility: 'INCOMPATIBLE', installStatus: 'NOT_INSTALLED', downloads: 2180, rating: 4.1, sizeMb: 74, updatedAt: '2026-11-28', security: '等保三级·信创适配', tags: ['权限审计', '变更管理', '日志分析'], desc: '覆盖应用权限、变更发布、运维操作与数据库日志的 ITGC 测试；需平台 3.3 以上版本，当前环境为 3.2.6。' },
  { id: 'PLG-PRC-105', name: '流程挖掘增强分析插件', vendor: '流程与内控部', category: '审计分析', version: '2.6.3', latestVersion: '2.6.3', platformReq: '审计平台 ≥ 3.2', compatibility: 'COMPATIBLE', installStatus: 'INSTALLED', downloads: 7845, rating: 4.7, sizeMb: 204, updatedAt: '2026-12-17', security: '等保三级·内网部署', tags: ['事件日志', '一致性检测', '瓶颈分析'], desc: '事件日志导入、流程发现、一致性与瓶颈分析，支持偏差一键转审计疑点。' },
  { id: 'PLG-APP-116', name: '移动端审计作业插件', vendor: '集团数智化中心', category: '审计分析', version: '4.4.2', latestVersion: '4.4.2', platformReq: '审计平台 ≥ 3.2', compatibility: 'COMPATIBLE', installStatus: 'INSTALLED', downloads: 18930, rating: 4.8, sizeMb: 58, updatedAt: '2026-12-23', security: '等保三级·移动安全接入', tags: ['现场审计', '拍照取证', '离线底稿'], desc: '移动现场审计、拍照取证、定位签到与离线底稿同步，适配审计高频六屏与审批移动办理。' }
];

// ================= FE-AUDIT-109 单指标自助配置 =================

export type IndicatorStatus = 'PUBLISHED' | 'DRAFT' | 'GENERATING' | 'PENDING';

export interface IndicatorConfig {
  id: string;
  code: string;
  name: string;
  domain: string;
  caliber: string;
  formula: string;
  source: string;
  granularity: string;
  owner: string;
  refresh: string;
  status: IndicatorStatus;
  autoGenerated: boolean;
  version: string;
  accuracy: number;
  updatedAt: string;
  threshold: string;
}

export const INDICATOR_CONFIGS: IndicatorConfig[] = [
  { id: 'IC-001', code: 'IND-FIN-1001', name: '资产负债率', domain: '财务资金', caliber: '期末负债总额 / 期末资产总额，合并口径，含永续债调整说明', formula: 'SUM(负债合计) / SUM(资产总计) × 100%', source: 'ERP 总账·合并报表', granularity: '集团 / 二级单位', owner: '集团财务部·王雅琴', refresh: '月度', status: 'PUBLISHED', autoGenerated: false, version: 'v3.2', accuracy: 99.6, updatedAt: '2026-12-22 10:20', threshold: '预警 70% / 红线 75%' },
  { id: 'IC-002', code: 'IND-FIN-1002', name: '经营性现金流净额', domain: '财务资金', caliber: '经营活动产生的现金流量净额，合并口径，剔除票据保证金', formula: 'SUM(经营活动现金流入) - SUM(经营活动现金流出)', source: '资金系统·现金流量表', granularity: '集团 / 二级单位 / 项目', owner: '集团资金中心·李建国', refresh: 'T+1', status: 'PUBLISHED', autoGenerated: true, version: 'v2.8', accuracy: 99.2, updatedAt: '2026-12-24 08:00', threshold: '连续 2 季为负预警' },
  { id: 'IC-003', code: 'IND-PUR-2001', name: '集中采购率', domain: '采购供应链', caliber: '集中采购金额 / 采购总金额，按采购方式与品类双维度统计', formula: 'SUM(集中采购订单金额) / SUM(全部采购订单金额) × 100%', source: '采购云·订单中心', granularity: '集团 / 板块 / 品类', owner: '采购管理部·张磊', refresh: '周度', status: 'PUBLISHED', autoGenerated: true, version: 'v1.9', accuracy: 98.7, updatedAt: '2026-12-21 17:30', threshold: '目标 ≥ 85%' },
  { id: 'IC-004', code: 'IND-PUR-2002', name: '采购招标节资率', domain: '采购供应链', caliber: '（招标控制价 - 中标价）/ 招标控制价，仅统计公开招标项目', formula: '(SUM(控制价)-SUM(中标价)) / SUM(控制价) × 100%', source: '采购云·招投标模块', granularity: '集团 / 二级单位', owner: '采购管理部·刘敏', refresh: '月度', status: 'PENDING', autoGenerated: true, version: 'v0.9', accuracy: 97.4, updatedAt: '2026-12-23 15:12', threshold: '低于 3% 需说明' },
  { id: 'IC-005', code: 'IND-SALE-3001', name: '应收账款周转天数', domain: '市场营销', caliber: '平均应收账款余额 / 营业收入 × 365，含应收票据与合同资产', formula: 'AVG(应收账款+应收票据+合同资产) / 营业收入 × 365', source: 'ERP 应收模块 + 销售云', granularity: '集团 / 板块 / 客户', owner: '营销中心·陈立', refresh: '月度', status: 'PUBLISHED', autoGenerated: false, version: 'v4.1', accuracy: 99.1, updatedAt: '2026-12-20 09:40', threshold: '同比上升 15% 预警' },
  { id: 'IC-006', code: 'IND-SALE-3002', name: '客户信用逾期率', domain: '市场营销', caliber: '逾期 30 天以上应收余额 / 应收总额，按客户风险等级分层', formula: 'SUM(逾期>30天应收) / SUM(应收总额) × 100%', source: '销售云·信用管理', granularity: '板块 / 区域 / 客户', owner: '营销中心·赵海涛', refresh: 'T+1', status: 'GENERATING', autoGenerated: true, version: 'v0.1', accuracy: 0, updatedAt: '2026-12-26 09:05', threshold: '预警 8%' },
  { id: 'IC-007', code: 'IND-HR-4001', name: '人均营业收入', domain: '人力资源', caliber: '营业收入 / 平均在岗职工人数，含劳务派遣与外包人员标注', formula: '营业收入 / AVG(期初+期末在岗人数) × 2', source: 'ERP 总账 + HR 系统', granularity: '集团 / 二级单位', owner: '人力资源部·孙雅婷', refresh: '季度', status: 'PUBLISHED', autoGenerated: false, version: 'v2.2', accuracy: 99.8, updatedAt: '2026-12-18 14:00', threshold: '同比下降预警' },
  { id: 'IC-008', code: 'IND-ENG-5001', name: '工程进度款超付率', domain: '工程建设', caliber: '累计支付进度款超审定进度比例的项目金额占比', formula: 'SUM(超付金额>0 项目支付额) / SUM(项目进度款) × 100%', source: '工程管理系统 + 资金系统', granularity: '项目 / 事业部', owner: '工程建设事业部·沈国栋', refresh: '月度', status: 'PUBLISHED', autoGenerated: true, version: 'v1.4', accuracy: 98.3, updatedAt: '2026-12-19 11:26', threshold: '红线 2%' },
  { id: 'IC-009', code: 'IND-CMP-6001', name: '内控缺陷整改完成率', domain: '合规内控', caliber: '期末已完成整改并验证闭环的缺陷数 / 期初未闭环缺陷总数', formula: 'COUNT(整改状态=已闭环) / COUNT(缺陷台账) × 100%', source: '审计整改台账', granularity: '集团 / 二级单位 / 缺陷等级', owner: '审计部·整改处·周明', refresh: '周度', status: 'PUBLISHED', autoGenerated: false, version: 'v5.0', accuracy: 100, updatedAt: '2026-12-25 17:00', threshold: '重大缺陷 100% 闭环' },
  { id: 'IC-010', code: 'IND-CMP-6002', name: '监管问题按期整改率', domain: '合规内控', caliber: '监管通报与检查发现问题在规定期限内完成整改的比例', formula: 'COUNT(按期闭环) / COUNT(监管问题) × 100%', source: '合规管理系统', granularity: '集团 / 二级单位', owner: '合规部·何静', refresh: '月度', status: 'DRAFT', autoGenerated: true, version: 'v0.3', accuracy: 0, updatedAt: '2026-12-24 16:48', threshold: '目标 ≥ 95%' },
  { id: 'IC-011', code: 'IND-RSK-7001', name: '高风险事项处置及时率', domain: '风险管控', caliber: '高风险事项在处置时限内完成响应与方案审批的比例', formula: 'COUNT(响应时长≤SLA) / COUNT(高风险事项) × 100%', source: 'GRC 风险台账', granularity: '集团 / 板块', owner: '风险管理部·高翔', refresh: 'T+1', status: 'PUBLISHED', autoGenerated: true, version: 'v2.0', accuracy: 99.0, updatedAt: '2026-12-23 08:30', threshold: 'SLA 24 小时' },
  { id: 'IC-012', code: 'IND-IT-8001', name: '核心系统可用率', domain: '信息技术', caliber: '核心业务系统月度正常服务时长 / 总时长，剔除计划内维护窗口', formula: '(总时长-故障时长-计划维护) / 总时长 × 100%', source: 'ITSM 监控平台', granularity: '系统 / 数据中心', owner: '信息技术中心·罗斌', refresh: '实时', status: 'PENDING', autoGenerated: false, version: 'v1.1', accuracy: 99.9, updatedAt: '2026-12-22 19:15', threshold: '目标 ≥ 99.95%' }
];

// ================= FE-AUDIT-110 指标展示治理 =================

export type MaskLevel = 'NONE' | 'PARTIAL' | 'FULL' | 'AGG';
export type GovStatus = 'ACTIVE' | 'PENDING' | 'EXPIRED' | 'REJECTED';

export interface DisplayRule {
  id: string;
  indicatorCode: string;
  indicatorName: string;
  displayName: string;
  maskLevel: MaskLevel;
  visibleScope: string;
  roles: string;
  orgs: string;
  hidden: boolean;
  reason: string;
  approver: string;
  effectiveFrom: string;
  status: GovStatus;
}

export const DISPLAY_RULES: DisplayRule[] = [
  { id: 'DG-001', indicatorCode: 'IND-FIN-1001', indicatorName: '资产负债率', displayName: '资产负债率（合并）', maskLevel: 'NONE', visibleScope: '集团全部', roles: '集团领导 / 财务条线 / 审计', orgs: '集团及全部二级单位', hidden: false, reason: '经营决策与监管报送常规指标，全员可见汇总值', approver: '财务总监·王雅琴', effectiveFrom: '2026-01-01', status: 'ACTIVE' },
  { id: 'DG-002', indicatorCode: 'IND-FIN-1002', indicatorName: '经营性现金流净额', displayName: '经营现金流（万元）', maskLevel: 'PARTIAL', visibleScope: '按角色', roles: '集团领导 / 资金中心 / 审计', orgs: '集团本部及二级单位财务负责人', hidden: false, reason: '资金头寸敏感，非财务条线仅展示板块汇总并脱敏到万元', approver: '总会计师·李建国', effectiveFrom: '2026-03-15', status: 'ACTIVE' },
  { id: 'DG-003', indicatorCode: 'IND-SALE-3001', indicatorName: '应收账款周转天数', displayName: '应收周转天数', maskLevel: 'AGG', visibleScope: '仅汇总', roles: '营销条线 / 审计', orgs: '仅板块级汇总，客户明细屏蔽', hidden: false, reason: '客户级应收涉及商业秘密，仅开放板块汇总', approver: '营销中心总经理·陈立', effectiveFrom: '2026-04-01', status: 'ACTIVE' },
  { id: 'DG-004', indicatorCode: 'IND-SALE-3002', indicatorName: '客户信用逾期率', displayName: '客户逾期率（脱敏）', maskLevel: 'FULL', visibleScope: '按角色', roles: '信用管理岗 / 审计', orgs: '营销中心信用组', hidden: true, reason: '单笔客户逾期与授信数据仅限信用与审计岗位，驾驶舱默认屏蔽', approver: '营销中心总经理·陈立', effectiveFrom: '2026-06-01', status: 'ACTIVE' },
  { id: 'DG-005', indicatorCode: 'IND-PUR-2001', indicatorName: '集中采购率', displayName: '集中采购率', maskLevel: 'NONE', visibleScope: '集团全部', roles: '全员（明细限采购条线）', orgs: '集团及全部二级单位', hidden: false, reason: '采购透明度考核指标，汇总值公开', approver: '采购管理部·张磊', effectiveFrom: '2026-01-10', status: 'ACTIVE' },
  { id: 'DG-006', indicatorCode: 'IND-PUR-2002', indicatorName: '采购招标节资率', displayName: '招标节资率', maskLevel: 'PARTIAL', visibleScope: '按组织', roles: '采购条线 / 审计 / 纪检', orgs: '采购管理部及各单位采购部', hidden: false, reason: '项目级控制价与中标价敏感，按组织范围授权', approver: '采购管理部·刘敏', effectiveFrom: '2026-09-01', status: 'PENDING' },
  { id: 'DG-007', indicatorCode: 'IND-HR-4001', indicatorName: '人均营业收入', displayName: '人均营收（区间）', maskLevel: 'PARTIAL', visibleScope: '按角色', roles: '集团领导 / 人力 / 财务', orgs: '集团及二级单位', hidden: false, reason: '涉及薪酬与人员结构，对外仅展示区间值', approver: '人力资源部·孙雅婷', effectiveFrom: '2026-05-20', status: 'ACTIVE' },
  { id: 'DG-008', indicatorCode: 'IND-ENG-5001', indicatorName: '工程进度款超付率', displayName: '工程超付率', maskLevel: 'NONE', visibleScope: '按角色', roles: '工程 / 造价 / 审计 / 纪检', orgs: '工程建设事业部及项目公司', hidden: false, reason: '工程审计重点指标，按项目授权可见', approver: '工程建设事业部·沈国栋', effectiveFrom: '2026-02-01', status: 'ACTIVE' },
  { id: 'DG-009', indicatorCode: 'IND-CMP-6001', indicatorName: '内控缺陷整改完成率', displayName: '缺陷整改完成率', maskLevel: 'NONE', visibleScope: '集团全部', roles: '全员（缺陷明细限审计）', orgs: '集团及全部二级单位', hidden: false, reason: '内控合规透明度指标，汇总公开', approver: '审计部·周明', effectiveFrom: '2026-01-01', status: 'ACTIVE' },
  { id: 'DG-010', indicatorCode: 'IND-CMP-6002', indicatorName: '监管问题按期整改率', displayName: '监管整改按期率', maskLevel: 'FULL', visibleScope: '按角色', roles: '合规 / 审计 / 集团领导', orgs: '合规部、审计部', hidden: true, reason: '监管通报细节在正式披露前严格控制知悉范围', approver: '合规部·何静', effectiveFrom: '2026-10-01', status: 'ACTIVE' },
  { id: 'DG-011', indicatorCode: 'IND-RSK-7001', indicatorName: '高风险事项处置及时率', displayName: '高风险处置及时率', maskLevel: 'NONE', visibleScope: '集团全部', roles: '风控 / 审计 / 各单位负责人', orgs: '集团及全部二级单位', hidden: false, reason: '风险管理考核指标，全员可见汇总', approver: '风险管理部·高翔', effectiveFrom: '2026-03-01', status: 'ACTIVE' },
  { id: 'DG-012', indicatorCode: 'IND-IT-8001', indicatorName: '核心系统可用率', displayName: '核心系统可用率', maskLevel: 'AGG', visibleScope: '仅汇总', roles: '信息技术中心 / 审计', orgs: '仅展示月度汇总，故障明细屏蔽', hidden: false, reason: '故障细节涉及安全漏洞，仅IT与审计可见', approver: '信息技术中心·罗斌', effectiveFrom: '2026-08-15', status: 'EXPIRED' }
];

// ================= FE-AUDIT-111 指标异动纠偏 =================

export type AnomalySeverity = 'HIGH' | 'MID' | 'LOW';
export type AnomalyStatus = 'DETECTED' | 'ATTRIBUTING' | 'CORRECTING' | 'CLOSED';
export type ReasonCategory =
  | 'DATA_QUALITY'
  | 'CALIBER_CHANGE'
  | 'BUSINESS_FLUCT'
  | 'SYSTEM_FAULT'
  | 'POLICY_CHANGE'
  | 'HUMAN_OPERATION'
  | 'DUPLICATE_COUNT'
  | 'FX_TRANSLATION';

export interface CorrectionAnomaly {
  id: string;
  indicatorName: string;
  org: string;
  period: string;
  currentValue: string;
  baselineValue: string;
  changePct: number;
  unit: string;
  reasonCategory: ReasonCategory | null;
  severity: AnomalySeverity;
  status: AnomalyStatus;
  owner: string;
  detectedAt: string;
  action: string;
  attribution: string;
}

export const CORRECTION_ANOMALIES: CorrectionAnomaly[] = [
  { id: 'AC-2026-031', indicatorName: '资产负债率', org: '集团合并', period: '2026-11', currentValue: '72.8%', baselineValue: '68.4%', changePct: 6.4, unit: 'pct', reasonCategory: 'POLICY_CHANGE', severity: 'HIGH', status: 'CORRECTING', owner: '王雅琴', detectedAt: '2026-12-02 08:30', action: '核实永续债重分类影响，补充附注说明并向国资委报送口径', attribution: '新会计准则下 120 亿元永续债由权益重分类至负债，属口径性变动，非经营恶化' },
  { id: 'AC-2026-032', indicatorName: '经营性现金流净额', org: '华东区域公司', period: '2026-11', currentValue: '-8.6 亿元', baselineValue: '12.3 亿元', changePct: -169.9, unit: '%', reasonCategory: 'BUSINESS_FLUCT', severity: 'HIGH', status: 'ATTRIBUTING', owner: '李建国', detectedAt: '2026-12-03 09:10', action: '核查年末集中支付与回款节奏，制定 12 月回款专项计划', attribution: '三季度末大客户回款延迟至 12 月，叠加工程进度款集中支付' },
  { id: 'AC-2026-033', indicatorName: '集中采购率', org: '华南区域公司', period: '2026-11', currentValue: '71.2%', baselineValue: '84.5%', changePct: -15.7, unit: '%', reasonCategory: 'HUMAN_OPERATION', severity: 'MID', status: 'CORRECTING', owner: '张磊', detectedAt: '2026-12-04 14:20', action: '清理区域自行采购目录，补录 23 笔线下采购订单', attribution: '区域采购部将 3 笔框架外采购拆分为小额订单且未走集采目录' },
  { id: 'AC-2026-034', indicatorName: '应收账款周转天数', org: '营销中心', period: '2026-11', currentValue: '96 天', baselineValue: '78 天', changePct: 23.1, unit: '%', reasonCategory: 'BUSINESS_FLUCT', severity: 'HIGH', status: 'ATTRIBUTING', owner: '陈立', detectedAt: '2026-12-05 10:05', action: '对逾期客户分级催收，暂停高风险客户发货', attribution: '房地产下游客户商票逾期增加，应收票据贴现节奏放缓' },
  { id: 'AC-2026-035', indicatorName: '采购招标节资率', org: '华北区域公司', period: '2026-11', currentValue: '1.8%', baselineValue: '5.6%', changePct: -67.9, unit: '%', reasonCategory: 'DATA_QUALITY', severity: 'MID', status: 'DETECTED', owner: '刘敏', detectedAt: '2026-12-08 11:40', action: '核对控制价与中标价取数字段，修复 ETL 映射', attribution: '招投标系统控制价字段变更，ETL 仍取旧字段导致节资率低估' },
  { id: 'AC-2026-036', indicatorName: '人均营业收入', org: '工程建设事业部', period: '2026-Q3', currentValue: '186 万元', baselineValue: '214 万元', changePct: -13.1, unit: '%', reasonCategory: 'CALIBER_CHANGE', severity: 'LOW', status: 'CLOSED', owner: '孙雅婷', detectedAt: '2026-12-06 16:00', action: '统一劳务派遣人员统计口径并回刷三期数据', attribution: '新增外包人员未纳入平均人数分母，口径不一致导致下降' },
  { id: 'AC-2026-037', indicatorName: '工程进度款超付率', org: '西南区域公司', period: '2026-11', currentValue: '3.4%', baselineValue: '0.8%', changePct: 325.0, unit: '%', reasonCategory: 'HUMAN_OPERATION', severity: 'HIGH', status: 'CORRECTING', owner: '沈国栋', detectedAt: '2026-12-09 09:50', action: '暂停相关项目付款，追回超付款并追责造价审核岗', attribution: '监理进度确认与造价审核未联动，存在超付约 260 万元' },
  { id: 'AC-2026-038', indicatorName: '内控缺陷整改完成率', org: '集团合并', period: '2026-11', currentValue: '88.6%', baselineValue: '94.2%', changePct: -5.9, unit: 'pct', reasonCategory: 'BUSINESS_FLUCT', severity: 'MID', status: 'ATTRIBUTING', owner: '周明', detectedAt: '2026-12-10 15:30', action: '督办 14 项逾期缺陷，逐项明确整改验证计划', attribution: '年末整改资源紧张，3 项重大缺陷整改跨期' },
  { id: 'AC-2026-039', indicatorName: '核心系统可用率', org: '信息技术中心', period: '2026-11', currentValue: '99.82%', baselineValue: '99.96%', changePct: -0.14, unit: 'pct', reasonCategory: 'SYSTEM_FAULT', severity: 'MID', status: 'CLOSED', owner: '罗斌', detectedAt: '2026-12-11 02:15', action: '完成数据库主备切换演练与补丁修复，复盘故障报告', attribution: '核心 ERP 数据库主节点磁盘故障导致 38 分钟不可用' },
  { id: 'AC-2026-040', indicatorName: '高风险事项处置及时率', org: '境外业务板块', period: '2026-11', currentValue: '76.0%', baselineValue: '93.0%', changePct: -18.3, unit: 'pct', reasonCategory: 'FX_TRANSLATION', severity: 'MID', status: 'ATTRIBUTING', owner: '高翔', detectedAt: '2026-12-12 10:20', action: '建立境外时区 SLA 值班机制，补录处置时间戳', attribution: '境外单位时差与系统时间未统一，SLA 计时偏差' },
  { id: 'AC-2026-041', indicatorName: '客户信用逾期率', org: '华南区域公司', period: '2026-11', currentValue: '9.8%', baselineValue: '6.1%', changePct: 60.7, unit: '%', reasonCategory: 'DUPLICATE_COUNT', severity: 'HIGH', status: 'CORRECTING', owner: '赵海涛', detectedAt: '2026-12-15 13:45', action: '去重合并同一客户多合同应收，重新计算逾期账龄', attribution: '同一客户多合同在客户主数据未合并，逾期余额重复汇总' },
  { id: 'AC-2026-042', indicatorName: '监管问题按期整改率', org: '集团合规部', period: '2026-11', currentValue: '91.0%', baselineValue: '97.0%', changePct: -6.2, unit: 'pct', reasonCategory: 'POLICY_CHANGE', severity: 'MID', status: 'DETECTED', owner: '何静', detectedAt: '2026-12-18 09:00', action: '对照新监管要求补充整改措施，更新合规义务库', attribution: '新版国资委内控评价细则新增 12 项整改要求，原计划未覆盖' }
];

export const REASON_CATEGORY_META: Record<ReasonCategory, string> = {
  DATA_QUALITY: '数据质量',
  CALIBER_CHANGE: '口径变更',
  BUSINESS_FLUCT: '业务波动',
  SYSTEM_FAULT: '系统故障',
  POLICY_CHANGE: '外部政策',
  HUMAN_OPERATION: '人为操作',
  DUPLICATE_COUNT: '重复计算',
  FX_TRANSLATION: '汇率/折算'
};

// ================= FE-AUDIT-112 风险台账（平台运营中心 Tab） =================

export type LedgerLevel = 'MAJOR' | 'IMPORTANT' | 'GENERAL';
export type LedgerStatus = 'OPEN' | 'RESPONDING' | 'MONITORING' | 'CLOSED';

export interface LedgerRisk {
  id: string;
  riskNo: string;
  name: string;
  categoryL1: string;
  categoryL2: string;
  categoryL3: string;
  org: string;
  level: LedgerLevel;
  source: string;
  owner: string;
  exposureWan: number;
  status: LedgerStatus;
  response: string;
  updatedAt: string;
}

export const LEDGER_RISKS: LedgerRisk[] = [
  { id: 'LR-001', riskNo: 'FX-2026-0112', name: '境外项目汇率波动与制裁合规风险', categoryL1: '市场风险', categoryL2: '汇率风险', categoryL3: '外币敞口未套保', org: '境外业务板块·东南亚事业部', level: 'MAJOR', source: '风险评估', owner: '高翔', exposureWan: 48600, status: 'RESPONDING', response: '扩大远期结售汇套保比例至 70%，建立制裁名单周度筛查', updatedAt: '2026-12-24 16:20' },
  { id: 'LR-002', riskNo: 'FX-2026-0111', name: '重大项目工程款超付风险', categoryL1: '运营风险', categoryL2: '工程项目', categoryL3: '进度款审核失效', org: '工程建设事业部·西南项目部', level: 'MAJOR', source: '审计发现', owner: '沈国栋', exposureWan: 2600, status: 'RESPONDING', response: '暂停付款并追回超付款，上线监理-造价联动校验', updatedAt: '2026-12-23 11:08' },
  { id: 'LR-003', riskNo: 'FX-2026-0110', name: '供应商拆分订单规避招标', categoryL1: '运营风险', categoryL2: '采购管理', categoryL3: '化整为零规避招标', org: '华东区域公司·采购部', level: 'IMPORTANT', source: '流程挖掘', owner: '张磊', exposureWan: 594, status: 'OPEN', response: '纳入采购合规专项核查，完善同供应商合并识别规则', updatedAt: '2026-12-24 09:40' },
  { id: 'LR-004', riskNo: 'FX-2026-0109', name: '应收账款逾期与客户信用风险', categoryL1: '市场风险', categoryL2: '信用风险', categoryL3: '下游客户商票违约', org: '营销中心·华东大区', level: 'MAJOR', source: '预警模型', owner: '陈立', exposureWan: 32800, status: 'MONITORING', response: '分级催收并暂停高风险客户发货，计提坏账准备', updatedAt: '2026-12-22 15:30' },
  { id: 'LR-005', riskNo: 'FX-2026-0108', name: '资金支付越权审批', categoryL1: '财务风险', categoryL2: '资金活动', categoryL3: '授权审批控制失效', org: '集团财务部·资金中心', level: 'MAJOR', source: '巡检风险单', owner: '李建国', exposureWan: 460, status: 'RESPONDING', response: '冻结相关账号复核权限，重构支付复核岗位分离', updatedAt: '2026-12-23 17:02' },
  { id: 'LR-006', riskNo: 'FX-2026-0107', name: '合同先履行后会签', categoryL1: '法律合规风险', categoryL2: '合同管理', categoryL3: '评审流程绕行', org: '集团法务合规部', level: 'IMPORTANT', source: '流程挖掘', owner: '陈思颖', exposureWan: 1200, status: 'OPEN', response: '合同系统加硬控制：未完成会签禁止用印', updatedAt: '2026-12-22 10:15' },
  { id: 'LR-007', riskNo: 'FX-2026-0106', name: '数据质量导致监管报送偏差', categoryL1: '合规风险', categoryL2: '监管报送', categoryL3: '主数据不一致', org: '集团数据治理中心', level: 'IMPORTANT', source: '合规检查', owner: '罗斌', exposureWan: 0, status: 'RESPONDING', response: '建立报送前数据质量稽核门禁，统一客户与供应商主数据', updatedAt: '2026-12-21 14:50' },
  { id: 'LR-008', riskNo: 'FX-2026-0105', name: '核心系统单点故障与业务中断', categoryL1: '信息科技风险', categoryL2: '系统可用性', categoryL3: '数据库主节点单点', org: '信息技术中心', level: 'IMPORTANT', source: 'IT 审计', owner: '罗斌', exposureWan: 800, status: 'MONITORING', response: '完成主备切换演练，推进双活数据中心建设', updatedAt: '2026-12-20 19:26' },
  { id: 'LR-009', riskNo: 'FX-2026-0104', name: '境外用工合规与税务风险', categoryL1: '法律合规风险', categoryL2: '境外经营', categoryL3: '当地劳动法与转让定价', org: '境外业务板块·非洲事业部', level: 'IMPORTANT', source: '外部情报', owner: '何静', exposureWan: 3600, status: 'OPEN', response: '聘请当地律所开展用工与税务专项体检', updatedAt: '2026-12-19 09:12' },
  { id: 'LR-010', riskNo: 'FX-2026-0103', name: '存货账实不符与跌价风险', categoryL1: '运营风险', categoryL2: '存货管理', categoryL3: '异地仓盘点差异', org: '华南区域公司·供应链部', level: 'GENERAL', source: '内部审计', owner: '吴嘉豪', exposureWan: 2100, status: 'RESPONDING', response: '组织年末全盘，差异追溯并完善 WMS 条码管理', updatedAt: '2026-12-18 16:40' },
  { id: 'LR-011', riskNo: 'FX-2026-0102', name: '招投标围标串标线索', categoryL1: '合规风险', categoryL2: '采购管理', categoryL3: '投标人关联关系', org: '集团采购管理部', level: 'MAJOR', source: '举报核查', owner: '张磊', exposureWan: 8800, status: 'OPEN', response: '移交纪检监察组核查，暂停相关项目评标结果', updatedAt: '2026-12-17 11:05' },
  { id: 'LR-012', riskNo: 'FX-2026-0101', name: '费用报销附件缺失与标准外支出', categoryL1: '财务风险', categoryL2: '费用管理', categoryL3: '报销审核不严', org: '集团办公室', level: 'GENERAL', source: '流程挖掘', owner: '冯晓梅', exposureWan: 86, status: 'CLOSED', response: '上线发票验真与差旅标准自动校验，完成退单整改', updatedAt: '2026-12-15 15:30' }
];

// ================= FE-AUDIT-113 督查督办（平台运营中心 Tab） =================

export type SuperviseStatus = 'NOT_STARTED' | 'DOING' | 'NEAR_OVERDUE' | 'OVERDUE' | 'DONE';
export type SupervisePriority = 'HIGH' | 'MID' | 'LOW';

export interface SuperviseTask {
  id: string;
  taskNo: string;
  title: string;
  source: string;
  org: string;
  owner: string;
  deadline: string;
  progress: number;
  status: SuperviseStatus;
  priority: SupervisePriority;
  urgeCount: number;
  lastUrgeAt: string | null;
  requirement: string;
}

export const SUPERVISE_TASKS: SuperviseTask[] = [
  { id: 'SV-001', taskNo: 'DB-2026-021', title: '国资委内控评价问题整改闭环', source: '国资委检查反馈', org: '审计部牵头·各二级单位', owner: '周明', deadline: '2026-12-31', progress: 82, status: 'NEAR_OVERDUE', priority: 'HIGH', urgeCount: 4, lastUrgeAt: '2026-12-25 09:00', requirement: '12 项评价缺陷逐项整改并提交佐证材料，重大缺陷须主要负责人签字' },
  { id: 'SV-002', taskNo: 'DB-2026-020', title: '资金支付越权审批专项治理', source: '审计发现', org: '集团财务部·资金中心', owner: '李建国', deadline: '2026-12-28', progress: 65, status: 'DOING', priority: 'HIGH', urgeCount: 2, lastUrgeAt: '2026-12-24 14:30', requirement: '完成授权矩阵重构、账号复核与 460 万元支付核查报告' },
  { id: 'SV-003', taskNo: 'DB-2026-019', title: '华东区域拆分订单规避招标核查', source: '流程挖掘疑点', org: '华东区域公司·采购部', owner: '张磊', deadline: '2026-12-30', progress: 40, status: 'DOING', priority: 'HIGH', urgeCount: 3, lastUrgeAt: '2026-12-25 10:15', requirement: '核查 3 笔 198 万元订单及近 12 个月同供应商交易，形成处理意见' },
  { id: 'SV-004', taskNo: 'DB-2026-018', title: '境外资金套保比例提升方案', source: '总经理办公会', org: '境外业务板块·财务部', owner: '高翔', deadline: '2027-01-15', progress: 25, status: 'DOING', priority: 'MID', urgeCount: 1, lastUrgeAt: '2026-12-20 16:00', requirement: '形成东南亚、非洲板块汇率敞口测算与套保方案，报董事会审议' },
  { id: 'SV-005', taskNo: 'DB-2026-017', title: '工程超付款追回与责任认定', source: '审计报告', org: '工程建设事业部', owner: '沈国栋', deadline: '2026-12-20', progress: 70, status: 'OVERDUE', priority: 'HIGH', urgeCount: 6, lastUrgeAt: '2026-12-25 08:40', requirement: '追回超付 260 万元，完成造价与监理责任认定并问责' },
  { id: 'SV-006', taskNo: 'DB-2026-016', title: '客户信用逾期专项催收', source: '风险预警', org: '营销中心', owner: '陈立', deadline: '2026-12-31', progress: 58, status: 'NEAR_OVERDUE', priority: 'HIGH', urgeCount: 5, lastUrgeAt: '2026-12-24 17:20', requirement: '逾期 30 天以上客户逐户制定回款计划，重大客户上报风控委' },
  { id: 'SV-007', taskNo: 'DB-2026-015', title: '合同会签硬控制上线', source: '内控缺陷整改', org: '法务合规部·信息中心', owner: '陈思颖', deadline: '2027-01-10', progress: 15, status: 'NOT_STARTED', priority: 'MID', urgeCount: 0, lastUrgeAt: null, requirement: '合同系统配置未完成会签禁止用印规则，完成 UAT 与培训' },
  { id: 'SV-008', taskNo: 'DB-2026-014', title: '供应商主数据与关联关系治理', source: '纪检监察建议', org: '采购管理部·数据中心', owner: '吴嘉豪', deadline: '2027-01-20', progress: 33, status: 'DOING', priority: 'MID', urgeCount: 2, lastUrgeAt: '2026-12-22 11:00', requirement: '完成 1.2 万家供应商去重合并与关联关系图谱建设' },
  { id: 'SV-009', taskNo: 'DB-2026-013', title: '核心数据库双活演练复盘', source: 'IT 审计', org: '信息技术中心', owner: '罗斌', deadline: '2026-12-26', progress: 90, status: 'DOING', priority: 'MID', urgeCount: 1, lastUrgeAt: '2026-12-23 09:30', requirement: '提交 38 分钟中断故障复盘与双活建设路线图' },
  { id: 'SV-010', taskNo: 'DB-2026-012', title: '监管检查问题台账销号', source: '金融监管总局检查', org: '合规部', owner: '何静', deadline: '2026-12-25', progress: 100, status: 'DONE', priority: 'HIGH', urgeCount: 3, lastUrgeAt: '2026-12-20 15:00', requirement: '18 项监管意见全部整改销号，整改报告已报送' },
  { id: 'SV-011', taskNo: 'DB-2026-011', title: '年末存货全盘与差异核查', source: '年度审计计划', org: '华南区域公司', owner: '黄志远', deadline: '2026-12-31', progress: 45, status: 'DOING', priority: 'MID', urgeCount: 0, lastUrgeAt: null, requirement: '完成异地仓全盘，差异率控制在 0.5% 以内并形成盘点报告' },
  { id: 'SV-012', taskNo: 'DB-2026-010', title: '审计移动作业插件全员推广', source: '数字化建设方案', org: '审计部·数智化中心', owner: '周明', deadline: '2027-02-28', progress: 20, status: 'NOT_STARTED', priority: 'LOW', urgeCount: 0, lastUrgeAt: null, requirement: '完成 320 名审计人员培训与现场审计场景试点验收' }
];
