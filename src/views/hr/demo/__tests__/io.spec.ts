// src/views/hr/demo/__tests__/io.spec.ts
// 20261115-chenweihua：导入导出是花名册的数据出入口，这里锁死三条契约：
// 工作表读回行数据、导入校验逐行报错（TC-CORE-10）、导出表头与页面列标题一致且敏感列由调用方剔除。
// parseWorkbook 按简报裁定为 async + 动态 import（require 形态在 Vite 浏览器构建不可用），测试相应 await。
// writeFile 会真实落盘（node 侧走 fs），单测必须替换成替身，只校验工作簿内容不产生文件。
import { describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import type { HrEmployee } from '@/types/api/hr/core';
import { exportRows, parseWorkbook, validateEmployeeImport } from '../hr-io';

vi.mock('xlsx', async importOriginal => {
  const mod = await importOriginal<typeof import('xlsx')>();
  return { ...mod, writeFile: vi.fn() };
});

function makeBuf(rows: any[]): ArrayBuffer {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

describe('hr-io', () => {
  it('parseWorkbook 读回行数据', async () => {
    const rows = await parseWorkbook(makeBuf([{ 工号: '20260001', 姓名: '张三', 手机号: '13812345678' }]));
    expect(rows[0]).toMatchObject({ 工号: '20260001', 姓名: '张三' });
  });
  it('空工作表解析为空数组（空文件不炸）', async () => {
    const rows = await parseWorkbook(makeBuf([]));
    expect(rows).toEqual([]);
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
    expect(XLSX.writeFile).toHaveBeenCalledTimes(1);
    const [wb, filename] = vi.mocked(XLSX.writeFile).mock.calls[0];
    expect(filename).toBe('员工花名册.xlsx');
    const back = XLSX.utils.sheet_to_json(wb.Sheets['数据'], { defval: '' });
    expect(back).toEqual([{ 姓名: '张三', 部门: '', 备注: '' }]);
  });
});
