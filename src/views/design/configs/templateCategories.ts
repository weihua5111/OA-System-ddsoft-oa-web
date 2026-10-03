/**
 * 20260323-开发-用户模板业务分类（存模板、我的页、专题页分组一站式）
 * 规则：用户原列表中、生成管理、专题，重组时去重留一条 */
export const TEMPLATE_BUSINESS_CATEGORIES = [
  '人事管理',
  '销售管理',
  '财务管理',
  '生产管理',
  '采购管理',
  '行政办公',
  '售后管理',
  '服务管理',
  '协同效率',
  '供应链管理',
  '报表BI',
  '其他'
] as const;

export type TemplateBusinessCategory = (typeof TEMPLATE_BUSINESS_CATEGORIES)[number];

export const DEFAULT_TEMPLATE_CATEGORY: TemplateBusinessCategory = '其他';

/** 将后端、旧数据归一化到上述分类之一 */
export function normalizeTemplateCategory(c?: string | null): TemplateBusinessCategory {
  const v = (c || '').trim();
  if (!v) return DEFAULT_TEMPLATE_CATEGORY;
  if ((TEMPLATE_BUSINESS_CATEGORIES as readonly string[]).includes(v)) {
    return v as TemplateBusinessCategory;
  }
  // 旧版、"个人模板"/ "公开模板"或未知值归为"其他"
  if (v === '0' || v === '1' || v === '个人模板' || v === '公开模板') {
    return DEFAULT_TEMPLATE_CATEGORY;
  }
  return DEFAULT_TEMPLATE_CATEGORY;
}
