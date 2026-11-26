/**
 * 问答系统（/answer）- 类型定义（前端唯一类型权威）
 *
 * 20261126-chenweihua：本文件与后端 `flowengine-answer-*` 的实际出参**逐字段对齐**，
 * 对齐依据（全部来自代码，非文档转述）：
 * - VO：`flowengine-answer-application/.../dto/{QuestionVO,QuestionDetailVO,AnswerVO,CommentVO,InviteVO,AttachmentVO,QuestionBriefVO}.java`；
 * - 分类/标签：管理端与 meta 直接下发实体 `QaCategory`/`QaTag`（前端只声明消费列）；
 * - 积分：admin `PointsController` 的 `PointsAccountVO`/`PointsRecordVO`（保留旧 URL）。
 *
 * 🔴 四条贯穿全文件的口径（与 `@/types/api/okr` 同源），改动前先读：
 * 1. **ID 恒为 `string`**。后端开着 `write-numbers-as-strings`，所有数字（含 19 位雪花 ID）
 *    下发即为 JSON 字符串；ID 一旦 `Number()` 会静默改写末几位。
 * 2. **普通数值声明为 `number`，由 `service/api/answer.ts` 统一归一**。
 *    不归一的话 `viewCount + 1` 会变成字符串拼接（`'3' + 1 === '31'`）。
 * 3. **`char(1)` 标记列保持 `'0' | '1'`，不映射成 boolean**（`isTop`）。
 *    后端 `@RequestParam boolean isTop` 那种**入参**才是真 boolean，别和出参混为一谈；
 *    `isLiked`/`isCollected`/`isAccepted` 后端是 `Boolean` 承载，出参就是真 boolean。
 * 4. 外壳是 `R{code,msg,data}`（**msg 不是 message**）；分页是
 *    `PageResultVO{total,rows,pageNum,pageSize}`（**rows 不是 list**）；
 *    日期一律 `yyyy-MM-dd HH:mm:ss` 字符串。
 */

/* ==================== 通用 ==================== */

/** `char(1)` 布尔标记列的取值（目前仅 isTop） */
export type BoolFlag = '0' | '1';

/**
 * 分页结果（对齐后端 `PageResultVO`：`rows` 而非 `list`）。
 * total/pageNum/pageSize 后端以字符串下发，由 api 层归一为 number。
 */
export interface PageResult<T = unknown> {
  total: number;
  rows: T[];
  pageNum?: number;
  pageSize?: number;
}

/** 问题状态：后端 `QuestionStatus`，open→resolved（采纳）/closed（关闭，终态） */
export type QuestionStatus = 'open' | 'resolved' | 'closed';

/** 悬赏状态机：后端 `BountyStatus`，none→active→settled/refunded 单向（一题一悬赏） */
export type BountyStatus = 'none' | 'active' | 'settled' | 'refunded';

/** 评论目标类型：后端 `TargetType` 白名单 */
export type CommentTargetType = 'question' | 'answer';

/* ==================== 实体 VO ==================== */

/** 附件（后端 dto `AttachmentVO`，前后端契约，发布/详情双向同形） */
export interface AttachmentVO {
  id: string;
  fileName: string;
  fileHref: string;
}

/** 问题列表行（后端 `QuestionVO`，计数字段已归一 number） */
export interface QuestionVO {
  id: string;
  title: string;
  categoryId: string | null;
  categoryName: string | null;
  authorId: string;
  authorName: string | null;
  status: QuestionStatus;
  viewCount: number;
  answerCount: number;
  likeCount: number;
  collectCount: number;
  /** 悬赏积分，0 表示无悬赏 */
  bountyPoints: number;
  bountyStatus: BountyStatus | null;
  /** yyyy-MM-dd HH:mm:ss */
  bountyDeadline: string | null;
  acceptedAnswerId: string | null;
  /** 🔴 char(1) 出参保持 '0'|'1'；管理端 top 端点的入参才是 boolean */
  isTop: BoolFlag;
  tags: string[];
  isLiked: boolean;
  isCollected: boolean;
  /** yyyy-MM-dd HH:mm:ss */
  createTime: string;
}

/** 问题详情（后端 `QuestionDetailVO extends QuestionVO`） */
export interface QuestionDetailVO extends QuestionVO {
  content: string;
  attachments: AttachmentVO[];
}

/** 相似问题简要行（后端 `QuestionBriefVO`，GET /answer/question/similar） */
export interface QuestionBriefVO {
  id: string;
  title: string;
  status: QuestionStatus;
  answerCount: number;
}

/**
 * 回答（后端 `AnswerVO`）。
 * 🔴 `questionTitle` 仅 `GET /answer/question/my?type=answer` 的行回填，
 * 问题详情下的回答列表该字段为 null —— 与 question/collect 的 QuestionVO 异构，T17 分别渲染。
 */
export interface AnswerVO {
  id: string;
  questionId: string;
  questionTitle: string | null;
  content: string;
  authorId: string;
  authorName: string | null;
  likeCount: number;
  isAccepted: boolean;
  isLiked: boolean;
  attachments: AttachmentVO[];
  /** yyyy-MM-dd HH:mm:ss */
  createTime: string;
}

/** 评论（后端 `CommentVO`，targetType 白名单 question/answer） */
export interface CommentVO {
  id: string;
  targetType: CommentTargetType;
  targetId: string;
  content: string;
  authorId: string;
  authorName: string | null;
  replyToId: string | null;
  replyToName: string | null;
  /** yyyy-MM-dd HH:mm:ss */
  createTime: string;
}

/** 我收到的邀请（后端 `InviteVO`，status: pending 待回答 / answered 已回答） */
export interface InviteVO {
  id: string;
  questionId: string;
  questionTitle: string | null;
  inviterName: string | null;
  status: string;
  /** yyyy-MM-dd HH:mm:ss */
  createTime: string;
}

/** 分类（管理端/meta 下发 `QaCategory` 实体，前端只声明消费列；status '0' 启用 '1' 停用） */
export interface CategoryVO {
  id: string;
  name: string;
  sort: number;
  status: string;
}

/** 标签（管理端/meta 下发 `QaTag` 实体，前端只声明消费列） */
export interface TagVO {
  id: string;
  name: string;
  useCount: number;
}

/* ==================== 积分（保留旧 community 端点） ==================== */

/** 积分账户（admin `PointsAccountVO`，GET /fe/community/points/account） */
export interface PointsAccountVO {
  totalPoints: number;
  frozenPoints: number;
  availablePoints: number;
}

/** 积分流水（admin `PointsRecordVO`；delta 正为入账负为出账/冻结） */
export interface PointsRecordVO {
  id: string;
  userId: string;
  bizType: string;
  bizTypeName: string | null;
  refId: string | null;
  delta: number;
  beforePoints: number;
  afterPoints: number;
  remark: string | null;
  /** yyyy-MM-dd HH:mm:ss */
  createTime: string;
}

/**
 * 积分流水分页：🔴 旧端点返回 `R<IPage<PointsRecordVO>>`（MyBatis-Plus 形状
 * `records/total/size/current/pages`），**不是** answer 模块的 `rows` 口径，别混用。
 */
export interface PointsRecordPage {
  records: PointsRecordVO[];
  total: number;
  size: number;
  current: number;
  pages: number;
}

/* ==================== 入参（字段集 = 后端 Cmd / Query） ==================== */

/** 广场列表查询（后端 `QuestionQuery`；tab: latest/hot/unanswered 等由后端解释；status 管理端问题管理用） */
export interface QuestionListQuery {
  tab?: string;
  categoryId?: string;
  tagId?: string;
  keyword?: string;
  status?: string;
  pageNum: number;
  pageSize: number;
}

/** 发布提问（后端 `QuestionPublishCmd`；bountyDeadline 格式 yyyy-MM-dd HH:mm:ss） */
export interface QuestionPublishCmd {
  title: string;
  content: string;
  categoryId: string;
  tags?: string[];
  attachments?: AttachmentVO[];
  bountyPoints?: number;
  bountyDeadline?: string;
}

/** 编辑提问（后端 `QuestionUpdateCmd`：只允许改这四列，悬赏不可改） */
export interface QuestionUpdateCmd {
  title: string;
  content: string;
  categoryId: string;
  tags?: string[];
}

/** 发布/编辑回答（后端 `AnswerPublishCmd`，PUT 复用同一形状） */
export interface AnswerPublishCmd {
  questionId: string;
  content: string;
  attachments?: AttachmentVO[];
}

/** 发表评论（后端 `CommentPublishCmd`；replyToId 可空） */
export interface CommentPublishCmd {
  targetType: CommentTargetType;
  targetId: string;
  content: string;
  replyToId?: string;
}

/** 分类新建/编辑（后端 `CategoryCmd`） */
export interface CategoryCmd {
  name: string;
  sort?: number;
  status?: string;
}

/** 「我的」页签：question/collect 返回 QuestionVO 行，answer 返回 AnswerVO 行（异构） */
export type MyQuestionType = 'question' | 'answer' | 'collect';
