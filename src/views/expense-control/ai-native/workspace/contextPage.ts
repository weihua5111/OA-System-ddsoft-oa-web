// 20261229-chenweihua：工作台上下文页（来源页）解析与展示文案（纯 TS，不依赖 Vue / DOM）。
// 目的：让「本页解读 / 本页分析」明确指向用户真正所在页，而不是工作台自身或固定页。
import { EXPENSE_LEGACY_LINKS, parseExpensePageTask } from '../semantic';

const REPORT_TAB_LABEL: Record<string, string> = {
  summary: '预算编制汇总表',
  adjust: '预算调整台账',
  over: '超预算与预算外清单',
  alert: '预警清单',
  rule: '科目与控制规则一览'
};

/** 传统页跳转时用 from 携带来源页；缺省时从【本页…】任务里回推；都没有则留空（不猜来源页）。 */
export function resolveContextPage(from: unknown, task: unknown): string {
  const fromPage = typeof from === 'string' ? from.trim() : '';
  if (fromPage) return fromPage;
  const parsed = typeof task === 'string' ? parseExpensePageTask(task) : null;
  if (!parsed) return '';
  return parsed.tab ? `${parsed.path}?tab=${parsed.tab}` : parsed.path;
}

/** 上下文页展示名（含报表页签），供工作台侧栏展示，避免用户误判分析对象。 */
export function contextPageLabel(contextPage: string): string {
  if (!contextPage) return '未指定页面（走默认执行页）';
  const [path, query] = contextPage.split('?');
  const link = EXPENSE_LEGACY_LINKS.find(item => item.route === path);
  const tabMatched = /(?:^|&)tab=([^&]+)/.exec(query || '');
  const tab = tabMatched ? tabMatched[1] : '';
  const base = link ? link.label : path;
  return tab && REPORT_TAB_LABEL[tab] ? `${base} · ${REPORT_TAB_LABEL[tab]}` : base;
}
