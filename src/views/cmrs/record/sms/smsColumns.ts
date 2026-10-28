/**
 * 短信记录列表列定义（结构级 1:1 对齐原型《短信记录_1》）
 *
 * 20261027-chenweihua：原型的列只有六列 —— 发送人员 / 发送时间 / 接收对象 /
 * 接收号码 / 短信内容 / 操作，列位与顺序照抄。
 *
 * <p>「接收对象」原型里是接收人姓名，后端短信记录表没有这个字段
 * （只有 biz_name 关联业务名称），这里显示关联业务名称，不编造人名。
 */
import { h } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmSmsRecord } from '@/types/api/cmrs';
import type { CrmExportColumn } from '@/views/cmrs/utils/export';

/** 短信记录表格列 */
export function buildSmsRecordColumns(options: {
  onRemove: (row: CrmSmsRecord) => void;
}): DataTableColumns<CrmSmsRecord> {
  return [
    {
      title: '发送人员',
      key: 'creatorName',
      width: 120,
      render: (row: CrmSmsRecord) => formatCrmText(row.creatorName)
    },
    {
      title: '发送时间',
      key: 'sendTime',
      width: 160,
      render: (row: CrmSmsRecord) => formatCrmDateTime(row.sendTime)
    },
    {
      title: '接收对象',
      key: 'bizName',
      minWidth: 140,
      ellipsis: { tooltip: true },
      render: (row: CrmSmsRecord) => formatCrmText(row.bizName)
    },
    {
      title: '接收号码',
      key: 'receiverPhone',
      width: 130,
      render: (row: CrmSmsRecord) => formatCrmText(row.receiverPhone)
    },
    {
      title: '短信内容',
      key: 'content',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: (row: CrmSmsRecord) => formatCrmText(row.content)
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      fixed: 'right',
      render: (row: CrmSmsRecord) =>
        h(NSpace, { size: 12, align: 'center' }, () => [
          h(NButton, { text: true, type: 'error', onClick: () => options.onRemove(row) }, () => '删除')
        ])
    }
  ];
}

/** 导出列（选中数据导出用；表头文案与列表一致） */
export const SMS_RECORD_CSV_COLUMNS: CrmExportColumn<CrmSmsRecord>[] = [
  { title: '发送人员', key: 'creatorName', get: row => row.creatorName },
  { title: '发送时间', key: 'sendTime', get: row => formatCrmDateTime(row.sendTime) },
  { title: '接收对象', key: 'bizName', get: row => row.bizName },
  { title: '接收号码', key: 'receiverPhone', get: row => row.receiverPhone },
  { title: '短信内容', key: 'content', get: row => row.content }
];

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_SMS_RECORD_SCROLL_X = 1100;
