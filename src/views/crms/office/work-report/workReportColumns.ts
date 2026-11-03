/**
 * 工作报告列表列定义（结构级 1:1 对齐原型《工作报告》）
 *
 * 20261027-chenweihua：原型表头逐列照抄，顺序不动：
 * 报告标题 / 提交人员 / 报告类型 / 批阅状态 / 提交时间 / 操作。
 *
 * <p>20261027-chenweihua：原型没有「报告编号」这一列（编号显示在标题前的图标上），
 * 所以表格里也不单独列一列编号 —— 编号仍在弹窗与导出里保留，只是不占表头位置。
 *
 * <p>20261027-chenweihua：原型的「批阅状态」取值是 已批阅 / 未批阅，
 * 后端枚举是 submitted（已提交）/ read（已阅）—— 语义一致，
 * 标签文案按原型的「已批阅 / 未批阅」显示，状态色沿用后端枚举。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_WORK_REPORT_TYPE_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmActionColumnWidth } from '@/views/crms/utils/column';
import type { CrmWorkReport } from '@/types/api/crms';

/** 工作报告行上可触发的动作 */
export interface WorkReportActionHandlers {
  onDetail?: (row: CrmWorkReport) => void;
  onRemove?: (row: CrmWorkReport) => void;
}

/**
 * 列设置面板的可选列。
 *
 * 20261027-chenweihua：原型《工作报告》的 Axure 注释里没有「列表⌄」列设置组件
 * （只有排序 / 导出 / 导入），所以这一页不提供列设置面板，列定义从表格列推导。
 */

/** 工作报告表格列 */
export function buildWorkReportColumns(handlers: WorkReportActionHandlers): DataTableColumns<CrmWorkReport> {
  const columns: DataTableColumns<CrmWorkReport> = [
    {
      title: '报告标题',
      key: 'title',
      width: 220,
      ellipsis: { tooltip: true },
      render: (row: CrmWorkReport) => formatCrmText(row.title)
    },
    {
      title: '提交人员',
      key: 'submitterName',
      width: 110,
      render: (row: CrmWorkReport) => formatCrmText(row.submitterName)
    },
    {
      title: '报告类型',
      key: 'reportType',
      width: 100,
      render: (row: CrmWorkReport) => crmLabel(CRM_WORK_REPORT_TYPE_LABEL, row.reportType)
    },
    {
      title: '批阅状态',
      key: 'status',
      width: 100,
      // 20261027-chenweihua：原型写的是「已批阅 / 未批阅」，
      // 这里按原型文案显示，底层仍是后端的 submitted / read 枚举。
      render: (row: CrmWorkReport) =>
        h(CrmStatusTag, {
          code: row.status,
          label: row.status === 'read' ? '已批阅' : '未批阅'
        })
    },
    {
      title: '提交时间',
      key: 'submitTime',
      width: 170,
      render: (row: CrmWorkReport) => formatCrmDateTime(row.submitTime)
    }
  ];

  const actions: { key: keyof WorkReportActionHandlers; label: string; type?: 'primary' | 'error' | 'warning' }[] = [
    { key: 'onDetail', label: '详情', type: 'primary' },
    { key: 'onRemove', label: '删除', type: 'error' }
  ];
  const specs = actions.filter(spec => handlers[spec.key]);
  if (!specs.length) return columns;

  columns.push({
    title: '操作',
    key: 'actions',
    width: crmActionColumnWidth(specs.map(spec => spec.label)),
    fixed: 'right',
    render: (row: CrmWorkReport) => {
      return h(
        NSpace,
        { size: 'small', wrap: false },
        {
          default: () =>
            specs.map(spec =>
              h(
                NButton,
                {
                  size: 'tiny',
                  text: true,
                  type: spec.type ?? 'default',
                  onClick: () => handlers[spec.key]?.(row)
                },
                { default: () => spec.label }
              )
            )
        }
      );
    }
  });

  return columns;
}

/** 固定列（不参与列设置勾选）：操作列固定显示并排在最后 */
export const WORK_REPORT_FIXED_COLUMN_KEYS = ['actions'];

/** 默认可见列（原型默认列顺序） */
export const WORK_REPORT_DEFAULT_COLUMN_KEYS = [
  'title',
  'submitterName',
  'reportType',
  'status',
  'submitTime',
  'actions'
];
