/**
 * 20261227：经济责任审计标杆专版导出层。
 * 复用 src/views/audit/demo/ext/depth-C10.ts 的真实 Blob 下载能力：
 * - CSV 带 BOM（Excel 防乱码），按组件当前筛选后的全量行导出（非当前页）；
 * - Word 为 Word 兼容 HTML（.doc），含评价结论草稿与明细表；
 * 全部为前端演示数据，导出文件内显式标注“演示数据、刷新复位”。
 */
import { downloadWord, escapeHtml, exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import {
  CLUE_STATUS_MAP,
  type EconAiSnapshot,
  type EconClue,
  type EconDecision,
  type EconFinding,
  type EconHit,
  type EconLeader,
  type EconPowerItem,
  FINDING_STATUS_MAP,
  RESP_TYPE_MAP,
  SEVERITY_MAP,
  fmtWan
} from './econ-data';

function hitText(hits: EconHit[] | undefined): string {
  if (!hits || !hits.length) return '未命中';
  return hits.map(h => `【${h.level}】${h.label}`).join('；');
}

const RISK_LEVEL_TEXT: Record<string, string> = { HIGH: '高', MID: '中', LOW: '低' };

/** 决策台账 CSV：调用方传入当前筛选后的决策行与命中索引 */
export function exportDecisionsCsv(
  leader: EconLeader,
  rows: EconDecision[],
  hitIndex: Record<string, EconHit[]>
): void {
  exportTableCsv(
    `经济责任审计-三重一大决策台账-${leader.name}-${fileStamp()}.csv`,
    [
      { title: '决策编号', key: 'id' },
      { title: '领导人员', render: () => leader.name },
      { title: '决策事项', key: 'title' },
      { title: '事项类别', key: 'category' },
      { title: '会议名称', key: 'meetingName' },
      { title: '会议日期', key: 'meetingDate' },
      { title: '执行日期', key: 'execDate' },
      { title: '项目涉及金额(万元)', key: 'amountWan' },
      { title: '本级权限(万元)', key: 'authorityLimitWan' },
      { title: '前置研究', render: (r: EconDecision) => (r.preReview ? '是' : '否') },
      { title: '法律审查', render: (r: EconDecision) => (r.legalReview ? '是' : '否') },
      { title: '集体决策', render: (r: EconDecision) => (r.collective ? '是' : '否') },
      { title: '纪要完整', render: (r: EconDecision) => (r.minutesComplete ? '是' : '否') },
      { title: '参会/应到', render: (r: EconDecision) => `${r.attendees}/${r.requiredAttendees}` },
      { title: '表决(同意/反对/弃权)', render: (r: EconDecision) => `${r.voteFor}/${r.voteAgainst}/${r.voteAbstain}` },
      { title: '后评估', key: 'postEval' },
      { title: '校验命中', render: (r: EconDecision) => hitText(hitIndex[r.id]) },
      { title: '事项状态', key: 'status' }
    ],
    rows
  );
}

/** 问题责任认定 CSV：按当前责任类型/关键词筛选后的全量行导出 */
export function exportFindingsCsv(rows: EconFinding[], powerMap: Record<string, EconPowerItem>): void {
  exportTableCsv(
    `经济责任审计-问题责任认定台账-${fileStamp()}.csv`,
    [
      { title: '问题编号', key: 'id' },
      { title: '问题标题', key: 'title' },
      { title: '问题类别', key: 'category' },
      { title: '关联权力事项', render: (r: EconFinding) => powerMap[r.powerId]?.name || r.powerId },
      { title: '责任类型', render: (r: EconFinding) => RESP_TYPE_MAP[r.responsibility] },
      { title: '严重程度', render: (r: EconFinding) => SEVERITY_MAP[r.severity] },
      { title: '整改状态', render: (r: EconFinding) => FINDING_STATUS_MAP[r.status] },
      { title: '认定日期', key: 'foundDate' },
      { title: '项目涉及金额(万元)', key: 'projectAmountWan' },
      { title: '问题金额(万元)', key: 'issueAmountWan' },
      { title: '是否在途疑点', render: (r: EconFinding) => (r.provisional ? '是（未计入台账已认定数）' : '否') },
      { title: '问题描述', key: 'description' },
      { title: '审计依据', key: 'basis' },
      { title: '证据清单', render: (r: EconFinding) => r.evidence.join('；') }
    ],
    rows
  );
}

/** 廉洁线索 CSV */
export function exportCluesCsv(rows: EconClue[]): void {
  exportTableCsv(
    `经济责任审计-廉洁从业信访线索-${fileStamp()}.csv`,
    [
      { title: '线索编号', key: 'id' },
      { title: '类型', key: 'type' },
      { title: '标题', key: 'title' },
      { title: '来源', key: 'source' },
      { title: '收到日期', key: 'receivedDate' },
      { title: '状态', render: (r: EconClue) => CLUE_STATUS_MAP[r.status] },
      { title: '涉及金额(万元)', key: 'amountWan' },
      { title: '摘要', key: 'summary' },
      { title: '核查结果', key: 'result' }
    ],
    rows
  );
}

function table(headers: string[], rows: Array<Array<string | number>>): string {
  const head = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
  const body = rows.map(r => `<tr>${r.map(c => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

/** 任期经济责任审计报告 / 评价结论草稿（Word .doc 真实下载） */
export function exportEconReportWord(input: {
  leader: EconLeader;
  decisions: EconDecision[];
  findings: EconFinding[];
  clues: EconClue[];
  snapshot: EconAiSnapshot;
  hitIndex: Record<string, EconHit[]>;
  scoreText: string;
}): void {
  const { leader, decisions, findings, clues, snapshot, hitIndex, scoreText } = input;

  const metaTable = table(
    ['项目', '内容'],
    [
      ['被审计领导人员', `${leader.name}（${leader.position}）`],
      ['所在单位', leader.orgName],
      ['任期', `${leader.tenureStart} 至 ${leader.tenureEnd}`],
      ['审计年度 / 状态', `${leader.auditYear} / ${leader.auditStatus}`],
      ['既有台账编号（只读关联）', leader.sourceRef],
      ['专版数据编号前缀', 'econb-（独立演示样本，不回写既有台账）'],
      ['评价综合得分', scoreText]
    ]
  );

  const decisionTable = table(
    ['编号', '决策事项', '类别', '会议/日期', '项目涉及金额(万元)', '校验命中'],
    decisions.map(d => [
      d.id,
      d.title,
      d.category,
      `${d.meetingName || '无会议'} ${d.meetingDate || ''}`,
      fmtWan(d.amountWan),
      hitText(hitIndex[d.id])
    ])
  );

  const findingTable = table(
    ['编号', '问题', '责任类型', '严重度', '状态', '项目涉及金额(万元)', '问题金额(万元)'],
    findings.map(f => [
      f.id,
      f.title,
      RESP_TYPE_MAP[f.responsibility],
      SEVERITY_MAP[f.severity],
      FINDING_STATUS_MAP[f.status] + (f.provisional ? '（在途疑点）' : ''),
      fmtWan(f.projectAmountWan),
      fmtWan(f.issueAmountWan)
    ])
  );

  const clueTable = table(
    ['编号', '类型', '标题', '状态', '金额(万元)', '核查结果'],
    clues.map(c => [c.id, c.type, c.title, CLUE_STATUS_MAP[c.status], fmtWan(c.amountWan), c.result])
  );

  const outlineHtml = snapshot.outline.sections
    .map(s => `<h2>${escapeHtml(s.heading)}</h2><ul>${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`)
    .join('');

  const riskHtml = snapshot.risks
    .map(
      r => `<h3>［${RISK_LEVEL_TEXT[r.level] || '中'}风险］${escapeHtml(r.title)}</h3><p>${escapeHtml(r.detail)}</p>`
    )
    .join('');

  const bodyHtml = `
    <p class="meta">报告性质：前端演示数据生成的任期经济责任审计报告/评价结论草稿，仅供审计组参考；AI 只给建议、不修改业务事实，正式报告须履行取证、复核与征求意见程序。</p>
    <h2>一、审计对象与概况</h2>${metaTable}
    <h2>二、本地规则研判摘要（生成时间 ${escapeHtml(snapshot.generatedAt)}）</h2>
    <p>${escapeHtml(snapshot.summary)}</p>
    ${riskHtml}
    <h2>三、“三重一大”决策台账与合规性校验（项目涉及金额口径）</h2>${decisionTable}
    <h2>四、审计发现问题与责任认定（项目涉及金额与问题金额分列）</h2>${findingTable}
    <h2>五、廉洁从业与信访线索</h2>${clueTable}
    <h2>六、评价结论草稿提纲</h2>${outlineHtml}
    <h2>七、证据核验清单</h2>
    ${table(
      ['核验事项', '状态', '来源/说明'],
      snapshot.evidence.map(e => [e.item, e.status, e.source])
    )}
    <p class="meta">金额口径说明：“项目涉及金额”为决策、合同或费用发生口径；“问题金额”为审计认定的违规/损失口径，两者不可混用。本文件由前端真实 Blob 下载生成，演示内存态数据刷新后复位。</p>
  `;

  downloadWord(`任期经济责任审计报告评价结论草稿-${leader.name}-${fileStamp()}.doc`, snapshot.outline.title, bodyHtml);
}
