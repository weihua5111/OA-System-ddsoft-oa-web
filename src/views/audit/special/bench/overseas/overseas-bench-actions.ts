/**
 * 20261227-chenweihua：境外审计标杆工作台导出动作聚合。
 * 统一从 special-catalog 读取本类口径，组装确定性 AI 研判与 Word/Markdown 草稿，
 * 复用 depth-C10 的真实 Blob 下载；不发起后端请求。
 */
import { downloadMarkdown, downloadWord, fileStamp, nowText } from '../../../demo/ext/depth-C10';
import { getSpecialType } from '../../../demo/ext/special-catalog';
import type { SpecialTypeDef } from '../../../demo/ext/special-expansion-types';
import {
  type OvsCatalogNumbers,
  buildOvsAiResult,
  buildOvsChecklist,
  buildOvsReportHtml,
  fmtWan
} from './overseas-bench-data';

function levelShort(level: 'HIGH' | 'MID' | 'LOW'): string {
  if (level === 'HIGH') return '高';
  if (level === 'MID') return '中';
  return '低';
}

export function catalogNumbers(spec: SpecialTypeDef | undefined): OvsCatalogNumbers {
  return {
    projectAmountWan: (spec?.projects || []).reduce((s, p) => s + p.amountWan, 0),
    findingAmountWan: (spec?.findings || []).reduce((s, f) => s + f.amountWan, 0),
    projectCount: spec?.projects?.length || 0,
    findingCount: spec?.findings?.length || 0,
    programCount: spec?.programs?.length || 0,
    indicatorCount: spec?.indicators?.length || 0,
    basisCount: spec?.basis?.length || 0
  };
}

/** 导出境外审计报告草稿（.doc，Word 兼容 HTML，真实 Blob 下载） */
export function exportOvsWordReport(): void {
  const spec = getSpecialType('special/overseas');
  const catalog = catalogNumbers(spec);
  const checklist = buildOvsChecklist(spec?.programs ?? []);
  const ai = buildOvsAiResult(catalog, checklist, nowText());
  const html = buildOvsReportHtml({ spec, catalog, checklist, ai });
  downloadWord(`境外审计报告草稿-${fileStamp()}.doc`, '境外审计报告草稿（AUDIT-TOP-TIER 3.0 L1 演示）', html);
}

/** 导出 AI 研判报告提纲（Markdown，真实 Blob 下载） */
export function exportOvsOutlineMarkdown(): void {
  const spec = getSpecialType('special/overseas');
  const catalog = catalogNumbers(spec);
  const checklist = buildOvsChecklist(spec?.programs ?? []);
  const ai = buildOvsAiResult(catalog, checklist, nowText());
  const lines: string[] = [];
  lines.push(`# ${spec?.name || '境外审计'}报告提纲（AI 本地研判草稿）`);
  lines.push('');
  lines.push(`- 专项编号：${spec?.code || 'ZX-GLB-01'}`);
  lines.push(`- 生成时间：${ai.generatedAt}`);
  lines.push(
    `- 口径：项目涉及金额 ${fmtWan(catalog.projectAmountWan)} 万元（${catalog.projectCount} 个项目）；问题金额 ${fmtWan(catalog.findingAmountWan)} 万元（${catalog.findingCount} 项问题），两者不混用。`
  );
  lines.push('- 声明：AI 内容由本页演示数据经确定性规则生成，只给建议、不修改业务事实；正式报告须以现场证据为准。');
  lines.push('');
  lines.push('## 一、研判摘要');
  ai.summary.forEach(s => lines.push(`- ${s}`));
  lines.push('');
  lines.push('## 二、风险提示（带数字）');
  ai.risks.forEach(r => {
    lines.push(`- [${levelShort(r.level)}] ${r.title}`);
    lines.push(`  - 证据：${r.evidence}`);
    lines.push(`  - 建议：${r.suggestion}`);
  });
  lines.push('');
  lines.push('## 三、证据核验清单');
  ai.evidence.forEach(e => lines.push(`- [${e.status}] ${e.item}（来源：${e.source}）`));
  lines.push('');
  lines.push('## 四、报告提纲草稿');
  ai.outline.forEach(o => {
    lines.push(`### ${o.heading}`);
    o.points.forEach(p => lines.push(`- ${p}`));
  });
  lines.push('');
  lines.push('> 前端演示内存态数据，刷新复位；本提纲不构成正式审计报告或法律/税务意见。');
  downloadMarkdown(`境外审计AI报告提纲-${fileStamp()}.md`, lines.join('\n'));
}
