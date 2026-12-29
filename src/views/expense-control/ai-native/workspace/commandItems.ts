// 20261229-chenweihua：费控工作台快捷任务与命令面板项。
// 快捷 prompt 全部映射已登记能力；写操作快捷任务一律经 approvalCard 确认 → 审批 → 执行一次 → 留痕。
import { EXPENSE_LEGACY_LINKS, EXPENSE_ROUTES, buildExpensePageTask } from '../semantic/links';

export interface CommandItem {
  id: string;
  label: string;
  hint: string;
  kind: 'PROMPT' | 'ROUTE';
  prompt?: string;
  route?: string;
}

/** 「本页」快捷任务必须指向用户真正所在页（从传统页进入工作台时带上来源页），否则会解读到固定页面。 */
const DEFAULT_CONTEXT_PAGE = EXPENSE_ROUTES.ledger;

function buildQuickTasks(contextPage: string): CommandItem[] {
  return [
    {
      id: 'q-brief',
      label: '本页解读',
      hint: '当前页 KPI + 一览表 + 预警清单',
      kind: 'PROMPT',
      prompt: buildExpensePageTask('解读', contextPage)
    },
    {
      id: 'q-analyze',
      label: '本页分析',
      hint: '异常归因 + 整改建议',
      kind: 'PROMPT',
      prompt: buildExpensePageTask('分析', contextPage)
    },
    {
      id: 'q-draft',
      label: '本页草稿',
      hint: '预算执行报告草稿（可导出）',
      kind: 'PROMPT',
      prompt: buildExpensePageTask('草稿', contextPage)
    },
    {
      id: 'q-quota',
      label: '额度问答',
      hint: '销售部差旅费这个月还剩多少预算？',
      kind: 'PROMPT',
      prompt: '销售部差旅费这个月还剩多少预算？'
    },
    {
      id: 'q-alert',
      label: '超支预警分析',
      hint: '哪些部门预算快超了？给整改建议',
      kind: 'PROMPT',
      prompt: '哪些部门预算快超了？给整改建议'
    },
    {
      id: 'q-out',
      label: '预算外分析',
      hint: '预算外占比 + 明细清单',
      kind: 'PROMPT',
      prompt: '本月预算外费用占比多少？列清单'
    },
    {
      id: 'q-adjust',
      label: '发起预算调整（写）',
      hint: '提案 → 确认 → 审批 → 执行一次 → 留痕',
      kind: 'PROMPT',
      prompt: '给销售部差旅费追加 5000 元预算'
    },
    { id: 'q-ledger', label: '预算执行一览表', hint: 'RPT-01 执行明细与合计', kind: 'PROMPT', prompt: '预算执行一览表' },
    {
      id: 'q-precheck',
      label: '预算试算',
      hint: '试算销售部差旅费 3000 元（不落账）',
      kind: 'PROMPT',
      prompt: '试算 销售部 差旅费 3000 元'
    }
  ];
}

export const EXPENSE_QUICK_TASKS: CommandItem[] = buildQuickTasks(DEFAULT_CONTEXT_PAGE);

/** 工作台外层快捷 chips 只展示核心场景，其余在命令面板可见。 */
export const EXPENSE_WORKSPACE_CHIPS: CommandItem[] = EXPENSE_QUICK_TASKS.slice(0, 7);

/** 按来源页生成快捷任务（来源页来自传统页跳转时携带的 from 参数）。 */
export function buildExpenseQuickTasks(contextPage?: string): CommandItem[] {
  return buildQuickTasks(contextPage || DEFAULT_CONTEXT_PAGE);
}

export function buildExpenseWorkspaceChips(contextPage?: string): CommandItem[] {
  return buildExpenseQuickTasks(contextPage).slice(0, 7);
}

export function buildExpenseCommandItems(contextPage?: string): CommandItem[] {
  const routes: CommandItem[] = EXPENSE_LEGACY_LINKS.map(link => ({
    id: `route-${link.key}`,
    label: link.label,
    hint: link.desc,
    kind: 'ROUTE',
    route: link.route
  }));
  return [...buildExpenseQuickTasks(contextPage), ...routes];
}
