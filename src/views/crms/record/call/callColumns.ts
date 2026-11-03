/**
 * 通话记录列表列定义（结构级 1:1 对齐原型《通话记录_1》）
 *
 * 20261027-chenweihua：原型的列只有七列 —— 通话人员 / 呼叫时间 / 呼叫类型 /
 * 呼叫对象 / 呼叫号码 / 通话时长 / 操作，列位与顺序都照抄，不多不少。
 *
 * <p>两处后端缺口，列位保留、值如实显示：
 * - 「呼叫对象」原型里是被叫人姓名，后端通话记录表没有这个字段
 *   （只有 biz_name 关联业务名称），这里显示关联业务名称；
 * - 「通话时长」后端存的是秒，按「分:秒」呈现，避免用户看到一串裸数字。
 */
import { h } from 'vue';
import type { VNode } from 'vue';
import { NButton, NSpace, NTooltip } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmCallRecord } from '@/types/api/crms';
import type { CrmExportColumn } from '@/views/crms/utils/export';

/**
 * 呼叫类型文案。
 *
 * 20261027-chenweihua：原型写「主叫 / 被叫」，后端枚举是 in/out（呼入 / 呼出），
 * 语义一一对应，这里按原型文案翻译，取值仍用后端枚举。
 */
const CALL_TYPE_LABEL: Record<string, string> = {
  out: '主叫',
  in: '被叫'
};

/** 秒 → 「分:秒」（原型示例 01:00） */
export function formatCallDuration(seconds?: number | null): string {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '—';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/** 播放按钮（没有录音地址时置灰） */
function renderPlay(row: CrmCallRecord): VNode {
  if (!row.recordUrl) {
    return h(NButton, { text: true, disabled: true }, () => '播放');
  }
  return h(
    NTooltip,
    { trigger: 'hover' },
    {
      trigger: () =>
        h(
          NButton,
          { text: true, type: 'primary', onClick: () => window.open(row.recordUrl as string, '_blank') },
          () => '播放'
        ),
      default: () => '在新窗口打开录音'
    }
  );
}

/** 下载按钮（没有录音地址时置灰） */
function renderDownload(row: CrmCallRecord): VNode {
  if (!row.recordUrl) {
    return h(NButton, { text: true, disabled: true }, () => '下载');
  }
  return h(NButton, { text: true, type: 'primary', tag: 'a', href: row.recordUrl, download: '' }, () => '下载');
}

/** 通话记录表格列 */
export function buildCallRecordColumns(options: {
  onRemove: (row: CrmCallRecord) => void;
}): DataTableColumns<CrmCallRecord> {
  return [
    {
      title: '通话人员',
      key: 'callerName',
      width: 120,
      render: (row: CrmCallRecord) => formatCrmText(row.callerName)
    },
    {
      title: '呼叫时间',
      key: 'callTime',
      width: 160,
      render: (row: CrmCallRecord) => formatCrmDateTime(row.callTime)
    },
    {
      title: '呼叫类型',
      key: 'direction',
      width: 100,
      render: (row: CrmCallRecord) => CALL_TYPE_LABEL[row.direction] ?? formatCrmText(row.direction)
    },
    {
      title: '呼叫对象',
      key: 'bizName',
      minWidth: 150,
      ellipsis: { tooltip: true },
      render: (row: CrmCallRecord) => formatCrmText(row.bizName)
    },
    {
      title: '呼叫号码',
      key: 'calleePhone',
      width: 130,
      render: (row: CrmCallRecord) => formatCrmText(row.calleePhone)
    },
    {
      title: '通话时长',
      key: 'duration',
      width: 100,
      align: 'right',
      render: (row: CrmCallRecord) => formatCallDuration(row.duration)
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      fixed: 'right',
      render: (row: CrmCallRecord) =>
        h(NSpace, { size: 12, align: 'center' }, () => [
          renderPlay(row),
          renderDownload(row),
          h(NButton, { text: true, type: 'error', onClick: () => options.onRemove(row) }, () => '删除')
        ])
    }
  ];
}

/** 导出列（选中数据导出用；表头文案与列表一致） */
export const CALL_RECORD_CSV_COLUMNS: CrmExportColumn<CrmCallRecord>[] = [
  { title: '通话人员', key: 'callerName', get: row => row.callerName },
  { title: '呼叫时间', key: 'callTime', get: row => formatCrmDateTime(row.callTime) },
  { title: '呼叫类型', key: 'direction', get: row => CALL_TYPE_LABEL[row.direction] ?? row.direction },
  { title: '呼叫对象', key: 'bizName', get: row => row.bizName },
  { title: '呼叫号码', key: 'calleePhone', get: row => row.calleePhone },
  { title: '通话时长', key: 'duration', get: row => formatCallDuration(row.duration) }
];

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_CALL_RECORD_SCROLL_X = 1160;

/** 列表页用的列 key 清单（列设置面板与导出都从这里推导） */
export const CALL_RECORD_COLUMN_KEYS = ['callerName', 'callTime', 'direction', 'bizName', 'calleePhone', 'duration'];
