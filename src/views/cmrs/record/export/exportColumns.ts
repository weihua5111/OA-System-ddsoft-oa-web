/**
 * 导出记录列表列定义（结构级 1:1 对齐原型《导出记录》）
 *
 * 20261027-chenweihua：原型的列只有五列 —— 操作人员 / 导出类型 / 数据条数 /
 * 导出时间 / 操作（下载 · 删除），列位与顺序照抄。
 *
 * <p>「下载」指向记录里的 fileUrl（导出任务生成的文件地址）；
 * 没有地址时按钮置灰并说明原因，不给一个点了必然 404 的入口。
 */
import { h } from 'vue';
import { NButton, NSpace, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/cmrs/utils/format';
import { crmModuleLabel } from '@/views/cmrs/utils/dict';
import type { CrmExportRecord } from '@/types/api/cmrs';

/** 导出记录表格列 */
export function buildExportRecordColumns(options: {
  onRemove: (row: CrmExportRecord) => void;
}): DataTableColumns<CrmExportRecord> {
  return [
    {
      title: '操作人员',
      key: 'creatorName',
      width: 140,
      render: (row: CrmExportRecord) => formatCrmText(row.creatorName)
    },
    {
      title: '导出类型',
      key: 'module',
      width: 160,
      render: (row: CrmExportRecord) => crmModuleLabel(row.module)
    },
    {
      title: '数据条数',
      key: 'totalCount',
      width: 120,
      align: 'right',
      render: (row: CrmExportRecord) => formatCrmNumber(row.totalCount)
    },
    {
      title: '导出时间',
      key: 'exportTime',
      width: 170,
      render: (row: CrmExportRecord) => formatCrmDateTime(row.exportTime)
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (row: CrmExportRecord) =>
        h(NSpace, { size: 12, align: 'center' }, () => [
          row.fileUrl
            ? h(
                NTooltip,
                { trigger: 'hover' },
                {
                  trigger: () =>
                    h(
                      NButton,
                      { text: true, type: 'primary', tag: 'a', href: row.fileUrl, download: '' },
                      () => '下载'
                    ),
                  default: () => '下载导出文件'
                }
              )
            : h(
                NTooltip,
                { trigger: 'hover' },
                {
                  trigger: () => h(NButton, { text: true, disabled: true }, () => '下载'),
                  default: () => '这条记录还没有生成文件'
                }
              ),
          h(NButton, { text: true, type: 'error', onClick: () => options.onRemove(row) }, () => '删除')
        ])
    }
  ];
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_EXPORT_RECORD_SCROLL_X = 900;
