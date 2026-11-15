// src/views/hr/demo/__tests__/io.spec.ts
// 20261115-chenweihua：导入导出是花名册的数据出入口，这里锁死契约：
// 工作表读回行数据（日期归一化 YYYY-MM-DD、空行跳过）、导入校验逐行报错
// （TC-CORE-10 + R25 空工号/空姓名）、导出表头与页面列标题一致且敏感列由调用方剔除。
// R22 起 IO 层用 ExcelJS（package.json 直声明），测试缓冲同样用 ExcelJS 构造；
// 下载走 Blob+a[download]，jsdom 无 URL.createObjectURL 且 a.click 会触发导航，
// 单测以替身接住 Blob 校验工作簿内容，不产生真实下载/落盘。
import ExcelJS from 'exceljs';
import { describe, expect, it, vi } from 'vitest';
import type { HrEmployee } from '@/types/api/hr/core';
import { exportRows, parseWorkbook, validateEmployeeImport } from '../hr-io';

const blobs: Blob[] = [];
const anchors: HTMLAnchorElement[] = [];
const createObjectURL = vi.fn((blob: Blob) => {
  blobs.push(blob);
  return 'blob:hr-io-test';
});
const revokeObjectURL = vi.fn();
URL.createObjectURL = createObjectURL;
URL.revokeObjectURL = revokeObjectURL;
vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function capture(this: HTMLAnchorElement) {
  anchors.push(this);
});

async function makeBuf(rows: Record<string, any>[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sheet1');
  if (rows.length) {
    const headers = Object.keys(rows[0]);
    ws.addRow(headers);
    rows.forEach(r => ws.addRow(headers.map(k => r[k] ?? null)));
  }
  return wb.xlsx.writeBuffer();
}

// jsdom 的 Blob 未实现 arrayBuffer()/text()（jsdom#2555），读回二进制只能走 FileReader。
function readBlob(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as ArrayBuffer);
    fr.onerror = () => reject(fr.error);
    fr.readAsArrayBuffer(blob);
  });
}

describe('hr-io', () => {
  it('parseWorkbook 读回行数据', async () => {
    const rows = await parseWorkbook(await makeBuf([{ 工号: '20260001', 姓名: '张三', 手机号: '13812345678' }]));
    expect(rows[0]).toMatchObject({ 工号: '20260001', 姓名: '张三' });
  });
  it('空工作表解析为空数组（空文件不炸）', async () => {
    const rows = await parseWorkbook(await makeBuf([]));
    expect(rows).toEqual([]);
  });
  it('日期单元格归一化为 YYYY-MM-DD，空行跳过（审查 R22）', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Sheet1');
    ws.addRow(['工号', '入职日期']);
    ws.addRow(['20260001', new Date(2026, 10, 15)]);
    ws.addRow([]);
    ws.addRow(['20260002', new Date(2026, 0, 5)]);
    const rows = await parseWorkbook(await wb.xlsx.writeBuffer());
    expect(rows).toEqual([
      { 工号: '20260001', 入职日期: '2026-11-15' },
      { 工号: '20260002', 入职日期: '2026-01-05' }
    ]);
  });
  it('导入校验：手机号格式错误与重复工号逐行报告（TC-CORE-10）', () => {
    const existing = [{ employeeNo: '20260001' }] as HrEmployee[];
    const { valid, errors } = validateEmployeeImport(
      [
        { 工号: '20260002', 姓名: '李四', 手机号: '13812345678' },
        { 工号: '20260001', 姓名: '重复', 手机号: '13812345678' },
        { 工号: '20260003', 姓名: '坏号', 手机号: '123' }
      ],
      existing
    );
    expect(valid.length).toBe(1);
    expect(errors).toEqual([
      { line: 2, msg: '工号已存在：20260001' },
      { line: 3, msg: '手机号格式错误：123' }
    ]);
  });
  it('同一文件内重复工号：第二条按已存在报错（先入者占用工号）', () => {
    const { valid, errors } = validateEmployeeImport(
      [
        { 工号: '20260009', 姓名: '甲', 手机号: '13812345678' },
        { 工号: '20260009', 姓名: '乙', 手机号: '13812345679' }
      ],
      []
    );
    expect(valid.length).toBe(1);
    expect(errors).toEqual([{ line: 2, msg: '工号已存在：20260009' }]);
  });
  it('导入校验：空工号/空姓名逐行报告，纯空白视为空（审查 R25）', () => {
    const { valid, errors } = validateEmployeeImport(
      [
        { 工号: '', 姓名: '甲', 手机号: '13812345678' },
        { 工号: '20260010', 姓名: '   ', 手机号: '13812345678' },
        { 姓名: '丙', 手机号: '13812345678' },
        { 工号: '20260011', 手机号: '13812345678' }
      ],
      []
    );
    expect(valid).toHaveLength(0);
    expect(errors).toEqual([
      { line: 1, msg: '工号不能为空' },
      { line: 2, msg: '姓名不能为空' },
      { line: 3, msg: '工号不能为空' },
      { line: 4, msg: '姓名不能为空' }
    ]);
  });
  it('exportRows 表头用列标题、空值落空串、文件名补 .xlsx', async () => {
    await exportRows(
      [{ name: '张三', dept: '', memo: null }],
      [
        { key: 'name', title: '姓名' },
        { key: 'dept', title: '部门' },
        { key: 'memo', title: '备注' }
      ],
      '员工花名册'
    );
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(anchors).toHaveLength(1);
    expect(anchors[0].download).toBe('员工花名册.xlsx');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:hr-io-test');
    const buf = await readBlob(blobs[0]);
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(buf);
    expect(back.worksheets[0].name).toBe('数据');
    // R49：Row.values 是 数组|稀疏对象 联合类型，断言为数组再 slice；工作表取首张非空断言。
    const headerRow = back.worksheets[0]!.getRow(1);
    expect((headerRow.values as ExcelJS.CellValue[]).slice(1)).toEqual(['姓名', '部门', '备注']);
    // 导出产物可被 parseWorkbook 直接读回（导入导出同口径往返）
    expect(await parseWorkbook(buf)).toEqual([{ 姓名: '张三', 部门: '', 备注: '' }]);
  });
});
