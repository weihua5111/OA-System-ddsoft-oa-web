/**
 * 祝福发送记录档的表格列
 *
 * 20261028-chenweihua：原型《祝福记录》的列是
 * 客户名称 / 联系人 / 祝福类型 / 发送方式 / 接收号码或邮件地址 / 发送状态 / 发送时间，
 * 与「客户生日查询」档的列完全不同，所以单独一份列定义。
 *
 * <p><b>20261102-chenweihua：「接收号码或邮件地址」与「发送状态」已有数据源</b>：
 * 关怀表补了 receiver / send_status 两列，处理关怀时由服务端按渠道落库 ——
 * 这两列此前恒显示「—」，现在显示真实值；没有结果的行仍显示「—」，不编造。
 */
import { h } from 'vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { CRM_CARE_SEND_STATUS_LABEL, CRM_CARE_TYPE_LABEL } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import { crmLabel } from '@/views/crms/utils/dict';
import type { CrmCustomerCare } from '@/types/api/crms';

/** 发送状态 → 标签色 */
const SEND_STATUS_COLOR: Record<string, 'success' | 'error'> = {
  sent: 'success',
  failed: 'error'
};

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
      ellipsis: { tooltip: true },
      render: (row: CrmCustomerCare) => formatCrmText(row.receiver)
    },
    {
      title: '发送状态',
      key: 'sendStatus',
      width: 110,
      render: (row: CrmCustomerCare) => {
        // 没有发送结果（走电话渠道处理的、或只是标记了已处理）就是「—」，不拿「成功」凑数
        if (!row.sendStatus) return '—';
        return h(
          NTag,
          { size: 'small', type: SEND_STATUS_COLOR[row.sendStatus] ?? 'default', bordered: false },
          { default: () => crmLabel(CRM_CARE_SEND_STATUS_LABEL, row.sendStatus) }
        );
      }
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
