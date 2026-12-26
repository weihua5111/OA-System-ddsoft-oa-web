/**
 * 20261226-chenweihua：审计委员会工作报告真实导出器（仅 committee.vue 使用）。
 * - Word：生成带 Office 命名空间的 HTML，以 application/msword Blob 下载 .doc（Word/WPS 可直接打开）；
 * - Markdown：同源报告模型生成 .md 下载；
 * - PDF：新开打印窗口调用 window.print()，由用户选择“另存为 PDF”，打印态样式在 buildReportHtml 内固定。
 * 预览、导出共用同一份 CommitteeReportModel，避免“预览一套、导出一套”。
 */
import type {
  CommitteeBlock,
  CommitteeChapter,
  CommitteeMember,
  CommitteeReportMeta,
  CommitteeTopic,
  TopicStatus,
  VoteChoice
} from '../demo/ext/insight-core';
import { downloadBlob, downloadText, fileStamp } from './insight-common';

export interface CommitteeReportModel {
  meta: CommitteeReportMeta;
  chapters: CommitteeChapter[];
  topics: CommitteeTopic[];
  members: CommitteeMember[];
  generatedAt: string;
  operator: string;
}

export const TOPIC_STATUS_TEXT: Record<TopicStatus, string> = {
  VOTING: '表决中',
  PASSED: '已通过',
  REJECTED: '已驳回',
  POSTPONED: '已暂缓'
};

export const VOTE_CHOICE_TEXT: Record<VoteChoice, string> = {
  FOR: '赞成',
  AGAINST: '反对',
  ABSTAIN: '弃权'
};

function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function blockToMarkdown(b: CommitteeBlock): string {
  const lines: string[] = [];
  lines.push(`#### ${b.title}`);
  if (b.kind === 'METRIC') {
    lines.push('');
    lines.push(`> **${b.value ?? '-'} ${b.unit ?? ''}** （数据来源：${b.source}）`);
  } else if (b.columns?.length && b.rows?.length) {
    lines.push('');
    lines.push(`| ${b.columns.join(' | ')} |`);
    lines.push(`| ${b.columns.map(() => '---').join(' | ')} |`);
    b.rows.forEach(r => lines.push(`| ${r.map(c => String(c ?? '').replace(/\|/g, '\\|')).join(' | ')} |`));
    lines.push('');
    lines.push(`<sub>数据来源：${b.source}</sub>`);
  }
  if (b.note) lines.push('', `备注：${b.note}`);
  return lines.join('\n');
}

export function buildReportMarkdown(m: CommitteeReportModel): string {
  const L: string[] = [];
  L.push(`# ${m.meta.title}`);
  L.push('');
  L.push(`- 报告期：${m.meta.period}`);
  L.push(`- 审议会议：${m.meta.meetingName}`);
  L.push(`- 报告落款日期：${m.meta.reportDate}`);
  L.push(`- 生成时间：${m.generatedAt}（操作人：${m.operator}）`);
  L.push('');
  L.push('---');
  L.push('');
  m.chapters.forEach(c => {
    L.push(`## ${c.no}、${c.title}`);
    L.push('');
    L.push(c.content || '（本章暂无正文）');
    L.push('');
    if (c.dataBlock && !c.blocks.length) {
      L.push(`> ${c.dataBlock}`);
      L.push('');
    }
    c.blocks.forEach(b => L.push(blockToMarkdown(b), ''));
  });

  L.push('---');
  L.push('');
  L.push('## 审议议题与表决结果');
  L.push('');
  m.topics.forEach((t, i) => {
    L.push(`### ${i + 1}. ${t.title}`);
    L.push('');
    L.push(
      `- 议题类型：${t.type}；状态：${TOPIC_STATUS_TEXT[t.status]}；提案人：${t.proposer}（${t.dept}）；提交日期：${t.date}`
    );
    L.push(`- 表决要求：${t.voteRule}；应到 ${t.shouldAttend} 人，实到 ${t.attendees} 人`);
    L.push(`- 表决结果：赞成 ${t.votesFor} 票，反对 ${t.votesAgainst} 票，弃权 ${t.votesAbstain} 票`);
    if (t.ballots.length) {
      L.push('- 表决明细：');
      L.push('');
      L.push('  | 委员 | 表决意见 | 登记时间 |');
      L.push('  | --- | --- | --- |');
      t.ballots.forEach(b => L.push(`  | ${b.memberName} | ${VOTE_CHOICE_TEXT[b.choice]} | ${b.time} |`));
      L.push('');
    }
    if (t.resolution) L.push(`- 决议：${t.resolution}`);
    if (t.postponeReason) L.push(`- 暂缓原因：${t.postponeReason}`);
    if (t.decidedAt) L.push(`- 决议时间：${t.decidedAt}（记录人：${t.operator ?? '-'}）`);
    if (t.logs.length) {
      L.push('- 办理留痕：');
      t.logs.forEach(l => L.push(`  - ${l.time}｜${l.operator}｜${l.detail}`));
    }
    L.push('');
  });

  L.push('---');
  L.push('');
  L.push(`<div align="right">${m.meta.issuer}</div>`);
  L.push('');
  L.push(`<div align="right">${m.meta.reportDate}</div>`);
  L.push('');
  return L.join('\n');
}

function blockToHtml(b: CommitteeBlock): string {
  const head = `<h4 class="blk-title">${esc(b.title)}</h4>`;
  if (b.kind === 'METRIC') {
    return `${head}<p class="metric"><span class="metric-value">${esc(b.value ?? '-')}</span><span class="metric-unit">${esc(b.unit ?? '')}</span><span class="metric-source">数据来源：${esc(b.source)}</span></p>`;
  }
  if (b.columns?.length && b.rows?.length) {
    const thead = `<tr>${b.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr>`;
    const tbody = b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
    return `${head}<table class="data-table"><thead>${thead}</thead><tbody>${tbody}</tbody></table><p class="source">数据来源：${esc(b.source)}</p>`;
  }
  return `${head}<p>${esc(b.note || b.source)}</p>`;
}

export function buildReportHtml(m: CommitteeReportModel): string {
  const chaptersHtml = m.chapters
    .map(c => {
      const legacy = c.dataBlock && !c.blocks.length ? `<p class="legacy-block">${esc(c.dataBlock)}</p>` : '';
      const blocks = c.blocks.map(blockToHtml).join('');
      return `<section class="chapter"><h2>${esc(c.no)}、${esc(c.title)}</h2><p class="body">${esc(c.content || '（本章暂无正文）').replace(/\n/g, '<br/>')}</p>${legacy}${blocks}</section>`;
    })
    .join('');

  const topicsHtml = m.topics
    .map((t, i) => {
      const ballots = t.ballots.length
        ? `<table class="data-table ballot-table"><thead><tr><th>委员</th><th>表决意见</th><th>登记时间</th></tr></thead><tbody>${t.ballots
            .map(
              b =>
                `<tr><td>${esc(b.memberName)}</td><td>${esc(VOTE_CHOICE_TEXT[b.choice])}</td><td>${esc(b.time)}</td></tr>`
            )
            .join('')}</tbody></table>`
        : '';
      const logs = t.logs.length
        ? `<ul class="logs">${t.logs.map(l => `<li><span class="log-time">${esc(l.time)}</span>｜${esc(l.operator)}｜${esc(l.detail)}</li>`).join('')}</ul>`
        : '';
      return `<section class="topic">
        <h3>${i + 1}. ${esc(t.title)}</h3>
        <p class="topic-meta">类型：${esc(t.type)}｜状态：${esc(TOPIC_STATUS_TEXT[t.status])}｜提案人：${esc(t.proposer)}（${esc(t.dept)}）｜提交日期：${esc(t.date)}</p>
        <p class="topic-meta">表决要求：${esc(t.voteRule)}｜应到 ${t.shouldAttend} 人，实到 ${t.attendees} 人</p>
        <p class="votes">赞成 <b>${t.votesFor}</b> 票&nbsp;&nbsp;反对 <b>${t.votesAgainst}</b> 票&nbsp;&nbsp;弃权 <b>${t.votesAbstain}</b> 票</p>
        ${ballots}
        ${t.resolution ? `<p class="resolution"><b>决议：</b>${esc(t.resolution)}</p>` : ''}
        ${t.postponeReason ? `<p class="postpone"><b>暂缓原因：</b>${esc(t.postponeReason)}</p>` : ''}
        ${t.decidedAt ? `<p class="topic-meta">决议时间：${esc(t.decidedAt)}（记录人：${esc(t.operator ?? '-')}）</p>` : ''}
        ${logs}
      </section>`;
    })
    .join('');

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8"/>
<title>${esc(m.meta.title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->
<style>
  body { font-family: "SimSun", "宋体", serif; font-size: 12pt; color: #1f2329; line-height: 1.7; }
  .report-title { text-align: center; font-size: 20pt; font-weight: 700; margin: 12px 0 6px; font-family: "SimHei", "黑体", sans-serif; }
  .report-sub { text-align: center; color: #555; font-size: 10.5pt; margin-bottom: 14px; }
  .meta-line { color: #444; font-size: 10.5pt; margin: 2px 0; }
  h2 { font-size: 14pt; font-family: "SimHei", "黑体", sans-serif; margin: 18px 0 8px; }
  h3 { font-size: 12pt; margin: 14px 0 6px; }
  h4.blk-title { font-size: 11.5pt; margin: 12px 0 6px; border-left: 4px solid #2f5496; padding-left: 8px; }
  p.body { text-indent: 2em; margin: 6px 0; white-space: pre-wrap; }
  .legacy-block { background: #f4f6fa; border: 1px solid #d9e0ec; padding: 8px 12px; color: #333; }
  .metric { margin: 6px 0; }
  .metric-value { font-size: 18pt; font-weight: 700; color: #2f5496; margin-right: 6px; }
  .metric-unit { font-size: 11pt; color: #555; margin-right: 12px; }
  .metric-source, .source { color: #888; font-size: 9.5pt; }
  table.data-table { border-collapse: collapse; width: 100%; margin: 8px 0; font-size: 10pt; }
  table.data-table th, table.data-table td { border: 1px solid #9aa7bd; padding: 5px 8px; text-align: left; vertical-align: top; }
  table.data-table th { background: #eef2f9; font-weight: 700; }
  .topic { border: 1px solid #d9e0ec; padding: 10px 14px; margin: 10px 0; page-break-inside: avoid; }
  .topic-meta { color: #555; font-size: 10pt; margin: 3px 0; }
  .votes { margin: 6px 0; font-size: 11pt; }
  .resolution { background: #f0f7f2; border-left: 4px solid #2f9e6e; padding: 8px 12px; }
  .postpone { background: #fdf6ec; border-left: 4px solid #d99a1c; padding: 8px 12px; }
  ul.logs { margin: 6px 0; padding-left: 20px; font-size: 9.5pt; color: #555; }
  .log-time { font-variant-numeric: tabular-nums; }
  .sign { margin-top: 36px; text-align: right; }
  .sign p { margin: 4px 0; }
  @media print { .no-print { display: none; } body { margin: 0; } }
</style>
</head>
<body>
  <h1 class="report-title">${esc(m.meta.title)}</h1>
  <div class="report-sub">${esc(m.meta.meetingName)} · ${esc(m.meta.period)}</div>
  <p class="meta-line">报告期：${esc(m.meta.period)}</p>
  <p class="meta-line">审议会议：${esc(m.meta.meetingName)}</p>
  <p class="meta-line">报告落款日期：${esc(m.meta.reportDate)}</p>
  <p class="meta-line">生成时间：${esc(m.generatedAt)}（操作人：${esc(m.operator)}）</p>
  <hr/>
  ${chaptersHtml}
  <h2>审议议题与表决结果</h2>
  ${topicsHtml}
  <div class="sign">
    <p>${esc(m.meta.issuer)}</p>
    <p>${esc(m.meta.reportDate)}</p>
  </div>
</body>
</html>`;
}

export function downloadReportWord(m: CommitteeReportModel): string {
  const filename = `${m.meta.title}-${fileStamp()}.doc`;
  downloadBlob(filename, new Blob([`\uFEFF${buildReportHtml(m)}`], { type: 'application/msword;charset=utf-8' }));
  return filename;
}

export function downloadReportMarkdown(m: CommitteeReportModel): string {
  const filename = `${m.meta.title}-${fileStamp()}.md`;
  downloadText(filename, `\uFEFF${buildReportMarkdown(m)}`, 'text/markdown;charset=utf-8');
  return filename;
}

/** 调起打印（可另存 PDF）；弹窗被拦截时返回 false，由调用方回退 Word 下载 */
export function printReport(m: CommitteeReportModel): boolean {
  const win = window.open('', '_blank', 'width=960,height=1000');
  if (!win) return false;
  win.document.open();
  win.document.write(buildReportHtml(m));
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    try {
      win.print();
    } catch {
      // 打印窗口异常时保留窗口内容，用户可手动 Ctrl+P
    }
  }, 350);
  return true;
}
