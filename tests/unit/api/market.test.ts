/**
 * 市场/招标/文库 API 测试
 * @description 测试 modules/market.ts 中的所有 API 方法
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

import {
  fetchTenderList,
  fetchTenderDetail,
  fetchTenderStats,
  fetchTenderFavorite,
  fetchTenderUnfavorite,
  fetchTenderMyFavorites,
  fetchNoticeList,
  fetchNoticeDetail,
  fetchInfoList,
  fetchInfoDetail,
  fetchBannerList,
  fetchCategoryList,
  fetchRegionList,
  fetchLibraryColumns,
  fetchLibraryClasses,
  fetchLibraryFileList,
  fetchAnswerStats,
  fetchAnswerQuestionList,
  fetchAnswerQuestionDetail,
  createAnswerQuestion,
  updateAnswerQuestion,
  deleteAnswerQuestion,
  fetchAnswerList,
  createAnswer,
  updateAnswer,
  deleteAnswer,
  acceptAnswer,
  likeAnswer,
  dislikeAnswer,
  favoriteAnswer,
  fetchQuestionRanking,
  fetchUserRanking,
  fetchAnswerHotTags,
  fetchAnswerExperts,
} from '@/service/api/market';

describe('招标 API - fetchTenderList', () => {
  it('should return tender list with pagination', async () => {
    const params = { pageNo: 1, pageSize: 10 };
    const result = await fetchTenderList(params);

    expect(result.list).toBeDefined();
    expect(result.total).toBeGreaterThan(0);
    expect(result.pageNo).toBe(1);
  });

  it('should filter tenders by keyword', async () => {
    const params = { pageNo: 1, pageSize: 5, keyword: '智慧城市' };
    const result = await fetchTenderList(params);

    expect(result.list).toBeDefined();
    expect(result.pageSize).toBe(5);
  });

  it('should filter tenders by region', async () => {
    const params = { pageNo: 1, pageSize: 10, region: '北京市' };
    const result = await fetchTenderList(params);

    expect(result.list).toBeDefined();
    result.list.forEach(tender => {
      if (tender.region) {
        expect(tender.region).toContain('北京');
      }
    });
  });
});

describe('fetchTenderDetail - 获取招标详情', () => {
  it('should return tender detail by id', async () => {
    const result = await fetchTenderDetail('tender_1');

    expect(result).toBeDefined();
    expect(result.id).toBe('tender_1');
    expect(result.tenderTitle).toBeDefined();
  });

  it('should accept number id', async () => {
    const result = await fetchTenderDetail(123);

    expect(result).toBeDefined();
    expect(result.id).toBe(123);
  });
});

describe('fetchTenderStats - 获取招标统计', () => {
  it('should return tender statistics', async () => {
    const result = await fetchTenderStats();

    expect(result).toBeDefined();
    expect(result.total).toBeDefined();
    expect(result.todayNew).toBeDefined();
    expect(result.totalBudget).toBeDefined();
    expect(result.opportunities).toBeDefined();
  });
});

describe('fetchTenderFavorite - 收藏招标', () => {
  it('should favorite tender successfully', async () => {
    const result = await fetchTenderFavorite('tender_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('fetchTenderUnfavorite - 取消收藏招标', () => {
  it('should unfavorite tender successfully', async () => {
    const result = await fetchTenderUnfavorite('tender_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('fetchTenderMyFavorites - 获取我的收藏', () => {
  it('should return favorite tenders', async () => {
    const result = await fetchTenderMyFavorites({ pageNo: 1, pageSize: 5 });

    expect(result.list).toBeDefined();
    expect(result.list.length).toBeLessThanOrEqual(5);
  });
});

describe('公告 API - fetchNoticeList', () => {
  it('should return notice list', async () => {
    const params = { pageNo: 1, pageSize: 10 };
    const result = await fetchNoticeList(params);

    expect(result.list).toBeDefined();
    expect(result.total).toBeGreaterThan(0);
  });

  it('should filter notices by type', async () => {
    const params = { pageNo: 1, pageSize: 5, type: 'system' };
    const result = await fetchNoticeList(params);

    expect(result.list).toBeDefined();
  });
});

describe('fetchNoticeDetail - 获取公告详情', () => {
  it('should return notice detail', async () => {
    const result = await fetchNoticeDetail('notice_1');

    expect(result).toBeDefined();
    expect(result.id).toBe('notice_1');
    expect(result.title).toBeDefined();
  });
});

describe('资讯 API - fetchInfoList', () => {
  it('should return info list', async () => {
    const params = { pageNo: 1, pageSize: 10 };
    const result = await fetchInfoList(params);

    expect(result.list).toBeDefined();
    expect(result.total).toBeGreaterThan(0);
  });

  it('should filter by category', async () => {
    const params = { pageNo: 1, pageSize: 5, category: 'policy' };
    const result = await fetchInfoList(params);

    expect(result.list).toBeDefined();
  });
});

describe('fetchInfoDetail - 获取资讯详情', () => {
  it('should return info detail', async () => {
    const result = await fetchInfoDetail('info_1');

    expect(result).toBeDefined();
    expect(result.id).toBe('info_1');
    expect(result.title).toBeDefined();
  });
});

describe('fetchBannerList - 获取Banner列表', () => {
  it('should return banner list', async () => {
    const result = await fetchBannerList();

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].image).toBeDefined();
    expect(result[0].title).toBeDefined();
  });
});

describe('fetchCategoryList - 获取分类列表', () => {
  it('should return category list', async () => {
    const result = await fetchCategoryList();

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].id).toBeDefined();
    expect(result[0].name).toBeDefined();
  });
});

describe('fetchRegionList - 获取地区列表', () => {
  it('should return region list', async () => {
    const result = await fetchRegionList();

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].id).toBeDefined();
    expect(result[0].name).toBeDefined();
  });
});

describe('文库 API - fetchLibraryColumns', () => {
  it('should return library columns', async () => {
    const result = await fetchLibraryColumns();

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].id).toBeDefined();
    expect(result[0].name).toBeDefined();
  });

  it('should filter by managerAuth', async () => {
    const result = await fetchLibraryColumns(7, 1);

    expect(result).toBeDefined();
  });
});

describe('fetchLibraryClasses - 获取文库分类', () => {
  it('should return library classes', async () => {
    const result = await fetchLibraryClasses(7, 'col-1');

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);
  });
});

describe('fetchLibraryFileList - 获取文库文件列表', () => {
  it('should return library file list', async () => {
    const result = await fetchLibraryFileList({ pageNo: 1, pageSize: 5 });

    expect(result.fileDatas).toBeDefined();
    expect(result.fileDatas.length).toBeGreaterThan(0);
  });

  it('should return user info when managerAuth is set', async () => {
    const result = await fetchLibraryFileList({ managerAuth: 1 });

    expect(result.fileDatas).toBeDefined();
    expect(result.user).toBeDefined();
  });
});

describe('答卷统计 API - fetchAnswerStats', () => {
  it('should return answer statistics', async () => {
    const result = await fetchAnswerStats();

    expect(result).toBeDefined();
    expect(result.questionCount).toBeDefined();
    expect(result.answerCount).toBeDefined();
    expect(result.userCount).toBeDefined();
  });
});

describe('问题 API - fetchAnswerQuestionList', () => {
  it('should return question list', async () => {
    const result = await fetchAnswerQuestionList({ pageNo: 1, pageSize: 10 });

    expect(result.list).toBeDefined();
    expect(result.total).toBeGreaterThan(0);
  });

  it('should filter by category', async () => {
    const result = await fetchAnswerQuestionList({ categoryId: 'it' });

    expect(result.list).toBeDefined();
  });

  it('should sort by hot', async () => {
    const result = await fetchAnswerQuestionList({ sortBy: 'hot' });

    expect(result.list).toBeDefined();
  });
});

describe('fetchAnswerQuestionDetail - 获取问题详情', () => {
  it('should return question detail', async () => {
    const result = await fetchAnswerQuestionDetail('q_1');

    expect(result).toBeDefined();
    expect(result.id).toBe('q_1');
    expect(result.questionTitle).toBeDefined();
  });
});

describe('createAnswerQuestion - 创建问题', () => {
  it('should create question successfully', async () => {
    const data = {
      categoryId: 'it',
      title: '测试问题',
      content: '<p>这是问题内容</p>',
      tags: ['JavaScript'],
    };
    const result = await createAnswerQuestion(data);

    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
  });
});

describe('updateAnswerQuestion - 更新问题', () => {
  it('should update question successfully', async () => {
    const data = { title: '更新后的标题' };
    const result = await updateAnswerQuestion('q_1', data);

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('deleteAnswerQuestion - 删除问题', () => {
  it('should delete question successfully', async () => {
    const result = await deleteAnswerQuestion('q_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('回答 API - fetchAnswerList', () => {
  it('should return answer list', async () => {
    const result = await fetchAnswerList({
      questionId: 'q_1',
      pageNo: 1,
      pageSize: 10,
    });

    expect(result.list).toBeDefined();
    expect(result.total).toBeGreaterThan(0);
  });
});

describe('createAnswer - 创建回答', () => {
  it('should create answer successfully', async () => {
    const data = {
      questionId: 'q_1',
      content: '<p>这是我的回答</p>',
    };
    const result = await createAnswer(data);

    expect(result).toBeDefined();
    expect(result.id).toBeDefined();
  });
});

describe('updateAnswer - 更新回答', () => {
  it('should update answer successfully', async () => {
    const data = { content: '更新后的回答' };
    const result = await updateAnswer('a_1', data);

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('deleteAnswer - 删除回答', () => {
  it('should delete answer successfully', async () => {
    const result = await deleteAnswer('a_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('acceptAnswer - 采纳回答', () => {
  it('should accept answer successfully', async () => {
    const result = await acceptAnswer('a_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('likeAnswer - 点赞回答', () => {
  it('should like answer successfully', async () => {
    const result = await likeAnswer('a_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('dislikeAnswer - 踩回答', () => {
  it('should dislike answer successfully', async () => {
    const result = await dislikeAnswer('a_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('favoriteAnswer - 收藏回答', () => {
  it('should favorite answer successfully', async () => {
    const result = await favoriteAnswer('a_1');

    expect(result).toBeDefined();
    expect(result.code).toBe(0);
  });
});

describe('排行榜 API - fetchQuestionRanking', () => {
  it('should return question ranking by hot', async () => {
    const result = await fetchQuestionRanking('hot', 5);

    expect(result).toBeDefined();
    expect(result.length).toBeLessThanOrEqual(5);
  });

  it('should return question ranking by new', async () => {
    const result = await fetchQuestionRanking('new', 10);

    expect(result).toBeDefined();
  });
});

describe('fetchUserRanking - 获取用户排行榜', () => {
  it('should return user ranking by accepted', async () => {
    const result = await fetchUserRanking('accepted', 5);

    expect(result).toBeDefined();
    expect(result.length).toBeLessThanOrEqual(5);
  });

  it('should return user ranking by answers', async () => {
    const result = await fetchUserRanking('answers', 10);

    expect(result).toBeDefined();
  });

  it('should return user ranking by likes', async () => {
    const result = await fetchUserRanking('likes', 10);

    expect(result).toBeDefined();
  });
});

describe('fetchAnswerHotTags - 获取热门标签', () => {
  it('should return hot tags', async () => {
    const result = await fetchAnswerHotTags(10);

    expect(result).toBeDefined();
    expect(result.length).toBeLessThanOrEqual(10);
    expect(result[0].name).toBeDefined();
  });

  it('should return default 20 tags', async () => {
    const result = await fetchAnswerHotTags();

    expect(result).toBeDefined();
    expect(result.length).toBeLessThanOrEqual(20);
  });
});

describe('fetchAnswerExperts - 获取专家列表', () => {
  it('should return expert list', async () => {
    const result = await fetchAnswerExperts(5);

    expect(result).toBeDefined();
    expect(result.length).toBeLessThanOrEqual(5);
    expect(result[0].userName).toBeDefined();
  });

  it('should return default 10 experts', async () => {
    const result = await fetchAnswerExperts();

    expect(result).toBeDefined();
    expect(result.length).toBeLessThanOrEqual(10);
  });
});

describe('使用 vi.spyOn 模拟 Promise 函数', () => {
  it('should mock fetchTenderList', async () => {
    const mockData = {
      list: [{ id: 'mock_1', tenderTitle: '模拟招标' }],
      total: 1,
      pageNo: 1,
      pageSize: 10,
    };
    const spy = vi.spyOn({ fetchTenderList }, 'fetchTenderList').mockResolvedValue(mockData);

    const result = await fetchTenderList({ pageNo: 1, pageSize: 10 });
    expect(result).toEqual(mockData);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('should mock fetchTenderStats', async () => {
    const mockData = {
      total: 100,
      todayNew: 10,
      totalBudget: 1000000,
      opportunities: 50,
    };
    const spy = vi.spyOn({ fetchTenderStats }, 'fetchTenderStats').mockResolvedValue(mockData);

    const result = await fetchTenderStats();
    expect(result).toEqual(mockData);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('should mock fetchAnswerStats', async () => {
    const mockData = {
      questionCount: 200,
      answerCount: 500,
      userCount: 100,
      acceptedCount: 150,
      todayNewQuestions: 20,
    };
    const spy = vi.spyOn({ fetchAnswerStats }, 'fetchAnswerStats').mockResolvedValue(mockData);

    const result = await fetchAnswerStats();
    expect(result).toEqual(mockData);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });

  it('should mock fetchBannerList', async () => {
    const mockData = [
      { id: 1, image: 'banner1.jpg', title: 'Banner 1' },
      { id: 2, image: 'banner2.jpg', title: 'Banner 2' },
    ];
    const spy = vi.spyOn({ fetchBannerList }, 'fetchBannerList').mockResolvedValue(mockData);

    const result = await fetchBannerList();
    expect(result).toEqual(mockData);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
