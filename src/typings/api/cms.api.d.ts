/**
 * CMS 内容管理模块类型定义
 */
declare namespace Api {
  namespace Cms {
    /** 文章状态 */
    type PublishStatus = '0' | '1' | '2';

    /** 是否状态 */
    type YesOrNo = '0' | '1';

    /** 审核状态 */
    type AuditStatus = '0' | '1' | '2';

    /** 文章 */
    type Article = {
      /** 文章ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 分类ID */
      categoryId: CommonType.IdType;
      /** 分类名称 */
      categoryName: string;
      /** 文章标题 */
      articleTitle: string;
      /** 外部链接 */
      link: string;
      /** 标题颜色 */
      color: string;
      /** 文章图片 */
      articleImage: string;
      /** 文章关键词 */
      articleKeyword: string;
      /** 文章摘要/导读 */
      articleDescription: string;
      /** 文章内容 */
      articleContent: string;
      /** 来源 */
      copyfrom: string;
      /** 是否允许评论 */
      allowComment: YesOrNo;
      /** 文章类型 */
      articleType: string;
      /** 推荐位 */
      posid: string;
      /** 是否置顶 */
      isTop: YesOrNo;
      /** 是否推荐 */
      isRecommend: YesOrNo;
      /** 是否热门 */
      isHot: YesOrNo;
      /** 权重 */
      weight: number;
      /** 权重过期时间 */
      weightDate: string;
      /** 阅读数 */
      viewCount: number;
      /** 点赞数 */
      likeCount: number;
      /** 评论数 */
      commentCount: number;
      /** 发布时间 */
      publishTime: string;
      /** 发布状态 */
      publishStatus: PublishStatus;
      /** 创建人 */
      createBy: string;
      /** 创建人名称 */
      createByName: string;
      /** 创建时间 */
      createTime: string;
      /** 更新人 */
      updateBy: string;
      /** 更新时间 */
      updateTime: string;
    };

    /** 文章搜索参数 */
    type ArticleSearchParams = {
      siteId: CommonType.IdType;
      categoryId?: CommonType.IdType;
      keyword?: string;
      publishStatus?: PublishStatus;
      isTop?: YesOrNo;
      isRecommend?: YesOrNo;
      isHot?: YesOrNo;
      pageNo: number;
      pageSize: number;
    };

    /** 文章创建参数 */
    type ArticleCreateParams = {
      siteId: CommonType.IdType;
      categoryId: CommonType.IdType;
      articleTitle: string;
      link?: string;
      color?: string;
      articleImage?: string;
      articleKeyword?: string;
      articleDescription?: string;
      articleContent?: string;
      copyfrom?: string;
      allowComment?: YesOrNo;
      articleType?: string;
      posid?: string;
      isTop?: YesOrNo;
      isRecommend?: YesOrNo;
      isHot?: YesOrNo;
      weight?: number;
      weightDate?: string;
    };

    /** 文章更新参数 */
    type ArticleUpdateParams = ArticleCreateParams & {
      id: CommonType.IdType;
      publishStatus?: PublishStatus;
    };

    /** 文章分页列表响应 */
    type ArticleListResponse = {
      records: Article[];
      total: number;
      current: number;
      pages: number;
      size: number;
    };

    /** 分类 */
    type Category = {
      id: CommonType.IdType;
      siteId: CommonType.IdType;
      siteName: string;
      parentId: CommonType.IdType;
      parentName: string;
      parentIds: string;
      categoryName: string;
      categoryCode: string;
      categoryIcon: string;
      categoryDesc: string;
      categoryType: string;
      href: string;
      target: string;
      inMenu: YesOrNo;
      inList: YesOrNo;
      showModes: string;
      allowComment: YesOrNo;
      isAudit: YesOrNo;
      isPublic: YesOrNo;
      sortOrder: number;
      status: Common.EnableStatus;
      createBy: string;
      createTime: string;
      updateBy: string;
      updateTime: string;
      children: Category[];
      articleCount: number;
    };

    /** 分类搜索参数 */
    type CategorySearchParams = {
      siteId: CommonType.IdType;
      keyword?: string;
    };

    /** 分类创建参数 */
    type CategoryCreateParams = {
      siteId: CommonType.IdType;
      parentId?: CommonType.IdType;
      categoryName: string;
      categoryCode?: string;
      categoryIcon?: string;
      categoryDesc?: string;
      categoryType?: string;
      href?: string;
      target?: string;
      inMenu?: YesOrNo;
      inList?: YesOrNo;
      showModes?: string;
      allowComment?: YesOrNo;
      isAudit?: YesOrNo;
      isPublic?: YesOrNo;
      sortOrder?: number;
      weight?: number;
      status?: Common.EnableStatus;
    };

    /** 分类更新参数 */
    type CategoryUpdateParams = CategoryCreateParams & {
      id: CommonType.IdType;
    };

    /** 站点 */
    type Site = {
      id: CommonType.IdType;
      siteName: string;
      siteDomain: string;
      siteLogo: string;
      siteDescription: string;
      keywords: string;
      copyright: string;
      icp: string;
      status: Common.EnableStatus;
      createBy: string;
      createTime: string;
      updateBy: string;
      updateTime: string;
    };

    /** 站点搜索参数 */
    type SiteSearchParams = {
      keyword?: string;
      status?: Common.EnableStatus;
    };

    /** 站点创建参数 */
    type SiteCreateParams = {
      siteName: string;
      siteDomain?: string;
      siteLogo?: string;
      siteDescription?: string;
      keywords?: string;
      copyright?: string;
      icp?: string;
      status?: Common.EnableStatus;
    };

    /** 站点更新参数 */
    type SiteUpdateParams = SiteCreateParams & {
      id: CommonType.IdType;
    };

    /** 留言 */
    type Guestbook = {
      id: CommonType.IdType;
      siteId: CommonType.IdType;
      siteName: string;
      guestbookType: string;
      guestName: string;
      guestEmail: string;
      guestPhone: string;
      guestContent: string;
      workUnit: string;
      guestIp: string;
      isPublic: YesOrNo;
      auditStatus: AuditStatus;
      replyContent: string;
      replyBy: string;
      replyTime: string;
      createTime: string;
    };

    /** 留言搜索参数 */
    type GuestbookSearchParams = {
      siteId: CommonType.IdType;
      guestbookType?: string;
      auditStatus?: AuditStatus;
      pageNo: number;
      pageSize: number;
    };

    /** 留言创建参数 */
    type GuestbookCreateParams = {
      siteId: CommonType.IdType;
      guestbookType?: string;
      guestName: string;
      guestEmail?: string;
      guestPhone?: string;
      guestContent: string;
      workUnit?: string;
      isPublic?: YesOrNo;
    };

    /** 留言回复参数 */
    type GuestbookReplyParams = {
      id: CommonType.IdType;
      replyContent: string;
    };

    /** 留言列表响应 */
    type GuestbookListResponse = {
      list: Guestbook[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    /** 链接 */
    type Link = {
      id: CommonType.IdType;
      siteId: CommonType.IdType;
      siteName: string;
      linkName: string;
      linkUrl: string;
      linkLogo: string;
      linkDescription: string;
      linkTitle: string;
      color: string;
      linkType: string;
      categoryId: CommonType.IdType;
      categoryName: string;
      sortOrder: number;
      weight: number;
      weightDate: string;
      isBlank: YesOrNo;
      isPublished: YesOrNo;
      viewCount: number;
      auditStatus: AuditStatus;
      createBy: string;
      createTime: string;
      updateBy: string;
      updateTime: string;
    };

    /** 链接搜索参数 */
    type LinkSearchParams = {
      siteId: CommonType.IdType;
      linkType?: string;
      pageNo: number;
      pageSize: number;
    };

    /** 链接创建参数 */
    type LinkCreateParams = {
      siteId: CommonType.IdType;
      linkName: string;
      linkUrl: string;
      linkLogo?: string;
      linkDescription?: string;
      linkTitle?: string;
      color?: string;
      linkType?: string;
      categoryId?: CommonType.IdType;
      sortOrder?: number;
      weight?: number;
      weightDate?: string;
      isBlank?: YesOrNo;
      auditStatus?: AuditStatus;
    };

    /** 链接更新参数 */
    type LinkUpdateParams = LinkCreateParams & {
      id: CommonType.IdType;
    };

    /** 链接分页列表响应 */
    type LinkListResponse = {
      list: Link[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    /** 评论 */
    type Comment = {
      id: CommonType.IdType;
      articleId: CommonType.IdType;
      articleTitle: string;
      parentId: CommonType.IdType;
      replyId: CommonType.IdType;
      commentContent: string;
      userId: string;
      userName: string;
      userIp: string;
      isTop: YesOrNo;
      auditStatus: AuditStatus;
      createTime: string;
    };

    /** 评论搜索参数 */
    type CommentSearchParams = {
      articleId?: CommonType.IdType;
      auditStatus?: AuditStatus;
      keyword?: string;
      pageNo: number;
      pageSize: number;
    };

    /** 评论列表响应 */
    type CommentListResponse = {
      list: Comment[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    // ==================== 党员管理 ====================
    /** 党员用户 */
    type PartyMember = {
      /** 用户ID */
      id: CommonType.IdType;
      /** 登录名 */
      loginName: string;
      /** 姓名 */
      name: string;
      /** 头像 */
      photo: string;
      /** 电话 */
      phone: string;
      /** 手机 */
      mobile: string;
      /** 邮箱 */
      email: string;
      /** 所属公司 */
      companyName: string;
      /** 所属公司ID */
      companyId: CommonType.IdType;
      /** 部门 */
      officeName: string;
      /** 部门ID */
      officeId: CommonType.IdType;
      /** 是否党员 */
      isUserPartyMember: YesOrNo;
      /** 创建时间 */
      createTime: string;
    };

    /** 党员搜索参数 */
    type PartyMemberSearchParams = {
      loginName?: string;
      name?: string;
      officeId?: CommonType.IdType;
      isUserPartyMember?: YesOrNo;
      pageNo: number;
      pageSize: number;
    };

    /** 党员列表响应 */
    type PartyMemberListResponse = {
      list: PartyMember[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    /** 部门树节点 */
    type OfficeTreeNode = {
      id: CommonType.IdType;
      name: string;
      parentId: CommonType.IdType | null;
      userCount?: number;
      children?: OfficeTreeNode[];
    };

    // ==================== 人物档案 ====================
    /** 人物档案 */
    type PersonArchive = {
      /** 档案ID */
      id: CommonType.IdType;
      /** 用户ID */
      userId: CommonType.IdType;
      /** 姓名 */
      name: string;
      /** 性别 */
      gender: string;
      /** 出生日期 */
      birthDate: string;
      /** 籍贯 */
      nativePlace: string;
      /** 民族 */
      ethnicity: string;
      /** 毕业院校 */
      graduateSchool: string;
      /** 学历 */
      education: string;
      /** 学位 */
      degree: string;
      /** 职务 */
      position: string;
      /** 职称 */
      title: string;
      /** 联系电话 */
      phone: string;
      /** 邮箱 */
      email: string;
      /** 入团时间 */
      partyJoinDate: string;
      /** 转正时间 */
      partyRegularDate: string;
      /** 所在支部 */
      partyBranch: string;
      /** 个人简介 */
      introduction: string;
      /** 头像 */
      photo: string;
      /** 收藏数 */
      favoriteCount: number;
      /** 点赞数 */
      likeCount: number;
      /** 分享数 */
      shareCount: number;
      /** 创建时间 */
      createTime: string;
    };

    /** 人物履历 */
    type PersonResume = {
      id: CommonType.IdType;
      archiveId: CommonType.IdType;
      /** 时间段 */
      period: string;
      /** 内容 */
      content: string;
      /** 类型 */
      type: string;
      /** 排序 */
      sortOrder: number;
    };

    /** 档案详情响应 */
    type ArchiveDetailResponse = PartyMember & {
      archive: PersonArchive;
      resumeList: PersonResume[];
    };

    // ==================== 轮播图管理 ====================
    /** 轮播图 */
    type Carousel = {
      /** 轮播图ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 轮播图标题 */
      title: string;
      /** 轮播图片 */
      imageUrl: string;
      /** 跳转链接 */
      linkUrl: string;
      /** 跳转类型 */
      linkType: string;
      /** 摘要 */
      description: string;
      /** 开始时间 */
      startTime: string;
      /** 结束时间 */
      endTime: string;
      /** 排序 */
      sortOrder: number;
      /** 是否启用 */
      isEnabled: YesOrNo;
      /** 点击次数 */
      clickCount: number;
      /** 创建时间 */
      createTime: string;
    };

    /** 轮播图搜索参数 */
    type CarouselSearchParams = {
      siteId: CommonType.IdType;
      keyword?: string;
      isEnabled?: YesOrNo;
      pageNo: number;
      pageSize: number;
    };

    /** 轮播图创建参数 */
    type CarouselCreateParams = {
      siteId: CommonType.IdType;
      title: string;
      imageUrl: string;
      linkUrl?: string;
      linkType?: string;
      description?: string;
      startTime?: string;
      endTime?: string;
      sortOrder?: number;
      isEnabled?: YesOrNo;
    };

    /** 轮播图更新参数 */
    type CarouselUpdateParams = CarouselCreateParams & {
      id: CommonType.IdType;
    };

    /** 轮播图列表响应 */
    type CarouselListResponse = {
      list: Carousel[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    // ==================== 友链管理 ====================
    /** 友链 */
    type FriendshipLink = {
      /** 友链ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 友链名称 */
      linkName: string;
      /** 友链地址 */
      linkUrl: string;
      /** 友链Logo */
      linkLogo: string;
      /** 友链摘要 */
      description: string;
      /** 联系人 */
      contact: string;
      /** 联系人邮箱 */
      email: string;
      /** 联系人电话 */
      phone: string;
      /** 排序 */
      sortOrder: number;
      /** 是否发布 */
      isPublished: YesOrNo;
      /** 审核状态 */
      auditStatus: AuditStatus;
      /** 创建时间 */
      createTime: string;
    };

    /** 友链搜索参数 */
    type FriendshipLinkSearchParams = {
      siteId: CommonType.IdType;
      keyword?: string;
      auditStatus?: AuditStatus;
      pageNo: number;
      pageSize: number;
    };

    /** 友链创建参数 */
    type FriendshipLinkCreateParams = {
      siteId: CommonType.IdType;
      linkName: string;
      linkUrl: string;
      linkLogo?: string;
      description?: string;
      contact?: string;
      email?: string;
      phone?: string;
      sortOrder?: number;
      auditStatus?: AuditStatus;
    };

    /** 友链更新参数 */
    type FriendshipLinkUpdateParams = FriendshipLinkCreateParams & {
      id: CommonType.IdType;
    };

    /** 友链列表响应 */
    type FriendshipLinkListResponse = {
      list: FriendshipLink[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    // ==================== 合作伙伴管理 ====================
    /** 合作伙伴 */
    type Partner = {
      /** 合作伙伴ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 合作伙伴名称 */
      name: string;
      /** 合作伙伴Logo */
      logo: string;
      /** 合作类型 */
      partnerType: string;
      /** 合作伙伴网站 */
      website: string;
      /** 合作伙伴简介 */
      description: string;
      /** 联系人 */
      contact: string;
      /** 联系人电话 */
      phone: string;
      /** 合作开始日期 */
      startDate: string;
      /** 合作结束日期 */
      endDate: string;
      /** 排序 */
      sortOrder: number;
      /** 是否启用 */
      isEnabled: YesOrNo;
      /** 创建时间 */
      createTime: string;
    };

    /** 合作伙伴搜索参数 */
    type PartnerSearchParams = {
      siteId: CommonType.IdType;
      keyword?: string;
      partnerType?: string;
      isEnabled?: YesOrNo;
      pageNo: number;
      pageSize: number;
    };

    /** 合作伙伴创建参数 */
    type PartnerCreateParams = {
      siteId: CommonType.IdType;
      name: string;
      logo?: string;
      partnerType?: string;
      website?: string;
      description?: string;
      contact?: string;
      phone?: string;
      startDate?: string;
      endDate?: string;
      sortOrder?: number;
      isEnabled?: YesOrNo;
    };

    /** 合作伙伴更新参数 */
    type PartnerUpdateParams = PartnerCreateParams & {
      id: CommonType.IdType;
    };

    /** 合作伙伴列表响应 */
    type PartnerListResponse = {
      list: Partner[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    // ==================== 留言管理 ====================
    /** 留言 */
    type Message = {
      /** 留言ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 留言类型 */
      messageType: string;
      /** 留言标题 */
      title: string;
      /** 留言人 */
      name: string;
      /** 留言人邮箱 */
      email: string;
      /** 留言人电话 */
      phone: string;
      /** 留言内容 */
      content: string;
      /** IP地址 */
      ip: string;
      /** 是否公开 */
      isPublic: YesOrNo;
      /** 审核状态 */
      auditStatus: AuditStatus;
      /** 回复内容 */
      replyContent: string;
      /** 回复人 */
      replyBy: string;
      /** 回复时间 */
      replyTime: string;
      /** 创建时间 */
      createTime: string;
    };

    /** 留言搜索参数 */
    type MessageSearchParams = {
      siteId: CommonType.IdType;
      messageType?: string;
      keyword?: string;
      auditStatus?: AuditStatus;
      pageNo: number;
      pageSize: number;
    };

    /** 留言创建参数 */
    type MessageCreateParams = {
      siteId: CommonType.IdType;
      messageType?: string;
      title?: string;
      name: string;
      email?: string;
      phone?: string;
      content: string;
      isPublic?: YesOrNo;
    };

    /** 留言回复参数 */
    type MessageReplyParams = {
      id: CommonType.IdType;
      replyContent: string;
    };

    /** 留言列表响应 */
    type MessageListResponse = {
      list: Message[];
      total: number;
      pageNo: number;
      pageSize: number;
    };

    // ==================== SEO配置 ====================
    /** SEO配置 */
    type SeoConfig = {
      /** 配置ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 页面键名 */
      pageKey: string;
      /** 页面标题 */
      pageTitle: string;
      /** SEO标题 */
      seoTitle: string;
      /** SEO关键词 */
      seoKeywords: string;
      /** SEO描述 */
      seoDescription: string;
      /** 额外Meta标签 */
      extraMeta: string;
      /** 是否启用 */
      isEnabled: YesOrNo;
      /** 创建时间 */
      createTime: string;
      /** 更新时间 */
      updateTime: string;
    };

    /** SEO配置搜索参数 */
    type SeoConfigSearchParams = {
      siteId: CommonType.IdType;
      pageKey?: string;
      keyword?: string;
    };

    /** SEO配置创建参数 */
    type SeoConfigCreateParams = {
      siteId: CommonType.IdType;
      pageKey: string;
      pageTitle: string;
      seoTitle?: string;
      seoKeywords?: string;
      seoDescription?: string;
      extraMeta?: string;
      isEnabled?: YesOrNo;
    };

    /** SEO配置更新参数 */
    type SeoConfigUpdateParams = SeoConfigCreateParams & {
      id: CommonType.IdType;
    };

    // ==================== 域名配置 ====================
    /** 域名配置 */
    type DomainConfig = {
      /** 配置ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 主域名 */
      primaryDomain: string;
      /** 域名类型 */
      domainType: string;
      /** 域名状态 */
      status: string;
      /** 备案号 */
      beianNo: string;
      /** SSL证书 */
      sslCert: string;
      /** SSL密钥 */
      sslKey: string;
      /** 有效期至 */
      expireDate: string;
      /** 是否默认 */
      isDefault: YesOrNo;
      /** 创建时间 */
      createTime: string;
    };

    /** 域名配置搜索参数 */
    type DomainConfigSearchParams = {
      siteId: CommonType.IdType;
      keyword?: string;
      domainType?: string;
    };

    /** 域名配置创建参数 */
    type DomainConfigCreateParams = {
      siteId: CommonType.IdType;
      primaryDomain: string;
      domainType?: string;
      beianNo?: string;
      sslCert?: string;
      sslKey?: string;
      expireDate?: string;
      isDefault?: YesOrNo;
    };

    /** 域名配置更新参数 */
    type DomainConfigUpdateParams = DomainConfigCreateParams & {
      id: CommonType.IdType;
      status?: string;
    };

    // ==================== 备案号管理 ====================
    /** 备案号配置 */
    type BeianConfig = {
      /** 配置ID */
      id: CommonType.IdType;
      /** 站点ID */
      siteId: CommonType.IdType;
      /** 站点名称 */
      siteName: string;
      /** 备案号 */
      beianNo: string;
      /** 备案链接 */
      beianUrl: string;
      /** 备案平台 */
      platform: string;
      /** 主体名称 */
      subjectName: string;
      /** 网站名称 */
      websiteName: string;
      /** 是否显示 */
      isVisible: YesOrNo;
      /** 审核状态 */
      auditStatus: AuditStatus;
      /** 创建时间 */
      createTime: string;
    };

    /** 备案号搜索参数 */
    type BeianConfigSearchParams = {
      siteId: CommonType.IdType;
      keyword?: string;
    };

    /** 备案号创建参数 */
    type BeianConfigCreateParams = {
      siteId: CommonType.IdType;
      beianNo: string;
      beianUrl?: string;
      platform?: string;
      subjectName?: string;
      websiteName?: string;
      isVisible?: YesOrNo;
    };

    /** 备案号更新参数 */
    type BeianConfigUpdateParams = BeianConfigCreateParams & {
      id: CommonType.IdType;
    };
  }
}
