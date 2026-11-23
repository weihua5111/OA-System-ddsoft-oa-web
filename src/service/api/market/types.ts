/**
 * 市场类型定义
 * 对应后端 Market 模块 API
 * @author chenweihua
 * @version 1.0.0
 */

// ============================================================
// 表单市场类型
// ============================================================

/** 表单模板 */
export interface MarketFormTemplate {
  /** 模板ID */
  id: string | number;
  /** 模板名称 */
  templateName: string;
  /** 模板描述 */
  templateDesc?: string;
  /** 模板封面 */
  coverImage?: string;
  /** 分类ID */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 使用次数 */
  useCount?: number;
  /** 评分 */
  rating?: number;
  /** 创建用户 */
  createUser?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 表单模板查询参数 */
export interface MarketFormTemplateQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 表单模板列表响应 */
export interface MarketFormTemplateListResp {
  list: MarketFormTemplate[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// ============================================================
// 流程市场类型
// ============================================================

/** 流程模板 */
export interface MarketProcessTemplate {
  /** 模板ID */
  id: string | number;
  /** 模板名称 */
  templateName: string;
  /** 模板描述 */
  templateDesc?: string;
  /** 流程定义Key */
  processKey?: string;
  /** 流程分类 */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 流程图 */
  flowChart?: string;
  /** 使用次数 */
  useCount?: number;
  /** 评分 */
  rating?: number;
  /** 创建用户 */
  createUser?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 流程模板查询参数 */
export interface MarketProcessTemplateQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 流程模板列表响应 */
export interface MarketProcessTemplateListResp {
  list: MarketProcessTemplate[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// ============================================================
// 问答系统类型
// ============================================================

/** 专业问答 */
export interface AnswerQuestion {
  /** 问题ID */
  id: string | number;
  /** 问题标题 */
  questionTitle: string;
  /** 问题内容 */
  questionContent: string;
  /** 问题分类 */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 标签 */
  tags?: string[];
  /** 悬赏积分 */
  rewardPoints?: number;
  /** 提问用户ID */
  userId: string;
  /** 提问用户名 */
  userName?: string;
  /** 提问用户头像 */
  userPhoto?: string;
  /** 回复数量 */
  answerCount?: number;
  /** 浏览数量 */
  readCount?: number;
  /** 点赞数量 */
  likeCount?: number;
  /** 是否已采纳 */
  accepted?: boolean;
  /** 采纳答案ID */
  acceptedAnswerId?: string;
  /** 问题状态 */
  status?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 问题查询参数 */
export interface AnswerQuestionQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 标签 */
  tag?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 问题列表响应 */
export interface AnswerQuestionListResp {
  list: AnswerQuestion[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 回答详情 */
export interface AnswerReply {
  /** 回答ID */
  id: string | number;
  /** 问题ID */
  questionId: string | number;
  /** 回答内容 */
  answerContent: string;
  /** 回答用户ID */
  userId: string;
  /** 回答用户名 */
  userName?: string;
  /** 回答用户头像 */
  userPhoto?: string;
  /** 点赞数量 */
  likeCount?: number;
  /** 是否已采纳 */
  accepted?: boolean;
  /** 创建时间 */
  createTime?: string;
}

// ============================================================
// 百科类型
// ============================================================

/** 百科词条 */
export interface WikiEntry {
  /** 词条ID */
  id: string | number;
  /** 词条标题 */
  entryTitle: string;
  /** 词条内容 */
  entryContent: string;
  /** 词条分类 */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 编辑用户ID */
  userId: string;
  /** 编辑用户名 */
  userName?: string;
  /** 编辑用户头像 */
  userPhoto?: string;
  /** 浏览数量 */
  readCount?: number;
  /** 收藏数量 */
  favoriteCount?: number;
  /** 点赞数量 */
  likeCount?: number;
  /** 版本号 */
  version?: number;
  /** 词条状态 */
  status?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 词条查询参数 */
export interface WikiEntryQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 词条列表响应 */
export interface WikiEntryListResp {
  list: WikiEntry[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 百科分类 */
export interface WikiCategory {
  /** 分类ID */
  id: string | number;
  /** 分类名称 */
  categoryName: string;
  /** 分类图标 */
  categoryIcon?: string;
  /** 父分类ID */
  parentId?: string | number;
  /** 排序 */
  sort?: number;
  /** 词条数量 */
  entryCount?: number;
}

/** 词条版本 */
export interface WikiVersion {
  /** 版本ID */
  id: string | number;
  /** 词条ID */
  entryId: string | number;
  /** 版本号 */
  version: number;
  /** 修改内容 */
  changeContent?: string;
  /** 编辑用户 */
  editUser?: string;
  /** 创建时间 */
  createTime?: string;
}
