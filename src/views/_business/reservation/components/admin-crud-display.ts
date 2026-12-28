/**
 * 20261228-chenweihua
 * 后台配置页通用 CRUD 的展示映射：字段标签中文化、枚举/状态/时间单元格格式化。
 *
 * 约束：纯函数、无 Vue 依赖；选项反查表由调用方按 fields 传入，本模块不读 props。
 */

/**
 * 20261007-chenweihua：字段标签中文化映射表。
 *
 * 配置页的 `fields` / `columns` 都直接写英文列名（label: 'name'、title: 'kind'），
 * 逐页翻译要改多个文件、且新增字段时极易漏译；在这一层统一映射，加字段只补一行。
 * 找不到的键原样返回 —— 后续新增字段忘了补表，不会显示成空白，只是保持英文，便于排查。
 */
export const LABEL_ZH: Record<string, string> = {
  // 通用字段
  name: '名称',
  remark: '备注',
  summary: '说明',
  status: '状态',
  type: '类型',
  kind: '分类',
  value: '取值',
  key: '键',
  label: '显示名',
  color: '颜色',
  order: '排序',
  // 资源/ 服务
  resourceType: '资源类型',
  resourceKind: '资源分类',
  serviceId: '服务',
  bizForm: '业务形态',
  sceneId: '场景',
  catalogId: '目录',
  // 规则 / 策略
  prio: '优先级',
  priority: '优先级',
  condition: '触发条件',
  slaId: 'SLA 策略',
  dispatchRuleId: '派单规则',
  strategy: '策略',
  // 资产
  assetNo: '资产编号',
  categoryPath: '分类路径',
  model: '型号',
  location: '位置',
  deptName: '部门',
  ownerName: '负责人',
  maintExpireAt: '维保到期',
  // 表单
  formId: '表单',
  // 时段
  slotRuleId: '时段规则',
  week: '周次',
  start: '开始',
  end: '结束',
  dateFrom: '起始日期',
  dateTo: '结束日期',
  // 巡检 / 故障 / 配件
  planName: '巡检计划',
  faultCode: '故障分类',
  partName: '配件',
  quantity: '数量',
  unit: '单位',
  price: '单价',
  serviceArea: '服务范围',
  lat: '纬度',
  lng: '经度',
  radius: '半径',
  // 20261228-chenweihua：补齐所有配置页实际声明的字段（此前仅覆盖一部分，其余在抽屉里露英文键名）
  title: '标题',
  content: '内容',
  description: '说明',
  clockType: '计时方式',
  businessHourOnly: '仅工作时间计时',
  firstResponseMin: '首次响应时限（分钟）',
  resolveMin: '解决时限（分钟）',
  warnRatio: '预警比例',
  escalateTo: '超时升级至',
  needAccept: '需要受理',
  needDispatch: '需要派单',
  needDoubleConfirm: '需要双确认',
  needApproval: '需要审批',
  needServiceForm: '需要服务表单',
  needStart: '需要开始确认',
  needFinish: '需要完工确认',
  needResultConfirm: '需要结果确认',
  needReview: '需要评价',
  needPay: '需要支付',
  hostCanModify: '允许受约人修改',
  slotMode: '时段模式',
  qrMode: '二维码模式',
  dynamicRefreshSec: '二维码刷新间隔（秒）',
  applyFormId: '申请表单',
  serviceFormId: '服务表单',
  reviewFormId: '评价表单',
  slotTime: '时段',
  slaFirstResponseAt: '首次响应时间',
  slaResolveAt: '解决时间',
  providerUserName: '受约人账号',
  // 支付渠道
  apiUrl: '接口地址',
  appId: '应用编号',
  merchantNo: '商户号',
  privateKeyPath: '私钥路径',
  certPath: '证书路径',
  notifyUrl: '回调地址',
  feeRate: '费率',
  minAmount: '最低金额',
  settleAccount: '结算账号',
  channel: '渠道',
  sandbox: '沙箱环境',
  enabled: '是否启用',
  refundSupport: '退款方式',
  merchantNoMask: '商户号',
  appIdMask: '应用编号',
  certConfigured: '证书已配置',
  privateKeyConfigured: '私钥已配置',
  // 20261228-chenweihua：补齐配置页新暴露的业务字段（资产/配件/计划/派单/时段规则/例外日）
  code: '编码',
  stock: '库存',
  cycle: '周期',
  nextDate: '下次执行日期',
  assetId: '关联资产',
  ruleName: '规则名称',
  weekdays: '生效星期',
  timeFrom: '开始时间',
  timeTo: '结束时间',
  slotMinutes: '时段时长（分钟）',
  intervalMin: '时段间隔（分钟）',
  capacity: '每档名额',
  exceptionDate: '例外日期',
  exceptionType: '例外类型',
  reason: '原因'
};

/** 常见布尔/状态裸值的统一中文映射（无字段选项时命中） */
const VALUE_ZH: Record<string, string> = {
  enabled: '启用',
  disabled: '停用',
  active: '启用',
  inactive: '停用',
  true: '是',
  false: '否'
};

/** 状态字面量 → 彩色 chip 色调（仅用 shell 的语义类） */
const STATUS_TONE: Record<string, string> = {
  enabled: 'rsv-chip--success',
  active: 'rsv-chip--success',
  true: 'rsv-chip--success',
  disabled: 'rsv-chip--danger',
  inactive: 'rsv-chip--danger',
  false: 'rsv-chip--danger'
};

/** 20261228-chenweihua：查表统一小写（LABEL_ZH 里有大量驼峰键，原先按小写查永远命中不了） */
const LABEL_ZH_LOWER: Record<string, string> = Object.fromEntries(
  Object.entries(LABEL_ZH).map(([k, v]) => [k.toLowerCase(), v])
);

/** 标签中文化：查不到映射时退回原文，不让它渲染成空白 */
export function zh(label: string) {
  const key = label.trim();
  const hit = LABEL_ZH_LOWER[key.toLowerCase()] ?? LABEL_ZH[key];
  if (hit) return hit;
  // 形如 "certPath (敏感，编辑留空保留原值)"：基础键命中后保留括号说明，避免整串露英文
  const m = /^([A-Za-z][A-Za-z0-9_]*)\s*(\(.*\))$/.exec(key);
  if (m) {
    const base = LABEL_ZH_LOWER[m[1].toLowerCase()] ?? LABEL_ZH[m[1]];
    if (base) return `${base} ${m[2]}`;
  }
  return label;
}

/** ISO / 毫秒时间戳统一显示为「YYYY-MM-DD HH:mm」，避免表格里裸露 T 与毫秒 */
export function formatDate(raw: unknown): string | null {
  if (typeof raw === 'number' && raw > 1e11) {
    const d = new Date(raw);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  if (typeof raw === 'string') {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(raw);
    if (m) return `${m[1]} ${m[2]}`;
  }
  return null;
}

export type OptionLabelMap = Map<string, Map<string, string>>;

/**
 * 单元格展示值中文化：
 * 1. 字段声明了 select options → 用 option.label 反查（如 clockType 的 dual → 双钟）；
 * 2. 命中常见状态词（enabled/disabled/true/false）→ 中文；
 * 3. 时间串标准化；其余原样返回，避免把未知数据渲染成空白。
 */
export function displayValue(key: string, value: unknown, labels: OptionLabelMap): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'boolean') return value ? '是' : '否';
  const raw = String(value);
  const label = labels.get(key)?.get(raw) ?? VALUE_ZH[raw];
  if (label) return label;
  return formatDate(value) ?? value;
}

/** 关键字匹配文本：把主要字段按中文展示值拼成小写文本，供本地搜索 includes 判断 */
export function rowSearchText(row: Record<string, unknown>, keys: string[], labels: OptionLabelMap) {
  return keys
    .map(k => displayValue(k, row[k], labels))
    .filter(v => v !== null && v !== undefined && typeof v !== 'object')
    .map(String)
    .join(' ')
    .toLowerCase();
}

/** status 单元格的文案与色调：启用/停用中文，不裸露 enabled/disabled */
export function statusMeta(value: unknown, labels: OptionLabelMap) {
  const raw = value == null ? '' : String(value);
  const label = labels.get('status')?.get(raw) ?? VALUE_ZH[raw] ?? (raw || '未设置');
  return { label, tone: STATUS_TONE[raw] ?? '' };
}

/**
 * 20261228-chenweihua：数据表最小宽度（NDataTable 的 scroll-x）。
 * 列多（如支付渠道 8 列）时不给 scroll-x 会被容器裁掉右侧列与操作列；
 * 按已声明列宽求和 + 操作列 132px，窄表仍自适应铺满容器。
 */
export function tableScrollX(columns: Array<{ width?: unknown; minWidth?: unknown }>) {
  const sum = columns.reduce((acc, col) => {
    const w = Number(col?.width ?? col?.minWidth ?? 0);
    return acc + (w > 0 ? w : 160);
  }, 0);
  return sum + 132;
}
