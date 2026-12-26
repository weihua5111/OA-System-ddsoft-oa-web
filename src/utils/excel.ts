/**
 * Excel 读写工具（基于 exceljs）
 *
 * 为什么换掉 xlsx（SheetJS）：xlsx 0.18.5 带原型污染（CVE-2023-30533）与 ReDoS
 * （CVE-2024-22363），且 SheetJS 已停止 npm 发版、没有修复版；而本项目的表格
 * 导入与文件预览都要在浏览器里解析用户上传的电子表格，等于把漏洞入口摆到每个
 * 用户面前。exceljs 持续维护，读写逻辑收敛在本文件，调用方不直接依赖库本身。
 *
 * 与旧实现的差异（有意为之）：
 *   1. 只支持 .xlsx（OOXML）。旧版 .xls（BIFF）exceljs 不支持，前端各入口给出
 *      「另存为 .xlsx」的明确提示（Excel/WPS 均可一键转换）；
 *   2. 行数据统一补齐到整表最大列宽，与旧 sheet_to_json(header:1, defval:'')
 *      的占位行为一致，避免短行在预览里列错位；
 *   3. 重型库按需加载：动态 import + 单例缓存，不打进首屏 chunk。
 */
import type { Workbook, Worksheet } from 'exceljs';

type ExcelJsModule = typeof import('exceljs');

/** xlsx 的 MIME，导出 Blob 用 */
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * exceljs 模块单例：首次读写时才下载。
 * 浏览器端走 package.json browser 字段指向的预编译 UMD 包，Node/vitest 侧
 * 走 CJS 主入口，两条链路都由 Vite/vitest 各自解析，这里只做加载缓存。
 */
let exceljsPromise: Promise<ExcelJsModule> | null = null;

function loadExcelJs(): Promise<ExcelJsModule> {
  if (!exceljsPromise) {
    exceljsPromise = import('exceljs').then(mod => {
      // CJS/UMD 互操作：Node 侧命名导出可直接取；浏览器预编译 UMD 侧整个模块
      // 挂在 default 上。归一化后调用方只面对同一份模块对象。
      return ((mod as unknown as { default?: ExcelJsModule }).default ?? mod) as ExcelJsModule;
    });
  }
  return exceljsPromise;
}

/**
 * 读：ArrayBuffer / Uint8Array → 工作簿（.xlsx）
 *
 * File.arrayBuffer() 在不同运行环境下可能返回跨 realm 的 ArrayBuffer，
 * exceljs 内部按「缓冲区/视图」分流判定，不依赖 instanceof，无需额外转换。
 */
export async function readExcelWorkbook(data: ArrayBuffer | Uint8Array): Promise<Workbook> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  // exceljs 类型声明要求 Buffer，运行时同样接受 ArrayBuffer/Uint8Array（内部按视图分流），
  // 这里仅做类型断言，不复制/转换数据，保持运行时入参不变。
  await workbook.xlsx.load(data as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  return workbook;
}

/**
 * 工作表 → 二维文本
 *
 * 取 cell.text 而不是 cell.value：与旧实现的 raw:false（格式化文本）语义一致，
 * 数字按单元格格式产出文本，公式取文件里的缓存计算值。
 */
export function worksheetToRows(worksheet: Worksheet): string[][] {
  const rows: string[][] = [];
  let maxCols = 0;

  // includeEmpty:false 跳过整行无值的行（Excel 尾部空行极常见）；
  // 行内 eachCell 的 includeEmpty:true 保证空单元格占位，避免列错位
  worksheet.eachRow({ includeEmpty: false }, row => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, cell => {
      cells.push(cell.text ?? '');
    });
    maxCols = Math.max(maxCols, cells.length);
    rows.push(cells);
  });

  // 补齐到整表最大列宽：短行若无占位，下游按列号取数会静默错位
  return rows.map(row => (row.length >= maxCols ? row : [...row, ...Array<string>(maxCols - row.length).fill('')]));
}

/** 写：二维数组 → .xlsx Blob */
export async function rowsToXlsxBlob(
  rows: unknown[][],
  options: { sheetName?: string; colWidths?: number[] } = {}
): Promise<Blob> {
  const ExcelJS = await loadExcelJs();
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(options.sheetName || 'Sheet1');

  rows.forEach(row => worksheet.addRow(row));

  // 列宽单位是字符数，与旧 xlsx 的 wch 同语义；空数组不赋值，
  // 避免把列配置清空成默认值
  if (options.colWidths && options.colWidths.length > 0) {
    worksheet.columns = options.colWidths.map(width => ({ width }));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}

/**
 * 二维数组 → CSV 文本（不含 BOM）
 *
 * 替换旧链路里「json_to_sheet + sheet_to_csv」的两步转换：
 * 含逗号/引号/换行的值加引号包裹、引号自身翻倍，与 RFC 4180 一致。
 */
export function rowsToCsvText(rows: unknown[][]): string {
  return rows
    .map(row =>
      row
        .map(cell => {
          if (cell === null || cell === undefined) return '';
          const text = String(cell);
          return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(',')
    )
    .join('\n');
}
