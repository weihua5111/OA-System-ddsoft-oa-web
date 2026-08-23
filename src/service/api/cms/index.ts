import { request } from '@/service/request';

/**
 * CMS 文章 API
 */
// ==================== 文章管理 ====================
/** 获取文章分页列表 */
export function fetchGetArticlePage(params: Api.Cms.ArticleSearchParams) {
  return request<Api.Cms.ArticleListResponse>({
    url: '/cms/article/list',
    method: 'get',
    params
  });
}

/** 获取文章详情 */
export function fetchGetArticleDetail(id: CommonType.IdType) {
  return request<Api.Cms.Article>({
    url: `/cms/article/${id}`,
    method: 'get'
  });
}

/** 获取热门文章 */
export function fetchGetHotArticles(siteId: CommonType.IdType, limit = 10) {
  return request<Api.Cms.Article[]>({
    url: `/cms/article/hot/${siteId}`,
    method: 'get',
    params: { limit }
  });
}

/** 发布文章（新增） */
export function fetchPublishArticle(data: Api.Cms.ArticleCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/article',
    method: 'post',
    data
  });
}

/** 更新文章 */
export function fetchUpdateArticle(data: Api.Cms.ArticleUpdateParams) {
  return request<boolean>({
    url: '/cms/article',
    method: 'put',
    data
  });
}

/** 删除文章 */
export function fetchDeleteArticle(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/article/${id}`,
    method: 'delete'
  });
}

/** 点赞文章 */
export function fetchLikeArticle(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/article/${id}/like`,
    method: 'post'
  });
}

/** 撤回文章 */
export function fetchWithdrawArticle(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/article/${id}/withdraw`,
    method: 'post'
  });
}

/** 批量删除文章 */
export function fetchBatchDeleteArticle(ids: CommonType.IdType[]) {
  return request<number>({
    url: '/cms/article/batch/delete',
    method: 'post',
    data: ids
  });
}

/** 批量发布文章 */
export function fetchBatchPublishArticle(ids: CommonType.IdType[]) {
  return request<number>({
    url: '/cms/article/batch/publish',
    method: 'post',
    data: ids
  });
}

/**
 * CMS 分类 API
 */
// ==================== 分类管理 ====================
/** 获取分类树 */
export function fetchGetCategoryTree(params?: { siteId?: CommonType.IdType; module?: string }) {
  return request<Api.Cms.Category[]>({
    url: '/cms/category/tree',
    method: 'get',
    params
  });
}

/** 获取分类详情 */
export function fetchGetCategoryDetail(id: CommonType.IdType) {
  return request<Api.Cms.Category>({
    url: `/cms/category/${id}`,
    method: 'get'
  });
}

/** 创建分类 */
export function fetchCreateCategory(data: Api.Cms.CategoryCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/category',
    method: 'post',
    data
  });
}

/** 更新分类 */
export function fetchUpdateCategory(data: Api.Cms.CategoryUpdateParams) {
  return request<boolean>({
    url: '/cms/category',
    method: 'put',
    data
  });
}

/** 删除分类 */
export function fetchDeleteCategory(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/category/${id}`,
    method: 'delete'
  });
}

/**
 * CMS 站点 API
 */
// ==================== 站点管理 ====================
/** 获取站点列表 */
export function fetchGetSiteList() {
  return request<Api.Cms.Site[]>({
    url: '/cms/site/list',
    method: 'get'
  });
}

/** 获取站点详情 */
export function fetchGetSiteDetail(id: CommonType.IdType) {
  return request<Api.Cms.Site>({
    url: `/cms/site/${id}`,
    method: 'get'
  });
}

/** 创建站点 */
export function fetchCreateSite(data: Api.Cms.SiteCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/site',
    method: 'post',
    data
  });
}

/** 更新站点 */
export function fetchUpdateSite(data: Api.Cms.SiteUpdateParams) {
  return request<boolean>({
    url: '/cms/site',
    method: 'put',
    data
  });
}

/** 删除站点 */
export function fetchDeleteSite(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/site/${id}`,
    method: 'delete'
  });
}

/**
 * CMS 留言 API
 */
// ==================== 留言板管理 =====================
/** 获取留言分页列表 */
export function fetchGetGuestbookPage(params: Api.Cms.GuestbookSearchParams) {
  return request<Api.Cms.GuestbookListResponse>({
    url: '/cms/guestbook/list',
    method: 'get',
    params
  });
}

/** 提交留言 */
export function fetchSubmitGuestbook(data: Api.Cms.GuestbookCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/guestbook/submit',
    method: 'post',
    data
  });
}

/** 回复留言 */
export function fetchReplyGuestbook(data: Api.Cms.GuestbookReplyParams) {
  return request<boolean>({
    url: '/cms/guestbook/reply',
    method: 'post',
    data
  });
}

/** 审核留言 */
export function fetchAuditGuestbook(id: CommonType.IdType, auditStatus: Api.Cms.AuditStatus) {
  return request<boolean>({
    url: '/cms/guestbook/audit',
    method: 'post',
    params: { id, auditStatus }
  });
}

/**
 * CMS 链接 API
 */
// ==================== 链接管理 ====================
/** 获取链接分页列表 */
export function fetchGetLinkPage(params: Api.Cms.LinkSearchParams) {
  return request<Api.Cms.LinkListResponse>({
    url: '/cms/link/list',
    method: 'get',
    params
  });
}

/** 创建链接 */
export function fetchCreateLink(data: Api.Cms.LinkCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/link/create',
    method: 'post',
    data
  });
}

/** 更新链接 */
export function fetchUpdateLink(data: Api.Cms.LinkUpdateParams) {
  return request<boolean>({
    url: '/cms/link/update',
    method: 'post',
    data
  });
}

/** 删除链接 */
export function fetchDeleteLink(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/link/delete/${id}`,
    method: 'post'
  });
}

/** 切换链接发布状态 */
export function fetchToggleLinkPublish(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/link/togglePublish/${id}`,
    method: 'post'
  });
}

/**
 * CMS 评论 API
 */
// ==================== 评论管理 ====================
/** 获取评论分页列表 */
export function fetchGetCommentPage(params: Api.Cms.CommentSearchParams) {
  return request<Api.Cms.CommentListResponse>({
    url: '/cms/comment/list',
    method: 'get',
    params
  });
}

/** 审核评论 */
export function fetchAuditComment(commentId: CommonType.IdType, auditStatus: Api.Cms.AuditStatus) {
  return request<boolean>({
    url: '/cms/comment/audit',
    method: 'post',
    params: { commentId, auditStatus }
  });
}

/** 批量审核评论 */
export function fetchBatchAuditComment(ids: CommonType.IdType[], auditStatus: Api.Cms.AuditStatus) {
  return request<number>({
    url: '/cms/comment/batch/audit',
    method: 'post',
    data: { ids, auditStatus }
  });
}

/** 删除评论 */
export function fetchDeleteComment(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/comment/delete/${id}`,
    method: 'post'
  });
}

// ==================== 党员管理 ====================
/** 获取党员分页列表 */
export function fetchGetPartyMemberPage(params: Api.Cms.PartyMemberSearchParams) {
  return request<Api.Cms.PartyMemberListResponse>({
    url: '/cms/partyMember/page',
    method: 'get',
    params
  });
}

/** 获取党员详情 */
export function fetchGetPartyMemberDetail(id: CommonType.IdType) {
  return request<Api.Cms.PartyMember>({
    url: `/cms/partyMember/detail/${id}`,
    method: 'get'
  });
}

/** 获取部门党员树 */
export function fetchGetOfficePartyTree(params?: { isAll?: boolean }) {
  return request<Api.Cms.OfficeTreeNode[]>({
    url: '/cms/partyMember/officeTree',
    method: 'get',
    params
  });
}

// ==================== 人物档案 ====================
/** 获取档案详情 */
export function fetchGetArchiveDetail(id: CommonType.IdType) {
  return request<Api.Cms.ArchiveDetailResponse>({
    url: `/cms/partyMember/archive/${id}`,
    method: 'get'
  });
}

/** 获取人物档案列表 */
export function fetchGetArchiveList(params?: { keyword?: string; pageNo?: number; pageSize?: number }) {
  return request<Api.Cms.PartyMemberListResponse>({
    url: '/cms/partyMember/archive/list',
    method: 'get',
    params
  });
}

// ==================== 轮播图管理 =====================
/** 获取轮播图分页列表 */
export function fetchGetCarouselPage(params: Api.Cms.CarouselSearchParams) {
  return request<Api.Cms.CarouselListResponse>({
    url: '/cms/carousel/list',
    method: 'get',
    params
  });
}

/** 获取轮播图详情 */
export function fetchGetCarouselDetail(id: CommonType.IdType) {
  return request<Api.Cms.Carousel>({
    url: `/cms/carousel/detail/${id}`,
    method: 'get'
  });
}

/** 创建轮播图 */
export function fetchCreateCarousel(data: Api.Cms.CarouselCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/carousel/create',
    method: 'post',
    data
  });
}

/** 更新轮播图 */
export function fetchUpdateCarousel(data: Api.Cms.CarouselUpdateParams) {
  return request<boolean>({
    url: '/cms/carousel/update',
    method: 'post',
    data
  });
}

/** 删除轮播图 */
export function fetchDeleteCarousel(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/carousel/delete/${id}`,
    method: 'post'
  });
}

/** 切换轮播图启用状态 */
export function fetchToggleCarouselEnabled(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/carousel/toggleEnabled/${id}`,
    method: 'post'
  });
}

// ==================== 友链管理 ====================
/** 获取友链分页列表 */
export function fetchGetFriendshipLinkPage(params: Api.Cms.FriendshipLinkSearchParams) {
  return request<Api.Cms.FriendshipLinkListResponse>({
    url: '/cms/friendshipLink/list',
    method: 'get',
    params
  });
}

/** 获取友链详情 */
export function fetchGetFriendshipLinkDetail(id: CommonType.IdType) {
  return request<Api.Cms.FriendshipLink>({
    url: `/cms/friendshipLink/detail/${id}`,
    method: 'get'
  });
}

/** 创建友链 */
export function fetchCreateFriendshipLink(data: Api.Cms.FriendshipLinkCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/friendshipLink/create',
    method: 'post',
    data
  });
}

/** 更新友链 */
export function fetchUpdateFriendshipLink(data: Api.Cms.FriendshipLinkUpdateParams) {
  return request<boolean>({
    url: '/cms/friendshipLink/update',
    method: 'post',
    data
  });
}

/** 删除友链 */
export function fetchDeleteFriendshipLink(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/friendshipLink/delete/${id}`,
    method: 'post'
  });
}

/** 审核友链 */
export function fetchAuditFriendshipLink(id: CommonType.IdType, auditStatus: Api.Cms.AuditStatus) {
  return request<boolean>({
    url: '/cms/friendshipLink/audit',
    method: 'post',
    params: { id, auditStatus }
  });
}

/** 切换友链发布状态 */
export function fetchToggleFriendshipLinkPublish(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/friendshipLink/togglePublish/${id}`,
    method: 'post'
  });
}

// ==================== 合作伙伴管理 ====================
/** 获取合作伙伴分页列表 */
export function fetchGetPartnerPage(params: Api.Cms.PartnerSearchParams) {
  return request<Api.Cms.PartnerListResponse>({
    url: '/cms/partner/list',
    method: 'get',
    params
  });
}

/** 获取合作伙伴详情 */
export function fetchGetPartnerDetail(id: CommonType.IdType) {
  return request<Api.Cms.Partner>({
    url: `/cms/partner/detail/${id}`,
    method: 'get'
  });
}

/** 创建合作伙伴 */
export function fetchCreatePartner(data: Api.Cms.PartnerCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/partner/create',
    method: 'post',
    data
  });
}

/** 更新合作伙伴 */
export function fetchUpdatePartner(data: Api.Cms.PartnerUpdateParams) {
  return request<boolean>({
    url: '/cms/partner/update',
    method: 'post',
    data
  });
}

/** 删除合作伙伴 */
export function fetchDeletePartner(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/partner/delete/${id}`,
    method: 'post'
  });
}

/** 切换合作伙伴启用状态 */
export function fetchTogglePartnerEnabled(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/partner/toggleEnabled/${id}`,
    method: 'post'
  });
}

// ==================== 留言管理 ====================
/** 获取留言分页列表 */
export function fetchGetMessagePage(params: Api.Cms.MessageSearchParams) {
  return request<Api.Cms.MessageListResponse>({
    url: '/cms/message/list',
    method: 'get',
    params
  });
}

/** 获取留言详情 */
export function fetchGetMessageDetail(id: CommonType.IdType) {
  return request<Api.Cms.Message>({
    url: `/cms/message/detail/${id}`,
    method: 'get'
  });
}

/** 创建留言 */
export function fetchCreateMessage(data: Api.Cms.MessageCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/message/create',
    method: 'post',
    data
  });
}

/** 回复留言 */
export function fetchReplyMessage(data: Api.Cms.MessageReplyParams) {
  return request<boolean>({
    url: '/cms/message/reply',
    method: 'post',
    data
  });
}

/** 删除留言 */
export function fetchDeleteMessage(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/message/delete/${id}`,
    method: 'post'
  });
}

/** 审核留言 */
export function fetchAuditMessage(id: CommonType.IdType, auditStatus: Api.Cms.AuditStatus) {
  return request<boolean>({
    url: '/cms/message/audit',
    method: 'post',
    params: { id, auditStatus }
  });
}

/** 批量审核留言 */
export function fetchBatchAuditMessage(ids: CommonType.IdType[], auditStatus: Api.Cms.AuditStatus) {
  return request<number>({
    url: '/cms/message/batch/audit',
    method: 'post',
    data: { ids, auditStatus }
  });
}

// ==================== SEO配置 ====================
/** 获取SEO配置列表 */
export function fetchGetSeoConfigList(params: Api.Cms.SeoConfigSearchParams) {
  return request<Api.Cms.SeoConfig[]>({
    url: '/cms/seo/list',
    method: 'get',
    params
  });
}

/** 获取SEO配置详情 */
export function fetchGetSeoConfigDetail(id: CommonType.IdType) {
  return request<Api.Cms.SeoConfig>({
    url: `/cms/seo/detail/${id}`,
    method: 'get'
  });
}

/** 创建SEO配置 */
export function fetchCreateSeoConfig(data: Api.Cms.SeoConfigCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/seo/create',
    method: 'post',
    data
  });
}

/** 更新SEO配置 */
export function fetchUpdateSeoConfig(data: Api.Cms.SeoConfigUpdateParams) {
  return request<boolean>({
    url: '/cms/seo/update',
    method: 'post',
    data
  });
}

/** 删除SEO配置 */
export function fetchDeleteSeoConfig(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/seo/delete/${id}`,
    method: 'post'
  });
}

/** 批量更新SEO配置 */
export function fetchBatchUpdateSeoConfig(dataList: Api.Cms.SeoConfigUpdateParams[]) {
  return request<boolean>({
    url: '/cms/seo/batch/update',
    method: 'post',
    data: dataList
  });
}

// ==================== 域名配置 ====================
/** 获取域名配置列表 */
export function fetchGetDomainConfigList(params?: Api.Cms.DomainConfigSearchParams) {
  return request<Api.Cms.DomainConfig[]>({
    url: '/cms/domain/list',
    method: 'get',
    params
  });
}

/** 获取域名配置详情 */
export function fetchGetDomainConfigDetail(id: CommonType.IdType) {
  return request<Api.Cms.DomainConfig>({
    url: `/cms/domain/detail/${id}`,
    method: 'get'
  });
}

/** 创建域名配置 */
export function fetchCreateDomainConfig(data: Api.Cms.DomainConfigCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/domain/create',
    method: 'post',
    data
  });
}

/** 更新域名配置 */
export function fetchUpdateDomainConfig(data: Api.Cms.DomainConfigUpdateParams) {
  return request<boolean>({
    url: '/cms/domain/update',
    method: 'post',
    data
  });
}

/** 删除域名配置 */
export function fetchDeleteDomainConfig(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/domain/delete/${id}`,
    method: 'post'
  });
}

/** 验证域名 */
export function fetchVerifyDomain(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/domain/verify/${id}`,
    method: 'post'
  });
}

// ==================== 备案号管理 =====================
/** 获取备案号配置列表 */
export function fetchGetBeianConfigList(params?: Api.Cms.BeianConfigSearchParams) {
  return request<Api.Cms.BeianConfig[]>({
    url: '/cms/beian/list',
    method: 'get',
    params
  });
}

/** 获取备案号配置详情 */
export function fetchGetBeianConfigDetail(id: CommonType.IdType) {
  return request<Api.Cms.BeianConfig>({
    url: `/cms/beian/detail/${id}`,
    method: 'get'
  });
}

/** 创建备案号配置 */
export function fetchCreateBeianConfig(data: Api.Cms.BeianConfigCreateParams) {
  return request<CommonType.IdType>({
    url: '/cms/beian/create',
    method: 'post',
    data
  });
}

/** 更新备案号配置 */
export function fetchUpdateBeianConfig(data: Api.Cms.BeianConfigUpdateParams) {
  return request<boolean>({
    url: '/cms/beian/update',
    method: 'post',
    data
  });
}

/** 删除备案号配置 */
export function fetchDeleteBeianConfig(id: CommonType.IdType) {
  return request<boolean>({
    url: `/cms/beian/delete/${id}`,
    method: 'post'
  });
}
