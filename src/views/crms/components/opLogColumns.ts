/**
 * 操作日志表格列（线索 / 联系人 / 客户详情共用）
 *
 * 20261102-chenweihua（BP-12）：
 * 原型《线索详情》的「操作日志」页签与《客户详情》的「操作日志」页签列一致：
 * 操作时间 / 操作人员 / 操作类型 / 字段名 / 旧字段值 / 新字段值 / 备注。
 *
 * <p>20261103-chenweihua（BP-10）：客户域接进来 —— 三个域的列完全同构，
 * 只有「字段名」列的 key→中文映射不同。
 *
 * <p>数据源是后端 fe_crm_biz_change_log（BP-09 已建，BP-12 / BP-10 复用）。
 * 「字段名」列存的是后端字段 key（leadName / contactPhone / customerName …），
 * 这里按域映射成中文 —— 直接把 key 甩给用户看没有意义。
 */
import type { DataTableColumns } from 'naive-ui';
import {
  CRM_CHANGE_TYPE_LABEL,
  CRM_CONTACT_FIELD_LABEL,
  CRM_CUSTOMER_FIELD_LABEL,
  CRM_LEAD_FIELD_LABEL
} from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmLabel } from '@/views/crms/utils/dict';
import type { CrmBizChangeLog } from '@/types/api/crms';

/** 操作日志所属的业务域 —— 决定「字段名」列用哪套中文映射 */
export type CrmOpLogDomain = 'lead' | 'contact' | 'customer';

/** 各业务域的字段名 → 中文映射 */
const FIELD_LABEL_MAP: Record<CrmOpLogDomain, Record<string, string>> = {
  lead: CRM_LEAD_FIELD_LABEL,
  contact: CRM_CONTACT_FIELD_LABEL,
  customer: CRM_CUSTOMER_FIELD_LABEL
};

/** 字段名 → 中文 */
function fieldLabel(domain: CrmOpLogDomain, field?: string | null): string {
  if (!field) return '—';
  return FIELD_LABEL_MAP[domain][field] ?? field;
}

/**
 * 操作日志表格列。
 *
 * @param domain 业务域
 */
export function buildOpLogColumns(domain: CrmOpLogDomain): DataTableColumns<CrmBizChangeLog> {
  return [
    {
      title: '操作时间',
      key: 'createTime',
      width: 170,
      render: (row: CrmBizChangeLog) => formatCrmDateTime(row.createTime)
    },
    {
      title: '操作人员',
      key: 'operatorName',
      width: 120,
      render: (row: CrmBizChangeLog) => formatCrmText(row.operatorName)
    },
    {
      title: '操作类型',
      key: 'changeType',
      width: 110,
      render: (row: CrmBizChangeLog) => crmLabel(CRM_CHANGE_TYPE_LABEL, row.changeType)
    },
    {
      title: '字段名',
      key: 'changeField',
      width: 140,
      render: (row: CrmBizChangeLog) => fieldLabel(domain, row.changeField)
    },
    {
      title: '旧字段值',
      key: 'oldValue',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmBizChangeLog) => formatCrmText(row.oldValue)
    },
    {
      title: '新字段值',
      key: 'newValue',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmBizChangeLog) => formatCrmText(row.newValue)
    },
    {
      title: '备注',
      key: 'reason',
      minWidth: 140,
      ellipsis: { tooltip: true },
      render: (row: CrmBizChangeLog) => formatCrmText(row.reason)
    }
  ];
}

/** 操作日志行 key */
export function opLogRowKey(row: CrmBizChangeLog): string {
  return row.id;
}
