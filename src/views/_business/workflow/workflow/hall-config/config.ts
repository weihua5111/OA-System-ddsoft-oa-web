/**
 * 使用帮助配置（/workflow/hall-config）与预览页（/workflow/hall-config/preview）共用的
 * 数据模型 + 默认值 + 本地存储读写。
 *
 * 注意：这是独立页面，与政务大厅路由 /wecom/hall/* 完全解耦，
 * 不改动大厅的 personal / mine 等既有页面。
 *
 * 后端接口就绪后，只需替换 loadConfig / saveConfig 两个函数的实现（改成读写 API），
 * 两个页面无需改动。
 */

/**
 * 7 个 Tab 的内部 key。
 * 2026-11-03：与旧版 personal.vue 完全一致 —— 首项是 basic（基本信息），
 * 「办理条件」区块挂在 basic 这个 Tab 上（旧版就是这么绑的），不单独占一个 Tab。
 */
export type TabKey = 'basic' | 'process' | 'materials' | 'fee' | 'basis' | 'location' | 'faq';

/** Tab 配置：顶部文案 + 区块标题 + 是否开启 */
export interface TabConfig {
  key: TabKey;
  label: string;
  blockTitle: string;
  enabled: boolean;
}

/** 详情页 Meta 字段：标签文案 + 值 + 颜色（可勾选必填星号） */
export interface MetaField {
  key: string;
  label: string;
  value: string;
  color: string;
  required?: boolean;
}

/** 办理流程步骤（序号 + 步骤名 + 说明） */
export interface ProcessStep {
  id: string;
  index: number;
  name: string;
  desc: string;
}

export type MaterialNecessity = 'required' | 'optional' | 'conditional';

/** 申请材料表头文字（6 列，可在配置页逐列修改） */
export interface MaterialHeaders {
  index: string;
  name: string;
  type: string;
  copies: string;
  necessity: string;
  action: string;
}

/** 申请材料行 */
export interface MaterialRow {
  id: string;
  name: string;
  type: string;
  copies: string;
  necessity: MaterialNecessity;
  attachment?: string;
}

/** 办理条件行（收费标准 / 办理地点复用同一结构） */
export interface ConditionRow {
  id: string;
  text: string;
}

/** 设定依据行的链接方式：附件文件 或 外部 URL（二选一） */
export type BasisLinkType = 'attachment' | 'url';

/** 设定依据行：名称 + 附件/URL（二选一） */
export interface BasisRow {
  id: string;
  name: string;
  linkType: BasisLinkType;
  /** 附件地址（linkType = attachment 时生效） */
  attachment?: string;
  /** 外部链接（linkType = url 时生效） */
  url?: string;
}

/**
 * 咨询绑定人员：配置页用 UserSelector 单选绑定，
 * 预览页点「咨询」直接通过 IM 深链（/wecom?sessionId=id&type=friend）与该用户开聊。
 */
export interface ConsultUser {
  id: string;
  name: string;
}

/** 常见问题行（问题 + 答案，预览页 FAQ 区块逐条渲染） */
export interface FaqRow {
  id: string;
  q: string;
  a: string;
}

/** 底部 5 个操作按钮的文案 */
export interface FooterButtons {
  fav: { label: string };
  share: { label: string };
  consult: { label: string };
  viewGuide: { label: string };
  apply: { label: string };
}

/** 全量配置（配置页保存 / 预览页读取的统一结构） */
export interface ConfigState {
  title: string;
  tags: string[];
  score: number;
  scoreLabel: string;
  meta: MetaField[];
  tabs: TabConfig[];
  /** 基本信息（富文本 HTML，渲染在「基本信息」区块里） */
  basicInfo: string;
  processSteps: ProcessStep[];
  materialsTitle: string;
  materialsEnabled: boolean;
  materialHeaders: MaterialHeaders;
  materials: MaterialRow[];
  conditionsTitle: string;
  conditionsEnabled: boolean;
  conditions: ConditionRow[];
  /** 收费标准：标题 + 条目（维护方式同办理条件） */
  feeTitle: string;
  fees: ConditionRow[];
  /** 设定依据：标题 + 行（名称 + 附件/URL） */
  basisTitle: string;
  basisRows: BasisRow[];
  /** 办理地点：标题 + 条目（维护方式同办理条件） */
  locationTitle: string;
  locations: ConditionRow[];
  /** 常见问题：问答行列表（区块标题走 tabs 里 faq 的 blockTitle） */
  faqs: FaqRow[];
  /** 咨询按钮绑定的联系人（null = 未配置，预览页点咨询会提示） */
  consultUser: ConsultUser | null;
  footerButtons: FooterButtons;
}

/**
 * localStorage key 前缀，实际 key = 前缀.definitionId
 * 2026-11-03 升到 v2：Tab 键与默认值已改成和旧版一致（basic 首项），
 * 旧缓存里的 conditions 键会让预览页仍显示旧的 Tab 结构，故换前缀作废旧缓存。
 */
export const STORAGE_KEY_PREFIX = 'workflow.hall-config.v2';

/** 申请材料类型下拉选项 */
export const matTypeOptions = [
  { label: '电子表单', value: '电子表单' },
  { label: '电子证照', value: '电子证照' },
  { label: '扫描件', value: '扫描件' },
  { label: '纸质材料', value: '纸质材料' },
  { label: '图片', value: '图片' },
  { label: '其他', value: '其他' }
];

/** 材料必要性下拉选项（value 收敛为 MaterialNecessity，避免 NSelect 类型推导冲突） */
export const necessityOptions: Array<{ label: string; value: MaterialNecessity }> = [
  { label: '必需', value: 'required' },
  { label: '容缺', value: 'optional' },
  { label: '条件必交', value: 'conditional' }
];

/** 由 definitionId 生成存储 key（空 id 用 default） */
export function configStorageKey(definitionId: string): string {
  return `${STORAGE_KEY_PREFIX}.${definitionId || 'default'}`;
}

/** 安全解码 URL query（中文已解码时 decodeURIComponent 会抛错，兜底返回原值） */
export function safeDecodeUrlQuery(value: unknown): string {
  const str = String(value ?? '');
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

/** 默认配置：首次进入或本地无缓存时使用 */
export function createDefaultConfig(definitionName: string): ConfigState {
  return {
    title: definitionName || '企业职工基本养老保险参保登记',
    tags: ['行政许可', '全程网办', '最多跑一次', '即办件'],
    score: 4.9,
    scoreLabel: '综合评分',
    meta: [
      // 与旧版一致：只有「承诺时限」带红色星号，承办部门不带
      { key: 'dept', label: '承办部门', value: '市人力资源和社会保障局', color: '#1f1f1f' },
      { key: 'object', label: '服务对象', value: '自然人 / 企业法人', color: '#1f1f1f' },
      { key: 'itemType', label: '办件类型', value: '承诺件', color: '#1f1f1f' },
      { key: 'time', label: '承诺时限', value: '1个工作日', color: '#165DFF', required: true },
      { key: 'form', label: '办理形式', value: '网上办理 / 窗口办理', color: '#1f1f1f' },
      { key: 'onSite', label: '到现场次数', value: '0 次', color: '#1f1f1f' }
    ],
    tabs: [
      { key: 'basic', label: '基本信息', blockTitle: '基本信息', enabled: true },
      { key: 'process', label: '办理流程', blockTitle: '办理流程', enabled: true },
      { key: 'materials', label: '申请材料', blockTitle: '申请材料', enabled: true },
      { key: 'fee', label: '收费标准', blockTitle: '收费标准', enabled: true },
      { key: 'basis', label: '设定依据', blockTitle: '设定依据', enabled: true },
      { key: 'location', label: '办理地点', blockTitle: '办理地点', enabled: true },
      { key: 'faq', label: '常见问题', blockTitle: '常见问题', enabled: true }
    ],
    basicInfo:
      '<p>本事项适用于企业职工基本养老保险参保登记。用人单位应当自用工之日起 30 日内为职工申请办理社会保险登记，灵活就业人员可自行申请。</p><p>办理时限：材料齐全且符合法定形式的，即时受理，1 个工作日内办结。</p>',
    processSteps: [
      { id: 's1', index: 1, name: '在线申请', desc: '用户登录平台，填写申请信息并上传电子材料' },
      { id: 's2', index: 2, name: '受理审核', desc: '工作人员对申请材料进行审查，确认是否齐全合规' },
      { id: 's3', index: 3, name: '后台办理', desc: '转入后台流程审批，需通过所有审批节点' },
      { id: 's4', index: 4, name: '出证送达', desc: '办理完成后电子证照自动下发，纸质证照可邮寄' }
    ],
    materialsTitle: '申请材料',
    materialsEnabled: true,
    materialHeaders: {
      index: '序号',
      name: '材料名称',
      type: '类型',
      copies: '份数',
      necessity: '必要性',
      action: '操作'
    },
    materials: [
      { id: 'm1', name: '社会保险参保登记表', type: '电子表单', copies: '1 份', necessity: 'required' },
      { id: 'm2', name: '申请人身份证件', type: '电子证照', copies: '1 份', necessity: 'required' },
      { id: 'm3', name: '近期免冠一寸照片', type: '扫描件', copies: '1 份', necessity: 'optional' },
      { id: 'm4', name: '委托代办授权书', type: '扫描件', copies: '1 份', necessity: 'conditional' }
    ],
    conditionsTitle: '办理条件',
    conditionsEnabled: true,
    conditions: [
      { id: 'c1', text: '申请人已年满 16 周岁（灵活就业人员不受此限）' },
      { id: 'c2', text: '与用人单位签订劳动合同或存在事实劳动关系' },
      { id: 'c3', text: '用人单位已依法办理社会保险登记' },
      { id: 'c4', text: '材料齐全且符合法定形式' }
    ],
    feeTitle: '收费标准',
    fees: [{ id: 'f1', text: '本事项不收取任何费用。' }],
    basisTitle: '设定依据',
    basisRows: [
      {
        id: 'b1',
        name: '《中华人民共和国社会保险法》（中华人民共和国主席令第三十五号）',
        linkType: 'url',
        url: ''
      },
      {
        id: 'b2',
        name: '《社会保险登记管理暂行办法》（劳动和社会保障部令第 1 号）',
        linkType: 'url',
        url: ''
      },
      {
        id: 'b3',
        name: '《关于印发〈社会保险登记管理暂行办法〉的通知》（劳社部发〔1999〕3 号）',
        linkType: 'url',
        url: ''
      }
    ],
    locationTitle: '办理地点',
    locations: [
      { id: 'l1', text: '办理地点：政务服务中心 3 楼人力资源和社会保障窗口' },
      { id: 'l2', text: '工作时间：工作日 09:00 – 17:00（中午 12:00 – 13:30 休息）' },
      { id: 'l3', text: '联系电话：010-12345678' },
      { id: 'l4', text: '交通指引：地铁 1 号线 XX 站 B 出口步行 300 米' }
    ],
    faqs: [
      {
        id: 'q1',
        q: '灵活就业人员如何缴纳基本养老保险？',
        a: '可通过本大厅在线申请，也可携带身份证到社保经办机构办理。'
      },
      {
        id: 'q2',
        q: '办理后多久可以在社保系统查询到缴费记录？',
        a: '正常情况下 3 个工作日内可查询。银行代扣的建议 7 个工作日后查询。'
      },
      {
        id: 'q3',
        q: '是否可以为他人代办？',
        a: '可以。需提供双方身份证原件及授权委托书（扫描件）。'
      }
    ],
    // 咨询绑定人员默认为空，由配置页「选择人员」绑定后保存生效
    consultUser: null,
    footerButtons: {
      fav: { label: '收藏' },
      share: { label: '分享' },
      consult: { label: '咨询' },
      viewGuide: { label: '查看办事指南' },
      apply: { label: '立即在线办理' }
    }
  };
}

/**
 * 读取配置：优先本地缓存，无缓存或解析失败时用默认值。
 * 用浅合并兜底，避免旧版本缓存缺字段导致预览页取到 undefined。
 */
export function loadConfig(definitionId: string, definitionName: string): ConfigState {
  const fallback = createDefaultConfig(definitionName);
  try {
    const raw = localStorage.getItem(configStorageKey(definitionId));
    if (!raw) return fallback;
    const cached = JSON.parse(raw) as Partial<ConfigState>;
    return { ...fallback, ...cached };
  } catch {
    return fallback;
  }
}

/** 保存配置到本地缓存（后端接口就绪后替换为 API 调用） */
export function saveConfig(definitionId: string, config: ConfigState): void {
  localStorage.setItem(configStorageKey(definitionId), JSON.stringify(config));
}
