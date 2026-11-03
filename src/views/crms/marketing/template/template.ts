/**
 * 营销模板（短信模板 / 邮件模板）共用的模型与文案
 *
 * 20261029-chenweihua：原型《短信模板》《邮件模板》是同一套骨架的两张页面，
 * 页签（群发记录 / 群发审核 / 短信模板或邮件模板）、筛选行、工具栏、底栏、列位完全一致，
 * 只有第一列不同：短信模板叫「模板内容」，邮件模板叫「模板标题」——
 * 所以模型与文案收敛成一份，由页面传文案，后端加一个字段时不用改两处。
 *
 * <p><b>20261102-chenweihua：模板与分类都已有后端表（BP-07）</b>，
 * 数据从 `/crm/sms-template`、`/crm/email-template`、`/crm/template-category` 取，
 * 本文件只留页面用的行模型与 DTO → 行的映射。
 */

/** 模板类型：短信 / 邮件 */
export type TemplateType = 'sms' | 'email';

/** 短信模板内容的字数上限（原型写死「短信模板内容不能多于 65 个字」） */
export const TEMPLATE_SMS_MAX_LENGTH = 65;

/** 邮件标题的字数上限（原型写死「请填写邮件标题，不能超过 20 个字」） */
export const TEMPLATE_EMAIL_TITLE_MAX_LENGTH = 20;

/** 分类备注的字数上限（原型写死「已输入 0/300」） */
export const TEMPLATE_CATEGORY_REMARK_MAX_LENGTH = 300;

/** 模板变量说明的一行 */
export interface TemplateVariable {
  /** 变量名 */
  name: string;
  /** 含义 */
  desc: string;
}

/** 模板变量说明（Axure 面板里抄的 1、2、3 三条） */
export const TEMPLATE_VARIABLES: TemplateVariable[] = [
  {
    name: '{称呼}',
    desc: '表示企业联系人的称呼或个人客户的称呼(如：王总,周经理,就是客户信息中的称呼，如果为空则发送时会显示联系人名)'
  },
  { name: '{联系人名}', desc: '表示企业联系人名称或个人客户的名称(如：张三)' },
  { name: '{客户名}', desc: '表示企业客户的客户名称(如： 深圳市亿恩科技有限公司 )' }
];

/** 短信模板内容的特别说明（Axure 面板里的 1、2 两条） */
export const TEMPLATE_SMS_NOTES: string[] = [
  '1、请不要在短信模板内容中填写特殊字符，包括换行符。',
  '2、短信模板内容不能多于65个字（其中空格、数字、字母、汉字均为一个字）'
];

/**
 * 模板行（列表与模板库选择面板共用）。
 *
 * <p>20261102-chenweihua：短信模板的「模板内容」与邮件模板的「模板标题」
 * 都落在 content 上，邮件模板另有 body（模板正文）——
 * 这样一套列定义能同时服务两个页面，后端两个 DTO 的差异在映射里抹平。
 */
export interface TemplateRow {
  id: string;
  /** 所属分类 id */
  categoryId: string | null;
  /** 模板内容（短信模板）/ 模板标题（邮件模板） */
  content: string;
  /** 模板正文（邮件模板） */
  body: string;
  /** 所属分类名称 */
  categoryName: string | null;
  /** 创建人员姓名 */
  creatorName: string | null;
  /** 创建人员 id（「创建人员」筛选按它过滤） */
  creatorId: string | null;
  /** 创建时间 */
  createTime: string | null;
}

/** 模板新建 / 编辑弹窗的表单值 */
export interface TemplateFormValue {
  /** 模板内容（短信模板） */
  content: string;
  /** 模板标题（邮件模板） */
  title: string;
  /** 模板正文（邮件模板） */
  body: string;
  /** 所属分类 id */
  categoryId: string | null;
}

/** 空表单值 */
export function createTemplateFormValue(): TemplateFormValue {
  return { content: '', title: '', body: '', categoryId: null };
}

/** 模板分类行 */
export interface TemplateCategoryRow {
  id: string;
  /** 分类名称 */
  name: string;
  /** 模板数量 */
  templateCount: number;
  /** 是否启用 */
  enabled: boolean;
  /** 备注信息 */
  remark: string;
  /** 创建人员姓名 */
  createByName: string | null;
  /** 创建时间 */
  createTime: string | null;
}

/** 模板档筛选态 */
export interface TemplateFilterValue {
  keyword: string;
  /** 模板分类 id（'all' = 全部） */
  category: string;
  /** 创建时间区间 */
  createDateRange: [string, string] | null;
  /** 创建人员（单选，与 Axure 注释一致） */
  creatorId: string | null;
}

/** 空筛选态 */
export function createTemplateFilters(): TemplateFilterValue {
  return {
    keyword: '',
    category: 'all',
    createDateRange: null,
    creatorId: null
  };
}

/** 原型示例的一格（空态里作为「原型示例」展示，不是真实数据） */
export interface TemplateSampleCell {
  label: string;
  value: string;
}

/**
 * 原型示例内容。
 *
 * 20261029-chenweihua：模板表还没有后端，列表是空的；空态里把原型那一行的取值
 * 标成「原型示例」展示出来，用户才知道每一列将来会填什么 ——
 * 明确标注示例，不冒充已保存的数据。
 */
export const TEMPLATE_PROTOTYPE_SAMPLE: Record<TemplateType, TemplateSampleCell[]> = {
  sms: [
    { label: '模板内容', value: '尊敬的{称呼}您好，今天是您{年龄}岁的生日，祝福您生日快乐！' },
    { label: '模板分类', value: '祝福短信' },
    { label: '创建人员', value: '李小明' },
    { label: '创建时间', value: '2019-3-21 10:23' }
  ],
  email: [
    { label: '模板标题', value: '营销活动邮件模板' },
    { label: '模板分类', value: '祝福邮件' },
    { label: '创建人员', value: '李小明' },
    { label: '创建时间', value: '2019-3-21 10:23' }
  ]
};
