/**
 * 自动祝福功能设置（生日 / 节假日）的表单模型与文案
 *
 * 20261028-chenweihua：原型《生日自动祝福功能设置》与《节假日自动祝福功能设置》
 * 是两个页面，骨架几乎一样（客户范围 / 客户属性 / 客户联系人 / 短信祝福 / 邮件祝福 /
 * 发送时间 / 变量说明 / 特别说明 / 保存），差别只有两处：
 * - 生日档多一段「客户联系人」，没有「节假日设置」表格；
 * - 变量说明里生日档是 {年龄}，节假日档是 {节日名}。
 * 所以模型与文案收敛成一份，两个页面各自组装。
 *
 * <p><b>后端现状</b>：自动祝福的配置还没有表与接口（进度总表 BP-12），
 * 页面按原型把结构搭全，保存时如实提示还没接后端 —— 不假装保存成功。
 */

/** 客户范围 */
export type CareScopeType = 'all' | 'specified';

/** 客户联系人口径 */
export type CareContactType = 'primary' | 'all';

/** 短信内容字数上限（原型写死「短信内容不能多于 65 个字」） */
export const CARE_SMS_MAX_LENGTH = 65;

/** 客户范围选项 */
export const CARE_SCOPE_OPTIONS: { label: string; value: CareScopeType }[] = [
  { label: '全部客户', value: 'all' },
  { label: '指定客户', value: 'specified' }
];

/** 客户联系人口径选项 */
export const CARE_CONTACT_TYPE_OPTIONS: { label: string; value: CareContactType }[] = [
  { label: '首要联系人', value: 'primary' },
  { label: '全部联系人', value: 'all' }
];

/** 表单模型 */
export interface CareSettingForm {
  /** 客户范围 */
  scope: CareScopeType;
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
  /** 客户联系人 */
  contactType: CareContactType;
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
  /** 发送时间 */
  sendTime: string | null;
}

/** 空表单 */
export function createCareSettingForm(): CareSettingForm {
  return {
    scope: 'all',
    customerStatus: null,
    customerType: null,
    customerLevel: null,
    customerSource: null,
    customerScale: null,
    customerFocus: null,
    contactType: 'primary',
    smsEnabled: true,
    smsContent: '尊敬的{称呼}您好，今天是您{年龄}岁的生日，祝福您生日快乐！',
    emailEnabled: false,
    senderEmail: '',
    emailTitle: '尊敬的{称呼}您好，今天是您{年龄}岁的生日，祝福您生日快乐！',
    emailBody: '',
    sendTime: '09:00'
  };
}

/** 变量说明的一行 */
export interface CareVariable {
  /** 变量名 */
  name: string;
  /** 含义 */
  desc: string;
}

/** 生日档的变量说明 */
export const CARE_BIRTHDAY_VARIABLES: CareVariable[] = [
  {
    name: '{称呼}',
    desc: '表示企业联系人的称呼或个人客户的称呼(如：王总,周经理,就是客户信息中的称呼，如果为空则发送时会显示联系人名)'
  },
  { name: '{联系人名}', desc: '表示企业联系人名称或个人客户的名称(如：张三)' },
  { name: '{客户名}', desc: '表示企业客户的客户名称(如： 深圳市亿恩科技有限公司 )' },
  { name: '{年龄}', desc: '表示年龄(如：30)' }
];

/** 节假日档的变量说明 */
export const CARE_HOLIDAY_VARIABLES: CareVariable[] = [
  {
    name: '{称呼}',
    desc: '表示企业联系人的称呼或个人客户的称呼(如：王总,周经理,就是客户信息中的称呼，如果为空则发送时会显示联系人名)'
  },
  { name: '{联系人名}', desc: '表示企业联系人名称或个人客户的名称(如：张三)' },
  { name: '{客户名}', desc: '表示企业客户的客户名称(如： 深圳市亿恩科技有限公司 )' },
  { name: '{节日名}', desc: '表示节假日名称(如：国庆节、中秋节)' }
];

/** 节假日设置表格的一行 */
export interface CareHolidayRow {
  id: string;
  /** 节日名称 */
  name: string;
  /** 日期（公历 10月01日 / 农历 正月初一） */
  dateText: string;
  /** 是否发短信祝福 */
  smsEnabled: boolean;
  /** 是否发邮件祝福 */
  emailEnabled: boolean;
}
