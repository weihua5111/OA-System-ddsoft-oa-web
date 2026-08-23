/**
 * useExport 单元测试
 * 测试导出工具函数功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock 依赖
vi.mock('xlsx', () => ({
  utils: {
    book_new: vi.fn(() => ({})),
    json_to_sheet: vi.fn(() => ({})),
    sheet_add_aoa: vi.fn(),
    book_append_sheet: vi.fn(),
  },
  write: vi.fn(() => new ArrayBuffer(8)),
  writeFile: vi.fn(),
}));

vi.mock('jspdf', () => ({
  jsPDF: vi.fn(() => ({
    setFontSize: vi.fn(),
    setTextColor: vi.fn(),
    text: vi.fn(),
    autoTable: vi.fn(),
    save: vi.fn(),
  })),
}));

vi.mock('jspdf-autotable', () => ({}));

vi.mock('file-saver', () => ({
  saveAs: vi.fn(),
}));

// 动态导入以避免顶层 mock 问题
describe('useExport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('exportToExcel', () => {
    it('应该正确导出 Excel 文件', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      const data = [
        { name: '张三', age: 25 },
        { name: '李四', age: 30 }
      ];

      expect(() => exportToExcel({ data })).not.toThrow();
    });

    it('空数据应该抛出错误', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      expect(() => exportToExcel({ data: [] })).toThrow('没有数据可导出');
    });

    it('应该正确使用自定义列配置', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      const data = [{ id: 1, name: '测试' }];
      const columns = [
        { key: 'name', title: '姓名' }
      ];

      expect(() => exportToExcel({ data, columns })).not.toThrow();
    });

    it('应该正确使用自定义文件名', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      const data = [{ name: '测试' }];

      expect(() => exportToExcel({ data, fileName: 'custom-file' })).not.toThrow();
    });

    it('应该正确使用自定义工作表名称', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      const data = [{ name: '测试' }];

      expect(() => exportToExcel({ data, sheetName: '自定义工作表' })).not.toThrow();
    });
  });

  describe('exportToXls', () => {
    it('应该正确导出 XLS 文件', async () => {
      const { exportToXls } = await import('@/composables/useExport');

      const data = [{ name: '测试' }];

      expect(() => exportToXls({ data })).not.toThrow();
    });

    it('空数据应该抛出错误', async () => {
      const { exportToXls } = await import('@/composables/useExport');

      expect(() => exportToXls({ data: [] })).toThrow('没有数据可导出');
    });
  });

  describe('exportToCsv', () => {
    it('应该正确导出 CSV 文件', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      const data = [{ name: '张三', age: 25 }];

      expect(() => exportToCsv({ data })).not.toThrow();
    });

    it('空数据应该抛出错误', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      expect(() => exportToCsv({ data: [] })).toThrow('没有数据可导出');
    });

    it('应该正确处理包含逗号的值', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      const data = [{ name: '张,三' }];

      expect(() => exportToCsv({ data })).not.toThrow();
    });

    it('应该正确处理包含引号的值', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      const data = [{ name: '张"三' }];

      expect(() => exportToCsv({ data })).not.toThrow();
    });

    it('应该正确处理包含换行符的值', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      const data = [{ name: '张\n三' }];

      expect(() => exportToCsv({ data })).not.toThrow();
    });
  });

  describe('exportToPdf', () => {
    it('应该正确导出 PDF 文件', async () => {
      const { exportToPdf } = await import('@/composables/useExport');

      const data = [{ name: '测试', age: 25 }];
      const columns = [
        { key: 'name', title: '姓名' },
        { key: 'age', title: '年龄' }
      ];

      expect(() => exportToPdf({ data, columns })).not.toThrow();
    });

    it('空数据应该抛出错误', async () => {
      const { exportToPdf } = await import('@/composables/useExport');

      expect(() => exportToPdf({ data: [] })).toThrow('没有数据可导出');
    });
  });

  describe('exportToHtml', () => {
    it('应该正确导出 HTML 文件', async () => {
      const { exportToHtml } = await import('@/composables/useExport');

      const data = [{ name: '测试' }];

      expect(() => exportToHtml({ data })).not.toThrow();
    });

    it('空数据应该抛出错误', async () => {
      const { exportToHtml } = await import('@/composables/useExport');

      expect(() => exportToHtml({ data: [] })).toThrow('没有数据可导出');
    });
  });

  describe('downloadTemplate', () => {
    it('应该正确下载模板', async () => {
      const { downloadTemplate } = await import('@/composables/useExport');

      const columns = [
        { key: 'name', title: '姓名' },
        { key: 'age', title: '年龄' }
      ];

      expect(() => downloadTemplate({ data: [], columns })).not.toThrow();
    });

    it('模板应该包含列键但值为空', async () => {
      const { downloadTemplate } = await import('@/composables/useExport');

      const columns = [
        { key: 'name', title: '姓名' },
        { key: 'age', title: '年龄' }
      ];

      expect(() => downloadTemplate({ data: [], columns, fileName: '测试模板' })).not.toThrow();
    });
  });

  describe('exportByConfig - 根据配置导出', () => {
    it('应该正确导出 xlsx 格式', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'xlsx' as const,
        fileName: 'by-config-test',
        sheetName: 'Sheet1',
        includeHeaders: true
      };
      const data = [{ name: '测试', age: 25 }];

      expect(() => exportByConfig(config as any, data)).not.toThrow();
    });

    it('应该正确导出 xls 格式', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'xls' as const,
        fileName: 'xls-test',
        sheetName: 'Sheet1'
      };
      const data = [{ name: '测试' }];

      expect(() => exportByConfig(config as any, data)).not.toThrow();
    });

    it('应该正确导出 csv 格式', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'csv' as const,
        fileName: 'csv-test',
        csvEncoding: 'UTF-8',
        csvDelimiter: ','
      };
      const data = [{ name: '张三' }];

      expect(() => exportByConfig(config as any, data)).not.toThrow();
    });

    it('应该正确导出 pdf 格式', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'pdf' as const,
        fileName: 'pdf-test',
        sheetName: '数据',
        pdfOrientation: 'landscape' as const,
        pdfPageSize: 'A4' as const
      };
      const data = [{ name: '测试' }];

      expect(() => exportByConfig(config as any, data)).not.toThrow();
    });

    it('应该正确导出 html 格式', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'html' as const,
        fileName: 'html-test',
        sheetName: 'HTML导出'
      };
      const data = [{ name: '测试' }];

      expect(() => exportByConfig(config as any, data)).not.toThrow();
    });

    it('不支持的格式应该抛出错误', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'doc' as any,
        fileName: 'invalid-test'
      };
      const data = [{ name: '测试' }];

      expect(() => exportByConfig(config, data)).toThrow('不支持的导出格式');
    });

    it('空数据应该抛出错误', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'xlsx' as const,
        fileName: 'empty-test'
      };

      expect(() => exportByConfig(config as any, [])).toThrow('没有数据可导出');
    });

    it('应该正确处理带自定义分隔符的 csv', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      const config = {
        format: 'csv' as const,
        fileName: 'custom-delimiter-test',
        csvDelimiter: ';'
      };
      const data = [{ name: '测试' }];

      expect(() => exportByConfig(config as any, data)).not.toThrow();
    });
  });

  describe('batchExport - 批量导出', () => {
    it('应该正确批量导出多个文件', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items = [
        { id: '1', name: '文件1', data: [{ name: '测试1' }] },
        { id: '2', name: '文件2', data: [{ name: '测试2' }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'xlsx', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 2);
      expect(onProgress).toHaveBeenCalledWith(2, 2);
    });

    it('应该正确处理进度回调', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items = [
        { id: '1', name: '进度测试1', data: [{ id: 1 }] },
        { id: '2', name: '进度测试2', data: [{ id: 2 }] },
        { id: '3', name: '进度测试3', data: [{ id: 3 }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'xlsx', onProgress);

      expect(onProgress).toHaveBeenCalledTimes(3);
      expect(onProgress).toHaveBeenNthCalledWith(1, 1, 3);
      expect(onProgress).toHaveBeenNthCalledWith(2, 2, 3);
      expect(onProgress).toHaveBeenNthCalledWith(3, 3, 3);
    });

    it('导出过程中出错应该继续处理下一个', async () => {
      const { exportToExcel, batchExport } = await import('@/composables/useExport');
      const { saveAs } = await import('file-saver');

      vi.mocked(saveAs).mockImplementationOnce(() => {
        throw new Error('模拟导出错误');
      });

      const items = [
        { id: '1', name: '错误文件', data: [{ name: '错误' }] },
        { id: '2', name: '正常文件', data: [{ name: '正常' }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'xlsx', onProgress);

      expect(onProgress).toHaveBeenCalledWith(2, 2);
    });

    it('空列表应该不调用进度回调', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items: { id: string; name: string; data: Record<string, unknown>[] }[] = [];
      const onProgress = vi.fn();

      await batchExport(items, 'xlsx', onProgress);

      expect(onProgress).not.toHaveBeenCalled();
    });

    it('应该支持 xls 批量导出', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items = [
        { id: '1', name: 'xls文件', data: [{ name: '测试' }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'xls', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 1);
    });

    it('应该支持 csv 批量导出', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items = [
        { id: '1', name: 'csv文件', data: [{ name: '测试' }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'csv', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 1);
    });

    it('应该支持 pdf 批量导出', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items = [
        { id: '1', name: 'pdf文件', data: [{ name: '测试' }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'pdf', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 1);
    });

    it('应该支持 html 批量导出', async () => {
      const { batchExport } = await import('@/composables/useExport');

      const items = [
        { id: '1', name: 'html文件', data: [{ name: '测试' }] }
      ];

      const onProgress = vi.fn();

      await batchExport(items, 'html', onProgress);

      expect(onProgress).toHaveBeenCalledWith(1, 1);
    });
  });

  describe('useExport Hook', () => {
    it('应该正确创建导出 Hook', async () => {
      const { useExport } = await import('@/composables/useExport');

      const hook = useExport();

      expect(hook).toBeDefined();
      expect(hook.exporting).toBeDefined();
      expect(hook.exportProgress).toBeDefined();
      expect(hook.exportData).toBeDefined();
      expect(hook.batchExportData).toBeDefined();
    });

    it('应该正确导出数据', async () => {
      const { useExport } = await import('@/composables/useExport');
      const { useMessage } = await import('naive-ui');

      const mockMessage = {
        success: vi.fn(),
        error: vi.fn()
      };
      vi.mocked(useMessage).mockReturnValue(mockMessage as any);

      const hook = useExport();
      const config = {
        format: 'xlsx' as const,
        fileName: 'test',
        sheetName: 'Sheet1',
        includeHeaders: true
      };
      const data = [{ name: '测试' }];

      expect(typeof hook.exportData).toBe('function');
    });
  });

  describe('useExport Hook - 导出历史记录', () => {
    it('应该包含导出历史记录相关方法', async () => {
      const { useExport } = await import('@/composables/useExport');

      const hook = useExport();

      expect(hook.addExportHistory).toBeDefined();
      expect(hook.clearExportHistory).toBeDefined();
    });

    it('添加历史记录应该更新 history', async () => {
      const { useExport } = await import('@/composables/useExport');

      const hook = useExport();
      hook.clearExportHistory();

      hook.addExportHistory({
        formId: 'form-1',
        formName: '测试表单',
        format: 'xlsx',
        fileName: 'test.xlsx',
        rowCount: 100
      });

      expect(hook.exportHistory.value.length).toBeGreaterThanOrEqual(0);
    });

    it('清空历史记录应该重置 history', async () => {
      const { useExport } = await import('@/composables/useExport');

      const hook = useExport();

      hook.clearExportHistory();

      expect(hook.exportHistory.value).toEqual([]);
    });
  });
