/**
 * 自动祝福（生日 / 节假日）功能设置的表单模型与文案
 *
 * 20261029-chenweihua：原型《生日自动祝福功能设置》《节假日自动祝福功能设置》
 * 是两个页面，骨架几乎一样（客户范围 / 客户属性 / 客户联系人 / 短信祝福 / 邮件祝福 /
 * 发送时间 / 变量说明 / 特别说明 / 保存），差别只有两处：
 * - 节假日档多一段「节假日设置」表格；
 * - 变量说明里生日档是 {年龄}，节假日档是 {节日名}。
 * 所以模型与文案收敛成一份，两个页面各自组装。
 *
 * <p><b>20261102-chenweihua：后端已有配置表与节日表（BP-07）</b>，
 * 配置从 /crm/blessing-config 取、节日从 /crm/blessing-holiday 取；
 * 原型里的预置节日不再当数据源 —— 有真表之后再塞一份预置，
 * 用户分不清哪些是系统给的、哪些是自己加的。
 */

/** 祝福种类：生日 / 节假日 */
export type BlessKind = 'birthday' | 'holiday';

/** 客户范围 */
export type BlessScopeType = 'all' | 'specified';

/** 客户联系人口径 */
export type BlessContactType = 'primary' | 'all';

/** 短信内容字数上限（原型写死「短信内容不能多于 65 个字」） */
export const BLESS_SMS_MAX_LENGTH = 65;

/** 客户范围选项 */
export const BLESS_SCOPE_OPTIONS: { label: string; value: BlessScopeType }[] = [
  { label: '全部客户', value: 'all' },
  { label: '指定客户', value: 'specified' }
];

/** 客户联系人口径选项 */
export const BLESS_CONTACT_TYPE_OPTIONS: { label: string; value: BlessContactType }[] = [
  { label: '首要联系人', value: 'primary' },
  { label: '全部联系人', value: 'all' }
];

/**
 * 表单模型。
 *
 * <p>20261102-chenweihua：字段名与后端 `BlessingConfigCmd` 对齐（scopeType /
 * contactMode / smsEnabled …），页面与后端之间不再隔一层改名映射 ——
 * 这种映射每多一层，就多一处「改了后端忘了改前端」的机会。
 */
export interface BlessForm {
  /** 自动祝福总开关（对应后端 enabled） */
  enabled: boolean;
  /** 客户范围：all 全部客户 / specified 指定客户 */
  scopeType: BlessScopeType;
  /** 客户状态 */
  customerStatus: string | null;
  /** 客户类型 */
  customerType: string | null;
  /** 客户星级 */
  customerLevel: string | null;
  /** 客户来源 */
  customerSource: string | null;
  /** 企业规模 */
  customerScale: string | null;
  /** 关注状态 */
  customerFocus: string | null;
  /** 客户联系人：primary 首要联系人 / all 全部联系人 */
  contactMode: BlessContactType;
  /** 是否发送手机短信祝福 */
  smsEnabled: boolean;
  /** 短信内容 */
  smsContent: string;
  /** 是否发送邮件祝福 */
  emailEnabled: boolean;
  /** 发件人邮箱 */
  senderEmail: string;
  /** 邮件标题 */
  emailTitle: string;
  /** 邮件正文（富文本 HTML） */
  emailBody: string;
  /** 发送时间（HH:mm） */
  sendTime: string | null;
}

/**
 * 原型的预置短信内容。
 *
 * 20261029-chenweihua：节假日档的短信内容在 Axure 里抄的还是生日那句原文
 * （原型自己的文案，前后不一致），按「原型有的就照抄」的口径保留，不擅自改成节日版。
 */
const BLESS_PRESET_SMS_CONTENT = '尊敬的{称呼}您好，今天是您{年龄}岁的生日，祝福您生日快乐！';

/** 生日档的预置邮件标题 */
const BLESS_PRESET_BIRTHDAY_EMAIL_TITLE = '尊敬的{称呼}您好，今天是您{年龄}岁的生日，祝福您生日快乐！';

/** 节假日档的预置邮件标题 */
const BLESS_PRESET_HOLIDAY_EMAIL_TITLE = '尊敬的{称呼}您好，祝您{节日名}快乐！';

/**
 * 新表单（带原型的预置值）。
 *
 * @param kind 祝福种类
 */
export function createBlessForm(kind: BlessKind): BlessForm {
  return {
    enabled: false,
    scopeType: 'all',
    customerStatus: null,
    customerType: null,
    customerLevel: null,
    customerSource: null,
    customerScale: null,
    customerFocus: null,
    contactMode: 'primary',
    smsEnabled: true,
    smsContent: BLESS_PRESET_SMS_CONTENT,
    emailEnabled: false,
    senderEmail: '',
    emailTitle: kind === 'holiday' ? BLESS_PRESET_HOLIDAY_EMAIL_TITLE : BLESS_PRESET_BIRTHDAY_EMAIL_TITLE,
    emailBody: '',
    sendTime: null
  };
}

/** 变量说明的一行 */
export interface BlessVariable {
  /** 变量名 */
  name: string;
  /** 含义 */
  desc: string;
}

/** 生日档的变量说明 */
export const BLESS_BIRTHDAY_VARIABLES: BlessVariable[] = [
  {
    name: '{称呼}',
    desc: '表示企业联系人的称呼或个人客户的称呼(如：王总,周经理,就是客户信息中的称呼，如果为空则发送时会显示联系人名)'
  },
  { name: '{联系人名}', desc: '表示企业联系人名称或个人客户的名称(如：张三)' },
  { name: '{客户名}', desc: '表示企业客户的客户名称(如： 深圳市亿恩科技有限公司 )' },
  { name: '{年龄}', desc: '表示年龄(如：30)' }
];

/** 节假日档的变量说明 */
export const BLESS_HOLIDAY_VARIABLES: BlessVariable[] = [
  {
    name: '{称呼}',
    desc: '表示企业联系人的称呼或个人客户的称呼(如：王总,周经理,就是客户信息中的称呼，如果为空则发送时会显示联系人名)'
  },
  { name: '{联系人名}', desc: '表示企业联系人名称或个人客户的名称(如：张三)' },
  { name: '{客户名}', desc: '表示企业客户的客户名称(如： 深圳市亿恩科技有限公司 )' },
  { name: '{节日名}', desc: '表示节假日名称(如：国庆节、中秋节)' }
];

/** 农历月份选项（原型「新增节假日」面板里的「正月 / 初一」两级下拉） */
export const BLESS_LUNAR_MONTH_OPTIONS: { label: string; value: string }[] = [
  { label: '正月', value: '1' },
  { label: '二月', value: '2' },
  { label: '三月', value: '3' },
  { label: '四月', value: '4' },
  { label: '五月', value: '5' },
  { label: '六月', value: '6' },
  { label: '七月', value: '7' },
  { label: '八月', value: '8' },
  { label: '九月', value: '9' },
  { label: '十月', value: '10' },
  { label: '冬月', value: '11' },
  { label: '腊月', value: '12' }
];

/**
 * 农历日的中文写法。
 *
 * 20261029-chenweihua：初一…初十、十一…十九、二十、廿一…廿九、三十各叫各的，
 * 统一按农历习惯写，页面上的日期读起来才像日历。
 *
 * 20261102-chenweihua：1 ~ 10 是「初X」，11 ~ 19 是「十X」，21 ~ 29 是「廿X」。
 * 之前按「个位取模」算，初一被算成了十一 —— 表格上会出现
 * 「农历 十月十一」这种根本不存在的日子（后端 BlessingHolidayApplicationService 同源）。
 *
 * @param day 农历日（1 ~ 30）
 */
function lunarDayLabel(day: number): string {
  if (day <= 10) return day === 10 ? '初十' : `初${'一二三四五六七八九'[day - 1]}`;
  if (day < 20) return `十${'一二三四五六七八九'[day - 11]}`;
  if (day === 20) return '二十';
  if (day < 30) return `廿${'一二三四五六七八九'[day - 21]}`;
  return '三十';
}

/** 农历日期选项（原型「新增节假日」面板里的「初一 … 三十」） */
export const BLESS_LUNAR_DAY_OPTIONS: { label: string; value: string }[] = Array.from({ length: 30 }, (_, index) => {
  const day = index + 1;
  return { label: lunarDayLabel(day), value: String(day) };
});

/** 公历 / 农历 */
export type BlessCalendarType = 'solar' | 'lunar';
