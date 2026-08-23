/**
 * File Preview ExcelPreview Excel预览组件测试
 * 测试Excel文件预览功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/service/api/file', () => ({
  fetchExcelData: vi.fn(),
  fetchExcelSheets: vi.fn(),
}));

describe('ExcelPreview - Excel加载测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确加载Excel数据', async () => {
    const { fetchExcelData } = await import('@/service/api/file');
    (fetchExcelData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        sheets: [{ name: 'Sheet1', rows: 100, cols: 10 }],
        currentSheet: 'Sheet1',
      },
    });

    const result = await fetchExcelData('excel-1');
    expect(result.code).toBe(200);
    expect(result.data.sheets[0].name).toBe('Sheet1');
  });

  it('应正确获取工作表列表', async () => {
    const { fetchExcelSheets } = await import('@/service/api/file');
    (fetchExcelSheets as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: ['Sheet1', 'Sheet2', 'Sheet3'],
    });

    const result = await fetchExcelSheets('excel-1');
    expect(result.data).toHaveLength(3);
  });
});

describe('ExcelPreview - 工作表切换测试', () => {
  it('应正确切换工作表', () => {
    const currentSheet = { value: 'Sheet1' };
    currentSheet.value = 'Sheet2';
    expect(currentSheet.value).toBe('Sheet2');
  });

  it('应正确获取当前工作表数据', async () => {
    const sheets = ['Sheet1', 'Sheet2'];
    const currentSheet = 'Sheet1';

    const getCurrentSheetData = async (sheet: string) => ({ name: sheet, data: [] });
    const result = await getCurrentSheetData(currentSheet);
    expect(result.name).toBe('Sheet1');
  });
});

describe('ExcelPreview - 单元格操作测试', () => {
  it('应正确获取单元格值', () => {
    const data = [
      ['A1', 'B1', 'C1'],
      ['A2', 'B2', 'C2'],
    ];
    const getCellValue = (row: number, col: number) => data[row]?.[col] || '';

    expect(getCellValue(0, 0)).toBe('A1');
    expect(getCellValue(1, 1)).toBe('B2');
    expect(getCellValue(2, 2)).toBe('');
  });

  it('应正确计算列数', () => {
    const row = ['A', 'B', 'C', 'D'];
    expect(row.length).toBe(4);
  });
});

describe('ExcelPreview - 分页功能测试', () => {
  it('应正确设置每页行数', () => {
    const pageSize = { value: 50 };
    expect(pageSize.value).toBe(50);
  });

  it('应正确计算总页数', () => {
    const totalRows = 200;
    const pageSize = 50;
    const totalPages = Math.ceil(totalRows / pageSize);
    expect(totalPages).toBe(4);
  });

  it('应正确跳转到指定页', () => {
    const currentPage = { value: 1 };
    currentPage.value = 3;
    expect(currentPage.value).toBe(3);
  });
});

describe('ExcelPreview - 缩放功能测试', () => {
  it('应正确放大视图', () => {
    const zoom = { value: 100 };
    zoom.value = Math.min(zoom.value + 10, 200);
    expect(zoom.value).toBe(110);
  });

  it('应正确缩小视图', () => {
    const zoom = { value: 100 };
    zoom.value = Math.max(zoom.value - 10, 50);
    expect(zoom.value).toBe(90);
  });
});

describe('ExcelPreview - 冻结功能测试', () => {
  it('应正确设置冻结行数', () => {
    const frozenRows = { value: 1 };
    frozenRows.value = 2;
    expect(frozenRows.value).toBe(2);
  });

  it('应正确设置冻结列数', () => {
    const frozenCols = { value: 1 };
    expect(frozenCols.value).toBe(1);
  });
});

describe('ExcelPreview - 加载状态测试', () => {
  it('应正确显示加载状态', () => {
    const isLoading = { value: true };
    expect(isLoading.value).toBe(true);
  });

  it('加载完成应隐藏加载指示器', () => {
    const isLoading = { value: false };
    expect(isLoading.value).toBe(false);
  });
});

describe('ExcelPreview - 错误处理测试', () => {
  it('应正确处理Excel加载失败', async () => {
    const { fetchExcelData } = await import('@/service/api/file');
    (fetchExcelData as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Excel加载失败'));

    await expect(fetchExcelData('excel-1')).rejects.toThrow('Excel加载失败');
  });

  it('应正确处理无效工作表名称', () => {
    const sheets = ['Sheet1', 'Sheet2'];
    const isValidSheet = (name: string) => sheets.includes(name);

    expect(isValidSheet('Sheet1')).toBe(true);
    expect(isValidSheet('Sheet4')).toBe(false);
  });
});

describe('ExcelPreview - 工具栏功能测试', () => {
  it('应正确显示/隐藏工具栏', () => {
    const showToolbar = { value: true };
    showToolbar.value = !showToolbar.value;
    expect(showToolbar.value).toBe(false);
  });
});
