/**
 * 业绩目标列表列定义（结构级 1:1 对齐原型《公司目标》《部门目标》《业绩目标》）
 *
 * 20261027-chenweihua：三张原型页其实是**同一张表的三个页签**：
 * - 成员目标（原型《业绩目标》）：姓名 / 所属部门 / 目标财年 / 目标类型 / 年度目标 / 目标单位 /
 *   第一季度…第四季度 / 1月…12月；
 * - 部门目标：部门 / 目标财年 / 目标类型 / 年度目标 / 目标单位 / 四个季度 / 12 个月；
 * - 公司目标：目标财年 / 目标类型 / 年度目标 / 目标单位 / 四个季度 / 12 个月。
 *
 * <p>后端 `fe_crm_target` 一条记录 = 一个「某个主体 + 某个周期（年/季/月）」的目标，
 * 所以原型那种「一行看全四个季度和十二个月」的宽表要在前端按主体横向展开
 * （{@link pivotTargetRows}）。这里只负责把展开后的行摆成原型那样的宽表。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmAmount, formatCrmText } from '@/views/crms/utils/format';
import { CRM_TARGET_METRIC_LABEL, CRM_TARGET_SCOPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import type { CrmTarget, CrmTargetMetric, CrmTargetScope } from '@/types/api/crms';

/** 展开后的一行：一个主体的年度 / 四个季度 / 十二个月目标 */
export interface TargetPivotRow {
  /** 行 key（主体 id） */
  key: string;
  /** 主体名称（公司 / 部门 / 姓名） */
  name: string;
  /** 所属部门（仅成员目标有） */
  deptName?: string;
  /** 目标财年 */
  year: string;
  /** 目标类型 */
  metricLabel: string;
  /** 年度目标 */
  yearAmount?: number;
  /** 四个季度 */
  quarters: (number | undefined)[];
  /** 十二个月 */
  months: (number | undefined)[];
  /** 该主体下参与本次汇总的目标记录 id（勾选、删除用） */
  recordIds: string[];
}

/** 指标 → 目标单位（原型「目标单位」列） */
export const TARGET_METRIC_UNIT: Record<CrmTargetMetric, string> = {
  amount: '元',
  customer: '个',
  opportunity: '个',
  followup: '次'
};

/**
 * 把「一个周期一条」的目标记录展开成原型那种宽表的一行一主体。
 *
 * @param rows 后端返回的目标记录
 * @param scope 目标范围（成员 / 部门 / 公司），决定分组键与首列
 * @param deptNames 部门 id → 部门名（目标记录里只有 dept_id，部门名要另取）
 */
export function pivotTargetRows(
  rows: CrmTarget[],
  scope: CrmTargetScope,
  deptNames: Record<string, string> = {}
): TargetPivotRow[] {
  const groups = new Map<string, CrmTarget[]>();
  rows.forEach(row => {
    const key =
      scope === 'company'
        ? 'company'
        : scope === 'dept'
          ? String(row.deptId ?? 'unknown')
          : String(row.ownerId ?? 'unknown');
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  });

  const result: TargetPivotRow[] = [];
  groups.forEach((list, key) => {
    const first = list[0];
    const quarters: (number | undefined)[] = [undefined, undefined, undefined, undefined];
    const months: (number | undefined)[] = Array.from({ length: 12 }, () => undefined);
    let yearAmount: number | undefined;

    list.forEach(row => {
      const amount = row.targetAmount ?? row.targetCount ?? undefined;
      if (row.period === 'year') {
        yearAmount = amount;
        return;
      }
      if (row.period === 'quarter' && row.quarter && row.quarter >= 1 && row.quarter <= 4) {
        quarters[row.quarter - 1] = amount;
        return;
      }
      if (row.period === 'month' && row.month && row.month >= 1 && row.month <= 12) {
        months[row.month - 1] = amount;
      }
    });

    result.push({
      key,
      name:
        scope === 'company'
          ? crmLabel(CRM_TARGET_SCOPE_LABEL, 'company')
          : scope === 'dept'
            ? (deptNames[String(first?.deptId ?? '')] ?? String(first?.deptId ?? '—'))
            : formatCrmText(first?.ownerName),
      deptName: first?.deptId ? (deptNames[String(first.deptId)] ?? String(first.deptId)) : undefined,
      year: first?.year ? `${first.year}年` : '—',
      metricLabel: crmLabel(CRM_TARGET_METRIC_LABEL, first?.metric),
      yearAmount,
      quarters,
      months,
      recordIds: list.map(row => row.id)
    });
  });

  return result;
}

/** 行上可触发的业务动作 */
export interface TargetActionHandlers {
  onRemove?: (row: TargetPivotRow) => void;
}

/** 业绩目标表格列 */
export function buildTargetColumns(
  scope: CrmTargetScope,
  handlers: TargetActionHandlers
): DataTableColumns<TargetPivotRow> {
  const columns: DataTableColumns<TargetPivotRow> = [];

  if (scope === 'member') {
    columns.push({ title: '姓名', key: 'name', width: 110, fixed: 'left' });
    columns.push({ title: '所属部门', key: 'deptName', width: 130, fixed: 'left' });
  } else if (scope === 'dept') {
    columns.push({ title: '部门', key: 'name', width: 150, fixed: 'left' });
  }

  columns.push({ title: '目标财年', key: 'year', width: 110, fixed: 'left' });
  columns.push({ title: '目标类型', key: 'metricLabel', width: 110, fixed: 'left' });
  columns.push({
    title: '年度目标',
    key: 'yearAmount',
    width: 130,
    align: 'right',
    render: (row: TargetPivotRow) => formatCrmAmount(row.yearAmount)
  });
  columns.push({
    title: '目标单位',
    key: 'unit',
    width: 90,
    align: 'center',
    render: () => '元'
  });

  const quarterTitles = ['第一季度', '第二季度', '第三季度', '第四季度'];
  quarterTitles.forEach((title, index) => {
    columns.push({
      title,
      key: `q${index + 1}`,
      width: 120,
      align: 'right',
      render: (row: TargetPivotRow) => formatCrmAmount(row.quarters[index])
    });
  });

  for (let month = 1; month <= 12; month += 1) {
    columns.push({
      title: `${month}月`,
      key: `m${month}`,
      width: 110,
      align: 'right',
      render: (row: TargetPivotRow) => formatCrmAmount(row.months[month - 1])
    });
  }

  columns.push({
    title: '操作',
    key: 'action',
    width: 100,
    fixed: 'right',
    render: (row: TargetPivotRow) =>
      h(
        NSpace,
        { size: 4, wrap: false },
        {
          default: () => [
            handlers.onRemove
              ? h(
                  NButton,
                  { size: 'small', text: true, type: 'error', onClick: () => handlers.onRemove?.(row) },
                  { default: () => '删除' }
                )
              : null
          ]
        }
      )
  });

  return columns;
}
