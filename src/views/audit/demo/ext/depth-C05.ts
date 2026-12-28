/**
 * 20261227-C05：finding-remediation 分区（PBC / 发现 / 报告 / 复核 / 归档 / 问题 / 整改 / 督办 / 问责 / 线索 / 借阅）
 * 前端深度补齐共用工具，仅本分区 17 个页面引用。
 * 边界：纯前端演示态工具（真实 Blob 下载、AI 建议预设、时间格式化），不访问后端、不修改业务数据。
 * 导出口径：CSV 带 \uFEFF BOM；Word 为 HTML 内核 .doc；Markdown 为标准表格；均基于当前筛选全量数据。
 */
import dayjs from 'dayjs';
import type { AiAdviceData } from '../../types-grc';

export function nowText(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function todayText(): string {
  return dayjs().format('YYYY-MM-DD');
}

function escapeHtml(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function csvCell(v: string | number | null | undefined): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadText(filename: string, content: string, mime: string): void {
  downloadBlob(filename, new Blob([content], { type: mime }));
}

/** 导出带 BOM 的 UTF-8 CSV（Excel 直接打开中文不乱码） */
export function downloadCsv(
  filename: string,
  header: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const lines = [header.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  downloadText(filename, `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
}

export interface ExportTable {
  header: string[];
  rows: Array<Array<string | number | null | undefined>>;
}

/** 导出 Word 可直接打开的 .doc（HTML 表格内核，无需新依赖） */
export function downloadWordDoc(filename: string, title: string, table: ExportTable): void {
  const { header, rows } = table;
  const head = header.map(h => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(String(c ?? ''))}</td>`).join('')}</tr>`).join('');
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title><style>body{font-family:"宋体",SimSun,serif;font-size:12px}h2{text-align:center}table{border-collapse:collapse;width:100%}th,td{border:1px solid #666;padding:4px 6px;font-size:11px}th{background:#f0f0f0}</style></head><body><h2>${escapeHtml(
    title
  )}</h2><table border="1" cellspacing="0" cellpadding="4"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  downloadText(filename, html, 'application/msword;charset=utf-8');
}

/** 导出 Markdown 表格 */
export function downloadMarkdown(filename: string, title: string, table: ExportTable): void {
  const { header, rows } = table;
  const mdCell = (v: string | number | null | undefined): string =>
    String(v ?? '')
      .replace(/\|/g, '\\|')
      .replace(/\r?\n/g, ' ');
  const lines = [
    `# ${title}`,
    '',
    `> 导出时间：${nowText()}（演示数据，仅当前浏览器内存态）`,
    '',
    `| ${header.map(mdCell).join(' | ')} |`,
    `| ${header.map(() => '---').join(' | ')} |`,
    ...rows.map(r => `| ${r.map(mdCell).join(' | ')} |`)
  ];
  downloadText(filename, lines.join('\n'), 'text/markdown;charset=utf-8');
}

/** 文件名时间戳 YYYYMMDD-HHmm */
export function fileStamp(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

// ---------------- 页面级 AI 建议预设（只读建议，不写业务事实） ----------------

const ADVICE: Record<string, AiAdviceData> = {
  'pbc/list': {
    title: 'PBC 资料清单管理建议',
    text: '建议按审计项目与资料重要性分级跟踪：逾期未提交资料自动升级催办；已提交资料在 2 个工作日内完成完整性检查，退回须注明具体缺项；确认接收后同步登记附件份数与纸质/电子载体，确保审计证据链完整。',
    basis: ['内部审计具体准则第 2104 号——审计证据', '集团审计资料管理办法'],
    confidence: 0.86,
    mode: '审计作业建议'
  },
  'portal/pbc': {
    title: '被审计单位填报建议',
    text: '请按清单逐项填报并在提交前自检附件完整性；被退回资料应依据退回原因补充后重新提交，撤回仅适用于尚未被审计方确认的资料；上传文件须为 PDF/Office/压缩包等允许类型且不超过 20MB。',
    basis: ['PBC 资料需求清单填报说明', '审计证据充分性要求'],
    confidence: 0.84,
    mode: '填报指引'
  },
  'finding/list': {
    title: '审计发现管理建议',
    text: '审计发现应完整记载条件（事实）、标准（依据）、原因、影响与建议五要素；重大发现须经被审计单位确认并留痕，下发整改后跟踪至销号；对重复发生、金额重大的发现应提示纳入督办与问责联动。',
    basis: ['IIA 国际内部审计实务框架——审计发现', 'R-PRJ-005 发现 5C 完整性校验'],
    confidence: 0.9,
    mode: '审计作业建议'
  },
  'finding/detail': {
    title: '发现详情与证据建议',
    text: '请核对五要素与证据底稿编号的对应关系；证据应可追溯至原始凭证、合同或系统记录；状态流转须满足前置条件（确认需 5C 完整、下发需已确认、销号需已整改），所有动作自动写入轨迹。',
    basis: ['审计证据相关性、可靠性、充分性原则', 'R-PRJ-005'],
    confidence: 0.88,
    mode: '审计作业建议'
  },
  'report/list': {
    title: '审计报告管理建议',
    text: '报告应按“征求意见稿—内部复核—征求意见—签发—归档”流程管理；引用发现须与发现台账一致，签发前完成三级复核全部通过；已签发报告不可直接编辑，修订应重新走复核流程。',
    basis: ['内部审计具体准则——审计报告', 'R-PRJ-003 三级复核'],
    confidence: 0.89,
    mode: '报告质量建议'
  },
  'report/editor': {
    title: '报告编制建议',
    text: '报告各章节应与审计发现、证据底稿交叉索引；审计评价须客观、结论有证据支撑，审计建议应具体可执行并明确整改时限；征求意见反馈与采纳情况应在报告定稿中说明。',
    basis: ['审计报告编制规范', 'R-PRJ-003'],
    confidence: 0.87,
    mode: '报告编制建议'
  },
  'review/detail': {
    title: '三级复核建议',
    text: '复核要点清单须逐项勾选，未完成清单不得出具复核意见；终审环节须明确“通过”或“退回”，不得再转下一级；退回意见应具体到章节与事实，复核意见逐条留痕以便质量追溯。',
    basis: ['R-PRJ-003 三级复核规则', '审计质量控制准则'],
    confidence: 0.9,
    mode: '质量复核建议'
  },
  'archive/list': {
    title: '审计档案归档建议',
    text: '归档前应核对电子文件数、案卷数与报告签发状态（R-PRJ-004）；归档验收应评价卷宗完整性与质量评分，退回须注明缺项；保管期限按永久、30 年、10 年分类，借阅与移交须留痕。',
    basis: ['审计档案管理办法', 'R-PRJ-004 归档清单校验'],
    confidence: 0.88,
    mode: '档案管理建议'
  },
  'issue/list': {
    title: '问题台账与整改建议',
    text: '问题登记应明确责任单位、责任人、整改期限与整改要求；期限按风险等级默认（重大 90 天/较大 60 天/一般 30 天），逾期自动标识；整改率、逾期数随明细实时重算，销号须以验收通过为前提。',
    basis: ['R-REM-001 整改期限规则', '问题整改闭环管理办法'],
    confidence: 0.9,
    mode: '整改闭环建议'
  },
  'issue/detail': {
    title: '问题详情与销号建议',
    text: '整改措施须逐条填报进展并附佐证；提交验收前系统校验每条措施均有佐证（R-REM-003）；验收通过后才可销号，虚假整改将自动重开问题并生成问责草稿，形成“回头看”闭环。',
    basis: ['R-REM-003 销号标准', 'R-REM-004 回头看验证'],
    confidence: 0.91,
    mode: '整改闭环建议'
  },
  'remediation/my': {
    title: '我的整改任务建议',
    text: '请按期限优先级处理任务：逾期与待验收事项优先；更新整改进展时填写可核验的进展说明并上传佐证；完成后提交验收，验收退回须按意见补充材料后重新提交。',
    basis: ['整改责任清单', 'R-REM-003'],
    confidence: 0.85,
    mode: '责任方指引'
  },
  'remediation/dashboard': {
    title: '整改看板建议',
    text: '看板指标随问题明细实时重算，建议重点关注逾期率、待验收积压与重大问题整改进度；对长期未闭环事项可一键发起督办并升级；看板导出基于当前筛选全量数据，可用于整改通报。',
    basis: ['整改闭环管理办法', 'R-REM-002 督办定级规则'],
    confidence: 0.87,
    mode: '管理驾驶建议'
  },
  'remediation/escalation': {
    title: '督办中心建议',
    text: '督办级别按逾期天数自动定级（≥1 天一级、≥15 天二级、≥30 天三级、≥60 天四级），人工级别不得低于系统定级；响应、升级、办结均须登记说明并留痕，四级督办可移交问责。',
    basis: ['R-REM-002 督办升级规则', '问责与线索移送衔接规定'],
    confidence: 0.89,
    mode: '督办处置建议'
  },
  'remediation/detail': {
    title: '整改任务详情建议',
    text: '在同一详情中维护整改措施、佐证材料、督办记录与验收结论；措施新增/编辑/删除与佐证上传均实时写入演示内存态并追加轨迹；提交验收前请确认佐证齐全，避免被验收退回。',
    basis: ['R-REM-003 销号标准', '整改全过程留痕要求'],
    confidence: 0.88,
    mode: '整改作业建议'
  },
  'accountability/list': {
    title: '问责建议管理建议',
    text: '问责应区分问责情形与处理方式（通报批评、诫勉、经济处罚、岗位调整、降职撤职、移送纪检）；拟问责记录须经审批后执行，申诉期间状态单独标识，结案后归档；问责记录可关联问题或线索编号。',
    basis: ['问责管理办法', '员工奖惩管理办法', 'R-REM-004 虚假整改问责联动'],
    confidence: 0.89,
    mode: '问责合规建议'
  },
  'clue/list': {
    title: '问题线索移送建议',
    text: '线索按“登记受理—研判—初核—转办/立案/了结”流转；移送须双人经办（明确承办人与承办部门，R-REM-007），转立案须经研判审批；涉嫌违纪违法的应按规定移送纪检监察机关并留存移送回执。',
    basis: ['R-REM-007 线索移送双人经办', '纪检监察机关问题线索处置规则'],
    confidence: 0.9,
    mode: '线索处置建议'
  },
  'archive/borrow': {
    title: '档案借阅与保管建议',
    text: '档案借阅须经审批并登记借阅用途、期限与归还日期；涉密档案从严控制，归还时核验完整性并登记；逾期未还自动提醒，借阅、批准、归还全过程留痕，确保档案安全可追溯。',
    basis: ['审计档案管理办法', '档案保密与借阅审批规定'],
    confidence: 0.86,
    mode: '档案保密建议'
  }
};

export function c05Advice(pageKey: string): AiAdviceData | null {
  return ADVICE[pageKey] ?? null;
}

export interface BatchRemoveResult {
  ok: number;
  failed: Array<{ id: string; message: string }>;
}

/**
 * 台账批量删除：逐条调用既有删除接口（保留各状态机守卫与留痕），
 * 单条失败不中断整批，返回成功数与被拦截明细，由页面统一提示。
 */
export async function batchRemoveByIds(
  ids: string[],
  remove: (id: string) => Promise<unknown>,
  errorText: (e: unknown) => string
): Promise<BatchRemoveResult> {
  // 并行发起、逐条结算：各记录状态机守卫独立生效，allSettled 保证单条失败不中断整批
  const settled = await Promise.allSettled(ids.map(id => remove(id)));
  const failed: BatchRemoveResult['failed'] = [];
  let ok = 0;
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      ok += 1;
    } else {
      failed.push({ id: ids[index], message: errorText(result.reason) });
    }
  });
  return { ok, failed };
}
