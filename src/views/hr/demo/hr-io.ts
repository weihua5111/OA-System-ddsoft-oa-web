// 20261115-chenweihua：HR Excel 导入导出。xlsx 为仓库既有依赖；动态 import 避免首屏负担。
// 依赖：xlsx。被依赖：roster 及后续各列表页。约束：导出列与页面列一致；敏感列由调用方先脱敏。
import type { HrEmployee } from '@/types/api/hr/core';

export async function exportRows(
  rows: any[],
  columns: { key: string; title: string }[],
  filename: string
): Promise<void> {
  const XLSX = await import('xlsx');
  const data = rows.map(r => Object.fromEntries(columns.map(c => [c.title, r[c.key] ?? ''])));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '数据');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

// 20261115-chenweihua：async + 动态 import 而非简报展示的 require 形态——require 在 Vite 浏览器构建不可用（简报裁定）。
export async function parseWorkbook(buf: ArrayBuffer): Promise<Record<string, any>[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });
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
    const no = String(r['工号'] ?? '');
    const phone = String(r['手机号'] ?? '');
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
      name: String(r['姓名'] ?? ''),
      sex: '2',
      deptId: String(r['部门ID'] ?? 'D1'),
      postId: String(r['岗位ID'] ?? 'P1'),
      otherPostIds: [],
      levelId: 'L1',
      empStatus: 'probation',
      entryDate: String(r['入职日期'] ?? new Date().toISOString().slice(0, 10)),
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
