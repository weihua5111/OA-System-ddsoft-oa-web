/**
 * CMS 内容管理 API 测试
 * @description 测试 cms/index.ts 中的所有 API 方法
 */
import axios from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import {
  fetchAuditComment,
  fetchAuditFriendshipLink,
  fetchAuditGuestbook,
  fetchAuditMessage,
  fetchBatchAuditComment,
  fetchBatchAuditMessage,
  fetchBatchDeleteArticle,
  fetchBatchUpdateArticleStatus,
  fetchBatchUpdateCategorySort,
  fetchBatchUpdateSeoConfig,
  fetchCreateBeianConfig,
  fetchCreateCarousel,
  fetchCreateCategory,
  fetchCreateDomainConfig,
  fetchCreateFriendshipLink,
  fetchCreateLink,
  fetchCreateMessage,
  fetchCreatePartner,
  fetchCreateSeoConfig,
  fetchCreateSite,
  fetchDeleteArticle,
  fetchDeleteBeianConfig,
  fetchDeleteCarousel,
  fetchDeleteCategory,
  fetchDeleteComment,
  fetchDeleteDomainConfig,
  fetchDeleteFriendshipLink,
  fetchDeleteLink,
  fetchDeleteMessage,
  fetchDeletePartner,
  fetchDeleteSeoConfig,
  fetchDeleteSite,
  fetchGetArchiveDetail,
  fetchGetArchiveList,
  fetchGetArticleDetail,
  fetchGetArticlePage,
  fetchGetBeianConfigDetail,
  fetchGetBeianConfigList,
  fetchGetCarouselDetail,
  fetchGetCarouselPage,
  fetchGetCategoryDetail,
  fetchGetCategoryTree,
  fetchGetCommentPage,
  fetchGetDomainConfigDetail,
  fetchGetDomainConfigList,
  fetchGetFriendshipLinkDetail,
  fetchGetFriendshipLinkPage,
  fetchGetGuestbookPage,
  fetchGetHotArticles,
  fetchGetLinkPage,
  fetchGetMessageDetail,
  fetchGetMessagePage,
  fetchGetOfficePartyTree,
  fetchGetPartnerDetail,
  fetchGetPartnerPage,
  fetchGetPartyMemberDetail,
  fetchGetPartyMemberPage,
  fetchGetSeoConfigDetail,
  fetchGetSeoConfigList,
  fetchGetSiteDetail,
  fetchGetSiteList,
  fetchLikeArticle,
  fetchPublishArticle,
  fetchReplyGuestbook,
  fetchReplyMessage,
  fetchSubmitGuestbook,
  fetchToggleCarouselEnabled,
  fetchToggleFriendshipLinkPublish,
  fetchToggleLinkPublish,
  fetchTogglePartnerEnabled,
  fetchUpdateArticle,
  fetchUpdateBeianConfig,
  fetchUpdateCarousel,
  fetchUpdateCategory,
  fetchUpdateDomainConfig,
  fetchUpdateFriendshipLink,
  fetchUpdateLink,
  fetchUpdatePartner,
  fetchUpdateSeoConfig,
  fetchUpdateSite,
  fetchVerifyDomain
} from '@/service/api/cms';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('文章管理', () => {
  describe('fetchGetArticlePage - 获取文章分页列表', () => {
    it('should return article page', async () => {
      const mockData = { rows: [{ id: 1, title: '文章1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/article/list`).reply(200, mockData);

      const result = await fetchGetArticlePage({ siteId: 1 });
      expect(result.data.rows).toHaveLength(1);
    });

    it('should handle empty result', async () => {
      mock.onGet(`${BASE_URL}/cms/article/list`).reply(200, { rows: [], total: 0 });

      const result = await fetchGetArticlePage({ siteId: 1 });
      expect(result.data.rows).toHaveLength(0);
    });
  });

  describe('fetchGetArticleDetail - 获取文章详情', () => {
    it('should return article detail', async () => {
      const mockData = { id: 1, title: '文章详情', content: '正文' };
      mock.onGet(`${BASE_URL}/cms/article/detail/1`).reply(200, mockData);

      const result = await fetchGetArticleDetail(1);
      expect(result.data.title).toBe('文章详情');
    });
  });

  describe('fetchGetHotArticles - 获取热门文章', () => {
    it('should return hot articles', async () => {
      const mockData = [
        { id: 1, title: '热门1' },
        { id: 2, title: '热门2' }
      ];
      mock.onGet(`${BASE_URL}/cms/article/hot/1`).reply(200, mockData);

      const result = await fetchGetHotArticles(1, 10);
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchPublishArticle - 发布文章', () => {
    it('should publish article successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/article/publish`).reply(200, 123);

      const result = await fetchPublishArticle({ title: '新文章', content: '' });
      expect(result.data).toBe(123);
    });
  });

  describe('fetchUpdateArticle - 更新文章', () => {
    it('should update article successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/article/update`).reply(200, true);

      const result = await fetchUpdateArticle({ id: 1, title: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteArticle - 删除文章', () => {
    it('should delete article successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/article/delete/1`).reply(200, true);

      const result = await fetchDeleteArticle(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchLikeArticle - 点赞文章', () => {
    it('should like article successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/article/like/1`).reply(200, true);

      const result = await fetchLikeArticle(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchUpdateArticleStatus - 批量更新状态', () => {
    it('should batch update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/article/batch/updateStatus`).reply(200, 5);

      const result = await fetchBatchUpdateArticleStatus([1, 2, 3], 'published');
      expect(result.data).toBe(5);
    });
  });

  describe('fetchBatchDeleteArticle - 批量删除', () => {
    it('should batch delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/article/batch/delete`).reply(200, 3);

      const result = await fetchBatchDeleteArticle([1, 2, 3]);
      expect(result.data).toBe(3);
    });
  });
});

describe('分类管理', () => {
  describe('fetchGetCategoryTree - 获取分类树', () => {
    it('should return category tree', async () => {
      const mockData = [{ id: 1, name: '分类1', children: [{ id: 2, name: '子分类' }] }];
      mock.onGet(`${BASE_URL}/cms/category/tree`).reply(200, mockData);

      const result = await fetchGetCategoryTree(1);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetCategoryDetail - 获取分类详情', () => {
    it('should return category detail', async () => {
      const mockData = { id: 1, name: '分类详情' };
      mock.onGet(`${BASE_URL}/cms/category/detail/1`).reply(200, mockData);

      const result = await fetchGetCategoryDetail(1);
      expect(result.data.name).toBe('分类详情');
    });
  });

  describe('fetchCreateCategory - 创建分类', () => {
    it('should create category successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/category/create`).reply(200, 10);

      const result = await fetchCreateCategory({ name: '新分类', siteId: 1 });
      expect(result.data).toBe(10);
    });
  });

  describe('fetchUpdateCategory - 更新分类', () => {
    it('should update category successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/category/update`).reply(200, true);

      const result = await fetchUpdateCategory({ id: 1, name: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteCategory - 删除分类', () => {
    it('should delete category successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/category/delete/1`).reply(200, true);

      const result = await fetchDeleteCategory(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchUpdateCategorySort - 批量更新排序', () => {
    it('should batch update sort successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/category/batch/sort`).reply(200, 5);

      const result = await fetchBatchUpdateCategorySort({ 1: 1, 2: 2, 3: 3 });
      expect(result.data).toBe(5);
    });
  });
});

describe('站点管理', () => {
  describe('fetchGetSiteList - 获取站点列表', () => {
    it('should return site list', async () => {
      const mockData = [
        { id: 1, name: '站点1' },
        { id: 2, name: '站点2' }
      ];
      mock.onGet(`${BASE_URL}/cms/site/list`).reply(200, mockData);

      const result = await fetchGetSiteList();
      expect(result.data).toHaveLength(2);
    });
  });

  describe('fetchGetSiteDetail - 获取站点详情', () => {
    it('should return site detail', async () => {
      const mockData = { id: 1, name: '站点详情', domain: 'example.com' };
      mock.onGet(`${BASE_URL}/cms/site/detail/1`).reply(200, mockData);

      const result = await fetchGetSiteDetail(1);
      expect(result.data.domain).toBe('example.com');
    });
  });

  describe('fetchCreateSite - 创建站点', () => {
    it('should create site successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/site/create`).reply(200, 100);

      const result = await fetchCreateSite({ name: '新站点', domain: 'new.com' });
      expect(result.data).toBe(100);
    });
  });

  describe('fetchUpdateSite - 更新站点', () => {
    it('should update site successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/site/update`).reply(200, true);

      const result = await fetchUpdateSite({ id: 1, name: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteSite - 删除站点', () => {
    it('should delete site successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/site/delete/1`).reply(200, true);

      const result = await fetchDeleteSite(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('留言板管理', () => {
  describe('fetchGetGuestbookPage - 获取留言分页列表', () => {
    it('should return guestbook page', async () => {
      const mockData = { rows: [{ id: 1, content: '留言1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/guestbook/list`).reply(200, mockData);

      const result = await fetchGetGuestbookPage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchSubmitGuestbook - 提交留言', () => {
    it('should submit guestbook successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/guestbook/submit`).reply(200, 1);

      const result = await fetchSubmitGuestbook({ content: '留言内容', contact: '13800138000' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchReplyGuestbook - 回复留言', () => {
    it('should reply guestbook successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/guestbook/reply`).reply(200, true);

      const result = await fetchReplyGuestbook({ id: 1, replyContent: '回复内容' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchAuditGuestbook - 审核留言', () => {
    it('should audit guestbook successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/guestbook/audit`).reply(200, true);

      const result = await fetchAuditGuestbook(1, 'approved');
      expect(result.data).toBe(true);
    });
  });
});

describe('链接管理', () => {
  describe('fetchGetLinkPage - 获取链接分页列表', () => {
    it('should return link page', async () => {
      const mockData = { rows: [{ id: 1, name: '链接1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/link/list`).reply(200, mockData);

      const result = await fetchGetLinkPage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchCreateLink - 创建链接', () => {
    it('should create link successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/link/create`).reply(200, 1);

      const result = await fetchCreateLink({ name: '新链接', url: 'http://example.com' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateLink - 更新链接', () => {
    it('should update link successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/link/update`).reply(200, true);

      const result = await fetchUpdateLink({ id: 1, name: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteLink - 删除链接', () => {
    it('should delete link successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/link/delete/1`).reply(200, true);

      const result = await fetchDeleteLink(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchToggleLinkPublish - 切换发布状态', () => {
    it('should toggle publish successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/link/togglePublish/1`).reply(200, true);

      const result = await fetchToggleLinkPublish(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('评论管理', () => {
  describe('fetchGetCommentPage - 获取评论分页列表', () => {
    it('should return comment page', async () => {
      const mockData = { rows: [{ id: 1, content: '评论1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/comment/list`).reply(200, mockData);

      const result = await fetchGetCommentPage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchAuditComment - 审核评论', () => {
    it('should audit comment successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/comment/audit`).reply(200, true);

      const result = await fetchAuditComment(1, 'approved');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchAuditComment - 批量审核评论', () => {
    it('should batch audit successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/comment/batch/audit`).reply(200, 3);

      const result = await fetchBatchAuditComment([1, 2, 3], 'approved');
      expect(result.data).toBe(3);
    });
  });

  describe('fetchDeleteComment - 删除评论', () => {
    it('should delete comment successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/comment/delete/1`).reply(200, true);

      const result = await fetchDeleteComment(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('轮播图管理', () => {
  describe('fetchGetCarouselPage - 获取轮播图分页列表', () => {
    it('should return carousel page', async () => {
      const mockData = { rows: [{ id: 1, title: '轮播1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/carousel/list`).reply(200, mockData);

      const result = await fetchGetCarouselPage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchGetCarouselDetail - 获取轮播图详情', () => {
    it('should return carousel detail', async () => {
      const mockData = { id: 1, title: '轮播详情', imageUrl: '/uploads/carousel.jpg' };
      mock.onGet(`${BASE_URL}/cms/carousel/detail/1`).reply(200, mockData);

      const result = await fetchGetCarouselDetail(1);
      expect(result.data.title).toBe('轮播详情');
    });
  });

  describe('fetchCreateCarousel - 创建轮播图', () => {
    it('should create carousel successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/create`).reply(200, 1);

      const result = await fetchCreateCarousel({ title: '新轮播', imageUrl: '/uploads/new.jpg' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateCarousel - 更新轮播图', () => {
    it('should update carousel successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/update`).reply(200, true);

      const result = await fetchUpdateCarousel({ id: 1, title: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteCarousel - 删除轮播图', () => {
    it('should delete carousel successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/delete/1`).reply(200, true);

      const result = await fetchDeleteCarousel(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchToggleCarouselEnabled - 切换启用状态', () => {
    it('should toggle enabled successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/toggleEnabled/1`).reply(200, true);

      const result = await fetchToggleCarouselEnabled(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('友链管理', () => {
  describe('fetchGetFriendshipLinkPage - 获取友链分页列表', () => {
    it('should return friendship link page', async () => {
      const mockData = { rows: [{ id: 1, name: '友链1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/friendshipLink/list`).reply(200, mockData);

      const result = await fetchGetFriendshipLinkPage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchGetFriendshipLinkDetail - 获取友链详情', () => {
    it('should return friendship link detail', async () => {
      const mockData = { id: 1, name: '友链详情', url: 'http://example.com' };
      mock.onGet(`${BASE_URL}/cms/friendshipLink/detail/1`).reply(200, mockData);

      const result = await fetchGetFriendshipLinkDetail(1);
      expect(result.data.url).toBe('http://example.com');
    });
  });

  describe('fetchCreateFriendshipLink - 创建友链', () => {
    it('should create successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/create`).reply(200, 1);
      const result = await fetchCreateFriendshipLink({ name: '新友链', url: 'http://new.com' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateFriendshipLink - 更新友链', () => {
    it('should update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/update`).reply(200, true);
      const result = await fetchUpdateFriendshipLink({ id: 1, name: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteFriendshipLink - 删除友链', () => {
    it('should delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/delete/1`).reply(200, true);
      const result = await fetchDeleteFriendshipLink(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchAuditFriendshipLink - 审核友链', () => {
    it('should audit successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/audit`).reply(200, true);
      const result = await fetchAuditFriendshipLink(1, 'approved');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchToggleFriendshipLinkPublish - 切换发布状态', () => {
    it('should toggle successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/togglePublish/1`).reply(200, true);
      const result = await fetchToggleFriendshipLinkPublish(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('合作伙伴管理', () => {
  describe('fetchGetPartnerPage - 获取合作伙伴分页列表', () => {
    it('should return partner page', async () => {
      const mockData = { rows: [{ id: 1, name: '伙伴1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/partner/list`).reply(200, mockData);

      const result = await fetchGetPartnerPage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchGetPartnerDetail - 获取合作伙伴详情', () => {
    it('should return partner detail', async () => {
      const mockData = { id: 1, name: '伙伴详情' };
      mock.onGet(`${BASE_URL}/cms/partner/detail/1`).reply(200, mockData);

      const result = await fetchGetPartnerDetail(1);
      expect(result.data.name).toBe('伙伴详情');
    });
  });

  describe('fetchCreatePartner - 创建合作伙伴', () => {
    it('should create successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/create`).reply(200, 1);
      const result = await fetchCreatePartner({ name: '新伙伴' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdatePartner - 更新合作伙伴', () => {
    it('should update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/update`).reply(200, true);
      const result = await fetchUpdatePartner({ id: 1, name: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeletePartner - 删除合作伙伴', () => {
    it('should delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/delete/1`).reply(200, true);
      const result = await fetchDeletePartner(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchTogglePartnerEnabled - 切换启用状态', () => {
    it('should toggle successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/toggleEnabled/1`).reply(200, true);
      const result = await fetchTogglePartnerEnabled(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('留言管理', () => {
  describe('fetchGetMessagePage - 获取留言分页列表', () => {
    it('should return message page', async () => {
      const mockData = { rows: [{ id: 1, content: '留言1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/message/list`).reply(200, mockData);

      const result = await fetchGetMessagePage({});
      expect(result.data.rows).toHaveLength(1);
    });
  });

  describe('fetchGetMessageDetail - 获取留言详情', () => {
    it('should return message detail', async () => {
      const mockData = { id: 1, content: '留言详情' };
      mock.onGet(`${BASE_URL}/cms/message/detail/1`).reply(200, mockData);

      const result = await fetchGetMessageDetail(1);
      expect(result.data.content).toBe('留言详情');
    });
  });

  describe('fetchCreateMessage - 创建留言', () => {
    it('should create successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/message/create`).reply(200, 1);
      const result = await fetchCreateMessage({ content: '新留言' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchReplyMessage - 回复留言', () => {
    it('should reply successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/message/reply`).reply(200, true);
      const result = await fetchReplyMessage({ id: 1, replyContent: '回复' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteMessage - 删除留言', () => {
    it('should delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/message/delete/1`).reply(200, true);
      const result = await fetchDeleteMessage(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchAuditMessage - 审核留言', () => {
    it('should audit successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/message/audit`).reply(200, true);
      const result = await fetchAuditMessage(1, 'approved');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchAuditMessage - 批量审核留言', () => {
    it('should batch audit successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/message/batch/audit`).reply(200, 3);
      const result = await fetchBatchAuditMessage([1, 2, 3], 'approved');
      expect(result.data).toBe(3);
    });
  });
});

describe('SEO配置管理', () => {
  describe('fetchGetSeoConfigList - 获取SEO配置列表', () => {
    it('should return SEO config list', async () => {
      const mockData = [{ id: 1, seoKey: 'title' }];
      mock.onGet(`${BASE_URL}/cms/seo/list`).reply(200, mockData);

      const result = await fetchGetSeoConfigList({});
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetSeoConfigDetail - 获取SEO配置详情', () => {
    it('should return SEO config detail', async () => {
      const mockData = { id: 1, seoKey: 'title', seoValue: '网站标题' };
      mock.onGet(`${BASE_URL}/cms/seo/detail/1`).reply(200, mockData);

      const result = await fetchGetSeoConfigDetail(1);
      expect(result.data.seoKey).toBe('title');
    });
  });

  describe('fetchCreateSeoConfig - 创建SEO配置', () => {
    it('should create successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/create`).reply(200, 1);
      const result = await fetchCreateSeoConfig({ seoKey: 'keywords', seoValue: '关键词' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateSeoConfig - 更新SEO配置', () => {
    it('should update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/update`).reply(200, true);
      const result = await fetchUpdateSeoConfig({ id: 1, seoValue: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteSeoConfig - 删除SEO配置', () => {
    it('should delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/delete/1`).reply(200, true);
      const result = await fetchDeleteSeoConfig(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchUpdateSeoConfig - 批量更新SEO配置', () => {
    it('should batch update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/batch/update`).reply(200, true);
      const result = await fetchBatchUpdateSeoConfig([{ id: 1 }, { id: 2 }]);
      expect(result.data).toBe(true);
    });
  });
});

describe('域名配置管理', () => {
  describe('fetchGetDomainConfigList - 获取域名配置列表', () => {
    it('should return domain config list', async () => {
      const mockData = [{ id: 1, domain: 'example.com' }];
      mock.onGet(`${BASE_URL}/cms/domain/list`).reply(200, mockData);

      const result = await fetchGetDomainConfigList({});
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetDomainConfigDetail - 获取域名配置详情', () => {
    it('should return domain config detail', async () => {
      const mockData = { id: 1, domain: 'example.com', siteId: 1 };
      mock.onGet(`${BASE_URL}/cms/domain/detail/1`).reply(200, mockData);

      const result = await fetchGetDomainConfigDetail(1);
      expect(result.data.domain).toBe('example.com');
    });
  });

  describe('fetchCreateDomainConfig - 创建域名配置', () => {
    it('should create successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/create`).reply(200, 1);
      const result = await fetchCreateDomainConfig({ domain: 'new.com', siteId: 1 });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateDomainConfig - 更新域名配置', () => {
    it('should update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/update`).reply(200, true);
      const result = await fetchUpdateDomainConfig({ id: 1, domain: 'updated.com' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteDomainConfig - 删除域名配置', () => {
    it('should delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/delete/1`).reply(200, true);
      const result = await fetchDeleteDomainConfig(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchVerifyDomain - 验证域名', () => {
    it('should verify successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/verify/1`).reply(200, true);
      const result = await fetchVerifyDomain(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('备案号配置管理', () => {
  describe('fetchGetBeianConfigList - 获取备案号配置列表', () => {
    it('should return beian config list', async () => {
      const mockData = [{ id: 1, beianNo: '京ICP备12345号' }];
      mock.onGet(`${BASE_URL}/cms/beian/list`).reply(200, mockData);

      const result = await fetchGetBeianConfigList({});
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetBeianConfigDetail - 获取备案号配置详情', () => {
    it('should return beian config detail', async () => {
      const mockData = { id: 1, beianNo: '京ICP备12345号', siteId: 1 };
      mock.onGet(`${BASE_URL}/cms/beian/detail/1`).reply(200, mockData);

      const result = await fetchGetBeianConfigDetail(1);
      expect(result.data.beianNo).toBe('京ICP备12345号');
    });
  });

  describe('fetchCreateBeianConfig - 创建备案号配置', () => {
    it('should create successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/beian/create`).reply(200, 1);
      const result = await fetchCreateBeianConfig({ beianNo: '新备案号', siteId: 1 });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateBeianConfig - 更新备案号配置', () => {
    it('should update successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/beian/update`).reply(200, true);
      const result = await fetchUpdateBeianConfig({ id: 1, beianNo: '已更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteBeianConfig - 删除备案号配置', () => {
    it('should delete successfully', async () => {
      mock.onPost(`${BASE_URL}/cms/beian/delete/1`).reply(200, true);
      const result = await fetchDeleteBeianConfig(1);
      expect(result.data).toBe(true);
    });
  });
});
