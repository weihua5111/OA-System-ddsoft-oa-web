// 20261115-chenweihua：伙伴主数据的 Excel/CSV 导入导出。
// 为什么要独立成模块：list.vue 的脚本段一度 430 行，超出「新增 .vue ≤500 行」硬规则；
// 导入导出是纯 IO 逻辑，与页面渲染无关，放在 demo 层更贴近「演示层开关可切真实接口」的定位。
import ExcelJS from 'exceljs';
import { type Partner, addPartner, db, pushToast } from './store';
import { statusLabel } from './theme';

/** 导出伙伴主数据为 xlsx 并触发浏览器下载 */
export async function exportPartnersXlsx(partners: Partner[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('伙伴主数据');
  ws.columns = [
    { header: '伙伴编号', key: 'partnerNo', width: 14 },
    { header: '企业名称', key: 'name', width: 30 },
    { header: '简称', key: 'shortName', width: 12 },
    { header: '统一社会信用代码', key: 'creditCode', width: 24 },
    { header: '法人', key: 'legalPerson', width: 10 },
    { header: '行业', key: 'industry', width: 12 },
    { header: '规模', key: 'scale', width: 8 },
    { header: '省份', key: 'province', width: 8 },
    { header: '城市', key: 'city', width: 8 },
    { header: '状态', key: 'status', width: 10 },
    { header: '负责人', key: 'ownerName', width: 10 },
    { header: '年度合作额(万)', key: 'annualAmount', width: 14 },
    { header: '风险分', key: 'riskScore', width: 8 }
  ];
  partners.forEach(p => ws.addRow({ ...p, status: statusLabel[p.status] ?? p.status }));
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '伙伴主数据.xlsx';
  a.click();
  URL.revokeObjectURL(url);
  pushToast('success', `已导出 ${partners.length} 条伙伴`);
}

/** 解析表格文件为二维字符串数组；csv 按逗号切分，xlsx 取第一个工作表 */
async function readGrid(file: File): Promise<string[][] | null> {
  if (file.name.toLowerCase().endsWith('.csv')) {
    return (await file.text())
      .trim()
      .split(/\r?\n/)
      .map(l => l.split(',').map(c => c.trim()));
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return null;
  const grid: string[][] = [];
  ws.eachRow(row => {
    const arr: string[] = [];
    row.eachCell({ includeEmpty: true }, (c, i) => {
      arr[i - 1] = String(c.value ?? '').trim();
    });
    grid.push(arr);
  });
  return grid;
}

/**
 * 导入伙伴主数据：按信用代码/名称查重，重复行跳过并计数。
 * 返回导入结果统计，失败（无工作表）返回 null。
 */
export async function importPartnersFile(file: File): Promise<{ added: number; skipped: number } | null> {
  const grid = await readGrid(file);
  if (!grid) {
    pushToast('error', '未找到工作表');
    return null;
  }
  const header = grid[0] ?? [];
  // 表头匹配用 title 命名：h 已被 vue 的 h() 占用，同名会触发 no-shadow。
  const col = (names: string[]) => header.findIndex(title => names.some(n => String(title ?? '').includes(n)));
  const cName = col(['企业名称', '名称']);
  const cCode = col(['信用代码']);
  const cLegal = col(['法人']);
  const cInd = col(['行业']);
  const cProv = col(['省份']);
  const cCity = col(['城市']);
  const cell = (r: string[], c: number) => (c >= 0 ? (r[c] ?? '') : '');
  const seen = new Set<string>();
  let added = 0;
  let skipped = 0;
  grid.slice(1).forEach(r => {
    const name = cell(r, cName);
    if (!name) return;
    const code = cell(r, cCode);
    const key = code || name;
    if (seen.has(key) || db.partners.some(p => (code && p.creditCode === code) || p.name === name)) {
      skipped += 1;
      return;
    }
    seen.add(key);
    addPartner({
      name,
      creditCode: code,
      legalPerson: cell(r, cLegal),
      industry: cell(r, cInd) || '其它',
      province: cell(r, cProv),
      city: cell(r, cCity)
    });
    added += 1;
  });
  pushToast('success', `导入完成：新增 ${added}，跳过重复 ${skipped}`);
  return { added, skipped };
}
