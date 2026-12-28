/**
 * 20261227-chenweihua：W4 DraftDocument 块安全导出（E-05）。
 * - CSV：RFC4180 引号转义 + UTF-8 BOM，Excel 直接打开不乱码；
 * - Word：构造 Word 兼容 HTML（.doc / application/msword），所有模型文本经 escapeHtml 转义，
 *   不存在 v-html 渲染模型文本的汇点；
 * - PRINT：优先新窗口写入转义后的纯结构化 HTML 并调 window.print()；弹窗被拦截时回退当前窗口打印。
 * 全部为浏览器端真实 Blob / 打印行为，非 toast 假导出；不依赖任何第三方库。
 */
import type { DraftSectionData } from './types';
import { draftToPlainText, safeFileName } from './block-utils';

const BOM = String.fromCharCode(0xfeff);

export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(
    /[&<>"']/g,
    ch =>
      (({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }) as Record<string, string>)[ch]
  );
}

/**
 * CSV 公式注入（D-WB-05）：字符串单元格若以 = + - @ 或 Tab/CR 开头，Excel/WPS 可能按公式解析，
 * 前置单引号强制为文本。仅对 string 生效——number/boolean 保持原生类型（如负数字面量 -1 不被误伤）。
 */
const CSV_FORMULA_LEADING_RE = /^[=+\-@\t\r]/;

export function neutralizeCsvFormula(text: string): string {
  return CSV_FORMULA_LEADING_RE.test(text) ? `'${text}` : text;
}

/** RFC4180 CSV 单元格转义（先做公式中和，再做引号/换行转义）。 */
export function csvCell(value: unknown): string {
  let text: string;
  if (typeof value === 'number' || typeof value === 'boolean') {
    text = String(value);
  } else {
    text = neutralizeCsvFormula(String(value ?? ''));
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** 任意二维表 → CSV 文本（统一走 csvCell，覆盖草稿表与未来表格导出，BOM + CRLF）。 */
export function buildCsv(rows: Array<Array<unknown>>): string {
  return `${BOM}${(rows || []).map(row => (row || []).map(csvCell).join(',')).join('\r\n')}`;
}

export function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // 延迟回收，确保下载已启动
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 草稿 → CSV 文本：标题行 + 章节/要点两列，footer 附在末尾。 */
export function buildDraftCsv(title: string, sections: DraftSectionData[], footer?: string): string {
  const rows: string[][] = [];
  rows.push([title]);
  rows.push([]);
  rows.push(['章节', '要点']);
  for (const section of sections || []) {
    const heading = section?.heading ?? '';
    const points = Array.isArray(section?.points) ? section.points : [];
    if (points.length === 0) {
      rows.push([heading, '']);
    } else {
      for (const point of points) rows.push([heading, String(point ?? '')]);
    }
  }
  if (footer) {
    rows.push([]);
    rows.push([footer]);
  }
  return buildCsv(rows);
}

/** 草稿 → Word 兼容 HTML（全部动态文本转义）。 */
export function buildDraftWordHtml(title: string, sections: DraftSectionData[], footer?: string): string {
  const sectionHtml = (sections || [])
    .map(section => {
      const heading = escapeHtml(section?.heading ?? '');
      const points = (Array.isArray(section?.points) ? section.points : [])
        .map(point => `<li>${escapeHtml(point)}</li>`)
        .join('');
      return `<section><h2>${heading}</h2><ul>${points}</ul></section>`;
    })
    .join('');
  const footerHtml = footer ? `<p class="ab-draft-footer">${escapeHtml(footer)}</p>` : '';
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
body{font-family:"SimSun","Microsoft YaHei",serif;font-size:12pt;line-height:1.7;color:#1f2329;}
h1{font-size:18pt;text-align:center;margin:0 0 16px;}
h2{font-size:14pt;margin:14px 0 6px;}
ul{margin:4px 0 4px 22px;padding:0;}
li{margin:3px 0;}
.ab-draft-footer{margin-top:24px;color:#666;font-size:10.5pt;border-top:1px solid #ccc;padding-top:8px;}
</style></head>
<body><h1>${escapeHtml(title)}</h1>${sectionHtml}${footerHtml}</body></html>`;
}

export function exportDraftCsv(title: string, sections: DraftSectionData[], footer?: string): void {
  downloadBlob(`${safeFileName(title, 'audit-draft')}.csv`, buildDraftCsv(title, sections, footer), 'text/csv;charset=utf-8');
}

export function exportDraftWord(title: string, sections: DraftSectionData[], footer?: string): void {
  downloadBlob(
    `${safeFileName(title, 'audit-draft')}.doc`,
    buildDraftWordHtml(title, sections, footer),
    'application/msword;charset=utf-8'
  );
}

const PRINT_SKELETON = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title></title>
<style>
body{font-family:"SimSun","Microsoft YaHei",serif;font-size:12pt;line-height:1.7;color:#1f2329;margin:24px;}
h1{font-size:18pt;text-align:center;margin:0 0 16px;}
h2{font-size:14pt;margin:14px 0 6px;}
ul{margin:4px 0 4px 22px;padding:0;}li{margin:3px 0;}
.ab-draft-footer{margin-top:24px;color:#666;font-size:10.5pt;border-top:1px solid #ccc;padding-top:8px;}
</style></head><body></body></html>`;

/**
 * 打印草稿：优先独立新窗口（仅含草稿内容，避免打印整个工作台）。
 * 窗口骨架为静态字符串，所有模型文本一律通过 textContent 构建 DOM，不经过 HTML 解析；
 * 弹窗被浏览器拦截时回退 window.print()（测试环境可被 spy 拦截）。
 */
export function printDraft(title: string, sections: DraftSectionData[], footer?: string): void {
  let win: Window | null = null;
  try {
    // 不传 noopener：需要保留窗口句柄以写入纯 DOM 内容并调起打印
    win = window.open('', '_blank', 'width=900,height=700');
  } catch {
    win = null;
  }
  if (win && win.document) {
    const doc = win.document;
    doc.open();
    doc.write(PRINT_SKELETON);
    doc.close();
    doc.title = title;
    const body = doc.body;
    const h1 = doc.createElement('h1');
    h1.textContent = title;
    body.appendChild(h1);
    for (const section of sections || []) {
      const h2 = doc.createElement('h2');
      h2.textContent = section?.heading ?? '';
      body.appendChild(h2);
      const ul = doc.createElement('ul');
      for (const point of section?.points ?? []) {
        const li = doc.createElement('li');
        li.textContent = String(point ?? '');
        ul.appendChild(li);
      }
      body.appendChild(ul);
    }
    if (footer) {
      const p = doc.createElement('p');
      p.className = 'ab-draft-footer';
      p.textContent = footer;
      body.appendChild(p);
    }
    const triggerPrint = (): void => {
      try {
        win?.focus();
        win?.print();
      } catch {
        window.print();
      }
    };
    // 等待样式/文档解析完成后再调起打印
    window.setTimeout(triggerPrint, 300);
    return;
  }
  // 回退：直接调起当前页打印（由 audit-shell 的 @media print 样式承接）
  window.print();
}

/** 供无 DOM 环境/测试断言使用的纯文本投影。 */
export function draftPlainText(title: string, sections: DraftSectionData[], footer?: string): string {
  return draftToPlainText(title, sections, footer);
}
