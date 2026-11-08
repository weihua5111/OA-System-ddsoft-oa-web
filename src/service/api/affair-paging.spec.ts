import { describe, expect, it } from 'vitest';
import type { AffairTaskList } from '@/types/api/affair-progress';
import { AFFAIR_MAX_RECORDS, AFFAIR_PAGE_SIZE, collectAffairPages, nextAffairPage } from './affair-paging';

function makePage(total: number | string, count: number, offset = 0): AffairTaskList {
  return {
    list: Array.from({ length: count }, (_, i) => ({ sn: `SN-${offset + i}` })),
    total,
    pageNum: 1,
    pageSize: AFFAIR_PAGE_SIZE
  };
}

describe('办件分页取全的配置', () => {
  it('单页有上限，累计也有上限', () => {
    expect(AFFAIR_PAGE_SIZE).toBe(100);
    expect(AFFAIR_MAX_RECORDS).toBe(1000);
  });
});

describe('nextAffairPage 翻页边界', () => {
  it('总数不足一页时只请求一次', () => {
    expect(nextAffairPage([makePage(3, 3)])).toBeNull();
  });

  it('总数超过一页时按页递增，取满后停止', () => {
    const pages = [makePage(250, 100)];
    expect(nextAffairPage(pages)).toBe(2);
    pages.push(makePage(250, 100));
    expect(nextAffairPage(pages)).toBe(3);
    pages.push(makePage(250, 50));
    expect(nextAffairPage(pages)).toBeNull();
  });

  it('total 是字符串（实测契约）时同样能正确翻页', () => {
    const pages = [makePage('250', 100)];
    expect(nextAffairPage(pages)).toBe(2);
    pages.push(makePage('250', 100));
    expect(nextAffairPage(pages)).toBe(3);
  });

  it('触及累计硬上限后停止，不再翻页', () => {
    const pages = Array.from({ length: 10 }, (_, i) => makePage(5000, 100, i * 100));
    expect(pages.reduce((n, p) => n + p.list.length, 0)).toBe(AFFAIR_MAX_RECORDS);
    expect(nextAffairPage(pages)).toBeNull();
  });

  it('服务端返回空页时立即停止，不会死循环', () => {
    expect(nextAffairPage([makePage(250, 100), makePage(250, 0)])).toBeNull();
  });

  it('total 缺失 / 为 0 / 非法字符串时停止', () => {
    expect(nextAffairPage([makePage(0, 2)])).toBeNull();
    expect(nextAffairPage([makePage('', 2)])).toBeNull();
    expect(nextAffairPage([makePage('abc', 2)])).toBeNull();
  });

  it('list 缺失时不抛异常', () => {
    expect(nextAffairPage([{ total: 10, pageNum: 1, pageSize: 100 } as AffairTaskList])).toBeNull();
  });
});

describe('collectAffairPages 聚合与截断标记', () => {
  it('取全时按页顺序拼接，truncated 为 false', () => {
    const result = collectAffairPages([makePage(150, 100, 0), makePage(150, 50, 100)]);
    expect(result.tasks).toHaveLength(150);
    expect(result.total).toBe(150);
    expect(result.truncated).toBe(false);
    expect(result.tasks[0].sn).toBe('SN-0');
    expect(result.tasks[149].sn).toBe('SN-149');
  });

  it('字符串 total 也能归一化', () => {
    const result = collectAffairPages([makePage('250', 100)]);
    expect(result.total).toBe(250);
    expect(result.truncated).toBe(true);
  });

  it('触顶或空页提前结束时如实标记 truncated，不静默当完整结果', () => {
    const pages = Array.from({ length: 10 }, (_, i) => makePage(5000, 100, i * 100));
    const result = collectAffairPages(pages);
    expect(result.tasks).toHaveLength(1000);
    expect(result.total).toBe(5000);
    expect(result.truncated).toBe(true);
  });

  it('无任何分页时返回空结果且不截断', () => {
    expect(collectAffairPages([])).toEqual({ tasks: [], total: 0, truncated: false });
  });
});
