/**
 * 流程「使用帮助 / 办事指南」的数据模型与传输 DTO
 * 20261104-chenweihua
 *
 * 原来这些结构定义在 hall-config/config.ts 里，本次后端存取改造把它们上移到 types 层：
 * config.ts 既要定义 ConfigState 又要定义 HallConfigDTO，两者互相引用会形成环，
 * 只能把 DTO 的数组字段退化成 Record<string, any>，读回来时得写 9 处强制断言。
 * 移过来之后 HallConfigDTO 直接复用这些具名类型，断言全部消失。
 *
 * 依赖：无（纯类型模块）
 * 被依赖：hall-config/config.ts（转发 re-export，页面仍从 ./config 取类型）、
 *         @/service/api/workflow/hallConfig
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
  /** 附件的相对访问路径（落盘后的名字可能被后端重写） */
  attachment?: string;
  /**
   * 附件的展示名：用户上传时的原始文件名。
   * 2026-11-10-chenweihua：配置页附件按钮要显示文件本身，而 attachment 里存的是
   * 落盘路径，末段可能是带时间戳的存储名，对不上用户手里的文件，所以单独记一份名字。
   * materials 整份进 JSONB 透传列，加这个可选键不用改后端。
   */
  attachmentName?: string;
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
  /** 附件展示名，含义同 MaterialRow.attachmentName */
  attachmentName?: string;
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

/**
 * 底部 5 个操作按钮的文案，外加两个随本对象一起透传的功能开关。
 *
 * 后端 footer_buttons 是 jsonb、DTO 里是 Map<String,Object>，加键不需要改 Java 与建表；
 * 页面侧统一通过 ConfigState 的顶层字段读写，不直接摸这个存储细节。
 */
export interface FooterButtons {
  fav: { label: string };
  share: { label: string };
  consult: { label: string };
  viewGuide: { label: string };
  apply: { label: string };
  /**
   * 是否启用「使用帮助」引导（配置页右上角开关），决定「在线办理」从哪里进入流程。
   *
   * 落在这里而不是新增独立列：footer_buttons 后端按 JSONB 整份透传（Map<String,Object>），
   * 前端加键不需要改 Java DTO / PO / DDL；这也是领域模型注释里预留的扩展方式。
   * 页面侧仍统一通过 ConfigState.helpEnabled 读写，避免各处直接摸这个存储细节。
   */
  helpEnabled?: boolean;
  /** 是否在详情页底部显示这一排按钮；老配置行没有该键时按「显示」处理 */
  enabled?: boolean;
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
  /**
   * 是否启用「使用帮助」引导。开启后发起页点「在线办理」先进入帮助详情页，
   * 由详情页的「立即在线办理」真正发起流程；关闭则沿用原来的直接发起。
   */
  helpEnabled: boolean;
  /**
   * 是否在详情页底部显示操作按钮（默认开启）。
   * 关闭时只隐藏底部那一排，评分框下方的快捷办理入口保留 —— 否则启用帮助后
   * 用户进了详情页会没有任何发起流程的按钮。
   */
  footerButtonsEnabled: boolean;
  footerButtons: FooterButtons;
}

/**
 * 后端 fe_wf_hall_config 一行的传输结构
 * 同步自 org.flowengine.workflow.application.definition.dto.FlowHallConfigDTO
 *
 * 与 ConfigState 的差异只有四处，都是有意的：
 * 1. 多一个 definitionId（业务主键，页面模型里不需要）；
 * 2. consultUser 拆成 consultUserId / consultUserName 两个标量 —— 库里是两个非空列，
 *    未绑定存空串，不能传 null（MyBatis-Plus 默认字段策略会跳过 null 列，导致清不掉旧值）。
 * 3. helpEnabled / footerButtonsEnabled 不单独出列，随 footerButtons 这个 JSONB 映射一起透传
 *    （后端 FlowHallConfigDTO.footerButtons 是 Map<String,Object>，加键无需改 Java 与建表）；
 * 4. score 是 number | string：后端全局 Jackson 把所有 Number 一律序列化成字符串
 *    （flowengine-common-json 的 NumberAsStringSerializer，为防雪花 ID 超 2^53 丢精度），
 *    实际响应是 "4.9" 而不是 4.9。视图模型 ConfigState.score 必须是 number
 *    （预览页直接 config.score.toFixed(1)），归一化收在 config.ts 的 fromDTO 里。
 *
 * 列表 / 映射字段仍保留 ConfigState 的具名类型：后端对它们只做 JSONB 整份透传，
 * 前端结构演进不需要改 Java，但类型上没必要退化成 any。
 * 除 definitionId 外全部必填：这张表每个业务列都是 NOT NULL，后端一定返回完整一行。
 */
export interface HallConfigDTO {
  /** 流程定义ID，定位配置行的唯一业务键 */
  definitionId: string;
  title: string;
  tags: string[];
  /** 对应库列 meta_fields（ConfigState.meta） */
  metaFields: MetaField[];
  /** 后端响应为字符串（见文件头第 3 条说明），fromDTO 里 Number() 归一 */
  score: number | string;
  scoreLabel: string;
  tabs: TabConfig[];
  basicInfo: string;
  processSteps: ProcessStep[];
  materialsTitle: string;
  materialHeaders: MaterialHeaders;
  materials: MaterialRow[];
  conditionsTitle: string;
  conditionsEnabled: boolean;
  conditions: ConditionRow[];
  feeTitle: string;
  fees: ConditionRow[];
  basisTitle: string;
  basisRows: BasisRow[];
  locationTitle: string;
  locations: ConditionRow[];
  faqs: FaqRow[];
  footerButtons: FooterButtons;
  /** 咨询人ID，空串 = 未绑定 */
  consultUserId: string;
  /** 咨询人姓名 */
  consultUserName: string;
}
