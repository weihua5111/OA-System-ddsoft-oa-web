/**
 * 招标采购类型定义
 * 对应后端 Market 模块 API
 * @author chenweihua
 * @version 1.0.0
 */

// ============================================================
// 招标采购系统类型
// ============================================================

/** 招标信息状态 */
export type TenderStatus = 'pending' | 'published' | 'ended' | 'cancelled';

/** 招标信息详情 */
export interface MarketTender {
  /** 招标ID */
  id: string | number;
  /** 招标标题 */
  tenderTitle: string;
  /** 招标内容 */
  tenderContent?: string;
  /** 招标类型 */
  tenderType?: string;
  /** 地区 */
  region?: string;
  /** 行业分类 */
  industry?: string;
  /** 预算金额 */
  budgetAmount?: number;
  /** 发布时间 */
  publishTime?: string;
  /** 截止时间 */
  deadline?: string;
  /** 招标状态 */
  status: TenderStatus;
  /** 阅读数量 */
  readCount?: number;
  /** 收藏数量 */
  favoriteCount?: number;
  /** 发布用户ID */
  createUser: string;
  /** 发布用户名 */
  createUserName?: string;
  /** 创建时间 */
  createTime?: string;
  /** 是否已收藏 */
  favorited?: boolean;
}

/** 招标查询参数 */
export interface MarketTenderQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 地区 */
  region?: string;
  /** 行业分类 */
  industry?: string;
  /** 招标状态 */
  status?: MarketTenderStatus;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 招标状态类型 */
export type MarketTenderStatus = 0 | 1 | 2 | 3;

/** 招标列表响应 */
export interface MarketTenderListResp {
  list: MarketTender[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 创建招标DTO */
export interface MarketTenderCreateDTO {
  /** 招标标题 */
  tenderTitle: string;
  /** 招标内容 */
  tenderContent?: string;
  /** 招标类型 */
  tenderType?: string;
  /** 地区 */
  region?: string;
  /** 行业分类 */
  industry?: string;
  /** 预算金额 */
  budgetAmount?: number;
  /** 截止时间 */
  deadline?: string;
}

/** 招标收藏 */
export interface MarketTenderFavorite {
  /** 收藏ID */
  id: string | number;
  /** 招标ID */
  tenderId: string | number;
  /** 用户ID */
  userId: string;
  /** 招标信息 */
  tender?: MarketTender;
  /** 收藏时间 */
  createTime?: string;
}

// ============================================================
// 应用市场类型
// ============================================================

/** 应用信息 */
export interface MarketApp {
  /** 应用ID */
  id: string | number;
  /** 应用名称 */
  appName: string;
  /** 应用描述 */
  appDesc?: string;
  /** 应用图标 */
  appIcon?: string;
  /** 应用分类 */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 应用URL */
  appUrl?: string;
  /** 应用类型 */
  appType?: string;
  /** 版本号 */
  version?: string;
  /** 下载次数 */
  downloadCount?: number;
  /** 评分 */
  rating?: number;
  /** 状态 */
  status?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 应用查询参数 */
export interface MarketAppQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 应用列表响应 */
export interface MarketAppListResp {
  list: MarketApp[];
  total: number;
  pageNo: number;
  pageSize: number;
}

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
// 培训中心类型
// ============================================================

/** 课程信息 */
export interface CollegeCourse {
  /** 课程ID */
  id: string | number;
  /** 课程名称 */
  courseName: string;
  /** 课程描述 */
  courseDesc?: string;
  /** 课程封面 */
  coverImage?: string;
  /** 讲师名称 */
  teacherName?: string;
  /** 讲师头像 */
  teacherAvatar?: string;
  /** 课程时长（分钟） */
  duration?: number;
  /** 课程分类 */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 栏目ID */
  columnId?: string;
  /** 栏目名称 */
  columnName?: string;
  /** 学习人数 */
  studentCount?: number;
  /** 课程评分 */
  rating?: number;
  /** 课程状态 */
  status?: string;
  /** 是否免费 */
  isFree?: boolean;
  /** 价格 */
  price?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 课程查询参数 */
export interface CollegeCourseQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 栏目ID */
  columnId?: string;
  /** 是否免费 */
  isFree?: boolean;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 课程列表响应 */
export interface CollegeCourseListResp {
  list: CollegeCourse[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 课程章节 */
export interface CollegeChapter {
  /** 章节ID */
  id: string | number;
  /** 课程ID */
  courseId: string | number;
  /** 章节名称 */
  chapterName: string;
  /** 章节序号 */
  chapterNo: number;
  /** 视频时长 */
  duration?: number;
  /** 视频URL */
  videoUrl?: string;
  /** 学习进度 */
  progress?: number;
  /** 是否已学习 */
  learned?: boolean;
}

/** 学习记录 */
export interface CollegeLearningRecord {
  /** 记录ID */
  id: string | number;
  /** 课程ID */
  courseId: string | number;
  /** 章节ID */
  chapterId: string | number;
  /** 用户ID */
  userId: string;
  /** 学习进度 */
  progress?: number;
  /** 学习时长 */
  learningTime?: number;
  /** 最后学习时间 */
  lastLearnTime?: string;
}

// ============================================================
// 图书馆类型
// ============================================================

/** 图书信息 */
export interface LibraryBook {
  /** 图书ID */
  id: string | number;
  /** 图书名称 */
  bookName: string;
  /** 作者 */
  author?: string;
  /** 图书封面 */
  coverImage?: string;
  /** 简介 */
  description?: string;
  /** 分类ID */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 总章节数 */
  chapterCount?: number;
  /** 阅读数量 */
  readCount?: number;
  /** 收藏数量 */
  favoriteCount?: number;
  /** 评分 */
  rating?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 图书查询参数 */
export interface LibraryBookQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 图书列表响应 */
export interface LibraryBookListResp {
  list: LibraryBook[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 图书章节 */
export interface LibraryChapter {
  /** 章节ID */
  id: string | number;
  /** 图书ID */
  bookId: string | number;
  /** 章节标题 */
  chapterTitle: string;
  /** 章节内容 */
  chapterContent?: string;
  /** 章节序号 */
  chapterNo: number;
  /** 阅读URL */
  readUrl?: string;
  /** 阅读进度 */
  progress?: number;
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

// ============================================================
// 招标应用增强类型
// ============================================================

/** 招标附件 */
export interface MarketTenderAttachment {
  /** 附件ID */
  id: string | number;
  /** 招标ID */
  tenderId: string | number;
  /** 附件名称 */
  name: string;
  /** 附件大小(字节) */
  size?: number;
  /** 附件URL */
  url: string;
  /** 附件类型 */
  type?: string;
  /** 上传时间 */
  createTime?: string;
}

/** 招标报名 */
export interface MarketTenderEnrollment {
  /** 报名ID */
  id: string | number;
  /** 招标ID */
  tenderId: string | number;
  /** 报名用户ID */
  userId: string;
  /** 报名用户名 */
  userName?: string;
  /** 报名公司名称 */
  companyName?: string;
  /** 联系人 */
  contactPerson?: string;
  /** 联系电话 */
  contactPhone?: string;
  /** 报名状态 */
  status: 'pending' | 'approved' | 'rejected';
  /** 报名时间 */
  createTime?: string;
}

/** 招标公告 */
export interface MarketTenderNotice {
  /** 公告ID */
  id: string | number;
  /** 招标ID */
  tenderId: string | number;
  /** 公告标题 */
  title: string;
  /** 公告内容 */
  content?: string;
  /** 公告类型 */
  type?: string;
  /** 发布时间 */
  publishTime?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 报名请求DTO */
export interface MarketTenderEnrollmentDTO {
  /** 招标ID */
  tenderId: string | number;
  /** 公司名称 */
  companyName?: string;
  /** 联系人 */
  contactPerson?: string;
  /** 联系电话 */
  contactPhone?: string;
  /** 电子邮件 */
  contactEmail?: string;
  /** 报名备注 */
  remark?: string;
}

/** 招标详情(扩展) */
export interface MarketTenderDetail extends MarketTender {
  /** 招标编号 */
  tenderCode?: string;
  /** 发布者ID */
  publisherId?: string;
  /** 发布者名称 */
  publisherName?: string;
  /** 发布者头像 */
  publisherAvatar?: string;
  /** 发布者公司 */
  publisherCompany?: string;
  /** 发布者招标数 */
  publisherTenders?: number;
  /** 发布者成功数 */
  publisherSuccess?: number;
  /** 联系人 */
  contactPerson?: string;
  /** 联系电话 */
  contactPhone?: string;
  /** 电子邮件 */
  contactEmail?: string;
  /** 联系地址 */
  contactAddress?: string;
  /** 报名人数 */
  applyCount?: number;
  /** 招标要求 */
  requirements?: string;
  /** 附件列表 */
  attachments?: MarketTenderAttachment[];
  /** 公告列表 */
  notices?: MarketTenderNotice[];
}
