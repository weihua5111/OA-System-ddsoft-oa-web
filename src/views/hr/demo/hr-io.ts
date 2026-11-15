// 20261115-chenweihua：HR Excel 导入导出。ExcelJS 为 package.json 直声明依赖（审查 R22：
// 原 'xlsx' 实为 @stackline/xlsx 的传递依赖，靠 hoist 才可直引，fresh install 会消失），
// 与宿主先例 partner-io.ts 同库；roster 为路由级懒加载页，exceljs 不进首屏 bundle。
// 依赖：exceljs。被依赖：roster 及后续各列表页。约束：导出列与页面列一致；敏感列由调用方先脱敏。
import ExcelJS from 'exceljs';
import type { HrEmployee } from '@/types/api/hr/core';
import { localTimestamp } from './store';

export async function exportRows(
  rows: any[],
  columns: { key: string; title: string }[],
  filename: string
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('数据');
  ws.columns = columns.map(c => ({ header: c.title, key: c.key }));
  // 20261115-chenweihua：只投影声明列——调用方常传整行对象（...e），多余键不得落表；
  // null/undefined 统一落空串，与旧 sheet_to_json(defval:'') 口径一致。
  ws.addRows(rows.map(r => Object.fromEntries(columns.map(c => [c.key, r[c.key] ?? '']))));
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

// 20261115-chenweihua：日期单元格按本地日历日归一化（与 hr-form 日期口径一致，UTC+8 不回退一天）。
function formatLocalDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// 20261115-chenweihua：富文本拼纯文本、公式取缓存结果、超链接取显示文本、错误值落空串；
// 其余保持原值（string/number/boolean），数字化工号等由校验层统一 String() 化。
function cellValue(v: ExcelJS.CellValue): string | number | boolean {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return formatLocalDay(v);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map(t => t.text).join('');
    if ('result' in v) return cellValue(v.result);
    if ('text' in v) return cellValue(v.text);
    return '';
  }
  return v;
}

export async function parseWorkbook(buf: ArrayBuffer): Promise<Record<string, any>[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.worksheets[0];
  if (!ws) return [];
  const headers = new Map<number, string>();
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => {
    const title = String(cellValue(cell.value)).trim();
    if (title) headers.set(col, title);
  });
  if (!headers.size) return [];
  const rows: Record<string, any>[] = [];
  // 20261115-chenweihua：eachRow 默认跳过无值行；仅含空串单元格的行再按 hasValue 兜底跳过。
  // 缺失列按表头补空串（旧 defval:'' 口径），日期单元格已在 cellValue 归一化为 YYYY-MM-DD。
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const rec: Record<string, any> = {};
    let hasValue = false;
    headers.forEach((title, col) => {
      const v = cellValue(row.getCell(col).value);
      rec[title] = v;
      if (v !== '') hasValue = true;
    });
    if (hasValue) rows.push(rec);
  });
  return rows;
}

export function validateEmployeeImport(
  rows: Record<string, any>[],
  existing: HrEmployee[]
): { valid: HrEmployee[]; errors: { line: number; msg: string }[] } {
  const nos = new Set(existing.map(e => e.employeeNo));
  const valid: HrEmployee[] = [];
  const errors: { line: number; msg: string }[] = [];
  rows.forEach((r, i) => {
    const line = i + 1;
    // 20261115-chenweihua：trim 后判空（纯空白视为空），空工号/空姓名逐行拦截（审查 R25）。
    const no = String(r['工号'] ?? '').trim();
    const name = String(r['姓名'] ?? '').trim();
    const phone = String(r['手机号'] ?? '');
    if (!no) {
      errors.push({ line, msg: '工号不能为空' });
      return;
    }
    if (!name) {
      errors.push({ line, msg: '姓名不能为空' });
      return;
    }
    if (nos.has(no)) {
      errors.push({ line, msg: `工号已存在：${no}` });
      return;
    }
    if (!/^1\d{10}$/.test(phone)) {
      errors.push({ line, msg: `手机号格式错误：${phone}` });
      return;
    }
    nos.add(no);
    valid.push({
      id: `IMP${Date.now()}-${i}`,
      employeeNo: no,
      name,
      sex: '2',
      deptId: String(r['部门ID'] ?? 'D1'),
      postId: String(r['岗位ID'] ?? 'P1'),
      otherPostIds: [],
      levelId: 'L1',
      empStatus: 'probation',
      // 20261115-chenweihua：R49——缺省入职日取本地日历日（toISOString 是 UTC，负偏移时区会跨日），
      // 与 store.localTimestamp/生效联动 today() 同口径。
      entryDate: String(r['入职日期'] ?? localTimestamp().slice(0, 10)),
      formalDate: '',
      probationMonths: 3,
      phone,
      email: String(r['邮箱'] ?? ''),
      idCard: '',
      bankCard: '',
      education: String(r['学历'] ?? ''),
      address: '',
      birthday: '',
      workStartDate: '',
      avatar: '',
      accountActive: true,
      leaveDate: '',
      leaveReason: ''
    });
  });
  return { valid, errors };
}
