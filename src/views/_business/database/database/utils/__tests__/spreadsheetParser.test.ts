/**
 * 20261013-chenweihua: 电子表格解析单测（FE5.3 Excel 导入）
 *
 * <p>解析器是导入功能的唯一入口，一旦它静默丢行或错行，用户会以为数据有问题，
 * 而实际是解析器的问题 —— 且要等到写库失败才暴露。所以这里重点覆盖
 * 「行数」与「单元格文本」两类断言，而不是只测「不抛异常」。</p>
 */
import { File as NodeFile } from 'node:buffer';
import { Workbook } from 'exceljs';
import { describe, expect, it } from 'vitest';
import { parseSpreadsheetFile } from '../spreadsheetParser';

/**
 *  造文件必须用 Node 原生 {@link NodeFile} 而不是全局 {@code File}
 *
 * <p>vitest 跑在 jsdom 下，而 jsdom 的 {@code Blob}/{@code File} 至今
 * <b>没有实现 {@code arrayBuffer()}</b>（{@code .text()} 同样缺失）——
 * 用全局 File 会得到 {@code file.arrayBuffer is not a function}，
 * 而这跟被测代码毫无关系。</p>
 *
 * <p>Node 18+ 从 {@code node:buffer} 导出的 File 才有这些方法，
 * 且构造参数与浏览器一致，所以生产代码不用为测试做任何妥协。</p>
 */
function makeFile(parts: ConstructorParameters<typeof NodeFile>[0], name: string, type: string): File {
  return new NodeFile(parts, name, { type }) as unknown as File;
}

/** 造一个内存里的 xlsx 文件（与生产实现同库：exceljs） */
async function makeXlsx(rows: (string | number | null)[][], name = 'test.xlsx'): Promise<File> {
  const workbook = new Workbook();
  const worksheet = workbook.addWorksheet('Sheet1');
  rows.forEach(row => worksheet.addRow(row));
  const buffer = await workbook.xlsx.writeBuffer();
  // Uint8Array 传入 File：与浏览器 File 构造签名一致，
  // exceljs 的 load 对 ArrayBuffer / Uint8Array 都接受
  return makeFile([new Uint8Array(buffer)], name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

describe('parseSpreadsheetFile', () => {
  it('解析 xlsx 并返回单元格文本', async () => {
    const file = await makeXlsx([
      ['id', 'name'],
      [1, '张三'],
      [2, '李四']
    ]);

    const r = await parseSpreadsheetFile(file);

    expect(r.fileName).toBe('test.xlsx');
    expect(r.sheetName).toBe('Sheet1');
    // 数字按单元格格式产出文本（cell.text 语义，对齐旧 xlsx 的 raw:false）；
    // 这里断言「内容对得上」而不是「类型是数字」
    // 含表头：解析器不做「猜测式」剥表头，是否跳过由调用方的复选框决定，
    //    理由见 normalizeRows 的注释
    expect(r.rows).toEqual([
      ['id', 'name'],
      ['1', '张三'],
      ['2', '李四']
    ]);
  });

  it('剔除整行空白，不让尾部空行进入导入', async () => {
    const file = await makeXlsx([
      ['a', 'b'],
      ['1', '2'],
      ['', ''],
      ['', '  ']
    ]);

    const r = await parseSpreadsheetFile(file);

    // 这条是回归点：Excel 尾部空行极常见，若不剔除，
    // 预览里会凭空多出两行「列数不一致/空行」失败项
    expect(r.rows).toEqual([
      ['a', 'b'],
      ['1', '2']
    ]);
  });

  it('保留中间的空单元格为位置占位，避免列错位', async () => {
    const file = await makeXlsx([
      ['a', 'b', 'c'],
      ['1', '', '3']
    ]);

    const r = await parseSpreadsheetFile(file);

    // 空单元格必须占位：若被丢掉，第二列会移到第一列的位置，数据静默写错列
    expect(r.rows).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3']
    ]);
  });

  it('解析 csv 并剥掉 BOM', async () => {
    // BOM 刻意用 fromCharCode 之外的方式标注：这里只说明「有 BOM」，
    // 真正的 BOM 字节在下一行以 \uFEFF 转义给出 —— 字面量不可见，
    // 会被 no-irregular-whitespace 拦下，且在 diff 里完全看不出来
    const csvText = `\uFEFFid,name${String.fromCharCode(10)}1,张三`;
    const file = makeFile([csvText], 'a.csv', 'text/csv');

    const r = await parseSpreadsheetFile(file);

    expect(r.sheetName).toBeNull();
    // 必须断言码点，不能只 toBe('id')：TextDecoder 默认「保留」BOM，
    //    剥掉与否得到的字符串在多数断言库里都判等，只有看码点才暴露差异
    expect(r.rows[0][0].codePointAt(0)).toBe('i'.codePointAt(0));
    expect(r.rows[0][0]).toBe('id');
    expect(r.rows).toEqual([
      ['id', 'name'],
      ['1', '张三']
    ]);
  });

  it('csv 支持带引号字段内的逗号与换行', async () => {
    const file = makeFile(['"a,b","c""d"'], 'b.csv', 'text/csv');

    const r = await parseSpreadsheetFile(file);

    expect(r.rows).toEqual([['a,b', 'c"d']]);
  });

  it('拒绝不支持的扩展名', async () => {
    const file = makeFile(['x'], 'a.pdf', 'application/pdf');

    await expect(parseSpreadsheetFile(file)).rejects.toThrow(/仅支持/);
  });

  it('拒绝旧版 .xls 并给出转换指引', async () => {
    // .xls（BIFF）exceljs 不支持：必须明确拒绝并指引另存，
    // 而不是把用户丢给一个「解析失败」的错误
    const file = makeFile(['legacy-biff-bytes'], 'legacy.xls', 'application/vnd.ms-excel');

    await expect(parseSpreadsheetFile(file)).rejects.toThrow(/另存为/);
  });

  it('拒绝超过 10MB 的文件', async () => {
    const file = makeFile([new Uint8Array(11 * 1024 * 1024)], 'big.xlsx', '');

    await expect(parseSpreadsheetFile(file)).rejects.toThrow(/超过/);
  });

  it('空工作表返回空行数组而不是抛错', async () => {
    const file = await makeXlsx([['', '']]);

    const r = await parseSpreadsheetFile(file);

    // 空表由调用方给「没有可导入的数据行」提示，不该在这里炸掉
    expect(r.rows).toEqual([]);
  });
});
