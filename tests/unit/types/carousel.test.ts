/**
 * 轮播图类型定义测试
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import type {
  CAROUSEL_TYPE_OPTIONS,
  CarouselBatchSortParams,
  CarouselImportParams,
  CarouselListResp,
  CarouselQuery,
  CarouselSaveParams,
  HomeCarousel,
  STATUS_OPTIONS,
  TARGET_OPTIONS
} from '@/types/api/carousel';

describe('carousel.ts 类型定义测试', () => {
  describe('HomeCarousel 轮播图', () => {
    it('应该允许创建完整的轮播图对象', () => {
      const carousel: HomeCarousel = {
        id: 1,
        title: '首页横幅',
        imageUrl: 'https://example.com/banner.jpg',
        linkUrl: 'https://example.com/target',
        target: '_blank',
        sortOrder: 1,
        status: 1,
        remark: '首页主横幅',
        createBy: 'admin',
        createTime: '2026-04-01 10:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-01 10:00:00'
      };

      expect(carousel.title).toBe('首页横幅');
      expect(carousel.imageUrl).toBe('https://example.com/banner.jpg');
      expect(carousel.target).toBe('_blank');
      expect(carousel.sortOrder).toBe(1);
      expect(carousel.status).toBe(1);
    });

    it('应该允许创建最小化的轮播图对象', () => {
      const carousel: HomeCarousel = {
        title: '首页横幅',
        imageUrl: 'https://example.com/banner.jpg'
      };

      expect(carousel.title).toBe('首页横幅');
      expect(carousel.id).toBeUndefined();
      expect(carousel.linkUrl).toBeUndefined();
    });

    it('应该正确验证状态值', () => {
      const hiddenCarousel: HomeCarousel = { title: '隐藏', imageUrl: 'url', status: 0 };
      const visibleCarousel: HomeCarousel = { title: '显示', imageUrl: 'url', status: 1 };

      expect(hiddenCarousel.status).toBe(0);
      expect(visibleCarousel.status).toBe(1);
    });
  });

  describe('CarouselQuery 轮播图查询参数', () => {
    it('应该支持完整的查询参数', () => {
      const query: CarouselQuery = {
        pageNum: 1,
        pageSize: 10,
        title: '首页',
        status: 1
      };

      expect(query.pageNum).toBe(1);
      expect(query.pageSize).toBe(10);
      expect(query.title).toBe('首页');
    });

    it('应该支持空查询', () => {
      const query: CarouselQuery = {};

      expect(query.pageNum).toBeUndefined();
      expect(query.title).toBeUndefined();
    });
  });

  describe('CarouselListResp 轮播图列表响应', () => {
    it('应该正确表示轮播图列表响应', () => {
      const resp: CarouselListResp = {
        list: [
          { title: '横幅1', imageUrl: 'url1' },
          { title: '横幅2', imageUrl: 'url2' },
          { title: '横幅3', imageUrl: 'url3' }
        ],
        total: 100,
        pageNum: 1,
        pageSize: 10
      };

      expect(resp.list).toHaveLength(3);
      expect(resp.total).toBe(100);
    });
  });

  describe('CarouselSaveParams 轮播图保存参数', () => {
    it('应该支持创建新轮播图', () => {
      const params: CarouselSaveParams = {
        title: '新建横幅',
        imageUrl: 'https://example.com/new.jpg',
        linkUrl: 'https://example.com/new',
        target: '_self',
        sortOrder: 1,
        status: 1,
        remark: '新横幅备注'
      };

      expect(params.title).toBe('新建横幅');
      expect(params.id).toBeUndefined();
    });

    it('应该支持更新现有轮播图', () => {
      const params: CarouselSaveParams = {
        id: 1,
        title: '更新横幅',
        imageUrl: 'https://example.com/updated.jpg'
      };

      expect(params.id).toBe(1);
      expect(params.title).toBe('更新横幅');
    });
  });

  describe('CarouselBatchSortParams 轮播图批量排序参数', () => {
    it('应该正确表示批量排序参数', () => {
      const params: CarouselBatchSortParams = {
        ids: [3, 1, 2, 5, 4]
      };

      expect(params.ids).toHaveLength(5);
      expect(params.ids[0]).toBe(3);
    });
  });

  describe('CarouselImportParams 轮播图导入参数', () => {
    it('应该支持文件导入', () => {
      const file = new File(['test'], 'carousel.xlsx', {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const params: CarouselImportParams = {
        file
      };

      expect(params.file).toBeDefined();
    });
  });

  describe('STATUS_OPTIONS 状态选项', () => {
    it('应该包含正确的状态选项', () => {
      expect(STATUS_OPTIONS).toHaveLength(2);
      expect(STATUS_OPTIONS[0]).toEqual({ value: 1, label: '显示' });
      expect(STATUS_OPTIONS[1]).toEqual({ value: 0, label: '隐藏' });
    });

    it('应该使用const断言', () => {
      const status = STATUS_OPTIONS[0];
      expect(status.value).toBe(1);
    });
  });

  describe('TARGET_OPTIONS 跳转方式选项', () => {
    it('应该包含正确的跳转方式选项', () => {
      expect(TARGET_OPTIONS).toHaveLength(2);
      expect(TARGET_OPTIONS[0]).toEqual({ value: '_self', label: '当前窗口' });
      expect(TARGET_OPTIONS[1]).toEqual({ value: '_blank', label: '新窗口' });
    });
  });

  describe('CAROUSEL_TYPE_OPTIONS 轮播图类型选项', () => {
    it('应该包含正确的类型选项', () => {
      expect(CAROUSEL_TYPE_OPTIONS).toHaveLength(3);
      expect(CAROUSEL_TYPE_OPTIONS[0]).toEqual({ value: 'banner', label: 'Banner' });
      expect(CAROUSEL_TYPE_OPTIONS[1]).toEqual({ value: 'advertisement', label: '广告' });
      expect(CAROUSEL_TYPE_OPTIONS[2]).toEqual({ value: 'notice', label: '公告' });
    });
  });
});
