/**
 * 群发模板（短信模板 / 邮件模板）共用的模型与选项
 *
 * 20261028-chenweihua：原型《短信模板》《邮件模板》是群发页面上的第三档页签，
 * 两张原型的页签、筛选行、工具栏、底栏与列位完全一致，
 * 只有第一列的文案不同（短信模板叫「模板内容」，邮件模板叫「模板标题」），
 * 所以这里收敛成一份，由页面传文案 —— 后端加一个字段时不用改两处。
 *
 * <p><b>后端目前没有模板表与接口</b>（见进度总表 BP-12）：
 * 这一档的结构照原型搭全（筛选位、工具栏、列、底栏都在原位），
 * 数据位留空并如实提示 —— 不塞假数据，也不把没接的接口写成「已就绪」。
 */

/** 模板类型：短信 / 邮件 */
export type MassSendTemplateType = 'sms' | 'email';

/**
 * 模板分类选项。
 *
 * 20261028-chenweihua：取值抄 Axure 注释原文（全部 / 祝福短信 / 促销广告 / 日常短信 / 其它），
 * 不自造分类；「全部」是筛选项，落到查询上表示不过滤。
 */
export const MASS_SEND_TEMPLATE_CATEGORY_OPTIONS: { label: string; value: string }[] = [
  { label: '全部', value: 'all' },
  { label: '祝福短信', value: 'blessing' },
  { label: '促销广告', value: 'promotion' },
  { label: '日常短信', value: 'daily' },
  { label: '其它', value: 'other' }
];

/** 模板分类 code → 文案 */
export const MASS_SEND_TEMPLATE_CATEGORY_LABEL: Record<string, string> = {
  blessing: '祝福短信',
  promotion: '促销广告',
  daily: '日常短信',
  other: '其它'
};

/** 模板行的最小结构 */
export interface MassSendTemplateRow {
  id: string;
  /** 模板内容（短信）/ 模板标题（邮件） */
  content: string;
  /** 模板分类文案 */
  categoryName: string;
  /** 创建人员 */
  creatorName?: string | null;
  /** 创建时间 */
  createTime?: string | null;
}

/** 模板新建 / 编辑弹窗的表单值 */
export interface MassSendTemplateFormValue {
  content: string;
  category: string;
}

/** 模板档筛选态 */
export interface MassSendTemplateFilterValue {
  keyword: string;
  /** 模板分类 */
  category: string;
  /** 创建时间区间 */
  createDateRange: [string, string] | null;
  /** 创建人员（单选，与原型一致） */
  creatorId: string | null;
}

/** 空筛选态 */
export function createMassSendTemplateFilters(): MassSendTemplateFilterValue {
  return {
    keyword: '',
    category: 'all',
    createDateRange: null,
    creatorId: null
  };
}

/** 分类 code → 文案（未知 code 原样返回，避免把数据吞掉） */
export function massSendTemplateCategoryLabel(value: string): string {
  return MASS_SEND_TEMPLATE_CATEGORY_LABEL[value] ?? value;
}
