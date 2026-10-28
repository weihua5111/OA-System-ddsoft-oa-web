/**
 * 客户关怀列表列定义（结构级 1:1 对齐原型《客户关怀》）
 *
 * 20261027-chenweihua：原型的列是 客户名称 / 客户星级 / 联系人 / 生日 / 状态 /
 * 操作（联系人详情 · 跟进记录 · 处理 · 忽略），列位与顺序照抄。
 *
 * <p>「客户星级」在关怀记录表上没有（星级挂在客户档案上），列位保留、显示「—」。
 *
 * <p><b>行内动作跟着状态变</b>：未处理给「处理 / 忽略」，已处理给「编辑 / 撤销」，
 * 已忽略与已过期只留「联系人详情 / 跟进记录」两个跳转。
 */
import { h } from 'vue';
import type { VNodeChild } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import CrmStatusTag from '@/views/cmrs/components/CrmStatusTag.vue';
import { CRM_CARE_STATUS_LABEL } from '@/types/api/cmrs';
import { crmLabel } from '@/views/cmrs/utils/dict';
import { formatCrmDate, formatCrmText } from '@/views/cmrs/utils/format';
import type { CrmCustomerCare } from '@/types/api/cmrs';

/** 行上可触发的业务动作 */
export interface CrmCustomerCareActionHandlers {
  /** 联系人详情（跳客户详情的联系人页签） */
  onContact?: (row: CrmCustomerCare) => void;
  /** 跟进记录（跳客户详情的跟进页签） */
  onFollowup?: (row: CrmCustomerCare) => void;
  /** 处理（未处理 → 已处理 / 已忽略） */
  onHandle?: (row: CrmCustomerCare) => void;
  /** 忽略（未处理 → 已忽略） */
  onIgnore?: (row: CrmCustomerCare) => void;
  /** 编辑（已处理 → 重新处理，改内容） */
  onEdit?: (row: CrmCustomerCare) => void;
  /** 撤销（已处理 → 未处理） */
  onRevoke?: (row: CrmCustomerCare) => void;
}

/**
 * 生日文案：原型写「6月22日，36岁生日，还有1天」。
 *
 * 20261027-chenweihua：关怀记录里只有生日日期，没有年龄与倒计时，
 * 这里按生日日期算出「还剩几天」，年龄留空 —— 不编造年龄。
 */
export function formatCareBirthday(birthday?: string | null, now: Date = new Date()): string {
  if (!birthday) return '—';
  const date = new Date(birthday);
  if (Number.isNaN(date.getTime())) return formatCrmDate(birthday);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  let remain =
    (new Date(now.getFullYear(), month - 1, day).getTime() -
      new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
    86400000;
  if (remain < 0) {
    remain += 365;
  }
  return `${month}月${day}日生日，还有${remain}天`;
}

/** 客户关怀表格列 */
export function buildCustomerCareColumns(handlers: CrmCustomerCareActionHandlers): DataTableColumns<CrmCustomerCare> {
  const columns: DataTableColumns<CrmCustomerCare> = [
    {
      title: '客户名称',
      key: 'customerName',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: (row: CrmCustomerCare) => formatCrmText(row.customerName)
    },
    {
      title: '客户星级',
      key: 'level',
      width: 100,
      // 星级挂在客户档案上，关怀记录表没有这一列，如实显示「—」
      render: () => '—'
    },
    {
      title: '联系人',
      key: 'contactName',
      width: 120,
      render: (row: CrmCustomerCare) => formatCrmText(row.contactName)
    },
    {
      title: '生日',
      key: 'birthday',
      width: 200,
      render: (row: CrmCustomerCare) => formatCareBirthday(row.birthday)
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row: CrmCustomerCare) =>
        h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_CARE_STATUS_LABEL, row.status) })
    }
  ];

  columns.push({
    title: '操作',
    key: 'action',
    width: 260,
    fixed: 'right',
    render: (row: CrmCustomerCare) =>
      h(
        NSpace,
        { size: 8, wrap: false },
        {
          default: () => [
            handlers.onContact
              ? h(
                  NButton,
                  { size: 'small', text: true, type: 'primary', onClick: () => handlers.onContact?.(row) },
                  { default: () => '联系人详情' }
                )
              : null,
            handlers.onFollowup
              ? h(
                  NButton,
                  { size: 'small', text: true, type: 'primary', onClick: () => handlers.onFollowup?.(row) },
                  { default: () => '跟进记录' }
                )
              : null,
            ...careActionButtons(row, handlers)
          ]
        }
      )
  });

  return columns;
}

/**
 * 按状态给出该行可用的动作。
 *
 * 20261028-chenweihua：原型《客户关怀》的行内动作是**跟着状态变**的 ——
 * 未处理给「处理 / 忽略」，已处理给「编辑 / 撤销」，已忽略与已过期只留前两个跳转。
 * 之前不分状态地把「处理 / 忽略」挂在每一行上，用户点已处理那一行会看到
 * 「忽略」这个在那个状态下没有意义的按钮。
 */
function careActionButtons(row: CrmCustomerCare, handlers: CrmCustomerCareActionHandlers): VNodeChild[] {
  if (row.status === 'unhandled') {
    return [
      handlers.onHandle
        ? h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onHandle?.(row) },
            { default: () => '处理' }
          )
        : null,
      handlers.onIgnore
        ? h(NButton, { size: 'small', text: true, onClick: () => handlers.onIgnore?.(row) }, { default: () => '忽略' })
        : null
    ];
  }
  if (row.status === 'handled') {
    return [
      handlers.onEdit
        ? h(
            NButton,
            { size: 'small', text: true, type: 'primary', onClick: () => handlers.onEdit?.(row) },
            { default: () => '编辑' }
          )
        : null,
      handlers.onRevoke
        ? h(NButton, { size: 'small', text: true, onClick: () => handlers.onRevoke?.(row) }, { default: () => '撤销' })
        : null
    ];
  }
  return [];
}

/** 表格横向滚动宽度：列宽之和的近似值 */
export const CRM_CUSTOMER_CARE_SCROLL_X = 1080;
