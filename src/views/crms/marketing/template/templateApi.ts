/**
 * 模板域的 DTO ↔ 页面行映射（BP-07）
 *
 * 20261102-chenweihua：短信模板与邮件模板是两个 DTO（字段形状不同：短信只有内容，
 * 邮件有标题 + 正文），但页面的列定义是一份 —— 差异在这里抹平，
 * 页面与列定义就不用各写一遍 if。
 *
 * <p>分类 DTO 里的 enabled 服务端已按契约附录 A.2 换算成 boolean，页面直接用。
 */
import type { CrmEmailTemplate, CrmSmsTemplate, CrmTemplateCategory } from '@/types/api/crms';
import type { TemplateCategoryRow, TemplateRow } from './template';

/** 短信模板 DTO → 页面行 */
export function toSmsTemplateRow(dto: CrmSmsTemplate): TemplateRow {
  return {
    id: dto.id,
    categoryId: dto.categoryId ?? null,
    content: dto.templateContent ?? '',
    body: '',
    categoryName: dto.categoryName ?? null,
    creatorName: dto.createByName ?? null,
    creatorId: dto.createBy ?? null,
    createTime: dto.createTime ?? null
  };
}

/** 邮件模板 DTO → 页面行 */
export function toEmailTemplateRow(dto: CrmEmailTemplate): TemplateRow {
  return {
    id: dto.id,
    categoryId: dto.categoryId ?? null,
    content: dto.templateTitle ?? '',
    body: dto.templateContent ?? '',
    categoryName: dto.categoryName ?? null,
    creatorName: dto.createByName ?? null,
    creatorId: dto.createBy ?? null,
    createTime: dto.createTime ?? null
  };
}

/** 模板分类 DTO → 页面行 */
export function toCategoryRow(dto: CrmTemplateCategory): TemplateCategoryRow {
  return {
    id: dto.id,
    name: dto.categoryName,
    templateCount: dto.templateCount ?? 0,
    // 20261102-chenweihua：出参已是 boolean（服务端按契约附录 A.2 换算过了），前端不再判字符串
    enabled: dto.enabled === true,
    remark: dto.remark ?? '',
    createByName: dto.createByName ?? null,
    createTime: dto.createTime ?? null
  };
}

/**
 * 分类下拉选项。
 *
 * <p>20261102-chenweihua：分类下拉列的是**真实存在的分类**，
 * 不再是写死的「祝福短信 / 促销广告 / 日常短信 / 其它」——
 * 写死那套在下拉里点得到、库里却查不到，筛出来永远是 0 行。
 *
 * <p>第一项固定是「全部」（值 'all'），与筛选态的默认值一致。
 */
export function toCategoryOptions(categories: TemplateCategoryRow[]): { label: string; value: string }[] {
  return [{ label: '全部', value: 'all' }, ...categories.map(item => ({ label: item.name, value: item.id }))];
}
