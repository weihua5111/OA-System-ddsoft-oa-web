/**
 * CMS API 测试
 * @description 测试 cms/index.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchGetArticlePage,
  fetchGetArticleDetail,
  fetchGetHotArticles,
  fetchPublishArticle,
  fetchUpdateArticle,
  fetchDeleteArticle,
  fetchLikeArticle,
  fetchBatchUpdateArticleStatus,
  fetchBatchDeleteArticle,
  fetchGetCategoryTree,
  fetchGetCategoryDetail,
  fetchCreateCategory,
  fetchUpdateCategory,
  fetchDeleteCategory,
  fetchBatchUpdateCategorySort,
  fetchGetSiteList,
  fetchGetSiteDetail,
  fetchCreateSite,
  fetchUpdateSite,
  fetchDeleteSite,
  fetchGetGuestbookPage,
  fetchSubmitGuestbook,
  fetchReplyGuestbook,
  fetchAuditGuestbook,
  fetchGetLinkPage,
  fetchCreateLink,
  fetchUpdateLink,
  fetchDeleteLink,
  fetchToggleLinkPublish,
  fetchGetCommentPage,
  fetchAuditComment,
  fetchBatchAuditComment,
  fetchDeleteComment,
  fetchGetPartyMemberPage,
  fetchGetPartyMemberDetail,
  fetchGetOfficePartyTree,
  fetchGetArchiveDetail,
  fetchGetArchiveList,
  fetchGetCarouselPage,
  fetchGetCarouselDetail,
  fetchCreateCarousel,
  fetchUpdateCarousel,
  fetchDeleteCarousel,
  fetchToggleCarouselEnabled,
  fetchGetFriendshipLinkPage,
  fetchGetFriendshipLinkDetail,
  fetchCreateFriendshipLink,
  fetchUpdateFriendshipLink,
  fetchDeleteFriendshipLink,
  fetchAuditFriendshipLink,
  fetchToggleFriendshipLinkPublish,
  fetchGetPartnerPage,
  fetchGetPartnerDetail,
  fetchCreatePartner,
  fetchUpdatePartner,
  fetchDeletePartner,
  fetchTogglePartnerEnabled,
  fetchGetMessagePage,
  fetchGetMessageDetail,
  fetchCreateMessage,
  fetchReplyMessage,
  fetchDeleteMessage,
  fetchAuditMessage,
  fetchBatchAuditMessage,
  fetchGetSeoConfigList,
  fetchGetSeoConfigDetail,
  fetchCreateSeoConfig,
  fetchUpdateSeoConfig,
  fetchDeleteSeoConfig,
  fetchBatchUpdateSeoConfig,
  fetchGetDomainConfigList,
  fetchGetDomainConfigDetail,
  fetchCreateDomainConfig,
  fetchUpdateDomainConfig,
  fetchDeleteDomainConfig,
  fetchVerifyDomain,
  fetchGetBeianConfigList,
  fetchGetBeianConfigDetail,
  fetchCreateBeianConfig,
  fetchUpdateBeianConfig,
  fetchDeleteBeianConfig,
} from '@/service/api/cms';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('文章管理 API', () => {
  describe('fetchGetArticlePage', () => {
    it('应返回文章分页列表', async () => {
      const mockData = { list: [{ id: 1, title: '文章1' }], total: 1, pageNo: 1, pageSize: 10 };
      mock.onGet(`${BASE_URL}/cms/article/list`).reply(200, mockData);
      const result = await fetchGetArticlePage({ pageNo: 1, pageSize: 10 });
      expect(result.data.list).toHaveLength(1);
    });

    it('应发送正确的分页参数', async () => {
      mock.onGet(`${BASE_URL}/cms/article/list`).reply(200, { list: [], total: 0 });
      await fetchGetArticlePage({ pageNo: 2, pageSize: 20 });
      expect(mock.history.get[0].params.pageNo).toBe(2);
    });
  });

  describe('fetchGetArticleDetail', () => {
    it('应返回文章详情', async () => {
      const mockData = { id: 1, title: '文章详情', content: '内容' };
      mock.onGet(`${BASE_URL}/cms/article/detail/1`).reply(200, mockData);
      const result = await fetchGetArticleDetail(1);
      expect(result.data.title).toBe('文章详情');
    });
  });

  describe('fetchGetHotArticles', () => {
    it('应返回热门文章', async () => {
      const mockData = [{ id: 1, title: '热门文章' }];
      mock.onGet(`${BASE_URL}/cms/article/hot/1`).reply(200, mockData);
      const result = await fetchGetHotArticles(1, 10);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchPublishArticle', () => {
    it('应成功发布文章', async () => {
      mock.onPost(`${BASE_URL}/cms/article/publish`).reply(200, 'a-1');
      const result = await fetchPublishArticle({ title: '新文章', content: '内容' });
      expect(result.data).toBe('a-1');
    });
  });

  describe('fetchUpdateArticle', () => {
    it('应成功更新文章', async () => {
      mock.onPost(`${BASE_URL}/cms/article/update`).reply(200, true);
      const result = await fetchUpdateArticle({ id: 1, title: '更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteArticle', () => {
    it('应成功删除文章', async () => {
      mock.onPost(`${BASE_URL}/cms/article/delete/1`).reply(200, true);
      const result = await fetchDeleteArticle(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchLikeArticle', () => {
    it('应成功点赞', async () => {
      mock.onPost(`${BASE_URL}/cms/article/like/1`).reply(200, true);
      const result = await fetchLikeArticle(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchUpdateArticleStatus', () => {
    it('应成功批量更新状态', async () => {
      mock.onPost(`${BASE_URL}/cms/article/batch/updateStatus`).reply(200, 3);
      const result = await fetchBatchUpdateArticleStatus([1, 2, 3], 1);
      expect(result.data).toBe(3);
    });
  });

  describe('fetchBatchDeleteArticle', () => {
    it('应成功批量删除', async () => {
      mock.onPost(`${BASE_URL}/cms/article/batch/delete`).reply(200, 2);
      const result = await fetchBatchDeleteArticle([1, 2]);
      expect(result.data).toBe(2);
    });
  });
});

describe('分类管理 API', () => {
  describe('fetchGetCategoryTree', () => {
    it('应返回分类树', async () => {
      const mockData = [{ id: 1, name: '根分类', children: [] }];
      mock.onGet(`${BASE_URL}/cms/category/tree`).reply(200, mockData);
      const result = await fetchGetCategoryTree(1);
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetCategoryDetail', () => {
    it('应返回分类详情', async () => {
      const mockData = { id: 1, name: '分类详情' };
      mock.onGet(`${BASE_URL}/cms/category/detail/1`).reply(200, mockData);
      const result = await fetchGetCategoryDetail(1);
      expect(result.data.name).toBe('分类详情');
    });
  });

  describe('fetchCreateCategory', () => {
    it('应成功创建分类', async () => {
      mock.onPost(`${BASE_URL}/cms/category/create`).reply(200, 1);
      const result = await fetchCreateCategory({ name: '新分类', parentId: 0 });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateCategory', () => {
    it('应成功更新分类', async () => {
      mock.onPost(`${BASE_URL}/cms/category/update`).reply(200, true);
      const result = await fetchUpdateCategory({ id: 1, name: '更新分类' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteCategory', () => {
    it('应成功删除分类', async () => {
      mock.onPost(`${BASE_URL}/cms/category/delete/1`).reply(200, true);
      const result = await fetchDeleteCategory(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchUpdateCategorySort', () => {
    it('应成功批量更新排序', async () => {
      mock.onPost(`${BASE_URL}/cms/category/batch/sort`).reply(200, 5);
      const result = await fetchBatchUpdateCategorySort({ 1: 1, 2: 2, 3: 3 });
      expect(result.data).toBe(5);
    });
  });
});

describe('站点管理 API', () => {
  describe('fetchGetSiteList', () => {
    it('应返回站点列表', async () => {
      const mockData = [{ id: 1, name: '站点1' }];
      mock.onGet(`${BASE_URL}/cms/site/list`).reply(200, mockData);
      const result = await fetchGetSiteList();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetSiteDetail', () => {
    it('应返回站点详情', async () => {
      const mockData = { id: 1, name: '站点详情' };
      mock.onGet(`${BASE_URL}/cms/site/detail/1`).reply(200, mockData);
      const result = await fetchGetSiteDetail(1);
      expect(result.data.name).toBe('站点详情');
    });
  });

  describe('fetchCreateSite', () => {
    it('应成功创建站点', async () => {
      mock.onPost(`${BASE_URL}/cms/site/create`).reply(200, 1);
      const result = await fetchCreateSite({ name: '新站点' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateSite', () => {
    it('应成功更新站点', async () => {
      mock.onPost(`${BASE_URL}/cms/site/update`).reply(200, true);
      const result = await fetchUpdateSite({ id: 1, name: '更新站点' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteSite', () => {
    it('应成功删除站点', async () => {
      mock.onPost(`${BASE_URL}/cms/site/delete/1`).reply(200, true);
      const result = await fetchDeleteSite(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('留言板管理 API', () => {
  describe('fetchGetGuestbookPage', () => {
    it('应返回留言分页列表', async () => {
      const mockData = { list: [{ id: 1, content: '留言1' }], total: 1, pageNo: 1, pageSize: 10 };
      mock.onGet(`${BASE_URL}/cms/guestbook/list`).reply(200, mockData);
      const result = await fetchGetGuestbookPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchSubmitGuestbook', () => {
    it('应成功提交留言', async () => {
      mock.onPost(`${BASE_URL}/cms/guestbook/submit`).reply(200, 1);
      const result = await fetchSubmitGuestbook({ content: '新留言' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchReplyGuestbook', () => {
    it('应成功回复留言', async () => {
      mock.onPost(`${BASE_URL}/cms/guestbook/reply`).reply(200, true);
      const result = await fetchReplyGuestbook({ id: 1, replyContent: '回复内容' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchAuditGuestbook', () => {
    it('应成功审核留言', async () => {
      mock.onPost(`${BASE_URL}/cms/guestbook/audit`).reply(200, true);
      const result = await fetchAuditGuestbook(1, 'pass');
      expect(result.data).toBe(true);
    });
  });
});

describe('链接管理 API', () => {
  describe('fetchGetLinkPage', () => {
    it('应返回链接分页列表', async () => {
      const mockData = { list: [{ id: 1, name: '链接1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/link/list`).reply(200, mockData);
      const result = await fetchGetLinkPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchCreateLink', () => {
    it('应成功创建链接', async () => {
      mock.onPost(`${BASE_URL}/cms/link/create`).reply(200, 1);
      const result = await fetchCreateLink({ name: '新链接', url: 'http://example.com' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateLink', () => {
    it('应成功更新链接', async () => {
      mock.onPost(`${BASE_URL}/cms/link/update`).reply(200, true);
      const result = await fetchUpdateLink({ id: 1, name: '更新链接' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteLink', () => {
    it('应成功删除链接', async () => {
      mock.onPost(`${BASE_URL}/cms/link/delete/1`).reply(200, true);
      const result = await fetchDeleteLink(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchToggleLinkPublish', () => {
    it('应成功切换发布状态', async () => {
      mock.onPost(`${BASE_URL}/cms/link/togglePublish/1`).reply(200, true);
      const result = await fetchToggleLinkPublish(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('评论管理 API', () => {
  describe('fetchGetCommentPage', () => {
    it('应返回评论分页列表', async () => {
      const mockData = { list: [{ id: 1, content: '评论1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/comment/list`).reply(200, mockData);
      const result = await fetchGetCommentPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchAuditComment', () => {
    it('应成功审核评论', async () => {
      mock.onPost(`${BASE_URL}/cms/comment/audit`).reply(200, true);
      const result = await fetchAuditComment(1, 'pass');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchAuditComment', () => {
    it('应成功批量审核评论', async () => {
      mock.onPost(`${BASE_URL}/cms/comment/batch/audit`).reply(200, 3);
      const result = await fetchBatchAuditComment([1, 2, 3], 'pass');
      expect(result.data).toBe(3);
    });
  });

  describe('fetchDeleteComment', () => {
    it('应成功删除评论', async () => {
      mock.onPost(`${BASE_URL}/cms/comment/delete/1`).reply(200, true);
      const result = await fetchDeleteComment(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('党员管理 API', () => {
  describe('fetchGetPartyMemberPage', () => {
    it('应返回党员分页列表', async () => {
      const mockData = { list: [{ id: 1, name: '党员1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/partyMember/page`).reply(200, mockData);
      const result = await fetchGetPartyMemberPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchGetPartyMemberDetail', () => {
    it('应返回党员详情', async () => {
      const mockData = { id: 1, name: '党员详情' };
      mock.onGet(`${BASE_URL}/cms/partyMember/detail/1`).reply(200, mockData);
      const result = await fetchGetPartyMemberDetail(1);
      expect(result.data.name).toBe('党员详情');
    });
  });

  describe('fetchGetOfficePartyTree', () => {
    it('应返回部门党员树', async () => {
      const mockData = [{ id: 1, name: '部门1', children: [] }];
      mock.onGet(`${BASE_URL}/cms/partyMember/officeTree`).reply(200, mockData);
      const result = await fetchGetOfficePartyTree({ isAll: true });
      expect(result.data).toHaveLength(1);
    });
  });
});

describe('人物档案 API', () => {
  describe('fetchGetArchiveDetail', () => {
    it('应返回档案详情', async () => {
      const mockData = { id: 1, name: '档案详情' };
      mock.onGet(`${BASE_URL}/cms/partyMember/archive/1`).reply(200, mockData);
      const result = await fetchGetArchiveDetail(1);
      expect(result.data.name).toBe('档案详情');
    });
  });

  describe('fetchGetArchiveList', () => {
    it('应返回人物档案列表', async () => {
      const mockData = { list: [], total: 0 };
      mock.onGet(`${BASE_URL}/cms/partyMember/archive/list`).reply(200, mockData);
      const result = await fetchGetArchiveList({ keyword: '张三' });
      expect(result.data).toBeDefined();
    });
  });
});

describe('轮播图管理 API', () => {
  describe('fetchGetCarouselPage', () => {
    it('应返回轮播图分页列表', async () => {
      const mockData = { list: [{ id: 1, name: '轮播图1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/carousel/list`).reply(200, mockData);
      const result = await fetchGetCarouselPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchGetCarouselDetail', () => {
    it('应返回轮播图详情', async () => {
      const mockData = { id: 1, name: '轮播图详情' };
      mock.onGet(`${BASE_URL}/cms/carousel/detail/1`).reply(200, mockData);
      const result = await fetchGetCarouselDetail(1);
      expect(result.data.name).toBe('轮播图详情');
    });
  });

  describe('fetchCreateCarousel', () => {
    it('应成功创建轮播图', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/create`).reply(200, 1);
      const result = await fetchCreateCarousel({ name: '新轮播图' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateCarousel', () => {
    it('应成功更新轮播图', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/update`).reply(200, true);
      const result = await fetchUpdateCarousel({ id: 1, name: '更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteCarousel', () => {
    it('应成功删除轮播图', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/delete/1`).reply(200, true);
      const result = await fetchDeleteCarousel(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchToggleCarouselEnabled', () => {
    it('应成功切换启用状态', async () => {
      mock.onPost(`${BASE_URL}/cms/carousel/toggleEnabled/1`).reply(200, true);
      const result = await fetchToggleCarouselEnabled(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('友链管理 API', () => {
  describe('fetchGetFriendshipLinkPage', () => {
    it('应返回友链分页列表', async () => {
      const mockData = { list: [{ id: 1, name: '友链1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/friendshipLink/list`).reply(200, mockData);
      const result = await fetchGetFriendshipLinkPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchGetFriendshipLinkDetail', () => {
    it('应返回友链详情', async () => {
      const mockData = { id: 1, name: '友链详情' };
      mock.onGet(`${BASE_URL}/cms/friendshipLink/detail/1`).reply(200, mockData);
      const result = await fetchGetFriendshipLinkDetail(1);
      expect(result.data.name).toBe('友链详情');
    });
  });

  describe('fetchCreateFriendshipLink', () => {
    it('应成功创建友链', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/create`).reply(200, 1);
      const result = await fetchCreateFriendshipLink({ name: '新友链' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateFriendshipLink', () => {
    it('应成功更新友链', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/update`).reply(200, true);
      const result = await fetchUpdateFriendshipLink({ id: 1, name: '更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteFriendshipLink', () => {
    it('应成功删除友链', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/delete/1`).reply(200, true);
      const result = await fetchDeleteFriendshipLink(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchAuditFriendshipLink', () => {
    it('应成功审核友链', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/audit`).reply(200, true);
      const result = await fetchAuditFriendshipLink(1, 'pass');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchToggleFriendshipLinkPublish', () => {
    it('应成功切换发布状态', async () => {
      mock.onPost(`${BASE_URL}/cms/friendshipLink/togglePublish/1`).reply(200, true);
      const result = await fetchToggleFriendshipLinkPublish(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('合作伙伴管理 API', () => {
  describe('fetchGetPartnerPage', () => {
    it('应返回合作伙伴分页列表', async () => {
      const mockData = { list: [{ id: 1, name: '伙伴1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/partner/list`).reply(200, mockData);
      const result = await fetchGetPartnerPage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchGetPartnerDetail', () => {
    it('应返回合作伙伴详情', async () => {
      const mockData = { id: 1, name: '伙伴详情' };
      mock.onGet(`${BASE_URL}/cms/partner/detail/1`).reply(200, mockData);
      const result = await fetchGetPartnerDetail(1);
      expect(result.data.name).toBe('伙伴详情');
    });
  });

  describe('fetchCreatePartner', () => {
    it('应成功创建合作伙伴', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/create`).reply(200, 1);
      const result = await fetchCreatePartner({ name: '新伙伴' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdatePartner', () => {
    it('应成功更新合作伙伴', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/update`).reply(200, true);
      const result = await fetchUpdatePartner({ id: 1, name: '更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeletePartner', () => {
    it('应成功删除合作伙伴', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/delete/1`).reply(200, true);
      const result = await fetchDeletePartner(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchTogglePartnerEnabled', () => {
    it('应成功切换启用状态', async () => {
      mock.onPost(`${BASE_URL}/cms/partner/toggleEnabled/1`).reply(200, true);
      const result = await fetchTogglePartnerEnabled(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('留言管理 API', () => {
  describe('fetchGetMessagePage', () => {
    it('应返回留言分页列表', async () => {
      const mockData = { list: [{ id: 1, content: '留言1' }], total: 1 };
      mock.onGet(`${BASE_URL}/cms/message/list`).reply(200, mockData);
      const result = await fetchGetMessagePage({ pageNo: 1 });
      expect(result.data.list).toHaveLength(1);
    });
  });

  describe('fetchGetMessageDetail', () => {
    it('应返回留言详情', async () => {
      const mockData = { id: 1, content: '留言详情' };
      mock.onGet(`${BASE_URL}/cms/message/detail/1`).reply(200, mockData);
      const result = await fetchGetMessageDetail(1);
      expect(result.data.content).toBe('留言详情');
    });
  });

  describe('fetchCreateMessage', () => {
    it('应成功创建留言', async () => {
      mock.onPost(`${BASE_URL}/cms/message/create`).reply(200, 1);
      const result = await fetchCreateMessage({ content: '新留言' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchReplyMessage', () => {
    it('应成功回复留言', async () => {
      mock.onPost(`${BASE_URL}/cms/message/reply`).reply(200, true);
      const result = await fetchReplyMessage({ id: 1, replyContent: '回复' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteMessage', () => {
    it('应成功删除留言', async () => {
      mock.onPost(`${BASE_URL}/cms/message/delete/1`).reply(200, true);
      const result = await fetchDeleteMessage(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchAuditMessage', () => {
    it('应成功审核留言', async () => {
      mock.onPost(`${BASE_URL}/cms/message/audit`).reply(200, true);
      const result = await fetchAuditMessage(1, 'pass');
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchAuditMessage', () => {
    it('应成功批量审核留言', async () => {
      mock.onPost(`${BASE_URL}/cms/message/batch/audit`).reply(200, 3);
      const result = await fetchBatchAuditMessage([1, 2, 3], 'pass');
      expect(result.data).toBe(3);
    });
  });
});

describe('SEO配置 API', () => {
  describe('fetchGetSeoConfigList', () => {
    it('应返回SEO配置列表', async () => {
      const mockData = [{ id: 1, title: 'SEO配置1' }];
      mock.onGet(`${BASE_URL}/cms/seo/list`).reply(200, mockData);
      const result = await fetchGetSeoConfigList({ pageNo: 1 });
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetSeoConfigDetail', () => {
    it('应返回SEO配置详情', async () => {
      const mockData = { id: 1, title: 'SEO详情' };
      mock.onGet(`${BASE_URL}/cms/seo/detail/1`).reply(200, mockData);
      const result = await fetchGetSeoConfigDetail(1);
      expect(result.data.title).toBe('SEO详情');
    });
  });

  describe('fetchCreateSeoConfig', () => {
    it('应成功创建SEO配置', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/create`).reply(200, 1);
      const result = await fetchCreateSeoConfig({ title: '新SEO' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateSeoConfig', () => {
    it('应成功更新SEO配置', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/update`).reply(200, true);
      const result = await fetchUpdateSeoConfig({ id: 1, title: '更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteSeoConfig', () => {
    it('应成功删除SEO配置', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/delete/1`).reply(200, true);
      const result = await fetchDeleteSeoConfig(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchBatchUpdateSeoConfig', () => {
    it('应成功批量更新SEO配置', async () => {
      mock.onPost(`${BASE_URL}/cms/seo/batch/update`).reply(200, true);
      const result = await fetchBatchUpdateSeoConfig([{ id: 1 }, { id: 2 }]);
      expect(result.data).toBe(true);
    });
  });
});

describe('域名配置 API', () => {
  describe('fetchGetDomainConfigList', () => {
    it('应返回域名配置列表', async () => {
      const mockData = [{ id: 1, domain: 'example.com' }];
      mock.onGet(`${BASE_URL}/cms/domain/list`).reply(200, mockData);
      const result = await fetchGetDomainConfigList();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetDomainConfigDetail', () => {
    it('应返回域名配置详情', async () => {
      const mockData = { id: 1, domain: 'example.com' };
      mock.onGet(`${BASE_URL}/cms/domain/detail/1`).reply(200, mockData);
      const result = await fetchGetDomainConfigDetail(1);
      expect(result.data.domain).toBe('example.com');
    });
  });

  describe('fetchCreateDomainConfig', () => {
    it('应成功创建域名配置', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/create`).reply(200, 1);
      const result = await fetchCreateDomainConfig({ domain: 'new.com' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateDomainConfig', () => {
    it('应成功更新域名配置', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/update`).reply(200, true);
      const result = await fetchUpdateDomainConfig({ id: 1, domain: 'update.com' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteDomainConfig', () => {
    it('应成功删除域名配置', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/delete/1`).reply(200, true);
      const result = await fetchDeleteDomainConfig(1);
      expect(result.data).toBe(true);
    });
  });

  describe('fetchVerifyDomain', () => {
    it('应成功验证域名', async () => {
      mock.onPost(`${BASE_URL}/cms/domain/verify/1`).reply(200, true);
      const result = await fetchVerifyDomain(1);
      expect(result.data).toBe(true);
    });
  });
});

describe('备案号配置 API', () => {
  describe('fetchGetBeianConfigList', () => {
    it('应返回备案号配置列表', async () => {
      const mockData = [{ id: 1, beianNo: '京ICP备xxxx号' }];
      mock.onGet(`${BASE_URL}/cms/beian/list`).reply(200, mockData);
      const result = await fetchGetBeianConfigList();
      expect(result.data).toHaveLength(1);
    });
  });

  describe('fetchGetBeianConfigDetail', () => {
    it('应返回备案号配置详情', async () => {
      const mockData = { id: 1, beianNo: '京ICP备xxxx号' };
      mock.onGet(`${BASE_URL}/cms/beian/detail/1`).reply(200, mockData);
      const result = await fetchGetBeianConfigDetail(1);
      expect(result.data.beianNo).toBe('京ICP备xxxx号');
    });
  });

  describe('fetchCreateBeianConfig', () => {
    it('应成功创建备案号配置', async () => {
      mock.onPost(`${BASE_URL}/cms/beian/create`).reply(200, 1);
      const result = await fetchCreateBeianConfig({ beianNo: '新备案号' });
      expect(result.data).toBe(1);
    });
  });

  describe('fetchUpdateBeianConfig', () => {
    it('应成功更新备案号配置', async () => {
      mock.onPost(`${BASE_URL}/cms/beian/update`).reply(200, true);
      const result = await fetchUpdateBeianConfig({ id: 1, beianNo: '更新' });
      expect(result.data).toBe(true);
    });
  });

  describe('fetchDeleteBeianConfig', () => {
    it('应成功删除备案号配置', async () => {
      mock.onPost(`${BASE_URL}/cms/beian/delete/1`).reply(200, true);
      const result = await fetchDeleteBeianConfig(1);
      expect(result.data).toBe(true);
    });
  });
});
