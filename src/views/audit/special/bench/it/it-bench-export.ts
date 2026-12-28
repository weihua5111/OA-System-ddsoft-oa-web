/**
 * 20261227-chenweihua：IT 审计标杆真实导出（Word .doc 草稿）。
 * 复用 demo/ext/depth-C10.ts 的 downloadWord/escapeHtml/fileStamp，
 * 浏览器真实 Blob 下载；CSV（BOM）由各面板用 exportTableCsv 按当前筛选全量导出。
 * 所有内容均为前端演示数据生成的草稿，不替代正式审计报告。
 */
import { downloadWord, escapeHtml, fileStamp } from '../../../demo/ext/depth-C10';
import type { SpecialTypeDef } from '../../../demo/ext/special-expansion-types';
import {
  ITB_CLOSURE_MAP,
  ITB_CONCLUSION_MAP,
  ITB_DOMAIN_MAP,
  ITB_HIT_CATEGORY_MAP,
  ITB_OPS_RESULT_MAP,
  ITB_RISK_MAP,
  type ItbAiResult,
  type ItbBenchState,
  type ItbOverview,
  itbOverview,
  systemName
} from './it-bench-data';

function moneyWan(cat: SpecialTypeDef | undefined, kind: 'project' | 'finding'): number {
  if (!cat) return 0;
  const rows = kind === 'project' ? cat.projects : cat.findings;
  return rows.reduce((sum, r) => sum + (Number(r.amountWan) || 0), 0);
}

function metaTable(cat: SpecialTypeDef | undefined, ov: ItbOverview): string {
  const projectAmount = moneyWan(cat, 'project');
  const findingAmount = moneyWan(cat, 'finding');
  return `<h2>一、审计概况（演示草稿）</h2>
<table>
<tr><th style="width:160px;">专项名称</th><td>${escapeHtml(cat?.name || 'IT 审计')}（${escapeHtml(cat?.code || 'ZX-DIG-01')}）</td></tr>
<tr><th>审计定位</th><td>${escapeHtml(cat?.tagline || '信息系统与 ITGC/ITAC 全链路审计')}</td></tr>
<tr><th>审计范围</th><td>${escapeHtml(cat?.scope || '集团总部及二级单位在用核心业务系统、基础设施与外包运维服务')}</td></tr>
<tr><th>系统与覆盖</th><td>本标杆清单 ${ov.systemTotal} 套（关键系统 ${ov.criticalTotal} 套），覆盖 ${ov.orgCount} 个组织单位、用户 ${ov.userTotal.toLocaleString('zh-CN')} 人、接口 ${ov.interfaceTotal} 个</td></tr>
<tr><th>项目涉及金额</th><td><b>${projectAmount.toLocaleString('zh-CN')} 万元</b>（项目台账口径：专项项目涉及金额合计，非问题金额）</td></tr>
<tr><th>问题金额</th><td><b>${findingAmount.toLocaleString('zh-CN')} 万元</b>（问题台账口径：审计问题金额合计，与项目涉及金额口径不同，不得混用）</td></tr>
<tr><th>测试样本</th><td>ITGC 控制 ${ov.controlTotal} 项（例外 ${ov.exceptionCount}、不适用 ${ov.naCount}）；账号权限命中 ${ov.hitTotal} 条；变更运维检查 ${ov.opsTotal} 项（异常 ${ov.opsException}）</td></tr>
</table>`;
}

function itgcTable(state: ItbBenchState): string {
  const rows = state.controls
    .map(
      c => `<tr>
<td>${escapeHtml(c.code)}</td>
<td>${escapeHtml(ITB_DOMAIN_MAP[c.domain])}</td>
<td>${escapeHtml(c.name)}</td>
<td>${escapeHtml(c.procedure)}</td>
<td>${escapeHtml(c.sample)}</td>
<td>${escapeHtml(ITB_CONCLUSION_MAP[c.conclusion])}</td>
<td>${c.exceptionCount}</td>
<td>${escapeHtml(c.exceptionSummary || '—')}</td>
<td>${escapeHtml(c.owner)}</td>
</tr>`
    )
    .join('');
  return `<h2>二、ITGC 控制测试结论（矩阵样本口径）</h2>
<p>说明：本矩阵按访问管理、变更管理、程序开发、运维与备份、接口与日志五个控制域组织，为现场测试样本口径；平台评价指标 I-08「ITGC 控制测试有效率」为含 ITAC 的全量加权口径，两者范围不同。</p>
<table>
<tr><th>控制编号</th><th>控制域</th><th>控制点</th><th>测试程序</th><th>样本</th><th>结论</th><th>例外数</th><th>例外摘要</th><th>执行人</th></tr>
${rows}
</table>`;
}

function hitTable(state: ItbBenchState): string {
  const rows = state.hits
    .map(
      h => `<tr>
<td>${escapeHtml(h.id)}</td>
<td>${escapeHtml(ITB_HIT_CATEGORY_MAP[h.category])}</td>
<td>${escapeHtml(systemName(h.systemId))}</td>
<td>${escapeHtml(h.account)}</td>
<td>${escapeHtml(h.holder)}</td>
<td>${escapeHtml(h.evidence)}</td>
<td>${escapeHtml(ITB_RISK_MAP[h.risk])}</td>
<td>${escapeHtml(h.suggestion)}</td>
<td>${escapeHtml(ITB_CLOSURE_MAP[h.closure])}</td>
</tr>`
    )
    .join('');
  return `<h2>三、账号权限快照比对命中明细（${state.hits.length} 条）</h2>
<table>
<tr><th>编号</th><th>命中模型</th><th>系统</th><th>账号</th><th>持有人</th><th>证据</th><th>风险</th><th>建议审计程序</th><th>闭环状态</th></tr>
${rows}
</table>`;
}

function opsTable(state: ItbBenchState): string {
  const rows = state.ops
    .map(
      o => `<tr>
<td>${escapeHtml(o.code)}</td>
<td>${escapeHtml(o.domain)}</td>
<td>${escapeHtml(o.item)}</td>
<td>${escapeHtml(o.criterion)}</td>
<td>${escapeHtml(o.sample)}</td>
<td>${escapeHtml(ITB_OPS_RESULT_MAP[o.result])}</td>
<td>${escapeHtml(o.evidence)}</td>
<td>${escapeHtml(o.owner)}</td>
<td>${escapeHtml(o.dueDate)}</td>
<td>${escapeHtml(ITB_CLOSURE_MAP[o.closure])}</td>
</tr>`
    )
    .join('');
  return `<h2>四、变更与运维检查及缺陷闭环（${state.ops.length} 项）</h2>
<table>
<tr><th>编号</th><th>领域</th><th>检查项</th><th>判定标准</th><th>样本</th><th>结果</th><th>检查证据</th><th>责任人</th><th>到期日</th><th>闭环</th></tr>
${rows}
</table>`;
}

function closureTable(ov: ItbOverview): string {
  return `<h2>五、缺陷闭环统计</h2>
<table>
<tr><th>缺陷口径</th><th>数量</th><th>说明</th></tr>
<tr><td>缺陷总数（账号命中 + 运维异常 + ITGC 例外）</td><td>${ov.defectTotal}</td><td>按缺陷编号去重跟踪，演示内存态</td></tr>
<tr><td>已闭环</td><td>${ov.defectClosed}</td><td>闭环率 ${ov.closureRate}%</td></tr>
<tr><td>未闭环</td><td>${ov.defectTotal - ov.defectClosed}</td><td>含待整改与整改中，须在正式整改台账跟踪</td></tr>
</table>`;
}

/** 导出 IT 审计发现草稿（Word .doc，真实 Blob） */
export function downloadItFindingsWord(state: ItbBenchState, cat?: SpecialTypeDef): void {
  const ov = itbOverview(state);
  const body = `${metaTable(cat, ov)}${itgcTable(state)}${hitTable(state)}${opsTable(state)}${closureTable(ov)}
<h2>六、审计发现草稿结论</h2>
<p>本次 IT 审计围绕 ITGC 五域控制测试、账号权限快照比对、变更运维与灾备检查展开，共形成账号权限命中 ${ov.hitTotal} 条、ITGC 例外 ${ov.exceptionCount} 项、运维检查异常 ${ov.opsException} 项。主要风险集中在账号权限全生命周期管理、生产变更管控、备份灾备有效性与接口对账四个方面，建议按缺陷台账限期整改并开展控制再测试。</p>
<p class="meta">本文件为前端演示数据生成的审计发现草稿（Word 兼容 HTML/.doc），仅用于产品演示与底稿结构参考，不构成正式审计结论；AI 只给建议、不修改业务事实。</p>`;
  downloadWord(`IT审计发现草稿_${fileStamp()}.doc`, 'IT 审计发现草稿（ITGC 测试与账号权限穿透）', body);
}

/** 导出 ITGC 测试结论草稿（Word .doc，真实 Blob） */
export function downloadItgcWord(state: ItbBenchState, cat?: SpecialTypeDef): void {
  const ov = itbOverview(state);
  const body = `<h2>一、测试概况</h2>
<table>
<tr><th style="width:160px;">专项</th><td>${escapeHtml(cat?.name || 'IT 审计')}（${escapeHtml(cat?.code || 'ZX-DIG-01')}）</td></tr>
<tr><th>控制域</th><td>访问管理 / 变更管理 / 程序开发 / 运维与备份 / 接口与日志</td></tr>
<tr><th>测试规模</th><td>控制 ${ov.controlTotal} 项：运行有效 ${ov.effectiveCount}、例外 ${ov.exceptionCount}、不适用 ${ov.naCount}；样本有效率 ${ov.testedRate}%（剔除不适用项，矩阵样本口径）</td></tr>
<tr><th>测试期间</th><td>2025 年度至现场审计日（演示数据截止 2026-12-26）</td></tr>
</table>
${itgcTable(state)}
<h2>二、测试结论草稿</h2>
<p>经测试，访问管理、变更管理、运维与备份、接口与日志域存在控制例外，主要表现为离职调岗账号回收不及时、特权账号共用、生产变更审批与回退资料不完整、备份恢复与灾备切换演练不足、接口对账差异率偏高；程序开发域控制设计与运行总体有效。建议对例外控制评估缺陷等级，补充样本并执行整改后再测试。</p>
<p class="meta">本文件为前端演示数据生成的 ITGC 测试结论草稿，不替代正式审计底稿与签字结论。</p>`;
  downloadWord(`ITGC控制测试结论草稿_${fileStamp()}.doc`, 'ITGC 控制测试结论草稿', body);
}

/** 导出本地 AI 研判底稿/报告提纲草稿（Word .doc，真实 Blob） */
export function downloadItAiOutlineWord(ai: ItbAiResult, cat?: SpecialTypeDef): void {
  const tips = ai.riskTips
    .map(
      t =>
        `<tr><td>${escapeHtml(t.level)}</td><td>${escapeHtml(t.title)}</td><td>${escapeHtml(t.detail)}</td><td>${escapeHtml(t.suggestion)}</td></tr>`
    )
    .join('');
  const evidence = ai.evidence
    .map(
      e =>
        `<tr><td>${escapeHtml(e.item)}</td><td>${escapeHtml(e.source)}</td><td>${e.status === 'READY' ? '已具备' : '待补充'}</td><td>${escapeHtml(e.owner || '—')}</td></tr>`
    )
    .join('');
  const outline = ai.outline
    .map(s => `<h3>${escapeHtml(s.heading)}</h3><ul>${s.points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`)
    .join('');
  const body = `<h2>一、AI 风险提示（确定性规则，带本页数字）</h2>
<table><tr><th style="width:50px;">等级</th><th style="width:220px;">提示</th><th>依据数字与说明</th><th>建议程序</th></tr>${tips}</table>
<h2>二、证据核验清单</h2>
<table><tr><th>证据项</th><th>来源</th><th>状态</th><th>责任方</th></tr>${evidence}</table>
<h2>三、底稿 / 报告提纲草稿</h2>
${outline}
<p class="meta">生成引擎：${escapeHtml(ai.engine)}；生成时间：${escapeHtml(ai.generatedAt)}。${escapeHtml(ai.disclaimer)}</p>
<p class="meta">专项口径来源：${escapeHtml(cat?.name || 'IT 审计')}（${escapeHtml(cat?.code || 'ZX-DIG-01')}），依据 ${cat?.basis.length || 0} 项、审计程序 ${cat?.programs.length || 0} 项、评价指标 ${cat?.indicators.length || 0} 项。</p>`;
  downloadWord(`IT审计AI研判提纲草稿_${fileStamp()}.doc`, 'IT 审计本地 AI 研判与报告提纲草稿', body);
}
