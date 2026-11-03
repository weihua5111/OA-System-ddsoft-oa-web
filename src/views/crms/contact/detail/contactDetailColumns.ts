/**
 * 联系人详情的两个表格列（结构级 1:1 对齐原型《联系人详情》）
 *
 * 20261028-chenweihua：原型《联系人详情》有三个页签，其中两个是表格：
 * - 「商机记录」：商机标题 / 预计销售金额 / 预计签单日期 / 销售阶段 / 成交机率 / 商机来源 /
 *   操作（详情 · 删除）；
 * - 「相关联系人」：联系人姓名 / 手机号码 / 角色 / 部门职务 / 生日 /
 *   操作（拨打 · 短信 · 详情 · 删除）。
 *
 * <p>「相关联系人」这一列定义与联系人列表页的那份不一样（列表页多一列「关联客户」、
 * 动作里是「编辑」而不是「详情」），所以这里单独一份。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_OPPORTUNITY_STAGE_LABEL } from '@/types/api/crms';
import { formatCrmDate, formatCrmMoney, formatCrmNumber, formatCrmText } from '@/views/crms/utils/format';
import { crmLabel } from '@/views/crms/utils/dict';
import type { CrmContact, CrmOpportunity } from '@/types/api/crms';

/** 商机记录行上可触发的动作 */
export interface ContactOpportunityHandlers {
  /** 详情 */
  onDetail?: (row: CrmOpportunity) => void;
  /** 删除 */
  onRemove?: (row: CrmOpportunity) => void;
}

/** 相关联系人行上可触发的动作 */
export interface ContactRelatedHandlers {
  /** 拨打 */
  onCall?: (row: CrmContact) => void;
  /** 短信 */
  onSms?: (row: CrmContact) => void;
  /** 详情 */
  onDetail?: (row: CrmContact) => void;
  /** 删除 */
  onRemove?: (row: CrmContact) => void;
}

/** 商机记录表格列 */
export function buildContactOpportunityColumns(handlers: ContactOpportunityHandlers): DataTableColumns<CrmOpportunity> {
  const columns: DataTableColumns<CrmOpportunity> = [
    {
      title: '商机标题',
      key: 'oppName',
      minWidth: 200,
      ellipsis: { tooltip: true }
    },
    {
      title: '预计销售金额',
      key: 'amount',
      width: 130,
      align: 'right',
      render: (row: CrmOpportunity) => formatCrmMoney(row.amount)
    },
    {
      title: '预计签单日期',
      key: 'expectedCloseDate',
      width: 130,
      render: (row: CrmOpportunity) => formatCrmDate(row.expectedCloseDate)
    },
    {
      title: '销售阶段',
      key: 'stage',
      width: 120,
      render: (row: CrmOpportunity) => crmLabel(CRM_OPPORTUNITY_STAGE_LABEL, row.stage)
    },
    {
      title: '成交机率',
      key: 'probability',
      width: 110,
      align: 'right',
      render: (row: CrmOpportunity) => `${formatCrmNumber(row.probability)}%`
    },
    {
      title: '商机来源',
      key: 'source',
      width: 120,
      render: (row: CrmOpportunity) => (row.source ? crmLabel(CRM_CUSTOMER_SOURCE_LABEL, row.source) : '—')
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 140,
    fixed: 'right',
    render: (row: CrmOpportunity) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onDetail) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onDetail?.(row) },
            { default: () => '详情' }
          )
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

/** 相关联系人表格列 */
export function buildContactRelatedColumns(handlers: ContactRelatedHandlers): DataTableColumns<CrmContact> {
  const columns: DataTableColumns<CrmContact> = [
    { title: '联系人姓名', key: 'contactName', width: 130 },
    {
      title: '手机号码',
      key: 'phone',
      width: 140,
      render: (row: CrmContact) => formatCrmText(row.phone)
    },
    {
      title: '角色',
      key: 'role',
      width: 110,
      render: (row: CrmContact) => formatCrmText(row.role)
    },
    {
      title: '部门职务',
      key: 'position',
      width: 130,
      render: (row: CrmContact) => formatCrmText(row.position)
    },
    {
      title: '生日',
      key: 'birthday',
      width: 120,
      render: (row: CrmContact) => formatCrmDate(row.birthday)
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 220,
    fixed: 'right',
    render: (row: CrmContact) => {
      const buttons: VNodeChild[] = [];
      if (handlers.onCall) {
        buttons.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onCall?.(row) },
            { default: () => '拨打' }
          )
        );
      }
      if (handlers.onSms) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onSms?.(row) }, { default: () => '短信' })
        );
      }
      if (handlers.onDetail) {
        buttons.push(
          h(NButton, { size: 'small', text: true, onClick: () => handlers.onDetail?.(row) }, { default: () => '详情' })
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

/** 商机记录表格横向滚动宽度 */
export const CRM_CONTACT_OPPORTUNITY_SCROLL_X = 960;

/** 相关联系人表格横向滚动宽度 */
export const CRM_CONTACT_RELATED_SCROLL_X = 850;
