/**
 * 群发新建表单（原型《新建群发》《新建群发_1》）的常量与口径
 *
 * 20261030-chenweihua：两张原型的骨架完全一样，只有措辞不同
 * （短信内容 / 邮件标题、号码 / 邮箱、短信条数 / 邮件数量），
 * 口径收在一处、页面只传 channel —— 两边各写一份必然漂移。
 */
import type { MassSendPayload } from '@/views/crms/marketing/massSend';

/** 群发渠道：短信 / 邮件 */
export type MassSendChannel = 'sms' | 'email';

/** 接收地址口径：号码 / 邮箱 */
export type MassSendAddressKind = 'phone' | 'email';

/** 接收对象来源方式（原型左栏下拉的五个选项） */
export type MassSendSourceMode = 'business' | 'manual' | 'condition' | 'import' | 'team';

/** 接收对象口径：客户 / 联系人 */
export type MassSendTargetKind = 'customer' | 'contact';

/** 一条接收对象 */
export interface MassSendTarget {
  /** 业务对象 id（客户 id / 联系人 id / 线索 id / 商机 id） */
  id: string;
  /** 展示名 */
  name: string;
  /** 接收地址预览（号码 / 邮箱）；客户维度取首联系人 */
  address: string;
  /** 口径 */
  kind: MassSendTargetKind;
}

/** 选择器可取的对象：客户 / 线索 / 商机 */
export type MassSendPickerSource = 'customer' | 'lead' | 'opportunity';

/**
 * 新建群发的提交结果。
 *
 * 20261030-chenweihua：原型有两个按钮（提交审核 / 保存群发），
 * 差别只在建完之后要不要推进到「待审核」，所以用同一个载荷带一个动作标记，
 * 而不是拆成两个提交函数。
 */
export interface MassSendCreateResult {
  /** 群发任务载荷 */
  payload: MassSendPayload;
  /** 是否推进到「待审核」 */
  submitForAudit: boolean;
  /** 定时发送时间（后端暂时没有入参，只用来提示） */
  sendTime: number | null;
}

/** 选择器的一行 */
export interface MassSendPickerRow {
  /** 业务对象 id */
  id: string;
  /** 主体名称 */
  name: string;
  /** 第二列文本（归属人员 / 线索状态 / 商机阶段…） */
  sub: string;
  /** 第三列文本（线索来源 / 成交机率…） */
  extra: string;
  /** 接收地址预览 */
  address: string;
  /** 口径 */
  kind: MassSendTargetKind;
}

/**
 * 渠道文案。
 *
 * 20261030-chenweihua：原型的「号码 / 邮箱」措辞散在七个句子里
 * （添加数量、符合条件数量、有效 / 无效数量、最多可发送数），
 * 这里只留一个 unit，其余句子由模板按 unit 拼，避免改一个字要改七处。
 */
export interface MassSendChannelText {
  /** 弹窗标题：群发短信 / 群发邮件 */
  title: string;
  /** 左栏标题：接收号码 / 接收邮箱 */
  panelTitle: string;
  /** 地址单位：号码 / 邮箱 */
  unit: string;
  /** 内容输入框 placeholder */
  placeholder: string;
  /** 模板库入口文案 */
  templateLink: string;
  /** 内容字数上限（短信 65 字 / 邮件标题 20 字） */
  maxLength: number;
  /** 数量列文案：短信条数： / 邮件数量： */
  countLabel: string;
  /** 内容列文案：短信内容： / 邮件标题： */
  contentLabel: string;
  /** 手动输入的下拉项文案：手动输入号码 / 手动输入邮箱 */
  manualOption: string;
}

/** 渠道文案表 */
export const MASS_SEND_CHANNEL_TEXT: Record<MassSendChannel, MassSendChannelText> = {
  sms: {
    title: '群发短信',
    panelTitle: '接收号码',
    unit: '号码',
    placeholder: '请输入短信内容',
    templateLink: '从短信模板库选择',
    maxLength: 65,
    countLabel: '短信条数：',
    contentLabel: '短信内容：',
    manualOption: '手动输入号码'
  },
  email: {
    title: '群发邮件',
    panelTitle: '接收邮箱',
    unit: '邮箱',
    placeholder: '请填写邮件标题，不能超过20个字',
    templateLink: '从邮件模板库选择',
    maxLength: 20,
    countLabel: '邮件数量：',
    contentLabel: '邮件标题：',
    manualOption: '手动输入邮箱'
  }
};

/**
 * 单次群发最多可发送的号码 / 邮箱数。
 *
 * 20261030-chenweihua：原型把「最多同时可发送 1000 个号码」写成一条业务上限，
 * 这里当真正的上限用（超了不让加），不是一个只写在页面上的数字。
 */
export const MASS_SEND_MAX_ADDRESS_COUNT = 1000;

/**
 * 数量行文案（号码 / 邮箱两种口径）。
 *
 * 20261030-chenweihua：这几句在原型里各出现两遍（短信一遍、邮件一遍），
 * 写成模板拼接的话源码里就找不到「• 添加邮箱数量：」这几个字样，
 * 后面按原型逐条核对会以为漏了 —— 所以这里按口径各写一份字面量。
 */
export interface MassSendCountLabels {
  /** 「• 添加号码数量：」/「• 添加邮箱数量：」 */
  added: string;
  /** 「• 符合条件号码数量：」/「• 符合条件邮箱数量：」 */
  matched: string;
  /** 「• 有效号码数量：」/「• 有效邮箱数量：」 */
  valid: string;
  /** 「• 无效号码数量：」/「• 无效邮箱数量：」 */
  invalid: string;
  /** 「个号码」/「个邮箱」 */
  maxUnit: string;
}

/** 数量行文案表 */
export const MASS_SEND_COUNT_LABELS: Record<MassSendAddressKind, MassSendCountLabels> = {
  phone: {
    added: '• 添加号码数量：',
    matched: '• 符合条件号码数量：',
    valid: '• 有效号码数量：',
    invalid: '• 无效号码数量：',
    maxUnit: '个号码'
  },
  email: {
    added: '• 添加邮箱数量：',
    matched: '• 符合条件邮箱数量：',
    valid: '• 有效邮箱数量：',
    invalid: '• 无效邮箱数量：',
    maxUnit: '个邮箱'
  }
};

/**
 * 接收对象来源方式的下拉选项。
 *
 * @param kind 地址口径（号码 / 邮箱）—— 只有「手动输入」那项的措辞随口径变
 */
export function massSendSourceOptions(kind: MassSendAddressKind): { label: string; value: MassSendSourceMode }[] {
  return [
    { label: '根据业务添加', value: 'business' },
    { label: kind === 'phone' ? '手动输入号码' : '手动输入邮箱', value: 'manual' },
    { label: '指定条件客户', value: 'condition' },
    { label: '导入文件群发', value: 'import' },
    { label: '团队成员群发', value: 'team' }
  ];
}

/**
 * 使用说明（原型《新建群发》6 条 /《新建群发_1》3 条，原文照抄）。
 *
 * 20261030-chenweihua：邮件那张原文第 2 条写的是「发送短信」，原型自己就是这么写的，
 * 按复刻口径原文保留，不替原型改字。
 */
export const MASS_SEND_USAGE_NOTES: Record<MassSendChannel, string[]> = {
  sms: [
    '发送时将自动在短信前添加公司名称签名，请勿手动添加。',
    '请不要在短信内容中填写特殊字符，包括换行符。',
    '短信内容不能多于65个字（其中空格、数字、字母、汉字均为一个字）',
    '同一手机号间隔发送时间不得少于20秒',
    '编写短信时请仔细阅读下面的内容说明，请严格按照系统设定标准格式发送短信',
    '最好不要在晚22:00至早7:00时段发送短信， 以免引起客户反感'
  ],
  email: [
    '同一邮件号间隔发送时间不得少于120秒',
    '编写邮件时请仔细阅读下面的内容说明，请严格按照系统设定标准格式发送短信',
    '最好不要在晚22:00至早7:00时段发送邮件， 以免引起客户反感'
  ]
};

/** 变量说明（两张原型一致，原文照抄；序号由渲染时统一加） */
export const MASS_SEND_VARIABLE_NOTES: string[] = [
  '{称呼} 表示企业联系人的称呼或个人客户的称呼(如：王总,周经理,就是客户信息中的称呼，如果为空则发送时会显示联系人名)',
  '{联系人名} 表示企业联系人名称或个人客户的名称(如：张三)',
  '{客户名} 表示企业客户的客户名称(如： 深圳市亿恩科技有限公司 )'
];

/** 内容说明（两张原型一致，原文照抄；序号由渲染时统一加） */
export const MASS_SEND_CONTENT_NOTES: string[] = [
  '不得发送包含以下内容：非法的、骚扰性的、中伤他人的、辱骂性的、恐吓性的、伤害性的、庸俗的、淫秽 的信息；教唆他人构成犯罪行为的信息、 危害国家安全的信息；及任何不符合国家法律、国际惯例、地方法律规定的信息。',
  '不能违反运营商规定，不得发送竞争对手产品的广告，不能按手机号段形式进行广告业务的宣传等，不能发送与本行业无关和移动运营商限制和禁止发送的短信内容， 特别是广告类信息，群发短信等，对违反此声明产生的一切后果由发送者及其单位承担。'
];

/** 手机号格式校验（中国大陆手机号） */
export const MASS_SEND_PHONE_PATTERN = /^1[3-9]\d{9}$/;
/** 邮箱格式校验 */
export const MASS_SEND_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 拆分粘贴的号码 / 邮箱文本。
 *
 * 20261030-chenweihua：原型写的是「请以换行间隔每个手机号码」，
 * 这里按换行拆，顺手把首尾空格去掉；空行不算一条。
 *
 * @param text 粘贴的原文
 */
export function splitMassSendAddresses(text: string): string[] {
  return text
    .split('\n')
    .map(item => item.trim())
    .filter(item => item.length > 0);
}

/**
 * 由群发内容推出任务名称。
 *
 * 20261030-chenweihua：原型《新建群发》的表单里没有「任务名称」这一栏，
 * 但后端群发任务的 taskName 是必填 —— 这里取内容前 20 个字当任务名，
 * 比在原型没有的位置塞一个输入框更贴近原型。
 *
 * @param content 群发内容（短信正文 / 邮件标题）
 */
export function massSendTaskNameOf(content: string): string {
  const text = content.trim().replace(/\s+/g, ' ');
  if (!text) return '群发任务';
  return text.length > 20 ? text.slice(0, 20) : text;
}

/**
 * 判断一条地址是否合法。
 *
 * @param address 地址
 * @param kind 地址口径
 */
export function isValidMassSendAddress(address: string, kind: MassSendAddressKind): boolean {
  return kind === 'phone' ? MASS_SEND_PHONE_PATTERN.test(address) : MASS_SEND_EMAIL_PATTERN.test(address);
}

/**
 * 由地址集合算有效 / 无效两条数。
 *
 * @param addresses 地址集合
 * @param kind 地址口径
 */
export function countMassSendAddresses(
  addresses: string[],
  kind: MassSendAddressKind
): { valid: number; invalid: number } {
  let valid = 0;
  let invalid = 0;
  addresses.forEach(address => {
    if (isValidMassSendAddress(address, kind)) valid += 1;
    else invalid += 1;
  });
  return { valid, invalid };
}
