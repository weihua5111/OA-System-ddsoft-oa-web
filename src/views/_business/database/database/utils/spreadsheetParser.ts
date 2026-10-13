/**
 * 20261013-chenweihua: 电子表格解析（FE5.3 Excel 导入）
 *
 * <p>FE5.3 原先只支持 CSV 粘贴，清单里「Excel 导入」是唯一真缺的功能项。
 * 这里补上 .xlsx/.xls 的解析，让它和 CSV 走同一条预览 → 确认 → 写入的管线。</p>
 *
 * <p><b>为什么解析放在前端而不是后端</b>：{@code POST /database/import/csv}
 * 只吃 CSV；让后端再实现一套 xlsx 解析需要引入 POI 并新增端点，而
 * {@code /sql/execute} 这条写入通道本来就要经过「预览 → 用户确认」，
 * 前端解析天然满足这个约束，且省掉一次上传往返。</p>
 *
 * <p><b>为什么不用自动 import</b>：{@code xlsx} 体积不小（约 800KB+），
 * 而导入弹窗不是每个 SQL 工作台会话都会打开。动态 import 让它只在
 * 用户真的选文件时才下载。</p>
 */

/** 解析结果 */
export interface SpreadsheetParseResult {
  /** 二维单元格文本；已剔除完全空白的尾行 */
  rows: string[][];
  /** 实际使用的文件名，用于给用户回显「我读的是哪个文件」 */
  fileName: string;
  /** 读到的 sheet 名；CSV 恒为 null */
  sheetName: string | null;
}

/** 文件大小上限，与后端 multipart 限制对齐（10MB） */
const MAX_FILE_SIZE = 10 * 1024 * 1024;

/** 单元格文本长度上限：再长的文本对导入也没有意义，且会被后端列宽截断 */
const MAX_CELL_LENGTH = 2000;

/**
 * 规范化二维行数组：剔掉整行空白、统一单元格文本
 *
 * <p>⚠️ 这里<b>不剥表头</b>。{@code XLSX.utils.sheet_to_json} 用
 * {@code header:1} 时，返回的第 0 行就是表头，但它和后面的数据行长得
 * 一模一样（都是字符串数组），代码无法可靠区分。</p>
 *
 * <p>曾经按「首行是数组就当表头剥掉」来处理，结果把 CSV 的第一行数据
 * 也吃掉了 —— 表现是「明明选了 3 行，预览里只有 2 行」，且不报错。
 * 表头与否交给调用方的「首行为表头」复选框决定，它有用户的明确意图，
 * 比在这里猜可靠得多。</p>
 */
function normalizeRows(raw: unknown): string[][] {
  if (!Array.isArray(raw)) return [];

  const rows: string[][] = [];
  for (const row of raw) {
    if (row !== null && row !== undefined) {
      const cells = (Array.isArray(row) ? row : [row]).map(cell => {
        if (cell === null || cell === undefined) return '';
        if (cell instanceof Date) return cell.toISOString();
        const text = typeof cell === 'object' ? JSON.stringify(cell) : String(cell);
        return text.length > MAX_CELL_LENGTH ? `${text.slice(0, MAX_CELL_LENGTH)}…` : text;
      });

      // 整行都是空白的直接丢掉：Excel 尾部空行极常见，
      // 留着会让「列数不一致」的行数统计凭空多出一堆
      if (!cells.every(c => c.trim() === '')) rows.push(cells);
    }
  }
  return rows;
}

/**
 * 解析 CSV / Excel 文件为二维文本数组
 *
 * @param file 用户选择的文件
 * @throws 文件过大 / 扩展名不支持 / 内容无法解析时抛错，错误信息面向用户
 */
export async function parseSpreadsheetFile(file: File): Promise<SpreadsheetParseResult> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(`文件超过 ${MAX_FILE_SIZE / 1024 / 1024}MB，请拆分后再导入`);
  }

  const lower = file.name.toLowerCase();
  const isCsv = lower.endsWith('.csv') || lower.endsWith('.txt');
  const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls');
  if (!isCsv && !isExcel) {
    throw new Error('仅支持 .xlsx / .xls / .csv 文件');
  }

  const buffer = await file.arrayBuffer();

  // CSV 走文本通道：Excel 存成 CSV 时常用 UTF-8 BOM，
  // 直接丢给 XLSX 的二进制解析路径会得到乱码或直接报错。
  //
  // ⚠️ 这里<b>不需要</b>手动剥 BOM：TextDecoder 的 utf-8 解码器默认就会
  // 消费掉 BOM（实测首字符码点直接是 'i'，不是 U+FEFF）。
  // 之前额外写了一行 replace 剥 BOM，实测整行删掉后测试同样全绿 ——
  // 那是一行永不生效的死代码，留着只会让人误以为「BOM 是这里处理的」。
  if (isCsv) {
    const text = new TextDecoder('utf-8').decode(buffer);
    return { rows: normalizeRows(parseCsvText(text)), fileName: file.name, sheetName: null };
  }

  const XLSX = await import('xlsx');
  // 🔴 必须传 Uint8Array 而不是 file.arrayBuffer() 返回的 ArrayBuffer。
  //
  // 原因：XLSX.read 的 `type:'array'` 分支用 `instanceof ArrayBuffer` 判断输入。
  // 而 File.arrayBuffer() 在部分运行环境下返回的是**另一个 realm** 的
  // ArrayBuffer（实测 jsdom + Node File 组合下 `instanceof` 为 false），
  // 于是 XLSX 把它当成「工作簿对象」去遍历属性 ——
  // 结果不是报错，而是安静地返回一堆 ZIP 目录 XML 当作单元格数据，
  // 界面上表现为「导入了 20 行乱七八糟的内容」，极难定位。
  //
  // Uint8Array 走的是另一条判定分支，不依赖 instanceof，
  // 在浏览器、jsdom、Node 下行为一致。
  const bytes = new Uint8Array(buffer);
  const wb = XLSX.read(bytes, { type: 'array' });
  if (!wb.SheetNames.length) {
    throw new Error('文件中没有工作表');
  }

  // 取第一张表而不是让用户选 sheet：导入场景下用户要的通常就是第一张，
  // 多一次 sheet 选择器反而是噪音。需要指定时可通过 CSV 中转。
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  if (!sheet) throw new Error(`工作表 ${sheetName} 为空`);

  return {
    rows: normalizeRows(XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: false })),
    fileName: file.name,
    sheetName
  };
}

/**
 * 极简 CSV 解析（与 DataImportDialog 内的实现保持一致）
 *
 * <p>单独抽一份是因为：文件解析必须发生在「读文本」阶段，而组件里那份是
 * 为「粘贴文本」准备的。让文件路径复用粘贴路径的解析器，可以保证
 * 「粘贴 CSV」和「上传 CSV」结果完全一致 —— 否则同一个文件两种路径会得到
 * 不同的行数，这类不一致极难排查。</p>
 */
function parseCsvText(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 2;
      } else if (ch === '"') {
        inQuotes = false;
        i += 1;
      } else {
        field += ch;
        i += 1;
      }
    } else if (ch === '"') {
      inQuotes = true;
      i += 1;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      i += 1;
    } else if (ch === '\r') {
      i += 1;
    } else if (ch === '\n') {
      rows.push([...row, field]);
      row = [];
      field = '';
      i += 1;
    } else {
      field += ch;
      i += 1;
    }
  }

  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}
