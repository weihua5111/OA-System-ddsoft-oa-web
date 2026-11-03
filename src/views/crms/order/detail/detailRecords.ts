/**
 * 订单详情的记录级动作（导出 / 删除 / 页签定位）
 *
 * 20261029-chenweihua：从 useOrderDetailActions 里拆出来 ——
 * 这一块是纯函数（不碰弹窗状态），单独一个文件才好读：
 * 加一种记录的导出列，不用在一个几百行的 composable 里翻。
 */
import { crmExpenseApi, crmInvoiceApi, crmRefundApi, crmWorkOrderApi } from '@/service/api/crms';
import type { CrmExpense, CrmInvoice, CrmRefund, CrmWorkOrder } from '@/types/api/crms';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/crms/utils/export';
import { formatCrmAmount, formatCrmDate, formatCrmText } from '@/views/crms/utils/format';
import type { OrderDetailTab } from './useOrderDetail';

/** 导出各类记录 */
export function exportOrderRecords(
  kind: string,
  rows: {
    workOrders: CrmWorkOrder[];
    invoices: CrmInvoice[];
    refunds: CrmRefund[];
    expenses: CrmExpense[];
  }
): void {
  if (kind === 'workOrder') {
    exportCrmCsv(
      rows.workOrders,
      [
        { title: '工单编号', key: 'orderNo' },
        { title: '工单标题', key: 'title' },
        { title: '发起人员', key: 'creatorName', get: row => formatCrmText(row.creatorName) },
        { title: '处理人员', key: 'handlerName', get: row => formatCrmText(row.handlerName) },
        { title: '发起时间', key: 'createTime' },
        { title: '工单状态', key: 'status' }
      ],
      buildCrmExportFileName('订单工单记录')
    );
    return;
  }
  if (kind === 'invoice') {
    exportCrmCsv(
      rows.invoices,
      [
        { title: '开票日期', key: 'invoiceDate', get: row => formatCrmDate(row.invoiceDate) },
        { title: '开票金额', key: 'amount', get: row => `¥ ${formatCrmAmount(row.amount)}` },
        { title: '发票类型', key: 'invoiceType' },
        { title: '发票经手人', key: 'ownerName', get: row => formatCrmText(row.ownerName) },
        { title: '录入时间', key: 'createTime' },
        { title: '关联订单', key: 'orderNo', get: row => formatCrmText(row.orderNo) }
      ],
      buildCrmExportFileName('订单发票记录')
    );
    return;
  }
  if (kind === 'refund') {
    exportCrmCsv(
      rows.refunds,
      [
        { title: '退款编号', key: 'refundNo' },
        { title: '退款金额', key: 'amount', get: row => `¥ ${formatCrmAmount(row.amount)}` },
        { title: '退款日期', key: 'refundDate', get: row => formatCrmDate(row.refundDate) },
        { title: '创建时间', key: 'createTime' },
        { title: '关联订单', key: 'orderNo', get: row => formatCrmText(row.orderNo) }
      ],
      buildCrmExportFileName('订单退款记录')
    );
    return;
  }
  if (kind === 'expense') {
    exportCrmCsv(
      rows.expenses,
      [
        { title: '费用名称', key: 'remark', get: row => formatCrmText(row.remark) },
        { title: '费用金额', key: 'amount', get: row => `¥ ${formatCrmAmount(row.amount)}` },
        { title: '费用类型', key: 'expenseType' },
        { title: '发生时间', key: 'expenseDate', get: row => formatCrmDate(row.expenseDate) },
        { title: '负责人员', key: 'ownerName', get: row => formatCrmText(row.ownerName) }
      ],
      buildCrmExportFileName('订单费用记录')
    );
    return;
  }
  if (kind === 'log') {
    exportCrmCsv([], [{ title: '操作时间', key: 'operateTime' }], buildCrmExportFileName('订单操作日志'));
  }
}

/** 按类型删除一条记录 */
export async function removeOrderRecord(kind: string, rowId: string): Promise<void> {
  if (kind === 'workOrder') {
    await crmWorkOrderApi.remove(rowId);
    return;
  }
  if (kind === 'invoice') {
    await crmInvoiceApi.remove(rowId);
    return;
  }
  if (kind === 'refund') {
    await crmRefundApi.remove(rowId);
    return;
  }
  if (kind === 'expense') {
    await crmExpenseApi.remove(rowId);
  }
}

/** 记录类型 → 所属页签（删除后要重拉那一张表） */
export function tabOfRecordKind(kind: string): OrderDetailTab | null {
  if (kind === 'workOrder') return 'workOrder';
  if (kind === 'invoice') return 'invoice';
  if (kind === 'refund') return 'refund';
  if (kind === 'expense') return 'expense';
  return null;
}
