/**
 * 祝福发送记录档的表格列
 *
 * 20261028-chenweihua：原型《祝福记录》的列是
 * 客户名称 / 联系人 / 祝福类型 / 发送方式 / 接收号码或邮件地址 / 发送状态 / 发送时间，
 * 与「客户生日查询」档的列完全不同，所以单独一份列定义。
 *
 * <p>「接收号码或邮件地址」与「发送状态」后端还没有数据源
 * （关怀表上只有联系人 id 与发送渠道，没有号码 / 邮箱，也没有关联发送结果），
 * 列位保留、如实显示「—」，不编造。
 */
import { h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_CARE_TYPE_LABEL } from '@/types/api/cmrs';
import { formatCrmDateTime, formatCrmText } from '@/views/cmrs/utils/format';
import { crmLabel } from '@/views/cmrs/utils/dict';
import type { CrmCustomerCare } from '@/types/api/cmrs';

/** 祝福发送记录档表格列 */
export function buildCustomerCareWishColumns(): DataTableColumns<CrmCustomerCare> {
  return [
    {
      title: '客户名称',
      key: 'customerName',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: (row: CrmCustomerCare) => formatCrmText(row.customerName)
    },
    {
      title: '联系人',
      key: 'contactName',
      width: 120,
      render: (row: CrmCustomerCare) => formatCrmText(row.contactName)
    },
    {
      title: '祝福类型',
      key: 'careType',
      width: 120,
      render: (row: CrmCustomerCare) =>
        h(NTag, { size: 'small', bordered: false }, { default: () => crmLabel(CRM_CARE_TYPE_LABEL, row.careType) })
    },
    {
      title: '发送方式',
      key: 'sendChannel',
      width: 110,
      render: (row: CrmCustomerCare) => formatCrmText(row.sendChannel)
    },
    {
      title: '接收号码或邮件地址',
      key: 'receiver',
      width: 180,
      // 关怀表上没有接收号码 / 邮箱列，如实显示「—」
      render: () => '—'
    },
    {
      title: '发送状态',
      key: 'sendStatus',
      width: 110,
      // 后端还没有把祝福的发送结果关联到关怀记录，如实显示「—」
      render: () => '—'
    },
    {
      title: '发送时间',
      key: 'handleTime',
      width: 170,
      render: (row: CrmCustomerCare) => formatCrmDateTime(row.handleTime)
    }
  ];
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_CUSTOMER_CARE_WISH_SCROLL_X = 990;
