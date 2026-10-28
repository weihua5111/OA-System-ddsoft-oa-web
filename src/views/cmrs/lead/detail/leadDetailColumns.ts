/**
 * 线索详情各页签的表格列（结构级 1:1 对齐原型《线索详情》）
 *
 * 20261028-chenweihua：原型《线索详情》有 7 个页签，其中 5 个是表格：
 * - 跟进记录：跟进时间 / 跟进类型 / 跟进内容 / 跟进人 / 下次跟进 / 操作；
 * - 任务记录：开始时间 / 任务标题 / 负责人员 / 任务状态 / 紧要程度；
 * - 通话记录：呼叫时间 / 呼叫类型 / 呼叫对象 / 呼叫号码 / 通话时长 / 主叫 / 操作；
 * - 短信记录：跟进人 / 发送时间 / 接收对象 / 接收号码 / 短信内容 / 操作；
 * - 相关附件：附件名称 / 附件格式 / 文件大小 / 上传时间 / 上传人员 / 备注 / 操作。
 *
 * <p>「紧要程度」在任务表上没有对应列（任务表只有 task_type 与 status），
 * 列位保留、显示「—」。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  CRM_CALL_DIRECTION_LABEL,
  CRM_CALL_STATUS_LABEL,
  CRM_FOLLOW_TYPE_LABEL,
  CRM_SMS_SEND_STATUS_LABEL,
  CRM_TASK_STATUS_LABEL
} from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/cmrs/utils/format';
import { crmLabel } from '@/views/cmrs/utils/dict';
import type { CrmCallRecord, CrmFollowup, CrmSmsRecord, CrmTask } from '@/types/api/cmrs';

/** 跟进记录表格列 */
export function buildLeadFollowupColumns(): DataTableColumns<CrmFollowup> {
  return [
    {
      title: '跟进时间',
      key: 'followTime',
      width: 170,
      render: (row: CrmFollowup) => formatCrmDateTime(row.followTime)
    },
    {
      title: '跟进类型',
      key: 'followType',
      width: 110,
      render: (row: CrmFollowup) => crmLabel(CRM_FOLLOW_TYPE_LABEL, row.followType)
    },
    {
      title: '跟进内容',
      key: 'content',
      minWidth: 240,
      ellipsis: { tooltip: true }
    },
    {
      title: '跟进人',
      key: 'creatorName',
      width: 120,
      render: (row: CrmFollowup) => formatCrmText(row.creatorName)
    },
    {
      title: '下次跟进',
      key: 'nextFollowupTime',
      width: 170,
      render: (row: CrmFollowup) => formatCrmDateTime(row.nextFollowupTime)
    }
  ];
}

/** 任务记录表格列 */
export function buildLeadTaskColumns(): DataTableColumns<CrmTask> {
  return [
    {
      title: '开始时间',
      key: 'startTime',
      width: 170,
      render: (row: CrmTask) => formatCrmDateTime(row.startTime)
    },
    {
      title: '任务标题',
      key: 'title',
      minWidth: 200,
      ellipsis: { tooltip: true }
    },
    {
      title: '负责人员',
      key: 'ownerName',
      width: 120,
      render: (row: CrmTask) => formatCrmText(row.ownerName)
    },
    {
      title: '任务状态',
      key: 'status',
      width: 110,
      render: (row: CrmTask) => crmLabel(CRM_TASK_STATUS_LABEL, row.status)
    },
    {
      title: '紧要程度',
      key: 'priority',
      width: 110,
      // 任务表上没有紧要程度列，保留列位显示「—」
      render: () => '—'
    }
  ];
}

/** 通话记录表格列 */
export function buildLeadCallColumns(handlers: {
  onPlay?: (row: CrmCallRecord) => void;
  onRemove?: (row: CrmCallRecord) => void;
}): DataTableColumns<CrmCallRecord> {
  const columns: DataTableColumns<CrmCallRecord> = [
    {
      title: '呼叫时间',
      key: 'callTime',
      width: 170,
      render: (row: CrmCallRecord) => formatCrmDateTime(row.callTime)
    },
    {
      title: '呼叫类型',
      key: 'direction',
      width: 110,
      render: (row: CrmCallRecord) => crmLabel(CRM_CALL_DIRECTION_LABEL, row.direction)
    },
    {
      title: '呼叫对象',
      key: 'bizName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmCallRecord) => formatCrmText(row.bizName)
    },
    {
      title: '呼叫号码',
      key: 'calleePhone',
      width: 140,
      render: (row: CrmCallRecord) => formatCrmText(row.calleePhone)
    },
    {
      title: '通话时长',
      key: 'duration',
      width: 110,
      align: 'right',
      render: (row: CrmCallRecord) => `${formatCrmNumber(row.duration)} 秒`
    },
    {
      title: '主叫',
      key: 'callerName',
      width: 110,
      render: (row: CrmCallRecord) => formatCrmText(row.callerName)
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row: CrmCallRecord) => crmLabel(CRM_CALL_STATUS_LABEL, row.status)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: CrmCallRecord) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onPlay) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onPlay?.(row) }, { default: () => '播放' })
        );
      }
      if (handlers.onRemove) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onRemove?.(row) }, { default: () => '删除' })
        );
      }
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  });

  return columns;
}

/** 短信记录表格列 */
export function buildLeadSmsColumns(handlers: {
  onRemove?: (row: CrmSmsRecord) => void;
}): DataTableColumns<CrmSmsRecord> {
  const columns: DataTableColumns<CrmSmsRecord> = [
    {
      title: '跟进人',
      key: 'creatorName',
      width: 120,
      render: (row: CrmSmsRecord) => formatCrmText(row.creatorName)
    },
    {
      title: '发送时间',
      key: 'sendTime',
      width: 170,
      render: (row: CrmSmsRecord) => formatCrmDateTime(row.sendTime)
    },
    {
      title: '接收对象',
      key: 'bizName',
      width: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmSmsRecord) => formatCrmText(row.bizName)
    },
    {
      title: '接收号码',
      key: 'receiverPhone',
      width: 140,
      render: (row: CrmSmsRecord) => formatCrmText(row.receiverPhone)
    },
    {
      title: '短信内容',
      key: 'content',
      minWidth: 240,
      ellipsis: { tooltip: true },
      render: (row: CrmSmsRecord) => formatCrmText(row.content)
    },
    {
      title: '发送状态',
      key: 'status',
      width: 110,
      render: (row: CrmSmsRecord) => crmLabel(CRM_SMS_SEND_STATUS_LABEL, row.status)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 90,
    fixed: 'right',
    render: (row: CrmSmsRecord) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onRemove) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onRemove?.(row) }, { default: () => '删除' })
        );
      }
      return h(NSpace, { size: 4, wrap: false }, { default: () => buttons });
    }
  });

  return columns;
}

/** 跟进记录表格横向滚动宽度 */
export const CRM_LEAD_FOLLOWUP_SCROLL_X = 900;

/** 任务记录表格横向滚动宽度 */
export const CRM_LEAD_TASK_SCROLL_X = 800;

/** 通话记录表格横向滚动宽度 */
export const CRM_LEAD_CALL_SCROLL_X = 1030;

/** 短信记录表格横向滚动宽度 */
export const CRM_LEAD_SMS_SCROLL_X = 1050;
