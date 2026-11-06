/**
 * 使用帮助配置（/workflow/hall-config）与预览页（/workflow/hall-config/preview）共用的
 * 数据模型 + 默认值 + 后端读写。
 *
 * 注意：这是独立页面，与政务大厅路由 /wecom/hall/* 完全解耦，
 * 不改动大厅的 personal / mine 等既有页面。
 *
 * 20261104-chenweihua：存储从 localStorage 迁到后端
 * （/workflow/definition/hall/config，表 fe_wf_hall_config）。
 * 语义：本文件 createDefaultConfig 的返回值就是「默认数据」，
 * 后端有该流程的配置行时逐字段覆盖默认值（以用户配置为主），无行则整体用默认数据。
 * 页面依赖 loadConfig / saveConfig / resetConfig / isHelpEnabled 四个函数，读写实现换掉而调用点无需改结构。
 *
 * 依赖：@/types/api/workflow-hall-config（数据模型与 DTO）、@/service/api/workflow/hallConfig
 * 被依赖：hall-config/index.vue、hall-config/preview/index.vue
 */
import { deleteHallConfig, fetchHallConfig, saveHallConfig } from '@/service/api/workflow/hallConfig';
import type { ConfigState, HallConfigDTO, MaterialNecessity } from '@/types/api/workflow-hall-config';

/**
 * 数据模型（TabKey / ConfigState 及其子结构）定义在 @/types/api/workflow-hall-config，
 * 这里整组转发出去：index.vue、preview/index.vue 一直是从 ./config 取这些类型的，
 * 类型上移后页面侧一行都不用改。
 */
export type {
  BasisLinkType,
  BasisRow,
  ConditionRow,
  ConfigState,
  ConsultUser,
  FaqRow,
  FooterButtons,
  MaterialHeaders,
  MaterialNecessity,
  MaterialRow,
  MetaField,
  ProcessStep,
  TabConfig,
  TabKey
} from '@/types/api/workflow-hall-config';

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
    // 默认不启用：没配过使用帮助的流程，点「在线办理」仍按原逻辑直接发起
    helpEnabled: false,
    // 底部操作按钮默认显示（与改造前一致），关掉才隐藏
    footerButtonsEnabled: true,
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
 * 视图模型 → 后端 DTO（字段名逐一对应）。
 *
 * 页面上的咨询人是「有 / 无」两态，库里拆成 id + name 两个标量列，未绑定写空串而不是 null：
 * 所有业务列都是 NOT NULL，而 MyBatis-Plus 默认字段策略会跳过值为 null 的列 ——
 * 传 null 等于「这一列不更新」，用户点了清除却清不掉旧值，必须显式写空串。
 */
export function toDTO(definitionId: string, config: ConfigState): HallConfigDTO {
  return {
    definitionId,
    title: config.title,
    tags: config.tags,
    metaFields: config.meta,
    score: config.score,
    scoreLabel: config.scoreLabel,
    tabs: config.tabs,
    basicInfo: config.basicInfo,
    processSteps: config.processSteps,
    materialsTitle: config.materialsTitle,
    materialHeaders: config.materialHeaders,
    materials: config.materials,
    conditionsTitle: config.conditionsTitle,
    conditionsEnabled: config.conditionsEnabled,
    conditions: config.conditions,
    feeTitle: config.feeTitle,
    fees: config.fees,
    basisTitle: config.basisTitle,
    basisRows: config.basisRows,
    locationTitle: config.locationTitle,
    locations: config.locations,
    faqs: config.faqs,
    // 两个开关随底部按钮配置一起进 JSONB 透传列，后端无需新增字段
    footerButtons: {
      ...config.footerButtons,
      helpEnabled: config.helpEnabled,
      enabled: config.footerButtonsEnabled
    },
    consultUserId: config.consultUser?.id ?? '',
    consultUserName: config.consultUser?.name ?? ''
  };
}

/**
 * 后端 DTO → 视图模型。
 *
 * 除两个固定形状的对象列外，其余一律直接取后端值、不做 { ...默认, ...远端 } 浅合并：
 * 浅合并下新增字段漏映射不会报错，页面静默显示默认值而库存的是用户填的内容，最难排查。
 * 这里显式列全所有字段，将来 ConfigState 加字段会在这段直接编译不过。
 *
 * materialHeaders / footerButtons 是唯一例外：它们是「键固定的映射」，
 * 后端按 JSONB 整份存取，老数据里没有新加的键时取到 undefined 会直接渲染出空表头、
 * 甚至读 .label 报错，所以在这两列按默认表头/默认文案逐键补齐。
 * 两个功能开关（helpEnabled / enabled）同样藏在这份映射里，老数据缺键时按各自默认值回落。
 */
export function fromDTO(dto: HallConfigDTO, fallback: ConfigState): ConfigState {
  const consultUserId = dto.consultUserId || '';
  return {
    title: dto.title,
    tags: dto.tags,
    // score 必须显式转回 number：后端全局 Jackson 把所有 Number 一律序列化成字符串
    // （见 flowengine-common-json 的 NumberAsStringSerializer，为防雪花 ID 超 2^53 丢精度），
    // 所以这里拿到的是 "4.9"。视图模型声明的是 number，而预览页直接 config.score.toFixed(1)，
    // 不归一就会抛 "toFixed is not a function" 把整页打白。
    score: Number(dto.score) || 0,
    scoreLabel: dto.scoreLabel,
    meta: dto.metaFields,
    tabs: dto.tabs,
    basicInfo: dto.basicInfo,
    // index 同理：processSteps 整份存 jsonb，数字在里面也已被写成字符串
    processSteps: dto.processSteps.map(step => ({ ...step, index: Number(step.index) })),
    materialsTitle: dto.materialsTitle,
    materialHeaders: { ...fallback.materialHeaders, ...dto.materialHeaders },
    materials: dto.materials,
    conditionsTitle: dto.conditionsTitle,
    conditionsEnabled: dto.conditionsEnabled,
    conditions: dto.conditions,
    feeTitle: dto.feeTitle,
    fees: dto.fees,
    basisTitle: dto.basisTitle,
    basisRows: dto.basisRows,
    locationTitle: dto.locationTitle,
    locations: dto.locations,
    faqs: dto.faqs,
    consultUser: consultUserId ? { id: consultUserId, name: dto.consultUserName || '' } : null,
    // 老配置行没有这个键时按「未启用」回落，避免历史数据被误判成已开启引导
    helpEnabled: Boolean(dto.footerButtons?.helpEnabled ?? fallback.helpEnabled),
    // 老配置行没有 enabled 键时按「显示」回落，保证存量流程的详情页外观不变
    footerButtonsEnabled: Boolean(dto.footerButtons?.enabled ?? fallback.footerButtonsEnabled),
    footerButtons: { ...fallback.footerButtons, ...dto.footerButtons }
  };
}

/** loadConfig 的结果 */
export interface HallConfigLoadResult {
  /** 最终生效的视图模型（用户配置覆盖默认数据后的结果） */
  config: ConfigState;
  /**
   * 后端是否已有该流程的配置行。
   * 预览页据此决定要不要用后端数据覆盖从 BPMN 解析出的办理流程步骤：
   * false 表示用户还没配过，步骤应当实时取自流程图。
   */
  saved: boolean;
}

/**
 * 读取配置：后端有用户配置就以用户配置为主，否则整体用 createDefaultConfig 的默认数据。
 *
 * 请求失败与「未配置」走同一条回落路径（错误提示已由请求层统一弹出），
 * 且 saved 记为 false —— 预览页会继续从 BPMN 解析步骤，用户看到的仍是真实流程。
 * definitionId 为空（直接进配置页、没带流程参数）时不发请求，避免后端校验报错。
 */
export async function loadConfig(definitionId: string, definitionName: string): Promise<HallConfigLoadResult> {
  const fallback = createDefaultConfig(definitionName);
  if (!definitionId) return { config: fallback, saved: false };
  const dto = await fetchHallConfig(definitionId);
  if (!dto) return { config: fallback, saved: false };
  return { config: fromDTO(dto, fallback), saved: true };
}

/**
 * 只读取「是否启用使用帮助」开关，供发起页拦截「在线办理」用。
 *
 * 不走 loadConfig：那个函数会构造整份默认配置并牵扯步骤判定，
 * 而发起页只需要一个布尔值，每次点击都重建一屏数据没有意义。
 * 没配过、或请求失败一律返回 false —— 保持原来的直接发起行为，
 * 不能因为配置服务抖动就把所有人的发起入口堵死。
 */
export async function isHelpEnabled(definitionId: string): Promise<boolean> {
  if (!definitionId) return false;
  const dto = await fetchHallConfig(definitionId);
  return Boolean(dto?.footerButtons?.helpEnabled);
}

/**
 * 保存配置到后端（整份覆盖，重复保存幂等）。
 * @returns 是否保存成功；false 时调用方不要把提示写成「已保存」
 */
export async function saveConfig(definitionId: string, config: ConfigState): Promise<boolean> {
  if (!definitionId) return false;
  return saveHallConfig(toDTO(definitionId, config));
}

/**
 * 重置：删除后端那一行配置，页面回到 createDefaultConfig 的默认数据。
 *
 * 不写成「把默认值保存进去」：那样会凭空生成一条用户从没配过的记录，
 * 之后预览页就不敢再用 BPMN 实时解析步骤了（saved 恒为 true）。
 */
export async function resetConfig(definitionId: string): Promise<boolean> {
  if (!definitionId) return false;
  return deleteHallConfig(definitionId);
}
