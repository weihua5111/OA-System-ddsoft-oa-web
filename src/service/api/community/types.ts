/**
 * 社区模块类型定义
 * 对应后端 Community 模块 API
 * @author chenweihua
 * @version 1.0.0
 */

// ============================================================
// 问答系统类型
// ============================================================

/** 问题状态 */
export type QuestionStatus = 'pending' | 'published' | 'closed';

/** 问题详情 */
export interface CommunityQuestion {
  /** 问题ID */
  id: string | number;
  /** 问题标题 */
  title: string;
  /** 问题内容 */
  comment: string;
  /** 问题标签 */
  tag?: string;
  /** 栏目ID */
  columnId?: string;
  /** 栏目名称 */
  columnName?: string;
  /** 分类ID */
  classId?: string;
  /** 分类名称 */
  className?: string;
  /** 访问权限 */
  accessFlag?: string;
  /** 提问用户ID */
  userId: string;
  /** 提问用户名称 */
  userName?: string;
  /** 提问用户头像 */
  userPhoto?: string;
  /** 回复数量 */
  answerCount?: number;
  /** 浏览次数 */
  readCount?: number;
  /** 点赞数量 */
  likeCount?: number;
  /** 是否置顶 */
  topFlag?: string;
  /** 是否精华 */
  eliteFlag?: string;
  /** 悬赏积分 */
  rewardPoints?: number;
  /** 是否已采纳 */
  accepted?: boolean;
  /** 采纳答案ID */
  acceptedAnswerId?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
}

/** 问题查询参数 */
export interface CommunityQuestionQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 栏目ID */
  columnId?: string;
  /** 分类ID */
  classId?: string;
  /** 标签 */
  tag?: string;
  /** 是否置顶 */
  topFlag?: string;
  /** 是否精华 */
  eliteFlag?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 问题列表响应 */
export interface CommunityQuestionListResp {
  list: CommunityQuestion[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 发布问题DTO */
export interface CommunityQuestionCreateDTO {
  /** 问题标题 */
  title: string;
  /** 问题内容 */
  content: string;
  /** 问题标签 */
  tag?: string;
  /** 栏目ID */
  columnId?: string;
  /** 分类ID */
  classId?: string;
  /** 访问权限 */
  accessFlag?: string;
}

/** 回复详情 */
export interface CommunityAnswer {
  /** 回复ID */
  id: string | number;
  /** 问题ID */
  questionId: string;
  /** 父回复ID（用于回复） */
  parentId?: string;
  /** 回复内容 */
  comment: string;
  /** 回复用户ID */
  userId: string;
  /** 回复用户名称 */
  userName?: string;
  /** 回复用户头像 */
  userPhoto?: string;
  /** 点赞数量 */
  likeCount?: number;
  /** 是否置顶 */
  topFlag?: string;
  /** 是否精华 */
  eliteFlag?: string;
  /** 是否已采纳 */
  accepted?: boolean;
  /** 创建时间 */
  createTime?: string;
}

/** 发布回复DTO */
export interface CommunityAnswerCreateDTO {
  /** 问题ID */
  questionId: string | number;
  /** 父回复ID */
  parentId?: string | number;
  /** 回复内容 */
  content: string;
}

// ============================================================
// 投票系统类型
// ============================================================

/** 投票状态：1未发布 2已发布 3已开始 4已结束 */
export type VoteStatus = 1 | 2 | 3 | 4;

/** 投票项 */
export interface CommunityVoteItem {
  /** 选项ID */
  id: string | number;
  /** 投票ID */
  voteId: string;
  /** 选项名称 */
  itemName: string;
  /** 选项描述 */
  itemContent?: string;
  /** 投票数 */
  voteCount: number;
  /** 排序 */
  sort?: number;
  /** 投票类型：radio=单选 checkbox=多选 */
  choiceType?: string;
  /** 最少选择数（多选时生效） */
  minChoiceNum?: number;
  /** 最多选择数（多选时生效） */
  maxChoiceNum?: number;
  /** 是否已投票 */
  voted?: boolean;
}

/** 投票详情 */
export interface CommunityVote {
  /** 投票ID */
  id: string | number;
  /** 投票标题 */
  title: string;
  /** 投票说明 */
  explainText?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 是否所有人可投票 */
  authAllUser?: string;
  /** 每天最大投票数 */
  everydayMaxNum?: number;
  /** 背景图片 */
  backgroundPhoto?: string;
  /** 关联活动ID */
  activityId?: string;
  /** 投票状态 */
  state: VoteStatus;
  /** 总投票人数 */
  voteCount: number;
  /** 创建用户ID */
  createUser: string;
  /** 创建用户名称 */
  createUserName?: string;
  /** 创建用户头像 */
  createUserPhoto?: string;
  /** 投票选项列表 */
  items?: CommunityVoteItem[];
  /** 是否已投票 */
  hasVoted?: boolean;
  /** 创建时间 */
  createTime?: string;
}

/** 投票查询参数 */
export interface CommunityVoteQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 投票状态 */
  state?: number;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 投票列表响应 */
export interface CommunityVoteListResp {
  list: CommunityVote[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 创建投票DTO */
export interface CommunityVoteCreateDTO {
  /** 投票ID（编辑时传入） */
  id?: string | number;
  /** 投票标题 */
  title: string;
  /** 投票说明 */
  explainText?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 是否所有人可投票：0否 1是 */
  authAllUser?: string | number;
  /** 每天最大投票数（0为不限制） */
  everydayMaxNum?: number;
  /** 背景图片 */
  backgroundPhoto?: string;
  /** 关联活动ID */
  activityId?: string;
  /** 投票选项 */
  items?: CommunityVoteItemDTO[];
}

/** 投票选项DTO */
export interface CommunityVoteItemDTO {
  /** 选项ID（编辑时传入） */
  id?: string | number;
  /** 选项名称 */
  itemName: string;
  /** 选项描述 */
  itemContent?: string;
  /** 排序 */
  sort?: number;
  /** 投票类型：radio=单选 checkbox=多选 */
  choiceType?: string;
  /** 最少选择数（多选时生效） */
  minChoiceNum?: number;
  /** 最多选择数（多选时生效） */
  maxChoiceNum?: number;
}

/** 提交投票DTO */
export interface CommunityVoteSubmitDTO {
  /** 投票ID */
  voteId: string | number;
  /** 投票选项ID列表 */
  voteListIds: Array<string | number>;
}

/** 投票统计数据项 */
export interface CommunityVoteStatisticsItem {
  /** 选项ID */
  id: string | number;
  /** 选项名称 */
  itemName: string;
  /** 选项描述 */
  itemContent?: string;
  /** 投票数 */
  voteCount: number;
  /** 是否已投票 */
  voted?: boolean;
}

/** 投票统计数据 */
export interface CommunityVoteStatistics {
  /** 投票信息 */
  vote: CommunityVote;
  /** 投票选项统计 */
  itemStats: CommunityVoteStatisticsItem[];
  /** 总参与人数 */
  totalParticipants: number;
  /** 总选项数 */
  totalItems?: number;
}

/** 投票首页统计数量 */
export interface CommunityVoteHomeTotalNum {
  /** 待参与数 */
  notSubmit: number;
  /** 已完成数 */
  submitComplete: number;
  /** 我发起的数 */
  myCreate: number;
}

/** 投票参与人员 */
export interface CommunityVoteParticipant {
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 参与时间 */
  answerDate: string;
  /** 投票选项ID */
  voteListId?: string;
}

/** 投票参与名单响应 */
export interface CommunityVoteParticipantsResp {
  list: CommunityVoteParticipant[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 更新投票状态DTO */
export interface CommunityVoteUpdateStateDTO {
  /** 投票ID */
  id: string | number;
  /** 状态 */
  state: number;
}

/** 编辑投票数据 */
export interface CommunityVoteEditData {
  /** 投票信息 */
  vote: CommunityVote;
  /** 投票选项 */
  items: CommunityVoteItem[];
}

// ============================================================
// 问卷调查类型
// ============================================================

/** 问卷状态 */
export type QuestionnaireStatus = 'draft' | 'published' | 'closed';

/** 问卷题目类型 */
export type QuestionnaireQuestionType = 'radio' | 'checkbox' | 'textarea' | 'input';

/** 问卷题目 */
export interface CommunityQuestionnaireQuestion {
  /** 题目ID */
  id: string | number;
  /** 问卷ID */
  questionnaireId: string | number;
  /** 题目内容 */
  questionContent: string;
  /** 题目类型 */
  questionType: QuestionnaireQuestionType;
  /** 选项列表 */
  options?: CommunityQuestionnaireOption[];
  /** 是否必填 */
  required?: boolean;
  /** 排序 */
  sort?: number;
}

/** 问卷选项 */
export interface CommunityQuestionnaireOption {
  /** 选项ID */
  id: string | number;
  /** 选项内容 */
  optionContent: string;
  /** 选择次数 */
  selectCount?: number;
  /** 排序 */
  sort?: number;
}

/** 问卷详情 */
export interface CommunityQuestionnaire {
  /** 问卷ID */
  id: string | number;
  /** 问卷标题 */
  title: string;
  /** 问卷说明 */
  description?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 问卷状态 */
  state: QuestionnaireStatus;
  /** 是否匿名 */
  anonymous?: boolean;
  /** 总参与人数 */
  participantCount?: number;
  /** 已提交人数 */
  submittedCount?: number;
  /** 创建用户 */
  createUser?: string;
  /** 创建时间 */
  createTime?: string;
  /** 题目列表 */
  questions?: CommunityQuestionnaireQuestion[];
}

/** 问卷查询参数 */
export interface CommunityQuestionnaireQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 问卷状态 */
  state?: number;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 问卷列表响应 */
export interface CommunityQuestionnaireListResp {
  list: CommunityQuestionnaire[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 创建问卷DTO */
export interface CommunityQuestionnaireCreateDTO {
  /** 问卷标题 */
  title: string;
  /** 问卷说明 */
  description?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 是否匿名 */
  anonymous?: boolean;
  /** 题目列表 */
  questions?: CommunityQuestionnaireQuestionDTO[];
}

/** 问卷题目DTO */
export interface CommunityQuestionnaireQuestionDTO {
  /** 题目内容 */
  questionContent: string;
  /** 题目类型 */
  questionType: QuestionnaireQuestionType;
  /** 选项列表 */
  options?: { optionContent: string; sort?: number }[];
  /** 是否必填 */
  required?: boolean;
  /** 排序 */
  sort?: number;
}

/** 提交问卷DTO */
export interface CommunityQuestionnaireSubmitDTO {
  /** 问卷ID */
  questionnaireId: string | number;
  /** 答案列表 */
  answers: CommunityQuestionnaireAnswerDTO[];
}

/** 问卷答案DTO */
export interface CommunityQuestionnaireAnswerDTO {
  /** 题目ID */
  questionId: string | number;
  /** 答案内容 */
  answerContent: string;
}

// ============================================================
// 社区文章类型
// ============================================================

/** 文章状态 */
export type ArticleStatus = 'pending' | 'approved' | 'rejected';

/** 文章详情 */
export interface CommunityArticle {
  /** 文章ID */
  id: string | number;
  /** 文章标题 */
  articleTitle: string;
  /** 文章内容 */
  articleContent: string;
  /** 模块ID */
  moduleId?: string;
  /** 栏目ID */
  columnId?: string;
  /** 栏目名称 */
  columnName?: string;
  /** 分类ID */
  classId?: string;
  /** 分类名称 */
  className?: string;
  /** 作者用户ID */
  userId: string;
  /** 作者昵称 */
  userName?: string;
  /** 作者头像 */
  userPhoto?: string;
  /** 阅读次数 */
  readCount?: number;
  /** 点赞次数 */
  likeCount?: number;
  /** 评论次数 */
  commentCount?: number;
  /** 分享次数 */
  shareCount?: number;
  /** 是否置顶 */
  topFlag?: string;
  /** 是否精华 */
  eliteFlag?: string;
  /** 审核状态 */
  auditStatus: ArticleStatus;
  /** 创建时间 */
  createTime?: string;
  /** 是否已点赞 */
  liked?: boolean;
  /** 是否已收藏 */
  favorited?: boolean;
}

/** 文章查询参数 */
export interface CommunityArticleQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 栏目ID */
  columnId?: string;
  /** 分类ID */
  classId?: string;
  /** 作者用户ID */
  userId?: string;
  /** 审核状态 */
  auditStatus?: ArticleStatus;
  /** 是否置顶 */
  topFlag?: string;
  /** 是否精华 */
  eliteFlag?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 文章列表响应 */
export interface CommunityArticleListResp {
  list: CommunityArticle[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 发布文章DTO */
export interface CommunityArticleCreateDTO {
  /** 文章标题 */
  articleTitle: string;
  /** 文章内容 */
  articleContent: string;
  /** 模块ID */
  moduleId?: string;
  /** 栏目ID */
  columnId?: string;
  /** 分类ID */
  classId?: string;
}

/** 文章评论 */
export interface CommunityComment {
  /** 评论ID */
  id: string | number;
  /** 文章ID */
  articleId: string | number;
  /** 父评论ID */
  replyId?: string | number;
  /** 评论内容 */
  comment: string;
  /** 评论用户ID */
  userId: string;
  /** 评论用户名称 */
  userName?: string;
  /** 评论用户头像 */
  userPhoto?: string;
  /** 点赞次数 */
  likeCount?: number;
  /** 是否置顶 */
  topFlag?: string;
  /** 是否精华 */
  eliteFlag?: string;
  /** 创建时间 */
  createTime?: string;
  /** 子评论列表 */
  children?: CommunityComment[];
}

/** 发布评论DTO */
export interface CommunityCommentCreateDTO {
  /** 文章ID */
  articleId: string | number;
  /** 父评论ID */
  replyId?: string | number;
  /** 评论内容 */
  comment: string;
}

// ============================================================
// 电子书类型
// ============================================================

/** 电子书详情 */
export interface CommunityEbook {
  /** 电子书ID */
  id: string | number;
  /** 电子书名称 */
  ebookName: string;
  /** 作者 */
  author?: string;
  /** 封面图片 */
  coverImage?: string;
  /** 简介 */
  description?: string;
  /** 分类ID */
  categoryId?: string;
  /** 分类名称 */
  categoryName?: string;
  /** 总章节数 */
  chapterCount?: number;
  /** 阅读次数 */
  readCount?: number;
  /** 收藏次数 */
  favoriteCount?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 章节详情 */
export interface CommunityEbookChapter {
  /** 章节ID */
  id: string | number;
  /** 电子书ID */
  ebookId: string | number;
  /** 章节标题 */
  chapterTitle: string;
  /** 章节内容 */
  chapterContent?: string;
  /** 章节序号 */
  chapterNo: number;
  /** 上一章节ID */
  prevChapterId?: string | number;
  /** 下一章节ID */
  nextChapterId?: string | number;
  /** 阅读进度 */
  readProgress?: number;
}

/** 书架项 */
export interface CommunityBookshelfItem {
  /** 书架ID */
  id: string | number;
  /** 电子书 */
  ebook: CommunityEbook;
  /** 阅读进度 */
  readProgress?: number;
  /** 最后阅读时间 */
  lastReadTime?: string;
  /** 加入书架时间 */
  addTime?: string;
}

/** 电子书查询参数 */
export interface CommunityEbookQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 电子书列表响应 */
export interface CommunityEbookListResp {
  list: CommunityEbook[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// ============================================================
// 用户信息类型
// ============================================================

/** 社区用户信息 */
export interface CommunityUserInfo {
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 用户头像 */
  userPhoto?: string;
  /** 关注数量 */
  followCount?: number;
  /** 粉丝数量 */
  fansCount?: number;
  /** 文章数量 */
  articleCount?: number;
  /** 点赞数量 */
  likeCount?: number;
  /** 评论数量 */
  commentCount?: number;
}

/** 关注关系 */
export interface CommunityFollow {
  /** 关系ID */
  id: string | number;
  /** 用户ID */
  userId: string;
  /** 关注用户ID */
  followUserId: string;
  /** 关注用户名称 */
  followUserName?: string;
  /** 关注用户头像 */
  followUserPhoto?: string;
  /** 关注时间 */
  createTime?: string;
}

// ============================================================
// 微博/广播类型
// ============================================================

/** 微博状态 */
export type WeiboStatus = 'draft' | 'published' | 'deleted';

/** 微博详情 */
export interface CommunityWeibo {
  /** 微博ID */
  id: string | number;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName?: string;
  /** 用户头像 */
  userPhoto?: string;
  /** 微博内容 */
  content: string;
  /** 图片URL列表（JSON数组） */
  imageUrls?: string;
  /** 视频URL */
  videoUrl?: string;
  /** 话题ID列表 */
  topicIds?: string;
  /** 话题名称列表 */
  topicNames?: string;
  /** @用户ID列表 */
  atUserIds?: string;
  /** @用户名称列表 */
  atUserNames?: string;
  /** 位置信息 */
  location?: string;
  /** 转发原微博ID */
  forwardId?: string | number;
  /** 原微博用户ID */
  forwardUserId?: string;
  /** 原微博内容 */
  forwardContent?: string;
  /** 点赞数 */
  likeCount?: number;
  /** 评论数 */
  commentCount?: number;
  /** 转发数 */
  forwardCount?: number;
  /** 阅读数 */
  readCount?: number;
  /** 微博状态 */
  status: WeiboStatus;
  /** 创建时间 */
  createTime?: string;
  /** 是否已点赞 */
  liked?: boolean;
  /** 是否已评论 */
  commented?: boolean;
  /** 是否已转发 */
  forwarded?: boolean;
}

/** 微博查询参数 */
export interface CommunityWeiboQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 话题ID */
  topicId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 微博列表响应 */
export interface CommunityWeiboListResp {
  list: CommunityWeibo[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 发布微博DTO */
export interface CommunityWeiboPublishDTO {
  /** 微博内容 */
  content: string;
  /** 图片URL列表（JSON数组数组，最多个） */
  imageUrls?: string;
  /** 视频URL */
  videoUrl?: string;
  /** 话题ID */
  topicId?: string;
  /** 话题名称 */
  topicName?: string;
  /** @用户ID列表 */
  atUserIds?: string;
  /** @用户名称列表 */
  atUserNames?: string;
  /** 位置信息 */
  location?: string;
  /** 转发原微博ID */
  forwardId?: string | number;
}

/** 点赞响应 */
export interface CommunityWeiboLikeResp {
  /** 是否已点赞 */
  liked: boolean;
  /** 当前点赞数 */
  likeCount: number;
}

// ============================================================
// 微博评论类型（复用CommunityWeibo 结构，forwardId 指向原微博）
// ============================================================

/** 微博评论 */
export interface CommunityWeiboComment {
  /** 评论ID */
  id: string | number;
  /** 原微博ID */
  forwardId: string | number;
  /** 评论用户ID */
  userId: string;
  /** 评论用户名称 */
  userName?: string;
  /** 评论用户头像 */
  userPhoto?: string;
  /** 评论内容 */
  comment: string;
  /** 点赞数 */
  likeCount?: number;
  /** 创建时间 */
  createTime?: string;
  /** 是否已点赞 */
  liked?: boolean;
}

/** 微博评论列表响应 */
export interface CommunityWeiboCommentListResp {
  list: CommunityWeiboComment[];
  total: number;
  pageNo: number;
  pageSize: number;
}

// ============================================================
// 文集/作品集类型
// ============================================================

/** 作品状态 */
export type WorkStatus = 'published' | 'draft' | 'deleted';

/** 作品详情 */
export interface CommunityCollectedWork {
  /** 作品ID */
  id: string | number;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName?: string;
  /** 用户头像 */
  userPhoto?: string;
  /** 作品标题 */
  title: string;
  /** 封面图片 */
  coverImage?: string;
  /** 作品简介 */
  description?: string;
  /** 分类：小说/诗文/技术文档/其他 */
  category?: string;
  /** 标签（JSON数组字符串） */
  tags?: string;
  /** 章节数量 */
  chapterCount?: number;
  /** 阅读数量 */
  viewCount?: number;
  /** 收藏数量 */
  collectCount?: number;
  /** 平均评分 */
  scoreAvg?: number;
  /** 评分人数 */
  scoreCount?: number;
  /** 总字数 */
  wordCount?: number;
  /** 状态 */
  status: WorkStatus;
  /** 是否公开 */
  isPublic?: string;
  /** 是否推荐 */
  isRecommend?: string;
  /** 是否置顶 */
  topFlag?: string;
  /** 审核状态 */
  auditStatus?: string;
  /** 创建时间 */
  createTime?: string;
  /** 是否已收藏 */
  favorited?: boolean;
}

/** 作品查询参数 */
export interface CommunityCollectedWorkQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 分类 */
  category?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 作品列表响应 */
export interface CommunityCollectedWorkListResp {
  list: CommunityCollectedWork[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 创建/编辑作品DTO */
export interface CommunityCollectedWorkCreateDTO {
  /** 作品ID（编辑时传入） */
  id?: string | number;
  /** 作品标题 */
  title: string;
  /** 封面图片 */
  coverImage?: string;
  /** 作品简介 */
  description?: string;
  /** 分类 */
  category?: string;
  /** 标签列表 */
  tags?: string[];
  /** 状态：published/draft */
  status?: string;
  /** 是否公开，私密 1公开 */
  isPublic?: string;
}

/** 作品收藏响应 */
export interface CommunityCollectedWorkFavoriteResp {
  /** 是否已收藏 */
  favorited: boolean;
  /** 当前收藏数 */
  collectCount: number;
}

/** 章节详情 */
export interface CommunityCollectedWorkChapter {
  /** 章节ID */
  id: string | number;
  /** 作品ID */
  workId: string | number;
  /** 章节标题 */
  title: string;
  /** 章节内容 */
  content?: string;
  /** 排序序号 */
  sortOrder?: number;
  /** 字数 */
  wordCount?: number;
  /** 阅读数 */
  readCount?: number;
  /** 点赞数 */
  likeCount?: number;
  /** 是否免费 */
  isFree?: string;
  /** 状态 */
  status?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 章节列表响应 */
export interface CommunityCollectedWorkChapterListResp {
  list: CommunityCollectedWorkChapter[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 创建/编辑章节DTO */
export interface CommunityCollectedWorkChapterCreateDTO {
  /** 章节ID（编辑时传入） */
  id?: string | number;
  /** 作品ID */
  workId: string | number;
  /** 章节标题 */
  title: string;
  /** 章节内容 */
  content: string;
  /** 排序序号 */
  sortOrder?: number;
  /** 是否免费，付费 1免费 */
  isFree?: string;
  /** 状态：published/draft */
  status?: string;
}

// ============================================================
// 问卷模块扩展类型（新增）
// ============================================================

/** 问卷统计数据（首页待办统计） */
export interface CommunityQuestionnaireHomeStats {
  /** 待参与数 */
  notSubmit: number;
  /** 已参与数 */
  submitComplete: number;
  /** 我创建的问卷数量 */
  myCreate: number;
}

/** 问卷参与者信息 */
export interface CommunityQuestionnaireParticipant {
  /** 记录ID */
  id: string | number;
  /** 问卷ID */
  questionnaireId: string | number;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName?: string;
  /** 用户头像 */
  userPhoto?: string;
  /** 提交状态：0-未提交 1-已提交 */
  submitState: number;
  /** 提交时间 */
  submitTime?: string;
  /** IP地址 */
  ipAddress?: string;
  /** 答卷时长（秒） */
  duration?: number;
  /** 得分 */
  score?: number;
  /** 答案详情 */
  answers?: CommunityQuestionnaireAnswerDetail[];
}

/** 问卷答案详情 */
export interface CommunityQuestionnaireAnswerDetail {
  /** 题目ID */
  questionId: string | number;
  /** 题目内容 */
  questionContent: string;
  /** 题目类型 */
  questionType: QuestionnaireQuestionType;
  /** 用户答案 */
  userAnswer?: string;
  /** 正确答案 */
  correctAnswer?: string;
  /** 是否正确 */
  isCorrect?: boolean;
  /** 该选项被选择的次数 */
  nVoteNum?: number;
}

/** 参与者列表查询参数 */
export interface CommunityQuestionnaireParticipantQuery {
  /** 关键字搜索 */
  keyword?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 参与者列表响应 */
export interface CommunityQuestionnaireParticipantListResp {
  list: CommunityQuestionnaireParticipant[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/** 问卷题目统计 */
export interface CommunityQuestionnaireQuestionStat {
  /** 题目ID */
  questionId: string | number;
  /** 题目内容 */
  questionContent: string;
  /** 题目类型 */
  questionType: QuestionnaireQuestionType;
  /** 选项统计列表 */
  optionStats: CommunityQuestionnaireOptionStat[];
}

/** 问卷选项统计 */
export interface CommunityQuestionnaireOptionStat {
  /** 选项ID */
  optionId: string | number;
  /** 选项内容 */
  optionContent: string;
  /** 选择次数 */
  selectCount: number;
  /** 选择百分比 */
  percent: number;
}

/** 问卷统计结果 */
export interface CommunityQuestionnaireStatisticsResp {
  /** 问卷ID */
  questionnaireId: string | number;
  /** 总参与人数 */
  totalParticipants: number;
  /** 已提交人数 */
  submittedCount: number;
  /** 完成率 */
  completionRate: number;
  /** 题目统计列表 */
  questionStats: CommunityQuestionnaireQuestionStat[];
}

/** 编辑问卷DTO */
export interface CommunityQuestionnaireUpdateDTO {
  /** 问卷ID */
  id: string | number;
  /** 问卷标题 */
  title?: string;
  /** 问卷说明 */
  description?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 是否匿名 */
  anonymous?: boolean;
  /** 题目列表 */
  questions?: CommunityQuestionnaireQuestionDTO[];
}

/** 问卷预览数据 */
export interface CommunityQuestionnairePreviewData {
  /** 问卷ID */
  id: string | number;
  /** 问卷标题 */
  title: string;
  /** 问卷说明 */
  description?: string;
  /** 背景图片 */
  backgroundPhoto?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 状态 */
  state: QuestionnaireStatus;
  /** 提交状态 */
  submitState?: number;
  /** 参与人数 */
  userVotes?: number;
  /** 创建人名称 */
  createUserName?: string;
  /** 创建人头像 */
  createUserPhoto?: string;
  /** 题目列表 */
  questionList: CommunityQuestionnaireQuestionPreview[];
}

/** 问卷题目预览 */
export interface CommunityQuestionnaireQuestionPreview {
  /** 题目ID */
  id: string | number;
  /** 题目内容 */
  problem: string;
  /** 题目类型：1-单选 2-多选 */
  choiceType: '1' | '2';
  /** 选项内容列表 */
  choiceValue: string[];
  /** 用户选择的答案 */
  userAnswer?: string | number;
  /** 答案 */
  answer?: string;
  /** 选项数组 */
  arrList?: { content: string; percent?: number }[];
  /** 多选时最少选择数 */
  minChoiceNum?: number;
  /** 多选时最多选择数 */
  maxChoiceNum?: number;
  /** 多选时已选选项 */
  checkedList?: number[];
  /** 单选时已选选项 */
  radio?: number;
}
