/**
 * 表单模板类型定义
 * FlowEngine 社区 OA 模块 - 表单模板管理
 * 基于前端 formDesign.js + formDesignGroup.js API 设计
 * 生成时间：2026-04-02
 */

/** 表单模板列表项 */
export interface FormTemplateItem {
  formId?: string;
  formName?: string;
  formGroup?: string;
  formGroupName?: string;
  formVersion?: string;
  description?: string;
  updateTime?: string;
  createTime?: string;
  createUserName?: string;
}

/** 表单模板详情 */
export interface FormTemplateDetail extends FormTemplateItem {
  formContent?: string;
  formDesignJson?: string;
  marketFlag?: number;      // 上架市场: 0=不上架，1=上架
  recommendFlag?: number;   // 推荐: 0=否，1=是
  boutiqueFlag?: number;    // 精品: 0=否，1=是
  selectedFlag?: number;    // 精选: 0=否，1=是
  mostUsedFlag?: number;   // 最常用: 0=否，1=是
  newFlag?: number;        // 新品: 0=否，1=是
  priceType?: number;      // 定价方式: 0=免费，1=永久付费，2=年度付费
  price?: number;          // 价格
  trialDays?: number;      // 试用天数
  industry?: string;      // 行业分类
  tags?: string;          // 标签（逗号分隔）
  coverImage?: string;     // 封面图
  previewImages?: string[]; // 预览图列表
  formIntro?: string;      // 表单介绍
}

/** 表单模板查询参数 */
export interface FormTemplateQuery {
  pageNum?: number;
  pageSize?: number;
  formName?: string;
  description?: string;
  formGroup?: string;
}

/** 表单模板保存参数 */
export interface FormTemplateSaveParams {
  formId?: string;
  formName: string;
  formGroup?: string;
  description?: string;
  formContent?: string;
  formDesignJson?: string;
  marketFlag?: number;
  recommendFlag?: number;
  boutiqueFlag?: number;
  selectedFlag?: number;
  mostUsedFlag?: number;
  newFlag?: number;
  priceType?: number;
  price?: number;
  trialDays?: number;
  industry?: string;
  tags?: string;
  coverImage?: string;
  previewImages?: string[];
  formIntro?: string;
}

/** 表单分类项 */
export interface FormCategoryItem {
  id?: string;
  name?: string;
  sortNo?: number;
  parentId?: string;
  parentIds?: string;
  parentNames?: string;
  children?: FormCategoryItem[];
}

/** 表单分类树节点 */
export interface FormCategoryTreeNode {
  key?: string;
  title?: string;
  value?: string;
  children?: FormCategoryTreeNode[];
}

/** 表单分类保存参数 */
export interface FormCategorySaveParams {
  id?: string;
  name: string;
  sortNo?: number;
  parentId?: string;
}

/** 表单字段 */
export interface FormField {
  fieldName?: string;
  fieldLabel?: string;
  fieldType?: string;
  required?: boolean;
  defaultValue?: string;
}

/** 表单版本历史 */
export interface FormVersionHistory {
  id?: string;
  formId?: string;
  formVersion?: string;
  description?: string;
  createUserName?: string;
  createTime?: string;
}

/** 表单数据记录 */
export interface FormDataRecord {
  id?: string;
  formId?: string;
  seqId?: string;
  dataJson?: string;
  createBy?: string;
  createTime?: string;
  updateTime?: string;
}
