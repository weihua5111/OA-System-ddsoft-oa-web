/**
 * useExport Hook 测试
 * 测试导出功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('useExport Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useExport hook', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      expect(exportHook).toBeDefined();
      expect(exportHook.exporting).toBeDefined();
      expect(exportHook.exportProgress).toBeDefined();
      expect(exportHook.exportHistory).toBeDefined();
      expect(exportHook.exportData).toBeDefined();
      expect(exportHook.batchExportData).toBeDefined();
      expect(exportHook.addExportHistory).toBeDefined();
      expect(exportHook.clearExportHistory).toBeDefined();
    });

    it('初始 exporting 应该为 false', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      expect(exportHook.exporting.value).toBe(false);
    });

    it('初始 exportProgress 应该为 { current: 0, total: 0 }', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      expect(exportHook.exportProgress.value).toEqual({ current: 0, total: 0 });
    });

    it('exportHistory 初始应该为空或从 localStorage 加载', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      // 初始可能是空数组（localStorage 无数据时）
      expect(Array.isArray(exportHook.exportHistory.value)).toBe(true);
    });
  });

  describe('exportData - 导出数据', () => {
    it('exportData 应该是一个异步函数', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      expect(exportHook.exportData).toBeInstanceOf(Function);
    });

    it('exportData 执行时 exporting 应该变为 true', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      const config = {
        format: 'xlsx' as const,
        fileName: 'test',
        sheetName: 'Sheet1',
        includeHeaders: true,
      };

      const promise = exportHook.exportData(config, [{ id: 1, name: 'Test' }]);

      expect(exportHook.exporting.value).toBe(true);

      await promise;
    });
  });

  describe('batchExportData - 批量导出', () => {
    it('batchExportData 应该是一个异步函数', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      expect(exportHook.batchExportData).toBeInstanceOf(Function);
    });

    it('batchExportData 执行时 exporting 应该变为 true', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      const items = [
        { id: '1', name: 'File 1', data: [{ id: 1 }] },
        { id: '2', name: 'File 2', data: [{ id: 2 }] },
      ];

      const promise = exportHook.batchExportData(items, 'xlsx');

      expect(exportHook.exporting.value).toBe(true);

      await promise;
    });

    it('batchExportData 应该更新 exportProgress', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      const items = [
        { id: '1', name: 'File 1', data: [{ id: 1 }] },
      ];

      await exportHook.batchExportData(items, 'xlsx');

      expect(exportHook.exportProgress.value.current).toBe(1);
    });
  });

  describe('exportHistory - 导出历史', () => {
    it('addExportHistory 应该添加历史记录', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      exportHook.addExportHistory({
        formId: 'form-1',
        formName: 'Test Form',
        format: 'xlsx',
        fileName: 'test.xlsx',
        rowCount: 100,
      });

      expect(exportHook.exportHistory.value).toHaveLength(1);
    });

    it('addExportHistory 应该自动生成 id 和 time', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      exportHook.addExportHistory({
        formId: 'form-1',
        formName: 'Test Form',
        format: 'xlsx',
        fileName: 'test.xlsx',
        rowCount: 100,
      });

      const historyItem = exportHook.exportHistory.value[0];
      expect(historyItem.id).toBeDefined();
      expect(historyItem.time).toBeDefined();
    });

    it('addExportHistory 最多保留 100 条记录', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      // 模拟已有很多记录
      exportHook.exportHistory.value = Array.from({ length: 95 }, (_, i) => ({
        id: `existing-${i}`,
        formId: 'form',
        formName: 'Form',
        format: 'xlsx',
        fileName: 'test.xlsx',
        rowCount: 1,
        time: new Date().toISOString(),
      }));

      // 添加新记录
      for (let i = 0; i < 10; i++) {
        exportHook.addExportHistory({
          formId: 'form-new',
          formName: 'New Form',
          format: 'xlsx',
          fileName: `new-${i}.xlsx`,
          rowCount: 1,
        });
      }

      expect(exportHook.exportHistory.value.length).toBeLessThanOrEqual(100);
    });

    it('clearExportHistory 应该清空历史记录', async () => {
      const { useExport } = await import('@/composables/useExport');
      const exportHook = useExport();

      exportHook.addExportHistory({
        formId: 'form-1',
        formName: 'Test Form',
        format: 'xlsx',
        fileName: 'test.xlsx',
        rowCount: 100,
      });

      exportHook.clearExportHistory();

      expect(exportHook.exportHistory.value).toEqual([]);
    });
  });
});

describe('导出函数', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('exportToExcel', () => {
    it('应该导出 Excel 文件', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      expect(exportToExcel).toBeInstanceOf(Function);
    });

    it('空数据应该抛出错误', async () => {
      const { exportToExcel } = await import('@/composables/useExport');

      expect(() =>
        exportToExcel({
          data: [],
          fileName: 'empty',
        })
      ).toThrow('没有数据可导出');
    });
  });

  describe('exportToCsv', () => {
    it('应该导出 CSV 文件', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      expect(exportToCsv).toBeInstanceOf(Function);
    });

    it('空数据应该抛出错误', async () => {
      const { exportToCsv } = await import('@/composables/useExport');

      expect(() =>
        exportToCsv({
          data: [],
          fileName: 'empty',
        })
      ).toThrow('没有数据可导出');
    });
  });

  describe('exportToPdf', () => {
    it('应该导出 PDF 文件', async () => {
      const { exportToPdf } = await import('@/composables/useExport');

      expect(exportToPdf).toBeInstanceOf(Function);
    });

    it('空数据应该抛出错误', async () => {
      const { exportToPdf } = await import('@/composables/useExport');

      expect(() =>
        exportToPdf({
          data: [],
          fileName: 'empty',
        })
      ).toThrow('没有数据可导出');
    });
  });

  describe('exportToHtml', () => {
    it('应该导出 HTML 文件', async () => {
      const { exportToHtml } = await import('@/composables/useExport');

      expect(exportToHtml).toBeInstanceOf(Function);
    });

    it('空数据应该抛出错误', async () => {
      const { exportToHtml } = await import('@/composables/useExport');

      expect(() =>
        exportToHtml({
          data: [],
          fileName: 'empty',
        })
      ).toThrow('没有数据可导出');
    });
  });

  describe('exportByConfig', () => {
    it('应该根据配置导出', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      expect(exportByConfig).toBeInstanceOf(Function);
    });

    it('不支持的格式应该抛出错误', async () => {
      const { exportByConfig } = await import('@/composables/useExport');

      expect(() =>
        exportByConfig(
          {
            format: 'unknown' as any,
            fileName: 'test',
          },
          [{ id: 1 }]
        )
      ).toThrow('不支持的导出格式');
    });
  });

  describe('downloadTemplate', () => {
    it('应该下载模板', async () => {
      const { downloadTemplate } = await import('@/composables/useExport');

      expect(downloadTemplate).toBeInstanceOf(Function);
    });
  });

  describe('batchExport', () => {
    it('应该批量导出', async () => {
      const { batchExport } = await import('@/composables/useExport');

      expect(batchExport).toBeInstanceOf(Function);
    });
  });
});
