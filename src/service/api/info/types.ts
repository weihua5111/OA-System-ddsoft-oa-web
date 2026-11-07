/**
 * 信息文章发布平台 - 类型定义
 * 与后端 flowengine-community-application/info/dto 下各 VO/DTO 字段 1:1 对齐
 *
 * 说明：
 * - 后端主键为 BIGINT，序列化后可能超出 JS 安全整数，统一声明为 string
 * - 分页响应统一结构 { list, total, pageNo, pageSize }（后端 Map 组装）
 * - 所有 0/1 开关字段使用字符串（与旧系统语义一致）
 */

// ============================================================
// 栏目 / 分类
// ============================================================

/** 栏目（对应后端 InfoColumnVO，含分类列表） */
export interface InfoColumn {
  /** 栏目ID */
  id: string;
  /** 模块ID（信息平台模块标识） */
  moduleId?: string;
  /** 栏目名称 */
  name?: string;
  /** 排序号 */
  sort?: number;
  /** 栏目描述 */
  description?: string;
  /** 栏目LOGO */
  logo?: string;
  /** 栏目标题（配置展示用） */
  title?: string;
  /** 背景类型：0=纯色 1=图片 */
  backgroundType?: number;
  /** 背景色 */
  backgroundColor?: string;
  /** 背景图 */
  backgroundImage?: string;
  /** 可见用户白名单（逗号分隔） */
  userList?: string;
  /** 栏目下分类列表 */
  classList?: InfoClass[];
}

/** 分类（对应后端 InfoClassVO） */
export interface InfoClass {
  /** 分类ID */
  id: string;
  /** 所属栏目ID */
  columnId?: string;
  /** 模块ID */
  moduleId?: string;
  /** 分类名称 */
  name?: string;
  /** 排序号 */
  sort?: number;
  /** 分类描述 */
  description?: string;
  /** 分类LOGO */
  logo?: string;
  /** 分类标题 */
  title?: string;
  /** 背景类型：0=纯色 1=图片 */
  backgroundType?: number;
  /** 背景色 */
  backgroundColor?: string;
  /** 背景图 */
  backgroundImage?: string;
  /** 可见用户白名单 */
  userList?: string;
}

// ============================================================
// 文章
// ============================================================

/** 文章（对应后端 InfoArticleVO） */
export interface InfoArticle {
  /** 文章ID */
  id: string;
  /** 文章标题 */
  articleTitle?: string;
  /** 文章正文（富文本 HTML，可能为 null） */
  articleContent?: string;
  /** 模块ID */
  moduleId?: string;
  /** 栏目ID */
  columnId?: string;
  /** 栏目名称（join 返回） */
  columnName?: string;
  /** 分类ID */
  classId?: string;
  /** 分类名称（join 返回） */
  className?: string;
  /** 作者用户ID */
  userId?: string;
  /** 作者昵称（createByName） */
  userName?: string;
  /** 作者头像 */
  userPhoto?: string;
  /** 作者所属部门名称（后端按发布人回查 sys_user.dept_id → sys_dept.dept_name，查不到则不返回） */
  deptName?: string;
  /** 阅读数 */
  readCount?: number;
  /** 点赞数 */
  likeCount?: number;
  /** 评论数 */
  commentCount?: number;
  /** 收藏数（后端 info_article_detail 当前未直返，详情页用 toggle 接口回填） */
  collectCount?: number;
  /** 分享数 */
  shareCount?: number;
  /** 置顶标志：0否 1是 */
  topFlag?: string;
  /** 置顶时间 */
  topDate?: string;
  /** 精华标志：0否 1是 */
  eliteFlag?: string;
  /** 精华时间 */
  eliteDate?: string;
  /** 审核状态：pending待审核 approved已通过 rejected已拒绝 */
  auditStatus?: string;
  /** 审核时间 */
  auditDate?: string;
  /** 审核人ID */
  auditUserId?: string;
  /** 审核备注 */
  auditRemark?: string;
  /** 轮播标志：0否 1是 */
  bannerFlag?: string;
  /** 视频类型（有值视为视频文章） */
  videoType?: string;
  /** 在线视频地址 */
  onlineVideo?: string;
  /** 视频文件URL */
  videoUrl?: string;
  /** 所属专题ID */
  special?: string;
  /** 文章分类关键词 */
  classIfCation?: string;
  /** 目录/汇编标识 */
  catalogue?: string;
  /** 是否需要审核：0否 1是 */
  needAudit?: string;
  /** 指定审核人列表（逗号分隔） */
  auditUserList?: string;
  /** 可见用户白名单 */
  showCompanyUser?: string;
  /** 可见部门白名单 */
  showCompanyDept?: string;
  /** 可见角色白名单 */
  showCompanyRole?: string;
  /** 创建人账号 */
  createBy?: string;
  /** 创建人名称（join sys_user 返回） */
  createByName?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 删除标志：0正常 2删除 */
  delFlag?: string;
  /** 当前用户是否已点赞（详情接口返回） */
  likeFlag?: string;
  /** 当前用户是否已读（列表接口按 info_article_read 实时判定，未登录为 false） */
  readFlag?: boolean;
  /** 当前用户是否已收藏（详情接口返回） */
  collectionFlag?: string;
  // ========== 20260826-对齐旧 cms_article 字段（前端透传后端 VO 即可） ==========
  /** 外部链接（外链文章，填了则直接跳转而非展示正文） */
  link?: string;
  /** 标题颜色（red/green/blue/yellow/orange 或 hex） */
  color?: string;
  /** 封面图URL（独立于正文内 img） */
  image?: string;
  /** SEO 关键字（逗号分隔） */
  keywords?: string;
  /** 描述/摘要（SEO + 列表预览） */
  description?: string;
  /** 权重（越大越靠前，配合 weightDate 期限） */
  weight?: number;
  /** 权重期限（超过后 weight 失效） */
  weightDate?: string;
  /** 点击数（与 readCount 同义，保留旧字段名） */
  hits?: number;
  /** 推荐位（多选逗号分隔：1首页焦点图 2栏目推荐） */
  posid?: string;
  /** 自定义内容视图（模板路径） */
  customContentView?: string;
  /** 视图参数（JSON，配合 customContentView） */
  viewConfig?: string;
  /** 生效开始时间（NULL 立即生效） */
  beginDate?: string;
  /** 生效结束时间（NULL 长期有效） */
  endDate?: string;
  // ========== 20260826-对齐旧 article_info 字段（按发布文章图 1:1 还原） ==========
  /** 封面类型（none/attach/big/three/cover_big/title_h/comment_open/comment_close） */
  coverType?: string;
  /** 标签（JSON 数组：[{id,name}]） */
  tags?: string;
  /** 置顶滚动（0否 1是） */
  isSticky?: string;
  /** 选择应用（JSON 数组） */
  appList?: string;
  /** 应用样式（square方样式/circle圆样式/...） */
  appType?: string;
  /** 活动标志（0否 1是） */
  activityFlag?: string;
  /** 发布范围（public/dept/role/user） */
  releaseScope?: string;
  /** 封面背景类型（1颜色 2图片） */
  coverBgType?: string;
  /** 封面背景颜色（hex） */
  coverBgColor?: string;
  /** 封面背景图片URL */
  coverBgImage?: string;
  /** 关联文章ID（专题聚合用） */
  selectArticle?: string;
  /** 附件列表（JSON 数组：[{name,url,size,type}]） */
  files?: string;
  // ========== 活动/视频详情字段 ==========
  activityName?: string;
  activityLocation?: string;
  activityStart?: string;
  activityEnd?: string;
  activityReward?: string;
  activityMaxJoin?: number;
  activityJoinDeadline?: string;
  videoCover?: string;
  videoDuration?: number;
  videoIntro?: string;
  // ========== 20260827-二次对齐旧 article_info 字段（评论/活动作品/视频级联）==========
  /** 评论开关（0开 1关，独立于 needAudit） */
  commentSwitch?: string;
  /** 活动允许上传作品（0否 1是） */
  uploadWorksFlag?: string;
  /** 视频详情样式（样式1/样式2） */
  layoutStyle?: string;
  /** 视频选择菜单ID */
  selectedMenu?: string;
  /** 视频类型（1本地上传 2第三方嵌入 3轮播图） */
  newVideoType?: string;
  /** 视频类型内容（本地上传URL/第三方嵌入链接/轮播图ID） */
  newVideoTypeContent?: string;
}

/** 文章查询参数（对应后端 InfoArticleQueryDTO） */
export interface InfoArticleQuery {
  /** 关键字（标题模糊搜索） */
  keyword?: string;
  /** 栏目ID */
  columnId?: string;
  /** 分类ID */
  classId?: string;
  /** 作者用户ID */
  userId?: string;
  /** 发布人姓名（模糊，管理端筛选用；后端 join sys_user.nick_name，与列表列同源） */
  userName?: string;
  /** 审核状态 */
  auditStatus?: string;
  /** 置顶标志 */
  topFlag?: string;
  /** 精华标志 */
  eliteFlag?: string;
  /** 轮播标志 */
  bannerFlag?: string;
  /** 视频标志：1只出视频文章 */
  videoFlag?: string;
  /** 专题ID */
  special?: string;
  /** 阅读状态：1只看已读 0只看未读（相对当前登录用户，未登录时后端不过滤） */
  readFlag?: string;
  /** 收藏状态：1只看已收藏 0只看未收藏（相对当前登录用户） */
  collectFlag?: string;
  /** 生效期：1只看过期（end_date 早于当前时间） 0只看未过期 */
  expiredFlag?: string;
  /** 查询类型：portal门户 manage管理端 all不限 */
  queryType?: string;
  /** 页码（从1开始） */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 文章保存参数（对应后端 InfoArticleSaveDTO） */
export interface InfoArticleSave {
  /** 文章ID（编辑时必填，新增不填） */
  id?: string;
  /** 文章标题（必填） */
  articleTitle: string;
  /** 文章正文（必填，富文本 HTML） */
  articleContent: string;
  /** 模块ID */
  moduleId?: string;
  /** 栏目ID */
  columnId?: string;
  /** 分类ID */
  classId?: string;
  /** 视频类型 */
  videoType?: string;
  /** 在线视频地址 */
  onlineVideo?: string;
  /** 视频文件URL */
  videoUrl?: string;
  /** 所属专题ID */
  special?: string;
  /** 文章分类关键词 */
  classIfCation?: string;
  /** 目录/汇编标识 */
  catalogue?: string;
  /** 轮播标志：0否 1是 */
  bannerFlag?: string;
  /** 是否需要审核：0否 1是 */
  needAudit?: string;
  /** 指定审核人列表 */
  auditUserList?: string;
  /** 可见用户白名单 */
  showCompanyUser?: string;
  /** 可见部门白名单 */
  showCompanyDept?: string;
  /** 可见角色白名单 */
  showCompanyRole?: string;
  // ========== 20260826-对齐旧 cms_article 字段（发布表单提交） ==========
  /** 外部链接 */
  link?: string;
  /** 标题颜色 */
  color?: string;
  /** 封面图URL */
  image?: string;
  /** SEO 关键字 */
  keywords?: string;
  /** 描述/摘要 */
  description?: string;
  /** 权重 */
  weight?: number;
  /** 权重期限（ISO 字符串） */
  weightDate?: string;
  /** 点击数 */
  hits?: number;
  /** 推荐位（逗号分隔） */
  posid?: string;
  /** 自定义内容视图 */
  customContentView?: string;
  /** 视图参数（JSON） */
  viewConfig?: string;
  /** 生效开始时间 */
  beginDate?: string;
  /** 生效结束时间 */
  endDate?: string;
  // ========== 20260826-对齐旧 article_info 字段（发布表单提交） ==========
  /** 封面类型 */
  coverType?: string;
  /** 标签（JSON） */
  tags?: string;
  /** 置顶滚动 */
  isSticky?: string;
  /** 选择应用（JSON） */
  appList?: string;
  /** 应用样式 */
  appType?: string;
  /** 活动标志 */
  activityFlag?: string;
  /** 发布范围 */
  releaseScope?: string;
  /** 封面背景类型 */
  coverBgType?: string;
  /** 封面背景颜色 */
  coverBgColor?: string;
  /** 封面背景图片URL */
  coverBgImage?: string;
  /** 关联文章ID */
  selectArticle?: string;
  /** 附件列表（JSON） */
  files?: string;
  // ========== 20260826-活动/视频联动字段 ==========
  /** 活动名称（启用活动时必填） */
  activityName?: string;
  /** 活动地点 */
  activityLocation?: string;
  /** 活动开始时间 */
  activityStart?: string;
  /** 活动结束时间 */
  activityEnd?: string;
  /** 活动奖励 */
  activityReward?: string;
  /** 最多参与人数（0=不限） */
  activityMaxJoin?: number;
  /** 活动报名截止时间 */
  activityJoinDeadline?: string;
  /** 视频封面图URL */
  videoCover?: string;
  /** 视频时长（秒） */
  videoDuration?: number;
  /** 视频简介 */
  videoIntro?: string;
  // ========== 20260827-二次对齐旧 article_info 字段（评论/活动作品/视频级联）==========
  /** 评论开关（0开 1关，独立于 needAudit） */
  commentSwitch?: string;
  /** 活动允许上传作品（0否 1是） */
  uploadWorksFlag?: string;
  /** 视频详情样式（样式1/样式2） */
  layoutStyle?: string;
  /** 视频选择菜单ID */
  selectedMenu?: string;
  /** 视频类型（1本地上传 2第三方嵌入 3轮播图） */
  newVideoType?: string;
  /** 视频类型内容（本地上传URL/第三方嵌入链接/轮播图ID） */
  newVideoTypeContent?: string;
}

// ============================================================
// 回复
// ============================================================

/** 回复（对应后端 InfoReplyVO，两级结构） */
export interface InfoReply {
  /** 回复ID */
  id: string;
  /** 文章ID */
  articleId?: string;
  /** 父回复ID（一级回复为空） */
  replyId?: string;
  /** 回复人ID */
  userId?: string;
  /** 回复人名称 */
  userName?: string;
  /** 回复人头像 */
  userPhoto?: string;
  /** 置顶标志 */
  topFlag?: string;
  /** 置顶时间 */
  topDate?: string;
  /** 精华标志 */
  eliteFlag?: string;
  /** 精华时间 */
  eliteDate?: string;
  /** 审核状态 */
  auditStatus?: string;
  /** 是否采纳 */
  isAcception?: string;
  /** 排序号 */
  sort?: number;
  /** 创建时间 */
  createTime?: string;
  /** 回复正文 */
  content?: string;
  /** 回复点赞数 */
  likeNum?: number;
  /** 当前用户是否已点赞(0否 1是) */
  isZan?: string;
  /**
   * 回复附件（后端原样下发的 JSON 数组文本：[{"name":"文件名","url":"/filemanager/..."}]）。
   * 前端解析失败或为空时按「无附件」处理。
   */
  fileUrls?: string;
  /** 子回复列表（二级回复） */
  replyChildren?: InfoReply[];
}

/** 回复保存参数（对应后端 InfoReplySaveDTO） */
export interface InfoReplySave {
  /** 文章ID（必填） */
  articleId: string;
  /** 父回复ID（回复二级评论时填一级回复ID） */
  replyId?: string;
  /** 回复正文（必填） */
  content: string;
  /** 处理备注 */
  handlerContent?: string;
  /** @提及用户ID列表 */
  users?: string;
  /** 附件文件地址列表 */
  fileUrls?: string;
  /** 回复类型 */
  type?: string;
}

/** 审核参数（对应后端 InfoAuditDTO） */
export interface InfoAudit {
  /** 文章ID */
  id: string;
  /**
   * 审核结果：1通过 2拒绝。
   * 必须是数字字符串 —— 后端把该值原样写进 info_article.audit_status，
   * 而门户口径的 SQL 判的是 audit_status = '1'，传 'approved' 会导致「审核通过但首页仍不展示」。
   */
  auditStatus: string;
  /** 审核备注 */
  auditRemark?: string;
}

/** 批量审核参数（对应后端 InfoBatchAuditDTO，整批共用一个结论与意见） */
export interface InfoBatchAudit {
  /** 文章ID列表（单批上限 100，超出后端直接拒绝） */
  ids: string[];
  /** 审核结果：1通过 2拒绝，取值口径同 {@link InfoAudit} */
  auditStatus: string;
  /** 审核意见 */
  auditRemark?: string;
}

/** 批量写操作结果：failed 是逐条业务冲突（文章已被删除等），不算整批失败 */
export interface InfoBatchResult {
  /** 成功条数 */
  success: number;
  /** 失败明细 */
  failed: Array<{ id: string; reason: string }>;
}

// ============================================================
// 公告 / 消息
// ============================================================

/** 公告/消息（对应后端 InfoNoticePO） */
export interface InfoNotice {
  /** 公告ID */
  id: string;
  /** 消息类型：0=系统公告 1=文章审核通知 2=回复通知 */
  type?: string;
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 来源类型 */
  sourceType?: string;
  /** 来源业务ID（如文章ID） */
  sourceId?: string;
  /** 来源用户ID */
  sourceUserId?: string;
  /** 来源用户名称 */
  sourceUserName?: string;
  /** 接收用户ID（空=全员公告） */
  targetUserId?: string;
  /** 接收用户姓名（仅管理端列表下发；全员公告为空） */
  targetUserName?: string;
  /** 跳转链接 */
  url?: string;
  /** 当前用户是否已读：0未读 1已读（全员公告按人已读判定；管理端列表对全员公告不下发） */
  isRead?: string;
  /** 当前用户已读时间 */
  readTime?: string;
  /** 已读人数（仅管理端列表对全员公告下发） */
  readCount?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 公告保存参数（对应后端 InfoNoticePO） */
export interface InfoNoticeSave {
  /** 公告ID */
  id?: string;
  /** 消息类型 */
  type?: string;
  /** 标题 */
  title?: string;
  /** 内容 */
  content?: string;
  /** 来源类型 */
  sourceType?: string;
  /** 来源业务ID */
  sourceId?: string;
  /** 来源用户ID */
  sourceUserId?: string;
  /** 来源用户名称 */
  sourceUserName?: string;
  /** 接收用户ID */
  targetUserId?: string;
  /** 跳转链接 */
  url?: string;
}

// ============================================================
// 专题
// ============================================================

/** 专题（对应后端 InfoSpecialVO） */
export interface InfoSpecial {
  /** 专题ID */
  id: string;
  /** 专题名称 */
  specialName?: string;
  /** 专题分类 */
  topicCategory?: string;
  /** 轮播栏目配置 */
  carouselColumn?: string;
  /** 标题 */
  title?: string;
  /** 主题色 */
  color?: string;
  /** 样式 */
  style?: string;
  /** 字号 */
  fontSize?: string;
  /** 标题背景 */
  titleBackground?: string;
  /** 标题背景色 */
  titleBackgroundColor?: string;
  /** 标题背景图 */
  titleBackgroundImageUrl?: string;
  /** 封面图 */
  coverImageUrl?: string;
  /** LOGO图 */
  logoImageUrl?: string;
  /** 中部配图 */
  middleImageUrl?: string;
  /** 应用场景 */
  application?: string;
  /** 是否展示：0否 1是 */
  isDisplay?: string;
  /** 设置背景 */
  settingBackground?: string;
  /** 设置背景色 */
  settingBackgroundColor?: string;
  /** 设置背景图 */
  settingBackgroundImageUrl?: string;
  /** 关联话题 */
  relatedTopic?: string;
  /** 简介描述 */
  description?: string;
  /** 选栏类型 */
  selectColumnType?: string;
  /** 创建人名称 */
  createName?: string;
  /** 排序号 */
  sort?: number;
  /** 状态：0停用 1启用 */
  status?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 专题保存参数（对应后端 InfoSpecialPO） */
export interface InfoSpecialSave {
  /** 专题ID（编辑时必填） */
  id?: string;
  /** 专题名称（必填） */
  specialName: string;
  /** 专题分类 */
  topicCategory?: string;
  /** 轮播栏目配置 */
  carouselColumn?: string;
  /** 标题 */
  title?: string;
  /** 主题色 */
  color?: string;
  /** 样式 */
  style?: string;
  /** 字号 */
  fontSize?: string;
  /** 标题背景 */
  titleBackground?: string;
  /** 标题背景色 */
  titleBackgroundColor?: string;
  /** 标题背景图 */
  titleBackgroundImageUrl?: string;
  /** 封面图 */
  coverImageUrl?: string;
  /** LOGO图 */
  logoImageUrl?: string;
  /** 中部配图 */
  middleImageUrl?: string;
  /** 应用场景 */
  application?: string;
  /** 是否展示 */
  isDisplay?: string;
  /** 设置背景 */
  settingBackground?: string;
  /** 设置背景色 */
  settingBackgroundColor?: string;
  /** 设置背景图 */
  settingBackgroundImageUrl?: string;
  /** 关联话题 */
  relatedTopic?: string;
  /** 简介描述 */
  description?: string;
  /** 选栏类型 */
  selectColumnType?: string;
  /** 排序号 */
  sort?: number;
  /** 状态：0停用 1启用 */
  status?: string;
}

// ============================================================
// 聚合 / 通用
// ============================================================

/** 分页响应统一结构（后端 Map 组装） */
export interface InfoPageResult<T> {
  /** 当前页数据 */
  list: T[];
  /** 总条数 */
  total: number;
  /** 当前页码 */
  pageNo: number;
  /** 每页条数 */
  pageSize: number;
}

/** 门户首页聚合数据（GET /fe/info-c/home/index） */
export interface InfoHomeIndex {
  /** 轮播文章（4条） */
  bannerList: InfoArticle[];
  /** 热门文章（10条） */
  hotList: InfoArticle[];
  /** 栏目树 */
  columnList: InfoColumn[];
  /** 未读公告数 */
  unreadNotice: number;
}

/** 审核待办统计（GET /fe/info-c/manage/pending-count） */
export interface InfoPendingCount {
  /** 待审核文章数 */
  pendingArticle: number;
}

// ============================================================
// 栏目 / 分类角标
// ============================================================

/** 栏目角标（对齐旧系统 getInfoColumnNum 返回） */
export interface InfoColumnCount {
  /** 栏目ID */
  columnId: string;
  /** 文章总数 */
  counts: number;
  /** 未读数 */
  unRead: number;
}

/** 分类角标（对齐旧系统 getInfoClassNum 返回） */
export interface InfoClassCount {
  /** 分类ID */
  classId: string;
  /** 文章总数 */
  counts: number;
  /** 未读数 */
  unRead: number;
}

// ============================================================
// 文章操作日志 / 阅读明细
// ============================================================

/** 文章操作日志（后端 info_article_log，一次操作一行） */
export interface InfoArticleLog {
  id: string;
  /** publish 新建 / update 编辑 / audit 审核 / delete 删除 */
  operation: string;
  /** 操作人ID */
  operatorId?: string;
  /** 操作人姓名（写入时冗余，改名或注销后仍可读） */
  operatorName?: string;
  /** 操作时间（后端已格式化为 yyyy-MM-dd HH:mm:ss） */
  operateTime?: string;
  /** 审核结果：1 通过 / 2 不通过，仅审核日志有值 */
  auditStatus?: string;
  /** 审核意见原文，仅审核日志有值 */
  auditRemark?: string;
  /** 操作补充说明 */
  detail?: string;
}

/** 文章阅读明细（逐人阅读记录） */
export interface InfoArticleRead {
  /** 阅读人ID */
  userId: string;
  /** 阅读人姓名（用户注销时后端回退为用户ID） */
  userName?: string;
  /** 阅读时间（后端已格式化为 yyyy-MM-dd HH:mm:ss） */
  readTime?: string;
}
