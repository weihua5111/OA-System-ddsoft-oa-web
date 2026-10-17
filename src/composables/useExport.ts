/**
 * 导出工具函数
 * @description 提供 Excel、CSV、PDF、HTML 等多种格式的导出功能
 */
// 20260822-性能优化：重型导出库改为“点击导出时才动态加载”。
// 原实现在模块顶层静态 import：xlsx 约 1MB、jspdf 约 350KB，
// 任何引用本文件的页面（哪怕用户从不导出）都会把它们打进自己的 chunk。
// 现在改为带单例缓存的动态 import：首次导出时才下载，之后复用模块缓存。
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import { saveAs } from 'file-saver';
import { getLocale } from '@/utils/format';
import type { ExportConfig } from '../views/_business/onlineform/onlineform/components/ExportPanel.vue';

/** xlsx 模块单例缓存（首次导出时加载） */
let xlsxPromise: Promise<typeof import('xlsx')> | null = null;
function loadXlsx() {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx');
  }
  return xlsxPromise;
}

/** jspdf 模块单例缓存 */
let jspdfPromise: Promise<[typeof import('jspdf'), typeof import('jspdf-autotable')]> | null = null;
function loadJsPdf() {
  if (!jspdfPromise) {
    jspdfPromise = Promise.all([import('jspdf'), import('jspdf-autotable')]);
  }
  return jspdfPromise;
}

interface ExportOptions {
  data: Record<string, unknown>[];
  columns?: { key: string; title: string }[];
  fileName?: string;
  sheetName?: string;
  includeHeaders?: boolean;
  preserveStyles?: boolean;
  preserveFormulas?: boolean;
  csvEncoding?: string;
  csvDelimiter?: string;
  pdfOrientation?: 'landscape' | 'portrait';
  pdfPageSize?: 'A4' | 'A3' | 'Letter' | 'Legal';
}

interface BatchExportItem {
  id: string;
  name: string;
  data: Record<string, unknown>[];
}

/**
 * 导出为 Excel (.xlsx)
 * 20260822-性能优化：改为 async，xlsx 按需加载
 */
export async function exportToExcel(options: ExportOptions): Promise<void> {
  const { data, columns, fileName = 'export', sheetName = 'Sheet1', includeHeaders = true } = options;

  if (data.length === 0) {
    throw new Error('没有数据可导出');
  }

  // 首次调用时才下载 xlsx（约 1MB），后续调用命中模块缓存
  const XLSX = await loadXlsx();

  // 创建工作簿
  const wb = XLSX.utils.book_new();

  // 处理数据
  const exportData = prepareData(data, columns, includeHeaders);

  // 创建工作表
  const ws = XLSX.utils.json_to_sheet(exportData);

  // 设置列宽
  if (columns && columns.length > 0) {
    const colWidths = columns.map(col => ({
      wch: Math.max(col.title.length, 10) + 2
    }));
    ws['!cols'] = colWidths;
  }

  // 添加工作表
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  // 生成文件
  const wbout = XLSX.write(wb, {
    bookType: 'xlsx',
    type: 'array',
    compression: true
  });

  // 下载
  const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveAs(blob, `${fileName}.xlsx`);
}

/**
 * 导出为 Excel 97-2003 (.xls)
 * 20260822-性能优化：改为 async，xlsx 按需加载
 */
export async function exportToXls(options: ExportOptions): Promise<void> {
  const { data, columns, fileName = 'export', sheetName = 'Sheet1', includeHeaders = true } = options;

  if (data.length === 0) {
    throw new Error('没有数据可导出');
  }

  // 首次调用时才下载 xlsx，后续调用命中模块缓存
  const XLSX = await loadXlsx();

  const wb = XLSX.utils.book_new();
  const exportData = prepareData(data, columns, includeHeaders);
  const ws = XLSX.utils.json_to_sheet(exportData);

  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const wbout = XLSX.write(wb, {
    bookType: 'xls',
    type: 'array'
  });

  const blob = new Blob([wbout], { type: 'application/vnd.ms-excel' });
  saveAs(blob, `${fileName}.xls`);
}

/**
 * 导出为 CSV
 */
export function exportToCsv(options: ExportOptions): void {
  const {
    data,
    columns,
    fileName = 'export',
    includeHeaders = true,
    csvEncoding = 'UTF-8',
    csvDelimiter = ','
  } = options;

  if (data.length === 0) {
    throw new Error('没有数据可导出');
  }

  const exportData = prepareData(data, columns, includeHeaders);

  // 创建 CSV
  const csvContent = exportData
    .map(row =>
      Object.values(row)
        .map(val => {
          if (val === null || val === undefined) return '';
          const str = String(val);
          // 处理包含逗号、引号、空格的值
          if (str.includes(csvDelimiter) || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        })
        .join(csvDelimiter)
    )
    .join('\n');

  // 添加 BOM 用于 UTF-8
  const bom = csvEncoding === 'UTF-8' ? '\uFEFF' : '';
  const blob = new Blob([bom + csvContent], { type: `text/csv;charset=${csvEncoding}` });

  saveAs(blob, `${fileName}.csv`);
}

/**
 * 导出为 PDF
 * 20260822-性能优化：改为 async，jspdf（约 350KB）按需加载
 */
export async function exportToPdf(options: ExportOptions): Promise<void> {
  const {
    data,
    columns,
    fileName = 'export',
    sheetName = 'Data',
    includeHeaders = true,
    pdfOrientation = 'landscape',
    pdfPageSize = 'A4'
  } = options;

  if (data.length === 0) {
    throw new Error('没有数据可导出');
  }

  // 首次调用时才下载 jspdf + jspdf-autotable，后续调用命中模块缓存
  const [{ jsPDF }, { autoTable }] = await loadJsPdf();

  const doc = new jsPDF(pdfOrientation, 'mm', pdfPageSize);

  // 准备表头
  const headers = columns ? columns.map(col => col.title) : data.length > 0 ? Object.keys(data[0]) : [];

  // 准备数据
  const body = data.map(row =>
    columns ? columns.map(col => formatCellValue(row[col.key])) : Object.values(row).map(val => formatCellValue(val))
  );

  // 使用 jspdf-autotable
  // 20261017-chenweihua：副作用导入（import 'jspdf-autotable'）在 ESM 打包下不会挂载
  // doc.autoTable —— autotable v5 只从 window.jsPDF 全局取类，而 jspdf 的 ESM 构建不注册
  // 全局（旧版 2.5.2 + autotable 5.0.7 同样如此，属既有隐患）。改为显式调用
  // autoTable(doc, options)，这也是 v5 官方推荐用法，且自带完整类型（原 @ts-ignore 已移除）。
  autoTable(doc, {
    head: [headers],
    body,
    startY: 20,
    headStyles: {
      fillColor: [66, 139, 202],
      textColor: 255,
      fontStyle: 'bold'
    },
    styles: {
      fontSize: 10,
      cellPadding: 3
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245]
    },
    margin: { top: 20, bottom: 20, left: 10, right: 10 }
  });

  // 添加标题
  doc.setFontSize(16);
  doc.setTextColor(40);
  doc.text(sheetName, 14, 15);

  // 保存
  doc.save(`${fileName}.pdf`);
}

/**
 * 导出为 HTML
 */
export function exportToHtml(options: ExportOptions): void {
  const { data, columns, fileName = 'export', sheetName = 'Sheet1', includeHeaders = true } = options;

  if (data.length === 0) {
    throw new Error('没有数据可导出');
  }

  // 生成表头
  let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(sheetName)}</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 20px; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #4285f4; color: white; }
    tr:nth-child(even) { background-color: #f9f9f9; }
    tr:hover { background-color: #f1f1f1; }
  </style>
</head>
<body>
  <h2>${escapeHtml(sheetName)}</h2>
  <table>
`;

  // 表头
  if (includeHeaders) {
    const headerCells = columns
      ? columns.map(col => `    <th>${escapeHtml(col.title)}</th>`).join('\n')
      : data.length > 0
        ? Object.keys(data[0])
            .map(key => `    <th>${escapeHtml(key)}</th>`)
            .join('\n')
        : '';

    html += `    <thead>\n      <tr>\n${headerCells}\n      </tr>\n    </thead>\n`;
  }

  // 数据行
  html += '    <tbody>\n';
  data.forEach(row => {
    const cells = columns
      ? columns.map(col => `      <td>${escapeHtml(formatCellValue(row[col.key]))}</td>`).join('\n')
      : Object.values(row)
          .map(val => `      <td>${escapeHtml(formatCellValue(val))}</td>`)
          .join('\n');

    html += `      <tr>\n${cells}\n      </tr>\n`;
  });
  html += '    </tbody>\n  </table>\n</body>\n</html>';

  const blob = new Blob([html], { type: 'text/html;charset=UTF-8' });
  saveAs(blob, `${fileName}.html`);
}

/**
 * 根据配置导出
 * 20260822-性能优化：改为 async（各格式导出函数已按需加载重型库）
 */
export async function exportByConfig(config: ExportConfig, data: Record<string, unknown>[]): Promise<void> {
  const options: ExportOptions = {
    data,
    fileName: config.fileName,
    sheetName: config.sheetName,
    includeHeaders: config.includeHeaders,
    csvEncoding: config.csvEncoding,
    csvDelimiter: config.csvDelimiter,
    pdfOrientation: config.pdfOrientation as 'landscape' | 'portrait',
    pdfPageSize: config.pdfPageSize as 'A4' | 'A3' | 'Letter' | 'Legal'
  };

  switch (config.format) {
    case 'xlsx':
      await exportToExcel(options);
      break;
    case 'xls':
      await exportToXls(options);
      break;
    case 'csv':
      exportToCsv(options);
      break;
    case 'pdf':
      await exportToPdf(options);
      break;
    case 'html':
      exportToHtml(options);
      break;
    default:
      throw new Error('不支持的导出格式');
  }
}

/**
 * 下载模板
 * 20260822-性能优化：改为 async（exportToExcel 已按需加载）
 */
export async function downloadTemplate(options: ExportOptions): Promise<void> {
  const templateData = [{ ...Object.fromEntries(options.columns?.map(c => [c.key, '']) || []) }];

  await exportToExcel({
    ...options,
    data: templateData,
    fileName: `${options.fileName || '模板'}`
  });
}

/**
 * 批量导出
 */
export async function batchExport(
  items: BatchExportItem[],
  format: 'xlsx' | 'xls' | 'csv' | 'pdf' | 'html',
  onProgress?: (current: number, total: number) => void
): Promise<void> {
  const total = items.length;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];

    try {
      const options: ExportOptions = {
        data: item.data,
        fileName: item.name,
        includeHeaders: true
      };

      switch (format) {
        case 'xlsx':
          await exportToExcel(options);
          break;
        case 'xls':
          await exportToXls(options);
          break;
        case 'csv':
          exportToCsv(options);
          break;
        case 'pdf':
          await exportToPdf(options);
          break;
        case 'html':
          exportToHtml(options);
          break;
      }

      onProgress?.(i + 1, total);

      // 等待一小段时间，避免浏览器阻止多个下载
      if (i < items.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    } catch (error) {
      console.error(`导出 ${item.name} 失败:`, error);
    }
  }
}

// ==================== 辅助函数 ====================

/**
 * 准备导出数据
 */
function prepareData(
  data: Record<string, unknown>[],
  columns?: { key: string; title: string }[],
  includeHeaders = true
): Record<string, unknown>[] {
  if (!columns || columns.length === 0) {
    return data.map(row => {
      const formatted: Record<string, unknown> = {};
      for (const key in row) {
        formatted[key] = formatCellValue(row[key]);
      }
      return formatted;
    });
  }

  return data.map(row => {
    const formatted: Record<string, unknown> = {};
    columns.forEach(col => {
      formatted[col.title] = formatCellValue(row[col.key]);
    });
    return formatted;
  });
}

/**
 * 格式化单元格值
 */
function formatCellValue(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }

  if (value instanceof Date) {
    return value.toLocaleString(getLocale(), {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

/**
 * HTML 转义
 */
function escapeHtml(str: string): string {
  const escapeMap: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  return String(str).replace(/[&<>"']/g, char => escapeMap[char]);
}

// ==================== 导出 Hook ====================

/**
 * 导出 Hook
 */
export function useExport() {
  const exporting = ref(false);
  const exportProgress = ref({ current: 0, total: 0 });
  const message = useMessage();

  /**
   * 导出数据
   */
  async function exportData(config: ExportConfig, data: Record<string, unknown>[]) {
    exporting.value = true;

    try {
      // 20260822-性能优化：exportByConfig 已改为 async（内部按需加载导出库），
      // 这里必须 await，导出失败时才能被 catch 捕获并提示用户
      await exportByConfig(config, data);
      message.success('导出成功');
    } catch (error: any) {
      console.error('导出失败:', error);
      message.error(error.message || '导出失败');
    } finally {
      exporting.value = false;
    }
  }

  /**
   * 批量导出
   */
  async function batchExportData(items: BatchExportItem[], format: 'xlsx' | 'xls' | 'csv' | 'pdf' | 'html') {
    exporting.value = true;
    exportProgress.value = { current: 0, total: items.length };

    try {
      await batchExport(items, format, (current, total) => {
        exportProgress.value = { current, total };
      });
      message.success(`已成功导出 ${items.length} 个文件`);
    } catch (error: any) {
      console.error('批量导出失败:', error);
      message.error(error.message || '批量导出失败');
    } finally {
      exporting.value = false;
    }
  }

  /**
   * 导出历史记录相关
   */
  const exportHistory = ref<ExportHistoryItem[]>([]);

  function addExportHistory(item: Omit<ExportHistoryItem, 'id' | 'time'>) {
    const historyItem: ExportHistoryItem = {
      ...item,
      id: Date.now().toString(),
      time: new Date().toISOString()
    };
    exportHistory.value.unshift(historyItem);

    // 最多保存 100 条记录
    if (exportHistory.value.length > 100) {
      exportHistory.value = exportHistory.value.slice(0, 100);
    }

    // 保存到 localStorage
    saveExportHistory();
  }

  function loadExportHistory() {
    try {
      const saved = localStorage.getItem('onlineform_export_history');
      if (saved) {
        exportHistory.value = JSON.parse(saved);
      }
    } catch {
      exportHistory.value = [];
    }
  }

  function clearExportHistory() {
    exportHistory.value = [];
    localStorage.removeItem('onlineform_export_history');
  }

  function saveExportHistory() {
    try {
      localStorage.setItem('onlineform_export_history', JSON.stringify(exportHistory.value));
    } catch {
      console.error('保存导出历史失败');
    }
  }

  // 初始化加载历史记录
  loadExportHistory();

  return {
    exporting,
    exportProgress,
    exportHistory,
    exportData,
    batchExportData,
    addExportHistory,
    clearExportHistory
  };
}

interface ExportHistoryItem {
  id: string;
  formId: string;
  formName: string;
  format: string;
  fileName: string;
  rowCount: number;
  time: string;
}
