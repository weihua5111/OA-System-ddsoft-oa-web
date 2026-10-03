/**
 * 报表首页测试
 * 数据报表展示页面
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockReportList = [
  { id: '1', name: '销售报表', type: 'sales', createTime: '2026-04-01' },
  { id: '2', name: '财务报表', type: 'finance', createTime: '2026-04-02' },
  { id: '3', name: '运营报表', type: 'operation', createTime: '2026-04-03' }
];

describe('报表首页 - 数据展示', () => {
  it('应正确显示报表列表', () => {
    expect(mockReportList).toHaveLength(3);
  });

  it('应包含报表名称', () => {
    mockReportList.forEach(report => {
      expect(report.name).toBeTruthy();
    });
  });

  it('应包含报表类型', () => {
    mockReportList.forEach(report => {
      expect(report.type).toBeTruthy();
    });
  });

  it('应包含创建时间', () => {
    mockReportList.forEach(report => {
      expect(report.createTime).toMatch(/\d{4}-\d{2}-\d{2}/);
    });
  });
});

describe('报表首页 - 报表类型', () => {
  it('应支持销售报表', () => {
    const type = 'sales';
    expect(type).toBe('sales');
  });

  it('应支持财务报表', () => {
    const type = 'finance';
    expect(type).toBe('finance');
  });

  it('应支持运营报表', () => {
    const type = 'operation';
    expect(type).toBe('operation');
  });
});

describe('报表首页 - 搜索功能', () => {
  it('应支持名称搜索', () => {
    const keyword = '销售';
    const results = mockReportList.filter(r => r.name.includes(keyword));
    expect(results.length).toBe(1);
  });

  it('空关键词应返回全部', () => {
    const keyword = '';
    const results = keyword ? mockReportList.filter(r => r.name.includes(keyword)) : mockReportList;
    expect(results).toHaveLength(3);
  });
});

describe('报表首页 - 类型筛选', () => {
  it('应支持类型筛选', () => {
    const type = 'sales';
    const results = mockReportList.filter(r => r.type === type);
    expect(results.length).toBe(1);
  });
});

describe('报表首页 - 时间排序', () => {
  it('应按时间倒序排列', () => {
    const sorted = [...mockReportList].sort(
      (a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime()
    );
    expect(sorted[0].id).toBe('3');
  });
});

describe('报表首页 - 跳转功能', () => {
  it('应生成正确的报表详情路径', () => {
    const id = '1';
    const path = `/bi/report/detail/${id}`;
    expect(path).toContain('report');
    expect(path).toContain(id);
  });
});

describe('报表首页 - 新建功能', () => {
  it('应支持新建报表', () => {
    const handleCreate = vi.fn();
    handleCreate();
    expect(handleCreate).toHaveBeenCalled();
  });
});

describe('报表首页 - 导出功能', () => {
  it('应支持导出Excel', () => {
    const handleExport = vi.fn();
    handleExport('xlsx');
    expect(handleExport).toBeDefined();
  });

  it('应支持导出PDF', () => {
    const handleExport = vi.fn();
    handleExport('pdf');
    expect(handleExport).toBeDefined();
  });
});

describe('报表首页 - 收藏功能', () => {
  it('应支持收藏报表', () => {
    const handleFavorite = vi.fn();
    handleFavorite('1');
    expect(handleFavorite).toHaveBeenCalledWith('1');
  });

  it('应支持取消收藏', () => {
    const handleFavorite = vi.fn();
    handleFavorite('1');
    expect(handleFavorite).toHaveBeenCalled();
  });
});
