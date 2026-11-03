/**
 * 导入记录列表列定义（结构级 1:1 对齐原型《导入记录》）
 *
 * 20261027-chenweihua：原型的列只有四列 —— 操作人员 / 导入类型 / 数据条数 / 导入时间，
 * 列位与顺序照抄。这一页原型里**没有勾选列**，底栏也只有分页器。
 *
 * <p>「导入类型」后端存的是模块标识（customer / lead …），这里翻译成中文模块名。
 */
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/crms/utils/format';
import { crmModuleLabel } from '@/views/crms/utils/dict';
import type { CrmImportRecord } from '@/types/api/crms';

/** 导入记录表格列 */
export function buildImportRecordColumns(): DataTableColumns<CrmImportRecord> {
  return [
    {
      title: '操作人员',
      key: 'creatorName',
      width: 140,
      render: (row: CrmImportRecord) => formatCrmText(row.creatorName)
    },
    {
      title: '导入类型',
      key: 'module',
      width: 160,
      render: (row: CrmImportRecord) => crmModuleLabel(row.module)
    },
    {
      title: '数据条数',
      key: 'totalCount',
      width: 120,
      align: 'right',
      render: (row: CrmImportRecord) => formatCrmNumber(row.totalCount)
    },
    {
      title: '导入时间',
      key: 'importTime',
      width: 170,
      render: (row: CrmImportRecord) => formatCrmDateTime(row.importTime)
    }
  ];
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_IMPORT_RECORD_SCROLL_X = 700;
